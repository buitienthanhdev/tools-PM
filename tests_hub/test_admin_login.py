"""Toàn bộ dịch vụ chỉ mở cho admin đã đăng nhập: người dùng cookie, bot dùng header Authorization."""

import base64
import json
import re

import pytest
from werkzeug.security import generate_password_hash

from core import auth

PW = "Mat-khau:@#$1"  # có dấu hai chấm và ký tự đặc biệt


@pytest.fixture
def client(monkeypatch, tmp_path):
    from app import app

    f = tmp_path / "users.json"
    f.write_text(json.dumps({"users": {
        "sep": {"pw_hash": generate_password_hash(PW), "role": "admin", "status": "active"},
        "a@b.vn": {"pw_hash": generate_password_hash(PW), "role": "user", "status": "active"}}}), encoding="utf-8")
    monkeypatch.setattr(auth, "USERS_PATH", str(f))
    monkeypatch.setenv("PM_REQUIRE_LOGIN", "1")
    auth._fails.clear()
    auth._header_ok.clear()
    return app.test_client()


def basic(user, pw):
    return {"Authorization": "Basic " + base64.b64encode(f"{user}:{pw}".encode()).decode()}


def test_every_service_route_is_closed_without_login(client):
    from app import app

    opened = set()
    for r in app.url_map.iter_rules():
        path = re.sub(r"<[^>]+>", "1", str(r))
        for m in r.methods - {"HEAD", "OPTIONS"}:
            res = client.open(path, method=m, headers={"X-Agent-Id": "bot"})
            if res.status_code != 401 or (res.get_json(silent=True) or {}).get("code") != "login_required":
                opened.add(str(r))
    services = {p for p in opened if not p.startswith(("/api/auth/", "/api/track/", "/.well-known/"))}
    assert services == {"/", "/<path:path>", "/uploads/<path:filename>", "/api/spacet/open", "/wd-preview/<token>/<path:name>", "/openapi.json",
                        "/llms.txt", "/llms-full.txt", "/api/ping", "/api/health"} & {str(r) for r in app.url_map.iter_rules()}


def test_browser_login_and_logout(client):
    kw = {"base_url": "https://localhost"}
    assert client.get("/", **kw).status_code == 200, "trang web và trang đăng nhập vẫn tải được"
    me = client.get("/api/auth/me", **kw).json
    assert me["login_required"] and not me["is_admin"]
    assert client.get("/api/workspace/files", **kw).status_code == 401
    assert client.post("/api/auth/login", json={"email": "sep", "password": "sai"}, **kw).status_code == 401
    assert client.post("/api/auth/login", json={"email": "sep", "password": PW}, **kw).status_code == 200
    assert client.get("/api/workspace/files", **kw).status_code == 200
    client.post("/api/auth/logout", **kw)
    assert client.get("/api/workspace/files", **kw).status_code == 401


def test_bot_headers(client):
    for h in (basic("sep", PW), {"Authorization": f"Bearer sep:{PW}"}):
        assert client.get("/v1/models", headers=h).status_code == 200
    assert client.get("/api/admin/users", headers=basic("sep", PW)).status_code == 200
    for h in ({}, basic("a@b.vn", PW), {"Authorization": "Bearer free"}, {"Authorization": "Basic ???"}, {"X-Agent-Id": "sep"}):
        assert client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, headers=h).status_code == 401, h


def test_wrong_header_password_is_throttled(client):
    for _ in range(auth.MAX_FAILS):
        assert client.get("/v1/models", headers=basic("sep", "sai")).status_code == 401
    assert client.get("/v1/models", headers=basic("sep", PW)).status_code == 401, "đang bị khoá tạm"


def test_registration_is_closed(client):
    r = client.post("/api/auth/register", json={"email": "moi@x.vn", "password": "12345678"})
    assert r.status_code == 403 and r.json["code"] == "closed"


def test_screen_translator_app_signs_in_once(client):
    """Ứng dụng Windows: chưa đăng nhập phải nhận mã login_required (để hiện hộp đăng nhập), sau đó chỉ cần gửi lại cookie phiên."""
    url = "/api/screen-translator/pair"
    r = client.post(url)
    assert r.status_code == 401 and r.json["code"] == "login_required"
    r = client.post("/api/auth/login", json={"email": "sep", "password": PW})
    assert r.json["user"]["role"] == "admin"
    from app import app

    cookie = r.headers["Set-Cookie"].split(";")[0]
    r = app.test_client(use_cookies=False).post(url, headers={"Cookie": cookie})
    assert r.status_code == 200 and r.json["token"]
    assert r.headers["Set-Cookie"].startswith("session="), "phiên được gia hạn mỗi lần dùng"


def test_one_login_opens_everything_in_the_browser(client):
    """Một lần đăng nhập: mọi trang mở được, tab khác tự mở theo, mất mạng thoáng qua không bị coi là đăng xuất."""
    import threading

    from werkzeug.serving import make_server

    from app import app

    sync = pytest.importorskip("playwright.sync_api")
    srv = make_server("127.0.0.1", 0, app, threaded=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://localhost:{srv.server_port}"
    try:
        with sync.sync_playwright() as p:
            try:
                b = p.chromium.launch(channel="chrome")
            except Exception as e:
                pytest.skip(f"không có Chrome: {e}")
            ctx = b.new_context(service_workers="block")
            one, two = ctx.new_page(), ctx.new_page()
            two.goto(url + "/legal")
            two.wait_for_selector("#au-form")
            one.goto(url + "/login")
            one.fill("[name=email]", "sep")
            one.fill("#au-password", PW)
            one.click("#au-form button[type=submit]")
            one.wait_for_function("location.pathname !== '/login' && window.authStore?.realAdmin")

            with two.expect_navigation():
                two.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
            two.wait_for_function("window.authStore?.realAdmin")
            two.goto(url + "/legal")
            two.click("#lg-lock")
            two.wait_for_selector("#lg-add", state="visible")
            assert two.locator("#lg-admin input[type=password]").count() == 0

            refused = []
            one.on("response", lambda r: r.status in (401, 403) and refused.append((r.status, r.url)))
            routes = one.evaluate("window.moduleRegistry.getAllModules().map((m) => m.route).filter((r) => r && r !== '/login')")
            assert len(routes) > 10
            for r in routes:
                one.goto(url + r)
                one.wait_for_function("window.authStore?.loaded")
                one.wait_for_timeout(400)
                assert one.locator("#au-form").count() == 0, r
            assert not refused, refused

            one.route("**/api/auth/me", lambda r: r.abort())
            one.evaluate("window.authStore.refresh()")
            assert one.evaluate("window.authStore.locked()") is False
            b.close()
    finally:
        srv.shutdown()
