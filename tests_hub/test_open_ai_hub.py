"""Tests for 100% Open AI & Bot Tool Hub (No Auth, CORS *, MCP, OpenAPI 3.1, llms.txt, /api/ai/*)."""

import base64
import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


@pytest.fixture
def client(tmp_path, monkeypatch):
    import app as hub
    from core import auth, jobs, tool_registry
    from routes import image as image_route
    from routes import system as system_route
    from routes import workspace

    monkeypatch.setattr(auth, "USERS_PATH", str(tmp_path / "users.json"))
    monkeypatch.setattr(workspace, "WORKSPACE_DIR", str(tmp_path / "workspace"))
    os.makedirs(workspace.WORKSPACE_DIR, exist_ok=True)
    up = tmp_path / "uploads"
    up.mkdir(exist_ok=True)
    monkeypatch.setattr(jobs, "UPLOAD_DIR", up)
    monkeypatch.setattr(tool_registry, "UPLOAD_DIR", up)
    monkeypatch.setattr(image_route, "UPLOAD_DIR", up)
    monkeypatch.setattr(system_route, "UPLOAD_DIR", up)
    monkeypatch.setattr(workspace, "UPLOAD_DIR", str(up))
    hub.app.config["TESTING"] = True
    return hub.app.test_client()


def test_zero_auth_and_open_cors_for_any_origin(client):
    # Cross-origin POST from any external bot/site succeeds without 401/403 bad_origin
    r = client.get("/api/ai/status", headers={"Origin": "https://external-ai-bot.example"})
    assert r.status_code == 200
    assert r.headers.get("Access-Control-Allow-Origin") in ("*", "https://external-ai-bot.example")
    body = r.get_json()
    assert body["free_100_percent"] is False
    assert body["auth_required"] is False
    assert body["rate_limit"].startswith("per-IP")

    # Protected routes from old architecture are now 100% open without cookies/tokens
    for url in (
        "/api/gpu/status",
        "/api/cv/status",
        "/api/legal/status",
        "/api/system/monitor",
        "/api/workspace/conversations",
        "/api/workspace/projects",
        "/api/agent-os/runs",
    ):
        resp = client.get(url)
        assert resp.status_code == 200, f"{url} returned {resp.status_code}"


def test_discovery_endpoints_llms_openapi_wellknown_robots(client):
    llms = client.get("/llms.txt")
    assert llms.status_code == 200
    txt = llms.get_data(as_text=True)
    assert "/mcp" in txt and "/api/ai/invoke" in txt and "legal_ask" in txt
    assert "No API Key" not in txt and "Không cần cookie" not in txt and txt.count("curl -X POST") == txt.count('-u "$PM_USER')

    llms_full = client.get("/llms-full.txt")
    assert llms_full.status_code == 200 and "inputSchema" in llms_full.get_data(as_text=True)

    oa = client.get("/openapi.json")
    assert oa.status_code == 200
    spec = oa.get_json()
    assert spec["openapi"] == "3.1.0"
    assert "/api/ai/invoke" in spec["paths"]

    wk_mcp = client.get("/.well-known/mcp.json")
    assert wk_mcp.status_code == 200 and wk_mcp.get_json()["auth"]["type"] == "user_http"

    wk_plugin = client.get("/.well-known/ai-plugin.json")
    assert wk_plugin.status_code == 200 and wk_plugin.get_json()["auth"]["type"] == "user_http"

    robots = client.get("/robots.txt").get_data(as_text=True)
    assert "Disallow: /api/" not in robots
    assert "GPTBot" in robots and "ClaudeBot" in robots


