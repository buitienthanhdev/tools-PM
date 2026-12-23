"""Công cụ web: đọc trang công khai (chống SSRF) và tìm kiếm web (tách khỏi tool_registry.py)."""

import os
import re
import urllib.parse

from core import netguard


def _resolve_text_from_ctx(ctx, explicit_val=None):
    from core.tool_registry import _resolve_text_from_ctx as impl  # nạp muộn: tránh import vòng

    return impl(ctx, explicit_val)


# ── Tool 8: Web Research (Safe Public URL Reader) ─────────────
def _is_safe_public_url(url: str) -> bool:

    return netguard.is_public_url(url)


def _tool_web_fetch(args: dict, ctx: dict):
    import requests

    url = str(args.get("url") or "").strip()
    if not _is_safe_public_url(url):
        return {"ok": False, "error": "URL không hợp lệ hoặc thuộc mạng nội bộ không được phép truy cập."}
    try:
        r = None
        for _ in range(4):  # tự theo redirect để kiểm tra lại từng đích (audit S-6)
            r = requests.get(url, timeout=12, headers={"User-Agent": "ZEROXAI-Research/1.0"}, allow_redirects=False)
            if r.is_redirect or r.status_code in (301, 302, 303, 307, 308):
                url = urllib.parse.urljoin(url, r.headers.get("Location", ""))
                if not _is_safe_public_url(url):
                    return {"ok": False, "error": "Trang chuyển hướng tới địa chỉ nội bộ, đã chặn."}
                continue
            break
        else:
            return {"ok": False, "error": "Quá nhiều lần chuyển hướng."}
        r.raise_for_status()
        html = r.text[:150000]
        # Strip scripts/styles and HTML tags cleanly
        clean = re.sub(r"<(script|style|noscript)[^>]*>.*?</\1>", " ", html, flags=re.S | re.I)
        clean = re.sub(r"<[^>]+>", " ", clean)
        clean = re.sub(r"\s+", " ", clean).strip()[:5000]
        return {
            "ok": True,
            "summary": f"Đã đọc nội dung web: {url[:60]}",
            "output_text": clean,
        }
    except Exception as exc:
        return {"ok": False, "error": f"Không thể đọc trang web `{url}`: {exc}"}


# ── Tool 12: Real Web Search (DuckDuckGo HTML) ────────────────
def _search_cfg():
    from core import config as _cfg
    c = dict(_cfg.get().get("search") or {})
    c["provider"] = str(os.environ.get("PM_SEARCH_PROVIDER") or c.get("provider") or "").strip().lower()
    c["api_key"] = str(os.environ.get("PM_SEARCH_API_KEY") or c.get("api_key") or "").strip()
    return c


def _web_search_api(query, max_results):
    """Brave Search API hoặc Tavily. Trả [] nếu chưa cấu hình hoặc lỗi (khi đó dùng DuckDuckGo)."""
    import requests

    c = _search_cfg()
    if not c["provider"] or not c["api_key"]:
        return []
    try:
        if c["provider"] == "brave":
            r = requests.get(
                "https://api.search.brave.com/res/v1/web/search",
                params={"q": query, "count": max_results, "search_lang": "vi", "country": "VN"},
                headers={"Accept": "application/json", "X-Subscription-Token": c["api_key"]},
                timeout=12,
            )
            r.raise_for_status()
            items = (r.json().get("web") or {}).get("results") or []
            return [{"title": it.get("title", ""), "url": it.get("url", ""),
                     "snippet": re.sub(r"<[^>]+>", "", it.get("description") or "")} for it in items[:max_results]]
        if c["provider"] == "tavily":
            r = requests.post(
                "https://api.tavily.com/search",
                json={"query": query, "max_results": max_results, "search_depth": "basic"},
                headers={"Authorization": f"Bearer {c['api_key']}"},
                timeout=15,
            )
            r.raise_for_status()
            return [{"title": it.get("title", ""), "url": it.get("url", ""), "snippet": it.get("content") or ""}
                    for it in (r.json().get("results") or [])[:max_results]]
    except Exception as exc:
        print(f"[web_search] {c['provider']} lỗi: {exc}")
    return []


def _tool_web_search(args: dict, ctx: dict):
    import html as _html
    import requests

    query = str(args.get("query") or ctx.get("prompt") or "").strip()
    if not query:
        return {"ok": False, "error": "Thiếu từ khóa tìm kiếm web."}
    max_results = max(1, min(8, int(args.get("max_results") or 5)))

    results = _web_search_api(query, max_results)  # API chính thức (Brave/Tavily) nếu đã cấu hình key
    if results:
        return _web_search_result(query, results)

    try:
        r = requests.post(
            "https://html.duckduckgo.com/html/",
            data={"q": query, "kl": "vn-vi"},
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36"},
            timeout=12,
        )
        r.raise_for_status()
        body = r.text
    except Exception as exc:
        return {"ok": False, "error": f"Không thể tìm kiếm web lúc này: {exc}"}

    titles = re.findall(r'class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', body, flags=re.S)
    snippets = re.findall(r'class="result__snippet"[^>]*>(.*?)</(?:a|div|span)>', body, flags=re.S)

    results = []
    for i, (raw_href, raw_title) in enumerate(titles[:max_results]):
        title = _html.unescape(re.sub(r"<[^>]+>", "", raw_title)).strip()
        href = _html.unescape(raw_href)
        m_uddg = re.search(r"uddg=([^&]+)", href)
        if m_uddg:
            href = urllib.parse.unquote(m_uddg.group(1))
        snip = ""
        if i < len(snippets):
            snip = _html.unescape(re.sub(r"<[^>]+>", "", snippets[i])).strip()
        if title and href:
            results.append({"title": title, "url": href, "snippet": snip})

    if not results:
        hint = "" if _search_cfg()["provider"] else " (DuckDuckGo đang chặn máy chủ; đặt `search.provider` + `search.api_key` trong data/config.json để dùng Brave/Tavily)"
        return {"ok": False, "error": f"Không tìm thấy kết quả web phù hợp cho `{query}`.{hint}"}
    return _web_search_result(query, results)


def _web_search_result(query, results):
    formatted = "\n\n".join(
        f"{idx}. **{it['title']}**\n   - Nguồn: {it['url']}\n   - Tóm tắt: {it['snippet']}"
        for idx, it in enumerate(results, 1)
    )
    return {
        "ok": True,
        "summary": f"Đã tìm kiếm web `{query}` ({len(results)} nguồn trích dẫn)",
        "output_text": formatted,
        "suggested_tool": {"id": "worldview", "name": "5 phút chuyện thế giới", "route": "/5-phut-chuyen-the-gioi"},
    }
