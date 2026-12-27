"""Nâng cấp AI Assistant giai đoạn 5: Agent theo dõi (canh nguồn lâu dài, chỉ báo khi có thay đổi, tự thử lại khi lỗi)."""

import json
import os

import pytest

from core import auth, browser_tools, llm, notify, reach, tool_registry, watchers

ACCOUNT = {"email": "an@congty.vn", "role": "user"}


@pytest.fixture
def app_obj():
    import app as app_mod

    return app_mod.app


def _convs(udir):
    with open(os.path.join(udir, "conversations.json"), encoding="utf-8") as f:
        return json.load(f)


# ── Hiểu câu yêu cầu ─────────────────────────────────────────
@pytest.mark.parametrize("text,expect", [
    ("báo tôi khi có tin mới về VinFast", {"kind": "news", "target": "VinFast"}),
    ("theo dõi giá vàng SJC ở https://sjc.com.vn/gia-vang báo khi trên 160 triệu",
     {"kind": "value", "target": "https://sjc.com.vn/gia-vang", "what": "giá vàng SJC", "op": ">", "threshold": 160.0, "unit": "triệu"}),
    ("báo tôi khi tỷ giá USD ở https://x.vn/ty-gia xuống dưới 25.000", {"kind": "value", "what": "tỷ giá USD", "op": "<", "threshold": 25000.0}),
    ("theo dõi lãi suất 12 tháng tại https://bank.vn/ls báo tôi khi thay đổi", {"kind": "value", "op": "change", "threshold": None}),
    ('theo dõi https://example.com/tuyen-dung báo khi có chữ "kế toán" mỗi 2 giờ',
     {"kind": "page", "keyword": "kế toán", "interval_minutes": 120}),
    ("theo dõi repo https://github.com/yt-dlp/yt-dlp có bản phát hành mới", {"kind": "github", "target": "yt-dlp/yt-dlp"}),
    ("theo dõi kênh https://www.youtube.com/@GaExcel mỗi 5 phút", {"kind": "youtube", "interval_minutes": 30}),  # tối thiểu 30 phút
])
def test_parse_request(text, expect):
    got = watchers.parse_request(text)
    assert {k: got.get(k) for k in expect} == expect


def test_parse_request_errors_are_actionable():
    assert "đường link" in watchers.parse_request("theo dõi giá vàng báo khi trên 160 triệu")["error"]
    assert "Ví dụ" in watchers.parse_request("theo dõi giúp tôi nhé")["error"]


@pytest.mark.parametrize("prompt,tool", [
    ("báo tôi khi có tin mới về VinFast", "watch.manage"),
    ("theo dõi https://example.com/viec-lam giúp mình", "watch.manage"),
    ("mỗi sáng 8h tóm tắt tin tức kinh tế", "automation.schedule"),
    ("cách theo dõi công nợ khách hàng", None),
    ("nhắc tôi khi nào cần nộp thuế", None),
])
def test_fast_plan_watch_vs_schedule(app_obj, prompt, tool):
    from core import agent_orchestrator as ao

    with app_obj.app_context():
        plan = ao._detect_fast_plan(prompt, [], {"user": ACCOUNT, "attachments": [], "all_files": []}) or []
    assert (plan[0]["tool"] if plan else None) == tool or (tool is None and plan and plan[0]["tool"] not in ("watch.manage", "automation.schedule"))


# ── Tạo / giới hạn ───────────────────────────────────────────
def test_create_validates_limits_and_dedupes(tmp_path):
    d = str(tmp_path)
    with pytest.raises(ValueError):
        watchers.create(d, {"kind": "page", "target": "http://127.0.0.1/admin"}, "a@b.vn")  # chống SSRF
    a = watchers.create(d, {"kind": "news", "target": "VinFast"}, "a@b.vn")
    assert watchers.create(d, {"kind": "news", "target": "VinFast"}, "a@b.vn")["id"] == a["id"]
    for i in range(watchers.MAX_ACTIVE - 1):
        watchers.create(d, {"kind": "news", "target": f"chủ đề {i}"}, "a@b.vn")
    with pytest.raises(ValueError):
        watchers.create(d, {"kind": "news", "target": "thêm nữa"}, "a@b.vn")
    assert "state" not in watchers.public(a)


