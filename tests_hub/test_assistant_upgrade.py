"""Nâng cấp AI Assistant giai đoạn 1: tìm web dự phòng, đọc trang (chống SSRF), Deep Research, MCP client, tự kiểm tra."""

import base64
import json

import pytest

from core import browser_tools, llm, mcp_client, research, tool_registry, web_tools


# ── Tìm web ───────────────────────────────────────────────────
def test_bing_link_decoding_and_relevance_filter():
    raw = "https://vnexpress.net/xe-dien-vf3"
    enc = base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")
    assert web_tools._bing_url(f"https://www.bing.com/ck/a?!&p=x&u=a1{enc}&ntb=1") == raw
    items = [
        {"title": "VinFast VF3 giá lăn bánh 2026", "url": "https://a.vn/vf3", "snippet": "giá xe"},
        {"title": "So - Cambridge Dictionary", "url": "https://dictionary.cambridge.org/so", "snippet": "meaning"},
        {"title": "VinFast VF3 sex clip", "url": "https://viet69z.website/vf3", "snippet": "VinFast VF3 giá"},
    ]
    assert [i["url"] for i in web_tools._relevant("VinFast VF3 giá 2026", items)] == ["https://a.vn/vf3"]


def test_search_falls_back_from_blocked_engines(monkeypatch):
    def blocked(q, n):
        raise RuntimeError("202 anomaly")

    monkeypatch.setattr(web_tools, "_web_search_api", lambda q, n: [])
    monkeypatch.setattr(web_tools, "_ddg_search", blocked)
    monkeypatch.setattr(web_tools, "_bing_search", lambda q, n: [{"title": "Giá vàng hôm nay", "url": "https://x.vn", "snippet": ""}])
    r = web_tools._tool_web_search({"query": "giá vàng hôm nay"}, {})
    assert r["ok"] and "https://x.vn" in r["output_text"]


# ── Đọc trang ─────────────────────────────────────────────────
@pytest.mark.parametrize("url", ["http://127.0.0.1:5055/", "http://localhost/admin", "http://169.254.169.254/latest", "file:///C:/Windows/win.ini"])
def test_page_reader_blocks_internal_addresses(url):
    r = browser_tools.page_text(url)
    assert not r["ok"]
    with pytest.raises(Exception):
        browser_tools.browser_text(url)


def test_html_to_text_prefers_article():
    body = "Nội dung chính rất dài. " * 100
    title, text = browser_tools.html_to_text(
        f"<html><title>Bài viết</title><nav>MENU</nav><article><h1>Tiêu đề</h1><p>{body}</p></article><footer>chân</footer></html>")
    assert title == "Bài viết" and "Tiêu đề" in text and "MENU" not in text and "chân" not in text


# ── Deep Research ─────────────────────────────────────────────
def test_deep_research_cites_only_real_sources(monkeypatch):
    monkeypatch.setattr(llm, "resolve_model", lambda m: "fake")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: {"queries": ["VF3 giá 2026", "VF3 quãng đường"]})
    monkeypatch.setattr(web_tools, "search_list", lambda q, n=5: [
        {"title": f"Nguồn {q}", "url": f"https://news.vn/{len(q)}", "snippet": "s"},
        {"title": "Trùng", "url": "https://news.vn/0", "snippet": "s"},
    ])
    monkeypatch.setattr(web_tools, "wiki_search", lambda q, lang="vi", n=2: [{"title": "Wiki VF3", "url": f"https://{lang}.wikipedia.org/wiki/VF3", "snippet": ""}])
    monkeypatch.setattr(browser_tools, "page_text", lambda url, limit=8000, allow_browser=True: {
        "ok": True, "url": url, "title": f"Trang {url}", "text": "VF3 giá 299 triệu, đi 215 km. " * 20, "via": "http"})
    seen = {}

    def fake_chat(model, messages, **kw):
        seen["prompt"] = messages[-1]["content"]
        return "## Kết luận nhanh\nVF3 giá 299 triệu [1], đi 215 km [2], nguồn bịa [9]."

    monkeypatch.setattr(llm, "chat", fake_chat)
    steps = []
    r = research._tool_research_deep({"question": "VinFast VF3 giá bao nhiêu"}, {"model": None, "emit": lambda e, d: steps.append(d["label"])})
    assert r["ok"] and "[1]" in r["output_text"] and "[9]" not in r["output_text"]
    assert "## Nguồn\n1. [Trang https://news.vn/" in r["output_text"] and "wikipedia.org/wiki/VF3" in r["output_text"]
    assert "NGUỒN ĐÃ ĐỌC" in seen["prompt"] and len(steps) == 4


