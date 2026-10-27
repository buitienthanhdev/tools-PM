"""Tác vụ nền dùng chung: danh sách job, chủ sở hữu, dọn file tạm."""

import json
import os
import threading
import time
import uuid
from pathlib import Path

from . import auth, config

UPLOAD_DIR = Path(config.UPLOAD_DIR)
JOBS_FILE = Path(config.DATA_DIR) / "jobs.json"
jobs = {}


def _load_jobs():
    """Nạp lại tác vụ sau khi server khởi động lại: kết quả đã xong vẫn xem được,
    tác vụ đang chạy dở được báo rõ lý do thay vì biến mất (404)."""
    try:
        saved = json.loads(JOBS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return
    for jid, j in saved.items():
        if j.get("status") not in ("completed", "failed"):
            j.update(
                status="failed",
                error="Server đã khởi động lại khi tác vụ đang chạy. Vui lòng chạy lại.",
                message="Server đã khởi động lại khi tác vụ đang chạy. Vui lòng chạy lại.",
            )
        jobs.setdefault(jid, j)


def _save_jobs():
    try:
        tmp = JOBS_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(dict(jobs), ensure_ascii=False, default=str), encoding="utf-8")
        os.replace(tmp, JOBS_FILE)
    except Exception as e:
        print(f"[jobs] không lưu được: {e}")


def _persist_loop():
    last = None
    while True:
        time.sleep(3)
        state = [(k, j.get("status"), j.get("progress")) for k, j in list(jobs.items())]
        if state != last:
            _save_jobs()
            last = state


_load_jobs()


def new_job(message, **extra):
    """Tạo tác vụ gắn với người dùng đang đăng nhập (người khác không xem được)."""
    job_id = str(uuid.uuid4())
    user = auth.current_user()
    jobs[job_id] = {
        "id": job_id,
        "status": "queued",
        "progress": 5,
        "message": message,
        "created_at": time.time(),
        "owner": user["email"] if user else None,
        **extra,
    }
    return job_id


def gpu_wait_msg(job_id):
    return lambda n: jobs[job_id].update(
        message=f"Đang chờ đến lượt dùng GPU ({n} tác vụ phía trước)..."
    )


def _cleanup_loop():
    while True:
        try:
            ttl = float(config.get()["upload_ttl_hours"]) * 3600
            now = time.time()
            for f in UPLOAD_DIR.iterdir():
                if f.is_file() and now - f.stat().st_mtime > ttl:
                    f.unlink(missing_ok=True)
            for jid in [
                k for k, j in jobs.items() if now - j.get("created_at", now) > ttl
            ]:
                jobs.pop(jid, None)
        except Exception as e:
            print(f"[cleanup] {e}")
        time.sleep(3600)


def start_cleanup():
    threading.Thread(target=_cleanup_loop, daemon=True).start()
    threading.Thread(target=_persist_loop, daemon=True).start()
