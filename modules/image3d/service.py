"""Pixal3D multi-view GPU service (chạy trong container, chỉ lắng nghe 127.0.0.1 qua Docker port map).

Pixal3D là mô hình sinh 3D có điều kiện ĐA GÓC (multi-view-conditioned generative reconstruction):
cả 4 ảnh Front/Right/Back/Left cùng đi vào một lượt lấy mẫu duy nhất, mỗi ảnh được chiếu vào lưới voxel
theo camera của rig (camera_rig.json). Phần không nhìn thấy (đỉnh, đáy, khe khuất) do mô hình suy ra.

Endpoint:
  GET  /health, /health/ready
  POST /segment            front/right/back/left (tuỳ chọn từng ảnh) → RGBA đã tách nền (BiRefNet), base64 PNG
  POST /generate           4 ảnh RGBA vuông đã chuẩn hoá + config(JSON) + token → ZIP (model.glb, renders/, report.json)
  GET  /progress/{token}   tiến độ thật: số bước lấy mẫu đã chạy / tổng, giai đoạn hiện tại
  POST /cancel/{token}     yêu cầu huỷ: dừng ở bước lấy mẫu kế tiếp hoặc giữa các giai đoạn
  POST /convert            model.glb + fmt (obj|ply|stl) → file/ZIP
"""

import base64
import gc
import io
import json
import logging
import os
import resource
import tempfile
import threading
import time
import zipfile
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image
from starlette.concurrency import run_in_threadpool

from image3d_view_preprocess import square_view

LOGGER = logging.getLogger("image3d")
logging.basicConfig(level=logging.INFO)
MODEL_PATH = os.environ.get("PIXAL3D_MODEL", "TencentARC/Pixal3D")
CONFIG_FILE = os.environ.get("PIXAL3D_CONFIG", "pipeline_mv.json")
REMBG_MODEL = "ZhengPeng7/BiRefNet"
MAX_IMAGE_BYTES = 64 * 1024 * 1024
VIEW_NAMES = ("front", "right", "back", "left")
# Góc chéo tuỳ chọn: ảnh THẬT chụp ở 45°/135°/225°/315°; thêm vào cùng lượt lấy mẫu (rig đa góc nhận V camera bất kỳ)
DIAG_NAMES = ("front_right", "back_right", "back_left", "front_left")
AZIMUTH = {"front": 0, "front_right": 45, "right": 90, "back_right": 135, "back": 180, "back_left": 225,
           "left": 270, "front_left": 315}
CAMERA_RIG = Path(__file__).with_name("camera_rig.json")
# Ma trận đưa lưới Pixal3D về hệ glTF: Y lên, mặt trước nhìn +Z (chuẩn glTF 2.0), phải = +X.
# Kiểm chứng: render lại 4 góc khớp ảnh vào với silhouette IoU ≈ 0.92 (tests_hub/test_image3d.py, GPU).
TO_GLTF = ((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))
# Lưới thô từ run_mv đã ở đúng hệ của GLB cuối (o_voxel.to_glb đổi trục, TO_GLTF đổi lại): đo trên cùng một
# lưới, bounds thô và bounds GLB trùng nhau, và với TO_GLTF cũ (thiếu xoay 180°) mặt trước GLB nằm ở −Z.
RAW_TO_GLB = ((1, 0, 0), (0, 1, 0), (0, 0, 1))
SAMPLER_STAGES = {  # tqdm_desc của Pixal3D → khoá giai đoạn
    "Sampling sparse structure": "sparse",
    "Sampling shape SLat": "shape_lr",
    "Sampling LR shape SLat": "shape_lr",
    "Sampling HR shape SLat": "shape_hr",
    "Sampling texture SLat": "texture",
}
_state_lock = threading.Lock()
_inference_lock = threading.Lock()
_state = {"ready": False, "loading": True, "error": None, "busy": False}
_pipeline = None
_inference_module = None
_progress = {}  # token → dict
_current = {"token": None}


class Cancelled(Exception):
    """Người dùng huỷ job."""


def _set_progress(token, **kw):
    with _state_lock:
        p = _progress.setdefault(token, {"cancel": False, "stepsDone": 0})
        p.update(kw, updated=time.time())


def _check_cancel(token):
    with _state_lock:
        if _progress.get(token, {}).get("cancel"):
            raise Cancelled()


