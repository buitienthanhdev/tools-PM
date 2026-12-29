"""Tình trạng hệ thống, file tải lên, giao diện SPA, xử lý lỗi chung."""

import gzip
import mimetypes
import os
import re
import threading
import time
import traceback
from pathlib import Path

from flask import Blueprint, Response, current_app, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException

from core import analytics, assets, gpu, gpu_procs, gpu_switch
from core import config as hubcfg
from core.jobs import UPLOAD_DIR
from routes import image, speech

bp = Blueprint("system", __name__)
STATIC_DIR = os.path.join(hubcfg.BASE_DIR, "static")
SERVER_START_TIME = time.time()


# ── API: Tình trạng từng công cụ + GPU ───────────────────────
def _tools_health():
    from core import llm

    out = {}
    out["whisper"] = {
        "ok": True,
        "detail": f"đã nạp: {', '.join(speech._wmodel) or 'chưa nạp model nào'}",
    }
    vox_dir = Path(__file__).resolve().parent.parent / "voxcpm"
    out["voxcpm"] = {
        "ok": vox_dir.is_dir(),
        "detail": "mã nguồn có sẵn" if vox_dir.is_dir() else "thiếu mã nguồn VoxCPM",
    }
    exe, _ = image._esrgan_exe()
    out["image"] = {
        "ok": bool(exe),
        "detail": "Real-ESRGAN sẵn sàng" if exe else "thiếu realesrgan-ncnn-vulkan.exe",
    }
    for tool in ("genreport", "legal", "reviewingcv"):
        key = "cv" if tool == "reviewingcv" else tool
        st = llm.status(hubcfg.model(key))
        out[tool] = {
            "ok": st["ok"],
            "detail": st.get("error") or f"AI local: {st['model']}",
        }
    try:
        import urllib.request

        urllib.request.urlopen("http://127.0.0.1:4174/", timeout=3)
        out["spacet"] = {"ok": True, "detail": "cổng SpaceT đang chạy"}
    except Exception as e:
        out["spacet"] = {
            "ok": False,
            "detail": f"cổng SpaceT không phản hồi ({type(e).__name__})",
        }
    if current_app.config.get("FEATURES", {}).get("accounting"):
        from modules.accounting import health as accounting_health

        out["accounting"] = accounting_health.status()
    if current_app.config.get("FEATURES", {}).get("video"):
        from modules.video_workspace import models as video_models

        caps = video_models.capabilities() or {}
        probs = video_models.env_problems() + ([caps["error"]] if caps.get("error") else [])
        out["video"] = {"ok": bool(caps.get("ok")) and not probs,
                        "detail": "; ".join(probs) if probs else (f"RVE PyTorch {caps.get('torch')} · {', '.join(caps.get('gpus') or [])}"
                                                                  if caps else "đang kiểm tra GPU…")}
    return out


@bp.route("/api/ping")
def api_ping():
    """Cho watchdog: không đụng torch/GPU/đĩa, trả lời ngay cả khi server đang bận."""
    return jsonify({"ok": True})


@bp.route("/api/health/tools")
def api_health_tools():
    return jsonify({"tools": _tools_health(), "gpu": gpu.status()})


@bp.route("/api/gpu/status")
def api_gpu_status():
    return jsonify(gpu.status())


def _infer_module_id(text: str):
    s = (text or "").lower()
    for key, mid in (
        ("whisper", "whisper"),
        ("voxcpm", "voxcpm"),
        ("esrgan", "image"),
        ("image", "image"),
        ("genreport", "genreport"),
        ("legal", "legal"),
        ("spacet", "spacet"),
        ("cv", "reviewingcv"),
        ("reviewingcv", "reviewingcv"),
        ("accounting", "accounting"),
        ("easyocr", "accounting"),
        ("video", "video"),
        ("trading", "trading"),
        ("worldview", "worldview"),
        ("webdesigner", "webdesigner"),
        ("workspace-chat", "chat"),
        ("chat", "chat"),
    ):
        if key in s:
            return mid
    return None