def test_tool_requires_real_account(tmp_path):
    guest = {"email": "guest-0123456789abcdef@open.sonxit.io.vn", "role": "user"}
    r = tool_registry.execute_tool("watch.manage", {"request": "báo tôi khi có tin mới về VinFast"},
                                   {"user": guest, "user_dir": str(tmp_path), "prompt": ""})
    assert not r["ok"] and "đăng nhập" in r["error"]
    ctx = {"user": ACCOUNT, "user_dir": str(tmp_path), "prompt": ""}
    r = tool_registry.execute_tool("watch.manage", {"request": "báo tôi khi có tin mới về VinFast"}, ctx)
    assert r["ok"] and "Tin mới: VinFast" in r["output_text"]
    assert "VinFast" in tool_registry.execute_tool("watch.manage", {"operation": "list"}, ctx)["output_text"]
    assert tool_registry.execute_tool("watch.manage", {"operation": "pause", "name": "vinfast"}, ctx)["ok"]
    assert not watchers.list_watchers(str(tmp_path))[0]["enabled"]
    r = tool_registry.execute_tool("watch.manage", {"operation": "delete", "name": "Tin mới: VinFast"}, ctx)
    assert not r["ok"] and r["needs_approval"]["risk"] == 2  # xoá là thao tác L2: chờ người dùng duyệt
    assert tool_registry.execute_tool("watch.manage", {"operation": "delete", "name": "Tin mới: VinFast"}, {**ctx, "approved_call": True})["ok"]
    assert watchers.list_watchers(str(tmp_path)) == []


# ── Kiểm tra từng loại ───────────────────────────────────────
def test_page_baseline_then_only_meaningful_new_lines(tmp_path, app_obj, monkeypatch):
    d = str(tmp_path)
    page = {"text": "Tin tuyển dụng tháng này của công ty\nCập nhật lúc 10:15 ngày 24/12\nLượt xem: 1203"}
    monkeypatch.setattr(browser_tools, "page_text", lambda url, **k: {"ok": True, "url": url, "title": "Việc làm", "text": page["text"]})
    w = watchers.create(d, {"kind": "page", "target": "https://example.com/jobs"}, ACCOUNT["email"])
    r = watchers.check_now(app_obj, d, w["id"])
    assert r["ok"] and not r["alerted"] and "ghi mốc" in r["summary"]
    page["text"] = "Tin tuyển dụng tháng này của công ty\nCập nhật lúc 11:40 ngày 25/12\nLượt xem: 1999"
    assert not watchers.check_now(app_obj, d, w["id"])["alerted"]  # chỉ số/giờ đổi → không làm phiền
    page["text"] += "\nTuyển kế toán tổng hợp làm việc tại Hà Nội"
    r = watchers.check_now(app_obj, d, w["id"])
    assert r["alerted"] and r["watcher"]["alerts"] == 1
    conv = _convs(d)[0]
    assert conv["title"].startswith("[Theo dõi]") and "Tuyển kế toán tổng hợp" in conv["messages"][-1]["content"]
    assert notify.since(d, 0)[0]["conv_id"] == conv["id"]
    page["text"] += "\nTuyển nhân viên kinh doanh khu vực miền Nam"
    watchers.check_now(app_obj, d, w["id"])
    convs = _convs(d)
    assert len(convs) == 1 and len(convs[0]["messages"]) == 3  # cảnh báo sau nối vào cùng cuộc trò chuyện