def _tracked_tqdm(iterable, desc="", disable=False, **_kw):
    """Thay tqdm trong sampler Pixal3D: đếm bước thật và kiểm tra cờ huỷ trước mỗi bước."""
    token = _current["token"]
    items = list(iterable)
    stage = next((v for k, v in SAMPLER_STAGES.items() if desc.startswith(k)), "sampling")
    for i, item in enumerate(items):
        if token:
            _check_cancel(token)
            _set_progress(token, stage=stage, stageStep=i, stageTotal=len(items))
        yield item
        if token:
            with _state_lock:
                _progress[token]["stepsDone"] += 1
    if token:
        _set_progress(token, stageStep=len(items))


def _prepare_runtime_model(model_path: str, config_file: str) -> Path:
    model_dir = Path(model_path)
    if model_dir.is_dir() and (model_dir / config_file).is_file():
        source_config = model_dir / config_file
    else:
        from huggingface_hub import hf_hub_download

        source_config = Path(hf_hub_download(model_path, config_file))

    snapshot_dir = source_config.parent
    config = json.loads(source_config.read_text(encoding="utf-8"))
    try:
        config["args"]["rembg_model"]["args"]["model_name"] = REMBG_MODEL
    except (KeyError, TypeError) as exc:
        raise ValueError("Pixal3D pipeline config has no valid rembg model entry") from exc

    runtime_dir = Path(os.environ.get("HF_HOME", "~/.cache/huggingface")).expanduser()
    runtime_dir = runtime_dir / "image3d-runtime" / snapshot_dir.name
    runtime_dir.mkdir(parents=True, exist_ok=True)

    checkpoint_dir = snapshot_dir / "ckpts"
    if not checkpoint_dir.is_dir():
        raise FileNotFoundError(f"Pixal3D checkpoints are missing: {checkpoint_dir}")
    checkpoint_link = runtime_dir / "ckpts"
    if checkpoint_link.is_symlink():
        if checkpoint_link.resolve() != checkpoint_dir.resolve():
            raise RuntimeError(f"Unexpected Pixal3D checkpoint link: {checkpoint_link}")
    elif checkpoint_link.exists():
        raise RuntimeError(f"Pixal3D checkpoint path is not a symlink: {checkpoint_link}")
    else:
        checkpoint_link.symlink_to(checkpoint_dir, target_is_directory=True)

    runtime_config = runtime_dir / config_file
    runtime_config.write_text(json.dumps(config), encoding="utf-8")
    LOGGER.info("Using public background-removal model %s", REMBG_MODEL)
    return runtime_dir


def _load_pipeline():
    global _pipeline, _inference_module
    try:
        import inference_mv
        import pixal3d.pipelines.samplers.flow_euler as flow_euler

        flow_euler.tqdm = _tracked_tqdm
        runtime_model_path = _prepare_runtime_model(MODEL_PATH, CONFIG_FILE)
        pipeline = inference_mv.init_pipeline(
            model_path=str(runtime_model_path),
            config_file=CONFIG_FILE,
            device="cuda",
            low_vram=True,
        )
    except Exception as exc:
        LOGGER.exception("Pixal3D model initialization failed")
        with _state_lock:
            _state.update(ready=False, loading=False, error=f"{type(exc).__name__}: {exc}")
        return
    with _state_lock:
        _pipeline = pipeline
        _inference_module = inference_mv
        _state.update(ready=True, loading=False, error=None)
    LOGGER.info("Pixal3D multi-view pipeline ready")


@asynccontextmanager
async def lifespan(_app):
    threading.Thread(target=_load_pipeline, name="pixal3d-model-loader", daemon=True).start()
    yield


app = FastAPI(title="Pixal3D standalone inference", lifespan=lifespan, docs_url=None, redoc_url=None)


def _versions():
    return {k: os.environ.get(k, "") for k in ("PIXAL3D_REVISION", "TRELLIS2_REVISION")} | {"model": MODEL_PATH, "rembg": REMBG_MODEL}


@app.get("/health")
def health():
    with _state_lock:
        state = dict(_state)
    state.update(engine="Pixal3D Multi-View + TRELLIS.2", versions=_versions(), api=2, features=["diagonals"])
    return state


@app.get("/health/ready")
def health_ready():
    with _state_lock:
        state = dict(_state)
    if not state["ready"]:
        raise HTTPException(status_code=503, detail=state["error"] or "Pixal3D model is loading")
    return {"ready": True}


