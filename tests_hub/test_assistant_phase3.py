"""Nâng cấp AI Assistant giai đoạn 3: không gian riêng cho từng khách, lịch hằng tuần/hằng tháng, thông báo từ máy chủ."""

import threading
import time
from datetime import datetime

import pytest

from core import auth, automation_runner, notify, tool_registry

ACCOUNT = {"email": "an@congty.vn", "role": "user"}


@pytest.fixture
def ws_app(tmp_path, monkeypatch):
    import app as app_mod
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path))
    monkeypatch.setitem(app_mod.app.config, "SESSION_COOKIE_SECURE", False)
    return app_mod.app


# ── Mỗi trình duyệt một không gian riêng ──────────────────────
def test_each_browser_guest_gets_a_private_workspace(ws_app):
    a, b, bot = ws_app.test_client(), ws_app.test_client(), ws_app.test_client()
    ua = a.get("/api/auth/me").get_json()["user"]
    ub = b.get("/api/auth/me").get_json()["user"]
    assert ua["email"].startswith("guest-") and ua["email"] != ub["email"] and ua["role"] == "user"
    assert a.get("/api/auth/me").get_json()["user"]["email"] == ua["email"]  # giữ nguyên qua các lần tải trang
    a.post("/api/workspace/conversations", json={"title": "bí mật của A"})
    assert [c["title"] for c in a.get("/api/workspace/conversations").get_json()["conversations"]] == ["bí mật của A"]
    assert b.get("/api/workspace/conversations").get_json()["conversations"] == []
    # bot/API không gọi /auth/me (không có cookie) vẫn dùng danh tính mở chung như trước
    assert bot.get("/api/workspace/conversations").get_json()["conversations"] == []
    with ws_app.test_request_context("/"):
        assert auth.current_user()["email"] == auth.OPEN_USER_EMAIL


def test_agent_header_does_not_get_guest_cookie(ws_app):
    c = ws_app.test_client()
    me = c.get("/api/auth/me", headers={"X-Agent-Id": "my-bot"}).get_json()["user"]
    assert me["email"].startswith("agent-my-bot")
    assert c.get_cookie("session") is None  # bot không bị cấp cookie khách


def test_only_real_accounts_can_schedule(ws_app, tmp_path):
    assert auth.is_account(ACCOUNT)
    for email in (auth.OPEN_USER_EMAIL, "guest-0123456789abcdef@open.sonxit.io.vn", "agent-x@open.sonxit.io.vn"):
        assert not auth.is_account({"email": email})
        r = tool_registry._tool_automation_schedule({"request": "mỗi sáng 8h tóm tắt tin"},
                                                    {"user_dir": str(tmp_path), "user": {"email": email}, "prompt": ""})
        assert not r["ok"]
    c = ws_app.test_client()
    c.get("/api/auth/me")
    assert c.post("/api/workspace/automations", json={"name": "x", "prompt": "y"}).status_code == 403


# ── Lịch hằng tuần / hằng tháng ───────────────────────────────
@pytest.mark.parametrize("text,expect,task", [
    ("mỗi tuần gửi báo cáo doanh thu", {"schedule_type": "weekly", "weekdays": [0], "time_hhmm": "08:00"}, "gửi báo cáo doanh thu"),
    ("thứ 2 và thứ 6 hàng tuần lúc 9h tổng hợp tin công nghệ", {"weekdays": [0, 4], "time_hhmm": "09:00"}, "tổng hợp tin công nghệ"),
    ("mỗi thứ hai 8h30 lập kế hoạch tuần", {"weekdays": [0], "time_hhmm": "08:30"}, "lập kế hoạch tuần"),
    ("thứ 5 hàng tuần 3 giờ chiều họp nhóm", {"weekdays": [3], "time_hhmm": "15:00"}, "họp nhóm"),
    ("mỗi cuối tuần lúc 10h gợi ý phim hay", {"weekdays": [5, 6], "time_hhmm": "10:00"}, "gợi ý phim hay"),
    ("ngày thường 7h tóm tắt lịch họp", {"weekdays": [0, 1, 2, 3, 4]}, "tóm tắt lịch họp"),
    ("ngày 15 hàng tháng lúc 9h nhắc nộp thuế", {"schedule_type": "monthly", "day_of_month": 15, "time_hhmm": "09:00"}, "nhắc nộp thuế"),
    ("mỗi tháng vào ngày 5 tổng hợp chi phí", {"day_of_month": 5}, "tổng hợp chi phí"),
    ("cuối mỗi tháng 17h báo cáo tài chính", {"day_of_month": 31, "time_hhmm": "17:00"}, "báo cáo tài chính"),
])
def test_parse_weekly_and_monthly(text, expect, task):
    r = automation_runner.parse_schedule(text)
    assert {k: r.get(k) for k in expect} == expect and r["task"] == task


def test_yearly_schedule_is_rejected():
    assert "năm" in automation_runner.parse_schedule("mỗi năm chúc mừng sinh nhật")["error"]


def _due(it, y, mo, d, hh, mi):
    return automation_runner._is_due({"enabled": True, "last_run_at": 0, **it}, datetime(y, mo, d, hh, mi), 10**13)


def test_weekly_and_monthly_due_rules():
    weekly = {"schedule_type": "weekly", "weekdays": [0, 4], "time_hhmm": "09:00"}
    assert _due(weekly, 2026, 12, 28, 9, 0)  # Thứ 2
    assert not _due(weekly, 2026, 12, 29, 9, 0)  # Thứ 3
    assert not _due(weekly, 2026, 12, 28, 9, 1)
    month_end = {"schedule_type": "monthly", "day_of_month": 31, "time_hhmm": "17:00"}
    assert _due(month_end, 2027, 2, 28, 17, 0)  # tháng 2 không có ngày 31: chạy ngày cuối tháng
    assert not _due(month_end, 2027, 2, 27, 17, 0)
    assert _due({"schedule_type": "monthly", "day_of_month": 15, "time_hhmm": "09:00"}, 2027, 1, 15, 9, 0)


