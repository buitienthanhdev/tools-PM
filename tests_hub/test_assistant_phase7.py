"""Nâng cấp AI Assistant giai đoạn 7: Model Gateway, Governance L0–L3, Bản tin chủ động, Bộ đo năng lực."""

import json
import os
from datetime import datetime

import pytest

from core import briefing, config, evals, gateway, governance, llm, tool_registry

ME = {"email": "an@congty.vn", "role": "user", "id": "u1"}


@pytest.fixture
def gw(tmp_path, monkeypatch):
    """Cấu hình gateway trong data/config.json tạm; trả hàm đặt cấu hình."""
    old = config.CONFIG_PATH
    monkeypatch.setattr(config, "CONFIG_PATH", str(tmp_path / "config.json"))
    monkeypatch.setattr(gateway, "tokens_today", lambda: 0)

    def set_cfg(**g):
        base = {"mode": "hybrid", "cloud_model": "cloud:oai/gpt-x",
                "providers": {"oai": {"kind": "openai", "api_key": "sk-test-123456789"},
                              "ant": {"kind": "anthropic", "api_key": "ak-test-987654321"}}}
        base.update(g)
        with open(config.CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump({"gateway": base}, f)
        config.reload()

    yield set_cfg
    config.CONFIG_PATH = old
    config.reload()


class FakeResp:
    def __init__(self, status=200, data=None, lines=None):
        self.status_code, self._data, self._lines, self.text = status, data or {}, lines or [], json.dumps(data or {})

    def json(self):
        return self._data

    def iter_lines(self, decode_unicode=True):
        yield from self._lines

    def close(self):
        pass


# ── Model Gateway ────────────────────────────────────────────
def test_local_mode_never_touches_cloud(gw):
    gw(mode="local")
    assert gateway.route("qwen4:35b-a3b", [{"role": "user", "content": "x" * 99999}]) == "qwen4:35b-a3b"
    assert gateway.backup("qwen4:35b-a3b") is None
    gw(providers={})
    assert not gateway.available("cloud:oai/gpt-x")[0] and gateway.cloud_model() is None


def test_openai_call_converts_images_and_json_and_records_tokens(gw, monkeypatch):
    gw()
    sent = {}

    def post(url, headers=None, json=None, timeout=None, stream=False):
        sent.update(url=url, headers=headers, body=json)
        return FakeResp(data={"choices": [{"message": {"content": "{\"ok\": 1}"}, "finish_reason": "stop"}],
                              "usage": {"prompt_tokens": 12, "completion_tokens": 3}})

    monkeypatch.setattr(gateway.requests, "post", post)
    noted = []
    monkeypatch.setattr(gateway.llm_usage, "note_tokens", noted.append)
    out = llm.chat_json("cloud:oai/gpt-x", [{"role": "system", "content": "json"},
                                            {"role": "user", "content": "đọc ảnh", "images": ["QUJD"]}])
    assert out == {"ok": 1}
    assert sent["url"] == "https://api.openai.com/v1/chat/completions" and sent["headers"]["Authorization"] == "Bearer sk-test-123456789"
    assert sent["body"]["response_format"] == {"type": "json_object"} and sent["body"]["model"] == "gpt-x"
    assert sent["body"]["messages"][1]["content"][1]["image_url"]["url"] == "data:image/jpeg;base64,QUJD"
    assert noted == [{"prompt_eval_count": 12, "eval_count": 3}]


def test_anthropic_stream_merges_roles_and_extracts_system(gw, monkeypatch):
    gw(mode="cloud", cloud_model="cloud:ant/claude-x")
    sent = {}
    lines = ['event: message_start', 'data: {"type":"message_start","message":{"usage":{"input_tokens":20}}}',
             'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Xin "}}',
             'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"chào"}}',
             'data: {"type":"message_delta","usage":{"output_tokens":4}}']

    def post(url, headers=None, json=None, timeout=None, stream=False):
        sent.update(url=url, headers=headers, body=json, stream=stream)
        return FakeResp(lines=lines)

    monkeypatch.setattr(gateway.requests, "post", post)
    pieces = []
    msgs = [{"role": "system", "content": "Bạn là ZEROXAI"}, {"role": "user", "content": "a"}, {"role": "user", "content": "b"}]
    assert llm.chat_stream("qwen-local", msgs, on_token=pieces.append) == "Xin chào"  # mode cloud: local → cloud
    assert pieces == ["Xin ", "chào"] and sent["stream"] and sent["url"].endswith("/v1/messages")
    assert sent["body"]["system"] == "Bạn là ZEROXAI" and len(sent["body"]["messages"]) == 1
    assert sent["headers"]["x-api-key"] == "ak-test-987654321"


def test_hybrid_routes_heavy_or_failed_local_to_cloud(gw, monkeypatch):
    gw(heavy_chars=100)
    assert gateway.route("qwen", [{"role": "user", "content": "ngắn"}]) == "qwen"
    assert gateway.route("qwen", [{"role": "user", "content": "x" * 200}]) == "cloud:oai/gpt-x"
    calls = []

    def one(model, messages, *a, **k):
        calls.append(model)
        if not gateway.is_cloud(model):
            raise llm.LLMError("Ollama chưa chạy (localhost:11434)")
        return "trả lời từ cloud"

    monkeypatch.setattr(llm, "_chat_one", one)
    assert llm.chat("qwen", [{"role": "user", "content": "hi"}]) == "trả lời từ cloud"
    assert calls == ["qwen", "cloud:oai/gpt-x"]


def test_cloud_failure_or_budget_falls_back_to_local(gw, monkeypatch):
    gw(mode="cloud", daily_token_limit=1000)
    calls = []

    def one(model, messages, *a, **k):
        calls.append(model)
        if gateway.is_cloud(model):
            raise llm.LLMError("Model cloud đang giới hạn tốc độ (HTTP 429).")
        return "local"

    monkeypatch.setattr(llm, "_chat_one", one)
    assert llm.chat("qwen", [{"role": "user", "content": "hi"}]) == "local" and calls == ["cloud:oai/gpt-x", "qwen"]
    monkeypatch.setattr(gateway, "tokens_today", lambda: 5000)  # hết hạn mức ngày: không gọi cloud nữa
    assert gateway.route("qwen", []) == "qwen" and "hạn mức" in gateway.available()[1]


def test_save_masks_keys_and_keeps_old_key(gw):
    gw()
    pub = gateway.public()
    assert pub["providers"]["oai"]["api_key"].endswith("6789") and "sk-test" not in json.dumps(pub)
    gateway.save({"mode": "cloud", "cloud_model": "oai/gpt-y", "daily_token_limit": 5,
                  "providers": {"oai": {"kind": "openai", "api_key": pub["providers"]["oai"]["api_key"]}}})
    g = gateway.settings()
    assert g["providers"]["oai"]["api_key"] == "sk-test-123456789" and g["cloud_model"] == "cloud:oai/gpt-y" and "ant" not in g["providers"]
    with pytest.raises(ValueError):
        gateway.save({"providers": {"x": {"kind": "openai", "base_url": "http://evil.example"}}})
    with pytest.raises(ValueError):
        gateway.save({"cloud_model": "khongco/model", "providers": {}})


# ── Governance ───────────────────────────────────────────────
@pytest.mark.parametrize("name,args,level", [
    ("web.search", {"query": "x"}, 0), ("doc.create_word", {}, 1), ("watch.manage", {}, 1),
    ("watch.manage", {"operation": "delete"}, 2), ("memory.manage", {"operation": "forget"}, 2),
    ("memory.manage", {}, 0), ("mcp.x.y", {}, 0),
])
def test_risk_levels(name, args, level):
    assert governance.risk(name, args, tool_registry.TOOLS.get(name)) == level
    assert governance.risk("x", {}, {"admin_only": True}) == 3


def test_l2_tool_waits_for_approval_and_is_audited(tmp_path, monkeypatch):
    monkeypatch.setattr(governance, "AUDIT_DIR", str(tmp_path / "audit"))
    ran = []
    monkeypatch.setitem(tool_registry.TOOLS["memory.manage"], "handler", lambda a, c: ran.append(a) or {"ok": True, "output_text": "đã xoá"})
    udir = str(tmp_path / "ws")
    ctx = {"user": ME, "user_dir": udir}
    r = tool_registry.execute_tool("memory.manage", {"operation": "forget", "query": "địa chỉ nhà"}, ctx)
    assert not r["ok"] and r["needs_approval"]["risk"] == 2 and ran == []
    assert "Xoá ký ức" in r["needs_approval"]["label"] and "args" not in r["needs_approval"]
    ap, err = governance.decide(udir, r["needs_approval"]["id"], True)
    assert err is None and ap["args"]["query"] == "địa chỉ nhà"
    assert governance.decide(udir, ap["id"], True)[1]  # không duyệt lần hai
    assert tool_registry.execute_tool("memory.manage", ap["args"], {**ctx, "approved_call": True})["ok"] and len(ran) == 1
    tool_registry.execute_tool("doc.create_word", {"title": "x", "content": "y"}, {"user": ME, "user_dir": udir})
    rows = governance.recent()
    assert {(x["tool"], x["note"]) for x in rows} >= {("memory.manage", "chờ duyệt"), ("memory.manage", "đã duyệt")}
    assert any(x["tool"] == "doc.create_word" and x["risk"] == 1 for x in rows)
    assert governance.recent(min_risk=2) and all(x["risk"] >= 2 for x in governance.recent(min_risk=2))


def test_orchestrator_stops_and_api_approves(tmp_path, monkeypatch):
    import app as app_mod
    from core import agent_orchestrator as ao
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path / "ws"))
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    ran = []
    monkeypatch.setitem(tool_registry.TOOLS["watch.manage"], "handler", lambda a, c: ran.append(a) or {"ok": True, "output_text": "Đã xoá mục VinFast"})
    monkeypatch.setattr(ao, "_detect_fast_plan", lambda p, a, c: [{"tool": "watch.manage", "args": {"operation": "delete", "name": "VinFast"}}])
    monkeypatch.setattr(llm, "chat_stream", lambda *a, **k: pytest.fail("chờ duyệt thì không tổng hợp bằng LLM"))
    c = app_mod.app.test_client()
    cid = c.post("/api/workspace/conversations", json={"title": "t"}).get_json()["conversation"]["id"]
    msg = c.post(f"/api/workspace/conversations/{cid}/messages", json={"content": "xoá theo dõi VinFast"}).get_json()["assistant_message"]
    assert ran == [] and msg["approval"]["status"] == "pending" and "Cần bạn duyệt" in msg["content"]
    r = c.post(f"/api/workspace/approvals/{msg['approval']['id']}", json={"conv_id": cid, "approve": True}).get_json()
    assert ran == [{"operation": "delete", "name": "VinFast"}] and "Đã xoá mục VinFast" in r["message"]["content"]
    conv = r["conversation"]
    assert next(m for m in conv["messages"] if m["id"] == msg["id"])["approval"]["status"] == "approved"
    assert c.post(f"/api/workspace/approvals/{msg['approval']['id']}", json={"conv_id": cid, "approve": True}).status_code == 409
    msg2 = c.post(f"/api/workspace/conversations/{cid}/messages", json={"content": "xoá lại"}).get_json()["assistant_message"]
    r2 = c.post(f"/api/workspace/approvals/{msg2['approval']['id']}", json={"conv_id": cid, "approve": False}).get_json()
    assert len(ran) == 1 and "từ chối" in r2["message"]["content"]


