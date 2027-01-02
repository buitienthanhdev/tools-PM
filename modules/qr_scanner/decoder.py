"""Multi-pass OpenCV QR code decoder & safe payload classifier (shared by Web API and Windows Desktop Snip app)."""

from __future__ import annotations

import io
import re
from typing import Any
from urllib.parse import urlparse

import cv2
import numpy as np
from PIL import Image, ImageOps

_UNSAFE_SCHEMES = ("javascript:", "data:", "file:", "vbscript:", "blob:")
_WIFI_RE = re.compile(r"^WIFI:(.*);;?$", re.IGNORECASE | re.DOTALL)


def _unescape_wifi(val: str) -> str:
    return (
        val.replace(r"\;", ";")
        .replace(r"\:", ":")
        .replace(r"\,", ",")
        .replace(r"\\", "\\")
    )


def _split_wifi_fields(body: str) -> dict[str, str]:
    """Split WIFI:T:WPA;S:My;Net;P:pass;; respecting backslash escapes."""
    out: dict[str, str] = {}
    buf: list[str] = []
    escaped = False
    for ch in body:
        if escaped:
            buf.append("\\" + ch)
            escaped = False
            continue
        if ch == "\\":
            escaped = True
            continue
        if ch == ";":
            tok = "".join(buf)
            buf = []
            if ":" in tok:
                k, v = tok.split(":", 1)
                out[k.strip().upper()] = _unescape_wifi(v)
        else:
            buf.append(ch)
    tok = "".join(buf)
    if ":" in tok:
        k, v = tok.split(":", 1)
        out[k.strip().upper()] = _unescape_wifi(v)
    return out


def classify_payload(raw_text: str) -> dict[str, Any]:
    """Classify decoded QR text and enforce strict http/https safety for openable URLs."""
    text = (raw_text or "").strip()
    low = text.lower()

    base: dict[str, Any] = {
        "text": text,
        "kind": "text",
        "safe_url": None,
        "domain": None,
        "scheme": None,
        "warning": None,
        "parsed": None,
    }

    if not text:
        return base

    # Block dangerous URI schemes explicitly
    for bad in _UNSAFE_SCHEMES:
        if low.startswith(bad):
            scheme = bad.rstrip(":")
            base["kind"] = "unsafe"
            base["scheme"] = scheme
            base["warning"] = (
                f"Cảnh báo bảo mật: Mã QR chứa giao thức không an toàn ({scheme}:), "
                "hệ thống đã chặn tự động mở."
            )
            return base

    # Wi-Fi payload
    m_wifi = _WIFI_RE.match(text)
    if m_wifi:
        fields = _split_wifi_fields(m_wifi.group(1))
        base["kind"] = "wifi"
        base["parsed"] = {
            "ssid": fields.get("S", ""),
            "security": fields.get("T", "nopass"),
            "password": fields.get("P", ""),
            "hidden": fields.get("H", "").lower() == "true",
        }
        return base

    # Email / Phone / Geo
    if low.startswith("mailto:"):
        addr = text[7:].split("?", 1)[0].strip()
        base["kind"] = "email"
        base["scheme"] = "mailto"
        base["parsed"] = {"email": addr}
        return base

    if low.startswith("tel:"):
        base["kind"] = "phone"
        base["scheme"] = "tel"
        base["parsed"] = {"phone": text[4:].strip()}
        return base

    if low.startswith("geo:"):
        coords = text[4:].split("?", 1)[0].strip()
        base["kind"] = "geo"
        base["scheme"] = "geo"
        base["parsed"] = {"coords": coords}
        return base

    # URL (http://, https://, or bare www.)
    candidate = text
    if low.startswith("www.") and " " not in text and "." in text[4:]:
        candidate = "https://" + text
    parsed = urlparse(candidate)
    if parsed.scheme.lower() in ("http", "https") and parsed.netloc and " " not in candidate:
        host = (parsed.hostname or parsed.netloc).lower()
        base["kind"] = "url"
        base["scheme"] = parsed.scheme.lower()
        base["safe_url"] = candidate
        base["domain"] = host
        if base["scheme"] == "http":
            base["warning"] = "Liên kết dùng HTTP (không mã hóa HTTPS) — hãy kiểm tra kỹ tên miền trước khi nhập thông tin."
        return base

    # Reject other arbitrary schemes like intent:, smb:, customapp: with warning
    if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]{1,20}:", text) and not re.match(r"^[a-zA-Z]:[\\/]", text):
        scheme = text.split(":", 1)[0].lower()
        if scheme not in ("http", "https"):
            base["kind"] = "text"
            base["scheme"] = scheme
            base["warning"] = (
                f"Liên kết sử dụng giao thức `{scheme}:` không phải http/https — "
                "chỉ hiển thị dạng văn bản để đảm bảo an toàn."
            )
            return base

    return base