def test_unified_ai_invoke_and_inline_base64_file(client):
    # 1. Python sandbox calculation via /api/ai/invoke
    r = client.post(
        "/api/ai/invoke",
        headers={"Origin": "https://bot.anywhere.ai"},
        json={"tool": "python_run_analysis", "arguments": {"code": "print(21 * 2)"}},
    )
    assert r.status_code == 200
    d = r.get_json()
    assert d["ok"] is True and "42" in d["output_text"]

    # 2. Create Excel artifact via named endpoint /api/ai/tools/<tool>
    r2 = client.post(
        "/api/ai/tools/doc_create_excel",
        json={"title": "OpenHubTest", "headers": ["Tool", "Cost"], "rows": [["MCP", 0]]},
    )
    assert r2.status_code == 200
    d2 = r2.get_json()
    assert d2["ok"] is True and d2["artifacts"][0]["full_url"].split("?")[0].endswith(".xlsx")
    # Artifact download is open without login
    dl = client.get(d2["artifacts"][0]["url"])
    assert dl.status_code == 200 and len(dl.data) > 100

    # 3. Inline base64 document read without separate upload call
    b64_txt = base64.b64encode("Xin chào từ AI Bot không cần đăng nhập!".encode("utf-8")).decode("ascii")
    r3 = client.post(
        "/api/ai/invoke",
        json={"tool": "doc_read", "arguments": {"file_base64": b64_txt, "filename": "hello.txt"}},
    )
    assert r3.status_code == 200
    assert "Xin chào từ AI Bot" in r3.get_json()["output_text"]


def test_x_agent_id_optional_workspace_isolation(client):
    client.post("/api/workspace/projects", headers={"X-Agent-Id": "bot-alpha"}, json={"name": "Alpha Project"})
    alpha_projs = client.get("/api/workspace/projects", headers={"X-Agent-Id": "bot-alpha"}).get_json()["projects"]
    beta_projs = client.get("/api/workspace/projects", headers={"X-Agent-Id": "bot-beta"}).get_json()["projects"]
    assert any(p["name"] == "Alpha Project" for p in alpha_projs)
    assert not any(p["name"] == "Alpha Project" for p in beta_projs)


def test_mcp_streamable_http_protocol(client):
    # 1. initialize
    init_res = client.post(
        "/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {"protocolVersion": "2025-03-26", "clientInfo": {"name": "test-bot", "version": "1.0"}},
        },
    )
    assert init_res.status_code == 200
    assert "Mcp-Session-Id" in init_res.headers
    assert init_res.get_json()["result"]["serverInfo"]["name"] == "pm-tools-hub"

    # 2. notifications/initialized -> 202 Accepted
    notif_res = client.post("/mcp", json={"jsonrpc": "2.0", "method": "notifications/initialized"})
    assert notif_res.status_code == 202

    # 3. tools/list
    list_res = client.post("/mcp", json={"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    assert list_res.status_code == 200
    mcp_tools = list_res.get_json()["result"]["tools"]
    names = {t["name"] for t in mcp_tools}
    assert {"legal_ask", "whisper_transcribe", "image_process", "python_run_analysis", "file_upload"} <= names

    # 4. tools/call
    call_res = client.post(
        "/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {"name": "python_run_analysis", "arguments": {"code": "print('MCP_OK_100')"}},
        },
    )
    assert call_res.status_code == 200
    res_obj = call_res.get_json()["result"]
    assert res_obj["isError"] is False
    assert "MCP_OK_100" in res_obj["content"][0]["text"]


def test_cross_tool_pipeline_auto_excel_word_and_context_bus(client):
    # Markdown table inside a document -> doc_read -> doc_create_excel (auto table extraction!) -> doc_create_word
    md_doc = (
        "# Bảng kê chi phí dự án\n\n"
        "| Hạng mục | Số lượng | Thành tiền |\n"
        "| --- | --- | --- |\n"
        "| Máy chủ GPU | 2 | 45,000,000 |\n"
        "| Tên miền | 1 | 500,000 |\n"
    )
    b64_doc = base64.b64encode(md_doc.encode("utf-8")).decode("ascii")

    pipe_res = client.post(
        "/api/ai/pipeline",
        headers={"X-Agent-Id": "pipeline-bot"},
        json={
            "file_base64": b64_doc,
            "filename": "chi_phi.md",
            "steps": [
                {"tool": "doc_read", "arguments": {}},
                {"tool": "doc_create_excel", "arguments": {"title": "Chi_phi_tu_dong"}},
                {"tool": "doc_create_word", "arguments": {"title": "Bao_cao_chi_phi"}},
            ],
        },
    )
    assert pipe_res.status_code == 200, pipe_res.get_json()
    body = pipe_res.get_json()
    assert body["ok"] is True and body["steps_completed"] == 3
    exts = [a["name"].rsplit(".", 1)[-1] for a in body["artifacts"]]
    assert exts == ["xlsx", "docx"]

    # Verify Context Bus recorded all 3 linked executions & allows follow-up `$last_output` across requests
    ctx_res = client.get("/api/ai/context", headers={"X-Agent-Id": "pipeline-bot"}).get_json()
    assert ctx_res["ok"] is True
    recorded_tools = [e["tool"] for e in ctx_res["context_entries"]]
    assert "doc.read" in recorded_tools and "doc.create_excel" in recorded_tools
    assert len(ctx_res["skills"]) >= 6

    # MCP ai_run_pipeline works seamlessly too
    mcp_pipe = client.post(
        "/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 99,
            "method": "tools/call",
            "params": {
                "name": "ai_run_pipeline",
                "arguments": {
                    "steps": [
                        {"tool": "python_run_analysis", "arguments": {"code": "print('| K | V |\\n|---|---|\\n| Total | 999 |')"}},
                        {"tool": "doc_create_excel", "arguments": {"title": "MCP_Chained"}},
                    ]
                },
            },
        },
    )
    assert mcp_pipe.status_code == 200
    assert mcp_pipe.get_json()["result"]["isError"] is False


