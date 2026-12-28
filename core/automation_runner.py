"""ZEROXAI Scheduled Agent Automations (per-user recurring agent tasks)."""

import calendar
import json
import os
import re
import threading
import time
import uuid
from datetime import datetime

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


def _clean_weekdays(v):
    days = sorted({int(d) for d in (v or []) if str(d).lstrip("-").isdigit() and 0 <= int(d) <= 6})
    return days or [0]


def create_automation(user_dir: str, *, name: str, prompt: str, schedule_type: str = "daily", time_hhmm: str = "08:00", interval_minutes: int = 60, project_id=None, user_email: str = "", weekdays=None, day_of_month=None) -> dict:
    clean_name = str(name or "").strip()[:100]
    clean_prompt = str(prompt or "").strip()[:1000]
    if not clean_name or not clean_prompt:
        raise ValueError("Tên và nội dung lệnh tự động không được để trống")
    now = int(time.time() * 1000)
    item = {
        "id": uuid.uuid4().hex[:10],
        "name": clean_name,
        "prompt": clean_prompt,
        "schedule_type": schedule_type if schedule_type in ("interval", "weekly", "monthly") else "daily",
        "time_hhmm": str(time_hhmm or "08:00")[:5],
        "interval_minutes": max(5, min(1440, int(interval_minutes or 60))),
        "weekdays": _clean_weekdays(weekdays),  # 0 = Thứ 2 … 6 = Chủ nhật (lịch hằng tuần)
        "day_of_month": max(1, min(31, int(day_of_month or 1))),  # 31 = ngày cuối tháng (lịch hằng tháng)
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
_WEEKDAY_PATTERNS = [(r"thứ\s*(?:hai|2)", 0), (r"thứ\s*(?:ba|3)", 1), (r"thứ\s*(?:tư|4)", 2), (r"thứ\s*(?:năm|5)", 3),
                     (r"thứ\s*(?:sáu|6)", 4), (r"thứ\s*(?:bảy|7)", 5), (r"chủ\s*nhật", 6)]
WEEKDAY_NAMES = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"]
_EVERY = r"(?:mỗi|hằng|hàng)"
_H = r"(?:h(?![a-zà-ỹ])|giờ|:)"  # '8h', '8 giờ', '8:30' — nhưng không ăn chữ 'h' của 'hàng'


def _parse_time(low: str, pod_hint: str = ""):
    """(HH:MM, span) từ '8h', '8h30', '20:30', '7 giờ tối'; không có giờ thì theo buổi (sáng 8h, tối 20h…)."""
    tm = re.search(r"(?:lúc|vào)?\s*(\d{1,2})\s*" + _H + r"\s*(\d{2})?(?:\s*phút)?\s*(sáng|trưa|chiều|tối|đêm)?", low)
    if tm and int(tm.group(1)) <= 23 and int(tm.group(2) or 0) <= 59:
        h, mi = int(tm.group(1)), int(tm.group(2) or 0)
        if (tm.group(3) or pod_hint) in ("chiều", "tối", "đêm") and h < 12:
            h += 12
        if h <= 23:
            return f"{h:02d}:{mi:02d}", tm.span()
    return _PART_OF_DAY.get(pod_hint, "08:00"), None


def schedule_label(it: dict) -> str:
    t = it.get("schedule_type")
    if t == "interval":
        return f"mỗi {it.get('interval_minutes')} phút"
    if t == "weekly":
        days = ", ".join(WEEKDAY_NAMES[d] for d in sorted(it.get("weekdays") or [0]))
        return f"{days} hằng tuần lúc {it.get('time_hhmm')}"
    if t == "monthly":
        dom = int(it.get("day_of_month") or 1)
        return f"{'ngày cuối' if dom >= 31 else f'ngày {dom}'} hằng tháng lúc {it.get('time_hhmm')}"
    return f"hằng ngày lúc {it.get('time_hhmm')}"


def parse_schedule(text: str) -> dict:
    """Hiểu lịch viết bằng tiếng Việt và tách phần việc cần làm:
    hằng ngày ('mỗi sáng 8h', '7 giờ tối mỗi ngày'), lặp ('mỗi 30 phút', 'mỗi 2 tiếng'),
    hằng tuần ('thứ 2 và thứ 6 hằng tuần lúc 9h', 'cuối tuần', 'ngày thường') và hằng tháng ('ngày 15 hàng tháng', 'cuối tháng').
    Trả {schedule_type, time_hhmm, interval_minutes, weekdays, day_of_month, task} hoặc {error}."""
    t = " ".join(str(text or "").split())
    low = t.lower()
    if re.search(_EVERY + r"\s+năm", low):
        return {"error": "Chưa hỗ trợ lịch theo năm; hãy dùng lịch hằng ngày, hằng tuần, hằng tháng hoặc mỗi N phút/giờ."}
    spans, out = [], None
    pod_m = re.search(r"(?:" + _EVERY + r"\s+)?(sáng|trưa|chiều|tối|đêm)\b", low)
    pod = pod_m.group(1) if pod_m else ""

    m = re.search(r"(?:mỗi|cứ)\s+(\d{1,4})\s*(phút|giờ|tiếng|h(?![a-zà-ỹ]))", low) or re.search(_EVERY + r"\s+(giờ|tiếng)", low)
    if m:
        n = (int(m.group(1)) * (1 if m.group(2) == "phút" else 60)) if m.lastindex == 2 else 60
        out = {"schedule_type": "interval", "interval_minutes": max(15, min(1440, n))}
        spans.append(m.span())
    else:
        month_m = re.search(r"(?:vào\s+)?(?:ngày\s*(\d{1,2})\s+)?" + _EVERY + r"\s+tháng(?:\s+(?:vào\s+)?ngày\s*(\d{1,2}))?|(?:vào\s+)?(đầu|cuối)\s+(?:mỗi\s+|hằng\s+|hàng\s+)?tháng", low)
        week_days = sorted({d for pat, d in _WEEKDAY_PATTERNS if re.search(pat, low)})
        week_m = re.search(_EVERY + r"\s+tuần|(?:mỗi\s+)?cuối\s+tuần|ngày\s+thường|các\s+ngày\s+trong\s+tuần", low)
        if month_m:
            dom = month_m.group(1) or month_m.group(2)
            dom = 31 if month_m.group(3) == "cuối" else int(dom) if dom else 1
            if not 1 <= dom <= 31:
                return {"error": "Ngày trong tháng phải từ 1 đến 31."}
            out = {"schedule_type": "monthly", "day_of_month": dom}
            spans.append(month_m.span())
        elif week_days or week_m:
            if not week_days:
                week_days = [5, 6] if "cuối tuần" in low else [0, 1, 2, 3, 4] if re.search(r"ngày\s+thường|các\s+ngày", low) else [0]
            out = {"schedule_type": "weekly", "weekdays": week_days}
            for pat, _ in _WEEKDAY_PATTERNS:
                spans += [x.span() for x in re.finditer(r"(?:vào\s+)?(?:các\s+)?(?:mỗi\s+|hằng\s+|hàng\s+)?" + pat + r"(?:\s*(?:và|,)\s*)?", low)]
            if week_m:
                spans.append(week_m.span())
        else:
            daily = re.search(_EVERY + r"\s+(ngày|sáng|trưa|chiều|tối|đêm)|định kỳ", low)
            if not daily and not re.search(r"\d{1,2}\s*" + _H, low):
                return {"error": "Chưa rõ lịch chạy. Ví dụ: 'mỗi sáng 8h …', 'thứ 2 hằng tuần lúc 9h …', 'ngày 1 hàng tháng …', 'mỗi 30 phút …'."}
            out = {"schedule_type": "daily"}
            if daily:
                spans.append(daily.span())
        hhmm, tspan = _parse_time(low, pod)
        out["time_hhmm"] = hhmm
        if tspan:
            spans.append(tspan)
        if pod_m:
            spans.append(pod_m.span())
    out.setdefault("time_hhmm", "08:00")
    out.setdefault("interval_minutes", 60)
    # cắt các cụm lịch khỏi câu (gộp các đoạn chồng nhau) để còn lại đúng phần việc cần làm
    task, merged = t, []
    for a, b in sorted(spans):
        if merged and a <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    for a, b in reversed(merged):
        task = task[:a] + " " + task[b:]
    task = re.sub(r"^\s*(?:hãy|vui lòng|làm ơn|giúp (?:tôi|mình)|nhờ (?:bạn)?|bạn)?\s*"
                  r"(?:đặt lịch|lên lịch|hẹn giờ|hẹn lịch|tạo lịch|nhắc (?:tôi|mình)|tự động)?\s*(?:vào|lúc|để|cho|là|thì|,|:)?\s*",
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
                if "weekdays" in patch:
                    it["weekdays"] = _clean_weekdays(patch["weekdays"])
                if "day_of_month" in patch:
                    it["day_of_month"] = max(1, min(31, int(patch["day_of_month"] or 1)))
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
            def reg_art(orig, stored, source="ZEROXAI Auto", extra=None):
                return ws._register_workspace_artifact(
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
            from core import notify

            notify.add(user_dir, f"Lịch tự động xong: {target['name']}" if not res.get("error") else f"Lịch tự động lỗi: {target['name']}",
                       re.sub(r"[#*_`>|]", "", summary)[:160], conv_id=conv["id"], kind="error" if res.get("error") else "auto")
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
    # daily / weekly / monthly: đúng HH:MM (và đúng thứ / đúng ngày)
    hhmm = str(it.get("time_hhmm") or "08:00")
    if now_dt.strftime("%H:%M") != hhmm:
        return False
    if it.get("schedule_type") == "weekly" and now_dt.weekday() not in (it.get("weekdays") or [0]):
        return False
    if it.get("schedule_type") == "monthly":
        last_day = calendar.monthrange(now_dt.year, now_dt.month)[1]
        if now_dt.day != min(int(it.get("day_of_month") or 1), last_day):  # 'ngày 31' hay 'cuối tháng' chạy vào ngày cuối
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
