"""Tác vụ nền dùng chung: danh sách job, chủ sở hữu, dọn file tạm."""

import json
import threading
import time
import uuid
from pathlib import Path

from . import auth, config, gpu, jobstore

UPLOAD_DIR = Path(config.UPLOAD_DIR)
jobs = {}


def _load_jobs():
    """Nạp lại tác vụ sau khi server khởi động lại: kết quả đã xong vẫn xem được,
    tác vụ đang chạy dở được báo rõ lý do thay vì biến mất (404)."""
    try:
        saved = jobstore.load_all()
    except Exception as e:
        print(f"[jobs] không nạp được: {e}")
        return
    for jid, j in saved.items():
        if j.get("status") not in ("completed", "failed"):
            j.update(
                status="failed",
                error="Server đã khởi động lại khi tác vụ đang chạy. Vui lòng chạy lại.",
                message="Server đã khởi động lại khi tác vụ đang chạy. Vui lòng chạy lại.",
            )
        jobs.setdefault(jid, j)


_saved = {}  # id -> chuỗi JSON lần lưu gần nhất (chỉ ghi job đã đổi)


def _save_jobs():
    try:
        changed, current = {}, {}
        for jid, j in list(jobs.items()):
            snap = json.dumps(j, ensure_ascii=False, default=str, sort_keys=True)
            current[jid] = snap
            if _saved.get(jid) != snap:
                changed[jid] = j
        if changed:
            jobstore.save_many(changed)
        gone = [i for i in _saved if i not in current]
        if gone:
            jobstore.delete_many(gone)
        _saved.clear()
        _saved.update(current)
    except Exception as e:
        print(f"[jobs] không lưu được: {e}")


def _persist_loop():
    while True:
        time.sleep(3)
        _save_jobs()


_load_jobs()
_saved.update({jid: None for jid in jobs})  # để phát hiện job đã bị dọn mà vẫn còn trong DB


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


def cancel(job_id):
    """Huỷ tác vụ: đang xếp hàng GPU thì rời hàng ngay; đã chạy thì đánh dấu và bỏ kết quả. -> True nếu có tác vụ để huỷ."""
    j = jobs.get(job_id)
    if not j or j.get("status") in ("completed", "failed", "cancelled"):
        return False
    j.update(cancel_requested=True, status="cancelled", message="Đã huỷ theo yêu cầu.")
    return True


# gpu.task dò tên "<họ>:<job_id>" để rời hàng đợi khi job bị huỷ
gpu.is_cancelled = lambda name: bool(jobs.get(str(name).rsplit(":", 1)[-1], {}).get("cancel_requested"))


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
            from . import artifacts

            artifacts.mark_missing(str(UPLOAD_DIR))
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
