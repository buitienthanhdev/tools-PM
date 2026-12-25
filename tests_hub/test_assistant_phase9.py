"""Nâng cấp AI Assistant giai đoạn 9: đọc tài liệu scan & ảnh (OCR vào kho), mục tiêu dài hạn."""

import json
import os
from datetime import date, datetime, timedelta

import pytest

from core import goals, knowledge, llm, tool_registry


@pytest.fixture
def kb(tmp_path, monkeypatch):
    from core import jobs

    up, udir = tmp_path / "up", tmp_path / "ws"
    up.mkdir()
    udir.mkdir()
    monkeypatch.setattr(jobs, "UPLOAD_DIR", up)
    monkeypatch.setattr(knowledge, "_can_embed", lambda: False)
    knowledge._cache.clear()
    files = []

    def add(name, maker, source="Upload"):
        stored = f"ws_{len(files)}_{name}"
        maker(str(up / stored))
        files.insert(0, {"id": f"f{len(files)}", "name": name, "stored_name": stored, "url": f"/uploads/{stored}", "source": source})
        with open(udir / "files.json", "w", encoding="utf-8") as f:
            json.dump(files, f, ensure_ascii=False)
        return files[0]

    add.udir, add.files = str(udir), files
    return add


def _png(fp):
    from PIL import Image

    Image.new("RGB", (300, 120), "white").save(fp)


def _scan_pdf(fp):
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz
    doc = fitz.open()
    pg = doc.new_page()
    pg.insert_text((72, 72), "Trang mot co chu day du de khong can OCR, noi dung hop dong mua ban", fontname="helv")
    pg2 = doc.new_page()  # trang 2: chỉ có ảnh (bản scan)
    pix = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, 200, 80), 0)
    pix.clear_with(255)
    pg2.insert_image(fitz.Rect(72, 72, 272, 152), pixmap=pix)
    doc.save(fp)


def test_ocr_runs_only_in_background_and_cites_scan_page(kb, monkeypatch):
    calls = []

    def fake_ocr(img):
        calls.append(img.shape)
        return "HOÁ ĐƠN GTGT số 0012345\nTổng tiền thanh toán 8.800.000 đồng"

    monkeypatch.setattr(knowledge, "_ocr_image", fake_ocr)
    monkeypatch.setattr(knowledge, "kick", lambda d: None)
    kb("hop_dong.pdf", _scan_pdf)
    kb("hoa_don.png", _png)
    kb("anh_ve.png", _png, source="Image Studio")  # ảnh ZEROXAI tự vẽ: không OCR
    st = knowledge.sync(kb.udir, budget=5)  # người dùng đang chờ → chưa OCR
    assert calls == [] and st["pending"] == 2
    idx = knowledge.load_index(kb.udir)
    assert idx["files"]["f0"]["ocr_pages"] == [2] and idx["files"]["f1"]["status"] == "ocr_pending" and "f2" not in idx["files"]
    knowledge.sync(kb.udir)  # luồng nền
    assert len(calls) == 2 and all(len(s) == 3 for s in calls)
    idx = knowledge.load_index(kb.udir)
    assert idx["files"]["f0"]["ocr"] == "done" and [c["loc"] for c in idx["chunks"]["f0"]] == ["trang 1", "trang 2 (scan)"]
    knowledge.sync(kb.udir)
    assert len(calls) == 2  # không OCR lại tệp đã đọc
    hits = knowledge.search(kb.udir, "tổng tiền hoá đơn GTGT", index=False)
    assert {h["loc"] for h in hits} >= {"trang 2 (scan)", "ảnh (OCR)"}
    pdf_hit = next(h for h in hits if h["loc"] == "trang 2 (scan)")
    assert pdf_hit["url"].endswith("#page=2")
    s = tool_registry.execute_tool("kb.ask", {"question": "kho tài liệu của tôi có gì", "operation": "status"},
                                   {"user": None, "user_dir": kb.udir, "all_files": kb.files})["output_text"]
    assert "OCR" in s and "2/2 nguồn" in s


def test_ocr_failure_is_recorded_not_retried_forever(kb, monkeypatch):
    monkeypatch.setattr(knowledge, "_ocr_image", lambda img: (_ for _ in ()).throw(RuntimeError("GPU hỏng")))
    kb("hoa_don.png", _png)
    knowledge.sync(kb.udir)
    assert knowledge.load_index(kb.udir)["files"]["f0"]["ocr"] == "error"
    assert knowledge.sync(kb.udir, budget=5)["pending"] == 0


