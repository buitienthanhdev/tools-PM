"""ZEROXAI Brain — bộ nhớ kinh nghiệm giúp AI khôn dần lên.

Lưu ở data/brain/brain.db (SQLite, chạy hoàn toàn cục bộ):
- experiences: mỗi lần một công cụ chạy (yêu cầu, tham số, thành công/lỗi, thời gian, đánh giá 👍/👎 của người dùng).
- lessons: bài học rút ra (do AI tự tóm tắt khi công cụ lỗi / bị chấm 👎, hoặc do người dùng tự dạy).
  Mỗi bài học có điểm (score): được dùng mà kết quả tốt thì tăng, bị chê thì giảm; điểm quá thấp thì tắt.

Trước khi lập kế hoạch / trả lời, AI nạp các bài học liên quan nhất (vector qwen3-embedding, hoặc từ khoá khi GPU bận).
Mọi hàm đều không được làm hỏng luồng chính: lỗi trong Brain chỉ in log.
"""

import json
import os
import re
import sqlite3
import threading
import time
import traceback
import uuid

from core import config

DB_PATH = os.path.join(config.DATA_DIR, "brain", "brain.db")
MAX_EXPERIENCES = 20000
MIN_SCORE = -3  # bài học tụt dưới ngưỡng này thì tự tắt
SKIP_TOOLS = {"memory.manage", "ui.open_module"}

_lock = threading.RLock()
_conn = None
_learning = set()  # chữ ký lỗi đang được rút bài học (chống chạy trùng)


# ── Kết nối & lược đồ ─────────────────────────────────────────
def _db():
    global _conn
    with _lock:
        if _conn is None:
            os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
            c = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=30)
            c.row_factory = sqlite3.Row
            c.execute("PRAGMA journal_mode=WAL")
            c.executescript(
                """
                CREATE TABLE IF NOT EXISTS experiences (
                    id TEXT PRIMARY KEY, owner TEXT, tool TEXT, prompt TEXT, args_json TEXT,
                    ok INTEGER, error TEXT, summary TEXT, duration_ms INTEGER,
                    rating INTEGER DEFAULT 0, feedback TEXT, lesson_ids TEXT, created_at REAL
                );
                CREATE INDEX IF NOT EXISTS ix_exp_owner ON experiences(owner, created_at);
                CREATE INDEX IF NOT EXISTS ix_exp_tool ON experiences(tool, ok);
                CREATE TABLE IF NOT EXISTS lessons (
                    id TEXT PRIMARY KEY, owner TEXT, tool TEXT, text TEXT, source TEXT,
                    score REAL DEFAULT 1, uses INTEGER DEFAULT 0, active INTEGER DEFAULT 1,
                    signature TEXT, vec BLOB, created_at REAL, updated_at REAL
                );
                CREATE INDEX IF NOT EXISTS ix_les_owner ON lessons(owner, active);
                CREATE INDEX IF NOT EXISTS ix_les_sig ON lessons(signature);
                """
            )
            _conn = c
        return _conn


def _run(sql, params=()):
    with _lock:
        cur = _db().execute(sql, params)
        _db().commit()
        return cur


def _all(sql, params=()):
    with _lock:
        return [dict(r) for r in _db().execute(sql, params).fetchall()]


def is_admin(user):
    """Admin thật hoặc danh tính mở (khách/bot): hệ thống mở cho bot nên không giới hạn quyền xem/sửa bộ nhớ."""
    u = user or {}
    return u.get("role") == "admin" or bool(u.get("open_access"))


def _owner(user):
    return str((user or {}).get("email") or "guest").strip().lower()


