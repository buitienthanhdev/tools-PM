"""Nâng cấp AI Assistant giai đoạn 2: trí nhớ theo nghĩa, tự ghi nhớ, nhớ lại hội thoại cũ, hẹn lịch từ chat, chạy nền."""

import json
import threading
import time

import numpy as np
import pytest

from core import auth, automation_runner, llm, memory_store, tool_registry

ME = {"email": "an@congty.vn", "role": "user"}
GUEST = {"email": auth.OPEN_USER_EMAIL, "role": "user"}


# ── Trí nhớ theo nghĩa ────────────────────────────────────────
def test_semantic_recall_beats_recency_and_caches_vectors(tmp_path, monkeypatch):
    monkeypatch.setenv("PM_MEMORY_SEMANTIC", "1")
    calls = []

    def fake_embed(model, texts, **kw):
        calls.append(list(texts))
        return np.array([[1.0, 0.0] if ("kế toán" in t or "nghề" in t) else [0.0, 1.0] for t in texts])

    monkeypatch.setattr(llm, "status", lambda m: {"ok": True})
    monkeypatch.setattr(llm, "embed", fake_embed)
    d = str(tmp_path)
    memory_store.add_memory(d, "Làm kế toán tại công ty ABC")
    memory_store.add_memory(d, "Con mèo tên Mướp")  # mới hơn nhưng không liên quan
    assert memory_store.search_memories(d, "nghề nghiệp hiện tại", limit=1)[0]["text"] == "Làm kế toán tại công ty ABC"
    assert sorted(calls[0]) == ["Con mèo tên Mướp", "Làm kế toán tại công ty ABC"]
    calls.clear()
    memory_store.search_memories(d, "nghề nghiệp hiện tại")
    assert calls == [["nghề nghiệp hiện tại"]]  # ký ức không đổi: chỉ vector hoá câu hỏi


def test_semantic_falls_back_to_keywords_when_ollama_down(tmp_path, monkeypatch):
    monkeypatch.setenv("PM_MEMORY_SEMANTIC", "1")
    monkeypatch.setattr(llm, "status", lambda m: {"ok": False})
    d = str(tmp_path)
    memory_store.add_memory(d, "Mã số thuế công ty là 0312345678")
    memory_store.add_memory(d, "Thích giao diện màu tối")
    assert memory_store.search_memories(d, "mã số thuế", limit=1)[0]["text"].startswith("Mã số thuế")


# ── Tự rút trích ký ức ────────────────────────────────────────
def test_extract_facts_adds_replaces_and_drops_secrets(tmp_path, monkeypatch):
    d = str(tmp_path)
    old = memory_store.add_memory(d, "Người dùng làm việc tại công ty ABC", category="profile")
    monkeypatch.setattr(llm, "resolve_model", lambda m: "small")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: {"facts": [
        {"text": "Người dùng làm việc tại công ty XYZ", "category": "profile", "replaces": old["id"]},
        {"text": "Người dùng thích câu trả lời ngắn gọn", "category": "preference", "replaces": ""},
        {"text": "Mật khẩu email của người dùng là abc123", "category": "other", "replaces": ""},
    ]})
    saved = memory_store.extract_facts(d, "Tôi vừa chuyển sang công ty XYZ, trả lời ngắn gọn thôi nhé", ME)
    texts = [m["text"] for m in memory_store.list_memories(d)]
    assert len(saved) == 2
    assert "Người dùng làm việc tại công ty XYZ" in texts and "Người dùng làm việc tại công ty ABC" not in texts
    assert "Người dùng thích câu trả lời ngắn gọn" in texts
    assert not any("Mật khẩu" in t for t in texts)
    assert next(m for m in memory_store.list_memories(d) if "XYZ" in m["text"])["id"] == old["id"]


def test_extract_skips_guests_questions_and_impersonal_text(tmp_path, monkeypatch):
    called = []
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: called.append(1) or {"facts": []})
    d = str(tmp_path)
    assert memory_store.extract_facts(d, "Tôi tên là An, làm kế toán", GUEST) == []  # khách mở dùng chung
    assert memory_store.extract_facts(d, "Thủ đô của Pháp là gì?", ME) == []  # không có ngôi thứ nhất
    assert memory_store.extract_facts(d, "là gì vậy tôi không hiểu", ME) == []
    assert called == []
    assert memory_store.extract_async(d, "Tôi tên là An", GUEST) is None


