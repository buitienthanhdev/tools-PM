"""Ký tự động mọi link `/uploads/<tệp>` trong phản hồi JSON và SSE của máy chủ (HMAC + hạn dùng).

Ghép với `uploads.require_signature` (mặc định bật): tệp chỉ tải được qua link do chính máy chủ phát ra; link thô/đoán tên bị 403.
Nhờ ký ở một chỗ nên frontend và các nơi backend tự ghép `/uploads/...` không phải sửa. Link đã có chữ ký được giữ nguyên."""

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
            body = resp.get_data(as_text=True)
            if "/uploads/" in body:
                resp.set_data(sign_text(body))
        elif mt == "text/event-stream":
            src = resp.response
            resp.response = (sign_text(c.decode("utf-8", "replace") if isinstance(c, bytes) else c) for c in src)
        return resp
