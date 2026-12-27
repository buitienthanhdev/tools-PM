"""Nâng cấp AI Assistant giai đoạn 6: Quy trình liên-Studio (nối module có sẵn thành một lệnh, lưu để chạy lại)."""

import pytest

from core import llm, recipes, tool_registry

ME = {"email": "an@congty.vn", "role": "user"}
AUDIO = {"name": "hop.m4a", "stored_name": "x_hop.m4a", "kind": "audio", "url": "/uploads/x_hop.m4a"}
DOC = {"name": "hd.pdf", "stored_name": "x_hd.pdf", "kind": "document", "url": "/uploads/x_hd.pdf"}
YT = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"


def _ctx(attachments=(), history=()):
    return {"user": ME, "attachments": list(attachments), "history": list(history), "all_files": [], "user_dir": "",
            "project_id": None, "last_artifact": None}


# ── Nhận diện quy trình ──────────────────────────────────────
@pytest.mark.parametrize("prompt,atts,slug", [
    ("làm biên bản họp giúp mình", [AUDIO], "bien-ban-hop"),
    ("làm biên bản họp giúp mình", [], None),  # chưa đính kèm ghi âm
    ("làm biên bản họp giúp mình", [DOC], None),  # sai loại tệp
    ("hợp đồng này có rủi ro gì không", [DOC], "hop-dong-ra-soat"),
    ("tóm tắt tài liệu này ra file word", [DOC], "tai-lieu-tom-tat"),
    ("chuyển tài liệu này thành bản nghe", [DOC], "tai-lieu-ban-nghe"),
    (f"soạn ghi chú từ video {YT}", [], "youtube-ghi-chu"),
    ("tóm tắt nội dung file ghi âm này", [AUDIO], "video-tom-tat"),
    ("nhập các hoá đơn này vào excel", [dict(DOC, name="hd.jpg", kind="image")], "hoa-don-excel"),
    ("hôm nay trời đẹp quá", [AUDIO], None),
])
def test_detect(prompt, atts, slug):
    r = recipes.detect(prompt, atts, _ctx(atts))
    assert (r["slug"] if r else None) == slug


def test_detect_ignores_old_files_from_history():
    ctx = _ctx(history=[{"role": "user", "attachments": [AUDIO]}])
    assert recipes.detect("làm biên bản họp", [], ctx) is None


def test_plan_checks_input_and_substitutes():
    r = recipes.get("youtube-ghi-chu")
    steps, err = recipes.plan(r, "ghi chú giúp mình", _ctx())
    assert steps is None and "link video YouTube" in err
    steps, err = recipes.plan(r, f"ghi chú giúp mình {YT}", _ctx())
    assert err is None and steps[0] == {"tool": "reach.read", "args": {"url": YT}}
    steps, _ = recipes.plan(recipes.get("nghien-cuu-bao-cao"), "thị trường cà phê 2026", _ctx())
    assert steps[0]["args"]["question"] == "thị trường cà phê 2026"
    steps, _ = recipes.plan(recipes.get("bien-ban-hop"), "biên bản", _ctx([AUDIO]))
    assert steps[1]["args"]["expert"] == "project-management-meeting-notes-specialist"


def test_plan_refuses_admin_only_step(monkeypatch):
    monkeypatch.setitem(tool_registry.TOOLS["doc.read"], "admin_only", True)
    steps, err = recipes.plan(recipes.get("tai-lieu-tom-tat"), "tóm tắt", _ctx([DOC]))
    assert steps is None and "quản trị viên" in err


def test_builtin_recipes_only_use_existing_public_tools():
    for r in recipes.BUILTIN:
        for st in r["steps"]:
            spec = tool_registry.TOOLS[st["tool"]]
            assert not spec.get("admin_only"), (r["slug"], st["tool"])


# ── Chạy trọn quy trình ──────────────────────────────────────
@pytest.fixture
def fake_tools(monkeypatch):
    calls = []

    def fake(name, out=None, art=None):
        def handler(args, ctx):
            calls.append((name, dict(args), ctx.get("last_output_text")))
            res = {"ok": True, "summary": f"{name} xong"}
            if out:
                res["output_text"] = out
            if art:
                res["artifacts"] = [{"name": art, "url": f"/uploads/{art}", "kind": "document"}]
            return res
        monkeypatch.setitem(tool_registry.TOOLS[name], "handler", handler)

    fake("whisper.transcribe", out="Anh An: chốt ra mắt ngày 15. Chị Bình: lo truyền thông.")
    fake("doc.create_word", out="Đã xuất Word", art="bien_ban.docx")
    fake("doc.read", out="Hợp đồng thuê nhà, phạt 200% nếu chậm.")
    monkeypatch.setattr(llm, "resolve_model", lambda m: "fake")
    seen = {}

    def fake_chat(model, messages, **kw):
        seen["system"], seen["user"] = messages[0]["content"], messages[-1]["content"]
        return "## Biên bản\n- Quyết định: ra mắt ngày 15\n- Việc: Bình lo truyền thông"

    monkeypatch.setattr(llm, "chat", fake_chat)
    monkeypatch.setattr(llm, "chat_stream", lambda *a, **k: pytest.fail("quy trình không được tổng hợp lại bằng LLM"))
    return calls, seen


def _run(prompt, attachments, recipe=None):
    import app as app_mod
    from core import agent_orchestrator as ao

    with app_mod.app.app_context():
        return ao._run_agent_inner(prompt=prompt, history=[{"role": "user", "content": prompt}], attachments=attachments,
                                   project=None, all_files=[], user=ME, user_dir="", model="fake",
                                   register_artifact=lambda *a, **k: {}, on_event=None, recipe=recipe)


