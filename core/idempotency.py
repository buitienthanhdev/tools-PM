"""Idempotency-Key cho /api/ai/invoke: cùng key + cùng công cụ + cùng tham số → trả lại kết quả cũ (10 phút), không chạy lại.
Chỉ lưu kết quả thành công; lỗi thì client gọi lại (= retry) vẫn chạy thật. Hai yêu cầu trùng key đồng thời: yêu cầu sau chờ yêu cầu đầu."""

import hashlib
import json
import threading
import time

TTL = 600
MAX_ENTRIES = 500
_store = {}  # digest -> (ts, res, code)
_locks = {}
_guard = threading.Lock()


def _digest(owner, key, tool, args):
    raw = json.dumps([owner, key, tool, args], sort_keys=True, default=str, ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def run(owner, key, tool, args, fn):
    """fn() -> (res, code). Không có key thì chạy thẳng."""
    key = (key or "").strip()[:200]
    if not key:
        return fn()
    d = _digest(owner, key, tool, args)
    with _guard:
        lock = _locks.setdefault(d, threading.Lock())
    with lock:
        now = time.time()
        hit = _store.get(d)
        if hit and now - hit[0] < TTL:
            res = dict(hit[1])
            res["idempotent_replay"] = True
            return res, hit[2]
        res, code = fn()
        if code == 200 and isinstance(res, dict) and res.get("ok"):
            with _guard:
                if len(_store) >= MAX_ENTRIES:
                    for k, _ in sorted(_store.items(), key=lambda kv: kv[1][0])[: MAX_ENTRIES // 5]:
                        _store.pop(k, None)
                        _locks.pop(k, None)
                _store[d] = (time.time(), res, code)
        return res, code