def test_ocr_disabled_skips_images(kb, monkeypatch):
    monkeypatch.setenv("PM_KB_OCR", "0")
    kb("hoa_don.png", _png)
    assert knowledge.sync(kb.udir)["total"] == 0


def test_group_lines_reading_order():
    res = [([[100, 10], [150, 10], [150, 30], [100, 30]], "Số", 0.9),
           ([[10, 12], [90, 12], [90, 30], [10, 30]], "Hoá đơn", 0.9),
           ([[10, 50], [90, 50], [90, 70], [10, 70]], "Tổng", 0.9)]
    assert knowledge._group_lines(res) == "Hoá đơn Số\nTổng"


# ── 9B: Mục tiêu dài hạn ─────────────────────────────────────
ME = {"email": "an@congty.vn", "role": "user", "id": "u1"}
PLAN = {"title": "Ra mắt sơn chống thấm", "steps": [
    {"title": "Nghiên cứu đối thủ", "detail": "So sánh 5 hãng", "kind": "auto", "day": 2},
    {"title": "Gặp nhà phân phối", "detail": "Chốt chiết khấu", "kind": "human", "day": 5},
    {"title": "Soạn kế hoạch truyền thông", "detail": "Kênh, ngân sách", "kind": "auto", "day": 10},
    {"title": "", "kind": "auto"},  # bước rỗng bị bỏ
]}


@pytest.fixture
def plan(monkeypatch):
    seen = []
    monkeypatch.setattr(llm, "chat_json", lambda model, msgs, **k: seen.append(msgs) or json.loads(json.dumps(PLAN)))
    monkeypatch.setattr(llm, "resolve_model", lambda m: "fake")
    return seen


@pytest.mark.parametrize("text,want", [
    ("trước 1/3/2027", date(2027, 3, 1)), ("trong 2 tuần", date(2026, 12, 25) + timedelta(days=14)),
    ("cuối tháng 2", date(2027, 2, 28)), ("ngày 5/1", date(2027, 1, 5)), ("sớm nhất có thể", None),
])
def test_parse_date(text, want):
    assert goals._parse_date(text, today=date(2026, 12, 25)) == want


@pytest.mark.parametrize("text,want", [
    ("mục tiêu: ra mắt sơn mới trước 1/3", "create"),
    ("đặt mục tiêu dài hạn tăng 1000 follower fanpage trong 2 tháng", "create"),
    ("tiến độ mục tiêu ra mắt sơn", "list"),
    ("các mục tiêu của tôi", "list"),
    ("mục tiêu ra mắt sơn tới đâu rồi", "list"),
    ("xong bước 2", "done_step"),
    ("tôi đã hoàn thành bước 3 của mục tiêu ra mắt sơn", "done_step"),
    ("làm bước tiếp theo của mục tiêu", "run"),
    ("tạm dừng mục tiêu ra mắt sơn", "pause"),
    ("xoá mục tiêu ra mắt sơn", "delete"),
    ("mục tiêu doanh số quý 3 nên đặt bao nhiêu", None),
    ("mục tiêu của marketing là gì", None),
])
def test_goal_intent(text, want):
    got = goals.intent(text)
    assert (got[0] if got else None) == want


def test_create_plan_and_progress(tmp_path, plan):
    udir = str(tmp_path)
    g = goals.create(udir, "Ra mắt dòng sơn chống thấm mới cho thị trường miền Nam", ME["email"], deadline="2027-03-01")
    assert g["title"] == "Ra mắt sơn chống thấm" and [s["n"] for s in g["steps"]] == [1, 2, 3]
    assert [s["kind"] for s in g["steps"]] == ["auto", "human", "auto"] and g["steps"][0]["due"] == (date.today() + timedelta(days=2)).isoformat()
    assert "Hạn chót: 01/03/2027" in plan[0][1]["content"]
    assert goals.next_auto_step(g)["n"] == 1
    goals.mark_step(udir, g["id"], 1)
    g = goals.get(udir, g["id"])
    assert goals.next_auto_step(g)["n"] == 3  # bước người dùng không chặn bước tự động sau nó
    goals.mark_step(udir, g["id"], 2)
    goals.mark_step(udir, g["id"], g["steps"][2]["id"])
    assert goals.get(udir, g["id"])["status"] == "done"
    goals.mark_step(udir, g["id"], 3, done=False)
    assert goals.get(udir, g["id"])["status"] == "active"
    with pytest.raises(ValueError):
        goals.create(udir, "ngắn", ME["email"])


