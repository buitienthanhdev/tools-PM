"""Kiểm tra gia cố bảo mật (audit 2026-12-23): sandbox Python, rate limit, admin thật, SSRF."""

import os
import sys
import tempfile

import pytest

from core import tool_registry as tr

ATTACKS = [
    "import importlib\nimportlib.import_module('o'+'s').system('echo hi')",
    "import os\nos.popen('echo hi').read()",
    "import os\nos.startfile('notepad')",
    "print(().__class__.__bases__[0].__subclasses__())",
    "import ctypes\nctypes.windll.kernel32.GetTickCount()",
    "s=__builtins__",
    "import socket\nsocket.create_connection(('1.1.1.1',80))",
    "from pathlib import Path\nPath('x').write_text('1')",
    "import os\nos.environ['X']",
]


@pytest.mark.parametrize("code", ATTACKS)
def test_ast_blocks_known_attacks(code):
    assert not tr._is_python_code_safe(code)


def _run(code, tmp):
    import subprocess
    script = os.path.join(tmp, "run.py")
    with open(script, "w", encoding="utf-8") as f:
        f.write(code)
    return subprocess.run([sys.executable, "-I", tr._PY_RUNNER, script, tmp], cwd=tmp, env=tr._sandbox_env(tmp),
                          capture_output=True, text=True, timeout=30)


def test_runner_blocks_what_ast_misses():
    """Mã qua được bộ lọc AST nhưng audit hook phải chặn."""
    secret = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pyproject.toml")
    root = os.path.abspath(os.sep).replace("\\", "/")  # gốc ổ đĩa (Windows) hoặc / (Linux)
    with tempfile.TemporaryDirectory() as tmp:
        for code in (f"print(open(r'{secret}').read())",
                     f"open(r'{secret}.x','w').write('1')",
                     f"import os\nos.mkdir(r'{root}zx_should_not_exist')",
                     f"import os\nprint(os.listdir('{root}'))"):
            assert tr._is_python_code_safe(code), code
            r = _run(code, tmp)
            assert r.returncode != 0 and "Sandbox" in r.stderr, (code, r.stdout, r.stderr)
    assert not os.path.exists(f"{root}zx_should_not_exist")


def test_runner_allows_normal_analysis():
    with tempfile.TemporaryDirectory() as tmp:
        code = ("import csv, statistics, json, math\n"
                "open('out.csv','w').write('a,b\\n1,2\\n')\n"
                "rows=list(csv.DictReader(open('out.csv')))\n"
                "print(json.dumps({'mean': statistics.mean([1,2,3]), 'n': len(rows), 'r': math.sqrt(16)}))\n")
        assert tr._is_python_code_safe(code)
        r = _run(code, tmp)
        assert r.returncode == 0, r.stderr
        assert '"mean": 2' in r.stdout and '"n": 1' in r.stdout


def test_sandbox_env_has_no_secrets(monkeypatch):
    monkeypatch.setenv("PM_ADMIN_PASSWORD", "x")
    monkeypatch.setenv("PM_SEARCH_API_KEY", "y")
    env = tr._sandbox_env("C:/t")
    assert "PM_ADMIN_PASSWORD" not in env and "PM_SEARCH_API_KEY" not in env


# ── Rate limit, admin thật, CORS ─────────────────────────────
@pytest.fixture()
def hub_app(tmp_path, monkeypatch):
    monkeypatch.setenv("PM_RATE_LIMIT", "1")
    import app as hub
    from core import ratelimit
    ratelimit._hits.clear()
    yield hub.app
    ratelimit._hits.clear()


def test_rate_limit_returns_429(hub_app):
    c = hub_app.test_client()
    codes = [c.post("/api/ai/invoke", json={"tool": "nope", "arguments": {}}).status_code for _ in range(25)]
    assert 429 in codes and codes[0] != 429
    r = c.post("/api/ai/invoke", json={})
    assert r.status_code == 429 and r.headers.get("Retry-After")
    assert c.get("/api/ping").status_code == 200  # GET công khai không bị ảnh hưởng


