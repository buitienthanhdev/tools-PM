"""Kênh đọc Internet chỉ-đọc (ý tưởng từ Agent-Reach): YouTube, GitHub, Hacker News, báo Việt Nam, web.

Nguyên tắc:
- Chỉ ĐỌC dữ liệu công khai. Không đăng nhập hộ người dùng, không hỏi mật khẩu/cookie. Kênh cần đăng nhập
  (Reddit, X, Facebook, TikTok, LinkedIn, Instagram) trả mã NEED_LOGIN thay vì cố lách.
- Mọi kênh trả về cùng một dạng item: {title, url, author, published_at, text, source}.
- Lỗi có mã rõ ràng để AI giải thích đúng cho người dùng: NEED_SETUP, NEED_LOGIN, RATE_LIMITED,
  UPSTREAM_BROKEN, NOT_FOUND, BAD_INPUT.
- HTTP đi qua netguard (chống SSRF); `doctor()` kiểm tra sức khoẻ từng kênh.
"""

import os
import re
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from urllib.parse import quote, urlsplit

import requests

from core import netguard

_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"

ERROR_HINTS = {
    "NEED_SETUP": "Máy chủ chưa cài thành phần cho kênh này.",
    "NEED_LOGIN": "Kênh này chỉ đọc được khi đăng nhập; ZEROXAI không đăng nhập hộ để bảo vệ tài khoản của bạn.",
    "RATE_LIMITED": "Nguồn đang giới hạn số lần truy cập, thử lại sau ít phút.",
    "UPSTREAM_BROKEN": "Nguồn dữ liệu đang lỗi hoặc đổi cấu trúc.",
    "NOT_FOUND": "Không tìm thấy nội dung.",
    "BAD_INPUT": "Thiếu hoặc sai thông tin đầu vào.",
}

# Mạng xã hội cần đăng nhập: không đọc (chính sách an toàn), báo rõ để người dùng dán nội dung vào chat.
LOGIN_HOSTS = ("reddit.com", "x.com", "twitter.com", "facebook.com", "fb.com", "instagram.com",
               "tiktok.com", "linkedin.com", "threads.net", "zalo.me")

NEWS_FEEDS = {
    "vnexpress": "https://vnexpress.net/rss/tin-moi-nhat.rss",
    "tuoitre": "https://tuoitre.vn/rss/tin-moi-nhat.rss",
    "thanhnien": "https://thanhnien.vn/rss/home.rss",
    "dantri": "https://dantri.com.vn/rss/home.rss",
    "cafef": "https://cafef.vn/home.rss",
}
GOOGLE_NEWS = "https://news.google.com/rss/search?q={q}&hl=vi&gl=VN&ceid=VN:vi"

_YT_ID = re.compile(r"(?:youtube\.com/(?:watch\?(?:[^#\s]*&)?v=|shorts/|live/|embed/)|youtu\.be/)([A-Za-z0-9_-]{11})")
_GH = re.compile(r"github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?(?:/(issues|pull)/(\d+))?(?:[/?#]|$)")
_HN = re.compile(r"news\.ycombinator\.com/item\?id=(\d+)")


class ReachError(Exception):
    def __init__(self, code: str, detail: str = ""):
        self.code = code
        self.detail = detail or ERROR_HINTS.get(code, "")
        super().__init__(f"{code}: {self.detail}")


def _item(title="", url="", author="", published_at="", text="", source=""):
    return {"title": (title or "").strip(), "url": url or "", "author": (author or "").strip(),
            "published_at": published_at or "", "text": (text or "").strip(), "source": source}


def _get(url: str, *, headers=None, max_bytes=3 * 1024 * 1024, timeout=15) -> bytes:
    h = {"User-Agent": _UA}
    h.update(headers or {})
    try:
        raw, _ct, _final = netguard.fetch(url, timeout=timeout, max_bytes=max_bytes, headers=h)
        return raw
    except netguard.Blocked as exc:
        raise ReachError("BAD_INPUT", str(exc))
    except requests.HTTPError as exc:
        code = exc.response.status_code if exc.response is not None else 0
        if code == 404:
            raise ReachError("NOT_FOUND")
        if code in (401, 403, 429):
            raise ReachError("RATE_LIMITED" if code == 429 or "github" in url else "NEED_LOGIN")
        raise ReachError("UPSTREAM_BROKEN", f"HTTP {code}")
    except requests.RequestException as exc:
        raise ReachError("UPSTREAM_BROKEN", type(exc).__name__)


