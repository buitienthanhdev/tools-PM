"""Flask blueprint /api/image3d/* (core.auth._guard: đăng nhập + quyền "image3d").

POST   /jobs  (multipart: images[], conf, mode) → job nền chạy VGGT trong venv GPU riêng (runner.py)
GET    /jobs                                   → job của tôi
GET    /jobs/<id>                              → trạng thái + kết quả
GET    /jobs/<id>/file/<preview.bin|scene.ply|cameras.json|depth/NN.jpg|images/NN.ext>
GET    /jobs/<id>/download                     → zip (scene.ply, cameras.json, depth/, ảnh gốc)
DELETE /jobs/<id>
"""

import io
import json
import os
import re
import secrets
import shutil
import subprocess
import threading
import time
import zipfile

from flask import Blueprint, jsonify, request, send_file, send_from_directory
from PIL import Image

from core import auth

from . import settings

bp = Blueprint("image3d", __name__, url_prefix="/api/image3d")
HERE = os.path.dirname(os.path.abspath(__file__))
VENDOR = os.path.join(HERE, "vendor", "vggt")
RUNNER = os.path.join(HERE, "runner.py")
SOURCE = "https://github.com/facebookresearch/vggt"
SOURCE_COMMIT = "a288dd0"
JOB_ID = re.compile(r"^[a-f0-9]{12}$")
EXTS = {".jpg": "jpg", ".jpeg": "jpg", ".png": "png", ".webp": "webp", ".bmp": "bmp"}
STAGES = {"queue": 0, "load": 1, "infer": 2, "export": 3, "done": 4}
_jobs = {}
_lock = threading.Lock()
_gpu = threading.Semaphore(1)  # một lượt VGGT trên GPU một lúc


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
    out = []
    if not os.path.isfile(cfg["python"]):
        out.append(f"Chưa có Python GPU ({cfg['python']})")
    if not os.path.isfile(cfg["weights"]):
        out.append("Chưa tải trọng số VGGT-1B (scripts/setup_image3d.py)")
    if not os.path.isfile(os.path.join(VENDOR, "vggt", "models", "vggt.py")):
        out.append("Thiếu mã nguồn vendor/vggt")
    return out


def _friendly(log):
    if "out of memory" in log.lower():
        return "GPU hết bộ nhớ (máy chủ đang bận việc khác?) — thử ít ảnh hơn hoặc chạy lại sau"
    if "Không thấy GPU" in log:
        return "Máy chủ không thấy GPU CUDA"
    tail = [x for x in log.strip().splitlines() if x.strip() and not x.startswith("@@")][-1:]
    return "Lỗi khi dựng 3D" + (f": {tail[0][:300]}" if tail else "")


def _run(job):
    cfg = settings.get()
    d = _dir(job["id"])
    with _gpu:
        _update(job, stage=1, msg="Nạp model VGGT-1B lên GPU", started=time.time())
        env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUNBUFFERED="1")
        cmd = [cfg["python"], "-I", "-X", "utf8", RUNNER, d, cfg["weights"], VENDOR, str(job["conf"]), job["mode"]]
        log, killed = [], []
        try:
            p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env, text=True,
                                 encoding="utf-8", errors="replace", creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            killer = threading.Timer(cfg["timeout"], lambda: (killed.append(1), p.kill()))
            killer.start()
            for line in p.stdout:
                log.append(line)
                m = re.match(r"^@@ (\w+) (.*)", line.strip())
                if m and m.group(1) in STAGES:
                    _update(job, stage=STAGES[m.group(1)], msg=m.group(2))
            p.wait()
            killer.cancel()
        except OSError as e:
            log.append(str(e))
            p = None
        text = "".join(log)[-20000:]
        with open(os.path.join(d, "run.log"), "w", encoding="utf-8") as f:
            f.write(text)
        if p is not None and p.returncode == 0 and os.path.isfile(os.path.join(d, "result.json")):
            with open(os.path.join(d, "result.json"), encoding="utf-8") as f:
                _update(job, status="done", stage=4, msg="", result=json.load(f), finished=time.time())
        else:
            _update(job, status="error", msg="", finished=time.time(),
                    error="Quá thời gian cho phép" if killed else _friendly(text))