# ── Ghi kinh nghiệm ──────────────────────────────────────────
def record(tool, args, ctx, res, duration_ms, lesson_ids=None):
    """Gọi sau mỗi lần công cụ chạy. Lỗi → nền: AI tóm tắt bài học."""
    if tool in SKIP_TOOLS:
        return None
    try:
        res = res if isinstance(res, dict) else {}
        ok = bool(res.get("ok"))
        clean_args = {k: v for k, v in (args or {}).items() if k not in ("file_base64",) and not str(k).startswith("_")}
        exp_id = uuid.uuid4().hex[:12]
        owner = _owner(ctx.get("user"))
        _run(
            "INSERT INTO experiences (id, owner, tool, prompt, args_json, ok, error, summary, duration_ms, lesson_ids, created_at)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (exp_id, owner, tool, str(ctx.get("prompt") or "")[:2000],
             json.dumps(clean_args, ensure_ascii=False, default=str)[:4000], int(ok),
             str(res.get("error") or "")[:1000], str(res.get("summary") or "")[:500], int(duration_ms),
             json.dumps(lesson_ids or []), time.time()),
        )
        if not ok and res.get("error"):
            _learn_async(owner, tool, exp_id, reason="error")
        _trim()
        return exp_id
    except Exception:
        traceback.print_exc()
        return None


def _trim():
    n = _all("SELECT COUNT(*) AS n FROM experiences")[0]["n"]
    if n > MAX_EXPERIENCES:
        _run("DELETE FROM experiences WHERE id IN (SELECT id FROM experiences WHERE rating = 0 ORDER BY created_at LIMIT ?)",
             (n - MAX_EXPERIENCES,))


def feedback(exp_id, rating, note="", user=None):
    """Người dùng chấm 👍 (1) / 👎 (-1) một lần chạy. 👎 → AI rút bài học từ góp ý."""
    rows = _all("SELECT * FROM experiences WHERE id=?", (exp_id,))
    if not rows:
        return None
    exp = rows[0]
    if exp["owner"] != _owner(user) and not is_admin(user):
        return None
    rating = 1 if int(rating) > 0 else -1
    _run("UPDATE experiences SET rating=?, feedback=? WHERE id=?", (rating, str(note or "")[:1000], exp_id))
    # bài học đã dùng cho lần chạy này: được khen thì tăng điểm, bị chê thì giảm
    for lid in json.loads(exp.get("lesson_ids") or "[]"):
        _run("UPDATE lessons SET score = score + ?, updated_at=? WHERE id=?", (0.5 * rating, time.time(), lid))
    _run("UPDATE lessons SET active=0 WHERE score < ?", (MIN_SCORE,))
    if rating < 0:
        _learn_async(exp["owner"], exp["tool"], exp_id, reason="feedback")
    return {**exp, "rating": rating, "feedback": note}


# ── Rút bài học (AI) ─────────────────────────────────────────
def _signature(tool, text):
    norm = re.sub(r"[0-9a-f]{8,}|\d+", "#", (text or "").lower())
    return f"{tool}|{norm[:160]}"


def _learn_async(owner, tool, exp_id, reason):
    threading.Thread(target=_learn, args=(owner, tool, exp_id, reason), daemon=True, name=f"brain-learn-{exp_id}").start()


def _learn(owner, tool, exp_id, reason):
    from core import llm

    try:
        exp = _all("SELECT * FROM experiences WHERE id=?", (exp_id,))[0]
        basis = exp["feedback"] if reason == "feedback" and exp.get("feedback") else exp["error"]
        sig = _signature(tool, basis)
        with _lock:
            if sig in _learning:
                return
            _learning.add(sig)
        try:
            if reason == "error" and _all("SELECT id FROM lessons WHERE signature=? AND owner=?", (sig, owner)):
                return  # lỗi này đã có bài học
            prompt = (
                "Bạn là bộ phận tự rút kinh nghiệm của ZEROXAI. Dựa vào lần chạy công cụ dưới đây, viết MỘT bài học ngắn"
                " (1–2 câu, tiếng Việt, cụ thể, có thể làm theo ngay) để lần sau AI chọn công cụ/tham số đúng hơn"
                " hoặc làm đúng ý người dùng hơn. Không lặp lại thông báo lỗi nguyên văn; nêu cách làm đúng."
                " Nếu lỗi do máy bận/mạng/tạm thời và không có gì để học, trả lời đúng một từ: KHONG.\n\n"
                f"Công cụ: {tool}\nYêu cầu người dùng: {exp['prompt'][:600]}\nTham số: {exp['args_json'][:800]}\n"
                f"Kết quả: {'thành công' if exp['ok'] else 'thất bại'}\nLỗi: {exp['error'][:500]}\n"
                + (f"Góp ý của người dùng (👎): {exp['feedback'][:500]}\n" if exp.get("feedback") else "")
            )
            model = llm.resolve_model(config.get().get("models", {}).get("brain") or "qwen4:35b-a3b")
            text = llm.chat(model, [{"role": "user", "content": prompt}], temperature=0.1, num_predict=200,
                            timeout=600, name="brain-learn").strip()
            text = re.sub(r"\*\*|__", "", text)
            text = re.sub(r"^[\-\*\s]*(bài học:)?\s*", "", text, flags=re.I).strip()
            if not text or text.upper().startswith("KHONG") or len(text) < 12:
                return
            add_lesson(owner, text[:500], tool=tool, source=f"auto:{reason}", signature=sig)
        finally:
            with _lock:
                _learning.discard(sig)
    except Exception:
        traceback.print_exc()


