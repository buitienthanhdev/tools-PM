"""Ký tự động mọi link `/uploads/<tệp>` trong phản hồi JSON và SSE của máy chủ (HMAC + hạn dùng).

Ghép với `uploads.require_signature` (mặc định bật): tệp chỉ tải được qua link do chính máy chủ phát ra; link thô/đoán tên bị 403.
Nhờ ký ở một chỗ nên frontend và các nơi backend tự ghép `/uploads/...` không phải sửa. Link đã có chữ ký được giữ nguyên."""

import gzip
import re
import time

from core import artifacts

TTL = 7 * 86400
_RE = re.compile(r"((?:https?://[A-Za-z0-9.\-:]+)?)/uploads/([A-Za-z0-9_\-]+(?:\.[A-Za-z0-9]+)?)(?![A-Za-z0-9_.\-?&=%])")


def _repl(m):
    name = m.group(2)
    # làm tròn hạn theo giờ: cùng một tệp ra cùng một link trong 1 giờ (trình duyệt cache được)
    exp = int(time.time() // 3600 * 3600 + TTL)
    return f"{m.group(1)}/uploads/{name}?exp={exp}&sig={artifacts._mac(name, exp)}"


def sign_text(text: str) -> str:
    return _RE.sub(_repl, text) if "/uploads/" in text else text


def init_app(app):
    @app.after_request
    def _sign(resp):
        if resp.direct_passthrough or resp.status_code >= 500:
            return resp
        mt = resp.mimetype
        if mt == "application/json":
            raw = resp.get_data()
            gz = resp.headers.get("Content-Encoding") == "gzip"  # system.py nén JSON lớn trước khi tới đây
            if gz:
                raw = gzip.decompress(raw)
            body = raw.decode("utf-8", "replace")
            if "/uploads/" in body:
                out = sign_text(body).encode("utf-8")
                resp.set_data(gzip.compress(out, 5) if gz else out)
        elif mt == "text/event-stream":
            src = resp.response
            resp.response = (sign_text(c.decode("utf-8", "replace") if isinstance(c, bytes) else c) for c in src)
        return resp
