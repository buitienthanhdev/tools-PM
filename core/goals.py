"""Mục tiêu dài hạn: giao một mục tiêu nhiều ngày, ZEROXAI tự chia việc, tự làm từng bước theo lịch, báo tiến độ.

- Lập kế hoạch: model chia mục tiêu thành 3–10 bước; mỗi bước là việc ZEROXAI tự làm được ("auto": nghiên cứu,
  soạn tài liệu, lập bảng, phân tích…) hoặc việc người dùng phải tự làm ("human": gặp đối tác, ký, mua…), có hạn.
- Chạy: mỗi ngày từ RUN_FROM giờ, mỗi mục tiêu làm tối đa MAX_RUNS_PER_DAY bước tự động (giữ chi phí GPU); bước người
  dùng không chặn các bước tự động sau nó. Đến hạn bước người dùng → nhắc ở chuông (mỗi ngày một lần).
- Kết quả từng bước ghi vào một cuộc trò chuyện riêng "[Mục tiêu] …" + chuông. Bước động tới thao tác cần duyệt
  (Governance L2) thì dừng ở "chờ duyệt"; người dùng bấm Duyệt/Từ chối trong cuộc trò chuyện đó, vòng lặp tự đọc kết quả.
- Chỉ tài khoản đăng ký (chạy nền thay người dùng). Lưu ở <user_dir>/goals.json.
"""

import json
import os
import re
import threading
import time
import uuid
from datetime import date, datetime, timedelta

RUN_FROM = 9  # giờ bắt đầu làm bước tự động mỗi ngày
RUN_UNTIL = 21
MAX_RUNS_PER_DAY = 1
MAX_GOALS = 10
MAX_STEPS = 10
DEFAULT_DAYS = 30
STEP_DONE = ("done", "skipped")
_lock = threading.RLock()
_running: set = set()
_started = False


# ── Lưu trữ ──────────────────────────────────────────────────────
def _path(user_dir):
    return os.path.join(user_dir, "goals.json")


def list_goals(user_dir) -> list:
    try:
        with open(_path(user_dir), encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError, TypeError):
        return []


def _save(user_dir, goals):
    os.makedirs(user_dir, exist_ok=True)
    tmp = _path(user_dir) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(goals, f, ensure_ascii=False, indent=1)
    os.replace(tmp, _path(user_dir))


def _edit(user_dir, goal_id, fn):
    """Đọc–sửa–ghi một mục tiêu dưới khoá. fn(goal) trả giá trị; goal None nếu không có."""
    with _lock:
        goals = list_goals(user_dir)
        g = next((x for x in goals if x["id"] == goal_id), None)
        out = fn(g)
        if g is not None:
            g["updated_at"] = int(time.time() * 1000)
            _save(user_dir, goals)
        return out


def get(user_dir, goal_id):
    return next((g for g in list_goals(user_dir) if g["id"] == goal_id), None)


def progress(g) -> tuple:
    steps = g.get("steps") or []
    done = sum(1 for s in steps if s["status"] in STEP_DONE)
    return done, len(steps)


def next_auto_step(g):
    """Bước tự động đầu tiên chưa xong (bước người dùng không chặn); None nếu đang chờ duyệt hoặc hết việc."""
    for s in g.get("steps") or []:
        if s["status"] == "needs_approval":
            return None
        if s["kind"] == "auto" and s["status"] in ("todo", "error"):
            return s
    return None


# ── Hiểu câu yêu cầu ─────────────────────────────────────────────
CREATE_RE = re.compile(r"^\s*(?:hãy |giúp tôi |giúp mình )?(?:đặt |tạo |giao |thêm )?(?:cho (?:bạn|zeroxai) )?(?:một )?mục tiêu(?: dài hạn)?(?: mới)?\s*[:：]\s*(.+)$", re.I | re.S)
CREATE2_RE = re.compile(r"^\s*(?:hãy |giúp tôi |giúp mình )?(?:đặt|tạo|giao|thêm) (?:cho (?:bạn|zeroxai) )?(?:một )?mục tiêu dài hạn\s+(.+)$", re.I | re.S)


