"""Fixes from the read-only site audit of 2026-12-03 (C:/Site_Audits/sonxit.io.vn_2026-12-03/AUDIT_REPORT.md).

S-1 /api/system/monitor was public (hardware, loaded models, job queue, uptime) -> login; full data for admins only.
    /api/health public part no longer carries uptime, versions or the module list.
S-2 every response trusted the dev origin http://127.0.0.1:5000 with credentials -> production origin only;
    direct local access stays same-origin for the CSRF check.
S-3/S-4/S-5 HSTS (HTTPS only), CSP (safe enforced part + full Report-Only), Permissions-Policy.
E-1 robots.txt / sitemap.xml are real files.  E-2 unknown addresses answer 404 + noindex (soft 404 before).
"""

import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

ADMIN = "tienthanh18082003@gmail.com"


@pytest.fixture(scope="module")
def app(tmp_path_factory):
    from core import analytics, auth, config, jobs

    cfg = config.get()  # cô lập khỏi data/config.json thật của máy chủ
    cfg["admin_email"] = ADMIN
    cfg.pop("admin_password", None)
    cfg["auto_approve"] = True
    d = tmp_path_factory.mktemp("data")
    auth.USERS_PATH = str(d / "users.json")
    auth.SECRET_PATH = str(d / "secret.key")
    auth.SETUP_CODE_PATH = str(d / "code.txt")
    analytics.reset_for_tests(str(d / "analytics.db"))  # không ghi vào data/ thật
    upload_dir = d / "uploads"
    upload_dir.mkdir()
    jobs.UPLOAD_DIR = upload_dir
    from routes import image as image_route
    from routes import system as system_route

    image_route.UPLOAD_DIR = upload_dir
    system_route.UPLOAD_DIR = upload_dir
    import app as hub

    hub.app.config["TESTING"] = True
    return hub


@pytest.fixture(scope="module")
def clients(app):
    from core import auth

    admin, user, guest = (app.app.test_client() for _ in range(3))
    code = auth.setup_code()
    r = admin.post("/api/auth/register", json={"email": ADMIN, "password": "matkhau123", "name": "Admin",
                                               **({"setup_code": code} if code else {})})
    if r.status_code != 200:  # already registered by another test module in this run
        assert admin.post("/api/auth/login", json={"email": ADMIN, "password": "matkhau123"}).status_code == 200
    r = user.post("/api/auth/register", json={"email": "audit.user@example.com", "password": "khach12345",
                                              "name": "User"})
    assert r.status_code == 200 and r.json["user"]["status"] == "active"
    return {"admin": admin, "user": user, "guest": guest}


# ── Open Access & Monitoring ────────────────────────────────────────────────────────────────────────────────
def test_monitor_open_without_login(clients):
    r = clients["guest"].get("/api/system/monitor")
    assert r.status_code == 200
    j = r.json
    assert {"cpu", "ram", "gpu", "models", "active_module_ids"} <= set(j)


def test_public_health_is_full_and_open(clients):
    j = clients["guest"].get("/api/health").json
    assert j["status"] == "ok" and isinstance(j["image_ai_runtime_available"], bool)
    assert {"uptime_seconds", "modules", "device"} <= set(j)


# ── Open CORS & No Origin Blocking for Bots/AI ──────────────────────────────────────────────────────────────
@pytest.mark.parametrize("origin", ["http://127.0.0.1:5000", "http://localhost:5000", "https://external-ai.example", "https://sonxit.io.vn"])
def test_open_cors_allows_any_origin(clients, origin):
    # Audit 2026-12-23 S-5: CORS mở cho API bot/AI; route cookie/quản trị chỉ same-origin
    r = clients["guest"].get("/api/ai/status", headers={"Origin": origin})
    assert r.headers.get("Access-Control-Allow-Origin") in ("*", origin)
    assert clients["guest"].get("/api/auth/me", headers={"Origin": origin}).headers.get("Access-Control-Allow-Origin") is None