def _gpu_hardware_stats():
    import subprocess

    info = {
        "available": False,
        "name": "None",
        "utilization_percent": 0,
        "vram_used_mb": 0,
        "vram_total_mb": 0,
        "vram_percent": 0,
        "temperature_c": None,
        "power_w": None,
    }
    try:
        out = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=2.5,
            text=True,
        ).strip()
        if out:
            parts = [p.strip() for p in out.splitlines()[0].split(",")]
            if len(parts) >= 4:
                used = float(parts[2])
                total = max(float(parts[3]), 1.0)
                info.update(
                    available=True,
                    name=parts[0],
                    utilization_percent=round(float(parts[1]), 1),
                    vram_used_mb=round(used, 1),
                    vram_total_mb=round(total, 1),
                    vram_percent=round((used / total) * 100.0, 1),
                    temperature_c=round(float(parts[4]), 1) if len(parts) > 4 and parts[4] not in ("N/A", "[N/A]", "") else None,
                    power_w=round(float(parts[5]), 1) if len(parts) > 5 and parts[5] not in ("N/A", "[N/A]", "") else None,
                )
                return info
    except Exception:
        pass
    try:
        import torch

        if torch.cuda.is_available():
            free_b, total_b = torch.cuda.mem_get_info(0)
            used_mb = (total_b - free_b) / (1024 * 1024)
            total_mb = max(total_b / (1024 * 1024), 1.0)
            info.update(
                available=True,
                name=torch.cuda.get_device_name(0),
                vram_used_mb=round(used_mb, 1),
                vram_total_mb=round(total_mb, 1),
                vram_percent=round((used_mb / total_mb) * 100.0, 1),
            )
    except Exception:
        pass
    return info


def _loaded_models(gpu_st):
    import requests

    models = []
    # 1. Ollama loaded models (/api/ps)
    try:
        base = hubcfg.get()["ollama_url"]
        r = requests.get(f"{base}/api/ps", timeout=2)
        if r.ok:
            for m in r.json().get("models", []):
                size_mb = round((m.get("size") or 0) / (1024 * 1024), 1)
                vram_mb = round((m.get("size_vram") or 0) / (1024 * 1024), 1)
                ram_mb = round(max(0.0, size_mb - vram_mb), 1)
                models.append(
                    {
                        "name": m.get("name", "ollama"),
                        "family": "Ollama LLM",
                        "module_id": _infer_module_id(gpu_st.get("owner") or ""),
                        "vram_mb": vram_mb,
                        "ram_mb": ram_mb,
                        "size_mb": size_mb,
                        "status": "Đang chạy" if gpu_st.get("busy") and gpu_st.get("family") == "ollama" else "Đang giữ trong VRAM",
                        "expires_at": m.get("expires_at"),
                    }
                )
    except Exception:
        pass

    # 2. Loaded Whisper models
    try:
        for wname in list(speech._wmodel.keys()):
            models.append(
                {
                    "name": f"Whisper ({wname})",
                    "family": "Whisper STT",
                    "module_id": "whisper",
                    "vram_mb": None,
                    "ram_mb": None,
                    "size_mb": None,
                    "status": "Đang chạy" if gpu_st.get("busy") and gpu_st.get("family") == "whisper" else "Đã nạp",
                }
            )
    except Exception:
        pass

    # 3. Other active GPU family not already listed
    fam = gpu_st.get("family")
    if fam and fam not in ("ollama", "whisper"):
        models.append(
            {
                "name": gpu_st.get("owner") or fam,
                "family": fam,
                "module_id": _infer_module_id(gpu_st.get("owner") or fam),
                "vram_mb": None,
                "ram_mb": None,
                "size_mb": None,
                "status": "Đang chạy" if gpu_st.get("busy") else "Đang giữ trong VRAM",
            }
        )
    return models


_monitor_cache = {"at": 0.0, "data": None}
_monitor_lock = threading.Lock()
_psutil_primed = False