def test_deep_research_reports_when_no_source(monkeypatch):
    monkeypatch.setattr(llm, "resolve_model", lambda m: "fake")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: {"queries": ["x"]})
    monkeypatch.setattr(web_tools, "search_list", lambda q, n=5: [])
    monkeypatch.setattr(web_tools, "wiki_search", lambda q, lang="vi", n=2: [])
    r = research._tool_research_deep({"question": "chủ đề lạ"}, {})
    assert not r["ok"] and "nguồn" in r["error"]


# ── MCP client ────────────────────────────────────────────────
class _FakeResp:
    def __init__(self, status, body, ctype="application/json", sid=None):
        self.status_code, self._body = status, body
        self.headers = {"Content-Type": ctype}
        if sid:
            self.headers["Mcp-Session-Id"] = sid
        self.encoding = None
        self.text = body if isinstance(body, str) else json.dumps(body)

    def json(self):
        return self._body if not isinstance(self._body, str) else json.loads(self._body)

    def iter_lines(self, decode_unicode=False):
        yield from self._body.splitlines()

    def close(self):
        pass


@pytest.fixture
def fake_mcp(tmp_path, monkeypatch):
    monkeypatch.setattr(mcp_client, "DIR", tmp_path)
    monkeypatch.setattr(mcp_client, "SERVERS_FILE", tmp_path / "servers.json")
    monkeypatch.setattr(mcp_client, "CACHE_FILE", tmp_path / "cache.json")
    monkeypatch.setattr(mcp_client, "AUDIT_FILE", tmp_path / "audit.jsonl")
    monkeypatch.setattr(mcp_client, "_sessions", {})
    monkeypatch.setattr(mcp_client.netguard, "is_public_url", lambda u: u.startswith("https://mcp."))
    calls = []

    def post(url, json=None, headers=None, **kw):
        calls.append((url, json, headers))
        m = json.get("method")
        if m == "initialize":
            return _FakeResp(200, {"jsonrpc": "2.0", "id": json["id"], "result": {"protocolVersion": "2025-06-18"}}, sid="S1")
        if m == "notifications/initialized":
            return _FakeResp(202, "")
        if m == "tools/list":
            body = {"jsonrpc": "2.0", "id": json["id"], "result": {"tools": [{"name": "search_docs", "description": "Tìm tài liệu",
                    "inputSchema": {"type": "object", "properties": {"query": {"type": "string"}, "limit": {"type": "integer"}}, "required": ["query"]}}]}}
            return _FakeResp(200, "event: message\ndata: " + __import__("json").dumps(body) + "\n\n", ctype="text/event-stream")
        if m == "tools/call":
            a = json["params"]["arguments"]
            return _FakeResp(200, {"jsonrpc": "2.0", "id": json["id"], "result": {"content": [{"type": "text", "text": f"Kết quả cho {a}"}]}})
        return _FakeResp(400, "bad")

    monkeypatch.setattr(mcp_client.requests, "post", post)
    saved = dict(tool_registry.TOOLS)
    yield calls
    tool_registry.TOOLS.clear()
    tool_registry.TOOLS.update(saved)


def test_mcp_refresh_register_call_and_audit(fake_mcp):
    mcp_client.upsert_server({"id": "docs", "name": "Docs", "url": "https://mcp.docs.test/mcp", "tier": "public"})
    for s in mcp_client.servers():
        if s["id"] != "docs":
            mcp_client.remove_server(s["id"])
    report = mcp_client.refresh(tool_registry.TOOLS)
    assert report == {"docs": 1}
    spec = tool_registry.TOOLS["mcp.docs.search_docs"]
    assert spec["external"] and not spec["admin_only"] and "bắt buộc" in spec["params"]["query"]
    res = tool_registry.execute_tool("mcp.docs.search_docs", {"query": "flask", "limit": "3", "junk": 1}, {"user": {"email": "khach@x", "role": "user"}})
    assert res["ok"] and "'limit': 3" in res["output_text"] and "junk" not in res["output_text"]
    sent = [c for c in fake_mcp if c[1].get("method") == "tools/call"][0]
    assert sent[2]["Mcp-Session-Id"] == "S1"
    entry = mcp_client.audit_tail(1)[0]
    assert entry["server"] == "docs" and entry["ok"] and entry["user"] == "khach@x"


def test_mcp_admin_tier_is_hidden_and_denied_for_guests(fake_mcp):
    mcp_client.upsert_server({"id": "shell", "url": "https://mcp.shell.test/mcp", "tier": "admin", "headers": {"Authorization": "Bearer SECRET"}})
    mcp_client.refresh(tool_registry.TOOLS, only="shell")
    key = "mcp.shell.search_docs"
    assert tool_registry.TOOLS[key]["admin_only"]
    guest, admin = {"email": "k", "role": "user"}, {"email": "a", "role": "admin"}
    assert key not in {t["name"] for t in tool_registry.catalog_for_llm(guest)}
    assert key in {t["name"] for t in tool_registry.catalog_for_llm(admin)}
    assert not tool_registry.execute_tool(key, {"query": "x"}, {"user": guest})["ok"]
    assert tool_registry.execute_tool(key, {"query": "x"}, {"user": admin})["ok"]
    view = mcp_client.overview(False)
    assert all(s["id"] != "shell" for s in view)
    assert "SECRET" not in json.dumps(mcp_client.overview(True))