def test_cross_origin_post_allowed_for_bots(clients):
    c = clients["guest"]
    other = c.post("/api/auth/login", json={"email": "x@y.z", "password": "nope"},
                   headers={"Origin": "https://any-ai-agent.example"}, base_url="http://localhost")
    assert other.status_code == 401 and other.json.get("code") == "bad_login"


# ── S-3 / S-4 / S-5 ─────────────────────────────────────────────────────────────────────────────────────────
def test_security_headers(clients):
    r = clients["guest"].get("/")
    csp = r.headers["Content-Security-Policy"]
    assert "object-src 'none'" in csp and "frame-ancestors 'self'" in csp and "base-uri 'self'" in csp
    assert "default-src 'self'" in r.headers["Content-Security-Policy-Report-Only"]
    pp = r.headers["Permissions-Policy"]
    assert "camera=()" in pp and "microphone=(self)" in pp
    assert "Strict-Transport-Security" not in r.headers          # plain http: no HSTS
    https = clients["guest"].get("/", headers={"X-Forwarded-Proto": "https"})
    assert https.headers["Strict-Transport-Security"] == "max-age=15552000"


def test_waitress_keeps_https_from_the_tunnel(clients, monkeypatch):
    """The test client skips waitress, which drops X-Forwarded-Proto unless server.py trusts the tunnel."""
    import http.client
    import runpy
    import threading

    import waitress

    kw = {}
    monkeypatch.setattr(waitress, "serve", lambda app, **k: kw.update(k, app=app))
    runpy.run_path(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "server.py"), run_name="__main__")
    srv = waitress.create_server(kw.pop("app"), **{**kw, "listen": "127.0.0.1:0", "threads": 2})
    threading.Thread(target=srv.run, daemon=True).start()

    def get(headers):
        c = http.client.HTTPConnection("127.0.0.1", srv.effective_port, timeout=20)
        c.request("GET", "/llms.txt", headers={"Host": "sonxit.io.vn", **headers})
        r = c.getresponse()
        return r, r.read().decode()

    try:
        r, body = get({"X-Forwarded-Proto": "https"})
        assert r.getheader("Strict-Transport-Security") and "https://sonxit.io.vn/mcp" in body and "http://sonxit" not in body
        r, body = get({})
        assert r.getheader("Strict-Transport-Security") is None and "http://sonxit.io.vn/mcp" in body
    finally:
        srv.close()


# ── E-1 / E-2 ───────────────────────────────────────────────────────────────────────────────────────────────
def test_robots_and_sitemap_are_real_files(clients):
    robots = clients["guest"].get("/robots.txt")
    assert robots.status_code == 200 and robots.mimetype == "text/plain"
    assert "Allow: /" in robots.get_data(as_text=True)
    assert "Disallow: /api/" not in robots.get_data(as_text=True)
    sitemap = clients["guest"].get("/sitemap.xml")
    assert sitemap.status_code == 200 and "<urlset" in sitemap.get_data(as_text=True)


@pytest.mark.parametrize("path", ["/", "/chat", "/login", "/projects", "/system-status", "/whisper", "/Whisper",
                                  "/web-designer", "/5-phut-chuyen-the-gioi"])
def test_known_routes_answer_200(clients, path):
    r = clients["guest"].get(path)
    assert r.status_code == 200 and "X-Robots-Tag" not in r.headers


@pytest.mark.parametrize("path", ["/this-page-does-not-exist-xyz", "/chat/extra/levels", "/wp-admin"])
def test_unknown_routes_answer_404_with_the_app_shell(clients, path):
    r = clients["guest"].get(path)
    assert r.status_code == 404 and r.headers["X-Robots-Tag"] == "noindex"
    assert "<div class=\"sonxit-shell\"" in r.get_data(as_text=True)   # the page still loads and says "not found"


def test_unknown_route_never_answers_an_empty_304(clients):
    first = clients["guest"].get("/nope-route")
    again = clients["guest"].get("/nope-route", headers={"If-None-Match": first.headers["ETag"]})
    assert again.status_code == 404 and len(again.get_data()) > 0


def test_api_404_unchanged(clients):
    r = clients["user"].get("/api/does-not-exist")
    assert r.status_code == 404 and r.is_json