@bp.route("/api/system/monitor")
def api_system_monitor():
    """Task Manager telemetry. Requires login (core.auth guard). Hardware, models, queue details and uptime are
    for admins only (audit 2026-12-03 S-1: they used to be public); other users get the active module ids that
    drive the sidebar activity dots."""

    # Quyền vào do core.auth._guard kiểm tra (chỉ admin đã đăng nhập).
    return jsonify(_monitor_payload())


def _monitor_payload():
    """Telemetry dict (cached 2s to eliminate subprocess/polling overhead)."""
    global _psutil_primed
    now = time.monotonic()
    with _monitor_lock:
        if _monitor_cache["data"] is not None and (now - _monitor_cache["at"]) < 2.0:
            return _monitor_cache["data"]

    import psutil

    from core.jobs import jobs as all_jobs

    if not _psutil_primed:
        psutil.cpu_percent(interval=None)
        _psutil_primed = True

    vm = psutil.virtual_memory()
    freq = psutil.cpu_freq()
    cpu_info = {
        "percent": round(psutil.cpu_percent(interval=None), 1),
        "cores_logical": psutil.cpu_count(logical=True) or 1,
        "cores_physical": psutil.cpu_count(logical=False) or 1,
        "freq_mhz": round(freq.current, 0) if freq else None,
    }
    ram_info = {
        "total_mb": round(vm.total / (1024 * 1024), 1),
        "used_mb": round(vm.used / (1024 * 1024), 1),
        "available_mb": round(vm.available / (1024 * 1024), 1),
        "percent": round(vm.percent, 1),
    }
    gpu_hw = _gpu_hardware_stats()
    gpu_st = gpu.status()

    # Ordered active module call queue: 1, 2, 3, 4...
    active_modules = []
    seen_keys = set()
    order = 1

    if gpu_st.get("busy") and gpu_st.get("owner"):
        mid = _infer_module_id(gpu_st["owner"]) or _infer_module_id(gpu_st.get("family"))
        active_modules.append(
            {
                "order": order,
                "module_id": mid or (gpu_st.get("family") or "gpu"),
                "task": gpu_st["owner"],
                "family": gpu_st.get("family") or "gpu",
                "status": "running",
                "elapsed_s": gpu_st.get("running_seconds", 0),
                "source": "GPU",
            }
        )
        seen_keys.add(gpu_st["owner"])
        order += 1

    for wname in gpu_st.get("waiting_list", []):
        if wname in seen_keys:
            continue
        active_modules.append(
            {
                "order": order,
                "module_id": _infer_module_id(wname) or "gpu",
                "task": wname,
                "family": "queue",
                "status": "queued",
                "elapsed_s": 0,
                "source": "GPU Queue",
            }
        )
        seen_keys.add(wname)
        order += 1

    for jid, j in list(all_jobs.items()):
        if j.get("status") in ("queued", "processing"):
            key = f"job:{jid}"
            if key in seen_keys:
                continue
            active_modules.append(
                {
                    "order": order,
                    "module_id": j.get("module") or _infer_module_id(j.get("title") or ""),
                    "task": j.get("title") or j.get("module") or jid,
                    "family": j.get("module") or "job",
                    "status": "running" if j.get("status") == "processing" else "queued",
                    "progress": j.get("progress"),
                    "elapsed_s": round(max(0.0, time.time() - (j.get("created_at", time.time()))), 1)
                    if j.get("created_at") and j.get("created_at") < 1e12
                    else 0,
                    "source": "Background Job",
                }
            )
            seen_keys.add(key)
            order += 1

    # Also detect active Video Workspace jobs stored in its SQLite DB
    if current_app.config.get("FEATURES", {}).get("video"):
        try:
            from modules.video_workspace import db as video_db

            vjobs = video_db.all_(
                "SELECT id, status, stage, message, progress, started_at, created_at FROM jobs "
                "WHERE deleted_at IS NULL AND status IN ('queued', 'running') ORDER BY created_at ASC LIMIT 10"
            )
            for vj in vjobs:
                key = f"video:{vj['id']}"
                if key in seen_keys:
                    continue
                started = vj.get("started_at") or vj.get("created_at") or time.time()
                active_modules.append(
                    {
                        "order": order,
                        "module_id": "video",
                        "task": vj.get("message") or f"Video ({vj.get('stage') or vj['status']})",
                        "family": "video",
                        "status": "running" if vj["status"] == "running" else "queued",
                        "progress": round((vj.get("progress") or 0) * 100, 1) if (vj.get("progress") or 0) <= 1 else vj.get("progress"),
                        "elapsed_s": round(max(0.0, time.time() - started), 1),
                        "source": "Video Worker",
                    }
                )
                seen_keys.add(key)
                order += 1
        except Exception:
            pass

    active_ids = sorted({m["module_id"] for m in active_modules if m.get("module_id")})

    payload = {
        "timestamp": int(time.time() * 1000),
        "uptime_seconds": round(time.time() - SERVER_START_TIME, 1),
        "cpu": cpu_info,
        "ram": ram_info,
        "gpu": gpu_hw,
        "gpu_scheduler": gpu_st,
        "active_modules": active_modules,
        "active_module_ids": active_ids,
        "models": _loaded_models(gpu_st),
        "recent_calls": gpu_st.get("history", [])[:10],
    }
    with _monitor_lock:
        _monitor_cache["at"] = time.monotonic()
        _monitor_cache["data"] = payload
    return payload