def _parse_date(text, today=None):
    today = today or date.today()
    t = text.lower()
    m = re.search(r"\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b", t)
    if m:
        d, mo, y = int(m.group(1)), int(m.group(2)), m.group(3)
        y = int(y) + (2000 if y and len(y) == 2 else 0) if y else today.year
        try:
            out = date(y, mo, d)
        except ValueError:
            out = None
        if out and not m.group(3) and out < today:
            out = date(y + 1, mo, d)
        if out:
            return out
    m = re.search(r"trong (\d{1,3}) (ngày|tuần|tháng)", t)
    if m:
        n = int(m.group(1))
        return today + timedelta(days=n * {"ngày": 1, "tuần": 7, "tháng": 30}[m.group(2)])
    m = re.search(r"(?:cuối |trước |vào |đến )?tháng (\d{1,2})(?:[/ ](?:năm )?(\d{4}))?", t)
    if m and 1 <= int(m.group(1)) <= 12:
        mo = int(m.group(1))
        y = int(m.group(2)) if m.group(2) else (today.year if mo >= today.month else today.year + 1)
        nxt = date(y + (mo == 12), mo % 12 + 1, 1)
        return nxt - timedelta(days=1)
    return None


def parse_request(text: str) -> dict:
    """'mục tiêu: chuẩn bị ra mắt app trước 1/3/2027' → {objective, deadline}."""
    t = (text or "").strip()
    m = CREATE_RE.match(t) or CREATE2_RE.match(t)
    objective = (m.group(1) if m else t).strip().rstrip(".")
    dl = _parse_date(objective)
    return {"objective": objective[:600], "deadline": dl.isoformat() if dl else None}


def intent(text: str):
    """(operation, args) nếu câu là lệnh quản lý mục tiêu; ngược lại None."""
    t = (text or "").strip()
    p = t.lower()
    if CREATE_RE.match(t) or CREATE2_RE.match(t):
        return "create", {"request": t}
    m = re.search(r"(?:đã |tôi đã |mình đã )?(?:xong|hoàn thành|làm xong) bước (\d{1,2})(?: (?:của|trong|ở) mục tiêu\s*(.*))?", p)
    if m:
        return "done_step", {"step": int(m.group(1)), "name": (m.group(2) or "").strip()}
    m = re.search(r"(tạm dừng|dừng|tiếp tục|chạy lại|xoá|xóa|huỷ|hủy|bỏ) mục tiêu\s*(.*)", p)
    if m:
        op = {"tạm dừng": "pause", "dừng": "pause", "tiếp tục": "resume", "chạy lại": "resume"}.get(m.group(1), "delete")
        return op, {"name": m.group(2).strip()}
    if re.search(r"(?:làm|chạy|thực hiện) (?:luôn |ngay |tiếp )*(?:bước )?(?:tiếp theo|kế tiếp|tiếp)(?: của| cho)? mục tiêu", p):
        m = re.search(r"mục tiêu\s*(.*)", p)
        return "run", {"name": (m.group(1) if m else "").strip()}
    if re.search(r"(?:các |những |danh sách )?mục tiêu (?:dài hạn )?(?:của (?:tôi|mình)|đang (?:chạy|làm|có))|tiến độ (?:các |của )?mục tiêu|mục tiêu .{0,60}(?:tới đâu|đến đâu|thế nào rồi|ra sao rồi)", p):
        m = re.search(r"tiến độ (?:của )?mục tiêu\s+(.+)", p)
        return "list", {"name": (m.group(1) if m else "").strip()}
    return None


def _fold(s):
    from core.knowledge import _tok

    return set(_tok(s))


def find(user_dir, name: str):
    """Tìm mục tiêu theo tên (gần đúng); tên trống mà chỉ có một mục tiêu đang chạy thì lấy luôn nó."""
    goals = [g for g in list_goals(user_dir) if g["status"] not in ("cancelled",)]
    name = (name or "").strip(" \"'“”.?")
    if not name:
        active = [g for g in goals if g["status"] in ("active", "paused")]
        return active[0] if len(active) == 1 else None
    q = _fold(name)
    best, score = None, 0.0
    for g in goals:
        words = _fold(g["title"] + " " + g["objective"])
        s = len(q & words) / max(len(q), 1)
        if s > score:
            best, score = g, s
    return best if score >= 0.5 else None