# ── Nhớ lại hội thoại cũ ──────────────────────────────────────
def _write_convs(d, convs):
    with open(f"{d}/conversations.json", "w", encoding="utf-8") as f:
        json.dump(convs, f, ensure_ascii=False)


def test_recall_finds_old_conversation_by_keywords(tmp_path):
    d = str(tmp_path)
    _write_convs(d, [
        {"id": "c1", "title": "Hợp đồng thuê nhà", "messages": [
            {"role": "user", "content": "Soạn giúp hợp đồng thuê nhà 12 tháng, cọc 2 tháng", "created_at": 1},
            {"role": "assistant", "content": "Đây là mẫu hợp đồng thuê nhà...", "created_at": 2}]},
        {"id": "c2", "title": "Giá vàng", "messages": [
            {"role": "user", "content": "Giá vàng SJC hôm nay", "created_at": 3},
            {"role": "assistant", "content": "Khoảng 120 triệu/lượng", "created_at": 4}]},
    ])
    hits = memory_store.search_conversations(d, "lần trước mình bàn về hợp đồng thuê nhà thế nào")
    assert hits[0]["conversation_id"] == "c1" and "cọc 2 tháng" in hits[0]["question"]
    assert "mẫu hợp đồng" in hits[0]["answer"]
    r = tool_registry._tool_memory_recall_chats({"query": "hợp đồng thuê nhà"}, {"user_dir": d, "user": ME, "prompt": "x"})
    assert r["ok"] and "Hợp đồng thuê nhà" in r["output_text"]
    r = tool_registry._tool_memory_recall_chats({"query": "hợp đồng"}, {"user_dir": d, "user": GUEST, "prompt": "x"})
    assert not r["ok"]


def test_memory_forget(tmp_path):
    d = str(tmp_path)
    memory_store.add_memory(d, "Thích giao diện màu tối")
    memory_store.add_memory(d, "Báo cáo tuần gửi chiều thứ Sáu")
    r = tool_registry._tool_memory_manage({"operation": "forget", "query": "giao diện màu tối"}, {"user_dir": d})
    assert r["ok"] and [m["text"] for m in memory_store.list_memories(d)] == ["Báo cáo tuần gửi chiều thứ Sáu"]
    assert not tool_registry._tool_memory_manage({"operation": "forget", "query": "xe máy"}, {"user_dir": d})["ok"]


# ── Hẹn lịch từ khung chat ────────────────────────────────────
@pytest.mark.parametrize("text,kind,when,task", [
    ("mỗi sáng 8h tóm tắt tin tức giá vàng cho tôi", "daily", "08:00", "tóm tắt tin tức giá vàng cho tôi"),
    ("hãy đặt lịch hằng ngày lúc 20:30 báo cáo tỷ giá USD", "daily", "20:30", "báo cáo tỷ giá USD"),
    ("7 giờ tối mỗi ngày nhắc tôi tổng kết công việc", "daily", "19:00", "tổng kết công việc"),
    ("nhắc tôi mỗi tối đọc sách", "daily", "20:00", "đọc sách"),
    ("mỗi 30 phút kiểm tra giá bitcoin", "interval", 30, "kiểm tra giá bitcoin"),
    ("mỗi 2 tiếng tóm tắt tin", "interval", 120, "tóm tắt tin"),
    ("mỗi 5 phút ping", "interval", 15, "ping"),  # tối thiểu 15 phút để không chiếm GPU
])
def test_parse_schedule(text, kind, when, task):
    r = automation_runner.parse_schedule(text)
    assert r["schedule_type"] == kind and r["task"] == task
    assert (r["time_hhmm"] if kind == "daily" else r["interval_minutes"]) == when


def test_parse_schedule_rejects_weekly_and_empty_task():
    assert "tuần" in automation_runner.parse_schedule("mỗi tuần gửi báo cáo")["error"]
    assert "error" in automation_runner.parse_schedule("mỗi ngày")


def test_schedule_tool_creates_automation_for_signed_in_user_only(tmp_path):
    d = str(tmp_path)
    ctx = {"user_dir": d, "user": ME, "prompt": "mỗi sáng 8h tóm tắt tin tức giá vàng", "project_id": None}
    r = tool_registry._tool_automation_schedule({"request": ctx["prompt"]}, ctx)
    assert r["ok"] and "08:00" in r["output_text"]
    a = automation_runner.list_automations(d)[0]
    assert (a["prompt"], a["schedule_type"], a["time_hhmm"], a["user_email"]) == ("tóm tắt tin tức giá vàng", "daily", "08:00", ME["email"])
    r = tool_registry._tool_automation_schedule({"request": ctx["prompt"]}, {**ctx, "user": GUEST})
    assert not r["ok"] and len(automation_runner.list_automations(d)) == 1