def test_cf_ip_only_trusted_from_loopback(hub_app):
    c = hub_app.test_client()
    for _ in range(21):
        c.post("/api/ai/invoke", json={}, headers={"CF-Connecting-IP": "9.9.9.9"})
    assert c.post("/api/ai/invoke", json={}, headers={"CF-Connecting-IP": "8.8.8.8"}).status_code != 429


def test_admin_routes_need_real_admin(hub_app):
    c = hub_app.test_client()
    assert c.get("/api/admin/users").status_code == 403
    assert c.get("/api/admin/analytics/overview").status_code == 403
    assert c.post("/api/gpu/release").status_code == 403


def test_cors_only_open_on_public_api(hub_app):
    c = hub_app.test_client()
    o = {"Origin": "https://evil.example"}
    assert c.get("/api/ai/tools", headers=o).headers.get("Access-Control-Allow-Origin") in ("*", o["Origin"])
    assert c.get("/api/auth/me", headers=o).headers.get("Access-Control-Allow-Origin") is None


# ── Giai đoạn 1: netguard, job store, artifact registry, nhật ký LLM ──
def test_netguard_blocks_internal(monkeypatch):
    from core import netguard
    for u in ("http://127.0.0.1:5000/", "http://localhost/", "http://[::1]/", "http://10.0.0.5/", "file:///etc/passwd",
              "http://user:pw@example.com/", "ftp://example.com/"):
        assert not netguard.is_public_url(u), u
    monkeypatch.setattr(netguard.socket, "getaddrinfo", lambda *a, **k: [(2, 1, 6, "", ("93.184.216.34", 0))])
    assert netguard.is_public_url("https://example.com/x")
    monkeypatch.setattr(netguard.socket, "getaddrinfo",
                        lambda *a, **k: [(2, 1, 6, "", ("93.184.216.34", 0)), (2, 1, 6, "", ("192.168.1.1", 0))])
    assert not netguard.is_public_url("https://mixed.example.com/")  # chỉ cần 1 IP nội bộ là chặn


def test_file_url_to_internal_address_is_blocked(hub_app):
    r = hub_app.test_client().post("/api/ai/upload", json={"file_url": "http://127.0.0.1:5000/api/ping"})
    assert r.status_code >= 400
    assert "chặn" in str(r.get_json()).lower() or "ssrf" in str(r.get_json()).lower()


def test_netguard_fetch_revalidates_redirect(monkeypatch):
    from core import netguard

    class R:
        is_redirect = True
        headers = {"Location": "http://127.0.0.1:11434/api/tags"}
        def close(self): pass
    monkeypatch.setattr(netguard.socket, "getaddrinfo", lambda h, *a, **k: [(2, 1, 6, "", ("127.0.0.1" if h == "127.0.0.1" else "93.184.216.34", 0))])
    monkeypatch.setattr(netguard.requests, "get", lambda *a, **k: R())
    with pytest.raises(netguard.Blocked):
        netguard.fetch("https://example.com/redir")


def test_jobstore_roundtrip_and_migration(tmp_path, monkeypatch):
    from core import jobstore
    monkeypatch.setattr(jobstore, "DB_PATH", str(tmp_path / "jobs.db"))
    monkeypatch.setattr(jobstore, "LEGACY_JSON", str(tmp_path / "jobs.json"))
    import json
    (tmp_path / "jobs.json").write_text(json.dumps({"old": {"id": "old", "status": "completed", "owner": "a"}}), encoding="utf-8")
    assert jobstore.load_all()["old"]["owner"] == "a"
    assert (tmp_path / "jobs.json.migrated").exists()
    jobstore.save_many({"j1": {"id": "j1", "status": "running", "owner": "b", "created_at": 1}})
    jobstore.save_many({"j1": {"id": "j1", "status": "completed", "owner": "b", "created_at": 1}})
    assert jobstore.load_all()["j1"]["status"] == "completed"
    jobstore.delete_many(["j1"])
    assert "j1" not in jobstore.load_all()