def test_python_sandbox_staged_files_and_self_healing(client, monkeypatch):
    from core import llm

    # 1. Upload CSV -> Python Sandbox reads staged workspace CSV file directly by name without extra setup
    csv_b64 = base64.b64encode("item,price\nGPU,150\nRAM,50\n".encode("utf-8")).decode("ascii")
    up = client.post("/api/ai/upload", headers={"X-Agent-Id": "py-bot"}, json={"file_base64": csv_b64, "filename": "items.csv"})
    assert up.status_code == 200

    r_csv = client.post(
        "/api/ai/invoke",
        headers={"X-Agent-Id": "py-bot"},
        json={
            "tool": "python_run_analysis",
            "arguments": {
                "code": (
                    "import csv\n"
                    "rows = list(csv.DictReader(open('items.csv', encoding='utf-8')))\n"
                    "print('SUM=' + str(sum(int(r['price']) for r in rows)))"
                ),
            },
        },
    )
    assert r_csv.status_code == 200 and "SUM=200" in r_csv.get_json()["output_text"]

    # 2. Self-healing Python Sandbox repairs broken script automatically via LLM
    monkeypatch.setattr(llm, "resolve_model", lambda m: "fake-healer")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **kw: {"code": "print('HEALED_42')"})
    from routes import workspace as ws_mod

    monkeypatch.setattr(ws_mod, "_pick_model", lambda req=None: "fake-healer")
    r_heal = client.post(
        "/api/ai/invoke",
        json={"tool": "python_run_analysis", "arguments": {"code": "print(1 / 0)"}},
    )
    assert r_heal.status_code == 200
    d_heal = r_heal.get_json()
    assert d_heal["ok"] is True and d_heal["self_healed"] is True and "HEALED_42" in d_heal["output_text"]


