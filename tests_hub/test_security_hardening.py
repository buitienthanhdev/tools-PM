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
    with tempfile.TemporaryDirectory() as tmp:
        for code in (f"print(open(r'{secret}').read())",
                     f"open(r'{secret}.x','w').write('1')",
                     "import os\nos.mkdir(r'C:/zx_should_not_exist')",
                     "import os\nprint(os.listdir('C:/'))"):
            assert tr._is_python_code_safe(code), code
            r = _run(code, tmp)
            assert r.returncode != 0 and "Sandbox" in r.stderr, (code, r.stdout, r.stderr)
    assert not os.path.exists("C:/zx_should_not_exist")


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
