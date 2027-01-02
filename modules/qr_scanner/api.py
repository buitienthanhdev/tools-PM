"""Flask blueprint: /api/qr-scanner/*"""

from __future__ import annotations

import base64
import io
import json
import os
import subprocess
import sys
import time
import zipfile

import cv2
from flask import Blueprint, Response, jsonify, request

from . import decoder

bp = Blueprint("qr_scanner", __name__, url_prefix="/api/qr-scanner")
MAX_IMAGE_BYTES = 15 * 1024 * 1024  # 15 MB
_DESKTOP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "desktop")
_LOOPBACK = {"127.0.0.1", "::1"}
_LOCAL_HOSTS = {"127.0.0.1", "localhost", "[::1]"}
_TUNNEL_HEADERS = ("CF-Connecting-IP", "CF-Ray", "CF-Visitor", "X-Forwarded-For", "X-Forwarded-Host", "Forwarded")


def _is_local_request() -> bool:
    host = (request.host or "").lower()
    host = host.rsplit(":", 1)[0] if not host.startswith("[") else host.split("]")[0] + "]"
    return (
        request.remote_addr in _LOOPBACK
        and host in _LOCAL_HOSTS
        and not any(request.headers.get(h) for h in _TUNNEL_HEADERS)
    )


def _parse_rect(raw) -> dict | None:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str) and raw.strip():
        try:
            obj = json.loads(raw)
            return obj if isinstance(obj, dict) else None
        except ValueError:
            return None
    return None


@bp.route("/health", methods=["GET"])
def health():
    return jsonify(
        {
            "ok": True,
            "decoder": "opencv-multipass",
            "cv2": cv2.__version__,
            "desktop_available": os.path.isdir(_DESKTOP_DIR),
        }
    )


@bp.route("/scan", methods=["POST"])
def scan():
    t0 = time.perf_counter()
    raw_bytes = b""
    rect = None

    f = request.files.get("file") or request.files.get("image")
    if f is not None:
        raw_bytes = f.read(MAX_IMAGE_BYTES + 1)
        rect = _parse_rect(request.form.get("rect"))
    else:
        body = request.get_json(silent=True) or {}
        b64 = str(body.get("image_base64") or body.get("image") or "").strip()
        rect = _parse_rect(body.get("rect"))
        if not b64:
            return jsonify({"ok": False, "error": "Thiếu ảnh cần quét mã QR (multipart file hoặc image_base64)."}), 400
        if b64.startswith("data:") and "," in b64:
            b64 = b64.split(",", 1)[1]
        try:
            raw_bytes = base64.b64decode(b64, validate=False)
        except Exception:
            return jsonify({"ok": False, "error": "Chuỗi ảnh base64 không hợp lệ."}), 400

    if not raw_bytes:
        return jsonify({"ok": False, "error": "Ảnh tải lên trống."}), 400
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        return jsonify({"ok": False, "error": "Ảnh vượt quá giới hạn 15 MB."}), 413

    try:
        res = decoder.decode_bytes(raw_bytes, crop_rect=rect)
    except Exception as exc:
        return jsonify({"ok": False, "error": f"Không đọc được ảnh: {exc}"}), 400

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
    items = res["items"]

    if items:
        try:
            from core import auth, context_bus

            u = auth.current_user()
            first = items[0]
            label = first.get("domain") or first.get("kind") or "QR"
            context_bus.publish_standalone(
                tool="qr.scan",
                module="qr_scanner",
                summary=f"Quét QR thành công ({len(items)} mã · {label})",
                output_text="\n".join(x.get("text", "") for x in items),
                owner_email=(u or {}).get("email"),
                source_label="QR Screen Snip",
            )
        except Exception:
            pass

    return jsonify(
        {
            "ok": True,
            "count": len(items),
            "items": items,
            "width": res["width"],
            "height": res["height"],
            "crop_rect": res.get("crop_rect"),
            "elapsed_ms": elapsed_ms,
        }
    )