def _open_image(data: bytes, view_name: str) -> Image.Image:
    if not data:
        raise HTTPException(status_code=400, detail=f"Empty {view_name} view")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail=f"{view_name} view exceeds 64 MB")
    try:
        with Image.open(io.BytesIO(data)) as image:
            image.verify()
        with Image.open(io.BytesIO(data)) as image:
            image.load()
            validated = image.copy()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid {view_name} image: {exc}") from exc
    if validated.width < 16 or validated.height < 16:
        raise HTTPException(status_code=400, detail=f"{view_name} view is too small")
    return validated


def _has_alpha(image):
    if image.mode != "RGBA":
        return False
    lo, _ = image.getchannel("A").getextrema()
    return lo < 255


def _gpu_cleanup():
    gc.collect()
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except ImportError:
        pass


def _acquire():
    with _state_lock:
        ready, error = _state["ready"], _state["error"]
    if not ready:
        raise HTTPException(status_code=503, detail=error or "Pixal3D model is loading")
    if not _inference_lock.acquire(blocking=False):
        raise HTTPException(status_code=429, detail="Pixal3D GPU is busy")
    with _state_lock:
        _state["busy"] = True


def _release():
    with _state_lock:
        _state["busy"] = False
    _inference_lock.release()
    _gpu_cleanup()


# ───────────────────────────── /segment ─────────────────────────────

def _segment(view_bytes):
    rembg = _inference_module.make_rembg(_pipeline)
    out = {}
    for name, data in view_bytes.items():
        image = _open_image(data, name)
        if _has_alpha(image):
            rgba, matted = image.convert("RGBA"), False
        else:
            rgba, matted = rembg(image.convert("RGB")).convert("RGBA"), True
        buf = io.BytesIO()
        rgba.save(buf, format="PNG")
        out[name] = {"png": base64.b64encode(buf.getvalue()).decode(), "matted": matted}
    return out


@app.post("/segment")
async def segment(front: UploadFile | None = File(None), right: UploadFile | None = File(None),
                  back: UploadFile | None = File(None), left: UploadFile | None = File(None),
                  front_right: UploadFile | None = File(None), back_right: UploadFile | None = File(None),
                  back_left: UploadFile | None = File(None), front_left: UploadFile | None = File(None)):
    uploads = {"front": front, "right": right, "back": back, "left": left, "front_right": front_right,
               "back_right": back_right, "back_left": back_left, "front_left": front_left}
    data = {n: await u.read(MAX_IMAGE_BYTES + 1) for n, u in uploads.items() if u is not None}
    if not data:
        raise HTTPException(status_code=400, detail="No views")
    _acquire()
    try:
        started = time.monotonic()
        result = await run_in_threadpool(_segment, data)
        return {"views": result, "sec": round(time.monotonic() - started, 2), "model": REMBG_MODEL}
    except HTTPException:
        raise
    except Exception as exc:
        LOGGER.exception("Segmentation failed")
        raise HTTPException(status_code=500, detail=f"{type(exc).__name__}: {exc}") from exc
    finally:
        _release()


# ───────────────────────────── /generate ─────────────────────────────

def rig_for(names):
    """transforms.json cho các góc `names` (góc đầu = front). Hệ của rig Pixal3D: Z lên, camera front ở −Y.
    Với 4 góc chính kết quả trùng camera_rig.json (kiểm trong test)."""
    import math

    base = json.loads(CAMERA_RIG.read_text(encoding="utf-8"))
    dist = abs(base["frames"][0]["transform_matrix"][1][3])
    frames = []
    for name in names:
        a = math.radians(AZIMUTH[name])
        c, s = round(math.cos(a), 12) + 0.0, round(math.sin(a), 12) + 0.0
        # cột: trục x camera, trục y (up = +Z), trục z (từ vật về camera), vị trí
        frames.append({"file_path": f"{name}.png", "name": name, "transform_matrix": [
            [c, 0.0, s, s * dist], [s, 0.0, -c, -c * dist], [0.0, 1.0, 0.0, 0.0], [0.0, 0.0, 0.0, 1.0]]})
    return {"camera_angle_x": base["camera_angle_x"], "mesh_scale": base.get("mesh_scale", 1.0), "frames": frames}


def _bundle(root, squares, names, tag):
    """Ghi ảnh + rig vào thư mục con rồi nạp thành bundle run_mv. squares: {tên camera: PIL RGBA}."""
    d = Path(root) / tag
    d.mkdir()
    for name in names:
        squares[name].save(d / f"{name}.png", format="PNG")
    (d / "transforms.json").write_text(json.dumps(rig_for(names)), encoding="utf-8")
    return _inference_module.load_views(str(d), rembg=None)


