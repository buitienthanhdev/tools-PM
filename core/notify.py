"""Thông báo phía máy chủ cho từng người dùng (notifications.json trong thư mục workspace).

Dùng khi việc xong lúc người dùng không còn mở trang: lịch tự động chạy xong, lượt trả lời chạy nền xong.
Trình duyệt hỏi định kỳ GET /api/workspace/notifications?since=… rồi đưa vào chuông thông báo.
"""

import json
import os
import threading
import time
import uuid

_lock = threading.Lock()
MAX_ITEMS = 50


def _path(user_dir):
    return os.path.join(user_dir, "notifications.json")


def _read(user_dir):
    try:
        with open(_path(user_dir), encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def add(user_dir, title, body="", conv_id=None, kind="info"):
    if not user_dir:
        return None
    item = {
        "id": uuid.uuid4().hex[:10],
        "title": str(title or "")[:120],
        "body": str(body or "")[:240],
        "conv_id": conv_id,
        "kind": kind,
        "created_at": int(time.time() * 1000),
    }
    with _lock:
        items = [item] + _read(user_dir)
        os.makedirs(user_dir, exist_ok=True)
        tmp = _path(user_dir) + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(items[:MAX_ITEMS], f, ensure_ascii=False)
        os.replace(tmp, _path(user_dir))
    return item


def since(user_dir, ts=0):
    """Thông báo mới hơn mốc `ts` (ms), mới nhất trước."""
    if not user_dir:
        return []
    with _lock:
        items = _read(user_dir)
    return [n for n in items if (n.get("created_at") or 0) > int(ts or 0)]
