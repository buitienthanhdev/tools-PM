"""Sổ đăng ký tệp (artifact registry) + link tải có chữ ký.

Mỗi tệp tạo ra/tải lên trong /uploads được ghi: id, chủ sở hữu, sha256 (tệp ≤ 100 MB), kích thước, mime, nguồn, hạn.
Link ký: /uploads/<tên>?exp=<unix>&sig=<hmac> — bật bắt buộc bằng config "uploads": {"require_signature": true}
(mặc định tắt để không làm hỏng link cũ). Khoá ký lấy từ secret của ứng dụng.
"""

import hashlib
import hmac
import mimetypes
import os
import time
import uuid

from . import auth, config, sqlite_util

DB_PATH = os.path.join(config.DATA_DIR, "artifacts.db")
HASH_LIMIT = 100 * 1024 * 1024
_SCHEMA = """CREATE TABLE IF NOT EXISTS artifacts(
  id TEXT PRIMARY KEY, stored_name TEXT UNIQUE, name TEXT, owner TEXT, sha256 TEXT, size INTEGER, mime TEXT,
  source TEXT, job_id TEXT, created_at REAL, expires_at REAL, deleted_at REAL);
CREATE INDEX IF NOT EXISTS art_owner ON artifacts(owner, created_at);
CREATE INDEX IF NOT EXISTS art_sha ON artifacts(sha256)"""


def _db():
    c = sqlite_util.connect(DB_PATH)
    for stmt in _SCHEMA.split(";"):
        c.execute(stmt)
    return c


def _sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def register(stored_name, name=None, owner=None, source=None, job_id=None, upload_dir=None):
    """Ghi/ cập nhật một tệp đã nằm trong upload_dir. Không bao giờ làm hỏng luồng chính nếu lỗi."""
    try:
        fp = os.path.join(upload_dir or config.UPLOAD_DIR, stored_name)
        size = os.path.getsize(fp)
        ttl = float(config.get().get("upload_ttl_hours", 24)) * 3600
        now = time.time()
        db = _db()
        db.execute("INSERT INTO artifacts(id,stored_name,name,owner,sha256,size,mime,source,job_id,created_at,expires_at) "
                   "VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(stored_name) DO UPDATE SET name=excluded.name, "
                   "owner=excluded.owner, size=excluded.size, source=excluded.source, deleted_at=NULL",
                   (uuid.uuid4().hex[:12], stored_name, name or stored_name, owner,
                    _sha256(fp) if size <= HASH_LIMIT else None, size,
                    mimetypes.guess_type(name or stored_name)[0] or "application/octet-stream",
                    source, job_id, now, now + ttl))
    except Exception as e:
        print(f"[artifacts] không ghi được {stored_name}: {e}")


def get(stored_name):
    row = _db().execute("SELECT id,stored_name,name,owner,sha256,size,mime,source,job_id,created_at,expires_at,deleted_at "
                        "FROM artifacts WHERE stored_name=?", (stored_name,)).fetchone()
    return dict(zip(("id", "stored_name", "name", "owner", "sha256", "size", "mime", "source", "job_id", "created_at",
                     "expires_at", "deleted_at"), row)) if row else None


def list_for(owner, limit=100):
    rows = _db().execute("SELECT stored_name,name,size,mime,source,created_at,expires_at FROM artifacts "
                         "WHERE owner=? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT ?", (owner, limit)).fetchall()
    return [dict(zip(("stored_name", "name", "size", "mime", "source", "created_at", "expires_at"), r)) for r in rows]


def mark_missing(upload_dir=None):
    """Đánh dấu đã xoá cho tệp không còn trên đĩa (sau khi dọn TTL)."""
    d = upload_dir or config.UPLOAD_DIR
    db = _db()
    now = time.time()
    for (name,) in db.execute("SELECT stored_name FROM artifacts WHERE deleted_at IS NULL").fetchall():
        if not os.path.exists(os.path.join(d, name)):
            db.execute("UPDATE artifacts SET deleted_at=? WHERE stored_name=?", (now, name))


def _key():
    return auth.secret_key().encode()


def _mac(name, exp):
    return hmac.new(_key(), f"{name}|{exp}".encode(), hashlib.sha256).hexdigest()[:32]


def sign(stored_name, ttl=3600):
    exp = int(time.time() + ttl)
    return f"/uploads/{stored_name}?exp={exp}&sig={_mac(stored_name, exp)}"


def verify(stored_name, exp, sig):
    try:
        return int(exp) >= time.time() and hmac.compare_digest(str(sig), _mac(stored_name, int(exp)))
    except (TypeError, ValueError):
        return False


def signature_required():
    return bool((config.get().get("uploads") or {}).get("require_signature", True))
