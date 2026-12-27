"""Đọc trang web thành văn bản sạch: tải thường (netguard, chống SSRF) → nếu trang dựng bằng JS thì mở Chromium headless.

Tool `browser.read`: mở trang bằng trình duyệt thật (chạy JavaScript) rồi lấy chữ hiển thị.
Mọi request của trình duyệt (kể cả ảnh/script con) đều đi qua kiểm tra địa chỉ công khai; ảnh/phông/video bị bỏ để nhanh.
"""

import html as _html
import re
import threading
from urllib.parse import urlsplit

from core import netguard

_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
_browser_slots = threading.Semaphore(2)  # tối đa 2 trình duyệt cùng lúc (RAM máy chủ)


def html_to_text(html: str, limit: int = 8000) -> tuple[str, str]:
    """(tiêu đề, nội dung chữ) — ưu tiên <article>/<main>, bỏ script/style/menu/chân trang."""
    m = re.search(r"<title[^>]*>(.*?)</title>", html, flags=re.S | re.I)
    title = _html.unescape(re.sub(r"\s+", " ", m.group(1))).strip() if m else ""
    body = html
    for tag in ("article", "main"):
        mm = re.search(rf"<{tag}\b[^>]*>(.*?)</{tag}>", html, flags=re.S | re.I)
        if mm and len(mm.group(1)) > 1500:
            body = mm.group(1)
            break
    body = re.sub(r"<(script|style|noscript|svg|nav|header|footer|aside|form|iframe)\b[^>]*>.*?</\1>", " ", body, flags=re.S | re.I)
    body = re.sub(r"<(br|p|div|li|h[1-6]|tr)\b[^>]*>", "\n", body, flags=re.I)
    body = _html.unescape(re.sub(r"<[^>]+>", " ", body))
    lines = [re.sub(r"[ \t\xa0]+", " ", ln).strip() for ln in body.splitlines()]
    text = "\n".join(ln for ln in lines if len(ln) > 1)
    return title, re.sub(r"\n{3,}", "\n\n", text)[:limit]


def browser_text(url: str, limit: int = 8000, timeout_ms: int = 25000) -> tuple[str, str]:
    """Mở URL bằng Chromium headless, trả (tiêu đề, chữ hiển thị). Ném netguard.Blocked nếu URL không công khai."""
    if not netguard.is_public_url(url):
        raise netguard.Blocked("Địa chỉ không hợp lệ hoặc trỏ tới mạng nội bộ (SSRF).")
    from playwright.sync_api import sync_playwright

    seen = {}

    def guard(route):
        req = route.request
        if req.resource_type in ("image", "media", "font"):
            return route.abort()
        u = req.url
        if u.startswith(("data:", "blob:")):
            return route.continue_()
        host = urlsplit(u).hostname or ""
        if host not in seen:
            seen[host] = netguard.is_public_url(u)
        return route.continue_() if seen[host] else route.abort()

    with _browser_slots, sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        try:
            ctx = b.new_context(user_agent=_UA, locale="vi-VN", java_script_enabled=True, accept_downloads=False)
            ctx.route("**/*", guard)
            page = ctx.new_page()
            page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
            try:
                page.wait_for_load_state("networkidle", timeout=4000)
            except Exception:
                pass  # trang có kết nối dài (chat, quảng cáo): lấy những gì đã hiện
            if not netguard.is_public_url(page.url):
                raise netguard.Blocked("Trang chuyển hướng tới địa chỉ nội bộ, đã chặn.")
            title = page.title() or ""
            text = page.evaluate("() => document.body ? document.body.innerText : ''") or ""
        finally:
            b.close()
    lines = [re.sub(r"[ \t\xa0]+", " ", ln).strip() for ln in text.splitlines()]
    return title.strip(), re.sub(r"\n{3,}", "\n\n", "\n".join(ln for ln in lines if ln))[:limit]


def page_text(url: str, limit: int = 8000, allow_browser: bool = True) -> dict:
    """{ok, url, title, text, via} — tải thường trước; chữ quá ít (trang JS) thì mở trình duyệt."""
    title, text, via, err = "", "", "http", ""
    try:
        raw, ctype, final = netguard.fetch(url, timeout=15, max_bytes=4 * 1024 * 1024, headers={"User-Agent": _UA})
        url = final
        if ctype in ("text/plain", "text/markdown"):
            text = raw.decode("utf-8", "replace")[:limit]
        elif "html" in ctype or not ctype:
            title, text = html_to_text(raw.decode("utf-8", "replace"), limit)
        else:
            return {"ok": False, "url": url, "error": f"Không đọc được loại tệp {ctype}."}
    except netguard.Blocked as exc:
        return {"ok": False, "url": url, "error": str(exc)}
    except Exception as exc:
        err = str(exc)
    if allow_browser and len(text) < 600:
        try:
            title, text = browser_text(url, limit)
            via, err = "browser", ""
        except netguard.Blocked as exc:
            return {"ok": False, "url": url, "error": str(exc)}
        except Exception as exc:
            err = err or str(exc)
    if not text:
        return {"ok": False, "url": url, "error": err or "Trang không có nội dung chữ."}
    return {"ok": True, "url": url, "title": title, "text": text, "via": via}


def _tool_browser_read(args: dict, ctx: dict):
    url = str(args.get("url") or "").strip()
    if not url:
        m = re.search(r"https?://[^\s<>\"']+", ctx.get("prompt") or "")
        url = m.group(0) if m else ""
    if not url:
        return {"ok": False, "error": "Thiếu địa chỉ trang web cần mở."}
    r = page_text(url, limit=12000)
    if not r["ok"]:
        return {"ok": False, "error": f"Không mở được `{url}`: {r['error']}"}
    head = f"# {r['title']}\nNguồn: {r['url']}\n\n" if r["title"] else f"Nguồn: {r['url']}\n\n"
    return {
        "ok": True,
        "summary": f"Đã mở trang {'bằng trình duyệt' if r['via'] == 'browser' else ''} {r['url'][:70]}".replace("  ", " "),
        "output_text": head + r["text"],
    }


TOOLS = {
    "browser.read": {
        "module_id": "worldview",
        "permission": None,
        "description": "Mở trang web bằng trình duyệt thật (chạy JavaScript) rồi đọc toàn bộ chữ hiển thị — dùng cho trang động mà web.fetch_page đọc không ra.",
        "params": {"url": "https://..."},
        "handler": _tool_browser_read,
    },
}
