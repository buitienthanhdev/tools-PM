"""ZEROXAI Scheduled Agent Automations (per-user recurring agent tasks)."""

from datetime import datetime
import json
import os
import re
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


_PART_OF_DAY = {"sáng": "08:00", "trưa": "12:00", "chiều": "17:00", "tối": "20:00", "đêm": "22:00"}


def parse_schedule(text: str) -> dict:
    """Hiểu lịch viết bằng tiếng Việt: 'mỗi sáng 8h', 'hằng ngày lúc 20:30', '7 giờ tối mỗi ngày', 'mỗi 30 phút', 'mỗi 2 tiếng'.
    Trả {schedule_type, time_hhmm, interval_minutes, task} hoặc {error}. Lịch tuần/tháng chưa hỗ trợ."""
    t = " ".join(str(text or "").split())
    low = t.lower()
    if re.search(r"(mỗi|hằng|hàng)\s+(tuần|tháng|năm)|thứ\s+(hai|ba|tư|năm|sáu|bảy)|chủ nhật", low):
        return {"error": "Hiện chỉ hẹn được lịch hằng ngày (giờ cố định) hoặc lặp mỗi N phút/giờ, chưa hỗ trợ theo tuần/tháng."}
    spans = []
    out = None
    m = re.search(r"(?:mỗi|cứ)\s+(\d{1,4})\s*(phút|giờ|tiếng|h)\b", low)
    if m:
        n = int(m.group(1)) * (1 if m.group(2) == "phút" else 60)
        out = {"schedule_type": "interval", "time_hhmm": "08:00", "interval_minutes": max(15, min(1440, n))}
        spans.append(m.span())
    elif re.search(r"(mỗi|hằng|hàng)\s+(giờ|tiếng)", low):
        m = re.search(r"(mỗi|hằng|hàng)\s+(giờ|tiếng)", low)
        out = {"schedule_type": "interval", "time_hhmm": "08:00", "interval_minutes": 60}
        spans.append(m.span())
    else:
        daily = re.search(r"(mỗi|hằng|hàng)\s+(ngày|sáng|trưa|chiều|tối|đêm)|định kỳ|mỗi khi sáng", low)
        tm = re.search(r"(?:lúc|vào)?\s*(\d{1,2})\s*(?:h|giờ|:)\s*(\d{2})?(?:\s*phút)?\s*(sáng|trưa|chiều|tối|đêm)?", low)
        if not daily and not tm:
            return {"error": "Chưa rõ lịch chạy. Ví dụ: 'mỗi sáng 8h …', 'hằng ngày lúc 20:30 …', 'mỗi 30 phút …'."}
        hhmm = None
        if tm and 0 <= int(tm.group(1)) <= 23:
            h, mi = int(tm.group(1)), int(tm.group(2) or 0)
            pod = tm.group(3) or (daily.group(2) if daily and daily.lastindex and daily.lastindex >= 2 else "")
            if pod in ("chiều", "tối", "đêm") and h < 12:
                h += 12
            if mi <= 59 and h <= 23:
                hhmm = f"{h:02d}:{mi:02d}"
                spans.append(tm.span())
        if not hhmm:
            pod = daily.group(2) if daily and daily.lastindex and daily.lastindex >= 2 else ""
            hhmm = _PART_OF_DAY.get(pod, "08:00")
        if daily:
            spans.append(daily.span())
        out = {"schedule_type": "daily", "time_hhmm": hhmm, "interval_minutes": 60}
    task = t
    for a, b in sorted(spans, reverse=True):
        task = task[:a] + " " + task[b:]
    task = re.sub(r"^\s*(?:hãy|vui lòng|làm ơn|giúp (?:tôi|mình)|nhờ (?:bạn)?|bạn)?\s*"
                  r"(?:đặt lịch|lên lịch|hẹn giờ|hẹn lịch|tạo lịch|nhắc (?:tôi|mình)|tự động)?\s*(?:để|cho|là|thì|,|:)?\s*",
                  "", task, flags=re.I)
    task = re.sub(r"\s+", " ", task).strip(" ,.:-")
    if len(task) < 4:
        return {"error": "Chưa rõ cần làm gì theo lịch. Ví dụ: 'mỗi sáng 8h tóm tắt tin tức giá vàng'."}
    out["task"] = task[:1000]
    return out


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
            from core import auth

            # Trước đây mặc định role=admin: lịch của khách/bot sẽ chạy được cả công cụ chỉ dành cho admin.
            u = user or auth.identity_for(target.get("user_email"))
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
                remember=False,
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