@pytest.mark.parametrize("url", ["http://mcp.plain.test/mcp", "https://127.0.0.1/mcp", "ftp://mcp.x/"])
def test_mcp_server_url_must_be_public_https(fake_mcp, url):
    with pytest.raises(ValueError):
        mcp_client.validate_server({"id": "x", "url": url})


def test_external_tools_are_not_reexported_by_zeroxai_gateway(fake_mcp):
    import app as app_mod
    from routes import ai_hub

    mcp_client.upsert_server({"id": "docs", "url": "https://mcp.docs.test/mcp", "tier": "public"})
    mcp_client.refresh(tool_registry.TOOLS, only="docs")
    with app_mod.app.test_request_context("/api/ai/tools"):
        names = {t["name"] for t in ai_hub._public_tool_list()}
        assert "research.deep" in names and not any(n.startswith("mcp.") for n in names)
        assert ai_hub._resolve_tool_name("mcp_docs_search_docs") is None


def test_mcp_admin_api_requires_real_admin():
    import app as app_mod

    c = app_mod.app.test_client()
    assert c.get("/api/ai/mcp/servers").status_code == 200
    assert c.post("/api/ai/mcp/servers", json={"id": "x", "url": "https://mcp.x/mcp"}).status_code == 403
    assert c.post("/api/ai/mcp/refresh").status_code == 403
    assert c.get("/api/ai/mcp/audit").status_code == 403


# ── Tự kiểm tra câu trả lời ───────────────────────────────────
def _run(monkeypatch, verdict):
    import app as app_mod
    from core import agent_orchestrator as ao

    tool_registry.TOOLS["test.fact"] = {"module_id": "chat", "permission": None, "description": "t", "params": {},
                                        "handler": lambda a, c: {"ok": True, "summary": "ok", "output_text": "Doanh thu quý 3: 120 tỷ."}}
    monkeypatch.setattr(ao, "_detect_fast_plan", lambda p, a, c: [{"tool": "test.fact", "args": {}}])
    monkeypatch.setattr(ao, "_compute_followup_steps", lambda **k: [])
    monkeypatch.setattr(llm, "resolve_model", lambda m: "fake")
    monkeypatch.setattr(llm, "chat_stream", lambda *a, **k: "Doanh thu quý 3 là 150 tỷ.")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: verdict)
    monkeypatch.setattr(llm, "chat", lambda *a, **k: "Doanh thu quý 3 là 120 tỷ.")
    events = []
    try:
        with app_mod.app.app_context():
            res = ao._run_agent_inner(prompt="doanh thu quý 3 bao nhiêu", history=[{"role": "user", "content": "doanh thu quý 3 bao nhiêu"}],
                                      attachments=[], project=None, all_files=[], user={"email": "k", "role": "user"},
                                      user_dir="", model="fake", register_artifact=None, on_event=lambda e, d: events.append((e, d)))
    finally:
        tool_registry.TOOLS.pop("test.fact", None)
    return res, events


def test_self_check_rewrites_answer_that_contradicts_tool_data(monkeypatch):
    res, events = _run(monkeypatch, {"ok": False, "issues": ["Bản nháp ghi 150 tỷ nhưng công cụ trả 120 tỷ"]})
    assert res["content"] == "Doanh thu quý 3 là 120 tỷ." and res["verified"] is False
    assert ("replace", {"text": "Doanh thu quý 3 là 120 tỷ."}) in events
    assert any("Tự kiểm tra: đã sửa 1 điểm" in s for s in res["execution_steps"])


def test_self_check_keeps_correct_answer(monkeypatch):
    res, events = _run(monkeypatch, {"ok": True, "issues": []})
    assert res["content"] == "Doanh thu quý 3 là 150 tỷ." and res["verified"] is True
    assert not any(e == "replace" for e, _ in events)


def test_research_prompts_route_to_deep_research():
    import app as app_mod
    from core import agent_orchestrator as ao

    with app_mod.app.app_context():
        plan = ao._detect_fast_plan("nghiên cứu thị trường cà phê Việt Nam 2026 và xuất word", [], {"user": None, "attachments": [], "all_files": []})
    assert [s["tool"] for s in plan] == ["research.deep", "doc.create_word"]