def _get_json(url: str, headers=None):
    import json

    try:
        return json.loads(_get(url, headers=headers).decode("utf-8", "replace"))
    except ValueError:
        raise ReachError("UPSTREAM_BROKEN", "dữ liệu trả về không phải JSON")


# ---------------- YouTube (yt-dlp, không cần khoá API) ----------------

def _ydl(opts=None):
    try:
        import yt_dlp
    except ImportError:
        raise ReachError("NEED_SETUP", "Chưa cài yt-dlp (pip install yt-dlp).")
    base = {"quiet": True, "no_warnings": True, "skip_download": True, "noplaylist": True, "socket_timeout": 15}
    base.update(opts or {})
    return yt_dlp.YoutubeDL(base)


def _yt_call(fn):
    try:
        return fn()
    except ReachError:
        raise
    except Exception as exc:  # yt_dlp.utils.DownloadError…
        msg = str(exc)
        if re.search(r"Sign in|login|age", msg, re.I):
            raise ReachError("NEED_LOGIN", "Video yêu cầu đăng nhập/giới hạn độ tuổi.")
        if re.search(r"unavailable|not exist|private|removed", msg, re.I):
            raise ReachError("NOT_FOUND", "Video không tồn tại hoặc đã bị ẩn.")
        if "429" in msg:
            raise ReachError("RATE_LIMITED")
        raise ReachError("UPSTREAM_BROKEN", msg[:160])


def _ymd(d):
    d = str(d or "")
    return f"{d[:4]}-{d[4:6]}-{d[6:8]}" if re.fullmatch(r"\d{8}", d) else ""


def youtube_search(query: str, n: int = 5) -> list:
    n = max(1, min(int(n or 5), 10))

    def run():
        with _ydl({"extract_flat": "in_playlist"}) as y:
            return y.extract_info(f"ytsearch{n}:{query}", download=False)

    info = _yt_call(run) or {}
    out = []
    for e in info.get("entries") or []:
        vid = e.get("id") or ""
        dur = e.get("duration")
        meta = []
        if dur:
            meta.append(f"{int(dur) // 60}:{int(dur) % 60:02d}")
        if e.get("view_count"):
            meta.append(f"{e['view_count']:,} lượt xem".replace(",", "."))
        out.append(_item(e.get("title"), f"https://www.youtube.com/watch?v={vid}", e.get("channel") or e.get("uploader"),
                         "", " · ".join(meta), "youtube"))
    return out


def _pick_caption(info: dict, langs=("vi", "vi-orig", "en", "en-orig")):
    for pool in (info.get("subtitles") or {}, info.get("automatic_captions") or {}):
        for lang in list(langs) + [k for k in pool if k.endswith("-orig")]:
            for f in pool.get(lang) or []:
                if f.get("ext") == "json3" and f.get("url"):
                    return lang, f["url"]
    return "", ""


def _json3_text(raw: bytes, limit: int) -> str:
    import json

    data = json.loads(raw.decode("utf-8", "replace"))
    parts, size = [], 0
    for ev in data.get("events") or []:
        seg = "".join(s.get("utf8", "") for s in ev.get("segs") or []).replace("\n", " ").strip()
        if not seg:
            continue
        if ev.get("tStartMs") is not None and (not parts or len(parts) % 20 == 0):
            t = int(ev["tStartMs"]) // 1000
            seg = f"[{t // 60}:{t % 60:02d}] {seg}"
        parts.append(seg)
        size += len(seg) + 1
        if size > limit:
            break
    return " ".join(parts)[:limit]


