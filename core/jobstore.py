"""Lưu bền danh sách job vào SQLite (thay data/jobs.json ghi lại cả tệp mỗi 3 giây).

core.jobs vẫn giữ dict `jobs` trong RAM làm nguồn chạy; module này chỉ lưu các job đổi trạng thái và nạp lại khi
khởi động. Tệp jobs.json cũ được nhập một lần rồi đổi tên .migrated.
"""

import json
import os
import time

from . import config, sqlite_util

DB_PATH = os.path.join(config.DATA_DIR, "jobs.db")
LEGACY_JSON = os.path.join(config.DATA_DIR, "jobs.json")
_SCHEMA = """CREATE TABLE IF NOT EXISTS jobs(
  id TEXT PRIMARY KEY, owner TEXT, status TEXT, created_at REAL, updated_at REAL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS jobs_owner ON jobs(owner, created_at)"""


def _db():
    c = sqlite_util.connect(DB_PATH)
    for stmt in _SCHEMA.split(";"):
        c.execute(stmt)
    return c


def load_all() -> dict:
    out = {}
    db = _db()
    if db.execute("SELECT COUNT(*) FROM jobs").fetchone()[0] == 0 and os.path.exists(LEGACY_JSON):
        try:
            with open(LEGACY_JSON, encoding="utf-8") as f:
                legacy = json.load(f)
            save_many(legacy)
            os.replace(LEGACY_JSON, LEGACY_JSON + ".migrated")
        except Exception as e:
            print(f"[jobstore] không nhập được jobs.json: {e}")
    for jid, data in db.execute("SELECT id, data FROM jobs"):
        try:
            out[jid] = json.loads(data)
        except ValueError:
            continue
    return out


def save_many(jobs: dict):
    now = time.time()
    db = _db()
    db.execute("BEGIN")
    try:
        for jid, j in jobs.items():
            db.execute("INSERT INTO jobs(id,owner,status,created_at,updated_at,data) VALUES(?,?,?,?,?,?) "
                       "ON CONFLICT(id) DO UPDATE SET owner=excluded.owner, status=excluded.status, "
                       "updated_at=excluded.updated_at, data=excluded.data",
                       (jid, j.get("owner"), j.get("status"), j.get("created_at"), now,
                        json.dumps(j, ensure_ascii=False, default=str)))
        db.execute("COMMIT")
    except Exception:
        db.execute("ROLLBACK")
        raise


def delete_many(ids):
    db = _db()
    db.executemany("DELETE FROM jobs WHERE id=?", [(i,) for i in ids])