def test_jobs_persist_only_changed_and_delete(tmp_path, monkeypatch):
    from core import jobs, jobstore
    save = jobs._save_jobs
    monkeypatch.setattr(jobs, "_save_jobs", lambda: None)  # luồng _persist_loop chạy nền không được chen vào
    monkeypatch.setattr(jobstore, "DB_PATH", str(tmp_path / "jobs.db"))
    monkeypatch.setattr(jobs, "jobs", {"a": {"id": "a", "status": "queued", "created_at": 1}})
    monkeypatch.setattr(jobs, "_saved", {})
    saved = []
    orig = jobstore.save_many
    monkeypatch.setattr(jobstore, "save_many", lambda d: (saved.append(set(d)), orig(d)))
    save()
    save()
    assert saved == [{"a"}]                      # lần 2 không đổi → không ghi
    jobs.jobs["a"]["status"] = "completed"
    save()
    assert saved[-1] == {"a"}
    jobs.jobs.pop("a")
    save()
    assert "a" not in jobstore.load_all()


def test_artifact_registry_and_signed_urls(tmp_path, monkeypatch):
    from core import artifacts
    monkeypatch.setattr(artifacts, "DB_PATH", str(tmp_path / "art.db"))
    (tmp_path / "f.txt").write_text("hello", encoding="utf-8")
    artifacts.register("f.txt", "bao cao.txt", "bot@x", "test", upload_dir=str(tmp_path))
    a = artifacts.get("f.txt")
    assert a["size"] == 5 and a["owner"] == "bot@x" and len(a["sha256"]) == 64 and a["mime"] == "text/plain"
    assert artifacts.list_for("bot@x")[0]["name"] == "bao cao.txt"
    (tmp_path / "f.txt").unlink()
    artifacts.mark_missing(str(tmp_path))
    assert artifacts.get("f.txt")["deleted_at"] and artifacts.list_for("bot@x") == []
    url = artifacts.sign("f.txt", 60)
    q = dict(p.split("=") for p in url.split("?")[1].split("&"))
    assert artifacts.verify("f.txt", q["exp"], q["sig"])
    assert not artifacts.verify("other.txt", q["exp"], q["sig"]) and not artifacts.verify("f.txt", q["exp"], "x")
    assert not artifacts.verify("f.txt", 1, q["sig"])


def test_uploads_require_signature_when_enabled(hub_app, monkeypatch):
    from core import artifacts, config
    from routes import system
    monkeypatch.setitem(config.get(), "uploads", {"require_signature": True})
    d = system.UPLOAD_DIR
    name = "sig_test_file.txt"
    open(os.path.join(d, name), "w").write("x")
    try:
        c = hub_app.test_client()
        assert c.get(f"/uploads/{name}").status_code == 403
        assert c.get(artifacts.sign(name, 60)).status_code == 200
    finally:
        os.remove(os.path.join(d, name))


def test_llm_usage_records_calls_and_errors(tmp_path, monkeypatch):
    from core import llm_usage
    monkeypatch.setattr(llm_usage, "DB_PATH", str(tmp_path / "u.db"))

    @llm_usage.tracked("chat")
    def ok(model, *a, name="tool-a", **kw):
        llm_usage.note_tokens({"prompt_eval_count": 10, "eval_count": 5})
        return "x"

    @llm_usage.tracked("chat")
    def bad(model, *a, name="tool-b", **kw):
        raise RuntimeError("boom")
    ok("m1")
    ok("m1")
    with pytest.raises(RuntimeError):
        bad("m1")
    s = {r["name"]: r for r in llm_usage.summary(1)["by_tool"]}
    assert s["tool-a"]["calls"] == 2 and s["tool-a"]["prompt_tokens"] == 20 and s["tool-a"]["eval_tokens"] == 10
    assert s["tool-b"]["errors"] == 1
    assert llm_usage.summary(1)["recent_errors"][0]["error"] == "boom"


def test_admin_llm_usage_needs_admin(hub_app):
    assert hub_app.test_client().get("/api/admin/llm/usage").status_code == 403