# ── Lập kế hoạch ─────────────────────────────────────────────────
PLAN_PROMPT = (
    "Bạn là ZEROXAI, trợ lý lập kế hoạch. Chia MỤC TIÊU của người dùng thành 3–{max} bước cụ thể, theo thứ tự làm.\n"
    "Mỗi bước: title (ngắn, bắt đầu bằng động từ), detail (1–2 câu: làm gì, ra sản phẩm gì), "
    "kind = \"auto\" nếu ZEROXAI tự làm được bằng máy tính (nghiên cứu thông tin, so sánh, soạn văn bản/email/kế hoạch, lập bảng tính, "
    "viết nội dung, phân tích số liệu) hoặc \"human\" nếu người dùng phải tự làm ngoài đời (gặp, gọi, ký, mua, quyết định, gửi đi); "
    "day = số ngày kể từ hôm nay cần xong bước đó (tăng dần, không quá {days}).\n"
    "Ưu tiên để ZEROXAI làm trước phần chuẩn bị. Trả đúng JSON: "
    "{{\"title\": \"tên mục tiêu ngắn ≤ 8 từ\", \"steps\": [{{\"title\": \"...\", \"detail\": \"...\", \"kind\": \"auto\", \"day\": 1}}]}}"
)


def make_plan(objective, deadline, model=None):
    from core import config, llm

    today = date.today()
    days = max(1, (date.fromisoformat(deadline) - today).days) if deadline else DEFAULT_DAYS
    model = model or llm.resolve_model(config.model("genreport"))
    data = llm.chat_json(model, [
        {"role": "system", "content": PLAN_PROMPT.format(max=MAX_STEPS, days=days)},
        {"role": "user", "content": f"Hôm nay: {today:%d/%m/%Y}. Hạn chót: {(today + timedelta(days=days)):%d/%m/%Y}.\nMỤC TIÊU: {objective}"},
    ], temperature=0.2, timeout=240, name="goal-plan")
    steps = []
    for i, s in enumerate((data or {}).get("steps") or []):
        title = str(s.get("title") or "").strip()[:140]
        if not title:
            continue
        try:
            d = min(days, max(0, int(s.get("day") or (i + 1))))
        except (TypeError, ValueError):
            d = min(days, i + 1)
        steps.append({"id": uuid.uuid4().hex[:8], "title": title, "detail": str(s.get("detail") or "").strip()[:400],
                      "kind": "human" if str(s.get("kind")).lower() == "human" else "auto",
                      "due": (today + timedelta(days=d)).isoformat(), "status": "todo", "result": ""})
        if len(steps) >= MAX_STEPS:
            break
    if len(steps) < 2:
        raise ValueError("Không lập được kế hoạch cho mục tiêu này — thử mô tả cụ thể hơn (làm gì, cho ai, trước khi nào).")
    for n, s in enumerate(steps, 1):
        s["n"] = n
    title = str((data or {}).get("title") or objective).strip()[:80]
    return title, steps, (today + timedelta(days=days)).isoformat()


def create(user_dir, objective, user_email, deadline=None, model=None, plan=None) -> dict:
    objective = (objective or "").strip()
    if len(objective) < 8:
        raise ValueError("Mục tiêu quá ngắn — mô tả rõ muốn đạt được gì và trước khi nào.")
    if sum(1 for g in list_goals(user_dir) if g["status"] in ("active", "paused")) >= MAX_GOALS:
        raise ValueError(f"Đã có {MAX_GOALS} mục tiêu đang chạy — hoàn thành hoặc xoá bớt trước.")
    title, steps, deadline = plan or make_plan(objective, deadline, model)
    now = int(time.time() * 1000)
    g = {"id": uuid.uuid4().hex[:10], "title": title, "objective": objective, "deadline": deadline, "status": "active",
         "user_email": user_email, "steps": steps, "conv_id": None, "runs": {}, "reminded": {}, "created_at": now, "updated_at": now}
    with _lock:
        goals = list_goals(user_dir)
        goals.insert(0, g)
        _save(user_dir, goals)
    return g


def set_status(user_dir, goal_id, status):
    def fn(g):
        if g is None:
            return None
        g["status"] = status
        return g
    return _edit(user_dir, goal_id, fn)