# ── Bản tin chủ động ─────────────────────────────────────────
@pytest.mark.parametrize("text,want", [
    ("bản tin hôm nay", {"operation": "now"}),
    ("tắt bản tin buổi sáng", {"operation": "disable"}),
    ("bật bản tin mỗi sáng 6h30 về AI, chứng khoán và bất động sản",
     {"operation": "enable", "time_hhmm": "06:30", "topics": ["AI", "chứng khoán", "bất động sản"]}),
])
def test_briefing_parse(text, want):
    assert briefing.parse_request(text) == want


def test_briefing_build_and_deliver(tmp_path, monkeypatch):
    from core import automation_runner, notify, reach, watchers

    udir = str(tmp_path)
    now = datetime(2026, 12, 28, 7, 0)  # thứ Hai
    recent = int(now.timestamp() * 1000) - 3600_000
    monkeypatch.setattr(watchers, "list_watchers", lambda d: [
        {"name": "Giá vàng", "last_alert_at": recent, "last_summary": "SJC lên 160 triệu", "enabled": True},
        {"name": "Cũ", "last_alert_at": 1, "enabled": True, "status": "ok"}])
    monkeypatch.setattr(automation_runner, "list_automations", lambda d: [
        {"name": "Tin kinh tế", "enabled": True, "schedule_type": "daily", "time_hhmm": "08:00", "last_run_at": recent,
         "last_status": "ok", "last_summary": "Đã tóm tắt 5 tin"},
        {"name": "Họp thứ Ba", "enabled": True, "schedule_type": "weekly", "weekdays": [1], "time_hhmm": "09:00"}])
    with open(os.path.join(udir, "projects.json"), "w", encoding="utf-8") as f:
        json.dump([{"name": "Web mới", "status": "active", "tasks": [{"title": "Thiết kế", "done": False}, {"title": "Code", "done": True}]}], f)
    monkeypatch.setattr(reach, "news", lambda q, n=3: [{"title": f"Tin {q}", "url": "https://vnexpress.net/a", "source": "vnexpress"}])
    briefing.save_settings(udir, enabled=True, topics=["AI"])
    text = briefing.build(udir, now)
    assert "Thứ Hai, 28/12/2026" in text and "SJC lên 160 triệu" in text and "Cũ" not in text
    assert "08:00 · Tin kinh tế" in text and "Họp thứ Ba" not in text and "Đã tóm tắt 5 tin" in text
    assert "Web mới** (1 việc): Thiết kế" in text and "- Tin AI\n  https://vnexpress.net/a" in text
    cid = briefing.deliver(udir, now)
    convs = json.load(open(os.path.join(udir, "conversations.json"), encoding="utf-8"))
    assert convs[0]["id"] == cid and convs[0]["title"] == "[Bản tin] 28/12/2026"
    assert notify.since(udir)[0]["conv_id"] == cid and briefing.get_settings(udir)["last_sent"] == "2026-12-28"