def add_lesson(owner, text, tool="", source="manual", signature=None):
    text = str(text or "").strip()
    if not text:
        return None
    lid = uuid.uuid4().hex[:12]
    now = time.time()
    _run(
        "INSERT INTO lessons (id, owner, tool, text, source, score, signature, vec, created_at, updated_at)"
        " VALUES (?,?,?,?,?,?,?,?,?,?)",
        (lid, owner, tool or "", text[:500], source, 2.0 if source == "manual" else 1.0, signature, _embed_bytes(text), now, now),
    )
    return lid


def update_lesson(lid, user, **fields):
    rows = _all("SELECT * FROM lessons WHERE id=?", (lid,))
    if not rows or (rows[0]["owner"] != _owner(user) and not is_admin(user)):
        return None
    sets, params = [], []
    if "text" in fields and str(fields["text"]).strip():
        sets += ["text=?", "vec=?"]
        params += [str(fields["text"]).strip()[:500], _embed_bytes(fields["text"])]
    if "active" in fields:
        sets.append("active=?")
        params.append(1 if fields["active"] else 0)
        if fields["active"] and rows[0]["score"] < MIN_SCORE:
            sets.append("score=1")
    if "tool" in fields:
        sets.append("tool=?")
        params.append(str(fields["tool"] or ""))
    if not sets:
        return rows[0]
    _run(f"UPDATE lessons SET {', '.join(sets)}, updated_at=? WHERE id=?", (*params, time.time(), lid))
    return _all("SELECT * FROM lessons WHERE id=?", (lid,))[0]


def delete_lesson(lid, user):
    rows = _all("SELECT owner FROM lessons WHERE id=?", (lid,))
    if not rows or (rows[0]["owner"] != _owner(user) and not is_admin(user)):
        return False
    _run("DELETE FROM lessons WHERE id=?", (lid,))
    return True


# ── Vector ───────────────────────────────────────────────────
def _gpu_free():
    try:
        from core import gpu

        return not gpu.status()["busy"]
    except Exception:
        return False


def _embed_bytes(text):
    """Vector hoá khi GPU rảnh; GPU bận thì để trống (tìm bằng từ khoá, bổ sung vector sau)."""
    if not _gpu_free():
        return None
    try:
        from core import llm

        model = config.get().get("models", {}).get("embed", "qwen3-embedding:0.6b")
        if not llm.status(model).get("ok"):
            return None
        return llm.embed(model, [str(text)[:2000]], name="brain-embed", timeout=30)[0].astype("float32").tobytes()
    except Exception:
        return None


def _tokens(text):
    return {t for t in re.findall(r"\w+", (text or "").lower()) if len(t) > 1}