def youtube_video(url: str, transcript: bool = True, limit: int = 12000) -> dict:
    m = _YT_ID.search(url or "")
    if not m:
        raise ReachError("BAD_INPUT", "Không nhận ra mã video YouTube.")
    vurl = f"https://www.youtube.com/watch?v={m.group(1)}"

    def run():
        with _ydl() as y:  # process=False: chỉ lấy metadata + phụ đề, không giải mã định dạng video (nhanh)
            return y.extract_info(vurl, download=False, process=False)

    info = _yt_call(run) or {}
    head = []
    if info.get("duration"):
        head.append(f"Thời lượng: {int(info['duration']) // 60} phút {int(info['duration']) % 60} giây")
    if info.get("view_count"):
        head.append(f"Lượt xem: {info['view_count']:,}".replace(",", "."))
    desc = (info.get("description") or "").strip()[:1500]
    body = "\n".join(head)
    if desc:
        body += f"\n\nMô tả:\n{desc}"
    lang, cap = _pick_caption(info) if transcript else ("", "")
    if cap:
        try:
            body += f"\n\nLời thoại (phụ đề {lang}):\n" + _json3_text(_get(cap), limit)
        except Exception:
            body += "\n\n(Không tải được phụ đề.)"
    elif transcript:
        body += "\n\n(Video không có phụ đề tiếng Việt/Anh — chỉ tóm tắt được từ tiêu đề và mô tả.)"
    return _item(info.get("title"), vurl, info.get("channel") or info.get("uploader"), _ymd(info.get("upload_date")),
                 body, "youtube")


# ---------------- GitHub (REST API công khai) ----------------

def _gh_headers(raw=False):
    h = {"Accept": "application/vnd.github.raw" if raw else "application/vnd.github+json"}
    tok = os.environ.get("GITHUB_TOKEN", "").strip()  # tuỳ chọn: nâng giới hạn 60 → 5000 lượt/giờ
    if tok:
        h["Authorization"] = f"Bearer {tok}"
    return h


def github_repo(owner: str, repo: str, readme_limit: int = 6000) -> dict:
    r = _get_json(f"https://api.github.com/repos/{quote(owner)}/{quote(repo)}", _gh_headers())
    facts = [f"⭐ {r.get('stargazers_count', 0):,} sao · {r.get('forks_count', 0):,} fork · {r.get('open_issues_count', 0)} issue mở",
             f"Ngôn ngữ: {r.get('language') or '—'} · Giấy phép: {((r.get('license') or {}).get('spdx_id')) or '—'}",
             f"Cập nhật: {(r.get('pushed_at') or '')[:10]}"]
    if r.get("topics"):
        facts.append("Chủ đề: " + ", ".join(r["topics"][:10]))
    text = (r.get("description") or "") + "\n" + "\n".join(facts)
    try:
        readme = _get(f"https://api.github.com/repos/{quote(owner)}/{quote(repo)}/readme", headers=_gh_headers(True),
                      max_bytes=1024 * 1024).decode("utf-8", "replace")
        readme = re.sub(r"<[^>]+>", " ", readme)
        text += "\n\nREADME:\n" + re.sub(r"\n{3,}", "\n\n", readme)[:readme_limit]
    except ReachError:
        pass
    return _item(r.get("full_name"), r.get("html_url"), (r.get("owner") or {}).get("login"), (r.get("created_at") or "")[:10],
                 text, "github")


def github_issue(owner: str, repo: str, number: int, comments: int = 8) -> dict:
    base = f"https://api.github.com/repos/{quote(owner)}/{quote(repo)}/issues/{int(number)}"
    r = _get_json(base, _gh_headers())
    text = f"Trạng thái: {r.get('state')} · {r.get('comments', 0)} bình luận\n\n{(r.get('body') or '')[:4000]}"
    if r.get("comments"):
        try:
            for c in _get_json(f"{base}/comments?per_page={comments}", _gh_headers())[:comments]:
                text += f"\n\n— {(c.get('user') or {}).get('login')}: {(c.get('body') or '')[:800]}"
        except ReachError:
            pass
    return _item(f"#{number} {r.get('title')}", r.get("html_url"), (r.get("user") or {}).get("login"),
                 (r.get("created_at") or "")[:10], text, "github")