def _sampler_params(steps):
    return (
        {"steps": steps, "guidance_strength": 7.5, "guidance_rescale": 0.7, "rescale_t": 5.0},
        {"steps": steps, "guidance_strength": 7.5, "guidance_rescale": 0.5, "rescale_t": 3.0},
        {"steps": steps, "guidance_strength": 1.0, "guidance_rescale": 0.0, "rescale_t": 3.0},
    )


def _quick_iou(mesh, refs):
    """Silhouette IoU trung bình các góc có ảnh của lưới thô (chưa bake) — dùng để chọn bản dựng tốt nhất."""
    import numpy as np
    import image3d_quality as quality

    m = np.asarray(RAW_TO_GLB, dtype=np.float32)
    verts = mesh.vertices.detach().float().cpu().numpy() @ m.T
    faces = mesh.faces.detach().int().cpu().numpy()
    renders = quality.render_views(verts, faces, views=tuple(refs), size=256)
    scores = quality.compare_views(renders, refs)
    scores["_bounds"] = [verts.min(0).round(3).tolist(), verts.max(0).round(3).tolist(), int(len(faces))]
    return float(np.mean([s["silhouetteIoU"] for k, s in scores.items() if not k.startswith("_")])), scores


def _run_candidates(views, cfg, token, refs, report):
    import torch

    ss, shape, tex = _sampler_params(cfg["steps"])
    best = None
    pipeline_type = cfg["pipeline"]
    for idx in range(cfg["candidates"]):
        seed = cfg["seed"] + idx
        _set_progress(token, candidate=idx + 1, candidates=cfg["candidates"], stage="sparse")
        attempt = pipeline_type
        while True:
            try:
                torch.manual_seed(seed)
                mesh_list, (_, _, resolution) = _pipeline.run_mv(
                    views, seed=seed, sparse_structure_sampler_params=ss, shape_slat_sampler_params=shape,
                    tex_slat_sampler_params=tex, return_latent=True, pipeline_type=attempt,
                    max_num_tokens=cfg["max_num_tokens"])
                break
            except torch.cuda.OutOfMemoryError:
                _gpu_cleanup()
                if attempt == "1536_cascade" and cfg.get("fallback_1024"):
                    report["warnings"].append("1536 cascade hết VRAM — đã tự chạy lại ở 1024 cascade")
                    attempt = pipeline_type = "1024_cascade"
                    with _state_lock:  # bỏ số bước đã tính của lượt hỏng để tiến độ không vượt 100%
                        _progress[token]["stepsDone"] = idx * 4 * cfg["steps"]
                    continue
                raise
        _check_cancel(token)
        mesh = mesh_list[0]
        _set_progress(token, stage="select")
        score, per_view = _quick_iou(mesh, refs)
        bounds = per_view.pop("_bounds")
        report["candidates"].append({"seed": seed, "pipeline": attempt, "meanSilhouetteIoU": round(score, 4),
                                     "views": {k: v["silhouetteIoU"] for k, v in per_view.items()}, "rawBounds": bounds})
        if best is None or score > best[0]:
            best = (score, mesh, resolution, seed)  # bản cũ (nếu có) được giải phóng khi mất tham chiếu
        del mesh
        del mesh_list
        _gpu_cleanup()
    report["pipelineUsed"] = pipeline_type
    return best


