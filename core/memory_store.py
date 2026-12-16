"""ZEROXAI Long-Term Memory Store (per-user persistent facts & preferences)."""

import json
import os
import re
import threading
import time
import uuid

_lock = threading.RLock()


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
        json.dump(items[:100], f, ensure_ascii=False, indent=1)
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
    items = list_memories(user_dir)
    if not items:
        return []
    q = _tokens(query)
    if not q:
        return items[:limit]
    scored = []
    for idx, it in enumerate(items):
        overlap = len(q & _tokens(it.get("text", "")))
        recency = max(0.0, 1.0 - idx * 0.03)
        priority = 0.5 if it.get("category") in ("explicit", "profile") else 0.0
        scored.append((overlap * 2.0 + priority + recency, idx, it))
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