@pytest.mark.parametrize("text,expected", [
    ("mỗi sáng 8h tóm tắt tin tức giá vàng cho tôi", True),
    ("nhắc tôi mỗi tối đọc sách", True),
    ("7 giờ tối mỗi ngày nhắc tôi tổng kết", True),
    ("mỗi ngày tôi uống 2 lít nước, một tháng bao nhiêu lít", False),
    ("hàng ngày tôi đi làm 8 tiếng", False),
    ("mỗi giờ sản xuất 100 sản phẩm thì 1 ca bao nhiêu", False),
    ("lên lịch học cho con", False),
])
def test_schedule_fast_path_is_strict(text, expected):
    import app as app_mod
    from core import agent_orchestrator as ao

    with app_mod.app.app_context():
        plan = ao._detect_fast_plan(text, [], {"user": ME, "attachments": [], "all_files": []}) or []
    assert (plan[:1] == [{"tool": "automation.schedule", "args": {"request": text}}]) is expected


def test_recall_fast_path():
    import app as app_mod
    from core import agent_orchestrator as ao

    with app_mod.app.app_context():
        plan = ao._detect_fast_plan("hôm qua mình đã hỏi bạn về hợp đồng thuê nhà, nhắc lại giúp", [], {"user": ME, "attachments": [], "all_files": []})
        other = ao._detect_fast_plan("giá vàng hôm qua bao nhiêu", [], {"user": ME, "attachments": [], "all_files": []}) or []
    assert plan[0]["tool"] == "memory.recall_chats"
    assert not any(s["tool"] == "memory.recall_chats" for s in other)


def test_scheduled_run_uses_owner_identity_not_admin(tmp_path, monkeypatch):
    import app as app_mod
    from core import agent_orchestrator
    from routes import workspace as ws

    seen = {}
    monkeypatch.setattr(agent_orchestrator, "run_agent", lambda **kw: seen.update(kw) or {"content": "xong"})
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    d = str(tmp_path)
    a = automation_runner.create_automation(d, name="t", prompt="tóm tắt tin", user_email="khach-la@x.vn")
    automation_runner.run_automation_now(app_mod.app, d, a["id"])
    assert seen["user"]["email"] == "khach-la@x.vn" and seen["user"]["role"] == "user"
    assert not tool_registry.is_admin_user(seen["user"])


# ── Chạy nền: đóng trang không huỷ lượt trả lời ───────────────
def test_stream_keeps_running_after_disconnect_and_cancel_endpoint(tmp_path, monkeypatch):
    import app as app_mod
    from core import agent_orchestrator
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path))
    started = threading.Event()

    def slow_agent(**kw):
        kw["on_event"]("step", {"label": "đang làm"})
        started.set()
        kw["cancel_event"].wait(5)
        return {"content": "đã dừng" if kw["cancel_event"].is_set() else "xong"}

    monkeypatch.setattr(agent_orchestrator, "run_agent", slow_agent)
    c = app_mod.app.test_client()
    h = {"X-Agent-Id": "phase2-test-bot"}
    cid = c.post("/api/workspace/conversations", json={}, headers=h).get_json()["conversation"]["id"]
    with app_mod.app.test_request_context(f"/api/workspace/conversations/{cid}/stream", method="POST",
                                          json={"content": "việc dài"}, headers=h):
        resp = ws.stream_message(cid)
    it = iter(resp.response)
    assert "event: step" in next(it)  # trình duyệt nhận sự kiện đầu tiên…
    assert started.wait(3)
    resp.close()  # …rồi đóng tab
    time.sleep(0.2)
    lst = c.get("/api/workspace/conversations", headers=h).get_json()
    assert lst["running"] == [cid]
    assert c.post(f"/api/workspace/conversations/{cid}/messages", json={"content": "x"}, headers=h).status_code == 409
    assert c.post(f"/api/workspace/conversations/{cid}/cancel", headers=h).get_json()["was_running"] is True
    for _ in range(50):
        lst = c.get("/api/workspace/conversations", headers=h).get_json()
        if not lst["running"]:
            break
        time.sleep(0.1)
    assert lst["running"] == []
    msgs = lst["conversations"][0]["messages"]
    assert msgs[-1]["role"] == "assistant" and msgs[-1]["content"] == "đã dừng"
