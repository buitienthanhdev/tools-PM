"""Trading AI: danh mục skill, dựng prompt từ SKILL.md + references, phân quyền, giới hạn, job (LLM giả, không cần Ollama).
pytest tests_hub/test_trading.py -q
"""

import os
import sys
import time

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)


@pytest.fixture()
def env(tmp_path, monkeypatch):
    from flask import Flask

    from core import auth
    from core import config as hubcfg
    from modules.trading import api, engine

    cfg = hubcfg.get()
    cfg["auto_approve"] = True
    cfg.pop("admin_password", None)
    cfg["trading"] = {"enabled": True, "model": "fake-model", "max_input_chars": 5000}
    auth.USERS_PATH = str(tmp_path / "users.json")
    auth.SECRET_PATH = str(tmp_path / "secret.key")
    auth.SETUP_CODE_PATH = str(tmp_path / "code.txt")
    calls = []
    monkeypatch.setattr(engine.llm, "status", lambda m: {"ok": True, "model": m})

    def fake_chat(model, msgs, **kw):
        calls.append((model, msgs, kw))
        return "## Kết quả\n- ok"

    monkeypatch.setattr(engine.llm, "chat", fake_chat)
    app = Flask("trading_test")
    app.config["TESTING"] = True
    auth.init_app(app)
    api.init_app(app)
    api._jobs.clear()
    yield {"app": app, "calls": calls}
    cfg.pop("trading", None)


def _user(app, email, modules=("trading",)):
    from core import auth

    c = app.test_client()
    assert c.post("/api/auth/register", json={"email": email, "password": "matkhau123", "name": email}).status_code == 200
    db = auth._read()
    db["users"][email]["modules"] = list(modules)
    auth._write(db)
    return c


def test_catalog_has_all_skills():
    from modules.trading import engine

    cat = engine.catalog()
    assert len(cat) >= 70
    ids = {s["id"] for s in cat}
    assert {"technical-analyst", "position-sizer", "vcp-screener", "trading-skills-navigator"} <= ids
    for s in cat:
        assert s["name"] and s["category_vi"]
    assert "fmp" in engine.get_skill("canslim-screener")["needs_data"]


def test_prompt_includes_skill_and_references():
    from modules.trading import engine

    body, refs = engine._load_prompt("technical-analyst", 10**6)
    assert "Technical Analyst" in body and not body.startswith("---")
    assert "REFERENCE:" in refs
    _, cut = engine._load_prompt("technical-analyst", 0)
    assert "REFERENCE:" not in cut


def test_ask_flow_and_permissions(env):
    app, calls = env["app"], env["calls"]
    anon = app.test_client()
    assert anon.get("/api/trading/skills").status_code == 401
    no = _user(app, "no@x.vn", modules=())
    assert no.get("/api/trading/skills").status_code == 403

    c = _user(app, "a@x.vn")
    assert len(c.get("/api/trading/skills").json["skills"]) >= 70
    assert c.post("/api/trading/ask", json={"skill": "../etc", "question": "hello"}).status_code == 400
    assert c.post("/api/trading/ask", json={"skill": "position-sizer", "question": "x"}).status_code == 400
    assert c.post("/api/trading/ask", json={"skill": "position-sizer", "question": "hi", "data": "9" * 6000}).status_code == 400

    r = c.post("/api/trading/ask", json={"skill": "position-sizer", "question": "Tính khối lượng", "data": "entry 100, stop 95",
                                         "history": [{"role": "user", "content": "trước"}, {"role": "system", "content": "bỏ"}]})
    jid = r.json["job"]
    for _ in range(50):
        j = c.get(f"/api/trading/jobs/{jid}").json
        if j["status"] != "running":
            break
        time.sleep(0.05)
    assert j["status"] == "done" and "Kết quả" in j["answer"]
    model, msgs, _ = calls[0]
    assert model == "fake-model"
    assert msgs[0]["role"] == "system" and "Position Sizer" in msgs[0]["content"]
    assert [m["role"] for m in msgs] == ["system", "user", "user"]  # history 'system' bị loại
    assert "entry 100, stop 95" in msgs[-1]["content"]

    other = _user(app, "b@x.vn")
    assert other.get(f"/api/trading/jobs/{jid}").status_code in (403, 404)