def _map_points_to_bbox(
    pts: np.ndarray | None,
    img_w: int,
    img_h: int,
    pad: int = 0,
    scale: float = 1.0,
) -> list[float] | None:
    """Convert OpenCV quad points from a (possibly padded & scaled) pass back to normalized [x, y, w, h]."""
    if pts is None or img_w <= 0 or img_h <= 0:
        return None
    arr = np.asarray(pts, dtype=np.float32).reshape(-1, 2)
    if arr.size < 4:
        return None
    xs = (arr[:, 0] - pad) / scale
    ys = (arr[:, 1] - pad) / scale
    x0 = float(np.clip(xs.min(), 0, img_w))
    y0 = float(np.clip(ys.min(), 0, img_h))
    x1 = float(np.clip(xs.max(), 0, img_w))
    y1 = float(np.clip(ys.max(), 0, img_h))
    if x1 <= x0 or y1 <= y0:
        return None
    return [
        round(x0 / img_w, 4),
        round(y0 / img_h, 4),
        round((x1 - x0) / img_w, 4),
        round((y1 - y0) / img_h, 4),
    ]


def _run_detector(
    det: cv2.QRCodeDetector,
    mat: np.ndarray,
    orig_w: int,
    orig_h: int,
    pad: int,
    scale: float,
    pass_name: str,
    seen: dict[str, dict[str, Any]],
) -> None:
    try:
        ok, decoded_list, pts_list, _ = det.detectAndDecodeMulti(mat)
        if ok and decoded_list:
            for idx, txt in enumerate(decoded_list):
                val = (txt or "").strip()
                if not val or val in seen:
                    continue
                pts = pts_list[idx] if pts_list is not None and idx < len(pts_list) else None
                item = classify_payload(val)
                item["bbox"] = _map_points_to_bbox(pts, orig_w, orig_h, pad=pad, scale=scale)
                item["pass"] = pass_name
                seen[val] = item
    except cv2.error:
        pass

    try:
        txt, pts, _ = det.detectAndDecode(mat)
        val = (txt or "").strip()
        if val and val not in seen:
            item = classify_payload(val)
            item["bbox"] = _map_points_to_bbox(pts, orig_w, orig_h, pad=pad, scale=scale)
            item["pass"] = pass_name
            seen[val] = item
    except cv2.error:
        pass