@bp.route("/api/spacet/open")
def spacet_open():
    """SpaceT chạy ở tên miền phụ, không thấy phiên của hub: admin đã đăng nhập được cấp vé ký 1 phút để vào
    (modules/spacet/gateway.mjs kiểm vé); chưa đăng nhập thì về /SpaceT, trang này tự hiện form đăng nhập."""
    import hashlib
    import hmac

    from flask import redirect

    from core import auth

    if not auth.real_admin():
        return redirect("/SpaceT")
    key = hmac.new(auth.secret_key().encode(), b"spacet-gate", hashlib.sha256).digest()
    exp = int(time.time()) + 60
    sig = hmac.new(key, f"ticket|{exp}".encode(), hashlib.sha256).hexdigest()
    return redirect(f"https://spacet.sonxit.io.vn/hub-login?t={exp}.{sig}")


@bp.route("/api/gpu/release", methods=["POST"])
def api_gpu_release():
    """Admin: nhả mọi model khỏi VRAM ngay (không chờ hết thời gian rảnh)."""
    from core import auth

    if not auth.is_admin():
        return jsonify({"error": "Chỉ admin"}), 403
    if not gpu.release("admin"):
        return jsonify({"error": "GPU đang chạy tác vụ, thử lại sau"}), 409
    return jsonify({"ok": True, **gpu.status()})


@bp.route("/api/gpu/processes")
def api_gpu_processes():
    """Admin (chặn ở core.auth._ADMIN_PREFIX): tiến trình của PM Tools (và Ollama) đang giữ VRAM."""
    return jsonify({"processes": gpu_procs.list_processes()})


@bp.route("/api/gpu/processes/kill", methods=["POST"])
def api_gpu_process_kill():
    """Admin: buộc tắt ngay một tiến trình của PM Tools, không hỏi lại, kể cả khi đang có tác vụ chạy."""
    data = request.get_json(silent=True) or {}
    try:
        pid, created = int(data["pid"]), float(data["created"])
    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Thiếu pid hoặc created"}), 400
    ok, err, code = gpu_procs.kill(pid, created)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"error": err}), code)


def _gzip_json(response):
    """Nén JSON lớn (bảng kế toán, dashboard admin); bỏ qua stream/SSE và file gửi trực tiếp."""
    if (response.status_code != 200 or response.direct_passthrough or response.is_streamed
            or response.mimetype != "application/json" or "Content-Encoding" in response.headers
            or "gzip" not in request.headers.get("Accept-Encoding", "")):
        return
    data = response.get_data()
    if len(data) < 2048:
        return
    response.set_data(gzip.compress(data, 5))
    response.headers["Content-Encoding"] = "gzip"
    response.headers["Vary"] = "Accept-Encoding"