@bp.route("/launch-desktop", methods=["POST"])
def launch_desktop():
    """Launch the native Windows floating QR FAB (loopback requests only — never remote callers)."""
    if not _is_local_request():
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Chỉ mở trực tiếp được khi truy cập trên chính máy Windows (127.0.0.1). Hãy tải bản .zip hoặc mở zeroxai-qr://snip.",
                }
            ),
            403,
        )
    script = os.path.join(_DESKTOP_DIR, "zx_qr_snip.py")
    if not os.path.isfile(script):
        return jsonify({"ok": False, "error": "Không tìm thấy zx_qr_snip.py"}), 404

    body = request.get_json(silent=True) or {}
    snip_now = bool(body.get("snip", False))

    root_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    venv_pyw = os.path.join(root_dir, ".venv", "Scripts", "pythonw.exe")
    exe = venv_pyw if os.path.isfile(venv_pyw) else sys.executable
    args = [exe, script] + (["--snip"] if snip_now else [])

    flags = getattr(subprocess, "DETACHED_PROCESS", 0) | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    try:
        subprocess.Popen(
            args,
            cwd=_DESKTOP_DIR,
            creationflags=flags,
            close_fds=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except Exception as exc:
        return jsonify({"ok": False, "error": f"Không khởi chạy được nút nổi Windows: {exc}"}), 500

    return jsonify({"ok": True, "launched": True, "snip": snip_now})


@bp.route("/download/desktop", methods=["GET"])
def download_desktop():
    """Bundle standalone Windows Desktop QR Snipping Tool as a downloadable ZIP."""
    files = [
        ("zx_qr_snip.py", os.path.join(_DESKTOP_DIR, "zx_qr_snip.py")),
        ("decoder.py", os.path.join(os.path.dirname(os.path.abspath(__file__)), "decoder.py")),
        ("QRScannerSnip.vbs", os.path.join(_DESKTOP_DIR, "QRScannerSnip.vbs")),
        ("QRScannerSnip_Once.vbs", os.path.join(_DESKTOP_DIR, "QRScannerSnip_Once.vbs")),
        ("Start_QR_Snip.bat", os.path.join(_DESKTOP_DIR, "Start_QR_Snip.bat")),
    ]
    readme = (
        "ZEROXAI — QR Screen Snip (Windows Desktop)\n"
        "==========================================\n\n"
        "1. Yêu cầu: Python 3.10+ có sẵn opencv-python, pillow, numpy\n"
        "   (Nếu chạy ngay trong repo PM Hub, file .vbs tự dùng .venv\\Scripts\\pythonw.exe)\n"
        "   Cài nhanh nếu chạy máy riêng:\n"
        "     pip install opencv-python pillow numpy\n\n"
        "2. Cách dùng:\n"
        "   - Mở QRScannerSnip.vbs (hoặc Start_QR_Snip.bat): hiện nút nổi nhỏ gọn luôn trên màn hình.\n"
        "     Bấm nút nổi hoặc nhấn phím tắt toàn cục Ctrl+Alt+Q để đóng băng màn hình & kéo chọn mã QR.\n"
        "   - Mở QRScannerSnip_Once.vbs: chụp & quét 1 lần giống Snipping Tool rồi tự thoát.\n\n"
        "3. An toàn & Tiện lợi:\n"
        "   - Chỉ tự mở hoặc cho phép mở liên kết http:// và https:// (chặn javascript:, data:, file:...).\n"
        "   - Có công tắc 'Tự động mở link (http/https)' lưu nhớ giữa các lần dùng.\n"
        "   - Phím tắt trong cửa sổ kết quả: Enter = Mở link, Ctrl+C = Sao chép, Space = Quét lại, Esc = Đóng.\n"
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for arcname, fullpath in files:
            if os.path.isfile(fullpath):
                zf.write(fullpath, arcname=arcname)
        zf.writestr("README.txt", readme)

    return Response(
        buf.getvalue(),
        mimetype="application/zip",
        headers={"Content-Disposition": 'attachment; filename="QRScreenSnip_Windows.zip"'},
    )