def github_search(query: str, n: int = 5) -> list:
    n = max(1, min(int(n or 5), 10))
    r = _get_json(f"https://api.github.com/search/repositories?q={quote(query)}&per_page={n}", _gh_headers())
    return [_item(x.get("full_name"), x.get("html_url"), (x.get("owner") or {}).get("login"), (x.get("pushed_at") or "")[:10],
                  f"⭐ {x.get('stargazers_count', 0):,} · {x.get('language') or '—'} — {x.get('description') or ''}", "github")
            for x in (r.get("items") or [])[:n]]


# ---------------- Hacker News (Algolia API) ----------------

def hn_search(query: str, n: int = 5) -> list:
    n = max(1, min(int(n or 5), 10))
    r = _get_json(f"https://hn.algolia.com/api/v1/search?query={quote(query)}&tags=story&hitsPerPage={n}")
    return [_item(h.get("title"), h.get("url") or f"https://news.ycombinator.com/item?id={h.get('objectID')}", h.get("author"),
                  (h.get("created_at") or "")[:10], f"{h.get('points', 0)} điểm · {h.get('num_comments', 0)} bình luận · "
                  f"thảo luận: https://news.ycombinator.com/item?id={h.get('objectID')}", "hackernews")
            for h in (r.get("hits") or [])[:n]]


def hn_item(item_id: int, comments: int = 10) -> dict:
    r = _get_json(f"https://hn.algolia.com/api/v1/items/{int(item_id)}")
    text = re.sub(r"<[^>]+>", " ", r.get("text") or "")
    if r.get("url"):
        text = f"Bài gốc: {r['url']}\n{text}"
    for c in (r.get("children") or [])[:comments]:
        body = re.sub(r"<[^>]+>", " ", c.get("text") or "").strip()
        if body:
            text += f"\n\n— {c.get('author')}: {body[:700]}"
    return _item(r.get("title"), f"https://news.ycombinator.com/item?id={item_id}", r.get("author"),
                 (r.get("created_at") or "")[:10], text, "hackernews")


# ---------------- Tin tức Việt Nam (RSS) ----------------

def _strip_accents(s: str) -> str:
    import unicodedata

    s = unicodedata.normalize("NFD", (s or "").lower()).replace("đ", "d")
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn")


def _parse_rss(raw: bytes, source: str) -> list:
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        raise ReachError("UPSTREAM_BROKEN", f"RSS {source} hỏng")
    out = []
    for it in root.iter("item"):
        title = (it.findtext("title") or "").strip()
        desc = re.sub(r"<[^>]+>", " ", it.findtext("description") or "")
        desc = re.sub(r"\s+", " ", desc).strip()
        pub = it.findtext("pubDate") or ""
        try:
            pub = parsedate_to_datetime(pub).isoformat(timespec="minutes")
        except Exception:
            pub = ""
        src = source
        if source == "google":  # "Tiêu đề - Tên báo"
            src = (it.findtext("source") or "").strip() or "google"
            title = re.sub(r"\s+-\s+[^-]{2,40}$", "", title)
        out.append(_item(title, (it.findtext("link") or "").strip(), src, pub, desc[:400], "news"))
    return out