def test_page_keyword_filter(tmp_path, app_obj, monkeypatch):
    d = str(tmp_path)
    page = {"text": "Danh sách việc làm đang mở hiện nay"}
    monkeypatch.setattr(browser_tools, "page_text", lambda url, **k: {"ok": True, "url": url, "title": "", "text": page["text"]})
    w = watchers.create(d, {"kind": "page", "target": "https://example.com/jobs", "keyword": "ke toan"}, ACCOUNT["email"])
    watchers.check_now(app_obj, d, w["id"])
    page["text"] += "\nTuyển nhân viên bán hàng thời vụ Tết"
    assert not watchers.check_now(app_obj, d, w["id"])["alerted"]
    page["text"] += "\nTuyển Kế Toán thuế có kinh nghiệm hai năm"
    assert watchers.check_now(app_obj, d, w["id"])["alerted"]


def test_news_and_github(tmp_path, app_obj, monkeypatch):
    d = str(tmp_path)
    feed = [{"title": "VinFast ra mẫu mới", "url": "https://a.vn/1", "author": "VnExpress", "published_at": "", "text": "", "source": "news"}]
    monkeypatch.setattr(reach, "news", lambda q, n=8, sources=None: list(feed))
    w = watchers.create(d, {"kind": "news", "target": "VinFast"}, ACCOUNT["email"])
    assert not watchers.check_now(app_obj, d, w["id"])["alerted"]
    feed.insert(0, {"title": "VinFast mở nhà máy", "url": "https://a.vn/2", "author": "Tuổi Trẻ", "published_at": "", "text": "", "source": "news"})
    r = watchers.check_now(app_obj, d, w["id"])
    assert r["alerted"] and r["summary"] == "1 tin mới"

    rel = {"tag_name": "v1.0", "name": "v1.0", "html_url": "https://github.com/a/b/releases/v1.0", "body": ""}
    monkeypatch.setattr(reach, "_get_json", lambda url, h=None: dict(rel))
    g = watchers.create(d, {"kind": "github", "target": "a/b"}, ACCOUNT["email"])
    assert not watchers.check_now(app_obj, d, g["id"])["alerted"]
    assert not watchers.check_now(app_obj, d, g["id"])["alerted"]
    rel.update(tag_name="v1.1", name="Bản sửa lỗi")
    r = watchers.check_now(app_obj, d, g["id"])
    assert r["alerted"] and "v1.1" in _convs(d)[0]["messages"][-1]["content"]


def test_value_alerts_only_when_crossing(tmp_path, app_obj, monkeypatch):
    from routes import workspace as ws

    d = str(tmp_path)
    page = {"price": "158,5"}
    monkeypatch.setattr(browser_tools, "page_text", lambda url, **k: {
        "ok": True, "url": url, "title": "", "text": f"Bảng giá vàng hôm nay\nVàng miếng SJC mua vào {page['price']} triệu đồng/lượng"})
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: {"value": float(page["price"].replace(",", ".")),
                                                           "evidence": f"Vàng miếng SJC mua vào {page['price']} triệu"})
    w = watchers.create(d, watchers.parse_request("theo dõi giá vàng SJC ở https://sjc.vn/gia báo khi trên 160 triệu"), ACCOUNT["email"])
    assert not watchers.check_now(app_obj, d, w["id"])["alerted"]
    page["price"] = "161"
    r = watchers.check_now(app_obj, d, w["id"])
    assert r["alerted"] and "đã vượt 160 triệu" in _convs(d)[0]["messages"][-1]["content"]
    page["price"] = "162"
    assert not watchers.check_now(app_obj, d, w["id"])["alerted"]  # vẫn trên ngưỡng: không báo lặp
    page["price"] = "159"
    watchers.check_now(app_obj, d, w["id"])
    page["price"] = "160,2"
    assert watchers.check_now(app_obj, d, w["id"])["alerted"]  # vượt lần nữa → báo lại


