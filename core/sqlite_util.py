"""Kết nối SQLite dùng chung (WAL, timeout) cho job store, artifact registry và nhật ký LLM."""

import os
import sqlite3
import threading

_local = threading.local()


def connect(path: str) -> sqlite3.Connection:
    """Một kết nối cho mỗi (luồng, đường dẫn); tự tạo thư mục."""
    cache = getattr(_local, "c", None)
    if cache is None:
        cache = _local.c = {}
    c = cache.get(path)
    if c is None:
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        c = sqlite3.connect(path, timeout=15, isolation_level=None)
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA synchronous=NORMAL")
        cache[path] = c
    return c
