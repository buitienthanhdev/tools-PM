"""Bản tin chủ động: mỗi sáng ZEROXAI tự gộp một bản tin cho từng tài khoản đã bật.

Gồm: mục Theo dõi có tin mới trong 24 giờ, lịch tự động chạy hôm nay (và kết quả 24 giờ qua), đầu việc dự án còn mở,
tin tức theo các chủ đề người dùng chọn. Không gọi LLM (rẻ, chạy được cả khi GPU bận). Gửi thành một cuộc trò chuyện
"[Bản tin] dd/mm" + chuông thông báo. Xem ngay bất kỳ lúc nào: "bản tin hôm nay".
Cài đặt ở <user_dir>/briefing.json: {enabled, time_hhmm, topics, last_sent}.
"""

import json
import os
import re
import threading
import time
import uuid
from datetime import datetime, timedelta

DEFAULT_TIME = "07:00"
MAX_TOPICS = 5
CATCH_UP_HOURS = 3  # máy chủ tắt đúng giờ gửi: trong 3 giờ sau vẫn gửi bù
WEEKDAYS = ("Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật")
_lock = threading.Lock()
_started = False


def _path(user_dir):
    return os.path.join(user_dir, "briefing.json")


def get_settings(user_dir) -> dict:
    s = {"enabled": False, "time_hhmm": DEFAULT_TIME, "topics": [], "last_sent": ""}
    try:
        with open(_path(user_dir), encoding="utf-8") as f:
            s.update(json.load(f))
    except (FileNotFoundError, json.JSONDecodeError, TypeError):
        pass
    return s


def save_settings(user_dir, **kw) -> dict:
    with _lock:
        s = get_settings(user_dir)
        s.update({k: v for k, v in kw.items() if v is not None})
        s["topics"] = [str(t).strip()[:60] for t in s.get("topics") or [] if str(t).strip()][:MAX_TOPICS]
        os.makedirs(user_dir, exist_ok=True)
        tmp = _path(user_dir) + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(s, f, ensure_ascii=False)
        os.replace(tmp, _path(user_dir))
    return s


# ── Ghép bản tin ─────────────────────────────────────────────────
def _watch_section(user_dir, since_ms):
    from core import watchers

    rows = []
    for w in watchers.list_watchers(user_dir):
        if (w.get("last_alert_at") or 0) >= since_ms:
            rows.append(f"- 🔔 **{w['name']}** — {(w.get('last_summary') or 'có thay đổi mới')[:160]}")
        elif w.get("status") == "error" and w.get("enabled"):
            rows.append(f"- ⚠️ **{w['name']}** đang lỗi: {(w.get('last_error') or '')[:120]}")
    return rows


def _runs_today(it, day: datetime):
    t = it.get("schedule_type")
    if t == "interval":
        return f"mỗi {it.get('interval_minutes')} phút"
    if t == "weekly" and day.weekday() not in (it.get("weekdays") or [0]):
        return None
    if t == "monthly":
        import calendar

        last = calendar.monthrange(day.year, day.month)[1]
        if day.day != min(int(it.get("day_of_month") or 1), last):
            return None
    return it.get("time_hhmm") or "08:00"


def _automation_section(user_dir, now: datetime, since_ms):
    from core import automation_runner

    today, done = [], []
    for it in automation_runner.list_automations(user_dir):
        if not it.get("enabled"):
            continue
        at = _runs_today(it, now)
        if at:
            today.append((at, f"- ⏰ {at} · {it.get('name')}"))
        if (it.get("last_run_at") or 0) >= since_ms:
            ok = it.get("last_status") != "error"
            done.append(f"- {'✅' if ok else '❌'} {it.get('name')}: {re.sub(r'[#*_`>|]', '', str(it.get('last_summary') or ''))[:120]}")
    return [r for _, r in sorted(today)], done


def _task_section(user_dir, limit=8):
    try:
        with open(os.path.join(user_dir, "projects.json"), encoding="utf-8") as f:
            projects = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []
    rows = []
    for p in projects if isinstance(projects, list) else []:
        if p.get("status") not in (None, "active"):
            continue
        open_tasks = [t for t in p.get("tasks") or [] if not t.get("done")]
        if open_tasks:
            rows.append(f"- **{p.get('name')}** ({len(open_tasks)} việc): " + "; ".join(t.get("title", "")[:60] for t in open_tasks[:3])
                        + (" …" if len(open_tasks) > 3 else ""))
    return rows[:limit]


