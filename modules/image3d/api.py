"""Flask blueprint /api/image3d/* (core.auth._guard: đăng nhập + quyền "image3d").

Vòng đời job (lưu tại <data>/image3d/jobs/<id>/job.json, sống qua F5 và khởi động lại máy chủ):
  analyzing → analyzed → running → done | error | cancelled

GET    /status                         trạng thái service, preset, tuỳ chọn hợp lệ
GET    /jobs                           job của tôi (lịch sử)
POST   /jobs                           multipart front,right,back,left (+title) → phân tích nền (kiểm tra, tách nền, chuẩn hoá)
GET    /jobs/<id>                      trạng thái + phân tích + tiến độ + báo cáo
POST   /jobs/<id>/start                JSON {preset, overrides, acceptWarnings} → dựng 3D (job nền, xếp hàng GPU)
POST   /jobs/<id>/cancel               huỷ khi đang chờ GPU / đang dựng
GET    /jobs/<id>/file/<path>          ảnh gốc, mặt nạ, ảnh chuẩn hoá, render so sánh, model.glb, report.json
GET    /jobs/<id>/export/<fmt>         glb | obj (zip OBJ+MTL+PNG) | ply (màu đỉnh) | stl
GET    /jobs/<id>/download             zip toàn bộ dự án
DELETE /jobs/<id>
"""

import io
import json
import logging
import os
import re
import secrets
import shutil
import threading
import time
import traceback
import zipfile

from flask import Blueprint, jsonify, request, send_file, send_from_directory

from core import auth, gpu

from . import analysis, pixal3d, settings
from .profiles import FACE_TARGETS, MAX_CANDIDATES, RENDER_PRESETS, TEXTURE_SIZES, resolve

bp = Blueprint("image3d", __name__, url_prefix="/api/image3d")
SOURCE = "https://github.com/TencentARC/Pixal3D"
VERSION = "Pixal3D Multi-View + TRELLIS.2"
JOB_ID = re.compile(r"^[a-f0-9]{12}$")
VIEWS = analysis.VIEWS
EXT = {"PNG": "png", "JPEG": "jpg", "WEBP": "webp"}
EXPORTS = {"obj": "model_obj.zip", "ply": "model.ply", "stl": "model.stl"}
FILE_RE = re.compile(
    r"^(model\.glb|observed\.bin|report\.json|analysis\.json|run\.log|"
    r"(views|cutouts|masks|renders)/(front|right|back|left|front_right|back_right|back_left|front_left|top|bottom)\.png|"
    r"originals/(front|right|back|left|front_right|back_right|back_left|front_left)\.(png|jpg|webp)|"
    # job cũ (trước bản nâng cấp)
    r"preview\.bin|scene\.ply|mesh\.ply|cameras\.json|depth/\d{2}\.jpg|images/\d{2}\.(jpg|png|webp|bmp))$")
ACTIVE = ("analyzing", "running")
_jobs = {}
_lock = threading.Lock()
_logger = logging.getLogger(__name__)


def _root():
    return os.path.join(settings.get()["data_dir"], "jobs")


def _dir(jid):
    return os.path.join(_root(), jid)


def _save(job):
    d = _dir(job["id"])
    os.makedirs(d, exist_ok=True)
    tmp = os.path.join(d, "job.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({k: v for k, v in job.items() if not k.startswith("_")}, f, ensure_ascii=False)
    os.replace(tmp, os.path.join(d, "job.json"))


def _update(job, **kw):
    with _lock:
        job.update(kw)
        _save(job)


def _log(job, line):
    with open(os.path.join(_dir(job["id"]), "run.log"), "a", encoding="utf-8") as f:
        f.write(time.strftime("%H:%M:%S ") + line.rstrip() + "\n")


def _load_all():
    root = _root()
    if not os.path.isdir(root):
        return
    for jid in os.listdir(root):
        if jid in _jobs or not JOB_ID.match(jid):
            continue
        try:
            with open(os.path.join(root, jid, "job.json"), encoding="utf-8") as f:
                job = json.load(f)
        except (OSError, ValueError):
            continue
        if job.get("status") in ACTIVE:
            job.update(status="error", error="Máy chủ khởi động lại khi job đang chạy — hãy chạy lại", msg="")
            _save(job)
        _jobs[jid] = job


def _cleanup(cfg):
    limit = time.time() - cfg["retention_days"] * 86400
    for jid, job in list(_jobs.items()):
        if job.get("created", 0) < limit and job.get("status") not in ACTIVE:
            shutil.rmtree(_dir(jid), ignore_errors=True)
            _jobs.pop(jid, None)


def _dir_size(path):
    return sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(path) for f in fs)