def news(query: str = "", n: int = 8, sources=None) -> list:
    """Có chủ đề → Google News tiếng Việt (tìm theo từ khoá) + lọc báo RSS; không chủ đề → tin mới nhất các báo."""
    n = max(1, min(int(n or 8), 15))
    q = (query or "").strip()
    feeds = {k: v for k, v in NEWS_FEEDS.items() if not sources or k in sources}
    jobs = {k: v for k, v in feeds.items()}
    if q:
        jobs["google"] = GOOGLE_NEWS.format(q=quote(q))
    results, errors = [], []

    def one(kv):
        k, url = kv
        try:
            return _parse_rss(_get(url), k)
        except ReachError as exc:
            errors.append(exc)
            return []

    with ThreadPoolExecutor(max_workers=6) as ex:
        for items in ex.map(one, jobs.items()):
            results.extend(items)
    if not results and errors:
        raise errors[0]
    if q:
        phrase = " ".join(re.findall(r"\w+", _strip_accents(q)))
        terms = [t for t in phrase.split() if len(t) > 1]

        def score(it):  # khớp nguyên từ (không khớp "gia" trong "giang"), cụm liền nhau được cộng thêm
            words = re.findall(r"\w+", _strip_accents(it["title"] + " " + it["text"]))
            hay = " " + " ".join(words) + " "
            return sum(1 for t in terms if t in words) + (len(terms) if f" {phrase} " in hay else 0)

        need = len(terms) if len(terms) <= 2 else (len(terms) + 1) // 2
        results = [it for it in results if it["author"] not in NEWS_FEEDS or score(it) >= need]
        results.sort(key=lambda it: (score(it), it["published_at"]), reverse=True)
    else:
        results.sort(key=lambda it: it["published_at"], reverse=True)
    seen, out = set(), []
    for it in results:
        key = _strip_accents(it["title"])[:60]
        if key and key not in seen:
            seen.add(key)
            out.append(it)
        if len(out) >= n:
            break
    if not out:
        raise ReachError("NOT_FOUND", f"Không có tin nào khớp “{q}”.")
    return out


# ---------------- Điều hướng ----------------

def read(url: str) -> dict:
    url = (url or "").strip()
    if not re.match(r"https?://", url):
        raise ReachError("BAD_INPUT", "Cần một đường link bắt đầu bằng http(s)://")
    host = (urlsplit(url).hostname or "").lower()
    if any(host == h or host.endswith("." + h) for h in LOGIN_HOSTS):
        raise ReachError("NEED_LOGIN", f"{host} chỉ cho xem khi đăng nhập. Hãy sao chép nội dung bài viết dán vào chat.")
    if _YT_ID.search(url):
        return youtube_video(url)
    m = _GH.search(url)
    if m and host in ("github.com", "www.github.com"):
        owner, repo, kind, num = m.groups()
        return github_issue(owner, repo, int(num)) if kind and num else github_repo(owner, repo)
    m = _HN.search(url)
    if m:
        return hn_item(int(m.group(1)))
    from core import browser_tools

    r = browser_tools.page_text(url, limit=12000)
    if not r["ok"]:
        raise ReachError("UPSTREAM_BROKEN", r.get("error") or "")
    return _item(r.get("title"), r.get("url"), "", "", r.get("text"), "web")


def is_special_url(url: str) -> bool:
    """Link cần đọc theo kiểu riêng (video, repo, thảo luận) hoặc mạng xã hội cần đăng nhập."""
    host = (urlsplit(url or "").hostname or "").lower()
    if any(host == h or host.endswith("." + h) for h in LOGIN_HOSTS):
        return True
    return bool(_YT_ID.search(url or "") or _HN.search(url or "")
                or (host in ("github.com", "www.github.com") and _GH.search(url or "")))


_FILLER = re.compile(
    r"\b(?:hãy|giúp|giùm|dùm|cho|tôi|mình|em|bạn|xin|vui lòng|làm ơn|tìm kiếm|tìm|kiếm|tra cứu|tra|liệt kê|gợi ý|"
    r"cập nhật|tổng hợp|điểm qua|xem|đọc|có|những|các|vài|một số|mấy|top|\d+|nào|gì|không|nhé|nha|với|ạ|đi|về|"
    r"liên quan|chủ đề|mới nhất|mới|hôm nay|hôm qua|sáng nay|trưa nay|chiều nay|tối nay|trong ngày|gần đây|hot|nóng|nổi bật|đáng chú ý|hay|nhất|trên|ở|từ|của|video|clip|"
    r"kênh|youtube|yt|github|repo|repository|kho mã|mã nguồn|mở|open source|dự án|hacker\s*news|hn|tin tức|tin|"
    r"điểm báo|điểm tin|bản tin|thời sự|báo chí|báo|là|nói|đang|được|thế nào|ra sao|sao)\b", re.I)
_NEWS = re.compile(r"tin tức|tin mới|điểm tin|điểm báo|tin nóng|bản tin|thời sự|đọc báo|báo chí|tin hôm nay|tin trong ngày")
_WRITE = re.compile(r"^(?:hãy\s+|giúp\s+(?:tôi|mình)\s+)?(?:viết|soạn|sáng tác|dịch|tạo|làm)\b")
_SEEK = re.compile(r"tìm|kiếm|gợi ý|liệt kê|top|có (?:video|repo|dự án)|nào|giới thiệu|list|search|tra")


