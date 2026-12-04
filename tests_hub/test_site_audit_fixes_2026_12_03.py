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


# ── S-1 ─────────────────────────────────────────────────────────────────────────────────────────────────────
def test_monitor_needs_login(clients):
    r = clients["guest"].get("/api/system/monitor")
    assert r.status_code == 401 and r.json["code"] == "login_required"


def test_monitor_gives_users_only_the_activity_ids(clients):
    j = clients["user"].get("/api/system/monitor").json
    assert j["restricted"] is True and isinstance(j["active_module_ids"], list)
    for secret in ("cpu", "ram", "gpu", "models", "uptime_seconds", "active_modules", "recent_calls", "gpu_scheduler"):
        assert secret not in j


def test_monitor_full_for_admin(clients):
    j = clients["admin"].get("/api/system/monitor").json
    assert "restricted" not in j and {"cpu", "ram", "gpu", "models", "active_module_ids"} <= set(j)


def test_public_health_is_minimal(clients):
    j = clients["guest"].get("/api/health").json
    assert j["status"] == "ok" and isinstance(j["image_ai_runtime_available"], bool) and "device" in j
    for secret in ("uptime_seconds", "whisper", "modules", "domain"):
        assert secret not in j
    full = clients["user"].get("/api/health").json
    assert {"uptime_seconds", "modules"} <= set(full)


# ── S-2 ─────────────────────────────────────────────────────────────────────────────────────────────────────
@pytest.mark.parametrize("origin", ["http://127.0.0.1:5000", "http://localhost:5000", "https://evil.example"])
def test_no_cross_origin_trust_except_production(clients, origin):
    r = clients["guest"].get("/api/auth/me", headers={"Origin": origin})
    assert r.headers.get("Access-Control-Allow-Origin") != origin


def test_production_origin_still_allowed(clients):
    r = clients["guest"].get("/api/auth/me", headers={"Origin": "https://sonxit.io.vn"})
    assert r.headers.get("Access-Control-Allow-Origin") == "https://sonxit.io.vn"


def test_csrf_check_accepts_same_origin_and_refuses_others(clients):
    c = clients["guest"]
    same = c.post("/api/auth/login", json={"email": "x@y.z", "password": "nope"},
                  headers={"Origin": "http://localhost"}, base_url="http://localhost")
    assert same.status_code != 403 or same.json.get("code") != "bad_origin"
    other = c.post("/api/auth/login", json={"email": "x@y.z", "password": "nope"},
                   headers={"Origin": "http://127.0.0.1:5000"}, base_url="http://localhost")
    assert other.status_code == 403 and other.json["code"] == "bad_origin"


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


# ── E-1 / E-2 ───────────────────────────────────────────────────────────────────────────────────────────────
def test_robots_and_sitemap_are_real_files(clients):
    robots = clients["guest"].get("/robots.txt")
    assert robots.status_code == 200 and robots.mimetype == "text/plain"
    assert "Disallow: /api/" in robots.get_data(as_text=True)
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