# ── Cache-Control for all responses ──────────────────────────
@bp.after_app_request
def no_cache(response):
    if getattr(response, "_static_cached", False):
        return response
    _gzip_json(response)
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    return response


# ── API: Health ───────────────────────────────────────────────
@bp.route("/api/health")
def api_health():
    try:
        import torch

        import whisper as wh
        from core import auth

        uptime = time.time() - SERVER_START_TIME
        image_ai_runtime_available, _ = image._onnx_runtime_available()
        if not auth.current_user():
            # public: only what the page needs to show "System Ready" (audit 2026-12-03 S-1: uptime, versions and
            # the module list were public too; uptime tells when the machine restarted)
            return jsonify({"status": "ok", "cuda": torch.cuda.is_available(),
                            "device": "cuda" if torch.cuda.is_available() else "cpu",
                            "image_ai_runtime_available": image_ai_runtime_available})
        return jsonify(
            {
                "status": "ok",
                "domain": "https://sonxit.io.vn",
                "uptime_seconds": round(uptime, 2),
                "image_ai_runtime_available": image_ai_runtime_available,
                "cuda": torch.cuda.is_available(),
                "device": "cuda" if torch.cuda.is_available() and gpu.enabled() else "cpu",
                "gpu": gpu_switch.public(),
                "whisper": getattr(wh, "__version__", "loaded"),
                "modules": [
                    "whisper",
                    "voxcpm",
                    "image",
                    "genreport",
                    "legal",
                    "spacet",
                    "reviewingcv",
                ]
                + (["accounting"] if current_app.config.get("FEATURES", {}).get("accounting") else [])
                + (["video"] if current_app.config.get("FEATURES", {}).get("video") else [])
                + (["trading"] if current_app.config.get("FEATURES", {}).get("trading") else [])
                + (["worldview"] if current_app.config.get("FEATURES", {}).get("worldview") else [])
                + (["webdesigner"] if current_app.config.get("FEATURES", {}).get("webdesigner") else []),
            }
        )
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


# ── Công cụ theo hạng mục (modules/categories.json + modules/*/module.json) ──
@bp.route("/api/modules")
def list_modules():
    from core import module_manifest

    ms = [{k: v for k, v in m.items() if k != "dir"} for m in module_manifest.manifests()]
    from core import tool_registry

    tools = [{"name": k, "category": module_manifest.tool_category(k, v.get("module_id")), "description": v["description"]}
             for k, v in tool_registry.TOOLS.items()]
    return jsonify({"categories": module_manifest.categories(), "modules": ms, "tools": tools})


# ── Serve Uploads ─────────────────────────────────────────────
@bp.route("/uploads/<path:filename>")
def serve_uploads(filename):
    from core import artifacts

    if artifacts.signature_required() and not artifacts.verify(filename, request.args.get("exp"), request.args.get("sig")):
        return jsonify({"error": "Link tải thiếu hoặc sai chữ ký / đã hết hạn", "code": "bad_signature"}), 403
    image_access = image.authorize_image_upload(filename)
    if image_access is not None:
        return image_access
    as_attachment = request.args.get("download", "0") == "1"
    resp = send_from_directory(UPLOAD_DIR, filename, as_attachment=as_attachment)
    # Tệp người dùng tải lên: không cho máy tìm kiếm lập chỉ mục, không cho proxy/CDN dùng chung bản cache
    resp.headers["X-Robots-Tag"] = "noindex, nofollow"
    resp.headers["Cache-Control"] = "private, max-age=3600"
    return resp


# ── Static files: gzip + revalidation cache ──────────────────
# Mã nguồn (html/js/css) luôn hỏi lại máy chủ (ETag → 304, gần như 0 byte) nên
# deploy xong là có hiệu lực ngay; ảnh/font ít đổi được giữ 1 ngày.
_TEXT_EXT = {".wasm", ".html", ".js", ".mjs", ".css", ".json", ".svg", ".txt", ".map"}
_LONG_EXT = {".webp", ".png", ".jpg", ".jpeg", ".gif", ".ico", ".avif", ".woff", ".woff2", ".ttf", ".task", ".tflite"}
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("font/woff2", ".woff2")
_static_cache = {}  # path -> (mtime_ns, size, etag, raw, gz)
_static_lock = threading.Lock()