def test_schedule_tool_creates_weekly_automation(tmp_path):
    d = str(tmp_path)
    r = tool_registry._tool_automation_schedule({"request": "thứ 2 và thứ 6 hàng tuần lúc 9h tổng hợp tin công nghệ"},
                                                {"user_dir": d, "user": ACCOUNT, "prompt": ""})
    assert r["ok"] and "Thứ 2, Thứ 6 hằng tuần lúc 09:00" in r["output_text"]
    a = automation_runner.list_automations(d)[0]
    assert (a["schedule_type"], a["weekdays"], a["prompt"]) == ("weekly", [0, 4], "tổng hợp tin công nghệ")


@pytest.mark.parametrize("text,expected", [
    ("thứ 2 và thứ 6 hàng tuần lúc 9h tổng hợp tin công nghệ", True),
    ("ngày 15 hàng tháng lúc 9h nhắc nộp thuế", True),
    ("mỗi tuần gửi báo cáo doanh thu", True),
    ("thứ 2 kiểm tra file giúp tôi", False),  # việc một lần
    ("cuối tháng báo cáo thuế cần những gì", False),
    ("hàng tháng tôi lương 20 triệu, tiết kiệm bao nhiêu", False),
])
def test_weekly_monthly_fast_path(text, expected):
    from core.agent_orchestrator import _is_schedule_request

    assert _is_schedule_request(text.lower()) is expected


# ── Thông báo từ máy chủ ──────────────────────────────────────
def test_automation_run_posts_notification(tmp_path, monkeypatch):
    import app as app_mod
    from core import agent_orchestrator
    from routes import workspace as ws

    monkeypatch.setattr(agent_orchestrator, "run_agent", lambda **kw: {"content": "## Giá vàng hôm nay: **120 triệu**"})
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    d = str(tmp_path)
    a = automation_runner.create_automation(d, name="Điểm tin vàng", prompt="tóm tắt giá vàng", user_email=ACCOUNT["email"])
    t0 = int(time.time() * 1000) - 1
    automation_runner.run_automation_now(app_mod.app, d, a["id"])
    (n,) = notify.since(d, t0)
    assert n["title"] == "Lịch tự động xong: Điểm tin vàng" and "120 triệu" in n["body"] and "#" not in n["body"]
    conv_ids = [c["id"] for c in __import__("json").load(open(f"{d}/conversations.json", encoding="utf-8"))]
    assert n["conv_id"] in conv_ids
    assert notify.since(d, n["created_at"]) == []


def test_notifications_endpoint_filters_by_since(ws_app):
    c = ws_app.test_client()
    c.get("/api/auth/me")
    from routes import workspace as ws

    r = c.get("/api/workspace/notifications?since=0").get_json()
    assert r["notifications"] == [] and r["now"] > 0
    udir = next(p for p in __import__("pathlib").Path(ws.WORKSPACE_DIR).iterdir())
    notify.add(str(udir), "Xong", "abc", conv_id="c1")
    got = c.get("/api/workspace/notifications?since=0").get_json()["notifications"]
    assert [x["title"] for x in got] == ["Xong"]
    assert c.get(f"/api/workspace/notifications?since={got[0]['created_at']}").get_json()["notifications"] == []


def _stream(ws_app, monkeypatch, read_all):
    from core import agent_orchestrator
    from routes import workspace as ws

    gate = threading.Event()

    def agent(**kw):
        kw["on_event"]("step", {"label": "đang làm"})
        gate.wait(5)
        return {"content": "Câu trả lời đầy đủ"}

    monkeypatch.setattr(agent_orchestrator, "run_agent", agent)
    monkeypatch.setattr(ws, "DELIVERY_GRACE_S", 0.3)
    h = {"X-Agent-Id": "phase3-bot"}
    c = ws_app.test_client()
    cid = c.post("/api/workspace/conversations", json={"title": "Việc dài"}, headers=h).get_json()["conversation"]["id"]
    with ws_app.test_request_context(f"/api/workspace/conversations/{cid}/stream", method="POST", json={"content": "x"}, headers=h):
        resp = ws.stream_message(cid)
        udir = ws._user_dir()
    it = iter(resp.response)
    next(it)
    if not read_all:
        resp.close()  # đóng tab giữa chừng
    gate.set()
    if read_all:
        assert any("event: final" in chunk for chunk in it)
        c.post(f"/api/workspace/conversations/{cid}/ack", headers=h)  # trình duyệt xác nhận đã nhận
        resp.close()  # any() dừng giữa luồng: không đóng thì request context rò sang test sau
    for _ in range(50):
        if not ws._running_ids(udir):
            break
        time.sleep(0.05)
    time.sleep(0.6)  # quá thời gian chờ xác nhận đã nhận câu trả lời
    return notify.since(udir, 0), cid


def test_background_answer_notifies_when_browser_left(ws_app, monkeypatch):
    notes, cid = _stream(ws_app, monkeypatch, read_all=False)
    assert [n["title"] for n in notes] == ["ZEROXAI đã trả lời xong"] and notes[0]["conv_id"] == cid
    assert "Câu trả lời đầy đủ" in notes[0]["body"]


def test_no_notification_when_browser_received_the_answer(ws_app, monkeypatch):
    notes, _ = _stream(ws_app, monkeypatch, read_all=True)
    assert notes == []