def test_value_rejects_invented_number(tmp_path, app_obj, monkeypatch):
    from routes import workspace as ws

    d = str(tmp_path)
    monkeypatch.setattr(browser_tools, "page_text", lambda url, **k: {"ok": True, "url": url, "title": "", "text": "Giá vàng: liên hệ"})
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    monkeypatch.setattr(llm, "chat_json", lambda *a, **k: {"value": 161, "evidence": "SJC 161 triệu"})
    w = watchers.create(d, {"kind": "value", "target": "https://sjc.vn/gia", "what": "giá vàng", "op": ">", "threshold": 160}, ACCOUNT["email"])
    r = watchers.check_now(app_obj, d, w["id"])
    assert not r["ok"] and "không chỉ được chỗ" in r["error"]


def test_failures_back_off_and_notify_once(tmp_path, app_obj, monkeypatch):
    d = str(tmp_path)
    monkeypatch.setattr(browser_tools, "page_text", lambda url, **k: {"ok": False, "url": url, "error": "HTTP 503"})
    w = watchers.create(d, {"kind": "page", "target": "https://example.com/x", "interval_minutes": 60}, ACCOUNT["email"])
    gaps = []
    for _ in range(4):
        r = watchers.check_now(app_obj, d, w["id"])
        gaps.append(r["watcher"]["next_check_at"] - r["watcher"]["last_check_at"])
    assert not r["ok"] and r["watcher"]["status"] == "error" and r["watcher"]["fail_count"] == 4
    assert gaps == [120 * 60_000, 240 * 60_000, 480 * 60_000, 960 * 60_000]
    errs = [n for n in notify.since(d, 0) if n["kind"] == "error"]
    assert len(errs) == 1 and "HTTP 503" in errs[0]["body"]
    monkeypatch.setattr(browser_tools, "page_text", lambda url, **k: {"ok": True, "url": url, "title": "", "text": "Nội dung trang đã hoạt động lại bình thường"})
    r = watchers.check_now(app_obj, d, w["id"])
    assert r["ok"] and r["watcher"]["fail_count"] == 0 and r["watcher"]["status"] == "ok"
    assert r["watcher"]["next_check_at"] - r["watcher"]["last_check_at"] == 60 * 60_000


def test_due_and_disabled(tmp_path):
    w = watchers.create(str(tmp_path), {"kind": "news", "target": "x y"}, "a@b.vn")
    assert watchers.due(w, w["next_check_at"])
    w2 = watchers.update(str(tmp_path), w["id"], {"enabled": False})
    assert not watchers.due(w2, 10**15)


# ── API ──────────────────────────────────────────────────────
def test_watchers_api(tmp_path, app_obj, monkeypatch):
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path))
    c = app_obj.test_client()
    c.get("/api/auth/me")
    assert c.post("/api/workspace/watchers", json={"request": "báo tôi khi có tin mới về VinFast"}).status_code == 403
    monkeypatch.setattr(auth, "current_user", lambda: ACCOUNT)
    assert c.post("/api/workspace/watchers", json={"request": "theo dõi giúp nhé"}).status_code == 400
    r = c.post("/api/workspace/watchers", json={"request": "báo tôi khi có tin mới về VinFast"})
    assert r.status_code == 201 and "tin mới" in r.get_json()["description"]
    wid = r.get_json()["watcher"]["id"]
    lst = c.get("/api/workspace/watchers").get_json()["watchers"]
    assert [x["id"] for x in lst] == [wid] and "state" not in lst[0]
    monkeypatch.setattr(reach, "news", lambda q, n=8, sources=None: [])
    r = c.post(f"/api/workspace/watchers/{wid}/check").get_json()
    assert r["ok"] and "ghi mốc" in r["summary"]
    assert c.patch(f"/api/workspace/watchers/{wid}", json={"enabled": False}).get_json()["watcher"]["enabled"] is False
    assert c.delete(f"/api/workspace/watchers/{wid}").status_code == 200
    assert c.delete(f"/api/workspace/watchers/{wid}").status_code == 404
