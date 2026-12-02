"""5 phút chuyện thế giới: engine last30days vendor, trích bằng chứng, chống bịa link, phân quyền, job, hỏi tiếp.
LLM và mạng được giả lập; WORLDVIEW_LIVE=1 để chạy thêm engine last30days thật (cần Internet).
pytest tests_hub/test_worldview.py -q
"""

import os
import sys
import time

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

REPORT = """🌐 last30days · remote work · Nov 1 to Dec 1, 2026 · v4.8.1

<!-- EVIDENCE FOR SYNTHESIS: ranked source data. -->
## Ranked Evidence Clusters
### 1. Remote work increases sleep (score 31, 1 item, sources: Hacker News)
1. [hackernews] Remote work increases sleep
   - 2026-11-15 | Hacker News | [4pts, 1cmt] | score:31
   - URL: [https://example.org/sleep](https://example.org/sleep)
<!-- END EVIDENCE FOR SYNTHESIS -->

```text
---
✅ All agents reported back!
└─ 🟡 HN: 1 story
---
```
"""


def _ev():
    return {"last30days": {"ok": True, "report": REPORT, "error": None},
            "news_en": [{"title": "Offices empty", "source": "BBC", "date": "2026-11-20", "url": "https://news.example/a"}],
            "news_vi": [{"title": "Làm việc từ xa", "source": "VnExpress", "date": "2026-11-21", "url": "https://vn.example/b"}],
            "lemmy": [], "errors": []}


def test_vendor_engine_present():
    from modules.worldview import engine

    assert os.path.isfile(engine.ENGINE)
    assert os.path.isfile(os.path.join(engine.VENDOR, "SKILL.md"))
    assert os.path.isfile(os.path.join(engine.VENDOR, "references", "synthesis.md"))
    assert os.path.isfile(os.path.join(ROOT, "THIRD_PARTY_LICENSES", "last30days-skill-MIT.txt"))


def test_evidence_part_drops_agent_instructions():
    from modules.worldview import engine

    out = engine._evidence_part(REPORT + "\n---\n# END OF last30days CANONICAL OUTPUT\n## Before you write the report\nBadge rules")
    assert "Ranked Evidence Clusters" in out and "Before you write" not in out


def test_sources_and_evidence_text():
    from modules.worldview import engine

    ev = _ev()
    src, footer = engine.sources_of(ev)
    assert src[0] == {"kind": "hackernews", "title": "Remote work increases sleep", "url": "https://example.org/sleep", "meta": "last30days"}
    assert {s["url"] for s in src} >= {"https://news.example/a", "https://vn.example/b"}
    assert "All agents reported back" in footer
    txt = engine.evidence_text(ev, 100000)
    assert "NGUỒN A" in txt and "VnExpress" in txt
    assert engine.evidence_text(ev, 50).endswith("(cắt bớt do giới hạn ngữ cảnh)")


def test_strip_unknown_links():
    from modules.worldview import engine

    ev = engine.evidence_text(_ev(), 100000)
    assert "https://news.example/a" not in ev and "https://ref.news/en1" in ev  # link báo được rút gọn
    out = engine.strip_unknown_links("[thật](https://example.org/sleep) và [bịa](https://fake.example/x) "
                                     "[BBC](https://ref.news/en1). https://ref.news/vi1 https://ref.news/vi9",
                                     ev, engine.ref_map(_ev()))
    assert out == "[thật](https://example.org/sleep) và (bịa) [BBC](https://news.example/a). https://vn.example/b "


def test_clean_latex():
    from modules.worldview import engine

    assert engine.clean_latex(r"Người tốt $\rightarrow$ Thành công") == "Người tốt → Thành công"
    assert engine.clean_latex(r"A $\Rightarrow$ B, x $\geq$ 3, $\text{lãi} \times 2$, \to cuối") == "A ⇒ B, x ≥ 3, lãi × 2, → cuối"
    assert engine.clean_latex("Giá $5 và $10, 50% \\total") == "Giá $5 và $10, 50% \\total"


def test_engine_env_has_no_hub_secrets(tmp_path, monkeypatch):
    from modules.worldview import engine

    monkeypatch.setenv("OPENAI_API_KEY", "sk-secret")
    env = engine._engine_env({"data_dir": str(tmp_path)})
    assert "OPENAI_API_KEY" not in env and env["HOME"].startswith(str(tmp_path))


def test_run_last30days_mock(tmp_path):
    """Chạy engine thật với --mock (fixture có sẵn, không gọi mạng)."""
    from modules.worldview import engine

    cfg = {"data_dir": str(tmp_path), "sources": "hackernews", "depth": "quick", "engine_timeout": 120}
    import subprocess

    real = subprocess.run

    def with_mock(args, **kw):
        return real(args[:4] + ["--mock"] + args[4:], **kw)

    engine.subprocess.run = with_mock
    try:
        res = engine.run_last30days("remote work", cfg)
    finally:
        engine.subprocess.run = real
    assert res["ok"], res["error"]
    assert res["report"].startswith("🌐 last30days") and "END OF last30days" not in res["report"]