def delete(user_dir, goal_id) -> bool:
    with _lock:
        goals = list_goals(user_dir)
        keep = [g for g in goals if g["id"] != goal_id]
        if len(keep) == len(goals):
            return False
        _save(user_dir, keep)
        return True


def mark_step(user_dir, goal_id, step_ref, done=True, note=""):
    """step_ref: id bước hoặc số thứ tự n."""
    def fn(g):
        if g is None:
            return None
        s = next((x for x in g["steps"] if x["id"] == step_ref or str(x.get("n")) == str(step_ref)), None)
        if not s:
            return None
        s["status"] = "done" if done else "todo"
        s["done_at"] = int(time.time() * 1000) if done else None
        if note:
            s["result"] = note[:600]
        _finish_if_complete(g)
        return g
    return _edit(user_dir, goal_id, fn)


def _finish_if_complete(g):
    d, n = progress(g)
    if n and d == n and g["status"] == "active":
        g["status"] = "done"
        g["done_at"] = int(time.time() * 1000)
        return True
    if g["status"] == "done" and d < n:
        g["status"] = "active"
    return False


# ── Thực hiện một bước ───────────────────────────────────────────
def step_prompt(g, s) -> str:
    lines = [f"Bạn đang thực hiện MỤC TIÊU DÀI HẠN của người dùng: {g['objective']}"
             + (f" (hạn chót {datetime.fromisoformat(g['deadline']):%d/%m/%Y})" if g.get("deadline") else "") + "."]
    lines.append("Kế hoạch:")
    for x in g["steps"]:
        mark = "✓" if x["status"] in STEP_DONE else ("▶" if x["id"] == s["id"] else " ")
        lines.append(f"[{mark}] {x['n']}. {x['title']}" + (" (người dùng tự làm)" if x["kind"] == "human" else ""))
    prev = [x for x in g["steps"] if x["status"] == "done" and x.get("result")]
    if prev:
        lines.append("Kết quả các bước đã xong:")
        lines += [f"- Bước {x['n']}: {x['result'][:500]}" for x in prev[-4:]]
    lines.append(f"\nBƯỚC CẦN LÀM BÂY GIỜ — Bước {s['n']}: {s['title']}. {s.get('detail') or ''}".strip())
    lines.append("Hãy thực hiện bước này thật cụ thể, ra sản phẩm dùng được ngay (dùng công cụ nếu cần: tìm kiếm, nghiên cứu, soạn tài liệu, bảng tính…). "
                 "Kết thúc bằng một dòng bắt đầu \"Kết quả:\" tóm tắt 1–2 câu những gì đã làm được. "
                 "Nếu KHÔNG làm được vì thiếu thông tin/dữ liệu, kết thúc bằng một dòng \"Chưa xong:\" nêu lý do và người dùng cần cung cấp gì.")
    return "\n".join(lines)


def _summary(content: str) -> tuple:
    """(bị chặn?, tóm tắt) từ dòng "Kết quả:" / "Chưa xong:" ở cuối câu trả lời."""
    clean = re.sub(r"[#*_`>|]", "", content or "")
    m = re.search(r"Chưa xong\s*[:：]\s*(.+)", clean)
    if m:
        return True, m.group(1).strip()[:400]
    m = re.search(r"Kết quả\s*[:：]\s*(.+)", clean)
    return False, (m.group(1) if m else re.sub(r"\s+", " ", clean)).strip()[:400]


def _ensure_conv(user_dir, g):
    """Cuộc trò chuyện riêng của mục tiêu (tạo lần đầu)."""
    from routes import workspace as ws

    fp = os.path.join(user_dir, "conversations.json")
    with ws._lock:
        try:
            with open(fp, encoding="utf-8") as f:
                convs = json.load(f)
        except (FileNotFoundError, json.JSONDecodeError):
            convs = []
        if g.get("conv_id") and any(c["id"] == g["conv_id"] for c in convs):
            return g["conv_id"]
        now = int(time.time() * 1000)
        cid = uuid.uuid4().hex[:10]
        convs.insert(0, {"id": cid, "title": f"[Mục tiêu] {g['title']}", "project_id": None, "pinned": True, "messages": [],
                         "created_at": now, "updated_at": now})
        tmp = fp + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(convs[:100], f, ensure_ascii=False, indent=1)
        os.replace(tmp, fp)
    _edit(user_dir, g["id"], lambda x: x and x.update(conv_id=cid))
    return cid


