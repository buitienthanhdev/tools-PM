"""Nhật ký mọi lần gọi LLM (model gateway nội bộ): ai gọi (tool/tên), model, độ trễ, thành công/lỗi, token.

Ghi vào SQLite data/llm_usage.db; xem tổng hợp ở /api/admin/llm/usage (cần admin). Không lưu nội dung prompt.
"""

import os
import threading
import time

from . import config, sqlite_util

DB_PATH = os.path.join(config.DATA_DIR, "llm_usage.db")
_SCHEMA = """CREATE TABLE IF NOT EXISTS calls(
  ts REAL, kind TEXT, name TEXT, model TEXT, ms INTEGER, ok INTEGER, error TEXT, prompt_tokens INTEGER, eval_tokens INTEGER, owner TEXT);
CREATE INDEX IF NOT EXISTS calls_ts ON calls(ts)"""
_RETENTION_DAYS = 60
_tl = threading.local()
_last_purge = [0.0]


def _db():
    c = sqlite_util.connect(DB_PATH)
    for stmt in _SCHEMA.split(";"):
        c.execute(stmt)
    if "owner" not in {r[1] for r in c.execute("PRAGMA table_info(calls)")}:  # DB tạo trước khi có cột owner
        c.execute("ALTER TABLE calls ADD COLUMN owner TEXT")
    return c


def set_owner(email):
    """Gắn người dùng cho các lần gọi LLM tiếp theo của luồng này (app.before_request gọi mỗi yêu cầu)."""
    _tl.owner = email


def note_tokens(data: dict):
    """Gọi với phản hồi cuối của Ollama để gắn token vào lần ghi sắp tới của luồng này."""
    _tl.tokens = (int(data.get("prompt_eval_count") or 0), int(data.get("eval_count") or 0))


def record(kind, name, model, started, ok, error=None):
    p, e = getattr(_tl, "tokens", (0, 0))
    _tl.tokens = (0, 0)
    try:
        now = time.time()
        db = _db()
        db.execute("INSERT INTO calls VALUES(?,?,?,?,?,?,?,?,?,?)",
                   (now, kind, name, model, int((now - started) * 1000), 1 if ok else 0, (error or "")[:200], p, e, getattr(_tl, "owner", None)))
        if now - _last_purge[0] > 3600:
            _last_purge[0] = now
            db.execute("DELETE FROM calls WHERE ts<?", (now - _RETENTION_DAYS * 86400,))
    except Exception as ex:  # nhật ký không bao giờ được làm hỏng cuộc gọi LLM
        print(f"[llm_usage] {ex}")


def tracked(kind):
    """Decorator cho hàm gọi LLM không phải generator: hàm nhận (model, ...) và kwarg name."""
    def deco(fn):
        import functools
        import inspect

        p = inspect.signature(fn).parameters.get("name")
        default_name = p.default if p is not None and p.default is not inspect.Parameter.empty else kind

        @functools.wraps(fn)
        def wrapper(model, *a, **kw):
            t0 = time.time()
            name = kw.get("name") or default_name
            try:
                out = fn(model, *a, **kw)
            except Exception as e:
                record(kind, name, model, t0, False, str(e))
                raise
            record(kind, name, model, t0, True)
            return out
        return wrapper
    return deco


def tokens_since(ts, model_like="%"):
    """Tổng token (vào + ra) từ mốc ts của các model khớp mẫu LIKE (vd 'cloud:%' cho hạn mức cloud của gateway)."""
    try:
        row = _db().execute("SELECT SUM(COALESCE(prompt_tokens,0)+COALESCE(eval_tokens,0)) FROM calls WHERE ts>=? AND model LIKE ?",
                            (ts, model_like)).fetchone()
        return int(row[0] or 0)
    except Exception:
        return 0


def summary(days=7):
    since = time.time() - days * 86400
    db = _db()
    rows = db.execute("SELECT name, model, COUNT(*), SUM(1-ok), CAST(AVG(ms) AS INT), MAX(ms), "
                      "SUM(prompt_tokens), SUM(eval_tokens) FROM calls WHERE ts>=? GROUP BY name, model "
                      "ORDER BY COUNT(*) DESC", (since,)).fetchall()
    keys = ("name", "model", "calls", "errors", "avg_ms", "max_ms", "prompt_tokens", "eval_tokens")
    recent_err = db.execute("SELECT ts,name,model,error FROM calls WHERE ok=0 AND ts>=? ORDER BY ts DESC LIMIT 20",
                            (since,)).fetchall()
    return {"days": days, "by_tool": [dict(zip(keys, r)) for r in rows],
            "recent_errors": [dict(zip(("ts", "name", "model", "error"), r)) for r in recent_err]}


def summary_by_owner(days=7):
    since = time.time() - days * 86400
    rows = _db().execute("SELECT COALESCE(owner,'(hệ thống/không rõ)'), COUNT(*), SUM(1-ok), SUM(prompt_tokens), SUM(eval_tokens), "
                         "SUM(ms) FROM calls WHERE ts>=? GROUP BY owner ORDER BY SUM(prompt_tokens+eval_tokens) DESC", (since,)).fetchall()
    keys = ("owner", "calls", "errors", "prompt_tokens", "eval_tokens", "total_ms")
    return [dict(zip(keys, r)) for r in rows]
