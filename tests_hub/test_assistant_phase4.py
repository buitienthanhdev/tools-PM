"""Nâng cấp AI Assistant giai đoạn 4: đội chuyên gia (routing), kênh đọc Internet chỉ-đọc (reach), đánh giá định tuyến."""

import json

import numpy as np
import pytest
import requests

from core import experts, llm, netguard, reach, tool_registry

ME = {"email": "an@congty.vn", "role": "user"}


# ── Đội chuyên gia ────────────────────────────────────────────
def test_expert_library_is_loaded_with_license():
    items = experts.list_experts()
    assert len(items) >= 30
    slugs = {e["slug"] for e in items}
    assert {"bookkeeper-controller", "legal-document-review", "seo-specialist", "code-reviewer"} <= slugs
    for e in items:
        assert e["name_vi"] and e["triggers"] and len(e["persona"]) > 300
    assert (experts.EXPERTS_DIR / "LICENSE-agency-agents.txt").is_file()


@pytest.mark.parametrize("prompt,slug,why", [
    ("@seo-specialist kiểm tra giúp trang chủ của tôi", "seo-specialist", "chỉ định"),
    ("giúp tôi rà soát hợp đồng thuê văn phòng này", "legal-document-review", "từ khoá"),
    ("lập bút toán điều chỉnh cuối kỳ cho khoản trả trước", "bookkeeper-controller", "từ khoá"),
    ("review code đoạn python này giúp mình", "code-reviewer", "từ khoá"),
])
def test_route_explicit_and_keyword(prompt, slug, why):
    e, reason = experts.route(prompt)
    assert e and e["slug"] == slug and reason == why


def test_route_explicit_param_wins_and_unknown_is_ignored():
    e, why = experts.route("giúp tôi rà soát hợp đồng", explicit="seo-specialist")
    assert e["slug"] == "seo-specialist" and why == "chỉ định"
    e, _ = experts.route("giúp tôi rà soát hợp đồng thuê nhà", explicit="khong-ton-tai")
    assert e["slug"] == "legal-document-review"


@pytest.mark.parametrize("prompt", ["xin chào", "cảm ơn bạn nhiều nhé", "ok", "bạn là ai vậy"])
def test_smalltalk_gets_no_expert(prompt):
    assert experts.route(prompt) == (None, "")


def test_semantic_route_uses_threshold(monkeypatch):
    items = experts.list_experts()
    target = next(i for i, e in enumerate(items) if e["slug"] == "ux-researcher")
    vecs = np.zeros((len(items), 4), dtype=np.float32)
    vecs[:, 0] = 1.0
    vecs[target] = [0, 1, 0, 0]
    assert experts.SEMANTIC_MIN is None  # tắt theo kết quả đo (eval_assistant --semantic)
    monkeypatch.setattr(experts, "SEMANTIC_MIN", 0.55)
    monkeypatch.setenv("PM_MEMORY_SEMANTIC", "1")
    monkeypatch.setattr(llm, "status", lambda m: {"ok": True})
    sim = {"v": 0.9}
    monkeypatch.setattr(llm, "embed", lambda model, texts, **k: vecs if len(texts) > 1 else
                        np.array([[0, sim["v"], (1 - sim["v"] ** 2) ** 0.5, 0]], dtype=np.float32))
    experts._cache["vecs"] = None
    prompt = "người dùng thấy khó hiểu ở bước đăng ký, nên phỏng vấn họ thế nào"
    try:
        e, why = experts.route(prompt)
        assert e["slug"] == "ux-researcher" and why.startswith("gần nghĩa")
        sim["v"] = 0.3
        assert experts.route(prompt) == (None, "")
    finally:
        experts._cache["vecs"] = None


def test_strip_mention_and_prompt_block():
    assert experts.strip_mention("@seo-specialist kiểm tra trang") == "kiểm tra trang"
    assert experts.strip_mention("gửi mail cho @nguyenvan nhé") == "gửi mail cho @nguyenvan nhé"  # không phải chuyên gia
    block = experts.prompt_block(experts.get("tax-strategist"))
    assert "CHUYÊN GIA ĐẢM NHẬN" in block and "ZEROXAI" in block and len(block) < 4200


