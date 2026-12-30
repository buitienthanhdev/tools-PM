"""Giới hạn tốc độ theo IP (cửa sổ trượt, trong bộ nhớ) cho các đường vào công khai cho bot/AI.

Cấu hình data/config.json "rate_limit": {"enabled": true, "per_minute": 60, "heavy_per_minute": 12}
hoặc biến môi trường PM_RATE_LIMIT=0 để tắt. IP thật lấy từ CF-Connecting-IP chỉ khi kết nối đến từ loopback
(Cloudflare Tunnel), để client không tự giả IP.
"""

import os
import threading
import time
from collections import defaultdict, deque

from flask import jsonify, request

from . import config

_lock = threading.Lock()
_hits = defaultdict(deque)  # (nhóm, ip) -> thời điểm các lượt gọi
_last_sweep = [0.0]

# POST vào các đường này tốn GPU/CPU nhiều → hạn mức thấp hơn
_HEAVY = ("/api/ai/invoke", "/api/ai/pipeline", "/api/ai/agent", "/api/ai/tools/", "/v1/", "/mcp",
          "/api/transcribe", "/api/voxcpm", "/api/image", "/api/video", "/api/genreport")
_LIGHT = ("/api/ai/", "/api/workspace/", "/api/screen-translator/")


def _cfg():
    c = {"enabled": True, "per_minute": 120, "heavy_per_minute": 20}
    try:
        c.update(config.get().get("rate_limit") or {})
    except Exception:
        pass
    if os.environ.get("PM_RATE_LIMIT") == "0":
        c["enabled"] = False
    return c


def client_ip():
    ip = request.remote_addr or "?"
    if ip in ("127.0.0.1", "::1"):
        ip = (request.headers.get("CF-Connecting-IP") or request.headers.get("X-Forwarded-For", "").split(",")[0].strip() or ip)
    return ip


def _bucket(path, method):
    if method not in ("POST", "PUT", "PATCH", "DELETE"):
        return None
    if path == "/api/image/discard":  # chỉ huỷ và xoá: bị chặn thì tác vụ chạy tiếp và ảnh nằm lại máy chủ
        return None
    if path == "/api/screen-translator/jobs":  # mở không cần đăng nhập
        return "heavy"
    if path.startswith(_HEAVY):
        return "heavy"
    if path.startswith(_LIGHT):
        return "light"
    return None


def check():
    """before_request: trả (response, 429) khi vượt hạn mức, ngược lại None."""
    c = _cfg()
    if not c["enabled"]:
        return None
    kind = _bucket(request.path, request.method)
    if not kind:
        return None
    limit = int(c["heavy_per_minute"] if kind == "heavy" else c["per_minute"])
    now = time.time()
    key = (kind, client_ip())
    with _lock:
        q = _hits[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= limit:
            wait = max(1, int(60 - (now - q[0])))
            resp = jsonify({"ok": False, "error": f"Quá nhiều yêu cầu, thử lại sau {wait} giây.", "code": "rate_limited"})
            resp.status_code = 429
            resp.headers["Retry-After"] = str(wait)
            return resp
        q.append(now)
        if now - _last_sweep[0] > 300:  # dọn khoá cũ để không phình bộ nhớ
            _last_sweep[0] = now
            for k in [k for k, v in _hits.items() if not v or now - v[-1] > 60]:
                _hits.pop(k, None)
    return None


def init_app(app):
    app.before_request(check)