def _clamp_crop(img: Image.Image, crop_rect: dict[str, Any] | None) -> tuple[Image.Image, dict[str, int] | None]:
    if not isinstance(crop_rect, dict):
        return img, None
    iw, ih = img.size
    try:
        rx = float(crop_rect.get("x", 0))
        ry = float(crop_rect.get("y", 0))
        rw = float(crop_rect.get("w", 0))
        rh = float(crop_rect.get("h", 0))
    except (TypeError, ValueError):
        return img, None
    if rw <= 0 or rh <= 0:
        return img, None

    # Normalized [0..1] if all values lie inside unit range
    if 0 <= rx <= 1.0 and 0 <= ry <= 1.0 and 0 < rw <= 1.0 and 0 < rh <= 1.0:
        x0 = int(round(rx * iw))
        y0 = int(round(ry * ih))
        x1 = int(round((rx + rw) * iw))
        y1 = int(round((ry + rh) * ih))
    else:
        x0 = int(round(rx))
        y0 = int(round(ry))
        x1 = int(round(rx + rw))
        y1 = int(round(ry + rh))

    x0 = max(0, min(iw - 1, x0))
    y0 = max(0, min(ih - 1, y0))
    x1 = max(x0 + 1, min(iw, x1))
    y1 = max(y0 + 1, min(ih, y1))
    return img.crop((x0, y0, x1, y1)), {"x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0}


def decode_pil(img: Image.Image, crop_rect: dict[str, Any] | None = None) -> dict[str, Any]:
    """Decode all QR codes found inside a PIL image (optionally cropped)."""
    work = ImageOps.exif_transpose(img).convert("RGB")
    work, applied_rect = _clamp_crop(work, crop_rect)
    w, h = work.size
    if w < 12 or h < 12:
        return {"items": [], "width": w, "height": h, "crop_rect": applied_rect}

    bgr = cv2.cvtColor(np.asarray(work), cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    det = cv2.QRCodeDetector()
    seen: dict[str, dict[str, Any]] = {}

    pad_base = max(28, min(64, int(min(w, h) * 0.12)))

    # Pass 1: Quiet-zone white-padded BGR (best for tight Snipping Tool crops)
    p1 = cv2.copyMakeBorder(bgr, pad_base, pad_base, pad_base, pad_base, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    _run_detector(det, p1, w, h, pad=pad_base, scale=1.0, pass_name="padded_bgr", seen=seen)

    # Pass 2: Raw BGR (also helps when multiple QRs live in a big screenshot)
    _run_detector(det, bgr, w, h, pad=0, scale=1.0, pass_name="raw_bgr", seen=seen)

    # Pass 3: Upscaled 2x cubic + quiet zone (small QRs inside high-DPI screenshots)
    if not seen or max(w, h) < 1600:
        scale2 = 2.0 if max(w, h) < 1400 else 1.5
        up2 = cv2.resize(gray, (0, 0), fx=scale2, fy=scale2, interpolation=cv2.INTER_CUBIC)
        pad2 = int(round(pad_base * scale2))
        up2_pad = cv2.copyMakeBorder(up2, pad2, pad2, pad2, pad2, cv2.BORDER_CONSTANT, value=255)
        _run_detector(det, up2_pad, w, h, pad=pad2, scale=scale2, pass_name="upscale_2x", seen=seen)

    # Pass 4: Grayscale CLAHE + Otsu threshold (low contrast / tinted backgrounds)
    if not seen:
        scale4 = 2.0 if max(w, h) < 1200 else 1.0
        g4 = cv2.resize(gray, (0, 0), fx=scale4, fy=scale4, interpolation=cv2.INTER_CUBIC) if scale4 != 1.0 else gray
        clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8)).apply(g4)
        _, otsu = cv2.threshold(clahe, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        pad4 = int(round(pad_base * scale4))
        p4 = cv2.copyMakeBorder(otsu, pad4, pad4, pad4, pad4, cv2.BORDER_CONSTANT, value=255)
        _run_detector(det, p4, w, h, pad=pad4, scale=scale4, pass_name="clahe_otsu", seen=seen)

    # Pass 5: Inverted grayscale + inverted Otsu (dark-mode white-on-black QR codes)
    if not seen:
        scale5 = 2.0 if max(w, h) < 1200 else 1.0
        g5 = cv2.resize(gray, (0, 0), fx=scale5, fy=scale5, interpolation=cv2.INTER_CUBIC) if scale5 != 1.0 else gray
        inv = cv2.bitwise_not(g5)
        pad5 = int(round(pad_base * scale5))
        p5 = cv2.copyMakeBorder(inv, pad5, pad5, pad5, pad5, cv2.BORDER_CONSTANT, value=255)
        _run_detector(det, p5, w, h, pad=pad5, scale=scale5, pass_name="inverted", seen=seen)
        if not seen:
            _, inv_otsu = cv2.threshold(inv, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
            p5b = cv2.copyMakeBorder(inv_otsu, pad5, pad5, pad5, pad5, cv2.BORDER_CONSTANT, value=255)
            _run_detector(det, p5b, w, h, pad=pad5, scale=scale5, pass_name="inverted_otsu", seen=seen)

    # Pass 6: 3x upscale + sharpen + adaptive threshold (blurry/tiny QRs)
    if not seen and max(w, h) < 1000:
        scale6 = 3.0
        g6 = cv2.resize(gray, (0, 0), fx=scale6, fy=scale6, interpolation=cv2.INTER_CUBIC)
        blur = cv2.GaussianBlur(g6, (0, 0), 1.5)
        sharp = cv2.addWeighted(g6, 1.6, blur, -0.6, 0)
        adap = cv2.adaptiveThreshold(sharp, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 7)
        pad6 = int(round(pad_base * scale6))
        p6 = cv2.copyMakeBorder(adap, pad6, pad6, pad6, pad6, cv2.BORDER_CONSTANT, value=255)
        _run_detector(det, p6, w, h, pad=pad6, scale=scale6, pass_name="adaptive_3x", seen=seen)

    return {
        "items": list(seen.values()),
        "width": w,
        "height": h,
        "crop_rect": applied_rect,
    }


def decode_bytes(data: bytes, crop_rect: dict[str, Any] | None = None) -> dict[str, Any]:
    """Decode QR codes from raw encoded image bytes (PNG/JPEG/WebP/BMP)."""
    with Image.open(io.BytesIO(data)) as img:
        return decode_pil(img, crop_rect=crop_rect)


def make_sample_qr_image(
    text: str,
    scale: int = 8,
    quiet: int = 32,
    invert: bool = False,
) -> Image.Image:
    """Generate a clean PIL QR image via OpenCV QRCodeEncoder (for selftests & unit tests)."""
    enc = cv2.QRCodeEncoder_create()
    mat = enc.encode(text)
    if scale != 1:
        mat = cv2.resize(mat, (0, 0), fx=scale, fy=scale, interpolation=cv2.INTER_NEAREST)
    if quiet > 0:
        mat = cv2.copyMakeBorder(mat, quiet, quiet, quiet, quiet, cv2.BORDER_CONSTANT, value=255)
    if invert:
        mat = cv2.bitwise_not(mat)
    return Image.fromarray(mat, mode="L").convert("RGB")
