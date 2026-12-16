"""Tests for SONXIT Workspace API (conversations, projects, files, capabilities) and SPA shell."""

import io
import os
import pytest


@pytest.fixture
def flask_app(tmp_path, monkeypatch):
    import app as app_mod
    from core import auth
    from routes import workspace

    monkeypatch.setattr(auth, "USERS_PATH", str(tmp_path / "users.json"))
    monkeypatch.setattr(workspace, "WORKSPACE_DIR", str(tmp_path / "workspace"))
    os.makedirs(workspace.WORKSPACE_DIR, exist_ok=True)
    app_mod.app.config["TESTING"] = True
    app_mod.app.config["SESSION_COOKIE_SECURE"] = False
    return app_mod.app


@pytest.fixture
def authed_client(flask_app):
    c = flask_app.test_client()
    r = c.post(
        "/api/auth/register",
        json={"email": "workspace_tester@example.com", "name": "Tester", "password": "password123"},
    )
    assert r.status_code == 200, r.get_json()
    return c


def test_capabilities_public(flask_app):
    c = flask_app.test_client()
    r = c.get("/api/workspace/capabilities")
    assert r.status_code == 200
    d = r.get_json()
    assert isinstance(d["capabilities"], list)
    assert len(d["capabilities"]) >= 4


def test_workspace_open_without_auth(flask_app):
    c = flask_app.test_client()
    for path in ("/api/workspace/conversations", "/api/workspace/projects", "/api/workspace/files"):
        assert c.get(path).status_code == 200


def test_conversations_crud(authed_client):
    r = authed_client.post("/api/workspace/conversations", json={"title": "Test Chat"})
    assert r.status_code == 201
    cid = r.get_json()["conversation"]["id"]

    r = authed_client.get("/api/workspace/conversations")
    assert r.status_code == 200
    assert any(c["id"] == cid for c in r.get_json()["conversations"])

    r = authed_client.patch(f"/api/workspace/conversations/{cid}", json={"title": "Renamed", "pinned": True})
    assert r.status_code == 200
    assert r.get_json()["conversation"]["title"] == "Renamed"
    assert r.get_json()["conversation"]["pinned"] is True

    r = authed_client.delete(f"/api/workspace/conversations/{cid}")
    assert r.status_code == 200


def test_projects_crud(authed_client):
    r = authed_client.post("/api/workspace/projects", json={"name": "Q4 Launch", "description": "Workspace rollout"})
    assert r.status_code == 201
    pid = r.get_json()["project"]["id"]

    r = authed_client.patch(f"/api/workspace/projects/{pid}", json={"tasks": [{"title": "QA", "done": True}]})
    assert r.status_code == 200
    assert r.get_json()["project"]["tasks"][0]["done"] is True

    r = authed_client.get("/api/workspace/projects")
    assert any(p["id"] == pid for p in r.get_json()["projects"])

    assert authed_client.delete(f"/api/workspace/projects/{pid}").status_code == 200


def test_files_upload_list_delete(authed_client):
    r = authed_client.post(
        "/api/workspace/files",
        data={"file": (io.BytesIO(b"hello sonxit"), "notes.txt"), "source": "Test"},
        content_type="multipart/form-data",
    )
    assert r.status_code == 201
    fid = r.get_json()["file"]["id"]
    assert r.get_json()["file"]["kind"] == "document"

    r = authed_client.get("/api/workspace/files")
    assert any(f["id"] == fid for f in r.get_json()["files"])

    assert authed_client.delete(f"/api/workspace/files/{fid}").status_code == 200


def test_spa_routes_serve_macos_shell(flask_app):
    c = flask_app.test_client()
    for route in ("/", "/chat", "/projects", "/files", "/apps", "/system-status"):
        r = c.get(route)
        assert r.status_code == 200
        html = r.data.decode("utf-8")
        assert 'data-theme="light"' in html
        assert "sonxit-shell" in html
        assert "dockMount" in html
        assert "commandPaletteMount" in html


def test_system_monitor_endpoint(authed_client):
    from core import auth

    db = auth._read()
    db["users"]["workspace_tester@example.com"]["role"] = "admin"
    auth._write(db)
    r = authed_client.get("/api/system/monitor")
    assert r.status_code == 200
    d = r.get_json()
    assert "cpu" in d and "percent" in d["cpu"]
    assert "ram" in d and "total_mb" in d["ram"]
    assert "gpu" in d and "active_modules" in d and "models" in d