def test_bad_plan_is_rejected(tmp_path, monkeypatch):
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: {"steps": [{"title": "Một bước"}]})
    with pytest.raises(ValueError):
        goals.create(str(tmp_path), "Ra mắt dòng sơn chống thấm mới", ME["email"], model="fake")


def _fake_app():
    import app as app_mod

    return app_mod.app


def test_run_step_writes_conversation_and_notifies(tmp_path, plan, monkeypatch):
    from core import agent_orchestrator, notify

    udir = str(tmp_path)
    g = goals.create(udir, "Ra mắt dòng sơn chống thấm mới cho thị trường miền Nam", ME["email"])
    prompts, notes = [], []
    monkeypatch.setattr(agent_orchestrator, "run_agent", lambda **kw: prompts.append(kw["prompt"]) or {
        "content": "## So sánh\nBảng 5 hãng…\n\nKết quả: đã so sánh giá và tính năng của 5 hãng sơn.", "execution_steps": []})
    monkeypatch.setattr(notify, "add", lambda d, title, body, **k: notes.append(title))
    from routes import workspace as ws

    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    r = goals.run_step(_fake_app(), udir, g["id"])
    assert r["ok"] and r["status"] == "done" and r["progress"] == [1, 3]
    assert "BƯỚC CẦN LÀM BÂY GIỜ — Bước 1: Nghiên cứu đối thủ" in prompts[0] and "(người dùng tự làm)" in prompts[0]
    g = goals.get(udir, g["id"])
    assert g["steps"][0]["result"] == "đã so sánh giá và tính năng của 5 hãng sơn." and g["runs"] == {date.today().isoformat(): 1}
    conv = next(c for c in json.load(open(os.path.join(udir, "conversations.json"), encoding="utf-8")) if c["id"] == g["conv_id"])
    assert conv["title"] == "[Mục tiêu] Ra mắt sơn chống thấm" and [m["role"] for m in conv["messages"]] == ["user", "assistant"]
    assert notes == ["🎯 Ra mắt sơn chống thấm: xong bước 1 (1/3)"]
    # bước 2 là việc người dùng
    assert "việc bạn tự làm" in goals.run_step(_fake_app(), udir, g["id"], step_ref=2)["error"]
    # bước 3 cần duyệt → chờ, rồi đọc quyết định trong cuộc trò chuyện
    monkeypatch.setattr(agent_orchestrator, "run_agent", lambda **kw: {"content": "⚠️ Cần bạn duyệt", "approval": {"id": "ap1", "status": "pending"}})
    r = goals.run_step(_fake_app(), udir, g["id"])
    assert r["status"] == "needs_approval" and goals.next_auto_step(goals.get(udir, g["id"])) is None
    convs = json.load(open(os.path.join(udir, "conversations.json"), encoding="utf-8"))
    for c in convs:
        for m in c["messages"]:
            if m.get("approval"):
                m["approval"]["status"] = "approved"
    json.dump(convs, open(os.path.join(udir, "conversations.json"), "w", encoding="utf-8"))
    goals._sync_approvals(udir, goals.get(udir, g["id"]))
    assert goals.get(udir, g["id"])["steps"][2]["status"] == "done"


def test_step_without_data_is_blocked_not_done(tmp_path, plan, monkeypatch):
    from core import agent_orchestrator, notify
    from routes import workspace as ws

    udir = str(tmp_path)
    g = goals.create(udir, "Ra mắt dòng sơn chống thấm mới cho thị trường miền Nam", ME["email"])
    notes = []
    monkeypatch.setattr(notify, "add", lambda d, title, body, **k: notes.append(title))
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    monkeypatch.setattr(agent_orchestrator, "run_agent", lambda **kw: {"content": "Không tìm được số liệu.\n\n**Chưa xong:** cần bảng giá đối thủ."})
    r = goals.run_step(_fake_app(), udir, g["id"])
    st = goals.get(udir, g["id"])["steps"][0]
    assert r["status"] == "blocked" and st["status"] == "blocked" and st["result"] == "cần bảng giá đối thủ."
    assert goals.next_auto_step(goals.get(udir, g["id"]))["n"] == 3 and "cần bạn bổ sung" in notes[0]
    assert goals.progress(goals.get(udir, g["id"])) == (0, 3)


