"""ZEROXAI Long-Term Memory Store (per-user persistent facts & preferences)."""

import json
import os
import re
import threading
import time
import uuid

_lock = threading.RLock()
MAX_ITEMS = 300


def _mem_path(user_dir: str) -> str:
    return os.path.join(user_dir, "memory.json")


def list_memories(user_dir: str) -> list:
    if not user_dir:
        return []
    fp = _mem_path(user_dir)
    with _lock:
        try:
            with open(fp, encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except (FileNotFoundError, json.JSONDecodeError):
            return []


def _save_memories(user_dir: str, items: list):
    os.makedirs(user_dir, exist_ok=True)
    fp = _mem_path(user_dir)
    tmp = fp + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(items[:MAX_ITEMS], f, ensure_ascii=False, indent=1)
    os.replace(tmp, fp)


def add_memory(user_dir: str, text: str, category: str = "preference", source: str = "manual") -> dict:
    clean = str(text or "").strip()[:400]
    if not clean:
        raise ValueError("Nội dung ghi nhớ trống")
    now = int(time.time() * 1000)
    with _lock:
        items = list_memories(user_dir)
        # Avoid exact duplicates
        for it in items:
            if it.get("text", "").strip().lower() == clean.lower():
                it["updated_at"] = now
                _save_memories(user_dir, items)
                return it
        item = {
            "id": uuid.uuid4().hex[:10],
            "text": clean,
            "category": str(category or "preference")[:32],
            "source": source,
            "created_at": now,
            "updated_at": now,
        }
        items.insert(0, item)
        _save_memories(user_dir, items)
        return item


def delete_memory(user_dir: str, mem_id: str) -> bool:
    with _lock:
        items = list_memories(user_dir)
        nxt = [m for m in items if m.get("id") != mem_id]
        if len(nxt) == len(items):
            return False
        _save_memories(user_dir, nxt)
        return True


def maybe_auto_remember(user_dir: str, prompt: str):
    """Detect explicit Vietnamese/English remember directives & persistent user facts and store them automatically."""
    if not user_dir or not prompt:
        return None
    patterns = (
        (r"(?:hãy\s+nhớ|ghi\s+nhớ(?:\s+giúp)?|nhớ\s+giúp(?:\s+tôi)?|nhớ\s+rằng|lưu\s+ý\s+luôn\s+rằng|remember\s+that)\s*[:,-]?\s*(.+)", "explicit"),
        (r"(?:tôi\s+tên\s+là|mình\s+tên\s+là|công\s+ty\s+(?:của\s+)?tôi\s+là|mã\s+số\s+thuế\s+(?:của\s+)?(?:công\s+ty\s+)?là)\s+([^.!?\n]{4,180})", "profile"),
    )
    text = prompt.strip()
    for pat, cat in patterns:
        m = re.search(pat, text, flags=re.I)
        if m:
            fact = m.group(0).strip().rstrip(".") if cat == "profile" else m.group(1).strip().rstrip(".")
            if 5 <= len(fact) <= 360:
                return add_memory(user_dir, fact, category=cat, source="chat")
    return None


def _tokens(text: str) -> set[str]:
    return {w for w in re.findall(r"[0-9a-zA-ZÀ-ỹ]{2,}", (text or "").lower())}


def search_memories(user_dir: str, query: str = "", limit: int = 12) -> list:
    """Xếp hạng ký ức: trùng từ khoá + gần nghĩa (vector qwen3-embedding, nếu có) + ưu tiên hồ sơ + độ mới."""
    items = list_memories(user_dir)
    if not items:
        return []
    q = _tokens(query)
    if not q:
        return items[:limit]
    sims = _semantic_scores(user_dir, items, query)
    scored = []
    for idx, it in enumerate(items):
        overlap = len(q & _tokens(it.get("text", "")))
        recency = max(0.0, 1.0 - idx * 0.03)
        priority = 0.5 if it.get("category") in ("explicit", "profile") else 0.0
        sem = max(0.0, sims.get(it.get("id"), 0.0)) * 4.0 if sims else 0.0
        scored.append((overlap * 2.0 + sem + priority + recency, idx, it))
    scored.sort(key=lambda x: (-x[0], x[1]))
    return [it for _, _, it in scored[:limit]]


def format_for_prompt(user_dir: str, limit: int = 12, query: str = "") -> str:
    items = search_memories(user_dir, query=query, limit=limit)
    if not items:
        return ""
    lines = ["\n\n=== BỘ NHỚ DÀI HẠN CỦA NGƯỜI DÙNG (ZEROXAI MEMORY) ==="]
    for it in items:
        lines.append(f"- {it['text']}")
    return "\n".join(lines)


# ── Giai đoạn 2: tìm theo nghĩa, tự rút trích ký ức, nhớ lại hội thoại cũ ──────────

def is_personal(user) -> bool:
    """Không gian riêng (đã đăng nhập hoặc bot có X-Agent-Id). Danh tính khách mở dùng chung cho mọi người lạ,
    nên không tự ghi nhớ, không lục lại hội thoại và không hẹn lịch cho nó (tránh lộ thông tin giữa người lạ)."""
    from core import auth

    email = str((user or {}).get("email") or "")
    return bool(email) and email != auth.OPEN_USER_EMAIL


def _embed_model():
    from core import config

    return config.get().get("models", {}).get("embed", "qwen3-embedding:0.6b")


def _semantic_scores(user_dir: str, items: list, query: str) -> dict:
    """{id: cosine}; rỗng khi tắt (PM_MEMORY_SEMANTIC=0) hoặc Ollama embed không sẵn sàng."""
    if os.environ.get("PM_MEMORY_SEMANTIC", "1") == "0" or not user_dir or not query.strip():
        return {}
    from core import llm

    try:
        model = _embed_model()
        if not llm.status(model).get("ok"):
            return {}
        fp = os.path.join(user_dir, "memory_vecs.json")
        with _lock:
            try:
                with open(fp, encoding="utf-8") as f:
                    cache = json.load(f)
            except (FileNotFoundError, json.JSONDecodeError):
                cache = {}
        live = {it["id"]: it["text"] for it in items if it.get("id")}
        # khoá theo cả nội dung: ký ức bị sửa thì vector cũ tự mất hiệu lực
        missing = [i for i, t in live.items() if (cache.get(i) or {}).get("t") != t]
        if missing:
            vecs = llm.embed(model, [live[i] for i in missing], name="memory-embed", timeout=30)
            for i, v in zip(missing, vecs):
                cache[i] = {"t": live[i], "v": [round(float(x), 5) for x in v]}
            cache = {i: cache[i] for i in live if i in cache}
            with _lock:
                tmp = fp + ".tmp"
                with open(tmp, "w", encoding="utf-8") as f:
                    json.dump(cache, f)
                os.replace(tmp, fp)
        qv = llm.embed(model, [query], name="memory-query", timeout=15)[0]
        out = {}
        for i in live:
            v = (cache.get(i) or {}).get("v")
            if v and len(v) == len(qv):
                out[i] = float(sum(a * b for a, b in zip(v, qv)))
        return out
    except Exception:
        return {}


def update_memory(user_dir: str, mem_id: str, text: str, category: str = None, source: str = None):
    clean = str(text or "").strip()[:400]
    if not clean:
        return None
    with _lock:
        items = list_memories(user_dir)
        for it in items:
            if it.get("id") == mem_id:
                it["text"] = clean
                if category:
                    it["category"] = str(category)[:32]
                if source:
                    it["source"] = source
                it["updated_at"] = int(time.time() * 1000)
                items.remove(it)
                items.insert(0, it)  # vừa cập nhật = mới nhất
                _save_memories(user_dir, items)
                return it
    return None


_FIRST_PERSON = re.compile(
    r"(?<![0-9a-zA-ZÀ-ỹ])(tôi|mình|tớ|tui|em|công ty|bên mình|nhà mình|của tôi|i|i'm|my|we|our)(?![0-9a-zA-ZÀ-ỹ])", re.I)
_QUESTION_ONLY = re.compile(r"^(là gì|tại sao|vì sao|làm sao|như thế nào|có phải)", re.I)
_SECRET = re.compile(r"mật khẩu|password|passcode|\botp\b|mã pin|\bpin\b|cvv|số thẻ|thẻ tín dụng|api[_ -]?key|token|"
                     r"\b\d{12,19}\b|seed phrase|private key", re.I)
_EXTRACT_CATS = ("profile", "preference", "project", "goal", "other")


def _extract_model():
    from core import config, llm

    # dùng model chat chính (đã nạp sẵn trên GPU): model 4B thử nghiệm hay ghi nhầm yêu cầu nhất thời thành "sở thích"
    want = config.get().get("models", {}).get("memory") or "qwen4:35b-a3b"
    return llm.resolve_model(want)


def extract_facts(user_dir: str, prompt: str, user=None) -> list:
    """Model đọc tin nhắn người dùng, rút ra tối đa 3 thông tin BỀN VỮNG về họ (hồ sơ, sở thích, dự án, mục tiêu);
    thông tin mới mâu thuẫn ký ức cũ thì sửa đè ký ức cũ. Bỏ qua câu hỏi thuần tuý và mọi bí mật."""
    text = str(prompt or "").strip()
    if not user_dir or not is_personal(user) or not (12 <= len(text) <= 4000):
        return []
    if not _FIRST_PERSON.search(text) or _QUESTION_ONLY.search(text):
        return []
    from core import llm

    related = search_memories(user_dir, query=text, limit=8)
    known = "\n".join(f"- id={m['id']}: {m['text']}" for m in related) or "(chưa có)"
    sys_prompt = (
        "Bạn là bộ ghi nhớ dài hạn. Từ TIN NHẮN NGƯỜI DÙNG, rút ra tối đa 3 thông tin BỀN VỮNG về chính người dùng "
        "mà nên nhớ cho các cuộc trò chuyện sau: tên, nghề, công ty, vai trò, nơi sống, sở thích/cách trả lời mong muốn, "
        "dự án đang làm, mục tiêu, thói quen làm việc.\n"
        "KHÔNG ghi: câu hỏi hay yêu cầu nhất thời, kiến thức chung, nội dung tài liệu, thông tin về người khác, "
        "mật khẩu/mã OTP/số thẻ/khoá API/số giấy tờ hay bất cứ bí mật nào.\n"
        "Mỗi thông tin là MỘT ý riêng, 1 câu ngắn ở ngôi thứ ba bằng tiếng Việt: tên, nghề/chức vụ, công ty, nơi ở tách thành các mục riêng "
        "(vd: 'Người dùng tên là An', 'Người dùng làm kế toán tại công ty X', 'Người dùng sống ở Đà Nẵng').\n"
        "Nếu thông tin mới thay thế/mâu thuẫn một ký ức cũ dưới đây, đặt `replaces` = id của ký ức đó và giữ lại các chi tiết cũ vẫn còn đúng. "
        "Tuyệt đối KHÔNG lặp lại ký ức đã có mà tin nhắn không nói tới.\n"
        f"KÝ ỨC ĐÃ CÓ:\n{known}\n"
        'Chỉ trả về JSON: {"facts": [{"text": "...", "category": "profile|preference|project|goal|other", "replaces": ""}]}. '
        'Không có gì đáng nhớ thì trả {"facts": []}.'
    )
    try:
        out = llm.chat_json(_extract_model(), [{"role": "system", "content": sys_prompt}, {"role": "user", "content": text[:2000]}],
                            temperature=0.0, num_predict=400, timeout=60, name="memory-extract", retries=1)
    except Exception:
        return []
    facts = out.get("facts") if isinstance(out, dict) else None
    existing = list_memories(user_dir)
    known_ids = {m["id"] for m in existing}

    def _near_dup(fact):  # model đôi khi chép lại ký ức đã có dù tin nhắn không nhắc tới
        ft = _tokens(fact)
        return any(len(ft & _tokens(m["text"])) / max(1, len(ft | _tokens(m["text"]))) >= 0.8 for m in existing)

    saved = []
    for f in (facts or [])[:3]:
        if not isinstance(f, dict):
            continue
        fact = str(f.get("text") or "").strip().rstrip(".")
        if not (6 <= len(fact) <= 300) or _SECRET.search(fact):
            continue
        cat = f.get("category") if f.get("category") in _EXTRACT_CATS else "other"
        rid = str(f.get("replaces") or "").strip()
        if rid not in known_ids and _near_dup(fact):
            continue
        item = update_memory(user_dir, rid, fact, category=cat, source="auto") if rid in known_ids else None
        if item is None:
            item = add_memory(user_dir, fact, category=cat, source="auto")
        saved.append(item)
    return saved


def extract_async(user_dir: str, prompt: str, user=None):
    """Chạy nền sau khi đã trả lời xong: không làm chậm câu trả lời."""
    if not user_dir or not is_personal(user) or os.environ.get("PM_MEMORY_EXTRACT", "1") == "0":
        return None
    t = threading.Thread(target=extract_facts, args=(user_dir, prompt, user), name="memory-extract", daemon=True)
    t.start()
    return t


_RECALL_DROP = re.compile(
    r"lần trước|hôm trước|hôm qua|tuần trước|tháng trước|trước đây|lúc nãy|hồi nãy|cuộc trò chuyện (?:trước|cũ)|"
    r"nhắc lại|nhớ lại|còn nhớ|nhớ không|nhớ ko|đã (?:nói|hỏi|bàn|trao đổi|nhắc)|mình|tôi|bạn|chúng ta|về|gì|không|nhỉ|nhé|ấy|đó",
    re.I)


def search_conversations(user_dir: str, query: str, limit: int = 4, skip_texts=()) -> list:
    """Lục lại các lượt hỏi–đáp cũ trong conversations.json theo từ khoá (có trọng số độ hiếm của từ)."""
    import math

    if not user_dir:
        return []
    try:
        with open(os.path.join(user_dir, "conversations.json"), encoding="utf-8") as f:
            convs = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []
    q = _tokens(_RECALL_DROP.sub(" ", query or "")) or _tokens(query)
    if not q:
        return []
    skip = {str(t or "").strip() for t in skip_texts}
    turns = []
    for c in convs if isinstance(convs, list) else []:
        msgs = c.get("messages") or []
        for i, m in enumerate(msgs):
            if m.get("role") != "user" or str(m.get("content") or "").strip() in skip:
                continue
            ans = next((x for x in msgs[i + 1:i + 2] if x.get("role") == "assistant"), None)
            body = f"{m.get('content') or ''}\n{(ans or {}).get('content') or ''}"
            turns.append((c, m, ans, _tokens(body)))
    if not turns:
        return []
    n = len(turns)
    df = {}
    for *_, toks in turns:
        for t in toks & q:
            df[t] = df.get(t, 0) + 1
    scored = []
    for c, m, ans, toks in turns:
        hit = toks & q
        if not hit:
            continue
        score = sum(math.log(1 + n / df[t]) for t in hit)
        scored.append((score, m.get("created_at") or 0, c, m, ans))
    scored.sort(key=lambda x: (-x[0], -x[1]))
    out = []
    for score, ts, c, m, ans in scored[:limit]:
        out.append({
            "conversation_id": c.get("id"),
            "title": c.get("title") or "",
            "created_at": ts,
            "question": str(m.get("content") or "")[:400],
            "answer": str((ans or {}).get("content") or "")[:900],
            "score": round(score, 2),
        })
    return out