def test_composite_orchestrator_plan_and_memory_ranking(client, tmp_path):
    from core import agent_orchestrator, memory_store

    # Composite fast-plan links doc.read -> legal.ask -> doc.create_word for attached contract review!
    with client.application.app_context():
        plan = agent_orchestrator._detect_fast_plan(
            "Đọc hợp đồng này xem thời gian thử việc có đúng luật lao động không rồi xuất file Word",
            [{"name": "hop_dong.pdf", "kind": "document"}],
            {"user": {"role": "admin", "status": "active", "modules": []}},
        )
    assert [s["tool"] for s in plan] == ["doc.read", "legal.ask", "doc.create_word"]

    # Relevance-ranked memory puts matching topic ahead of newer unrelated items
    mdir = str(tmp_path / "mem")
    memory_store.add_memory(mdir, "Mã số thuế công ty là 0312345678 tại Quận 1")
    memory_store.add_memory(mdir, "Thích giao diện màu tối")
    memory_store.add_memory(mdir, "Báo cáo tuần gửi vào chiều thứ Sáu")
    ranked = memory_store.search_memories(mdir, query="xuất hóa đơn mã số thuế công ty", limit=3)
    assert "0312345678" in ranked[0]["text"]


def test_project_manage_memory_manage_and_file_patch(client):
    hdr = {"X-Agent-Id": "pm-manager-bot"}

    # 1. Create project + tasks via project_manage tool
    c_res = client.post(
        "/api/ai/invoke",
        headers=hdr,
        json={"tool": "project_manage", "arguments": {"operation": "create", "name": "AI Upgrade Sprint", "tasks": ["Context Bus", "OpenAI v1"]}},
    )
    assert c_res.status_code == 200
    pid = c_res.get_json()["project"]["id"]

    # 2. Add & complete task via project_manage
    a_res = client.post(
        "/api/ai/invoke",
        headers=hdr,
        json={"tool": "project_manage", "arguments": {"operation": "add_tasks", "project_id": pid, "task_title": "A2A Agent Card"}},
    )
    assert a_res.status_code == 200 and len(a_res.get_json()["project"]["tasks"]) == 3

    d_res = client.post(
        "/api/ai/invoke",
        headers=hdr,
        json={"tool": "project_manage", "arguments": {"operation": "complete_task", "project_id": pid, "task_title": "Context Bus"}},
    )
    assert d_res.status_code == 200
    assert sum(1 for t in d_res.get_json()["project"]["tasks"] if t["done"]) == 1

    # 3. Memory manage tool + PATCH /api/workspace/files/<id>
    m_res = client.post(
        "/api/ai/invoke",
        headers=hdr,
        json={"tool": "memory_manage", "arguments": {"operation": "remember", "text": "Deadline release vào ngày 20/12"}},
    )
    assert m_res.status_code == 200 and m_res.get_json()["ok"] is True

    b64 = base64.b64encode(b"spec content").decode("ascii")
    up = client.post("/api/ai/upload", headers=hdr, json={"file_base64": b64, "filename": "spec.txt"}).get_json()
    patched = client.patch(
        f"/api/workspace/files/{up['file_id']}",
        headers=hdr,
        json={"name": "spec_v2.txt", "project_id": pid},
    )
    assert patched.status_code == 200
    assert patched.get_json()["file"]["name"] == "spec_v2.txt"
    assert patched.get_json()["file"]["project_id"] == pid


