"""Toàn bộ dịch vụ chỉ mở cho admin đã đăng nhập: người dùng cookie, bot dùng header Authorization."""

import base64
import io
import json
import re

import pytest
from PIL import Image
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
    assert services == {"/", "/<path:path>", "/uploads/<path:filename>", "/wd-preview/<token>/<path:name>", "/openapi.json",
                        "/llms.txt", "/llms-full.txt", "/api/ping", "/api/health",
                        *(f"/api/screen-translator/{p}" for p in ("health", "pair", "warm", "capabilities", "jobs", "jobs/<jid>",
                                                                  "jobs/<jid>/cancel", "download/<kind>"))} & {str(r) for r in app.url_map.iter_rules()}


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


def test_screen_translator_works_without_login(client, monkeypatch):
    """Máy khác dịch được không cần đăng nhập; cài đặt chung và khoá API vẫn đóng; gọi dồn dập bị chặn."""
    from core import ratelimit
    from modules.screen_translator import api as st

    monkeypatch.setattr(st, "_run", lambda job, *a: st._set(job, state="COMPLETED", result={}))
    kw = {"base_url": "https://sonxit.io.vn"}
    ip = {"CF-Connecting-IP": "203.0.113.77"}
    h = {**ip, "X-ST-Token": client.post("/api/screen-translator/pair", headers=ip, **kw).json["token"]}
    assert client.get("/api/screen-translator/capabilities", headers=h, **kw).json["can_edit_settings"] is False
    png = io.BytesIO()
    Image.new("RGB", (64, 32), "white").save(png, "PNG")
    ratelimit._hits.clear()
    monkeypatch.setenv("PM_RATE_LIMIT", "1")
    codes = [client.post("/api/screen-translator/jobs", data=png.getvalue(), headers=h, **kw).json.get("code") for _ in range(21)]
    assert codes[0] is None and codes[-1] == "rate_limited"
    for path in ("settings", "selftest", "providers", "providers/test"):
        assert client.post(f"/api/screen-translator/{path}", json={}, headers=h, **kw).json["code"] == "login_required", path
    assert client.get("/api/screen-translator/providers", headers=h, **kw).status_code == 401


def test_app_session_cookie(client):
    """Ứng dụng Windows có đăng nhập thì chỉ cần gửi lại cookie phiên."""
    url = "/api/workspace/files"
    r = client.post("/api/auth/login", json={"email": "sep", "password": PW})
    assert r.json["user"]["role"] == "admin"
    from app import app

    cookie = r.headers["Set-Cookie"].split(";")[0]
    r = app.test_client(use_cookies=False).get(url, headers={"Cookie": cookie})
    assert r.status_code == 200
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
            two.goto(url + "/screen-translator")  # trang duy nhất không cần đăng nhập
            two.wait_for_selector(".st-badge")
            assert two.locator("#au-form").count() == 0 and "đăng nhập" not in two.locator(".st-wrap").inner_text().lower()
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