def _generate(view_bytes, cfg, token):
    import numpy as np
    import torch
    import cumesh
    import o_voxel
    import image3d_quality as quality

    report = {"config": cfg, "warnings": [], "candidates": [], "timings": {}, "versions": _versions(),
              "method": "Pixal3D multi-view-conditioned generative reconstruction (fixed camera rig, " + str(len(view_bytes)) + " views)"}
    t0 = time.monotonic()
    torch.cuda.reset_peak_memory_stats()
    _current["token"] = token
    try:
        with tempfile.TemporaryDirectory(prefix="image3d-") as temp_dir:
            views_dir = Path(temp_dir)
            _set_progress(token, stage="load_views")
            rembg = _inference_module.make_rembg(_pipeline)
            names = [n for n in VIEW_NAMES + DIAG_NAMES if n in view_bytes]
            report["views"] = names
            squares, refs = {}, {}
            for name in names:
                image = _open_image(view_bytes[name], name)
                if not _has_alpha(image):
                    rgba = rembg(image.convert("RGB")).convert("RGBA")
                    report["warnings"].append(f"{name}: ảnh không có alpha, đã tách nền lại trong service")
                else:
                    rgba = image.convert("RGBA")
                squares[name] = square_view(rgba)
                refs[name] = np.asarray(squares[name].resize((256, 256), Image.Resampling.LANCZOS))
            for name in names:
                squares[name].save(views_dir / f"{name}.png", format="PNG")
            views = _bundle(views_dir, squares, names, "main")
            _inference_module.check_main_view(views)
            report["timings"]["prepare"] = round(time.monotonic() - t0, 1)

            t1 = time.monotonic()
            score, mesh, resolution, seed = _run_candidates(views, cfg, token, refs, report)
            report["seedUsed"] = seed
            report["timings"]["sampling"] = round(time.monotonic() - t1, 1)
            _check_cancel(token)

            t2 = time.monotonic()
            _set_progress(token, stage="cleanup")
            cleanup = cumesh.CuMesh()
            cleanup.init(mesh.vertices.cuda(), mesh.faces.cuda())
            before = int(mesh.faces.shape[0])
            cleanup.remove_small_connected_components(0.035)
            vertices, faces = cleanup.read()
            report["rawFaces"] = before
            report["facesAfterIslandRemoval"] = int(faces.shape[0])
            _check_cancel(token)
            _set_progress(token, stage="bake")
            glb = o_voxel.postprocess.to_glb(
                vertices=vertices, faces=faces, attr_volume=mesh.attrs, coords=mesh.coords,
                attr_layout=_pipeline.pbr_attr_layout, grid_size=resolution,
                aabb=[[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]],
                decimation_target=cfg["decimation_target"], texture_size=cfg["texture_size"],
                remesh=cfg["remesh"], remesh_band=1, remesh_project=0, use_tqdm=False)
            glb.apply_transform(np.array(TO_GLTF, dtype=np.float64))
            del mesh, vertices, faces, cleanup
            _gpu_cleanup()
            model_path = views_dir / "model.glb"
            glb.export(str(model_path), extension_webp=True, include_normals=True)
            report["timings"]["bake_export"] = round(time.monotonic() - t2, 1)
            report["peakGpuAllocatedGB"] = round(torch.cuda.max_memory_allocated() / 2**30, 2)

            t3 = time.monotonic()
            _set_progress(token, stage="evaluate")
            v, f, uv, texture = quality.load_glb(str(model_path))
            render_names = (*names, "top", "bottom")
            renders = quality.render_views(v, f, uv, texture, views=render_names, size=512)
            full_refs = {n: np.asarray(Image.open(views_dir / f"{n}.png").convert("RGBA").resize((512, 512), Image.Resampling.LANCZOS)) for n in names}
            report["viewMetrics"] = quality.compare_views(renders, full_refs)
            report["mesh"] = quality.mesh_stats(v, f, uv, texture)
            observed = quality.observed_faces(v, f, views=tuple(names))
            tri = v[f]
            areas = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) / 2
            report["observed"] = {
                "faceShare": round(float(observed.mean()), 4),
                "areaShare": round(float(areas[observed].sum() / max(areas.sum(), 1e-12)), 4),
                "definition": f"mặt thấy trực tiếp từ ≥1 trong {len(names)} camera (raster 1024 px, có che khuất); phần còn lại do mô hình suy ra",
            }
            report["timings"]["evaluate"] = round(time.monotonic() - t3, 1)
            report["timings"]["total"] = round(time.monotonic() - t0, 1)
            report["processPeakRssGB"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 2**20, 2)

            buf = io.BytesIO()
            with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
                z.write(model_path, "model.glb")
                z.writestr("observed.bin", np.packbits(observed).tobytes())  # 1 bit/mặt, thứ tự chỉ số của GLB
                for name, rgba in renders.items():
                    png = io.BytesIO()
                    Image.fromarray(rgba).save(png, format="PNG")
                    z.writestr(f"renders/{name}.png", png.getvalue())
                z.writestr("report.json", json.dumps(report, ensure_ascii=False, indent=1))
            return buf.getvalue()
    finally:
        _current["token"] = None


