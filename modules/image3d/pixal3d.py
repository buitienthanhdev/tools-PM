"""Client for the standalone Pixal3D GPU service."""

import os
import struct
import time

import requests
from PIL import Image

from .profiles import RENDER_PRESETS


class Pixal3DError(RuntimeError):
    """The Pixal3D service is unavailable or generation failed."""


VIEW_NAMES = ("front", "right", "back", "left")
SHEET_VIEW_NAMES = ("front", "left", "back", "right")


def _url(cfg, path):
    return cfg["service_url"].rstrip("/") + path


def check_ready(cfg):
    try:
        response = requests.get(_url(cfg, "/health"), timeout=5)
        response.raise_for_status()
        state = response.json()
    except (requests.RequestException, ValueError) as exc:
        return f"Không kết nối được Pixal3D service: {exc}"
    if not isinstance(state, dict):
        return "Pixal3D service trả trạng thái không hợp lệ"
    if not state.get("ready"):
        return state.get("error") or "Pixal3D đang nạp model; hãy thử lại sau"
    return None


def _write_glb(path, content):
    if len(content) < 20:
        raise Pixal3DError("Pixal3D service trả GLB rỗng hoặc bị cắt")
    magic, version, declared_size = struct.unpack("<4sII", content[:12])
    chunk_length, chunk_type = struct.unpack("<II", content[12:20])
    if (
        magic != b"glTF"
        or version != 2
        or declared_size != len(content)
        or chunk_type != 0x4E4F534A
        or chunk_length > len(content) - 20
    ):
        raise Pixal3DError("Pixal3D service trả file GLB không hợp lệ")
    with open(path, "wb") as stream:
        stream.write(content)


def _split_sheet(image_path, views_dir):
    os.makedirs(views_dir, exist_ok=True)
    with Image.open(image_path) as image:
        image.load()
        width, height = image.size
        if width < 4 or height < 1:
            raise Pixal3DError("Ảnh 4-view quá nhỏ để chia thành bốn góc")
        for column, name in enumerate(SHEET_VIEW_NAMES):
            left = round(width * column / 4)
            right = round(width * (column + 1) / 4)
            view = image.crop((left, 0, right, height))
            mode = "RGBA" if "A" in image.getbands() or "transparency" in image.info else "RGB"
            view.convert(mode).save(os.path.join(views_dir, f"{name}.png"), format="PNG")


def reconstruct(job_dir, cfg, logs, progress, preset="quality"):
    if preset not in RENDER_PRESETS:
        raise Pixal3DError(f"Chế độ dựng không hợp lệ: {preset}")
    started = time.monotonic()
    image_dir = os.path.join(job_dir, "images")
    image_names = os.listdir(image_dir)
    if len(image_names) != 1:
        raise Pixal3DError("Pixal3D cần đúng một ảnh bảng bốn góc")

    views_dir = os.path.join(job_dir, "views")
    progress(1, "Đang tách Front · Left · Back · Right")
    _split_sheet(os.path.join(image_dir, image_names[0]), views_dir)

    files = {}
    for name in VIEW_NAMES:
        path = os.path.join(views_dir, f"{name}.png")
        with open(path, "rb") as stream:
            files[name] = (f"{name}.png", stream.read(), "image/png")

    progress(2, "Pixal3D/TRELLIS.2 đang dựng mô hình 3D")
    try:
        response = requests.post(
            _url(cfg, "/generate"),
            files=files,
            data={"seed": "42", "preset": preset},
            timeout=(10, cfg["timeout"]),
        )
    except requests.RequestException as exc:
        raise Pixal3DError(f"Không kết nối được Pixal3D service: {exc}") from exc

    if response.status_code != 200:
        try:
            body = response.json()
            detail = body.get("detail", body)
        except ValueError:
            detail = response.text
        raise Pixal3DError(
            f"Pixal3D service trả HTTP {response.status_code}: {str(detail)[:500]}"
        )

    model_path = os.path.join(job_dir, "model.glb")
    _write_glb(model_path, response.content)
    progress(3, "Đã nhận mô hình GLB")
    return {
        "engine": "Pixal3D Multi-View + TRELLIS.2",
        "workflow": "Pixal3D standalone inference_mv.py",
        "preset": preset,
        "presetLabel": RENDER_PRESETS[preset]["label"],
        "format": "GLB",
        "model": "model.glb",
        "modelBytes": len(response.content),
        "views": [f"{name}.png" for name in VIEW_NAMES],
        "totalSec": round(time.monotonic() - started, 1),
    }
