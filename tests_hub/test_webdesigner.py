"""Web Designer: chặn SSRF, làm sạch HTML của AI, nối tài sản, phủ kín phần trang, phân quyền, job, xem thử, zip.
Trình duyệt, mạng và LLM được giả lập.  pytest tests_hub/test_webdesigner.py -q
"""

import io
import os
import sys
import time
import zipfile

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)


def test_vendor_template_present():
    from modules.webdesigner import api

    for f in ("package.json", "AGENTS.md", ".agents/skills/clone-website/SKILL.md", ".claude/commands/clone-website.md", "LICENSE"):
        assert os.path.isfile(os.path.join(api.TEMPLATE, f)), f
    assert os.path.isfile(os.path.join(ROOT, "THIRD_PARTY_LICENSES", "ai-website-cloner-template-MIT.txt"))


@pytest.mark.parametrize("url", ["http://127.0.0.1:5000", "http://localhost:11434/api/tags", "http://10.0.0.5", "http://192.168.1.1",
                                 "http://169.254.169.254/latest", "http://[::1]/", "file:///c:/windows/win.ini",
                                 "ftp://example.com", "http://user:pw@8.8.8.8/", "http://0.0.0.0/", "http://printer.local/"])
def test_netguard_blocks_private(url):
    from modules.webdesigner import netguard

    with pytest.raises(netguard.Blocked):
        netguard.check_url(url)
    assert not netguard.request_ok(url) or url.startswith(("ftp", "http://user"))


def test_netguard_public_and_schemes(monkeypatch):
    from modules.webdesigner import netguard

    assert netguard.check_url("8.8.8.8/abc") == "https://8.8.8.8/abc"
    assert netguard.request_ok("data:image/png;base64,xx") and netguard.request_ok("blob:https://a/b")
    assert not netguard.request_ok("chrome://settings") and not netguard.request_ok("ws://127.0.0.1:8188/ws")


def test_clean_fragment():
    from modules.webdesigner.build import clean_fragment

    out = clean_fragment('```html\n<header class="fixed top-0 w-full"><a href="javascript:alert(1)" onclick="x()">a</a>'
                         '<script>evil()</script><form action="https://x" method=post><input type="password" name=p></form>'
                         '<iframe src=x></iframe><div class="md:fixed">k</div></header>\n```')
    assert out.startswith('<header class="sticky top-0')
    for bad in ("javascript:", "onclick", "<script", "<iframe", 'action="', 'type="password"'):
        assert bad not in out
    assert 'onsubmit="return false"' in out and "md:fixed" in out
    assert clean_fragment("<!doctype html><html><body><section>x</section></body></html>") == "<section>x</section>"


def test_fix_assets():
    from modules.webdesigner.build import fix_assets

    names = ["assets/05-auth0-logo-ab12cd.svg", "assets/03-cover-112233.webp"]
    out = fix_assets('<img src="assets/auth0-logo.svg"><img src="assets/zzz.png" srcset="a 1x"><img src="https://x.io/a.png">'
                     "<div style=\"background-image:url('assets/cover.webp')\"></div>", names)
    assert 'src="assets/05-auth0-logo-ab12cd.svg"' in out and "url('assets/03-cover-112233.webp')" in out
    assert 'data-wd-missing="assets/zzz.png"' in out and 'data-wd-missing="https://x.io/a.png"' in out and "srcset" not in out


def test_merge_sections_cover_page():
    from modules.webdesigner import observe

    def sec(y, h):
        return {"box": {"x": 40, "y": y, "w": 600, "h": h}, "headings": [], "images": [], "backgrounds": [], "svgs": [],
                "links": [], "buttons": [], "inputs": [], "text": "t", "tag": "div"}

    out = observe._merge_sections([sec(0, 60), sec(100, 500), sec(150, 100), sec(900, 300), sec(1300, 200), sec(5000, 10)], 3, 1600)
    assert len(out) == 3
    ys = [(s["box"]["y"], s["box"]["h"]) for s in out]
    assert ys[0][0] == 0 and sum(h for _, h in ys) == 1600  # phủ kín, không chồng, không hở
    assert all(s["box"]["w"] == observe.DESKTOP[0] for s in out)


@pytest.mark.skipif(os.environ.get("WEBDESIGNER_LIVE") != "1", reason="WEBDESIGNER_LIVE=1 để mở Chrome + Internet thật")
@pytest.mark.parametrize("url", ["https://example.com", "https://tailwindcss.com"])
def test_live_capture(tmp_path, url):
    """Trang hẹp (example.com) lẫn trang dài nhiều phần đều phải ra ít nhất một phần + ảnh chụp từng phần."""
    from modules.webdesigner import observe, settings

    ex = observe.capture(url, str(tmp_path), settings.get())
    assert ex["sections"] and all(os.path.isfile(tmp_path / s["shot"]) for s in ex["sections"])
    assert sum(s["box"]["h"] for s in ex["sections"] if s.get("position") not in ("fixed", "sticky")) <= ex["shotHeight"]