@app.post("/generate")
async def generate(front: UploadFile = File(...), right: UploadFile = File(...), back: UploadFile = File(...),
                   left: UploadFile = File(...), config: str = Form(...), token: str = Form(...),
                   front_right: UploadFile | None = File(None), back_right: UploadFile | None = File(None),
                   back_left: UploadFile | None = File(None), front_left: UploadFile | None = File(None)):
    try:
        cfg = json.loads(config)
        for key in ("pipeline", "steps", "max_num_tokens", "decimation_target", "texture_size", "remesh", "candidates", "seed"):
            cfg[key]  # noqa: B018 — kiểm tra đủ khoá
    except (ValueError, KeyError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid config: {exc}") from exc
    if not (1 <= len(token) <= 64 and token.isalnum()):
        raise HTTPException(status_code=400, detail="Invalid token")
    uploads = {"front": front, "right": right, "back": back, "left": left, "front_right": front_right,
               "back_right": back_right, "back_left": back_left, "front_left": front_left}
    view_bytes = {n: await u.read(MAX_IMAGE_BYTES + 1) for n, u in uploads.items() if u is not None}
    _acquire()
    _set_progress(token, stage="queued", cancel=False, stepsDone=0,
                  stepsTotal=4 * cfg["steps"] * cfg["candidates"],
                  started=time.time())
    try:
        data = await run_in_threadpool(_generate, view_bytes, cfg, token)
        _set_progress(token, stage="done")
        return Response(content=data, media_type="application/zip")
    except Cancelled:
        _set_progress(token, stage="cancelled")
        raise HTTPException(status_code=499, detail="Cancelled") from None
    except HTTPException:
        raise
    except Exception as exc:
        import torch

        LOGGER.exception("Pixal3D inference failed")
        _set_progress(token, stage="error")
        if isinstance(exc, torch.cuda.OutOfMemoryError):
            raise HTTPException(status_code=507, detail="GPU out of memory") from exc
        raise HTTPException(status_code=500, detail=f"{type(exc).__name__}: {exc}") from exc
    finally:
        _release()
        with _state_lock:  # giữ tiến độ của 20 token gần nhất
            for old in sorted(_progress, key=lambda k: _progress[k].get("updated", 0))[:-20]:
                _progress.pop(old, None)


@app.get("/progress/{token}")
def progress(token: str):
    with _state_lock:
        p = dict(_progress.get(token) or {})
    if not p:
        raise HTTPException(status_code=404, detail="Unknown token")
    p.pop("cancel", None)
    return p


@app.post("/cancel/{token}")
def cancel(token: str):
    _set_progress(token, cancel=True)
    return {"ok": True}


# ───────────────────────────── /convert ─────────────────────────────

def _convert(glb_bytes, fmt):
    import trimesh

    with tempfile.TemporaryDirectory(prefix="image3d-conv-") as temp_dir:
        src = Path(temp_dir) / "model.glb"
        src.write_bytes(glb_bytes)
        mesh = trimesh.load(str(src), force="mesh", process=False)
        if fmt == "stl":
            return mesh.export(file_type="stl"), "model.stl"
        if fmt == "ply":
            colored = mesh.copy()
            colored.visual = mesh.visual.to_color()  # màu đỉnh lấy mẫu từ texture
            return colored.export(file_type="ply", encoding="binary"), "model.ply"
        # OBJ + MTL + texture PNG
        out = Path(temp_dir) / "obj"
        out.mkdir()
        material = getattr(mesh.visual, "material", None)
        image = getattr(material, "baseColorTexture", None)
        if image is not None:
            mesh.visual.material = trimesh.visual.material.SimpleMaterial(image=image.convert("RGB"), diffuse=(255, 255, 255, 255))
        mesh.export(str(out / "model.obj"), file_type="obj", include_texture=True, mtl_name="model.mtl")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            for p in sorted(out.iterdir()):
                z.write(p, p.name)
        return buf.getvalue(), "model_obj.zip"


@app.post("/convert")
async def convert(model: UploadFile = File(...), fmt: str = Form(...)):
    if fmt not in ("obj", "ply", "stl"):
        raise HTTPException(status_code=400, detail="fmt must be obj, ply or stl")
    data = await model.read(1024 * 2**20)
    if data[:4] != b"glTF":
        raise HTTPException(status_code=400, detail="Not a GLB")
    try:
        content, name = await run_in_threadpool(_convert, data, fmt)
    except Exception as exc:
        LOGGER.exception("Conversion failed")
        raise HTTPException(status_code=500, detail=f"{type(exc).__name__}: {exc}") from exc
    return Response(content=content, media_type="application/octet-stream", headers={"X-Filename": name})
