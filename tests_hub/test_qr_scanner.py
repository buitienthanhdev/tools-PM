"""Unit & API tests for QR Screen Snip (decoder, REST API, desktop ZIP, and desktop selftest)."""

import base64
import io
import os
import subprocess
import sys
import zipfile

import pytest
from PIL import Image

from modules.qr_scanner import decoder


@pytest.fixture
def client(tmp_path):
    from core import analytics, auth, config

    cfg = config.get()
    cfg.setdefault("admin_email", "test@example.com")
    auth.USERS_PATH = str(tmp_path / "users.json")
    auth.SECRET_PATH = str(tmp_path / "secret.key")
    auth.SETUP_CODE_PATH = str(tmp_path / "code.txt")
    analytics.reset_for_tests(str(tmp_path / "analytics.db"))
    import app as hub

    hub.app.config["TESTING"] = True
    return hub.app.test_client()


def _to_png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_decoder_multipass_cases():
    # 1. Standard URL QR
    img_std = decoder.make_sample_qr_image("https://sonxit.io.vn/qr-scanner", scale=8, quiet=32)
    r_std = decoder.decode_pil(img_std)
    assert len(r_std["items"]) == 1
    it = r_std["items"][0]
    assert it["kind"] == "url"
    assert it["scheme"] == "https"
    assert it["domain"] == "sonxit.io.vn"
    assert it["safe_url"] == "https://sonxit.io.vn/qr-scanner"
    assert it["bbox"] is not None and len(it["bbox"]) == 4
    assert all(0.0 <= v <= 1.0 for v in it["bbox"])

    # 2. Tight crop (0px quiet zone — like aggressive Snipping Tool drag)
    img_tight = decoder.make_sample_qr_image("https://example.com/tight-crop", scale=6, quiet=0)
    r_tight = decoder.decode_pil(img_tight)
    assert any(x["safe_url"] == "https://example.com/tight-crop" for x in r_tight["items"])

    # 3. Inverted dark-mode QR (white modules on black background)
    img_inv = decoder.make_sample_qr_image("https://example.org/dark-mode", scale=6, quiet=20, invert=True)
    r_inv = decoder.decode_pil(img_inv)
    assert any(x["safe_url"] == "https://example.org/dark-mode" for x in r_inv["items"])

    # 4. Small QR (tests upscaling pass)
    img_small = decoder.make_sample_qr_image("https://example.net/tiny", scale=2, quiet=6)
    r_small = decoder.decode_pil(img_small)
    assert any(x["safe_url"] == "https://example.net/tiny" for x in r_small["items"])

    # 5. Embedded QR inside a larger canvas cropped with normalized rect
    canvas = Image.new("RGB", (800, 600), (24, 30, 42))
    qr = decoder.make_sample_qr_image("https://example.com/cropped", scale=5, quiet=16)
    canvas.paste(qr, (420, 260))
    rect = {"x": 400 / 800, "y": 240 / 600, "w": (qr.width + 40) / 800, "h": (qr.height + 40) / 600}
    r_crop = decoder.decode_pil(canvas, crop_rect=rect)
    assert any(x["safe_url"] == "https://example.com/cropped" for x in r_crop["items"])


