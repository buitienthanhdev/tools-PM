"""ZEROXAI Scheduled Agent Automations (per-user recurring agent tasks)."""

from datetime import datetime
import json
import os
import threading
import time
import uuid

_lock = threading.RLock()
_started = False


def _auto_path(user_dir: str) -> str:
    return os.path.join(user_dir, "automations.json")


def list_automations(user_dir: str) -> list:
    if not user_dir:
        return []
    fp = _auto_path(user_dir)
    with _lock:
        try:
            with open(fp, encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except (FileNotFoundError, json.JSONDecodeError):
            return []


def _save_automations(user_dir: str, items: list):
    os.makedirs(user_dir, exist_ok=True)
    fp = _auto_path(user_dir)
    tmp = fp + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(items[:50], f, ensure_ascii=False, indent=1)
    os.replace(tmp, fp)


def create_automation(user_dir: str, *, name: str, prompt: str, schedule_type: str = "daily", time_hhmm: str = "08:00", interval_minutes: int = 60, project_id=None, user_email: str = "") -> dict:
    clean_name = str(name or "").strip()[:100]
    clean_prompt = str(prompt or "").strip()[:1000]
    if not clean_name or not clean_prompt:
        raise ValueError("Tên và nội dung lệnh tự động không được để trống")
    now = int(time.time() * 1000)
    item = {
        "id": uuid.uuid4().hex[:10],
        "name": clean_name,
        "prompt": clean_prompt,
        "schedule_type": "interval" if schedule_type == "interval" else "daily",
        "time_hhmm": str(time_hhmm or "08:00")[:5],
        "interval_minutes": max(5, min(1440, int(interval_minutes or 60))),
        "project_id": project_id or None,
        "user_email": user_email,
        "enabled": True,
        "last_run_at": None,
        "last_status": None,
        "last_summary": "",
        "created_at": now,
    }
    with _lock:
        items = list_automations(user_dir)
        items.insert(0, item)
        _save_automations(user_dir, items)
    return item


def update_automation(user_dir: str, auto_id: str, patch: dict):
    with _lock:
        items = list_automations(user_dir)
        for it in items:
            if it.get("id") == auto_id:
                for k in ("name", "prompt", "schedule_type", "time_hhmm", "interval_minutes", "project_id", "enabled"):
                    if k in patch:
                        it[k] = patch[k]
                _save_automations(user_dir, items)
                return it
    return None


def delete_automation(user_dir: str, auto_id: str) -> bool:
    with _lock:
        items = list_automations(user_dir)
        nxt = [x for x in items if x.get("id") != auto_id]
        if len(nxt) == len(items):
            return False
        _save_automations(user_dir, nxt)
        return True


def _mark_result(user_dir: str, auto_id: str, status: str, summary: str):
    with _lock:
        items = list_automations(user_dir)
        for it in items:
            if it.get("id") == auto_id:
                it["last_run_at"] = int(time.time() * 1000)
                it["last_status"] = status
                it["last_summary"] = str(summary or "")[:300]
                _save_automations(user_dir, items)
                return it
    return None


def run_automation_now(app_obj, user_dir: str, auto_id: str, user: dict = None):
    """Execute a single automation immediately and persist its output into a conversation."""
    from core import agent_orchestrator
    from routes import workspace as ws

    items = list_automations(user_dir)
    target = next((x for x in items if x.get("id") == auto_id), None)
    if not target:
        return None, "Không tìm thấy tác vụ tự động"

    with app_obj.app_context():
        try:
            now = int(time.time() * 1000)
            # Load files & project for that user_dir
            def _r(fname, default):
                try:
                    with open(os.path.join(user_dir, f"{fname}.json"), encoding="utf-8") as f:
                        return json.load(f)
                except Exception:
                    return default

            all_files = _r("files", [])
            projects = _r("projects", [])
            proj = next((p for p in projects if p["id"] == target.get("project_id")), None)
            u = user or {"email": target.get("user_email") or "automation@local", "role": "admin", "status": "active", "modules": []}
            model = ws._pick_model(None)
            reg_art = lambda orig, stored, source="ZEROXAI Auto", extra=None: ws._register_workspace_artifact(
                user_dir, u, orig, stored, project_id=proj["id"] if proj else None, source=source, extra=extra
            )

            res = agent_orchestrator.run_agent(
                prompt=target["prompt"],
                history=[{"role": "user", "content": target["prompt"]}],
                attachments=[],
                project=proj,
                all_files=all_files,
                user=u,
                user_dir=user_dir,
                model=model,
                register_artifact=reg_art,
            )

            # Save result into user's conversations.json
            convs_fp = os.path.join(user_dir, "conversations.json")
            with ws._lock:
                convs = _r("conversations", [])
                conv = {
                    "id": uuid.uuid4().hex[:10],
                    "title": f"[Auto] {target['name']}",
                    "project_id": proj["id"] if proj else None,
                    "pinned": False,
                    "messages": [
                        {"id": uuid.uuid4().hex[:10], "role": "user", "content": target["prompt"], "attachments": [], "created_at": now},
                        {
                            "id": uuid.uuid4().hex[:10],
                            "role": "assistant",
                            "content": res.get("content") or "",
                            "error": res.get("error"),
                            "model": model,
                            "execution_steps": res.get("execution_steps", []),
                            "artifacts": res.get("artifacts", []),
                            "skills_used": res.get("skills_used", []),
                            "suggested_tools": res.get("suggested_tools", []),
                            "created_at": int(time.time() * 1000),
                        },
                    ],
                    "created_at": now,
                    "updated_at": int(time.time() * 1000),
                }
                convs.insert(0, conv)
                tmp = convs_fp + ".tmp"
                with open(tmp, "w", encoding="utf-8") as f:
                    json.dump(convs[:100], f, ensure_ascii=False, indent=1)
                os.replace(tmp, convs_fp)

            summary = (res.get("content") or res.get("error") or "Hoàn tất")[:200]
            updated = _mark_result(user_dir, auto_id, "ok" if not res.get("error") else "error", summary)
            return updated, None
        except Exception as exc:
            updated = _mark_result(user_dir, auto_id, "error", str(exc))
            return updated, str(exc)


def _is_due(it: dict, now_dt: datetime, now_ms: int) -> bool:
    if not it.get("enabled"):
        return False
    last_ms = it.get("last_run_at") or 0
    if it.get("schedule_type") == "interval":
        interval_ms = max(5, int(it.get("interval_minutes") or 60)) * 60 * 1000
        return (now_ms - last_ms) >= interval_ms
    # daily HH:MM
    hhmm = str(it.get("time_hhmm") or "08:00")
    if now_dt.strftime("%H:%M") != hhmm:
        return False
    # Prevent double run within same 90 seconds
    return (now_ms - last_ms) >= 90_000


def start_scheduler(app_obj, base_dir: str):
    """Start the single lightweight daemon loop checking due automations every 30s."""
    global _started
    with _lock:
        if _started:
            return
        _started = True

    def _loop():
        while True:
            time.sleep(30)
            try:
                if not os.path.isdir(base_dir):
                    continue
                now_dt = datetime.now()
                now_ms = int(time.time() * 1000)
                for entry in os.listdir(base_dir):
                    udir = os.path.join(base_dir, entry)
                    if not os.path.isdir(udir):
                        continue
                    for it in list_automations(udir):
                        if _is_due(it, now_dt, now_ms):
                            threading.Thread(
                                target=run_automation_now,
                                args=(app_obj, udir, it["id"]),
                                daemon=True,
                            ).start()
            except Exception:
                pass

    threading.Thread(target=_loop, name="zeroxai-automations", daemon=True).start()