def _fake_ex(job_dir):
    from PIL import Image

    os.makedirs(os.path.join(job_dir, "shots"), exist_ok=True)
    os.makedirs(os.path.join(job_dir, "site", "assets"), exist_ok=True)
    for n in ("source-desktop", "source-mobile", "sec-01", "sec-02"):
        Image.new("RGB", (64, 64), "white").save(os.path.join(job_dir, "shots", n + ".jpg"))
    with open(os.path.join(job_dir, "site", "assets", "01-logo-aaaaaa.png"), "wb") as f:
        Image.new("RGB", (4, 4)).save(f, "PNG")
    base = {"position": "static", "bg": "rgb(255,255,255)", "color": "rgb(0,0,0)", "padding": "0", "layout": {"display": "block", "child": None},
            "headingFont": None, "bodyFont": None, "links": [], "buttons": [], "inputs": [], "backgrounds": [], "svgFiles": []}
    return {"title": "Trang thử", "description": "", "ogImage": "", "lang": "vi", "themeColor": "", "generator": "", "favicon": "",
            "docHeight": 1200, "docWidth": 1440, "shotHeight": 1200, "mobileHeight": 2000, "mobileOverflow": False,
            "body": {"font": "Inter, sans-serif", "size": "16px", "color": "rgb(0,0,0)", "bg": "rgb(255,255,255)", "lineHeight": "24px"},
            "fonts": [], "palette": ["rgb(0,0,0)"], "cssVars": {}, "forms": 1, "passwordFields": 1,
            "tech": {"framer": False, "next": False, "wordpress": False, "webflow": False, "shopify": False, "lenis": False, "gsap": False, "tailwind": False},
            "url": "https://example.org", "finalUrl": "https://example.org/", "assets": {"https://example.org/logo.png": "assets/01-logo-aaaaaa.png"},
            "assetErrors": [], "googleFonts": {"families": ["Inter"], "google": ["Inter"], "specs": {"Inter": ":wght@400;700"}}, "faviconLocal": None,
            "sections": [dict(base, tag="header", box={"x": 0, "y": 0, "w": 1440, "h": 400}, headings=[{"tag": "h1", "text": "Xin chào"}],
                              text="Xin chào", images=[{"src": "https://example.org/logo.png", "local": "assets/01-logo-aaaaaa.png", "alt": "logo", "w": 40, "h": 40}],
                              shot="shots/sec-01.jpg"),
                         dict(base, tag="section", box={"x": 0, "y": 400, "w": 1440, "h": 800}, headings=[], text="Đăng nhập", images=[],
                              shot="shots/sec-02.jpg")]}


@pytest.fixture()
def env(tmp_path, monkeypatch):
    from flask import Flask

    from core import auth
    from core import config as hubcfg
    from modules.webdesigner import api, build, netguard, observe

    cfg = hubcfg.get()
    cfg["auto_approve"] = True
    cfg.pop("admin_password", None)
    cfg["webdesigner"] = {"enabled": True, "model": "fake-vision", "data_dir": str(tmp_path / "wd")}
    auth.USERS_PATH = str(tmp_path / "users.json")
    auth.SECRET_PATH = str(tmp_path / "secret.key")
    auth.SETUP_CODE_PATH = str(tmp_path / "code.txt")
    calls = []
    monkeypatch.setattr(netguard, "host_ok", lambda h: h not in ("localhost", "127.0.0.1"))
    monkeypatch.setattr(api, "status", lambda: {"llm": True, "model": "fake-vision", "error": None, "source": api.SOURCE,
                                               "commit": api.SOURCE_COMMIT, "maxSections": 12, "retentionDays": 14})
    monkeypatch.setattr(observe, "capture", lambda url, d, cfg, on_msg=None: _fake_ex(d))
    monkeypatch.setattr(build, "compare", lambda d, cfg: ([], [380, 300]))

    def fake_chat(model, msgs, **kw):
        calls.append(msgs)
        assert msgs[1]["images"] and "Xin chào" in msgs[1]["content"] or "Đăng nhập" in msgs[1]["content"]
        return ('```html\n<section class="p-10"><img src="assets/logo.png" alt="logo"><h1 onclick="x()">Xin chào</h1>'
                '<form action="https://evil"><input type="password"></form><script>steal()</script></section>\n```')

    monkeypatch.setattr(build.llm, "chat", fake_chat)
    app = Flask("webdesigner_test")
    app.config["TESTING"] = True
    auth.init_app(app)
    api._jobs.clear()
    api.init_app(app)
    yield {"app": app, "calls": calls, "api": api}
    cfg.pop("webdesigner", None)


def _user(app, email, modules=("webdesigner",)):
    from core import auth

    c = app.test_client()
    assert c.post("/api/auth/register", json={"email": email, "password": "matkhau123", "name": email}).status_code == 200
    db = auth._read()
    db["users"][email]["modules"] = list(modules)
    auth._write(db)
    return c