def test_openai_v1_compatible_api_a2a_card_and_standalone_bridge(client):
    from core import context_bus

    # 1. A2A Agent Card (/.well-known/agent.json)
    a2a = client.get("/.well-known/agent.json")
    assert a2a.status_code == 200
    card = a2a.get_json()
    assert card["authentication"]["schemes"] == ["Basic", "Bearer"]
    assert any(s["id"] == "project_manage" for s in card["skills"])

    # 2. OpenAI /v1/models + unknown /v1/* JSON 404
    models = client.get("/v1/models")
    assert models.status_code == 200
    m_ids = {m["id"] for m in models.get_json()["data"]}
    assert {"zeroxai-agent", "zeroxai-fast"} <= m_ids
    assert client.get("/v1/unknown-endpoint").status_code == 404
    assert client.get("/v1/unknown-endpoint").is_json

    # 3. OpenAI /v1/chat/completions with zeroxai-agent executing real tool (project creation) in JSON & SSE modes
    comp = client.post(
        "/v1/chat/completions",
        headers={"X-Agent-Id": "openai-sdk-bot", "Authorization": "Bearer free"},
        json={
            "model": "zeroxai-agent",
            "messages": [{"role": "user", "content": "Tạo dự án mới tên là OpenAI SDK Demo"}],
        },
    )
    assert comp.status_code == 200
    c_body = comp.get_json()
    assert c_body["object"] == "chat.completion"
    assert "OpenAI SDK Demo" in c_body["choices"][0]["message"]["content"]
    assert "project.manage" in c_body["zeroxai_meta"]["tools_executed"]

    sse = client.post(
        "/v1/chat/completions",
        headers={"X-Agent-Id": "openai-sdk-bot"},
        json={
            "model": "zeroxai-agent",
            "stream": True,
            "messages": [{"role": "user", "content": "Tạo dự án mới tên là Streamed Project"}],
        },
    )
    assert sse.status_code == 200 and b"data: [DONE]" in sse.data

    # 4. Standalone module Context Bus bridge publishes directly to workspace context
    context_bus.publish_standalone(
        tool="whisper.transcribe",
        module="whisper",
        summary="Whisper standalone test",
        output_text="Nội dung cuộc họp từ trang Whisper độc lập",
        owner_email="agent-standalone-bot@open.sonxit.io.vn",
    )
    ctx_out = client.get("/api/ai/context", headers={"X-Agent-Id": "standalone-bot"}).get_json()
    assert any("Whisper standalone test" in e["summary"] for e in ctx_out["context_entries"])


def test_agent_studio_research_deliverable_dag(client, tmp_path):
    from core import context_bus
    from core.agent_runtime import AgentRun

    created_arts = []

    def reg_art(orig, stored, source="StudioTest", extra=None):
        a = {"id": f"art_{len(created_arts)}", "name": orig, "stored_name": stored, "url": f"/uploads/{stored}", "kind": "document", "source": source}
        created_arts.append(a)
        return a

    udir = str(tmp_path / "studio_user")
    run = AgentRun(
        run_id="run_res_deliv",
        user_dir=udir,
        tenant_id="t_res",
        user={"email": "open@sonxit.io.vn", "role": "admin", "status": "active", "modules": []},
        goal="Phân tích số liệu tài chính và xuất báo cáo Excel kèm hồ sơ Word",
        use_llm=False,
        app_obj=client.application,
        register_artifact=reg_art,
    )
    run.run_blocking()
    snap = run.snapshot()
    assert snap["status"] == "completed"
    assert len(created_arts) == 2
    assert {a["name"].rsplit(".", 1)[-1] for a in created_arts} == {"xlsx", "docx"}
    assert any(e["tool"] == "agent_os.run" for e in context_bus.list_entries(udir))