def _append_user_msg(user_dir, conv_id, text):
    from routes import workspace as ws

    fp = os.path.join(user_dir, "conversations.json")
    with ws._lock:
        with open(fp, encoding="utf-8") as f:
            convs = json.load(f)
        conv = next((c for c in convs if c["id"] == conv_id), None)
        if conv:
            conv["messages"].append({"id": uuid.uuid4().hex[:10], "role": "user", "content": text, "attachments": [],
                                     "created_at": int(time.time() * 1000)})
            tmp = fp + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(convs, f, ensure_ascii=False, indent=1)
            os.replace(tmp, fp)


def run_step(app_obj, user_dir, goal_id, step_ref=None) -> dict:
    """Làm một bước tự động (bước chỉ định hoặc bước kế tiếp). Ghi kết quả vào cuộc trò chuyện của mục tiêu + chuông."""
    from core import agent_orchestrator, auth, notify
    from routes import workspace as ws

    key = (os.path.abspath(user_dir), goal_id)
    with _lock:
        if key in _running:
            return {"ok": False, "error": "Mục tiêu này đang làm một bước, đợi xong đã."}
        _running.add(key)
    try:
        g = get(user_dir, goal_id)
        if not g:
            return {"ok": False, "error": "Không tìm thấy mục tiêu."}
        s = next((x for x in g["steps"] if x["id"] == step_ref or str(x.get("n")) == str(step_ref)), None) if step_ref else next_auto_step(g)
        if not s:
            return {"ok": False, "error": "Không còn bước nào ZEROXAI tự làm được lúc này (còn bước bạn tự làm hoặc đang chờ duyệt)."}
        if s["kind"] != "auto":
            return {"ok": False, "error": f"Bước {s['n']} là việc bạn tự làm — xong thì nhắn \"xong bước {s['n']}\"."}
        _set_step(user_dir, goal_id, s["id"], status="running")
        conv_id = _ensure_conv(user_dir, g)
        _append_user_msg(user_dir, conv_id, f"▶ Bước {s['n']}/{len(g['steps'])}: {s['title']}")
        with app_obj.app_context():
            u = auth.identity_for(g.get("user_email"))
            all_files = _read_json(user_dir, "files", [])
            model = ws._pick_model(None)
            reg = lambda orig, stored, source="ZEROXAI Mục tiêu", extra=None: ws._register_workspace_artifact(  # noqa: E731
                user_dir, u, orig, stored, project_id=None, source=source, extra=extra)
            prompt = step_prompt(g, s)
            res = agent_orchestrator.run_agent(prompt=prompt, history=[{"role": "user", "content": prompt}], attachments=[], project=None,
                                               all_files=all_files, user=u, user_dir=user_dir, model=model, register_artifact=reg,
                                               remember=False)
            msg, _conv = ws._persist_assistant_message(user_dir, conv_id, res, model)
        today = date.today().isoformat()
        if res.get("approval"):
            status, note = "needs_approval", "Chờ bạn duyệt trong cuộc trò chuyện của mục tiêu"
        elif res.get("error") or not (res.get("content") or "").strip():
            status, note = "error", (res.get("error") or "Không có kết quả")[:300]
        else:
            blocked, note = _summary(res.get("content"))
            status = "blocked" if blocked else "done"

        def fn(x):
            if x is None:
                return None
            st = next((y for y in x["steps"] if y["id"] == s["id"]), None)
            if st:
                st.update(status=status, result=note, msg_id=msg["id"], approval_id=(res.get("approval") or {}).get("id"),
                          done_at=int(time.time() * 1000) if status == "done" else None)
            x["runs"] = {today: int((x.get("runs") or {}).get(today, 0)) + 1}
            return _finish_if_complete(x)

        finished = _edit(user_dir, goal_id, fn)
        d, n = progress(get(user_dir, goal_id) or g)
        title = {"done": f"🎯 {g['title']}: xong bước {s['n']} ({d}/{n})", "needs_approval": f"🎯 {g['title']}: bước {s['n']} chờ bạn duyệt",
                 "blocked": f"🎯 {g['title']}: bước {s['n']} cần bạn bổ sung thông tin",
                 "error": f"🎯 {g['title']}: bước {s['n']} gặp lỗi (mai thử lại)"}[status]
        notify.add(user_dir, title, note[:160], conv_id=conv_id, kind="error" if status == "error" else "goal")
        if finished:
            notify.add(user_dir, f"🏁 Hoàn thành mục tiêu: {g['title']}", f"Đã xong cả {n} bước.", conv_id=conv_id, kind="goal")
        return {"ok": status not in ("error", "blocked"), "status": status, "step": s["n"], "summary": note, "conv_id": conv_id, "progress": [d, n]}
    except Exception as exc:
        if "s" in locals() and s:
            _set_step(user_dir, goal_id, s["id"], status="error", result=str(exc)[:300])
        return {"ok": False, "error": str(exc)}
    finally:
        with _lock:
            _running.discard(key)