def test_briefing_due_window():
    s = {"enabled": True, "time_hhmm": "07:00", "last_sent": ""}
    assert not briefing.is_due(s, datetime(2026, 12, 28, 6, 59))
    assert briefing.is_due(s, datetime(2026, 12, 28, 7, 0)) and briefing.is_due(s, datetime(2026, 12, 28, 9, 30))
    assert not briefing.is_due(s, datetime(2026, 12, 28, 10, 1))  # quá 3 giờ: không gửi bù
    assert not briefing.is_due({**s, "last_sent": "2026-12-28"}, datetime(2026, 12, 28, 7, 5))
    assert not briefing.is_due({**s, "enabled": False}, datetime(2026, 12, 28, 7, 5))


def test_briefing_tool_accounts_only_for_schedule(tmp_path, monkeypatch):
    from core import auth

    udir = str(tmp_path)
    monkeypatch.setattr(briefing, "build", lambda d, now=None: "## 📰 Bản tin")
    def run(req, user):
        return tool_registry.execute_tool("briefing.manage", {"request": req}, {"user": user, "user_dir": udir})
    monkeypatch.setattr(auth, "is_account", lambda u: u is ME)
    assert run("bản tin hôm nay", {"role": "user"})["output_text"] == "## 📰 Bản tin"  # khách xem ngay được
    assert "đăng nhập" in run("bật bản tin mỗi sáng 7h", {"role": "user"})["error"]
    r = run("bật bản tin mỗi sáng 6h về AI", ME)
    assert r["ok"] and "06:00" in r["output_text"] and briefing.get_settings(udir)["topics"] == ["AI"]
    assert run("tắt bản tin", ME)["ok"] and not briefing.get_settings(udir)["enabled"]