# ───────────────────────────── Phân tích ─────────────────────────────

def _analyze(job):
    """Kiểm tra từng ảnh → tách nền (GPU, BiRefNet) → chuẩn hoá chung → kiểm tra chéo 4 góc."""
    cfg = settings.get()
    d = _dir(job["id"])
    issues, per_view = [], {}
    try:
        _update(job, stage="validate", msg="Đang kiểm tra ảnh")
        originals = {}
        for name in [n for n in analysis.ALL_VIEWS if n in job["originals"]]:
            path = os.path.join(d, "originals", job["originals"][name])
            with open(path, "rb") as f:
                data = f.read()
            im, info, iss = analysis.inspect_original(name, data)
            originals[name], per_view[name] = im, info
            issues += iss
        _log(job, f"validate ok: {json.dumps(per_view, ensure_ascii=False)[:2000]}")

        _update(job, stage="segment", msg="Đang tách nền (BiRefNet)")
        need = {n: im for n, im in originals.items() if not per_view[n]["hasAlpha"]}
        cutouts = {n: im.convert("RGBA") for n, im in originals.items() if per_view[n]["hasAlpha"]}
        if need:
            with gpu.task(f"image3d-seg:{job['id']}", "image3d",
                          on_wait=lambda pos: _update(job, msg=f"Chờ GPU để tách nền ({pos} lượt trước)"),
                          should_abort=lambda: job.get("_cancel")):
                seg = pixal3d.segment(cfg, need)
            for n, (rgba, matted) in seg.items():
                if matted:
                    rgba, fix = analysis.clean_mask(originals[n], rgba)
                    per_view[n]["maskCleanup"] = fix
                cutouts[n] = rgba
                per_view[n]["segmentation"] = "BiRefNet" if matted else "alpha có sẵn"
        for n in cutouts:
            per_view[n].setdefault("segmentation", "alpha có sẵn")

        lr = {"score": None, "swapped": False}
        if all(n in cutouts for n in VIEWS):
            lr["score"] = analysis.lr_orientation_score(cutouts)
            if job.get("lrAuto", True) and lr["score"] < -analysis.THRESHOLDS["lr_swap_score"]:
                swap = analysis.LR_SWAP
                cutouts = {swap.get(n, n): c for n, c in cutouts.items()}
                per_view = {swap.get(n, n): v for n, v in per_view.items()}
                _swap_originals(job, d)
                lr["swapped"] = True
                issues.append(analysis._issue("info", "lr_swapped",
                    f"Ảnh Trái và Phải có vẻ bị đặt ngược (điểm màu {lr['score']:+.2f}: mép gần mặt trước của ảnh cạnh giống màu ảnh Sau hơn ảnh Trước) — đã tự đổi lại. Nếu sai, bấm ⇄ rồi phân tích lại"))
            _log(job, f"lr orientation: {lr}")
        os.makedirs(os.path.join(d, "cutouts"), exist_ok=True)
        os.makedirs(os.path.join(d, "masks"), exist_ok=True)
        for n, rgba in cutouts.items():
            rgba.save(os.path.join(d, "cutouts", f"{n}.png"))
            rgba.getchannel("A").save(os.path.join(d, "masks", f"{n}.png"))
            info, iss = analysis.inspect_cutout(n, rgba)
            per_view[n]["mask"] = info
            issues += iss

        _update(job, stage="normalize", msg="Đang chuẩn hoá tỉ lệ & căn tâm")
        usable = {n: c for n, c in cutouts.items() if not per_view[n]["mask"].get("empty")}
        metrics, norm_meta = {}, None
        if all(n in usable for n in VIEWS):
            normalized, norm_meta = analysis.normalize_views(usable)
            os.makedirs(os.path.join(d, "views"), exist_ok=True)
            for n, im in normalized.items():
                im.save(os.path.join(d, "views", f"{n}.png"))
            _update(job, stage="crossview", msg=f"Đang kiểm tra nhất quán giữa {len(usable)} góc")
            metrics, iss = analysis.cross_view_checks(normalized, per_view, norm_meta)
            issues += iss
        result = {"views": per_view, "issues": issues, "crossView": metrics, "normalization": norm_meta, "lrOrientation": lr,
                  "thresholds": analysis.THRESHOLDS,
                  "blocking": any(i["level"] == "error" for i in issues) or len(usable) < len(per_view)}
        with open(os.path.join(d, "analysis.json"), "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=1)
        _log(job, f"analysis: {len(issues)} issue(s), blocking={result['blocking']}")
        _update(job, status="analyzed", stage="analyzed", msg="", analysis=result)
    except gpu.Aborted:
        _update(job, status="cancelled", msg="", error=None)
    except Exception as exc:
        _logger.exception("Image 3D analysis %s failed", job["id"])
        _log(job, traceback.format_exc())
        _update(job, status="error", msg="", error=f"Phân tích ảnh lỗi: {exc}"[:1000])


# ───────────────────────────── Dựng 3D ─────────────────────────────

def _swap_originals(job, d):
    """Đổi tên file ảnh gốc Trái↔Phải (kể cả góc chéo) cho khớp nhãn sau khi tự đổi hướng."""
    orig, od, moved = dict(job["originals"]), os.path.join(d, "originals"), {}
    for n, fname in orig.items():
        if n in analysis.LR_SWAP:
            os.replace(os.path.join(od, fname), os.path.join(od, fname + ".swap"))
    for n, fname in orig.items():
        if n in analysis.LR_SWAP:
            m = analysis.LR_SWAP[n]
            moved[m] = f"{m}.{fname.rsplit('.', 1)[1]}"
            os.replace(os.path.join(od, fname + ".swap"), os.path.join(od, moved[m]))
    orig = {n: f for n, f in orig.items() if n not in analysis.LR_SWAP}
    orig.update(moved)
    _update(job, originals=orig)


def _run(job, run_cfg):
    cfg = settings.get()
    d = _dir(job["id"])
    token = secrets.token_hex(8)
    started = time.time()
    _update(job, status="running", stage="queue", msg="Đang chờ GPU", started=started, finished=None,
            error=None, config=run_cfg, progress=None)
    _log(job, f"start reconstruction: {json.dumps(run_cfg)}")

    def on_progress(p):
        _update(job, stage=p.get("stage"), progress={k: p.get(k) for k in (
            "stage", "stepsDone", "stepsTotal", "stageStep", "stageTotal", "candidate", "candidates")}, msg="")

    try:
        with gpu.task(f"image3d:{job['id']}", "image3d",
                      on_wait=lambda pos: _update(job, msg=f"Đang chờ GPU ({pos} lượt trước)"),
                      should_abort=lambda: job.get("_cancel")):
            paths = {n: os.path.join(d, "views", f"{n}.png") for n in analysis.ALL_VIEWS
                     if os.path.exists(os.path.join(d, "views", f"{n}.png"))}
            _update(job, stage="upload", msg=f"Đang gửi {len(paths)} ảnh tới Pixal3D")
            z = pixal3d.generate(cfg, paths, run_cfg, token, on_progress, lambda: job.get("_cancel"))
        _update(job, stage="save", msg="Đang lưu kết quả")
        for old in ("renders", "exports"):
            shutil.rmtree(os.path.join(d, old), ignore_errors=True)
        for name in z.namelist():
            if name in ("model.glb", "report.json", "observed.bin") or re.match(r"^renders/[a-z]+\.png$", name):
                target = os.path.join(d, *name.split("/"))
                os.makedirs(os.path.dirname(target), exist_ok=True)
                with open(target, "wb") as f:
                    f.write(z.read(name))
        report = json.loads(z.read("report.json"))
        report["hubTotalSec"] = round(time.time() - started, 1)
        report["storageBytes"] = _dir_size(d)
        with open(os.path.join(d, "report.json"), "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=1)
        _log(job, f"done in {report['hubTotalSec']} s; warnings={report.get('warnings')}")
        _update(job, status="done", stage="done", msg="", finished=time.time(), report=report,
                result={"model": "model.glb", "engine": VERSION, "preset": run_cfg["preset"],
                        "modelBytes": os.path.getsize(os.path.join(d, "model.glb"))})
    except (gpu.Aborted, pixal3d.Cancelled):
        _log(job, "cancelled")
        _update(job, status="cancelled", stage="cancelled", msg="", finished=time.time())
    except Exception as exc:
        _logger.exception("Image 3D job %s failed", job["id"])
        _log(job, traceback.format_exc())
        _update(job, status="error", msg="", finished=time.time(), error=str(exc)[:1000])
    finally:
        job.pop("_cancel", None)


# ───────────────────────────── HTTP ─────────────────────────────

def _get(jid):
    if not JOB_ID.match(jid or "") or jid not in _jobs:
        return None, (jsonify({"error": "Không thấy bản dựng"}), 404)
    job = _jobs[jid]
    if job.get("owner") != auth.current_user()["email"]:
        return None, (jsonify({"error": "Không thấy bản dựng"}), 404)
    return job, None


PUBLIC = ("id", "title", "status", "stage", "msg", "error", "created", "started", "finished", "originals",
          "analysis", "config", "progress", "report", "result", "images", "files", "preset", "version")


def _public(job):
    out = {k: job.get(k) for k in PUBLIC if k in job}
    out["now"] = time.time()
    out["cancelRequested"] = bool(job.get("_cancel"))
    return out


def status():
    cfg = settings.get()
    st = pixal3d.health(cfg)
    problem = pixal3d.check_ready(cfg)
    return {"ready": not problem, "error": problem, "source": SOURCE, "version": VERSION,
            "service": {k: st.get(k) for k in ("busy", "versions", "engine")},
            "method": "Pixal3D: tái dựng sinh (generative) có điều kiện đa góc — 4 ảnh vào cùng một lượt lấy mẫu theo camera rig cố định",
            "presets": {k: {kk: v[kk] for kk in ("label", "pipeline", "steps", "texture_size", "decimation_target", "remesh", "candidates")}
                        for k, v in RENDER_PRESETS.items()},
            "options": {"textureSizes": TEXTURE_SIZES, "faceTargets": FACE_TARGETS, "maxCandidates": MAX_CANDIDATES,
                        "geometry": ["1024_cascade", "1536_cascade"]},
            "exports": {"glb": True, "obj": True, "ply": True, "stl": True, "fbx": False},
            "views": analysis.VIEW_LABELS, "diagonals": analysis.DIAGS, "maxImageMb": cfg["max_image_mb"], "retentionDays": cfg["retention_days"],
            "busy": sum(1 for j in _jobs.values() if j.get("status") in ACTIVE)}


@bp.route("/status")
def status_route():
    return jsonify(status())


@bp.route("/jobs", methods=["GET"])
def list_jobs():
    me = auth.current_user()["email"]
    mine = sorted((j for j in _jobs.values() if j.get("owner") == me), key=lambda j: -j.get("created", 0))
    keys = ("id", "title", "status", "created", "images", "preset", "version")
    out = []
    for j in mine[:50]:
        item = {k: j.get(k) for k in keys}
        item["preset"] = (j.get("config") or {}).get("preset") or j.get("preset")
        rep = j.get("report") or {}
        ious = [v.get("silhouetteIoU") for v in (rep.get("viewMetrics") or {}).values() if v.get("silhouetteIoU") is not None]
        item["meanIoU"] = round(sum(ious) / len(ious), 3) if ious else None
        item["hasModel"] = os.path.isfile(os.path.join(_dir(j["id"]), "model.glb"))
        thumbs = ["renders/front.png", "views/front.png"] + [f"originals/{(j.get('originals') or {}).get('front', '')}"]
        item["thumb"] = next((t for t in thumbs if FILE_RE.match(t) and os.path.isfile(os.path.join(_dir(j["id"]), t))), None)
        out.append(item)
    return jsonify(out)


@bp.route("/jobs", methods=["POST"])
def create_job():
    cfg = settings.get()
    st = status()
    if not st["ready"]:
        return jsonify({"error": st["error"]}), 503
    missing = [analysis.VIEW_LABELS[n] for n in VIEWS if not (request.files.get(n) and request.files[n].filename)]
    if missing:
        return jsonify({"error": "Thiếu ảnh: " + ", ".join(missing) + ". Cần đủ 4 góc Trước, Phải, Sau, Trái."}), 400
    owner = auth.current_user()["email"]
    with _lock:
        _cleanup(cfg)
        if sum(1 for j in _jobs.values() if j.get("owner") == owner and j.get("status") in ACTIVE) >= cfg["max_jobs_per_user"]:
            return jsonify({"error": "Bạn đang có một job đang chạy, đợi xong hoặc huỷ rồi làm tiếp"}), 429
        jid = secrets.token_hex(6)
    d = _dir(jid)
    os.makedirs(os.path.join(d, "originals"), exist_ok=True)
    names = {}
    limit = cfg["max_image_mb"] * 2**20
    try:
        # Góc chéo: service hỗ trợ nhưng ĐO trên vật có ground truth thì 8 góc làm kết quả TỆ hơn hẳn 4 góc
        # (ghế: Chamfer 0.0045 → 0.041) — Pixal3D chỉ được huấn luyện với rig 4 góc → Hub không nhận góc chéo.
        for n in [v for v in VIEWS if request.files.get(v) and request.files[v].filename]:
            f = request.files[n]
            data = f.read(limit + 1)
            if len(data) > limit:
                raise ValueError(f"{analysis.VIEW_LABELS[n]}: lớn hơn {cfg['max_image_mb']} MB")
            try:
                _, fmt = analysis.read_image(data)
            except ValueError as e:
                raise ValueError(f"{analysis.VIEW_LABELS[n]} ({f.filename}): {e}") from None
            names[n] = f"{n}.{EXT[fmt]}"
            with open(os.path.join(d, "originals", names[n]), "wb") as out:
                out.write(data)
    except ValueError as e:
        shutil.rmtree(d, ignore_errors=True)
        return jsonify({"error": str(e)}), 400
    title = (request.form.get("title") or "").strip()[:120] or os.path.splitext(request.files["front"].filename)[0][:80]
    with _lock:
        job = _jobs[jid] = {"id": jid, "owner": owner, "title": title, "created": time.time(), "images": len(names),
                            "originals": names, "version": 2,
                            "lrAuto": request.form.get("lrAuto", "1") != "0", "status": "analyzing", "stage": "validate",
                            "msg": "Đang phân tích ảnh"}
        _save(job)
    threading.Thread(target=_analyze, args=(job,), daemon=True).start()
    return jsonify({"job": jid})


@bp.route("/jobs/<jid>", methods=["GET"])
def get_job(jid):
    job, err = _get(jid)
    return err or jsonify(_public(job))


@bp.route("/jobs/<jid>/start", methods=["POST"])
def start_job(jid):
    job, err = _get(jid)
    if err:
        return err
    if job.get("version") != 2:
        return jsonify({"error": "Job tạo bằng phiên bản cũ — hãy tải lại 4 ảnh"}), 409
    if job.get("status") not in ("analyzed", "done", "error", "cancelled") or not job.get("analysis"):
        return jsonify({"error": "Job chưa phân tích xong hoặc đang chạy"}), 409
    an = job["analysis"]
    if an.get("blocking"):
        return jsonify({"error": "Ảnh có lỗi chặn (xem phần Phân tích) — hãy thay ảnh rồi phân tích lại"}), 400
    body = request.get_json(silent=True) or {}
    warns = [i for i in an.get("issues", []) if i["level"] == "warn"]
    if warns and not body.get("acceptWarnings"):
        return jsonify({"error": "Có cảnh báo về ảnh — xác nhận để tiếp tục", "needConfirm": True}), 409
    try:
        run_cfg = resolve(body.get("preset", "high"), body.get("overrides") or {})
    except (ValueError, TypeError) as e:
        return jsonify({"error": str(e)}), 400
    cfg = settings.get()
    owner = job["owner"]
    with _lock:
        if sum(1 for j in _jobs.values() if j.get("owner") == owner and j.get("status") in ACTIVE) >= cfg["max_jobs_per_user"]:
            return jsonify({"error": "Bạn đang có một job đang chạy"}), 429
        job["status"] = "running"
        job.pop("_cancel", None)
    threading.Thread(target=_run, args=(job, run_cfg), daemon=True).start()
    return jsonify({"ok": True})


@bp.route("/jobs/<jid>/cancel", methods=["POST"])
def cancel_job(jid):
    job, err = _get(jid)
    if err:
        return err
    if job.get("status") not in ACTIVE:
        return jsonify({"error": "Job không chạy"}), 409
    job["_cancel"] = True
    _log(job, "cancel requested")
    return jsonify({"ok": True})


@bp.route("/jobs/<jid>", methods=["DELETE"])
def delete_job(jid):
    job, err = _get(jid)
    if err:
        return err
    if job.get("status") in ACTIVE:
        return jsonify({"error": "Job đang chạy — huỷ trước"}), 409
    shutil.rmtree(_dir(jid), ignore_errors=True)
    _jobs.pop(jid, None)
    return jsonify({"ok": True})


@bp.route("/jobs/<jid>/file/<path:name>")
def job_file(jid, name):
    job, err = _get(jid)
    if err:
        return err
    if not FILE_RE.match(name) or not os.path.isfile(os.path.join(_dir(jid), name)):
        return jsonify({"error": "Không có file này"}), 404
    attachment = name in {"model.glb", "scene.ply", "mesh.ply"}
    resp = send_from_directory(_dir(jid), name, max_age=0, as_attachment=attachment,
                               download_name=f"{jid}-{name}" if attachment else None)
    resp.headers["Cache-Control"] = "private, no-cache"
    return resp


_convert_lock = threading.Lock()


@bp.route("/jobs/<jid>/export/<fmt>")
def export(jid, fmt):
    job, err = _get(jid)
    if err:
        return err
    d = _dir(jid)
    glb = os.path.join(d, "model.glb")
    if not os.path.isfile(glb):
        return jsonify({"error": "Chưa có mô hình"}), 409
    stem = re.sub(r"[^\w\-]+", "_", job.get("title") or jid)[:60] or jid
    if fmt == "glb":
        return send_file(glb, as_attachment=True, download_name=f"{stem}.glb")
    if fmt == "fbx":
        return jsonify({"error": "FBX chưa hỗ trợ: máy chủ không có bộ chuyển đổi FBX (Blender/Autodesk FBX SDK). Dùng GLB hoặc OBJ."}), 501
    if fmt not in EXPORTS:
        return jsonify({"error": "Định dạng không hỗ trợ"}), 400
    target = os.path.join(d, "exports", EXPORTS[fmt])
    with _convert_lock:
        if not os.path.isfile(target):
            try:
                content, _ = pixal3d.convert(settings.get(), glb, fmt)
            except (pixal3d.Pixal3DError, pixal3d.Cancelled) as e:
                return jsonify({"error": f"Xuất {fmt.upper()} lỗi: {e}"}), 502
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with open(target + ".tmp", "wb") as f:
                f.write(content)
            os.replace(target + ".tmp", target)
            _log(job, f"export {fmt}: {len(content)} bytes")
    ext = os.path.splitext(EXPORTS[fmt])[1]
    name = f"{stem}_obj.zip" if fmt == "obj" else f"{stem}{ext}"
    return send_file(target, as_attachment=True, download_name=name)


README = """Image 3D — PM Tools ({date})

model.glb        Mô hình 3D có texture PBR (glTF 2.0, texture WebP). Mở bằng Blender, three.js, Windows 3D Viewer.
exports/         OBJ+MTL+PNG / PLY (màu đỉnh) / STL nếu đã xuất.
originals/       4 ảnh gốc Trước/Phải/Sau/Trái.
cutouts/, masks/ Ảnh đã tách nền và mặt nạ.
views/           4 ảnh đã chuẩn hoá (cùng tỉ lệ, căn tâm) — đúng đầu vào của mô hình.
renders/         Mô hình render lại từ 4 góc + trên/dưới để so với ảnh gốc.
analysis.json    Kết quả kiểm tra ảnh và nhất quán giữa các góc.
report.json      Cấu hình, thời gian, VRAM, chỉ số silhouette/màu, thống kê lưới.
run.log          Nhật ký xử lý.

Phương pháp: {method}
Engine: {version}. Vùng không thấy trong 4 ảnh (đỉnh, đáy, khe khuất) là do mô hình suy ra.
"""


@bp.route("/jobs/<jid>/download")
def download(jid):
    job, err = _get(jid)
    if err:
        return err
    d = _dir(jid)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(d):
            for fn in sorted(files):
                if fn.endswith(".tmp"):
                    continue
                full = os.path.join(root, fn)
                z.write(full, os.path.relpath(full, d).replace(os.sep, "/"))
        z.writestr("DOC-TRUOC.txt", README.format(date=time.strftime("%Y-%m-%d"), version=VERSION, method=status()["method"]))
    buf.seek(0)
    return send_file(buf, mimetype="application/zip", as_attachment=True, download_name=f"image3d-{jid}.zip")


def init_app(app):
    _load_all()
    app.register_blueprint(bp)