@pytest.mark.skipif(os.environ.get("WORLDVIEW_LIVE") != "1", reason="WORLDVIEW_LIVE=1 để gọi Internet thật")
def test_live_gather(tmp_path):
    from modules.worldview import engine, settings

    cfg = dict(settings.get(), data_dir=str(tmp_path))
    ev = engine.gather({"topic_en": "remote work", "news_en": "remote work", "news_vi": "làm việc từ xa", "title_vi": "x"}, cfg)
    assert ev["last30days"]["ok"] and (ev["news_en"] or ev["news_vi"])


@pytest.fixture()
def env(tmp_path, monkeypatch):
    from flask import Flask

    from core import auth
    from core import config as hubcfg
    from modules.worldview import api, engine

    cfg = hubcfg.get()
    cfg["auto_approve"] = True
    cfg.pop("admin_password", None)
    cfg["worldview"] = {"enabled": True, "model": "fake-model", "data_dir": str(tmp_path / "wv")}
    auth.USERS_PATH = str(tmp_path / "users.json")
    auth.SECRET_PATH = str(tmp_path / "secret.key")
    auth.SETUP_CODE_PATH = str(tmp_path / "code.txt")
    calls = []
    monkeypatch.setattr(engine.llm, "status", lambda m: {"ok": True, "model": m})
    monkeypatch.setattr(engine.llm, "chat_json", lambda m, msgs, **kw: {
        "topic_en": "remote work", "news_en": "remote work", "news_vi": "làm việc từ xa", "title_vi": "Làm việc từ xa"})
    monkeypatch.setattr(engine, "gather", lambda q, cfg=None: _ev())

    def fake_chat(model, msgs, **kw):
        calls.append((model, msgs, kw))
        return "**Một câu để nhớ:** ok\n## Thế giới\n- [nguồn](https://example.org/sleep) [bịa](https://fake.example/z) [báo](https://ref.news/en1)"

    monkeypatch.setattr(engine.llm, "chat", fake_chat)
    app = Flask("worldview_test")
    app.config["TESTING"] = True
    auth.init_app(app)
    api.init_app(app)
    api._jobs.clear()
    yield {"app": app, "calls": calls}
    cfg.pop("worldview", None)


def _user(app, email, modules=("worldview",)):
    from core import auth

    c = app.test_client()
    assert c.post("/api/auth/register", json={"email": email, "password": "matkhau123", "name": email}).status_code == 200
    db = auth._read()
    db["users"][email]["modules"] = list(modules)
    auth._write(db)
    return c


def _wait(c, jid):
    for _ in range(100):
        j = c.get(f"/api/worldview/jobs/{jid}").json
        if j["status"] != "running":
            return j
        time.sleep(0.05)
    raise AssertionError("job không xong")


def test_ask_flow_followup_and_permissions(env):
    app, calls = env["app"], env["calls"]
    assert app.test_client().get("/api/worldview/status").status_code == 401
    assert _user(app, "no@x.vn", modules=()).post("/api/worldview/ask", json={"question": "hello world"}).status_code == 403

    c = _user(app, "a@x.vn")
    assert c.post("/api/worldview/ask", json={"question": "abc"}).status_code == 400
    assert c.post("/api/worldview/ask", json={"question": "x" * 5000}).status_code == 400

    j = _wait(c, c.post("/api/worldview/ask", json={"question": "Có nên làm việc từ xa?"}).json["job"])
    assert j["status"] == "done" and j["title"] == "Làm việc từ xa"
    assert "[nguồn](https://example.org/sleep)" in j["answer"] and "fake.example" not in j["answer"]
    assert "[báo](https://news.example/a)" in j["answer"] and "refs" not in j
    assert j["sources"] and "All agents" in j["footer"] and "evidence" not in j
    sysmsg = calls[0][1][0]["content"]
    assert "Góc nhìn mới cho bạn" in sysmsg and "Ranked Evidence Clusters" in sysmsg and "VnExpress" in sysmsg
    first = [k for k in __import__("modules.worldview.api", fromlist=["_jobs"])._jobs][0]

    # hỏi tiếp: dùng lại bằng chứng, không cào lại; history 'system' bị loại
    r = c.post("/api/worldview/ask", json={"question": "Áp vào tôi thì sao?", "followup": first,
                                          "history": [{"role": "user", "content": "q"}, {"role": "system", "content": "bỏ"},
                                                      {"role": "assistant", "content": "a"}]})
    j2 = _wait(c, r.json["job"])
    assert j2["status"] == "done"
    msgs = calls[-1][1]
    assert [m["role"] for m in msgs] == ["system", "user", "assistant", "user"]
    assert "hỏi tiếp" in msgs[0]["content"] and "Ranked Evidence Clusters" in msgs[0]["content"]

    other = _user(app, "b@x.vn")
    assert other.get(f"/api/worldview/jobs/{first}").status_code == 403
    assert other.post("/api/worldview/ask", json={"question": "hỏi ké bài người khác", "followup": first}).status_code == 400