def test_classify_payload_safety_and_types():
    # Bare www. normalized to https://
    w = decoder.classify_payload("www.example.com/docs")
    assert w["kind"] == "url" and w["safe_url"] == "https://www.example.com/docs" and w["domain"] == "www.example.com"

    # Plain HTTP gets warning but stays openable
    h = decoder.classify_payload("http://intra.local/login")
    assert h["kind"] == "url" and h["scheme"] == "http" and h["safe_url"] == "http://intra.local/login" and h["warning"]

    # Dangerous URI schemes MUST be blocked
    for payload in ("javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "file:///C:/Windows/win.ini", "vbscript:msgbox(1)"):
        res = decoder.classify_payload(payload)
        assert res["kind"] == "unsafe", payload
        assert res["safe_url"] is None, payload
        assert res["warning"], payload

    # Wi-Fi payload with escaped semicolon
    wf = decoder.classify_payload(r"WIFI:T:WPA;S:Cafe\;VIP;P:pass1234;H:true;;")
    assert wf["kind"] == "wifi"
    assert wf["parsed"]["ssid"] == "Cafe;VIP"
    assert wf["parsed"]["security"] == "WPA"
    assert wf["parsed"]["password"] == "pass1234"
    assert wf["parsed"]["hidden"] is True

    # Email / Phone / Geo / Text
    assert decoder.classify_payload("mailto:hello@example.com")["kind"] == "email"
    assert decoder.classify_payload("tel:+84901234567")["kind"] == "phone"
    assert decoder.classify_payload("geo:10.7769,106.7009")["kind"] == "geo"
    assert decoder.classify_payload("Mã đơn hàng #12345")["kind"] == "text"


def test_qr_scanner_api_endpoints(client):
    # Health
    r_h = client.get("/api/qr-scanner/health")
    assert r_h.status_code == 200
    assert r_h.get_json()["ok"] is True

    # SPA route registered
    r_page = client.get("/qr-scanner")
    assert r_page.status_code == 200

    # Multipart scan
    png = _to_png_bytes(decoder.make_sample_qr_image("https://sonxit.io.vn/hello-qr", scale=6, quiet=20))
    r_mp = client.post(
        "/api/qr-scanner/scan",
        data={"file": (io.BytesIO(png), "qr.png")},
        content_type="multipart/form-data",
    )
    assert r_mp.status_code == 200
    j_mp = r_mp.get_json()
    assert j_mp["ok"] is True and j_mp["count"] == 1
    assert j_mp["items"][0]["safe_url"] == "https://sonxit.io.vn/hello-qr"

    # Base64 JSON scan with data URI prefix + rect
    b64 = "data:image/png;base64," + base64.b64encode(png).decode("ascii")
    r_b64 = client.post(
        "/api/qr-scanner/scan",
        json={"image_base64": b64, "rect": {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0}},
    )
    assert r_b64.status_code == 200
    assert r_b64.get_json()["count"] == 1

    # Missing image -> 400
    assert client.post("/api/qr-scanner/scan", json={}).status_code == 400

    # Desktop ZIP bundle
    r_zip = client.get("/api/qr-scanner/download/desktop")
    assert r_zip.status_code == 200
    assert "zip" in r_zip.content_type
    with zipfile.ZipFile(io.BytesIO(r_zip.data)) as zf:
        names = set(zf.namelist())
        assert {
            "zx_qr_snip.py",
            "decoder.py",
            "QRScannerSnip.vbs",
            "QRScannerSnip_Once.vbs",
            "Start_QR_Snip.bat",
            "README.txt",
        }.issubset(names)

    # launch-desktop: blocked when tunneled (CF-Ray header)
    r_remote = client.post("/api/qr-scanner/launch-desktop", headers={"CF-Ray": "abc-SGN"}, json={"snip": True})
    assert r_remote.status_code == 403


def test_qr_launch_desktop_local(client, monkeypatch):
    launched = []

    def fake_popen(args, **kwargs):
        launched.append((args, kwargs))
        return object()

    monkeypatch.setattr(subprocess, "Popen", fake_popen)
    r = client.post(
        "/api/qr-scanner/launch-desktop",
        json={"snip": True},
        environ_base={"REMOTE_ADDR": "127.0.0.1"},
        headers={"Host": "127.0.0.1:5000"},
    )
    assert r.status_code == 200
    assert r.get_json() == {"ok": True, "launched": True, "snip": True}
    assert len(launched) == 1
    assert "--snip" in launched[0][0]


def test_desktop_snip_selftest():
    script = os.path.join(os.path.dirname(os.path.dirname(__file__)), "modules", "qr_scanner", "desktop", "zx_qr_snip.py")
    proc = subprocess.run([sys.executable, script, "--selftest"], capture_output=True, text=True, timeout=30)
    assert proc.returncode == 0, proc.stdout + proc.stderr
    assert "SELFTEST OK" in proc.stdout
