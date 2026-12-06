"""Standalone Pixal3D multi-view inference service."""

import gc
import json
import logging
import os
import tempfile
import threading
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image
from starlette.concurrency import run_in_threadpool

from image3d_profiles import RENDER_PRESETS
from image3d_view_preprocess import square_view

LOGGER = logging.getLogger("image3d")
MODEL_PATH = os.environ.get("PIXAL3D_MODEL", "TencentARC/Pixal3D")
CONFIG_FILE = os.environ.get("PIXAL3D_CONFIG", "pipeline_mv.json")
REMBG_MODEL = "ZhengPeng7/BiRefNet"
MAX_IMAGE_BYTES = 64 * 1024 * 1024
VIEW_NAMES = ("front", "right", "back", "left")
CAMERA_RIG = Path(__file__).with_name("camera_rig.json")
_state_lock = threading.Lock()
_inference_lock = threading.Lock()
_state = {"ready": False, "loading": True, "error": None, "busy": False}
_pipeline = None
_inference_module = None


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
    runtime_config.parent.mkdir(parents=True, exist_ok=True)
    runtime_config.write_text(json.dumps(config), encoding="utf-8")
    LOGGER.info("Using public background-removal model %s", REMBG_MODEL)
    return runtime_dir


def _load_pipeline():
    global _pipeline, _inference_module
    try:
        import inference_mv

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
            _state.update(
                ready=False,
                loading=False,
                error=f"{type(exc).__name__}: {exc}",
            )
        return
    with _state_lock:
        _pipeline = pipeline
        _inference_module = inference_mv
        _state.update(ready=True, loading=False, error=None)
    LOGGER.info("Pixal3D multi-view pipeline ready at resolution %s", RESOLUTION)


@asynccontextmanager
async def lifespan(_app):
    threading.Thread(target=_load_pipeline, name="pixal3d-model-loader", daemon=True).start()
    yield


app = FastAPI(
    title="Pixal3D standalone inference",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
)


@app.get("/health")
def health():
    with _state_lock:
        state = dict(_state)
    state.update(
        engine="Pixal3D Multi-View + TRELLIS.2",
        resolution=RENDER_PRESETS["quality"]["resolution"],
    )
    return state


@app.get("/health/ready")
def health_ready():
    with _state_lock:
        state = dict(_state)
    if not state["ready"]:
        raise HTTPException(
            status_code=503,
            detail=state["error"] or "Pixal3D model is loading",
        )
    return {"ready": True}


def _validate_image(data: bytes, view_name: str) -> Image.Image:
    if not data:
        raise HTTPException(status_code=400, detail=f"Empty {view_name} view")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail=f"{view_name} view exceeds 64 MB")
    try:
        with Image.open(BytesIO(data)) as image:
            image.verify()
        with Image.open(BytesIO(data)) as image:
            image.load()
            validated = image.copy()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid {view_name} image: {exc}") from exc
    if validated.width < 16 or validated.height < 16:
        raise HTTPException(status_code=400, detail=f"{view_name} view is too small")
    return validated