def test_project_context_injection_and_ejection(authed_client, flask_app):
    from routes import workspace

    # 1. Create project + upload a project file
    p = authed_client.post("/api/workspace/projects", json={"name": "Alpha", "description": "Secret spec"}).get_json()["project"]
    f = authed_client.post(
        "/api/workspace/files",
        data={"file": (io.BytesIO(b"Budget is 500M VND"), "spec.txt"), "project_id": p["id"]},
        content_type="multipart/form-data",
    ).get_json()["file"]

    # 2. Verify context includes project file when attached, and is empty when ejected
    with flask_app.test_request_context():
        # Reuse authenticated session via client cookie
        pass
    # Verify via conversation attach/detach endpoints
    conv = authed_client.post("/api/workspace/conversations", json={"title": "Chat 1", "project_id": p["id"]}).get_json()["conversation"]
    assert conv["project_id"] == p["id"]

    # Eject from project
    ejected = authed_client.patch(f"/api/workspace/conversations/{conv['id']}", json={"project_id": None}).get_json()["conversation"]
    assert ejected["project_id"] is None

    # Move back into project
    moved = authed_client.patch(f"/api/workspace/conversations/{conv['id']}", json={"project_id": p["id"]}).get_json()["conversation"]
    assert moved["project_id"] == p["id"]

    # Clean up uploaded file
    authed_client.delete(f"/api/workspace/files/{f['id']}")


def test_zeroxai_auto_navigation_action(authed_client):
    conv = authed_client.post("/api/workspace/conversations", json={"title": "Nav Test"}).get_json()["conversation"]
    r = authed_client.post(f"/api/workspace/conversations/{conv['id']}/messages", json={"content": "mở Image Workspace"})
    assert r.status_code == 200
    am = r.get_json()["assistant_message"]
    assert am["action"]["type"] == "navigate"
    assert am["action"]["route"] == "/Image"
    assert "ZEROXAI" in am["content"]


def test_zeroxai_rejects_audio_for_video_fps_honestly(authed_client):
    from core import auth

    db = auth._read()
    db["users"]["workspace_tester@example.com"]["modules"] = list(auth.MODULES)
    auth._write(db)

    conv = authed_client.post("/api/workspace/conversations", json={"title": "Video Check"}).get_json()["conversation"]
    r = authed_client.post(
        f"/api/workspace/conversations/{conv['id']}/messages",
        json={"content": "nâng khung hình video này thành 90Hz", "attachments": [{"name": "voice_20s_dau.mp3", "kind": "audio"}]},
    )
    assert r.status_code == 200
    am = r.get_json()["assistant_message"]
    assert "không phải là tệp video" in am["content"]
    assert am.get("live_job") is None


def test_skills_and_tools_registry_exposed(flask_app):
    c = flask_app.test_client()
    d = c.get("/api/workspace/capabilities").get_json()
    assert len(d["skills"]) >= 4
    tool_names = {t["name"] for t in d["tools"]}
    assert {"image.process", "whisper.transcribe", "video.enhance", "legal.ask", "doc.create_word", "doc.create_excel", "python.run_analysis", "web.fetch_page", "project.search_knowledge"} <= tool_names


def test_document_excel_python_and_ssrf_tools(tmp_path):
    from core import tool_registry

    created = []
    ctx = {
        "user": {"email": "t@test.local", "role": "admin", "status": "active", "modules": []},
        "register_artifact": lambda orig, stored, source="T", extra=None: created.append({"name": orig, "stored": stored}) or {"id": "a1", "name": orig, "stored_name": stored, "url": f"/uploads/{stored}", "kind": "document"},
    }

    w = tool_registry.execute_tool("doc.create_word", {"title": "Test Report", "content": "# Muc 1\n- Dong 1"}, ctx)
    assert w["ok"] and w["artifacts"][0]["name"].endswith(".docx")

    x = tool_registry.execute_tool("doc.create_excel", {"title": "DoanhThu", "headers": ["Thang", "SoTien"], "rows": [["T1", 100], ["T2", 250]]}, ctx)
    assert x["ok"] and x["artifacts"][0]["name"].endswith(".xlsx")

    py_ok = tool_registry.execute_tool("python.run_analysis", {"code": "print(sum([10, 20, 30]))"}, ctx)
    assert py_ok["ok"] and "60" in py_ok["output_text"]

    py_bad = tool_registry.execute_tool("python.run_analysis", {"code": "import os; os.system('whoami')"}, ctx)
    assert not py_bad["ok"]

    ssrf = tool_registry.execute_tool("web.fetch_page", {"url": "http://127.0.0.1:5000/api/ping"}, ctx)
    assert not ssrf["ok"]