def test_expert_reaches_system_prompt_and_steps(monkeypatch):
    import app as app_mod
    from core import agent_orchestrator as ao

    seen = {}
    monkeypatch.setattr(ao, "_detect_fast_plan", lambda p, a, c: [])
    monkeypatch.setattr(llm, "resolve_model", lambda m: "fake")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: {"steps": [], "ok": True, "issues": []})
    monkeypatch.setattr(llm, "chat", lambda *a, **k: "ok")

    def fake_stream(model, messages, **kw):
        seen["system"] = messages[0]["content"]
        seen["last"] = messages[-1]["content"]
        return "Đây là phương án thuế."

    monkeypatch.setattr(llm, "chat_stream", fake_stream)
    prompt = "@tax-strategist tối ưu thuế TNDN cho công ty nhỏ"
    with app_mod.app.app_context():
        res = ao._run_agent_inner(prompt=prompt, history=[{"role": "user", "content": prompt}], attachments=[], project=None,
                                  all_files=[], user=ME, user_dir="", model="fake", register_artifact=None, on_event=None)
    assert res["expert"] == "tax-strategist"
    assert "CHUYÊN GIA ĐẢM NHẬN" in seen["system"]
    assert any(s.startswith("Chuyên gia:") and "chỉ định" in s for s in res["execution_steps"])


def test_experts_api_and_expert_is_persisted(tmp_path, monkeypatch):
    import app as app_mod
    from core import agent_orchestrator
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path))
    c = app_mod.app.test_client()
    lst = c.get("/api/workspace/experts").get_json()["experts"]
    assert any(x["slug"] == "seo-specialist" and x["name_vi"] for x in lst) and "persona" not in lst[0]
    seen = {}
    monkeypatch.setattr(agent_orchestrator, "run_agent", lambda **kw: seen.update(kw) or {"content": "xong", "expert": kw["expert"]})
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    cid = c.post("/api/workspace/conversations", json={"title": "t"}).get_json()["conversation"]["id"]
    r = c.post(f"/api/workspace/conversations/{cid}/messages", json={"content": "kiểm tra SEO", "expert": "seo-specialist"})
    assert r.status_code == 200 and seen["expert"] == "seo-specialist"
    assert r.get_json()["assistant_message"]["expert"] == "seo-specialist"


# ── Kênh đọc Internet (reach) ────────────────────────────────
@pytest.fixture
def fake_net(monkeypatch):
    routes = {}

    def fetch(url, **kw):
        for key, val in routes.items():
            if key in url:
                if isinstance(val, int):
                    resp = requests.Response()
                    resp.status_code = val
                    raise requests.HTTPError(response=resp)
                body = val if isinstance(val, bytes) else json.dumps(val).encode()
                return body, "application/json", url
        raise AssertionError(f"unexpected url {url}")

    monkeypatch.setattr(netguard, "fetch", fetch)
    return routes


def test_github_repo_and_issue(fake_net):
    fake_net["/repos/acme/tool/readme"] = b"# Tool\nInstall with pip."
    fake_net["/repos/acme/tool/issues/7/comments"] = [{"user": {"login": "bob"}, "body": "same here"}]
    fake_net["/repos/acme/tool/issues/7"] = {"title": "Crash", "state": "open", "comments": 1, "body": "it crashes",
                                            "html_url": "https://github.com/acme/tool/issues/7", "user": {"login": "amy"}}
    fake_net["/repos/acme/tool"] = {"full_name": "acme/tool", "html_url": "https://github.com/acme/tool", "description": "A tool",
                                    "stargazers_count": 1200, "forks_count": 3, "language": "Python", "owner": {"login": "acme"}}
    it = reach.read("https://github.com/acme/tool")
    assert it["title"] == "acme/tool" and "1,200 sao" in it["text"] and "Install with pip" in it["text"]
    it = reach.read("https://github.com/acme/tool/issues/7")
    assert it["title"] == "#7 Crash" and "bob: same here" in it["text"]


def test_error_codes(fake_net):
    fake_net["/repos/acme/missing"] = 404
    with pytest.raises(reach.ReachError) as e:
        reach.read("https://github.com/acme/missing")
    assert e.value.code == "NOT_FOUND"
    fake_net["hn.algolia.com"] = 429
    with pytest.raises(reach.ReachError) as e:
        reach.search("hn", "llm")
    assert e.value.code == "RATE_LIMITED"
    for url in ("https://www.reddit.com/r/vietnam/", "https://www.facebook.com/abc", "https://x.com/a/status/1"):
        with pytest.raises(reach.ReachError) as e:
            reach.read(url)
        assert e.value.code == "NEED_LOGIN"
    for bad in (("myspace", "x"), ("youtube", "")):
        with pytest.raises(reach.ReachError) as e:
            reach.search(*bad)
        assert e.value.code == "BAD_INPUT"
    with pytest.raises(reach.ReachError) as e:
        reach.read("ftp://abc")
    assert e.value.code == "BAD_INPUT"