def _static_entry(full):
    st = full.stat()
    key = str(full)
    hit = _static_cache.get(key)
    if hit and hit[0] == st.st_mtime_ns and hit[1] == st.st_size:
        return hit
    raw = full.read_bytes()
    gz = gzip.compress(raw, 6) if full.suffix.lower() in _TEXT_EXT and len(raw) > 1024 else None
    entry = (st.st_mtime_ns, st.st_size, f'"{st.st_mtime_ns:x}-{st.st_size:x}"', raw, gz)
    with _static_lock:
        _static_cache[key] = entry
    return entry


def _serve_static(rel):
    full = Path(STATIC_DIR) / rel
    _, _, etag, raw, gz = _static_entry(full)
    ext = full.suffix.lower()
    if ext in _TEXT_EXT or ext not in _LONG_EXT:
        cache = "no-cache"
    else:
        cache = "public, max-age=86400"
    if etag in request.headers.get("If-None-Match", ""):
        resp = Response(status=304)
    else:
        mime = mimetypes.guess_type(full.name)[0] or "application/octet-stream"
        if ext in (".js", ".mjs"):
            mime = "text/javascript"
        if mime.startswith("text/") or ext in (".js", ".mjs", ".json", ".svg"):
            mime += "; charset=utf-8"
        use_gz = gz is not None and "gzip" in request.headers.get("Accept-Encoding", "")
        resp = Response(gz if use_gz else raw, content_type=mime)
        if use_gz:
            resp.headers["Content-Encoding"] = "gzip"
    if gz is not None:
        resp.headers["Vary"] = "Accept-Encoding"
    resp.headers["ETag"] = etag
    resp.headers["Cache-Control"] = cache
    resp._static_cached = True
    return resp


# ── Đường dẫn có phiên bản: /v/<mã>/js/main.js ────────────────
# index.html trỏ JS/CSS lõi vào /v/<mã>/…; import tương đối trong JS tự kế thừa tiền tố
# nên mọi module được cache vĩnh viễn (0 request khi vào lại). Sửa bất kỳ file JS/CSS
# nào → mã đổi → trình duyệt tải bản mới, không cần khởi động lại server.
# Có static/dist/ (scripts/build_frontend.py) với STAMP khớp mã nguồn → phục vụ bản gộp.
_VERSIONED = re.compile(r"""(["'])/((?:dist|js|styles|stores|services|layouts|components|modules|fonts)/[^"'?]+\.(?:js|css))\1""")
_ver = {"at": 0.0, "sig": None, "value": "", "dist": False}


def _asset_version():
    now = time.monotonic()
    if now - _ver["at"] > 2:
        sig = assets.signature(STATIC_DIR)
        if sig != _ver["sig"]:
            ver = assets.source_hash(STATIC_DIR)
            try:
                stamp = (Path(STATIC_DIR) / assets.DIST / "STAMP").read_text("ascii").strip()
            except OSError:
                stamp = ""
            if stamp and stamp != ver:
                print(f"[static] dist/ cũ (STAMP {stamp} ≠ {ver}) → dùng mã nguồn chưa gộp; chạy scripts/build_frontend.py")
            _ver.update(sig=sig, value=ver, dist=stamp == ver)
        _ver["at"] = now
    return _ver["value"]


_index_cache = {}


def _serve_index(allow_304=True):
    ver = _asset_version()
    index = Path(STATIC_DIR) / (f"{assets.DIST}/index.html" if _ver["dist"] else "index.html")
    _, _, etag, raw, _ = _static_entry(index)
    key = (ver, etag)
    if key not in _index_cache:
        html = _VERSIONED.sub(lambda m: f"{m[1]}/v/{ver}/{m[2]}{m[1]}", raw.decode("utf-8")).encode("utf-8")
        _index_cache.clear()
        _index_cache[key] = (html, gzip.compress(html, 6), f'"{ver}-{etag.strip(chr(34))}"')
    html, gz, tag = _index_cache[key]
    if allow_304 and tag in request.headers.get("If-None-Match", ""):
        resp = Response(status=304)
    else:
        use_gz = "gzip" in request.headers.get("Accept-Encoding", "")
        resp = Response(gz if use_gz else html, content_type="text/html; charset=utf-8")
        if use_gz:
            resp.headers["Content-Encoding"] = "gzip"
    resp.headers["Vary"] = "Accept-Encoding"
    resp.headers["ETag"] = tag
    resp.headers["Cache-Control"] = "no-cache"
    resp._static_cached = True
    return resp


