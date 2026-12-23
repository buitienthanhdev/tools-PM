"""Hạn mức dung lượng thư mục tải lên: vượt `uploads.max_total_gb` (mặc định 50) thì từ chối tải thêm (HTTP 507)."""

import time
from pathlib import Path

from flask import jsonify, request

from core import config, jobs

_cache = {"t": 0.0, "size": 0}
_UPLOAD_PATHS = ("/api/ai/upload", "/api/workspace/files", "/api/image/upload")


def used_bytes() -> int:
    if time.time() - _cache["t"] > 30:
        total = 0
        try:
            for f in Path(jobs.UPLOAD_DIR).iterdir():
                if f.is_file():
                    total += f.stat().st_size
        except OSError:
            pass
        _cache.update(t=time.time(), size=total)
    return _cache["size"]


def limit_bytes() -> int:
    return int(float((config.get().get("uploads") or {}).get("max_total_gb", 50)) * 1024 ** 3)


def init_app(app):
    @app.before_request
    def _quota():
        if request.method == "POST" and request.path in _UPLOAD_PATHS and limit_bytes() > 0 and used_bytes() >= limit_bytes():
            return jsonify(ok=False, error="Kho tệp tải lên đã đầy. Liên hệ quản trị viên để dọn dẹp."), 507