# ── Bộ đo năng lực ───────────────────────────────────────────
def test_evals_all_cheap_suites_pass_and_track_regressions(tmp_path, monkeypatch):
    import app as app_mod

    monkeypatch.setattr(evals, "HISTORY", str(tmp_path / "history.jsonl"))
    rep = evals.run_all(app_mod.app)
    bad = {k: v["failures"] for k, v in rep["suites"].items() if v["accuracy"] < 1}
    assert not bad, bad
    assert set(rep["suites"]) == {"fast_path", "experts", "recipes", "governance", "catalog"} and rep["regressions"] == []
    monkeypatch.setattr(evals, "EXPERT_CASES", evals.EXPERT_CASES[:2] + [("xin chào", "seo-specialist")])
    rep2 = evals.run_all(app_mod.app)  # một nâng cấp làm định tuyến chuyên gia sai → bị đánh dấu tụt điểm
    assert rep2["regressions"] == ["experts"] and rep2["suites"]["experts"]["failures"][0]["case"] == "xin chào"
    h = evals.history()
    assert len(h) == 2 and h[0]["ts"] >= h[1]["ts"] and h[0]["suites"]["experts"]["correct"] == 2


def test_quality_suite_uses_gateway_model(monkeypatch):
    monkeypatch.setattr(llm, "resolve_model", lambda m: "qwen")
    answers = {"Thủ đô": "Hà Nội", "GTGT": "10%", "17 nhân": "391"}
    monkeypatch.setattr(llm, "chat", lambda model, msgs, **k: next((v for q, v in answers.items() if q in msgs[-1]["content"]), "không biết"))
    r = evals.suite_quality()
    assert r["correct"] == 3 and r["total"] == len(evals.QUALITY_CASES) and r["model"] == "qwen"


def test_admin_endpoints_need_admin(tmp_path):
    from flask import Flask

    from core import auth
    from routes import admin_analytics

    cfg = config.get()
    cfg["admin_email"], cfg["auto_approve"] = "boss@x.com", True
    auth.USERS_PATH, auth.SECRET_PATH, auth.SETUP_CODE_PATH = (str(tmp_path / n) for n in ("u.json", "s.key", "c.txt"))
    app = Flask("p7")
    app.config["TESTING"] = True
    auth.init_app(app)
    app.register_blueprint(admin_analytics.bp)
    anon = app.test_client()
    for url in ("/api/admin/gateway", "/api/admin/evals", "/api/admin/audit"):
        assert anon.get(url).status_code in (401, 403)
    assert anon.post("/api/admin/gateway", json={"mode": "cloud"}).status_code in (401, 403)
    adm = app.test_client()
    adm.post("/api/auth/register", json={"email": "boss@x.com", "password": "matkhau123", "name": "boss", "setup_code": auth.setup_code()})
    g = adm.get("/api/admin/gateway").get_json()
    assert g["mode"] in gateway.MODES and "providers" in g
    assert "history" in adm.get("/api/admin/evals").get_json() and "rows" in adm.get("/api/admin/audit").get_json()