# ── Gợi lại bài học ──────────────────────────────────────────
def recall(user, query, tools=None, limit=5):
    """Trả về các bài học liên quan nhất (đã đánh dấu đã dùng)."""
    try:
        owner = _owner(user)
        if any(r["n"] for r in _all("SELECT COUNT(*) n FROM lessons WHERE vec IS NULL")):
            backfill_vectors(5)  # bài học tạo lúc GPU bận: bổ sung vector khi rảnh
        rows = _all("SELECT * FROM lessons WHERE active=1 AND owner IN (?, 'global')", (owner,))
        if not rows:
            return []
        tools = set(tools or [])
        q_vec = None
        if query and any(r["vec"] for r in rows):
            raw = _embed_bytes(query)
            if raw:
                import numpy as np

                q_vec = np.frombuffer(raw, dtype="float32")
        q_tok = _tokens(query)
        scored = []
        for r in rows:
            sim = 0.0
            if q_vec is not None and r["vec"]:
                import numpy as np

                v = np.frombuffer(r["vec"], dtype="float32")
                if v.shape == q_vec.shape:
                    sim = float(v @ q_vec)
            else:
                t = _tokens(r["text"] + " " + (r["tool"] or ""))
                sim = len(q_tok & t) / (len(q_tok) ** 0.5 * len(t) ** 0.5 + 1e-9) if q_tok and t else 0.0
            if r["tool"] and r["tool"] in tools:
                sim += 0.35
            sim += 0.03 * max(-3.0, min(5.0, r["score"]))
            scored.append((sim, r))
        threshold = 0.45 if q_vec is not None else 0.12
        picked = [r for s, r in sorted(scored, key=lambda x: -x[0]) if s >= threshold][:limit]
        for r in picked:
            _run("UPDATE lessons SET uses = uses + 1 WHERE id=?", (r["id"],))
        return [{k: r[k] for k in ("id", "tool", "text", "score", "source")} for r in picked]
    except Exception:
        traceback.print_exc()
        return []


def format_for_prompt(user, query, tools=None, limit=5):
    """Khối văn bản chèn vào prompt; kèm danh sách id để ghi nhận bài học nào đã dùng."""
    items = recall(user, query, tools=tools, limit=limit)
    if not items:
        return "", []
    block = "\n\n=== KINH NGHIỆM ĐÃ HỌC (làm theo nếu liên quan) ===\n" + "\n".join(
        f"- {('[' + it['tool'] + '] ') if it['tool'] else ''}{it['text']}" for it in items
    )
    return block, [it["id"] for it in items]


def backfill_vectors(max_items=50):
    """Bổ sung vector cho bài học tạo lúc GPU bận (gọi khi rảnh)."""
    for r in _all("SELECT id, text FROM lessons WHERE vec IS NULL LIMIT ?", (max_items,)):
        raw = _embed_bytes(r["text"])
        if not raw:
            break
        _run("UPDATE lessons SET vec=? WHERE id=?", (raw, r["id"]))


# ── Truy vấn cho giao diện ───────────────────────────────────
def list_lessons(user, include_inactive=True):
    where = "" if include_inactive else " AND active=1"
    if is_admin(user):
        rows = _all(f"SELECT * FROM lessons WHERE 1=1{where} ORDER BY active DESC, score DESC, updated_at DESC")
    else:
        rows = _all(f"SELECT * FROM lessons WHERE owner IN (?, 'global'){where} ORDER BY active DESC, score DESC, updated_at DESC",
                    (_owner(user),))
    for r in rows:
        r["has_vector"] = bool(r.pop("vec", None))
    return rows


def list_experiences(user, limit=100, only_failed=False):
    cond = " AND ok=0" if only_failed else ""
    if is_admin(user):
        return _all(f"SELECT * FROM experiences WHERE 1=1{cond} ORDER BY created_at DESC LIMIT ?", (limit,))
    return _all(f"SELECT * FROM experiences WHERE owner=?{cond} ORDER BY created_at DESC LIMIT ?", (_owner(user), limit))


def stats(user):
    admin = is_admin(user)
    w, p = ("", ()) if admin else (" WHERE owner=?", (_owner(user),))
    e = _all(f"SELECT COUNT(*) n, SUM(ok) ok, SUM(rating>0) up, SUM(rating<0) down FROM experiences{w}", p)[0]
    lw, lp = ("", ()) if admin else (" WHERE owner IN (?, 'global')", (_owner(user),))
    les = _all(f"SELECT COUNT(*) n, SUM(active) active, SUM(uses) uses FROM lessons{lw}", lp)[0]
    tools = _all(
        f"SELECT tool, COUNT(*) n, SUM(ok) ok, AVG(duration_ms) avg_ms FROM experiences{w} GROUP BY tool ORDER BY n DESC LIMIT 30", p
    )
    return {
        "experiences": e["n"] or 0, "success": e["ok"] or 0, "thumbs_up": e["up"] or 0, "thumbs_down": e["down"] or 0,
        "lessons": les["n"] or 0, "lessons_active": les["active"] or 0, "lesson_uses": les["uses"] or 0, "tools": tools,
    }