def _read_json(user_dir, name, default):
    try:
        with open(os.path.join(user_dir, f"{name}.json"), encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def _set_step(user_dir, goal_id, step_id, **kw):
    def fn(g):
        if g is None:
            return None
        st = next((y for y in g["steps"] if y["id"] == step_id), None)
        if st:
            st.update(kw)
        return st
    return _edit(user_dir, goal_id, fn)


def _sync_approvals(user_dir, g):
    """Bước 'chờ duyệt': đọc quyết định người dùng đã bấm trong cuộc trò chuyện của mục tiêu."""
    pend = [s for s in g["steps"] if s["status"] == "needs_approval" and s.get("msg_id")]
    if not pend or not g.get("conv_id"):
        return
    conv = next((c for c in _read_json(user_dir, "conversations", []) if c["id"] == g["conv_id"]), None)
    if not conv:
        return
    by_id = {m["id"]: m for m in conv.get("messages", [])}
    for s in pend:
        ap = (by_id.get(s["msg_id"]) or {}).get("approval") or {}
        if ap.get("status") == "approved":
            _set_step(user_dir, g["id"], s["id"], status="done", result="Đã duyệt và thực hiện", done_at=int(time.time() * 1000))
        elif ap.get("status") == "rejected":
            _set_step(user_dir, g["id"], s["id"], status="skipped", result="Bạn đã từ chối thao tác này")
    _edit(user_dir, g["id"], lambda x: x and _finish_if_complete(x))


def tick(app_obj, user_dir, now=None):
    """Một vòng kiểm tra cho một không gian làm việc: nhắc bước người dùng đến hạn, chạy bước tự động trong khung giờ."""
    from core import auth, notify

    now = now or datetime.now()
    today = now.date().isoformat()
    started = []
    for g in list_goals(user_dir):
        if g["status"] != "active" or not auth.is_account({"email": g.get("user_email")}):
            continue
        _sync_approvals(user_dir, g)
        g = get(user_dir, g["id"]) or g
        if g["status"] != "active":
            continue
        rem = g.get("reminded") or {}
        due_human = [s for s in g["steps"] if s["kind"] == "human" and s["status"] == "todo" and s["due"] <= today]
        if due_human and rem.get("human") != today:
            s = due_human[0]
            notify.add(user_dir, f"🎯 Đến hạn: {s['title']}", f"Mục tiêu “{g['title']}” — bước {s['n']} là việc của bạn. Xong thì nhắn \"xong bước {s['n']}\".",
                       conv_id=g.get("conv_id"), kind="goal")
            rem["human"] = today
        if g.get("deadline") and g["deadline"] < today and rem.get("overdue") != g["deadline"]:
            d, n = progress(g)
            notify.add(user_dir, f"⏰ Quá hạn mục tiêu: {g['title']}", f"Mới xong {d}/{n} bước. Mở mục Mục tiêu để dời hạn hoặc xoá.",
                       conv_id=g.get("conv_id"), kind="goal")
            rem["overdue"] = g["deadline"]
        if rem != (g.get("reminded") or {}):
            _edit(user_dir, g["id"], lambda x, r=rem: x and x.update(reminded=r))
        if not (RUN_FROM <= now.hour < RUN_UNTIL):
            continue
        if int((g.get("runs") or {}).get(today, 0)) >= MAX_RUNS_PER_DAY or not next_auto_step(g):
            continue
        threading.Thread(target=run_step, args=(app_obj, user_dir, g["id"]), daemon=True, name="goal-step").start()
        started.append(g["id"])
    return started


def start_loop(app_obj, base_dir):
    global _started
    with _lock:
        if _started or os.environ.get("PM_GOALS", "1") == "0":
            return
        _started = True

    def loop():
        while True:
            time.sleep(120)
            try:
                for entry in os.listdir(base_dir) if os.path.isdir(base_dir) else []:
                    udir = os.path.join(base_dir, entry)
                    if os.path.isfile(_path(udir)):
                        tick(app_obj, udir)
            except Exception as exc:
                print(f"[goals] {type(exc).__name__}: {exc}")

    threading.Thread(target=loop, name="zeroxai-goals", daemon=True).start()


# ── Trình bày ────────────────────────────────────────────────────
STEP_ICON = {"todo": "⬜", "running": "⏳", "done": "✅", "blocked": "⛔", "skipped": "⏭️", "waiting": "⬜", "needs_approval": "⚠️", "error": "❌"}


def describe(g, detail=True) -> str:
    d, n = progress(g)
    dl = f" · hạn {datetime.fromisoformat(g['deadline']):%d/%m/%Y}" if g.get("deadline") else ""
    st = {"active": "đang chạy", "paused": "tạm dừng", "done": "đã hoàn thành", "cancelled": "đã huỷ"}.get(g["status"], g["status"])
    out = [f"**🎯 {g['title']}** — {d}/{n} bước ({st}{dl})"]
    if detail:
        for s in g["steps"]:
            who = "🤖" if s["kind"] == "auto" else "👤"
            line = f"- {STEP_ICON.get(s['status'], '⬜')} {s['n']}. {who} {s['title']} _(hạn {datetime.fromisoformat(s['due']):%d/%m})_"
            if s.get("result") and s["status"] in ("done", "error", "needs_approval", "skipped", "blocked"):
                line += f" — {s['result'][:140]}"
            out.append(line)
    return "\n".join(out)


def briefing_section(user_dir, today=None) -> list:
    today = (today or date.today()).isoformat()
    rows = []
    for g in list_goals(user_dir):
        if g["status"] != "active":
            continue
        d, n = progress(g)
        nxt = next((s for s in g["steps"] if s["status"] not in STEP_DONE), None)
        due = f" — tiếp: {nxt['title']}{' (hôm nay tới hạn, việc của bạn)' if nxt and nxt['kind'] == 'human' and nxt['due'] <= today else ''}" if nxt else ""
        rows.append(f"- **{g['title']}**: {d}/{n} bước{due}")
    return rows


def public(g) -> dict:
    out = dict(g)
    out.pop("user_email", None)
    out["progress"] = list(progress(g))
    out["next_auto"] = (next_auto_step(g) or {}).get("id")
    return out


# ── Công cụ cho chat ─────────────────────────────────────────────
def _tool_goal(args: dict, ctx: dict):
    from flask import current_app

    from core import auth

    udir, user = ctx.get("user_dir"), ctx.get("user") or {}
    if not udir:
        return {"ok": False, "error": "Không xác định được không gian làm việc."}
    req = str(args.get("request") or ctx.get("prompt") or "")
    guess = intent(req) or ("list", {})
    op = str(args.get("operation") or guess[0]).lower()
    for k, v in guess[1].items():
        args.setdefault(k, v)
    if op == "delete" and not args.get("operation"):  # xoá là L2: chỉ khi thao tác ghi rõ (để Governance chặn chờ duyệt)
        return {"ok": False, "error": "Muốn xoá mục tiêu, nhắn rõ: \"xoá mục tiêu <tên>\"."}
    if op == "list":
        goals = [g for g in list_goals(udir) if g["status"] != "cancelled"]
        one = find(udir, args.get("name") or "") if args.get("name") else None
        if one:
            goals = [one]
        if not goals:
            return {"ok": True, "summary": "Chưa có mục tiêu", "output_text": "Bạn chưa giao mục tiêu dài hạn nào. Ví dụ: "
                    "\"mục tiêu: chuẩn bị ra mắt sản phẩm nước sơn mới trước 1/3\" — ZEROXAI sẽ chia việc và tự làm dần mỗi ngày."}
        return {"ok": True, "summary": f"{len(goals)} mục tiêu", "output_text": "\n\n".join(describe(g, detail=len(goals) <= 3) for g in goals)}
    if not auth.is_account(user):
        return {"ok": False, "error": "Cần đăng nhập tài khoản để giao mục tiêu dài hạn (ZEROXAI làm nền thay bạn nhiều ngày)."}
    if op == "create":
        spec = parse_request(req)
        try:
            g = create(udir, spec["objective"], user.get("email") or "", deadline=args.get("deadline") or spec["deadline"], model=ctx.get("model"))
        except Exception as exc:
            return {"ok": False, "error": str(exc)}
        auto_n = sum(1 for s in g["steps"] if s["kind"] == "auto")
        return {"ok": True, "summary": f"Đã lập kế hoạch {len(g['steps'])} bước",
                "output_text": describe(g) + f"\n\n🤖 = ZEROXAI tự làm ({auto_n} bước, mỗi ngày một bước từ {RUN_FROM}h, kết quả gửi vào cuộc trò chuyện "
                               f"\"[Mục tiêu] {g['title']}\" + chuông). 👤 = việc của bạn — tới hạn sẽ nhắc; xong thì nhắn \"xong bước N\". "
                               "Muốn làm ngay bước tiếp: \"làm bước tiếp theo của mục tiêu\"."}
    g = find(udir, args.get("name") or "")
    if not g:
        names = ", ".join(f"“{x['title']}”" for x in list_goals(udir) if x["status"] in ("active", "paused"))
        return {"ok": False, "error": "Không rõ mục tiêu nào" + (f" — đang có: {names}. Nhắc tên mục tiêu giúp mình." if names else " — bạn chưa có mục tiêu nào.")}
    if op == "done_step":
        out = mark_step(udir, g["id"], args.get("step"), done=True, note=str(args.get("note") or "Bạn đã báo xong"))
        if not out:
            return {"ok": False, "error": f"Mục tiêu “{g['title']}” không có bước {args.get('step')}."}
        return {"ok": True, "summary": f"Xong bước {args.get('step')}", "output_text": "Đã ghi nhận 👍\n\n" + describe(out)}
    if op in ("pause", "resume"):
        out = set_status(udir, g["id"], "paused" if op == "pause" else "active")
        return {"ok": True, "summary": "Đã cập nhật", "output_text": ("Đã tạm dừng " if op == "pause" else "Đã chạy tiếp ") + describe(out, detail=False)}
    if op == "delete":
        delete(udir, g["id"])
        return {"ok": True, "summary": "Đã xoá mục tiêu", "output_text": f"Đã xoá mục tiêu “{g['title']}”."}
    if op == "run":
        if not next_auto_step(g):
            return {"ok": False, "error": "Không còn bước nào ZEROXAI tự làm được lúc này (còn bước bạn tự làm hoặc đang chờ duyệt)."}
        s = next_auto_step(g)
        threading.Thread(target=run_step, args=(current_app._get_current_object(), udir, g["id"]), daemon=True).start()
        return {"ok": True, "summary": f"Đang làm bước {s['n']}",
                "output_text": f"Đang làm **bước {s['n']}: {s['title']}** ở chế độ nền — xong sẽ báo ở chuông và ghi vào cuộc trò chuyện \"[Mục tiêu] {g['title']}\"."}
    return {"ok": False, "error": f"Thao tác không hỗ trợ: {op}"}


TOOLS = {
    "goal.manage": {
        "module_id": "chat",
        "permission": None,
        "description": ("MỤC TIÊU DÀI HẠN: giao mục tiêu nhiều ngày ('mục tiêu: … trước 1/3') → ZEROXAI chia bước, tự làm dần mỗi ngày, nhắc việc "
                        "của người dùng; xem tiến độ (list), báo xong bước (done_step), làm bước tiếp ngay (run), tạm dừng/tiếp tục/xoá."),
        "params": {"request": "câu yêu cầu nguyên văn", "operation": "create|list|done_step|run|pause|resume|delete",
                   "name": "tên mục tiêu (gần đúng)", "step": "số bước (done_step)", "deadline": "YYYY-MM-DD (tuỳ chọn)"},
        "risk": {"create": 1, "done_step": 1, "run": 1, "pause": 1, "resume": 1, "delete": 2},
        "handler": _tool_goal,
    },
}