_RSS = """<?xml version="1.0"?><rss><channel>
<item><title>Giá vàng hôm nay tăng mạnh</title><link>https://vnexpress.net/a</link><description><![CDATA[<img src="x"> SJC lên đỉnh]]></description>
<pubDate>Thu, 24 Dec 2026 15:02:57 +0700</pubDate></item>
<item><title>Đêm Giáng sinh ở Sài Gòn</title><link>https://vnexpress.net/b</link><description>Phố đông</description>
<pubDate>Thu, 24 Dec 2026 16:00:00 +0700</pubDate></item></channel></rss>""".encode()
_GNEWS = """<?xml version="1.0"?><rss><channel><item><title>Vàng thế giới giảm - Báo Tuổi Trẻ</title>
<link>https://news.google.com/rss/articles/1</link><source url="https://tuoitre.vn">Báo Tuổi Trẻ</source>
<pubDate>Thu, 24 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>""".encode()


def test_news_filters_by_whole_words_and_dedupes(fake_net, monkeypatch):
    monkeypatch.setattr(reach, "NEWS_FEEDS", {"vnexpress": "https://vnexpress.net/rss/x.rss", "dantri": "https://dantri.com.vn/rss/x.rss"})
    fake_net["vnexpress.net/rss"] = _RSS
    fake_net["dantri.com.vn/rss"] = _RSS  # trùng tin → chỉ giữ một
    fake_net["news.google.com"] = _GNEWS
    items = reach.news("giá vàng", 10)
    titles = [i["title"] for i in items]
    assert "Giá vàng hôm nay tăng mạnh" in titles and titles.count("Giá vàng hôm nay tăng mạnh") == 1
    assert "Đêm Giáng sinh ở Sài Gòn" not in titles  # "gia" trong "giáng" không được tính là khớp
    g = next(i for i in items if i["url"].startswith("https://news.google.com"))
    assert g["title"] == "Vàng thế giới giảm" and g["author"] == "Báo Tuổi Trẻ"
    latest = reach.news("", 5)
    assert latest[0]["title"] == "Đêm Giáng sinh ở Sài Gòn"  # mới nhất lên đầu
    assert "<img" not in latest[1]["text"]


def test_youtube_video_reads_transcript(fake_net, monkeypatch):
    info = {"title": "Học Excel", "channel": "Gà Excel", "upload_date": "20250102", "duration": 125, "view_count": 1000,
            "description": "Pivot table", "subtitles": {}, "automatic_captions": {
                "vi": [{"ext": "vtt", "url": "https://www.youtube.com/api/timedtext?fmt=vtt"},
                       {"ext": "json3", "url": "https://www.youtube.com/api/timedtext?fmt=json3"}]}}

    class FakeYDL:
        def __init__(self, opts): pass
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def extract_info(self, url, download=False, process=True):
            assert "v=abcdefghijk" in url and process is False
            return info

    import yt_dlp
    monkeypatch.setattr(yt_dlp, "YoutubeDL", FakeYDL)
    fake_net["fmt=json3"] = {"events": [{"tStartMs": 0, "segs": [{"utf8": "xin chào"}]}, {"tStartMs": 900, "segs": [{"utf8": "hôm nay học pivot"}]}]}
    it = reach.read("https://youtu.be/abcdefghijk?t=3")
    assert it["published_at"] == "2025-01-02" and it["author"] == "Gà Excel"
    assert "phụ đề vi" in it["text"] and "[0:00] xin chào hôm nay học pivot" in it["text"]
    info["automatic_captions"] = {}
    assert "không có phụ đề" in reach.read("https://www.youtube.com/watch?v=abcdefghijk")["text"]


def test_youtube_without_ytdlp_needs_setup(monkeypatch):
    import builtins

    real = builtins.__import__
    monkeypatch.setattr(builtins, "__import__", lambda n, *a, **k: (_ for _ in ()).throw(ImportError()) if n == "yt_dlp" else real(n, *a, **k))
    with pytest.raises(reach.ReachError) as e:
        reach.youtube_search("x")
    assert e.value.code == "NEED_SETUP"