def _inference(view_bytes: dict[str, bytes], seed: int, preset: str) -> bytes:
    import cumesh
    import numpy as np
    import o_voxel
    import torch

    with _state_lock:
        pipeline = _pipeline
        inference_module = _inference_module
    if pipeline is None or inference_module is None:
        raise HTTPException(status_code=503, detail="Pixal3D model is not ready")

    with tempfile.TemporaryDirectory(prefix="image3d-") as temp_dir:
        views_dir = Path(temp_dir)
        rembg = inference_module.make_rembg(pipeline)
        for name in VIEW_NAMES:
            image = _validate_image(view_bytes[name], name)
            path = f"{name}.png"
            mode = "RGBA" if "A" in image.getbands() or "transparency" in image.info else "RGB"
            normalized = image.convert(mode)
            try:
                normalized.save(views_dir / path, format="PNG")
            finally:
                normalized.close()
                image.close()
            rgba, _ = inference_module.load_rgba(
                str(views_dir / path),
                rembg=rembg,
            )
            square = square_view(rgba)
            try:
                square.save(views_dir / path, format="PNG")
            finally:
                square.close()
                rgba.close()
        rig = json.loads(CAMERA_RIG.read_text(encoding="utf-8"))
        (views_dir / "transforms.json").write_text(json.dumps(rig), encoding="utf-8")
        views = inference_module.load_views(
            str(views_dir),
            rembg=rembg,
        )
        inference_module.check_main_view(views)
        torch.manual_seed(seed)

        settings = RENDER_PRESETS[preset]
        ss_sampler = {
            "steps": settings["steps"],
            "guidance_strength": 7.5,
            "guidance_rescale": 0.7,
            "rescale_t": 5.0,
        }
        shape_sampler = {
            "steps": settings["steps"],
            "guidance_strength": 7.5,
            "guidance_rescale": 0.5,
            "rescale_t": 3.0,
        }
        tex_sampler = {
            "steps": settings["steps"],
            "guidance_strength": 1.0,
            "guidance_rescale": 0.0,
            "rescale_t": 3.0,
        }
        mesh_list, (_, _, resolution) = pipeline.run_mv(
            views,
            seed=seed,
            sparse_structure_sampler_params=ss_sampler,
            shape_slat_sampler_params=shape_sampler,
            tex_slat_sampler_params=tex_sampler,
            return_latent=True,
            pipeline_type=f"{settings['resolution']}_cascade",
            max_num_tokens=settings["max_num_tokens"],
        )
        mesh = mesh_list[0]
        cleanup = cumesh.CuMesh()
        cleanup.init(mesh.vertices.cuda(), mesh.faces.cuda())
        cleanup.remove_small_connected_components(0.035)
        vertices, faces = cleanup.read()
        glb = o_voxel.postprocess.to_glb(
            vertices=vertices,
            faces=faces,
            attr_volume=mesh.attrs,
            coords=mesh.coords,
            attr_layout=pipeline.pbr_attr_layout,
            grid_size=resolution,
            aabb=[[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]],
            decimation_target=settings["decimation_target"],
            texture_size=settings["texture_size"],
            remesh=settings["remesh"],
            remesh_band=1,
            remesh_project=0,
            use_tqdm=True,
        )
        glb.apply_transform(np.array([
            [-1, 0, 0, 0],
            [0, 0, -1, 0],
            [0, -1, 0, 0],
            [0, 0, 0, 1],
        ], dtype=np.float64))
        output_path = views_dir / "model.glb"
        glb.export(str(output_path), extension_webp=True)
        return output_path.read_bytes()


async def _read_view(upload: UploadFile, name: str) -> bytes:
    data = await upload.read(MAX_IMAGE_BYTES + 1)
    if not data:
        raise HTTPException(status_code=400, detail=f"Empty {name} view")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail=f"{name} view exceeds 64 MB")
    return data


@app.post("/generate")
async def generate(
    front: UploadFile = File(...),
    right: UploadFile = File(...),
    back: UploadFile = File(...),
    left: UploadFile = File(...),
    seed: int = Form(42),
    preset: str = Form("quality"),
):
    if preset not in RENDER_PRESETS:
        raise HTTPException(status_code=400, detail="Invalid render preset")
    with _state_lock:
        ready = _state["ready"]
        error = _state["error"]
    if not ready:
        raise HTTPException(status_code=503, detail=error or "Pixal3D model is loading")
    if not _inference_lock.acquire(blocking=False):
        raise HTTPException(status_code=429, detail="Pixal3D GPU is busy")

    try:
        uploads = {"front": front, "right": right, "back": back, "left": left}
        view_bytes = {
            name: await _read_view(uploads[name], name)
            for name in VIEW_NAMES
        }
        with _state_lock:
            _state["busy"] = True
        glb = await run_in_threadpool(_inference, view_bytes, seed, preset)
        return Response(
            content=glb,
            media_type="model/gltf-binary",
            headers={"X-Model-Bytes": str(len(glb))},
        )
    except HTTPException:
        raise
    except Exception as exc:
        LOGGER.exception("Pixal3D inference failed")
        raise HTTPException(status_code=500, detail=f"{type(exc).__name__}: {exc}") from exc
    finally:
        with _state_lock:
            _state["busy"] = False
        _inference_lock.release()
        gc.collect()
        try:
            import torch

            if torch.cuda.is_available():
                torch.cuda.empty_cache()
        except ImportError:
            LOGGER.exception("Could not import torch while clearing CUDA cache")
