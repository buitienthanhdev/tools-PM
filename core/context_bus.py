"""ZEROXAI Neural Cross-Tool Context Bus.

Connects all tools and modules (Chat, Agent OS, Whisper, Image AI, Legal RAG,
Accounting, Reviewing CV, GenReport, Trading, Python Sandbox, MCP, /api/ai/*)
through a shared per-workspace context timeline (`context_bus.json`).

Enables:
- Automatic cross-turn and cross-module handoff (`$last_artifact`, `$last_output`,
  `$last_image`, `$last_audio`, `$last_document`, `$last_table`).
- Grounded awareness of recent tool outputs when synthesizing or planning follow-up steps.
"""

import hashlib
import json
import os
import re
import threading
import time
import uuid

_lock = threading.RLock()
MAX_ENTRIES = 60


def user_dir_for_email(owner_email: str | None = None) -> str:
    """Resolve the workspace tenant directory for `owner_email` safely (works inside or outside Flask requests)."""
    from core import auth
    from routes import workspace as ws

    email = (owner_email or "").strip()
    if not email:
        try:
            u = auth.current_user()
            email = (u or {}).get("email") or auth.OPEN_USER_EMAIL
        except Exception:
            email = auth.OPEN_USER_EMAIL
    slug = hashlib.sha256(email.encode("utf-8")).hexdigest()[:16]
    udir = os.path.join(ws.WORKSPACE_DIR, slug)
    os.makedirs(udir, exist_ok=True)
    return udir


def publish_standalone(
    *,
    tool: str,
    module: str,
    summary: str,
    output_text: str = "",
    owner_email: str | None = None,
    stored_filename: str | None = None,
    orig_filename: str | None = None,
    source_label: str = "PM Tools Hub",
):
    """Bridge standalone module workers (Whisper, VoxCPM, Image, GenReport, Legal, CV, Trading)
    into the shared Workspace Files + Context Bus so AI Assistant & MCP Bots immediately see their output.
    """
    try:
        from core import auth
        from routes import workspace as ws

        email = (owner_email or "").strip() or auth.OPEN_USER_EMAIL
        udir = user_dir_for_email(email)
        arts = []
        if stored_filename:
            try:
                art = ws._register_workspace_artifact(
                    udir,
                    {"email": email, "name": email.split("@")[0]},
                    orig_filename or stored_filename,
                    stored_filename,
                    source=source_label,
                )
                arts.append(art)
            except Exception:
                pass
        return record_execution(
            udir,
            tool=tool,
            module=module,
            summary=summary,
            output_text=output_text,
            artifacts=arts,
        )
    except Exception:
        return None


def _bus_path(user_dir: str) -> str:
    return os.path.join(user_dir, "context_bus.json")


def list_entries(user_dir: str, limit: int = 30) -> list[dict]:
    if not user_dir:
        return []
    fp = _bus_path(user_dir)
    with _lock:
        try:
            with open(fp, encoding="utf-8") as f:
                data = json.load(f)
                items = data if isinstance(data, list) else []
                return items[: max(1, limit)]
        except (FileNotFoundError, json.JSONDecodeError):
            return []


def record_execution(
    user_dir: str,
    *,
    tool: str,
    module: str = "",
    summary: str = "",
    output_text: str = "",
    artifacts: list | None = None,
    meta: dict | None = None,
) -> dict | None:
    """Publish a completed tool execution onto the workspace Context Bus."""
    if not user_dir:
        return None
    os.makedirs(user_dir, exist_ok=True)
    entry = {
        "id": uuid.uuid4().hex[:10],
        "ts": int(time.time() * 1000),
        "tool": tool,
        "module": module or tool.split(".", 1)[0],
        "summary": str(summary or "")[:300],
        "output_snippet": str(output_text or "")[:4000],
        "artifacts": [
            {
                "id": a.get("id"),
                "name": a.get("name"),
                "stored_name": a.get("stored_name"),
                "url": a.get("url"),
                "kind": a.get("kind"),
            }
            for a in (artifacts or [])
            if isinstance(a, dict)
        ],
        "meta": meta or {},
    }
    fp = _bus_path(user_dir)
    with _lock:
        items = list_entries(user_dir, limit=MAX_ENTRIES)
        items.insert(0, entry)
        tmp = fp + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(items[:MAX_ENTRIES], f, ensure_ascii=False, indent=1)
        os.replace(tmp, fp)
    return entry


def latest_output_text(user_dir: str, module: str | None = None) -> str:
    for item in list_entries(user_dir, limit=20):
        if module and item.get("module") != module and item.get("tool") != module:
            continue
        if item.get("output_snippet"):
            return item["output_snippet"]
    return ""


def latest_artifact(user_dir: str, kind: str | None = None) -> dict | None:
    for item in list_entries(user_dir, limit=25):
        for art in item.get("artifacts") or []:
            if not kind or art.get("kind") == kind or (kind == "audio" and art.get("kind") == "video"):
                return art
    return None


def _tokenize(text: str) -> set[str]:
    return {w for w in re.findall(r"[0-9a-zA-ZÀ-ỹ_]{2,}", (text or "").lower()) if len(w) >= 2}


def relevant_entries(user_dir: str, query: str = "", limit: int = 5) -> list[dict]:
    items = list_entries(user_dir, limit=25)
    if not items:
        return []
    q_tokens = _tokenize(query)
    if not q_tokens:
        return items[:limit]

    now_ms = int(time.time() * 1000)
    scored = []
    for idx, it in enumerate(items):
        hay = _tokenize(f"{it.get('tool', '')} {it.get('summary', '')} {it.get('output_snippet', '')[:800]}")
        overlap = len(q_tokens & hay)
        age_min = max(0.0, (now_ms - int(it.get("ts") or now_ms)) / 60000.0)
        recency_bonus = 2.0 if idx == 0 else (1.2 if age_min < 15 else 0.3)
        score = overlap * 1.5 + recency_bonus
        if overlap > 0 or idx < 2:
            scored.append((score, idx, it))
    scored.sort(key=lambda x: (-x[0], x[1]))
    return [it for _, _, it in scored[:limit]]


def format_for_prompt(user_dir: str, query: str = "", limit: int = 4) -> str:
    entries = relevant_entries(user_dir, query=query, limit=limit)
    if not entries:
        return ""
    lines = ["\n\n=== NGỮ CẢNH LIÊN KẾT GIỮA CÁC CÔNG CỤ GẦN ĐÂY (CONTEXT BUS) ==="]
    for e in entries:
        arts = ", ".join(f"{a.get('name')} (id={a.get('id')})" for a in (e.get("artifacts") or []) if a.get("name"))
        art_note = f" | Tệp tạo ra: {arts}" if arts else ""
        snippet = (e.get("output_snippet") or "").strip()[:700]
        lines.append(f"- [{e.get('tool')}] {e.get('summary')}{art_note}")
        if snippet:
            lines.append(f"  Trích kết quả: {snippet}")
    return "\n".join(lines)