def _topic(text: str) -> str:
    t = _FILLER.sub(" ", text.lower())
    return re.sub(r"[\s,.;:!?\"'“”()]+", " ", t).strip()


def detect_platform_search(prompt: str):
    """(platform, query) khi người dùng muốn tìm trên một nền tảng cụ thể; None nếu không phải."""
    p = (prompt or "").lower().strip()
    if not p or re.search(r"https?://", p) or _WRITE.search(p):
        return None
    if "youtube" in p and _SEEK.search(p):
        q = _topic(p)
        return ("youtube", q) if q else None
    if "github" in p and _SEEK.search(p):  # GitHub tìm tốt bằng từ khoá tiếng Anh: bỏ chữ tiếng Việt nếu còn từ ASCII
        q = _topic(p)
        en = [w for w in q.split() if w.isascii() and w not in ("lam", "bang", "dung", "de", "cho")]
        if re.search(r"tiếng việt|việt nam", q):
            en.append("vietnamese")
        q = " ".join(en) or q
        return ("github", q) if q else None
    if re.search(r"hacker\s*news", p):
        q = _topic(p)
        return ("hackernews", q) if q else None
    if _NEWS.search(p):
        return "news", _topic(p)
    return None


PLATFORMS = {"youtube": youtube_search, "github": github_search, "hackernews": hn_search, "news": news}
_ALIASES = {"yt": "youtube", "hn": "hackernews", "tin": "news", "tintuc": "news", "bao": "news", "gh": "github"}


def search(platform: str, query: str, n: int = 5) -> list:
    p = _ALIASES.get((platform or "").lower().replace(" ", ""), (platform or "").lower())
    if p in ("reddit", "twitter", "x", "facebook", "tiktok", "linkedin", "instagram"):
        raise ReachError("NEED_LOGIN", f"Tìm trên {p} cần đăng nhập; ZEROXAI không làm hộ. Dùng web.search thay thế.")
    fn = PLATFORMS.get(p)
    if not fn:
        raise ReachError("BAD_INPUT", f"Nền tảng chưa hỗ trợ: {platform}. Chọn: {', '.join(PLATFORMS)}.")
    if not (query or "").strip() and p != "news":
        raise ReachError("BAD_INPUT", "Thiếu từ khoá tìm kiếm.")
    return fn(query, n)


def doctor() -> list:
    """Kiểm tra nhanh từng kênh: [{channel, ok, code, detail, ms}]."""
    probes = {
        "youtube": lambda: youtube_search("tin tức", 1),
        "github": lambda: _get_json("https://api.github.com/rate_limit", _gh_headers()),
        "hackernews": lambda: hn_search("python", 1),
        "news": lambda: _parse_rss(_get(NEWS_FEEDS["vnexpress"]), "vnexpress"),
        "google_news": lambda: _parse_rss(_get(GOOGLE_NEWS.format(q="kinh%20t%E1%BA%BF")), "google"),
    }

    def run(kv):
        name, fn = kv
        t = time.time()
        try:
            fn()
            row = {"channel": name, "ok": True, "code": "", "detail": "OK"}
        except ReachError as exc:
            row = {"channel": name, "ok": False, "code": exc.code, "detail": exc.detail}
        except Exception as exc:
            row = {"channel": name, "ok": False, "code": "UPSTREAM_BROKEN", "detail": f"{type(exc).__name__}: {exc}"[:200]}
        row["ms"] = int((time.time() - t) * 1000)
        return row

    with ThreadPoolExecutor(max_workers=5) as ex:
        rows = list(ex.map(run, probes.items()))
    rows.append({"channel": "reddit / x / facebook / tiktok", "ok": False, "code": "NEED_LOGIN",
                 "detail": "Không hỗ trợ theo chính sách: cần đăng nhập.", "ms": 0})
    return rows


# ---------------- Tool cho Agent ----------------