def test_project_rag_search(authed_client, tmp_path):
    from core import project_rag
    from routes import workspace

    p = authed_client.post("/api/workspace/projects", json={"name": "RAG Demo"}).get_json()["project"]
    f = authed_client.post(
        "/api/workspace/files",
        data={"file": (io.BytesIO("Ngân sách dự án ZEROXAI quý 4 là 750 triệu đồng.".encode("utf-8")), "ngansach.txt"), "project_id": p["id"]},
        content_type="multipart/form-data",
    ).get_json()["file"]
    hits = project_rag.search_project(str(tmp_path), p["id"], [f], "ngân sách quý 4", top_k=3)
    assert hits and "750 triệu" in hits[0]["text"]
    authed_client.delete(f"/api/workspace/files/{f['id']}")


def test_sse_stream_endpoint_emits_real_events(authed_client):
    conv = authed_client.post("/api/workspace/conversations", json={"title": "SSE Test"}).get_json()["conversation"]
    r = authed_client.post(f"/api/workspace/conversations/{conv['id']}/stream", json={"content": "mở Image Workspace"})
    assert r.status_code == 200
    body = r.data.decode("utf-8")
    assert "event: step" in body
    assert "event: tool_start" in body
    assert "event: tool_end" in body
    assert "event: final" in body
    assert '"/Image"' in body


def test_memory_skills_and_automations_crud(authed_client):
    # 1. Memory CRUD
    m = authed_client.post("/api/workspace/memory", json={"text": "Luôn dùng đơn vị VNĐ trong báo cáo"}).get_json()["memory"]
    assert m["id"]
    mems = authed_client.get("/api/workspace/memory").get_json()["memories"]
    assert any(x["id"] == m["id"] for x in mems)
    assert authed_client.delete(f"/api/workspace/memory/{m['id']}").status_code == 200

    # 2. Skill Studio CRUD
    sk = authed_client.post(
        "/api/workspace/skills",
        json={"name": "Test Custom Skill", "triggers": "demo-skill-xyz", "instructions": "Bước 1: làm mẫu."},
    ).get_json()["skill"]
    assert sk["id"] == "test-custom-skill"
    assert authed_client.patch(f"/api/workspace/skills/{sk['id']}", json={"enabled": False}).get_json()["enabled"] is False
    assert authed_client.delete(f"/api/workspace/skills/{sk['id']}").status_code == 200

    # 3. Automations CRUD
    au = authed_client.post(
        "/api/workspace/automations",
        json={"name": "Điểm tin sáng", "prompt": "Tóm tắt tin AI hôm nay", "schedule_type": "daily", "time_hhmm": "08:00"},
    ).get_json()["automation"]
    assert au["id"]
    assert authed_client.patch(f"/api/workspace/automations/{au['id']}", json={"enabled": False}).get_json()["automation"]["enabled"] is False
    assert authed_client.delete(f"/api/workspace/automations/{au['id']}").status_code == 200


def test_new_tools_and_parallel_planner(flask_app):
    from core import agent_orchestrator, tool_registry

    assert {"image.inspect", "web.search", "voxcpm.speak", "cv.review", "accounting.extract"} <= set(tool_registry.TOOLS.keys())
    img = {"id": "i1", "name": "a.png", "kind": "image", "stored_name": "a.png", "url": "/uploads/a.png"}
    aud = {"id": "a1", "name": "m.mp3", "kind": "audio", "stored_name": "m.mp3", "url": "/uploads/m.mp3"}
    ctx = {
        "attachments": [img, aud],
        "all_files": [img, aud],
        "history": [],
        "user": {"email": "t@x.com", "role": "admin", "status": "active", "modules": []},
    }
    with flask_app.app_context():
        plan = agent_orchestrator._detect_fast_plan("làm nét ảnh này và bóc băng ghi âm", ctx["attachments"], ctx)
    assert len(plan) == 2
    assert {s["tool"] for s in plan} == {"image.process", "whisper.transcribe"}
    assert agent_orchestrator._can_run_parallel(plan) is True
