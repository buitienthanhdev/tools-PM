"""ZEROXAI Pluggable Skill Pack Loader & Skill Studio Storage.

Auto-discovers skills/*/SKILL.md (YAML frontmatter + markdown instructions).
Adding or editing a skill immediately teaches ZEROXAI new workflows without editing core code.
"""

import json
import re
import shutil
from pathlib import Path

from core import config

SKILLS_DIR = Path(config.BASE_DIR) / "skills"
STATE_FILE = SKILLS_DIR / ".state.json"


def _read_state() -> dict:
    try:
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _write_state(st: dict):
    SKILLS_DIR.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(st, ensure_ascii=False, indent=1), encoding="utf-8")


def _slugify(name: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9_-]+", "-", (name or "").strip().lower()).strip("-")
    return (s or "custom-skill")[:48]


def _parse_frontmatter(raw: str):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", raw, flags=re.S)
    if not m:
        return {}, raw.strip()
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = v.strip().strip('"').strip("'")
    return meta, m.group(2).strip()


def list_skills(include_disabled: bool = True) -> list:
    """Discover all valid SKILL.md packs under skills/."""
    if not SKILLS_DIR.is_dir():
        return []
    st = _read_state()
    disabled = set(st.get("disabled") or [])
    out = []
    for entry in sorted(SKILLS_DIR.iterdir()):
        if not entry.is_dir() or entry.name.startswith("."):
            continue
        md = entry / "SKILL.md"
        if not md.is_file():
            continue
        enabled = entry.name not in disabled
        if not include_disabled and not enabled:
            continue
        try:
            raw = md.read_text(encoding="utf-8")
            meta, body = _parse_frontmatter(raw)
            triggers = [t.strip().lower() for t in meta.get("triggers", "").split(",") if t.strip()]
            out.append(
                {
                    "id": entry.name,
                    "name": meta.get("name") or entry.name,
                    "description": meta.get("description") or "",
                    "triggers": triggers,
                    "tools": [t.strip() for t in meta.get("tools", "").split(",") if t.strip()],
                    "instructions": body,
                    "enabled": enabled,
                }
            )
        except OSError:
            continue
    return out


def save_skill(*, name: str, description: str = "", triggers=None, tools=None, instructions: str = "", skill_id: str = None) -> dict:
    clean_name = str(name or "").strip()[:80]
    clean_body = str(instructions or "").strip()
    if not clean_name or not clean_body:
        raise ValueError("Tên kỹ năng và nội dung hướng dẫn không được để trống")
    slug = _slugify(skill_id or clean_name)
    trig_str = ", ".join(triggers) if isinstance(triggers, list) else str(triggers or "")
    tool_str = ", ".join(tools) if isinstance(tools, list) else str(tools or "")

    target_dir = SKILLS_DIR / slug
    target_dir.mkdir(parents=True, exist_ok=True)
    md_content = (
        "---\n"
        f"name: {clean_name}\n"
        f"description: {str(description or '').strip()}\n"
        f"triggers: {trig_str}\n"
        f"tools: {tool_str}\n"
        "---\n\n"
        f"{clean_body}\n"
    )
    (target_dir / "SKILL.md").write_text(md_content, encoding="utf-8")
    return next((s for s in list_skills(True) if s["id"] == slug), {"id": slug, "name": clean_name})


def toggle_skill(skill_id: str, enabled: bool) -> bool:
    slug = _slugify(skill_id)
    if not (SKILLS_DIR / slug / "SKILL.md").is_file():
        return False
    st = _read_state()
    dis = set(st.get("disabled") or [])
    if enabled:
        dis.discard(slug)
    else:
        dis.add(slug)
    st["disabled"] = sorted(dis)
    _write_state(st)
    return True


def delete_skill(skill_id: str) -> bool:
    slug = _slugify(skill_id)
    target_dir = SKILLS_DIR / slug
    if not target_dir.is_dir() or target_dir.parent.resolve() != SKILLS_DIR.resolve():
        return False
    shutil.rmtree(target_dir, ignore_errors=True)
    return True


def match_skills(prompt: str, max_skills: int = 2) -> list:
    """Match the most relevant enabled skills for a user prompt."""
    p = (prompt or "").lower()
    if not p:
        return []
    scored = []
    for sk in list_skills(include_disabled=False):
        score = 0
        for trig in sk["triggers"]:
            if trig and trig in p:
                score += 2
        if sk["name"].lower() in p:
            score += 3
        if score > 0:
            scored.append((score, sk))
    scored.sort(key=lambda x: -x[0])
    return [sk for _, sk in scored[:max_skills]]