def _wait(c, jid, key="status"):
    for _ in range(200):
        j = c.get(f"/api/webdesigner/jobs/{jid}").json
        if j["status"] != "running":
            return j
        time.sleep(0.05)
    raise AssertionError("job không xong")


def test_flow_permissions_preview_zip_redo(env):
    from core import auth

    app, calls = env["app"], env["calls"]
    assert "webdesigner" in auth.SENSITIVE_MODULES
    assert app.test_client().get("/api/webdesigner/status").status_code == 401
    assert _user(app, "no@x.vn", modules=()).post("/api/webdesigner/jobs", json={"url": "https://example.org", "consent": True}).status_code == 403

    c = _user(app, "a@x.vn")
    assert c.post("/api/webdesigner/jobs", json={"url": "https://example.org"}).status_code == 400  # thiếu xác nhận
    assert c.post("/api/webdesigner/jobs", json={"url": "http://127.0.0.1:5000", "consent": True}).status_code == 400
    jid = c.post("/api/webdesigner/jobs", json={"url": "https://example.org", "consent": True, "notes": "đổi màu xanh"}).json["job"]
    j = _wait(c, jid)
    assert j["status"] == "done", j
    assert [s["title"] for s in j["sections"]] == ["Xin chào", "Đăng nhập"] and j["passwordFields"] == 1
    assert "đổi màu xanh" in calls[0][1]["content"] and len(calls) == 2
    assert "Page brief" in j["brief"] and "owner" not in j

    code = c.get(f"/api/webdesigner/jobs/{jid}/file/code").get_data(as_text=True)
    assert "cdn.tailwindcss.com" in code and 'src="assets/01-logo-aaaaaa.png"' in code
    for bad in ("<script>steal", "onclick", "evil", 'type="password"'):
        assert bad not in code
    assert c.get(f"/api/webdesigner/jobs/{jid}/file/shots/sec-01.jpg").status_code == 200
    assert c.get(f"/api/webdesigner/jobs/{jid}/file/../job.json").status_code == 404
    assert c.get(f"/api/webdesigner/jobs/{jid}/file/extract.json").status_code == 404

    anon = app.test_client()
    r = anon.get(j["preview"])
    assert r.status_code == 200 and r.headers["Content-Security-Policy"].startswith("sandbox allow-scripts")
    assert "allow-same-origin" not in r.headers["Content-Security-Policy"]
    assert anon.get(j["preview"].replace("index.html", "assets/01-logo-aaaaaa.png")).status_code == 200
    assert anon.get(j["preview"].replace("index.html", "../job.json")).status_code == 404
    assert anon.get("/wd-preview/sai-token/index.html").status_code == 404

    z = zipfile.ZipFile(io.BytesIO(c.get(f"/api/webdesigner/jobs/{jid}/download/html").data))
    assert "example-org/index.html" in z.namelist() and "example-org/assets/01-logo-aaaaaa.png" in z.namelist()
    z = zipfile.ZipFile(io.BytesIO(c.get(f"/api/webdesigner/jobs/{jid}/download/nextjs").data))
    names = z.namelist()
    root = "example-org-nextjs/"
    for f in ("package.json", ".agents/skills/clone-website/SKILL.md", "HUONG-DAN.md", "docs/research/example-org/page-brief.md",
              "docs/research/example-org/draft.html", "docs/research/example-org/shots/sec-01.jpg", "public/sites/example-org/01-logo-aaaaaa.png"):
        assert root + f in names, f
    assert "/clone-website https://example.org/" in z.read(root + "HUONG-DAN.md").decode()

    other = _user(app, "b@x.vn")
    assert other.get(f"/api/webdesigner/jobs/{jid}").status_code == 403
    assert other.post(f"/api/webdesigner/jobs/{jid}/sections/1", json={}).status_code == 403
    assert other.get("/api/webdesigner/jobs").json == []
    assert [x["id"] for x in c.get("/api/webdesigner/jobs").json] == [jid]

    assert c.post(f"/api/webdesigner/jobs/{jid}/sections/9", json={}).status_code == 400
    assert c.post(f"/api/webdesigner/jobs/{jid}/sections/2", json={"instruction": "chữ to hơn"}).status_code == 200
    j2 = _wait(c, jid)
    assert j2["status"] == "done" and not j2.get("lastError") and len(calls) == 3
    assert "chữ to hơn" in calls[-1][1]["content"] and "Đoạn HTML hiện tại" in calls[-1][1]["content"]

    # khởi động lại: job đọc lại từ đĩa
    env["api"]._jobs.clear()
    env["api"]._load_all()
    assert c.get(f"/api/webdesigner/jobs/{jid}").json["status"] == "done"
    assert c.delete(f"/api/webdesigner/jobs/{jid}").status_code == 200
    assert c.get(f"/api/webdesigner/jobs/{jid}").status_code == 404