def _fmt(items: list) -> str:
    lines = []
    for i, it in enumerate(items, 1):
        meta = " · ".join(x for x in (it["author"], it["published_at"][:16].replace("T", " ")) if x)
        lines.append(f"{i}. **{it['title']}**" + (f" — {meta}" if meta else "") + f"\n   {it['url']}"
                     + (f"\n   {it['text']}" if it["text"] else ""))
    return "\n".join(lines)


def _err(exc: ReachError, what: str) -> dict:
    return {"ok": False, "error": f"{what}: [{exc.code}] {exc.detail}", "error_code": exc.code}


def _tool_reach_read(args: dict, ctx: dict):
    url = str(args.get("url") or "").strip()
    if not url:
        m = re.search(r"https?://[^\s<>\"']+", ctx.get("prompt") or "")
        url = m.group(0) if m else ""
    try:
        it = read(url)
    except ReachError as exc:
        return _err(exc, f"Không đọc được `{url or '(trống)'}`")
    meta = " · ".join(x for x in (it["author"], it["published_at"]) if x)
    out = f"# {it['title']}\nNguồn: {it['url']}" + (f" ({meta})" if meta else "") + f"\n\n{it['text']}"
    return {"ok": True, "summary": f"Đã đọc {it['source']}: {it['title'][:70]}", "output_text": out,
            "sources": [{"title": it["title"], "url": it["url"]}]}


def _tool_reach_search(args: dict, ctx: dict):
    platform = str(args.get("platform") or "").strip()
    query = str(args.get("query") or "").strip()
    try:
        n = int(args.get("max_results") or 6)
    except (TypeError, ValueError):
        n = 6
    try:
        items = search(platform, query, n)
    except ReachError as exc:
        return _err(exc, f"Tìm trên {platform or '?'} thất bại")
    label = {"youtube": "YouTube", "github": "GitHub", "hackernews": "Hacker News", "news": "báo Việt Nam"}.get(
        _ALIASES.get(platform.lower(), platform.lower()), platform)
    head = f"Kết quả trên {label}" + (f" cho “{query}”" if query else " (tin mới nhất)") + f" — {len(items)} mục:\n\n"
    return {"ok": True, "summary": f"Tìm {label}: {len(items)} kết quả", "output_text": head + _fmt(items),
            "sources": [{"title": it["title"], "url": it["url"]} for it in items]}


TOOLS = {
    "reach.read": {
        "module_id": "worldview",
        "permission": None,
        "description": (
            "Đọc NỘI DUNG một link công khai theo đúng loại nguồn: video YouTube (tiêu đề, mô tả, LỜI THOẠI từ phụ đề), "
            "repo GitHub (mô tả, số sao, README) hoặc issue/PR GitHub (nội dung + bình luận), bài Hacker News (+ bình luận), "
            "trang web khác (chữ sạch). Ví dụ: {\"url\": \"https://youtu.be/abc123xyz00\"} để tóm tắt video. "
            "KHÔNG dùng cho Facebook/TikTok/X/Reddit (cần đăng nhập → trả NEED_LOGIN)."),
        "params": {"url": "https://... (link đầy đủ người dùng gửi)"},
        "handler": _tool_reach_read,
    },
    "reach.search": {
        "module_id": "worldview",
        "permission": None,
        "description": (
            "Tìm theo NỀN TẢNG cụ thể. platform: youtube (video), github (repo mã nguồn), hackernews (thảo luận công nghệ), "
            "news (báo Việt Nam: VnExpress, Tuổi Trẻ, Thanh Niên, Dân Trí, CafeF + Google Tin tức; query trống = tin mới nhất). "
            "Ví dụ: {\"platform\": \"youtube\", \"query\": \"hướng dẫn excel pivot\"}, {\"platform\": \"news\", \"query\": \"giá vàng\"}. "
            "query là TỪ KHOÁ ngắn, không phải cả câu hỏi. Tìm web chung thì dùng web.search."),
        "params": {"platform": "youtube|github|hackernews|news", "query": "từ khoá ngắn", "max_results": "int 1..10"},
        "handler": _tool_reach_search,
    },
}
