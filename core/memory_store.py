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
    """Detect explicit Vietnamese/English remember directives and store them automatically."""
    if not user_dir or not prompt:
        return None
    m = re.search(
        r"(?:hãy\s+nhớ|ghi\s+nhớ\s+giúp|nhớ\s+giúp\s+tôi|nhớ\s+rằng|remember\s+that)\s*[:,-]?\s*(.+)",
        prompt.strip(),
        flags=re.I,
    )
    if not m:
        return None
    fact = m.group(1).strip().rstrip(".")
    if len(fact) < 6 or len(fact) > 360:
        return None
    return add_memory(user_dir, fact, category="auto", source="chat")


def format_for_prompt(user_dir: str, limit: int = 12) -> str:
    items = list_memories(user_dir)[:limit]
    if not items:
        return ""
    lines = ["\n\n=== BỘ NHỚ DÀI HẠN CỦA NGƯỜI DÙNG (ZEROXAI MEMORY) ==="]
    for it in items:
        lines.append(f"- {it['text']}")
    return "\n".join(lines)
