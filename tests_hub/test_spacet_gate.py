"""SpaceT ở tên miền phụ: chỉ vào được bằng phiên admin của hub, không có form đăng nhập riêng."""

import http.server
import os
import shutil
import socket
import subprocess
import threading
import time
from pathlib import Path

import pytest
import requests
from test_admin_login import PW, client  # noqa: F401 — fixture

from core import auth

NODE = shutil.which("node")
GATEWAY = Path(__file__).resolve().parent.parent / "modules" / "spacet" / "gateway.mjs"
WEB = {"Host": "spacet.sonxit.io.vn", "CF-Connecting-IP": "203.0.113.9", "Accept": "text/html"}


def test_hub_gives_a_ticket_only_to_the_signed_in_admin(client):  # noqa: F811
    kw = {"base_url": "https://localhost"}
    r = client.get("/api/spacet/open", **kw)
    assert r.status_code == 302 and r.headers["Location"] == "/SpaceT"
    client.post("/api/auth/login", json={"email": "a@b.vn", "password": PW}, **kw)
    assert client.get("/api/spacet/open", **kw).headers["Location"] == "/SpaceT", "không phải admin"
    client.post("/api/auth/login", json={"email": "sep", "password": PW}, **kw)
    r = client.get("/api/spacet/open", **kw)
    assert r.headers["Location"].startswith("https://spacet.sonxit.io.vn/hub-login?t=") and "no-store" in r.headers["Cache-Control"]


@pytest.mark.skipif(not NODE, reason="không có node")
def test_gateway_opens_only_with_a_hub_ticket(client, tmp_path, monkeypatch):  # noqa: F811
    seen = []

    class App(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            seen.append(self.headers.get("Cookie"))
            self.send_response(200)
            self.send_header("Content-Type", "text/html" if self.path == "/" else "text/javascript")
            self.end_headers()
            self.wfile.write(b"<html><head></head>GLOBE")

        def log_message(self, *a):
            pass

    monkeypatch.setattr(auth, "SECRET_PATH", str(tmp_path / "secret.key"))
    auth.secret_key()
    up = http.server.ThreadingHTTPServer(("127.0.0.1", 0), App)
    threading.Thread(target=up.serve_forever, daemon=True).start()
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    gw = subprocess.Popen([NODE, str(GATEWAY)], env={**os.environ, "SPACET_GATEWAY_PORT": str(port), "SPACET_TARGET_PORT": str(up.server_port),
                                                    "PM_SECRET_PATH": auth.SECRET_PATH})
    base = f"http://127.0.0.1:{port}"

    def get(path, **h):
        return requests.get(base + path, headers={**WEB, **h}, allow_redirects=False, timeout=5)

    try:
        for _ in range(50):
            try:
                assert "GLOBE" in requests.get(base + "/", timeout=2).text, "watchdog trên máy này vẫn kiểm tra được"
                break
            except requests.ConnectionError:
                time.sleep(0.1)
        r = get("/")
        assert r.status_code == 302 and r.headers["Location"] == "https://sonxit.io.vn/api/spacet/open"
        assert get("/assets/a.js", Accept="*/*").status_code == 401 and get("/api/flights", Accept="*/*").status_code == 401
        assert get("/", Host="127.0.0.1:4174").status_code == 302, "giả Host qua tunnel không lọt"

        kw = {"base_url": "https://localhost"}
        client.post("/api/auth/login", json={"email": "sep", "password": PW}, **kw)
        ticket = client.get("/api/spacet/open", **kw).headers["Location"].split("?t=")[1]
        exp, sig = ticket.split(".")
        for bad in ("", "abc", f"{int(exp) + 9999}.{sig}", f"1.{sig}"):
            assert get(f"/hub-login?t={bad}").status_code == 403, bad
        r = get(f"/hub-login?t={ticket}")
        assert r.status_code == 302 and r.headers["Location"] == "/"
        cookie = r.headers["Set-Cookie"]
        assert all(x in cookie for x in ("Secure", "HttpOnly", "SameSite=Lax"))
        assert get("/", Cookie=f"__Host-spacet={ticket}").status_code == 302, "vé 1 phút không dùng thay cookie được"

        seen.clear()
        passed = cookie.split(";")[0]
        assert "GLOBE" in get("/", Cookie=passed).text
        assert get("/assets/a.js", Cookie=passed).headers["Cache-Control"].startswith("private")
        assert get("/api/setup/status", Cookie=passed).status_code == 403, "route cài đặt vẫn bị chặn"
        assert seen == [None, None]

        os.remove(auth.SECRET_PATH)
        assert get("/", Cookie=passed).status_code == 302, "mất khoá thì đóng cửa"
    finally:
        gw.kill()
        up.shutdown()
