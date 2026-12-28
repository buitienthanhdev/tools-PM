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


_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"


def _ddg_search(query, max_results):
    import html as _html

    import requests

    r = requests.post("https://html.duckduckgo.com/html/", data={"q": query, "kl": "vn-vi"},
                      headers={"User-Agent": _UA}, timeout=12)
    r.raise_for_status()
    body = r.text
    titles = re.findall(r'class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', body, flags=re.S)
    snippets = re.findall(r'class="result__snippet"[^>]*>(.*?)</(?:a|div|span)>', body, flags=re.S)
    results = []
    for i, (raw_href, raw_title) in enumerate(titles[:max_results]):
        title = _html.unescape(re.sub(r"<[^>]+>", "", raw_title)).strip()
        href = _html.unescape(raw_href)
        m_uddg = re.search(r"uddg=([^&]+)", href)
        if m_uddg:
            href = urllib.parse.unquote(m_uddg.group(1))
        snip = _html.unescape(re.sub(r"<[^>]+>", "", snippets[i])).strip() if i < len(snippets) else ""
        if title and href:
            results.append({"title": title, "url": href, "snippet": snip})
    return results


def _bing_url(href):
    """Link kết quả Bing dạng bing.com/ck/a?...&u=a1<base64url> → URL gốc."""
    import base64

    m = re.search(r"[?&]u=a1([^&]+)", href)
    if not m:
        return href
    raw = m.group(1)
    try:
        return base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)).decode("utf-8", "replace")
    except ValueError:
        return href


def _bing_search(query, max_results):
    """Bing HTML: dự phòng khi DuckDuckGo chặn máy chủ (DDG nhận ra thư viện requests và trả trang 'anomaly')."""
    import html as _html

    import requests

    r = requests.get("https://www.bing.com/search", params={"q": query, "setlang": "vi", "adlt": "strict"},
                     headers={"User-Agent": _UA, "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8"}, timeout=12)
    r.raise_for_status()
    results = []
    for block in r.text.split('class="b_algo"')[1:]:
        m = re.search(r'<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>', block, flags=re.S)
        if not m:
            continue
        url = _bing_url(_html.unescape(m.group(1)))
        title = _html.unescape(re.sub(r"<[^>]+>", "", m.group(2))).strip()
        sm = re.search(r"<p[^>]*>(.*?)</p>", block, flags=re.S)
        snip = _html.unescape(re.sub(r"<[^>]+>", "", sm.group(1))).strip() if sm else ""
        snip = re.sub(r"^\s*\d{1,2} thg \d{1,2}, \d{4}\s*·\s*", "", snip)
        snip = re.sub(r"\s*Đọc thêm\s*$", "", snip)
        if title and url.startswith("http"):
            results.append({"title": title, "url": url, "snippet": snip})
        if len(results) >= max_results:
            break
    return results


_STOP = {"và", "của", "các", "những", "cho", "với", "là", "gì", "thế", "nào", "năm", "the", "and", "for", "how", "what", "vs",
         "tìm", "kiếm", "trên", "mạng", "tra", "google", "web", "bao", "nhiêu", "giúp", "tôi", "mình", "xem", "hãy", "được",
         "không", "có", "này", "đó", "về", "mới", "nhất", "cập", "nhật", "hiện", "nay"}
_ASK = re.compile(r"^(?:hãy\s+|giúp\s+(?:tôi|mình)\s+|cho\s+(?:tôi|mình)\s+(?:biết\s+)?)?(?:tìm\s+(?:kiếm\s+)?(?:trên\s+mạng|trên\s+web|web|google)?|tra\s+google|search\s+web)\s*[:,-]?\s*", re.I)


def clean_query(q: str) -> str:
    """Bỏ lời nhờ ('tìm trên mạng', 'giúp tôi'...) khỏi câu hỏi trước khi đưa cho máy tìm kiếm."""
    out = _ASK.sub("", (q or "").strip()).strip(" ?.!")
    return out or (q or "").strip()
_NSFW = re.compile(r"\b(sex|porn|xxx|jav|phim ?sex|địt|bú ?cu|lồn|viet69|nude|18\+)\b", re.I)


def _relevant(query, items):
    """Máy tìm kiếm miễn phí (không có key) hay trả kết quả lạc đề/người lớn: lọc theo từ khóa và chặn nội dung 18+."""
    words = {w for w in re.findall(r"[0-9a-zA-ZÀ-ỹ]{2,}", query.lower()) if w not in _STOP}
    need = max(1, (len(words) + 1) // 2)
    out = []
    for it in items:
        hay = f"{it['title']} {it['snippet']} {it['url']}".lower()
        if _NSFW.search(hay):
            continue
        if sum(w in hay for w in words) >= need:
            out.append(it)
    return out


def wiki_search(query, lang="vi", max_results=2):
    """Wikipedia (API chính thức, không chặn máy chủ): nguồn nền đáng tin cho Deep Research."""
    import requests

    try:
        r = requests.get(f"https://{lang}.wikipedia.org/w/api.php", timeout=10,
                         params={"action": "query", "list": "search", "srsearch": query, "srlimit": max_results, "format": "json"},
                         headers={"User-Agent": "ZEROXAI-Research/1.0 (https://sonxit.io.vn)"})
        r.raise_for_status()
        hits = (r.json().get("query") or {}).get("search") or []
    except Exception as exc:
        print(f"[wiki_search] lỗi: {exc}")
        return []
    return [{"title": h["title"], "url": f"https://{lang}.wikipedia.org/wiki/{urllib.parse.quote(h['title'].replace(' ', '_'))}",
             "snippet": re.sub(r"<[^>]+>", "", h.get("snippet") or "")} for h in hits]


def search_list(query, max_results=5):
    """Danh sách kết quả [{title,url,snippet}]: API có key (Brave/Tavily) → DuckDuckGo → Bing (đã lọc lạc đề/18+)."""
    results = _web_search_api(query, max_results)
    if results:
        return results
    for engine in (_ddg_search, _bing_search):
        try:
            results = _relevant(query, engine(query, max_results + 3))[:max_results]
        except Exception as exc:
            print(f"[web_search] {engine.__name__} lỗi: {exc}")
        if results:
            break
    return results


def _tool_web_search(args: dict, ctx: dict):
    query = clean_query(str(args.get("query") or ctx.get("prompt") or ""))
    if not query:
        return {"ok": False, "error": "Thiếu từ khóa tìm kiếm web."}
    max_results = max(1, min(8, int(args.get("max_results") or 5)))
    results = search_list(query, max_results)
    if not results:
        hint = "" if _search_cfg()["provider"] else " (các máy tìm kiếm miễn phí đang chặn máy chủ; đặt `search.provider` + `search.api_key` trong data/config.json để dùng Brave/Tavily)"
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