def test_tick_window_daily_cap_reminders_and_accounts(tmp_path, plan, monkeypatch):
    from core import notify

    udir = str(tmp_path)
    g = goals.create(udir, "Ra mắt dòng sơn chống thấm mới cho thị trường miền Nam", ME["email"])
    guest = goals.create(udir, "Mục tiêu của khách không đăng ký tài khoản", "open@sonxit.io.vn")
    started, notes = [], []
    monkeypatch.setattr(goals.threading, "Thread", lambda target, args, **k: type("T", (), {"start": lambda self: started.append(args[2])})())
    monkeypatch.setattr(notify, "add", lambda d, title, body, **k: notes.append(title))
    now = datetime.now().replace(hour=7)
    assert goals.tick(None, udir, now) == []  # ngoài khung giờ
    now = now.replace(hour=10)
    assert goals.tick(None, udir, now) == [g["id"]] and guest["id"] not in started
    goals._edit(udir, g["id"], lambda x: x.update(runs={now.date().isoformat(): 1}))
    assert goals.tick(None, udir, now) == []  # đã làm đủ bước hôm nay
    # bước người dùng tới hạn → nhắc một lần/ngày
    later = now + timedelta(days=6)
    goals.tick(None, udir, later)
    goals.tick(None, udir, later)
    assert notes.count("🎯 Đến hạn: Gặp nhà phân phối") == 1


def test_goal_tool_guest_governance_and_briefing(tmp_path, plan, monkeypatch):
    from core import briefing

    udir = str(tmp_path)
    ctx = {"user": {"email": "open@sonxit.io.vn"}, "user_dir": udir}
    r = tool_registry.execute_tool("goal.manage", {"request": "mục tiêu: ra mắt sơn mới trước 1/3", "operation": "create"}, ctx)
    assert not r["ok"] and "đăng nhập" in r["error"]
    ctx["user"] = ME
    r = tool_registry.execute_tool("goal.manage", {"request": "mục tiêu: ra mắt dòng sơn chống thấm mới trước 1/3", "operation": "create"}, ctx)
    assert r["ok"] and "🤖" in r["output_text"] and "👤" in r["output_text"]
    gid = goals.list_goals(udir)[0]["id"]
    r = tool_registry.execute_tool("goal.manage", {"request": "xong bước 2", "operation": "done_step", "step": 2}, ctx)
    assert r["ok"] and goals.get(udir, gid)["steps"][1]["status"] == "done"
    assert "1/3 bước" in tool_registry.execute_tool("goal.manage", {"request": "các mục tiêu của tôi", "operation": "list"}, ctx)["output_text"]
    r = tool_registry.execute_tool("goal.manage", {"request": "xoá mục tiêu ra mắt sơn", "operation": "delete", "name": "ra mắt sơn"}, ctx)
    assert r.get("needs_approval") and goals.get(udir, gid)
    r = tool_registry.execute_tool("goal.manage", {"request": "xoá mục tiêu ra mắt sơn"}, ctx)  # không ghi rõ thao tác → không xoá
    assert not r["ok"] and goals.get(udir, gid)
    assert "### 🎯 Mục tiêu dài hạn" in briefing.build(udir) and "Ra mắt sơn chống thấm" in briefing.build(udir)


def test_goal_api(tmp_path, plan, monkeypatch):
    import app as app_mod
    from core import auth
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path / "ws"))
    c = app_mod.app.test_client()
    assert c.post("/api/workspace/goals", json={"request": "ra mắt dòng sơn chống thấm mới"}).status_code == 403
    monkeypatch.setattr(auth, "current_user", lambda: ME)
    r = c.post("/api/workspace/goals", json={"request": "mục tiêu: ra mắt dòng sơn chống thấm mới", "deadline": "2027-03-01"})
    assert r.status_code == 201
    g = r.get_json()["goal"]
    assert g["deadline"] == "2027-03-01" and g["progress"] == [0, 3] and "user_email" not in g
    sid = g["steps"][1]["id"]
    assert c.post(f"/api/workspace/goals/{g['id']}/steps/{sid}", json={"done": True}).get_json()["goal"]["progress"] == [1, 3]
    assert c.patch(f"/api/workspace/goals/{g['id']}", json={"status": "paused"}).get_json()["goal"]["status"] == "paused"
    assert c.patch(f"/api/workspace/goals/{g['id']}", json={"status": "hack"}).status_code == 400
    ran = []
    monkeypatch.setattr(goals, "run_step", lambda *a: ran.append(a))
    r = c.post(f"/api/workspace/goals/{g['id']}/run")
    assert r.status_code == 202 and r.get_json()["step"] == 1
    assert len(c.get("/api/workspace/goals").get_json()["goals"]) == 1
    assert c.delete(f"/api/workspace/goals/{g['id']}").status_code == 200
    assert c.delete(f"/api/workspace/goals/{g['id']}").status_code == 404