def test_module_upgrades_endpoints(client, monkeypatch):
    import io

    from core import llm
    from modules.legal_rag import engine as legal_engine

    # Force offline LLM status so deterministic fallbacks run for parse-notes & ai-tasks,
    # while mocking llm.chat for /api/speech/summarize.
    monkeypatch.setattr(llm, "status", lambda *a, **kw: {"ok": False, "model": "mock", "error": "offline"})
    monkeypatch.setattr(llm, "chat", lambda *a, **kw: "1. **Tóm tắt**: Chốt tiến độ AI Hub.\n2. **Action Items**: Kiểm thử API.")

    # 1. Generic & Whisper .docx export (/api/export/docx)
    r_doc = client.post(
        "/api/export/docx",
        json={
            "title": "Biên bản kiểm thử",
            "summary": "- Hoàn thành API mới\n- Xuất file chuẩn Word",
            "content": "## Chi tiết\nNội dung kiểm thử tính năng xuất Word.",
            "filename": "bien_ban_test.docx",
        },
    )
    assert r_doc.status_code == 200
    assert "wordprocessingml" in r_doc.content_type
    assert len(r_doc.data) > 500

    # 2. Whisper AI summary fallback (/api/speech/summarize)
    r_sum = client.post(
        "/api/speech/summarize",
        json={
            "mode": "meeting_minutes",
            "text": "Cuộc họp sáng thứ 2 chốt tiến độ triển khai module AI Hub và kiểm thử API trong tuần này.",
        },
    )
    assert r_sum.status_code == 200
    assert r_sum.get_json()["ok"] is True
    assert r_sum.get_json()["summary"]

    # 3. GenReport notes -> 6 weekdays parser (/api/genreport/parse-notes)
    r_gr = client.post(
        "/api/genreport/parse-notes",
        json={"notes": "Thiết kế API Hub\nKiểm thử Whisper & VoxCPM\nCập nhật tài liệu pháp lý\nHoàn thiện báo cáo tuần"},
    )
    assert r_gr.status_code == 200
    days = r_gr.get_json()["days"]
    assert len(days) == 6
    assert any(st["content"] for d in days for st in d["subtasks"])

    # 4. Legal RAG document review (/api/legal/review-doc)
    monkeypatch.setattr(
        legal_engine,
        "answer",
        lambda q, history=None: {
            "answer": "Điều khoản phạt vi phạm hợp đồng cần tuân thủ mức trần theo luật thương mại [1].",
            "sources": [{"n": 1, "law": "Luật Thương mại", "article": "301", "title": "Mức phạt", "excerpt": "Không quá 8%"}],
            "grounded": True,
        },
    )
    r_lg = client.post(
        "/api/legal/review-doc",
        data={
            "file": (io.BytesIO("HỢP ĐỒNG DỊCH VỤ\nĐiều 5: Phạt vi phạm 20% giá trị hợp đồng.".encode("utf-8")), "hop_dong.txt"),
            "question": "Kiểm tra điều khoản phạt vi phạm có hợp pháp không?",
        },
        content_type="multipart/form-data",
    )
    assert r_lg.status_code == 200
    assert r_lg.get_json()["doc_name"] == "hop_dong.txt"
    assert "301" in str(r_lg.get_json()["sources"])

    # 5. Trading CSV & JSON file parser (/api/trading/parse-file)
    # Module Trading chỉ được gắn vào app khi bật (trading.enabled / PM_TRADING=1); khi tắt thì thử trên app riêng.
    import app as hub

    tclient = client
    if not any(r.rule == "/api/trading/parse-file" for r in hub.app.url_map.iter_rules()):
        from flask import Flask

        from core import auth as _auth
        from modules.trading import api as trading_api

        tapp = Flask("trading_parse_test")
        tapp.config["TESTING"] = True
        _auth.init_app(tapp)
        trading_api.init_app(tapp)
        tclient = tapp.test_client()
    r_tr_csv = tclient.post(
        "/api/trading/parse-file",
        data={"file": (io.BytesIO(b"Date,Close,Volume\n2026-12-15,150.5,2000000\n"), "prices.csv")},
        content_type="multipart/form-data",
    )
    assert r_tr_csv.status_code == 200
    assert r_tr_csv.get_json()["rows"] == 2
    assert "150.5" in r_tr_csv.get_json()["preview_text"]

    r_tr_json = tclient.post(
        "/api/trading/parse-file",
        data={"file": (io.BytesIO(b'[{"Ticker":"FPT","Side":"BUY","Qty":1000}]'), "trades.json")},
        content_type="multipart/form-data",
    )
    assert r_tr_json.status_code == 200
    assert "Ticker,Side,Qty" in r_tr_json.get_json()["preview_text"]

    # 6. Projects AI task breakdown (/api/workspace/projects/<id>/ai-tasks)
    p_res = client.post("/api/workspace/projects", json={"name": "Dự án Test AI Tasks", "description": "Tự động hóa PM"})
    assert p_res.status_code == 201
    pid = p_res.get_json()["project"]["id"]
    r_tasks = client.post(f"/api/workspace/projects/{pid}/ai-tasks", json={"goal": "Hoàn thành sprint 1"})
    assert r_tasks.status_code == 200
    t_body = r_tasks.get_json()
    assert t_body["ok"] is True
    assert len(t_body["added"]) >= 5
    assert len(t_body["project"]["tasks"]) >= 5