def _news_section(topics, per_topic=3):
    from core import reach

    out = []
    for topic in topics[:MAX_TOPICS]:
        try:
            items = reach.news(topic, n=per_topic)
        except Exception as exc:
            out.append(f"**{topic}**: chưa lấy được tin ({type(exc).__name__}).")
            continue
        if not items:
            out.append(f"**{topic}**: chưa có tin mới.")
            continue
        out.append(f"**{topic}**\n" + "\n".join(f"- {it['title'][:140]}\n  {it['url']}" for it in items[:per_topic]))
    return out


def build(user_dir, now=None) -> str:
    now = now or datetime.now()
    since_ms = int((now - timedelta(hours=24)).timestamp() * 1000)
    s = get_settings(user_dir)
    parts = [f"## 📰 Bản tin {WEEKDAYS[now.weekday()]}, {now:%d/%m/%Y}"]
    watch = _watch_section(user_dir, since_ms)
    parts.append("### 🔔 Theo dõi (24 giờ qua)\n" + ("\n".join(watch) if watch else "Không có thay đổi mới."))
    today, done = _automation_section(user_dir, now, since_ms)
    if today or done:
        sec = "### ⏰ Lịch tự động"
        if today:
            sec += "\n**Hôm nay chạy:**\n" + "\n".join(today)
        if done:
            sec += "\n**Kết quả 24 giờ qua:**\n" + "\n".join(done)
        parts.append(sec)
    from core import goals

    gl = goals.briefing_section(user_dir, now.date())
    if gl:
        parts.append("### 🎯 Mục tiêu dài hạn\n" + "\n".join(gl))
    tasks = _task_section(user_dir)
    if tasks:
        parts.append("### ✅ Việc dự án còn mở\n" + "\n".join(tasks))
    if s["topics"]:
        parts.append("### 🗞️ Tin theo chủ đề của bạn\n" + "\n\n".join(_news_section(s["topics"])))
    else:
        parts.append("_Mẹo: nhắn \"bản tin mỗi sáng 7h về AI, chứng khoán\" để thêm tin theo chủ đề._")
    return "\n\n".join(parts)


def deliver(user_dir, now=None) -> str:
    """Ghép bản tin, ghi thành cuộc trò chuyện mới và báo ở chuông. Trả conv_id."""
    from core import notify
    from routes import workspace as ws

    now = now or datetime.now()
    text = build(user_dir, now)
    ms = int(time.time() * 1000)
    conv = {"id": uuid.uuid4().hex[:10], "title": f"[Bản tin] {now:%d/%m/%Y}", "project_id": None, "pinned": False,
            "messages": [{"id": uuid.uuid4().hex[:10], "role": "assistant", "content": text,
                          "execution_steps": ["Bản tin chủ động"], "created_at": ms}],
            "created_at": ms, "updated_at": ms}
    fp = os.path.join(user_dir, "conversations.json")
    with ws._lock:
        try:
            with open(fp, encoding="utf-8") as f:
                convs = json.load(f)
        except (FileNotFoundError, json.JSONDecodeError):
            convs = []
        convs.insert(0, conv)
        tmp = fp + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(convs[:100], f, ensure_ascii=False, indent=1)
        os.replace(tmp, fp)
    first = next((ln for ln in text.split("\n") if ln.startswith("- ")), "Bản tin sáng đã sẵn sàng.")
    notify.add(user_dir, f"📰 Bản tin {now:%d/%m}", re.sub(r"[#*_`>|\[\]]", "", first)[:160], conv_id=conv["id"], kind="briefing")
    save_settings(user_dir, last_sent=now.strftime("%Y-%m-%d"))
    return conv["id"]


def is_due(s, now: datetime) -> bool:
    if not s.get("enabled") or s.get("last_sent") == now.strftime("%Y-%m-%d"):
        return False
    try:
        h, m = (int(x) for x in str(s.get("time_hhmm") or DEFAULT_TIME).split(":"))
    except ValueError:
        h, m = 7, 0
    at = now.replace(hour=h, minute=m, second=0, microsecond=0)
    return at <= now < at + timedelta(hours=CATCH_UP_HOURS)


