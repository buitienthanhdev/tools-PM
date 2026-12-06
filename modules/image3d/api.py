"""Flask blueprint /api/image3d/* (core.auth._guard: đăng nhập + quyền "image3d").

POST   /jobs  (multipart: images[]) → job nền gửi ảnh tới Pixal3D standalone service
GET    /jobs                                   → job của tôi
GET    /jobs/<id>                              → trạng thái + kết quả
GET    /jobs/<id>/file/<model.glb|views/NAME.png|images/NN.ext>
GET    /jobs/<id>/download                     → zip kết quả và ảnh gốc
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
from PIL import Image

from core import auth, gpu

from . import pixal3d, settings
from .profiles import RENDER_PRESETS

bp = Blueprint("image3d", __name__, url_prefix="/api/image3d")
SOURCE = "https://github.com/TencentARC/Pixal3D"
VERSION = "Pixal3D Multi-View + TRELLIS.2 standalone"
JOB_ID = re.compile(r"^[a-f0-9]{12}$")
EXTS = {".jpg": "jpg", ".jpeg": "jpg", ".png": "png", ".webp": "webp", ".bmp": "bmp"}
STAGES = {"queue": 0, "prepare": 1, "generate": 2, "export": 3, "done": 4}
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
        json.dump(job, f, ensure_ascii=False)
    os.replace(tmp, os.path.join(d, "job.json"))


def _update(job, **kw):
    job.update(kw)
    _save(job)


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
        if job.get("status") == "running":
            job.update(status="error", error="Máy chủ khởi động lại khi đang dựng — hãy chạy lại", msg="")
        _jobs[jid] = job


def _cleanup(cfg):
    limit = time.time() - cfg["retention_days"] * 86400
    for jid, job in list(_jobs.items()):
        if job.get("created", 0) < limit and job.get("status") != "running":
            shutil.rmtree(_dir(jid), ignore_errors=True)
            _jobs.pop(jid, None)


def _problems(cfg):
    error = pixal3d.check_ready(cfg)
    return [error] if error else []


def _run(job):
    cfg = settings.get()
    logs = []

    def progress(stage, msg):
        _update(job, stage=stage, msg=msg)

    def on_wait(position):
        _update(job, stage=STAGES["queue"], msg=f"Đang chờ GPU ({position} lượt trước)")

    _update(job, stage=STAGES["prepare"], msg="Đang chuẩn bị ảnh 4 góc", started=time.time())
    try:
        with gpu.task(f"image3d:{job['id']}", "image3d", on_wait=on_wait):
            result = pixal3d.reconstruct(
                _dir(job["id"]),
                cfg,
                logs,
                progress,
                job.get("preset", "quality"),
            )
        with open(os.path.join(_dir(job["id"]), "result.json"), "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False)
        _update(job, status="done", stage=STAGES["done"], msg="", result=result, finished=time.time())
    except Exception as exc:
        _logger.exception("Image 3D job %s failed", job["id"])
        logs.append(f"{type(exc).__name__}: {exc}\n")
        logs.append(traceback.format_exc())
        _update(job, status="error", msg="", finished=time.time(), error=str(exc)[:1000])
    finally:
        with open(os.path.join(_dir(job["id"]), "run.log"), "w", encoding="utf-8") as f:
            f.writelines(logs[-2000:])


def _get(jid):
    if not JOB_ID.match(jid or "") or jid not in _jobs:
        return None, (jsonify({"error": "Không thấy bản dựng"}), 404)
    job = _jobs[jid]
    if job.get("owner") != auth.current_user()["email"]:
        return None, (jsonify({"error": "Không thấy bản dựng"}), 404)
    return job, None


def _public(job):
    return {k: job.get(k) for k in ("id", "title", "status", "stage", "msg", "error", "created", "images", "files", "preset", "result")}


def status():
    cfg = settings.get()
    probs = _problems(cfg)
    return {"ready": not probs, "error": "; ".join(probs) or None, "source": SOURCE,
            "version": VERSION, "workflow": "Pixal3D native multi-view inference",
            "presets": {name: preset["label"] for name, preset in RENDER_PRESETS.items()},
            "minImages": 1, "maxImages": 1, "maxImageMb": cfg["max_image_mb"],
            "retentionDays": cfg["retention_days"],
            "busy": sum(1 for j in _jobs.values() if j.get("status") == "running")}


@bp.route("/status")
def status_route():
    return jsonify(status())


@bp.route("/jobs", methods=["GET"])
def list_jobs():
    me = auth.current_user()["email"]
    mine = sorted((j for j in _jobs.values() if j.get("owner") == me), key=lambda j: -j.get("created", 0))
    return jsonify([{k: j.get(k) for k in ("id", "title", "status", "created", "images")} for j in mine[:30]])


@bp.route("/jobs", methods=["POST"])
def create_job():
    cfg = settings.get()
    st = status()
    if not st["ready"]:
        return jsonify({"error": st["error"]}), 503
    files = [f for f in request.files.getlist("images") if f and f.filename]
    if len(files) != 1:
        return jsonify({"error": "Workflow Pixal3D cần đúng 1 ảnh bảng gồm 4 góc nhìn"}), 400
    preset = request.form.get("preset", "quality")
    if preset not in RENDER_PRESETS:
        return jsonify({"error": "Chế độ dựng phải là fast hoặc quality"}), 400
    owner = auth.current_user()["email"]
    with _lock:
        _cleanup(cfg)
        if sum(1 for j in _jobs.values() if j.get("owner") == owner and j.get("status") == "running") >= cfg["max_jobs_per_user"]:
            return jsonify({"error": "Bạn đang có một bản dựng đang chạy, đợi xong rồi làm tiếp"}), 429
        jid = secrets.token_hex(6)
    d = _dir(jid)
    os.makedirs(os.path.join(d, "images"), exist_ok=True)
    names = []
    try:
        for i, f in enumerate(files):
            ext = EXTS.get(os.path.splitext(f.filename)[1].lower())
            if not ext:
                raise ValueError(f"{f.filename}: chỉ nhận JPG, PNG, WEBP, BMP")
            data = f.read(cfg["max_image_mb"] * 2**20 + 1)
            if len(data) > cfg["max_image_mb"] * 2**20:
                raise ValueError(f"{f.filename}: lớn hơn {cfg['max_image_mb']} MB")
            try:
                with Image.open(io.BytesIO(data)) as im:
                    im.verify()
            except Exception:
                raise ValueError(f"{f.filename}: không đọc được ảnh") from None
            names.append(f"{i + 1:02d}.{ext}")
            with open(os.path.join(d, "images", names[-1]), "wb") as out:
                out.write(data)
    except ValueError as e:
        shutil.rmtree(d, ignore_errors=True)
        return jsonify({"error": str(e)}), 400
    title = (request.form.get("title") or "").strip()[:120] or os.path.splitext(files[0].filename)[0][:80] + (
        f" (+{len(files) - 1} ảnh)" if len(files) > 1 else "")
    with _lock:
        job = _jobs[jid] = {"id": jid, "owner": owner, "title": title, "created": time.time(), "images": len(files), "files": names, "preset": preset,
                            "status": "running", "stage": STAGES["queue"],
                            "msg": "Đang chờ GPU" if st["busy"] else "Đang khởi động"}
        _save(job)
    threading.Thread(target=_run, args=(job,), daemon=True).start()
    return jsonify({"job": jid})


@bp.route("/jobs/<jid>", methods=["GET"])
def get_job(jid):
    job, err = _get(jid)
    return err or jsonify(_public(job))


@bp.route("/jobs/<jid>", methods=["DELETE"])
def delete_job(jid):
    job, err = _get(jid)
    if err:
        return err
    if job.get("status") == "running":
        return jsonify({"error": "Bản dựng đang chạy"}), 409
    shutil.rmtree(_dir(jid), ignore_errors=True)
    _jobs.pop(jid, None)
    return jsonify({"ok": True})


@bp.route("/jobs/<jid>/file/<path:name>")
def job_file(jid, name):
    job, err = _get(jid)
    if err:
        return err
    if not re.match(
        r"^(model\.glb|views/(front|right|back|left)\.png|preview\.bin|scene\.ply|mesh\.ply|cameras\.json|depth/\d{2}\.jpg|images/\d{2}\.(jpg|png|webp|bmp))$",
        name,
    ):
        return jsonify({"error": "Không có file này"}), 404
    attachment = name in {"model.glb", "scene.ply", "mesh.ply"}
    resp = send_from_directory(_dir(jid), name, max_age=0, as_attachment=attachment,
                               download_name=f"{jid}-{name}" if attachment else None)
    resp.headers["Cache-Control"] = "private, no-cache"
    return resp


README = """Image 3D — PM Tools ({date})