@pytest.mark.parametrize("prompt,expect", [
    ("tin tức mới nhất về giá vàng", ("news", "giá vàng")),
    ("điểm tin hôm nay", ("news", "")),
    ("tìm video youtube hướng dẫn excel pivot", ("youtube", "hướng dẫn excel pivot")),
    ("trên github có repo nào làm agent bằng python không", ("github", "agent python")),
    ("gợi ý vài repo github về OCR tiếng Việt", ("github", "ocr vietnamese")),
    ("hacker news đang nói gì về local llm", ("hackernews", "local llm")),
    ("viết tin tức quảng cáo cho sản phẩm", None),
    ("youtube là gì", None),
    ("giá vàng hôm nay", None),
])
def test_detect_platform_search(prompt, expect):
    assert reach.detect_platform_search(prompt) == expect


def test_fast_plan_routes_special_links_and_platforms():
    import app as app_mod
    from core import agent_orchestrator as ao

    ctx = {"user": ME, "attachments": [], "all_files": []}
    with app_mod.app.app_context():
        assert ao._detect_fast_plan("https://youtu.be/dQw4w9WgXcQ", [], ctx)[0]["tool"] == "reach.read"
        assert ao._detect_fast_plan("video này nói gì https://www.youtube.com/watch?v=dQw4w9WgXcQ", [], ctx)[0]["tool"] == "reach.read"
        assert ao._detect_fast_plan("tóm tắt repo https://github.com/acme/tool", [], ctx)[0]["tool"] == "reach.read"
        assert ao._detect_fast_plan("tóm tắt https://vnexpress.net/abc.html", [], ctx)[0]["tool"] == "web.fetch_page"
        step = ao._detect_fast_plan("tin tức mới nhất về giá vàng", [], ctx)[0]
        assert step == {"tool": "reach.search", "args": {"platform": "news", "query": "giá vàng", "max_results": 8}}
        assert ao._detect_fast_plan("mỗi sáng 8h tóm tắt tin tức kinh tế", [], ctx)[0]["tool"] == "automation.schedule"


def test_reach_tools_registered_for_everyone_and_format(fake_net):
    names = {t["name"] for t in tool_registry.catalog_for_llm({"email": "guest-1@open.sonxit.io.vn", "role": "user"})}
    assert {"reach.read", "reach.search"} <= names
    fake_net["hn.algolia.com"] = {"hits": [{"title": "Local LLMs", "url": "https://x.dev", "author": "pg", "objectID": "42",
                                            "points": 10, "num_comments": 2, "created_at": "2026-01-02T00:00:00Z"}]}
    r = tool_registry.execute_tool("reach.search", {"platform": "hn", "query": "llm"}, {"user": ME, "prompt": ""})
    assert r["ok"] and "**Local LLMs**" in r["output_text"] and r["sources"][0]["url"] == "https://x.dev"
    r = tool_registry.execute_tool("reach.read", {"url": "https://www.tiktok.com/@a/video/1"}, {"user": ME, "prompt": ""})
    assert not r["ok"] and r["error_code"] == "NEED_LOGIN"


def test_doctor_endpoint_admin_only(monkeypatch):
    import app as app_mod

    monkeypatch.setattr(reach, "doctor", lambda: [{"channel": "github", "ok": True, "code": "", "detail": "OK", "ms": 5}])
    c = app_mod.app.test_client()
    assert c.get("/api/ai/reach/doctor").status_code == 403


def test_doctor_reports_each_channel(monkeypatch):
    monkeypatch.setattr(reach, "youtube_search", lambda q, n: (_ for _ in ()).throw(reach.ReachError("NEED_SETUP")))
    monkeypatch.setattr(reach, "hn_search", lambda q, n: [])
    monkeypatch.setattr(reach, "_get_json", lambda url, h=None: {})
    monkeypatch.setattr(reach, "_get", lambda url, **k: _RSS)
    rows = {r["channel"]: r for r in reach.doctor()}
    assert rows["youtube"]["code"] == "NEED_SETUP" and not rows["youtube"]["ok"]
    assert rows["github"]["ok"] and rows["hackernews"]["ok"] and rows["news"]["ok"] and rows["google_news"]["ok"]
    assert any(r["code"] == "NEED_LOGIN" for r in rows.values())


# ── Bộ đánh giá định tuyến ───────────────────────────────────
def test_eval_harness_offline_passes():
    import importlib.util

    spec = importlib.util.spec_from_file_location("eval_assistant", experts.EXPERTS_DIR.parent / "scripts" / "eval_assistant.py")
    eval_assistant = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(eval_assistant)

    report = eval_assistant.run(semantic=False)
    assert report["fast_path"]["accuracy"] == 1.0, report["fast_path"]["failures"]
    assert report["experts"]["accuracy"] >= 0.9, report["experts"]["failures"]