def start_loop(app_obj, base_dir):
    global _started
    with _lock:
        if _started or os.environ.get("PM_BRIEFING", "1") == "0":
            return
        _started = True

    def loop():
        while True:
            time.sleep(60)
            try:
                now = datetime.now()
                for entry in os.listdir(base_dir) if os.path.isdir(base_dir) else []:
                    udir = os.path.join(base_dir, entry)
                    if os.path.isfile(_path(udir)) and is_due(get_settings(udir), now):
                        with app_obj.app_context():
                            deliver(udir, now)
            except Exception as exc:
                print(f"[briefing] {type(exc).__name__}: {exc}")

    threading.Thread(target=loop, name="zeroxai-briefing", daemon=True).start()


# ── Công cụ cho chat ─────────────────────────────────────────────
def parse_request(text: str) -> dict:
    """'bản tin mỗi sáng 6h30 về AI, chứng khoán' → {operation, time_hhmm, topics}."""
    p = (text or "").lower()
    if re.search(r"\b(tắt|dừng|ngừng|huỷ|hủy|bỏ)\b", p):
        return {"operation": "disable"}
    if not re.search(r"mỗi (sáng|ngày)|hằng ngày|hàng ngày|bật|đặt|đăng ký|gửi .*(sáng|ngày)|lúc \d", p):
        return {"operation": "now"}
    out = {"operation": "enable"}
    m = re.search(r"(\d{1,2})\s*(?:h|giờ|:)\s*(\d{1,2})?", p)
    if m and int(m.group(1)) < 24:
        out["time_hhmm"] = f"{int(m.group(1)):02d}:{int(m.group(2) or 0):02d}"
    m = re.search(r"(?:chủ đề|về)\s+(.+)$", text or "", flags=re.I)
    if m:
        out["topics"] = [t.strip(" .") for t in re.split(r",|;| và ", m.group(1)) if t.strip(" .")][:MAX_TOPICS]
    return out


def _tool_briefing(args: dict, ctx: dict):
    from core import auth

    udir, user = ctx.get("user_dir"), ctx.get("user") or {}
    if not udir:
        return {"ok": False, "error": "Không xác định được không gian làm việc."}
    req = parse_request(str(args.get("request") or ""))
    op = str(args.get("operation") or req["operation"]).lower()
    if op == "now":
        text = build(udir)
        return {"ok": True, "summary": "Bản tin hôm nay", "output_text": text}
    if not auth.is_account(user):
        return {"ok": False, "error": "Cần đăng nhập tài khoản để nhận bản tin tự động mỗi sáng (bản tin xem ngay thì dùng được)."}
    if op == "disable":
        save_settings(udir, enabled=False)
        return {"ok": True, "summary": "Đã tắt bản tin", "output_text": "Đã tắt bản tin buổi sáng. Muốn bật lại cứ nhắn \"bật bản tin mỗi sáng\"."}
    topics = args.get("topics") or req.get("topics")
    if isinstance(topics, str):
        topics = [t.strip() for t in re.split(r",|;", topics) if t.strip()]
    s = save_settings(udir, enabled=True, time_hhmm=args.get("time_hhmm") or req.get("time_hhmm") or get_settings(udir)["time_hhmm"],
                      topics=topics if topics else None)
    tp = ", ".join(s["topics"]) if s["topics"] else "chưa có (nhắn thêm \"bản tin về …\" để chọn chủ đề)"
    return {"ok": True, "summary": f"Bản tin lúc {s['time_hhmm']}",
            "output_text": f"Đã bật **bản tin mỗi sáng lúc {s['time_hhmm']}**. Chủ đề tin tức: {tp}.\n\n"
                           "Bản tin gộp: mục Theo dõi có tin mới, lịch tự động hôm nay, việc dự án còn mở và tin theo chủ đề — "
                           "gửi vào chuông thông báo và một cuộc trò chuyện mới. Nhắn \"tắt bản tin\" để dừng."}


TOOLS = {
    "briefing.manage": {
        "module_id": "chat",
        "permission": None,
        "description": ("BẢN TIN tổng hợp của ZEROXAI: xem ngay ('bản tin hôm nay') hoặc bật/tắt bản tin tự động mỗi sáng "
                        "('bản tin mỗi sáng 7h về AI, chứng khoán'). Gồm tin theo dõi mới, lịch hôm nay, việc còn mở, tin theo chủ đề."),
        "params": {"request": "câu yêu cầu nguyên văn", "operation": "now|enable|disable (tuỳ chọn)"},
        "handler": _tool_briefing,
    },
}