model.glb     Mô hình 3D có texture, mở bằng Blender hoặc trình xem GLB/glTF.
views/        Bốn ảnh góc nhìn đầu vào đã tách từ ảnh bảng.
images/       Ảnh bảng 4 góc đã tải lên.

Dựng bằng Pixal3D Multi-View + TRELLIS.2 độc lập: {workflow}.
Thứ tự ảnh đầu vào từ trái sang phải: Front, Left, Back, Right.
"""

LEGACY_README = """Image 3D — PM Tools ({date})

scene.ply     Đám mây điểm màu dày ({points} điểm).
mesh.ply      Lưới Poisson nếu COLMAP tạo được.
cameras.json  Vị trí/góc chụp COLMAP đã ước lượng cho {registered} ảnh.
images/       Ảnh gốc đã tải lên.

Mở PLY bằng MeshLab, CloudCompare hoặc Blender (File > Import > PLY).
Dựng bằng COLMAP {version}; chất lượng: {quality}.
"""


@bp.route("/jobs/<jid>/download")
def download(jid):
    job, err = _get(jid)
    if err:
        return err
    if job.get("status") != "done":
        return jsonify({"error": "Bản dựng chưa xong"}), 409
    d, r = _dir(jid), job.get("result") or {}
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for fn in ("model.glb", "scene.ply", "mesh.ply", "cameras.json"):
            path = os.path.join(d, fn)
            if os.path.isfile(path):
                z.write(path, fn)
        for sub in ("depth", "images", "views"):
            folder = os.path.join(d, sub)
            if os.path.isdir(folder):
                for fn in sorted(os.listdir(folder)):
                    z.write(os.path.join(folder, fn), f"{sub}/{fn}")
        if r.get("model"):
            readme = README.format(
                date=time.strftime("%Y-%m-%d"),
                version=VERSION,
                workflow=r.get("workflow", "3d_pixal3d_multi_views"),
            )
        else:
            readme = LEGACY_README.format(
                date=time.strftime("%Y-%m-%d"),
                points=r.get("points"),
                registered=r.get("registered"),
                version=r.get("colmapVersion", "legacy"),
                quality=r.get("quality"),
            )
        z.writestr("DOC-TRUOC.txt", readme)
    buf.seek(0)
    return send_file(buf, mimetype="application/zip", as_attachment=True, download_name=f"image3d-{jid}.zip")


def init_app(app):
    _load_all()
    app.register_blueprint(bp)
