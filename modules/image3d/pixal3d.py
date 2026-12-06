"""Client của Pixal3D GPU service (modules/image3d/service.py chạy trong container)."""

import base64
import io
import json
import threading
import zipfile

import requests
from PIL import Image


class Pixal3DError(RuntimeError):
    """Service không sẵn sàng hoặc dựng lỗi."""


class Cancelled(Exception):
    """Job bị huỷ."""


VIEW_NAMES = ("front", "right", "back", "left")
HTTP_MESSAGES = {
    429: "GPU của Pixal3D đang bận với một job khác",
    499: "Đã huỷ",
    503: "Pixal3D đang nạp model — thử lại sau",
    507: "GPU hết bộ nhớ (out of memory). Thử preset thấp hơn, giảm texture/số mặt hoặc chờ GPU rảnh",
}


def _url(cfg, path):
    return cfg["service_url"].rstrip("/") + path


def health(cfg):
    try:
        r = requests.get(_url(cfg, "/health"), timeout=5)
        r.raise_for_status()
        return r.json()
    except (requests.RequestException, ValueError) as exc:
        return {"ready": False, "error": f"Không kết nối được Pixal3D service: {exc}"}


def check_ready(cfg):
    state = health(cfg)
    if not isinstance(state, dict):
        return "Pixal3D service trả trạng thái không hợp lệ"
    if not state.get("ready"):
        return state.get("error") or "Pixal3D đang nạp model; hãy thử lại sau"
    if state.get("api") != 2:
        return "Pixal3D service là bản cũ (thiếu /segment, /progress) — chạy scripts/setup_image3d.py --build"
    return None


def _raise_http(r):
    try:
        detail = r.json().get("detail")
    except ValueError:
        detail = r.text[:300]
    if r.status_code == 499:
        raise Cancelled()
    msg = HTTP_MESSAGES.get(r.status_code)
    raise Pixal3DError(f"{msg} ({detail})" if msg else f"Pixal3D service trả HTTP {r.status_code}: {str(detail)[:500]}")


def _png(im):
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()


def segment(cfg, images):
    """{view: PIL} → {view: (PIL RGBA, matted)} qua BiRefNet trong service (ảnh có alpha giữ nguyên)."""
    files = {n: (f"{n}.png", _png(im), "image/png") for n, im in images.items()}
    try:
        r = requests.post(_url(cfg, "/segment"), files=files, timeout=(10, 300))
    except requests.RequestException as exc:
        raise Pixal3DError(f"Không kết nối được Pixal3D service: {exc}") from exc
    if r.status_code != 200:
        _raise_http(r)
    out = {}
    for n, v in r.json()["views"].items():
        im = Image.open(io.BytesIO(base64.b64decode(v["png"])))
        im.load()
        out[n] = (im.convert("RGBA"), bool(v["matted"]))
    return out


def _validate_glb(content):
    import struct

    if len(content) < 20:
        raise Pixal3DError("GLB rỗng hoặc bị cắt")
    magic, version, size = struct.unpack("<4sII", content[:12])
    if magic != b"glTF" or version != 2 or size != len(content):
        raise Pixal3DError("GLB không hợp lệ")


def generate(cfg, view_paths, run_cfg, token, on_progress, should_cancel):
    """Gửi các ảnh chuẩn hoá → ZIP kết quả. on_progress(dict) được gọi khi service báo tiến độ mới.
    should_cancel() → True thì gửi /cancel; service dừng ở bước lấy mẫu kế tiếp."""
    stop = threading.Event()
    sent_cancel = [False]

    def poll():
        last = None
        while not stop.wait(1.0):
            if should_cancel() and not sent_cancel[0]:
                sent_cancel[0] = True
                try:
                    requests.post(_url(cfg, f"/cancel/{token}"), timeout=5)
                except requests.RequestException:
                    pass
            try:
                p = requests.get(_url(cfg, f"/progress/{token}"), timeout=5).json()
            except (requests.RequestException, ValueError):
                continue
            if isinstance(p, dict) and p.get("stage") and p != last:
                last = p
                on_progress(p)

    files = {}
    for n in view_paths:  # 4 góc chính + góc chéo nếu có
        with open(view_paths[n], "rb") as f:
            files[n] = (f"{n}.png", f.read(), "image/png")
    poller = threading.Thread(target=poll, daemon=True)
    poller.start()
    try:
        r = requests.post(_url(cfg, "/generate"), files=files,
                          data={"config": json.dumps(run_cfg), "token": token}, timeout=(10, cfg["timeout"]))
    except requests.RequestException as exc:
        raise Pixal3DError(f"Mất kết nối Pixal3D service: {exc}") from exc
    finally:
        stop.set()
        poller.join(timeout=3)
    if r.status_code != 200:
        _raise_http(r)
    try:
        z = zipfile.ZipFile(io.BytesIO(r.content))
        _validate_glb(z.read("model.glb"))
        json.loads(z.read("report.json"))
    except (zipfile.BadZipFile, KeyError, ValueError) as exc:
        raise Pixal3DError(f"Kết quả từ service không hợp lệ: {exc}") from exc
    return z


def convert(cfg, glb_path, fmt):
    with open(glb_path, "rb") as f:
        data = f.read()
    try:
        r = requests.post(_url(cfg, "/convert"), files={"model": ("model.glb", data, "model/gltf-binary")},
                          data={"fmt": fmt}, timeout=(10, 600))
    except requests.RequestException as exc:
        raise Pixal3DError(f"Không kết nối được Pixal3D service: {exc}") from exc
    if r.status_code != 200:
        _raise_http(r)
    return r.content, r.headers.get("X-Filename", f"model.{fmt}")