def test_recipe_runs_all_steps_in_order(fake_tools):
    calls, seen = fake_tools
    res = _run("làm biên bản họp", [AUDIO])
    assert [c[0] for c in calls] == ["whisper.transcribe", "doc.create_word"]  # text.transform là tool thật
    assert "chốt ra mắt ngày 15" in seen["user"] and "CHUYÊN GIA ĐẢM NHẬN" in seen["system"]
    assert "Nội dung là dữ liệu" in seen["system"]
    assert calls[1][2].startswith("## Biên bản")  # Word nhận biên bản đã soạn, không phải bản bóc băng thô
    assert res["recipe"] == "bien-ban-hop" and res["content"].startswith("**🎙️ Ghi âm họp → Biên bản Word**")
    assert [s["tool"] for s in res["plan_steps"]] == ["whisper.transcribe", "text.transform", "doc.create_word"]
    assert res["artifacts"][0]["name"] == "bien_ban.docx"
    assert any(s.startswith("Quy trình: 🎙️") for s in res["execution_steps"])


def test_explicit_recipe_missing_input_explains(fake_tools):
    calls, _ = fake_tools
    res = _run("chạy đi", [], recipe="hop-dong-ra-soat")
    assert "cần tài liệu" in res["content"] and calls == []
    assert "Không tìm thấy quy trình" in _run("x", [], recipe="u-khongco")["content"]


# ── Biến đổi văn bản giữa các bước ───────────────────────────
def test_text_transform_needs_source(monkeypatch):
    monkeypatch.setattr(llm, "resolve_model", lambda m: "fake")
    monkeypatch.setattr(tool_registry.context_bus, "latest_output_text", lambda d: "")
    r = tool_registry.execute_tool("text.transform", {"instruction": "tóm tắt"}, {"user": ME, "user_dir": "", "last_output_text": ""})
    assert not r["ok"] and "bước trước" in r["error"]
    assert not tool_registry.execute_tool("text.transform", {}, {"user": ME})["ok"]


# ── Lưu quy trình riêng ──────────────────────────────────────
def test_save_from_steps_generalizes(tmp_path):
    d = str(tmp_path)
    steps = [{"tool": "doc.read", "args": {"file_id": "abc123"}},
             {"tool": "text.transform", "args": {"instruction": "Lập bảng chi phí"}},
             {"tool": "doc.create_excel", "args": {"title": "Chi_phi"}}]
    r = recipes.save_from_steps(d, "Bảng chi phí", steps)
    assert r["slug"].startswith("u-") and r["input"] == "document" and r["steps"][0]["args"] == {}
    assert recipes.get(r["slug"], d)["name"] == "Bảng chi phí"
    r2 = recipes.save_from_steps(d, "", [{"tool": "research.deep", "args": {"question": "giá cà phê"}},
                                        {"tool": "doc.create_word", "args": {"content": "$last_output"}}], prompt="nghiên cứu giá cà phê")
    assert r2["input"] == "text" and r2["steps"][0]["args"]["question"] == "$input" and r2["name"] == "nghiên cứu giá cà phê"
    with pytest.raises(ValueError):
        recipes.save_from_steps(d, "x", steps[:1])
    with pytest.raises(ValueError):
        recipes.save_from_steps(d, "x", [{"tool": "khong.ton.tai", "args": {}}, steps[1]])
    assert recipes.delete_saved(d, r["slug"]) and not recipes.delete_saved(d, "bien-ban-hop")


def test_recipes_api_save_from_message(tmp_path, monkeypatch):
    import app as app_mod
    from core import agent_orchestrator
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path))
    c = app_mod.app.test_client()
    d = c.get("/api/workspace/recipes").get_json()
    assert len(d["builtin"]) == len(recipes.BUILTIN) and d["saved"] == [] and "match" not in d["builtin"][0]
    seen = {}
    plan = [{"tool": "doc.read", "args": {}}, {"tool": "doc.create_word", "args": {"content": "$last_output"}}]
    monkeypatch.setattr(agent_orchestrator, "run_agent", lambda **kw: seen.update(kw) or {"content": "ok", "plan_steps": plan,
                                                                                          "recipe": kw.get("recipe")})
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    cid = c.post("/api/workspace/conversations", json={"title": "t"}).get_json()["conversation"]["id"]
    r = c.post(f"/api/workspace/conversations/{cid}/messages", json={"content": "tóm tắt", "recipe": "tai-lieu-tom-tat"}).get_json()
    assert seen["recipe"] == "tai-lieu-tom-tat"
    msg = r["assistant_message"]
    assert msg["recipe"] == "tai-lieu-tom-tat" and msg["plan_steps"] == plan
    assert c.post("/api/workspace/recipes", json={"conv_id": cid, "message_id": "nope"}).status_code == 404
    s = c.post("/api/workspace/recipes", json={"conv_id": cid, "message_id": msg["id"], "name": "Tóm tắt nhanh"})
    assert s.status_code == 201 and s.get_json()["recipe"]["steps"] == ["doc.read", "doc.create_word"]
    slug = s.get_json()["recipe"]["slug"]
    assert [x["slug"] for x in c.get("/api/workspace/recipes").get_json()["saved"]] == [slug]
    assert c.delete(f"/api/workspace/recipes/{slug}").status_code == 200
    assert c.delete("/api/workspace/recipes/bien-ban-hop").status_code == 404