# ── SPA Fallback & Route Handling ─────────────────────────────
@bp.route("/", defaults={"path": ""})
@bp.route("/<path:path>")
def serve_spa(path):
    if path in ("api", "v1") or path.startswith(("api/", "v1/")):  # API không tồn tại: JSON 404, không trả trang SPA
        return jsonify({"error": f"API route not found: /{path}"}), 404
    immutable = False
    m = re.match(r"v/([0-9a-f]{10})/(.+)", path)
    if m:
        path = m[2]
        # Trang cũ xin phiên bản cũ → vẫn trả file hiện tại nhưng không cho cache lâu
        immutable = m[1] == _asset_version()
    if path and path != "index.html":
        full = (Path(STATIC_DIR) / path).resolve()
        # Trang tĩnh độc lập (vd. /GEO) → static/<dir>/index.html
        if full.is_dir() and (full / "index.html").is_file() and full.is_relative_to(Path(STATIC_DIR).resolve()):
            path = path.rstrip("/") + "/index.html"
            full = full / "index.html"
        if full.is_file() and full.is_relative_to(Path(STATIC_DIR).resolve()):
            resp = _serve_static(path)
            if immutable:
                resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            return resp
    known = _is_known_route(path)
    resp = _serve_index(allow_304=known)
    if not known:
        # audit 2026-12-03 E-2: an unknown address used to answer 200 with the home page (soft 404). The app shell
        # still loads (the router shows "not found"), but crawlers get a real 404 and do not index it.
        resp.status_code = 404
        resp.headers["X-Robots-Tag"] = "noindex"
    return resp


_ROUTE_DECL = re.compile(r"""\broute:\s*['"](/[^'"]*)['"]""")
_routes = {"at": 0.0, "set": frozenset()}


def _is_known_route(path):
    """Client routes declared in the front-end modules (`route: '/x'`), matched like moduleRegistry: exact,
    case-insensitive. Re-read at most once a minute, so a new module needs no server change."""
    now = time.monotonic()
    if now - _routes["at"] > 60 or not _routes["set"]:
        found = {"/", "/index.html"}
        root = Path(STATIC_DIR)
        for js in root.rglob("*.js"):
            if assets.DIST in js.relative_to(root).parts:
                continue
            try:
                found.update(r.lower() for r in _ROUTE_DECL.findall(js.read_text("utf-8", errors="ignore")))
            except OSError:
                continue
        _routes.update(at=now, set=frozenset(found))
    p = "/" + (path or "").strip("/").lower()
    return p in _routes["set"]


@bp.app_errorhandler(404)
def handle_404(e):
    if request.path.startswith("/api/"):
        return jsonify({"error": f"API route not found: {request.path}"}), 404
    if request.path.startswith("/uploads/"):  # tệp đã xoá/không có: 404 thật, không trả trang chủ
        return jsonify({"error": "Không tìm thấy tệp"}), 404
    return _serve_index()


@bp.app_errorhandler(Exception)
def handle_500(e):
    if isinstance(e, HTTPException):  # 400/401/403/405/413/429…: giữ đúng mã lỗi, không đổi thành 500
        if request.path.startswith("/api/"):
            return jsonify({"error": e.description or e.name}), e.code
        return e
    traceback.print_exc()
    analytics.server_error(e)
    if request.path.startswith("/api/"):
        return jsonify({"error": "Lỗi máy chủ, vui lòng thử lại"}), 500
    return send_from_directory(STATIC_DIR, "index.html")