def _get(jid):
    if not JOB_ID.match(jid or "") or jid not in _jobs:
        return None, (jsonify({"error": "Không thấy bản dựng"}), 404)
    job = _jobs[jid]
    if job.get("owner") != auth.current_user()["email"]:
        return None, (jsonify({"error": "Không thấy bản dựng"}), 404)
    return job, None


def _public(job):
    return {k: job.get(k) for k in ("id", "title", "status", "stage", "msg", "error", "created", "images", "files", "conf", "mode", "result")}


def status():
    cfg = settings.get()
    probs = _problems(cfg)
    return {"ready": not probs, "error": "; ".join(probs) or None, "source": SOURCE, "commit": SOURCE_COMMIT,
            "maxImages": cfg["max_images"], "maxImageMb": cfg["max_image_mb"], "retentionDays": cfg["retention_days"],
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
    if not files:
        return jsonify({"error": "Chọn ít nhất 1 ảnh"}), 400
    if len(files) > cfg["max_images"]:
        return jsonify({"error": f"Tối đa {cfg['max_images']} ảnh mỗi lần"}), 400
    try:
        conf = min(max(float(request.form.get("conf", cfg["conf_pct"])), 0.0), 95.0)
    except ValueError:
        conf = cfg["conf_pct"]
    mode = "pad" if request.form.get("mode") == "pad" else "crop"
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
        job = _jobs[jid] = {"id": jid, "owner": owner, "title": title, "created": time.time(), "images": len(files), "files": names,
                            "conf": conf, "mode": mode, "status": "running", "stage": 0,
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
    if not re.match(r"^(preview\.bin|scene\.ply|cameras\.json|depth/\d{2}\.jpg|images/\d{2}\.(jpg|png|webp|bmp))$", name):
        return jsonify({"error": "Không có file này"}), 404
    resp = send_from_directory(_dir(jid), name, max_age=0, as_attachment=name == "scene.ply",
                               download_name=f"{jid}-scene.ply" if name == "scene.ply" else None)
    resp.headers["Cache-Control"] = "private, no-cache"
    return resp


README = """Image 3D — PM Tools ({date})

scene.ply     Đám mây điểm màu ({points} điểm). Mở bằng MeshLab, CloudCompare, Blender (File > Import > PLY).
cameras.json  Vị trí/góc chụp ước lượng của từng ảnh (OpenCV, extrinsic world-to-camera; ảnh đã resize {w}x{h}).
depth/        Bản đồ độ sâu từng ảnh (sáng = gần).
images/       Ảnh gốc.

Dựng bằng VGGT (Visual Geometry Grounded Transformer), {source} @ {commit} — VGGT License;
trọng số facebook/VGGT-1B chỉ dùng phi thương mại.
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
        for fn in ("scene.ply", "cameras.json"):
            z.write(os.path.join(d, fn), fn)
        for sub in ("depth", "images"):
            for fn in sorted(os.listdir(os.path.join(d, sub))):
                z.write(os.path.join(d, sub, fn), f"{sub}/{fn}")
        z.writestr("DOC-TRUOC.txt", README.format(date=time.strftime("%Y-%m-%d"), points=r.get("points"),
                                                  w=(r.get("size") or [0, 0])[0], h=(r.get("size") or [0, 0])[1],
                                                  source=SOURCE, commit=SOURCE_COMMIT))
    buf.seek(0)
    return send_file(buf, mimetype="application/zip", as_attachment=True, download_name=f"image3d-{jid}.zip")


def init_app(app):
    _load_all()
    app.register_blueprint(bp)
