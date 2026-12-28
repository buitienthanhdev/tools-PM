"""Agent theo dõi: giao cho ZEROXAI canh một nguồn lâu dài và chỉ báo khi có điều đáng chú ý.

Loại theo dõi (kiểm tra bằng code, rẻ; chỉ loại `value` mới dùng LLM để đọc con số):
  page     trang web có nội dung MỚI (tuỳ chọn: chỉ khi dòng mới chứa từ khoá)
  news     tin báo Việt Nam mới về một chủ đề (core/reach.news)
  github   repo có bản phát hành (release/tag) mới
  youtube  kênh YouTube có video mới
  value    một con số trên trang (giá, tỷ giá…) vượt/xuống dưới ngưỡng hoặc thay đổi — báo khi VỪA chạm ngưỡng

Lần kiểm tra đầu chỉ ghi mốc. Lỗi thì thử lại giãn dần (gấp đôi chu kỳ, tối đa 24h); lỗi 3 lần liên tiếp báo người dùng
một lần. Mỗi cảnh báo vào chuông thông báo và nối vào cuộc trò chuyện "[Theo dõi] …" của mục đó.
Chỉ tài khoản thật được tạo (giữ tài nguyên máy chủ); tối đa MAX_ACTIVE mục đang bật mỗi người.
"""

import hashlib
import json
import os
import re
import threading
import time
import uuid

_lock = threading.RLock()
_slots = threading.Semaphore(2)  # tối đa 2 lượt kiểm tra cùng lúc (trình duyệt/LLM tốn RAM, GPU)
_running = set()
_started = False

KINDS = ("page", "news", "github", "youtube", "value")
KIND_LABEL = {"page": "Trang web", "news": "Tin tức", "github": "GitHub", "youtube": "YouTube", "value": "Con số"}
MIN_INTERVAL, MAX_INTERVAL, DEFAULT_INTERVAL = 30, 1440, 60
MAX_ACTIVE = 20
FAIL_NOTIFY_AT = 3
MAX_BACKOFF_MIN = 1440


# ---------------- Lưu trữ ----------------

def _path(user_dir):
    return os.path.join(user_dir, "watchers.json")


def list_watchers(user_dir) -> list:
    if not user_dir:
        return []
    with _lock:
        try:
            with open(_path(user_dir), encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except (FileNotFoundError, json.JSONDecodeError):
            return []


def _save(user_dir, items):
    os.makedirs(user_dir, exist_ok=True)
    tmp = _path(user_dir) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(items[:50], f, ensure_ascii=False, indent=1)
    os.replace(tmp, _path(user_dir))


def _patch(user_dir, wid, fn):
    with _lock:
        items = list_watchers(user_dir)
        for it in items:
            if it.get("id") == wid:
                fn(it)
                _save(user_dir, items)
                return it
    return None


def public(it) -> dict:
    """Bỏ trạng thái nội bộ (danh sách băm dòng, tin đã thấy) khi trả cho giao diện."""
    return {k: v for k, v in it.items() if k != "state"}


# ---------------- Hiểu câu yêu cầu ----------------

_URL = re.compile(r"https?://[^\s<>\"']+")
_YT_CHANNEL = re.compile(r"youtube\.com/(@[\w.-]+|channel/[\w-]+|c/[\w.-]+|user/[\w.-]+)", re.I)
_GH_REPO = re.compile(r"github\.com/([\w.-]+)/([\w.-]+?)(?:\.git)?(?:[/?#]|$)", re.I)
_THRESH = re.compile(
    r"(vượt(?:\s+(?:quá|mốc|ngưỡng))?|trên|lớn hơn|cao hơn|hơn|>=?|xuống dưới|giảm dưới|dưới|thấp hơn|nhỏ hơn|<=?)\s*"
    r"(?:mức|mốc|ngưỡng)?\s*(\d[\d.,]*)\s*(triệu|tỷ|tỉ|nghìn|ngàn|k|usd|đồng|đ|\$|%)?", re.I)
_CHANGE = re.compile(r"(?:thay đổi|biến động|tăng hay giảm|lên xuống|đổi giá)", re.I)
_KEYWORD = re.compile(r"(?:có|xuất hiện|nhắc tới|nhắc đến)\s+(?:chữ|từ khoá|từ khóa|cụm từ|từ)?\s*[\"“'‘](.{2,60}?)[\"”'’]", re.I)
_INTERVAL = re.compile(r"(?:mỗi|cứ)\s+(\d{1,4})\s*(phút|giờ|tiếng|ngày)", re.I)
_NEWS_TOPIC = re.compile(r"tin(?:\s+tức)?(?:\s+mới)?(?:\s+nhất)?\s+(?:về|liên quan(?:\s+đến|\s+tới)?)\s+(.+)", re.I)


def _num(s: str) -> float:
    s = s.strip().rstrip(".,")
    if re.fullmatch(r"\d{1,3}(?:\.\d{3})+", s):  # 25.000 = hai mươi lăm nghìn
        s = s.replace(".", "")
    elif re.fullmatch(r"\d{1,3}(?:,\d{3})+", s):
        s = s.replace(",", "")
    else:
        s = s.replace(",", ".")
    return float(s)


def _interval(text: str) -> int:
    m = _INTERVAL.search(text or "")
    if not m:
        return DEFAULT_INTERVAL
    n, unit = int(m.group(1)), m.group(2).lower()
    mins = n * (1440 if unit == "ngày" else 60 if unit in ("giờ", "tiếng") else 1)
    return max(MIN_INTERVAL, min(MAX_INTERVAL, mins))


def _clean_what(text: str) -> str:
    t = _URL.sub(" ", text)
    t = _INTERVAL.sub(" ", t)
    t = re.sub(r"^(?:hãy\s+|giúp\s+(?:tôi|mình)\s+|nhờ\s+bạn\s+)?(?:theo dõi|canh|giám sát)\s*", "", t.strip(), flags=re.I)
    alert = r"(?:báo|thông báo|nhắc)(?:\s+cho)?(?:\s+(?:tôi|mình|em))?\s+(?:ngay\s+)?(?:khi|nếu|lúc)"
    t = re.sub(rf"^{alert}\s*", "", t, flags=re.I)  # "báo tôi khi tỷ giá USD …"
    t = re.sub(rf"\b{alert}\b.*$", "", t, flags=re.I)  # "… giá vàng SJC, báo tôi khi …"
    t = re.sub(r"\s+(?:ở|tại|trên trang|trên|theo|của)\s*$", "", re.sub(r"\s+", " ", t).strip(" ,.;:-"), flags=re.I)
    return t.strip(" ,.;:-") or text.strip()[:80]


def parse_request(text: str) -> dict:
    """Câu tiếng Việt → spec {kind, target, ...} hoặc {error}."""
    t = (text or "").strip()
    low = t.lower()
    url_m = _URL.search(t)
    url = url_m.group(0).rstrip(".,)") if url_m else ""
    spec = {"interval_minutes": _interval(low)}
    no_url = _URL.sub(" ", t)
    th = _THRESH.search(no_url.lower())
    if url and _YT_CHANNEL.search(url):
        return {**spec, "kind": "youtube", "target": url}
    if url and _GH_REPO.search(url) and "github.com" in url.lower():
        o, r = _GH_REPO.search(url).groups()
        return {**spec, "kind": "github", "target": f"{o}/{r}"}
    if th or (_CHANGE.search(low) and re.search(r"giá|tỷ giá|tỉ giá|lãi suất|chỉ số|số", low)):
        if not url:
            return {"error": "Để canh một con số (giá, tỷ giá…), hãy gửi kèm đường link trang có con số đó, "
                             "vd: 'theo dõi giá vàng SJC ở https://… báo tôi khi trên 160 triệu'."}
        what = _clean_what(no_url[:th.start()] if th and th.start() > 10 else no_url)
        if th:
            op = "<" if re.match(r"xuống dưới|giảm dưới|dưới|thấp hơn|nhỏ hơn|<", th.group(1)) else ">"
            return {**spec, "kind": "value", "target": url, "what": what, "op": op,
                    "threshold": _num(th.group(2)), "unit": (th.group(3) or "").lower()}
        return {**spec, "kind": "value", "target": url, "what": what, "op": "change", "threshold": None, "unit": ""}
    if url:
        kw = _KEYWORD.search(t)
        return {**spec, "kind": "page", "target": url, "keyword": kw.group(1).strip() if kw else ""}
    m = _NEWS_TOPIC.search(t)
    if m:
        topic = re.split(r"\b(?:mỗi|cứ|thì|nhé|nha|giúp)\b", m.group(1), maxsplit=1)[0].strip(" ,.;:!?")
        if topic:
            return {**spec, "kind": "news", "target": topic[:80]}
    return {"error": "Chưa rõ cần theo dõi gì. Ví dụ: 'theo dõi https://… báo khi có nội dung mới', "
                     "'báo tôi khi có tin mới về VinFast', 'theo dõi repo https://github.com/x/y có bản phát hành mới'."}


# ---------------- Tạo / sửa / xoá ----------------

def create(user_dir, spec: dict, user_email: str, name: str = "") -> dict:
    kind = spec.get("kind")
    if kind not in KINDS:
        raise ValueError("Loại theo dõi không hợp lệ.")
    target = str(spec.get("target") or "").strip()
    if not target:
        raise ValueError("Thiếu đối tượng cần theo dõi.")
    if kind in ("page", "value", "youtube"):
        from core import netguard

        if not netguard.is_public_url(target):
            raise ValueError("Đường link không hợp lệ hoặc trỏ vào mạng nội bộ.")
    if kind == "value" and spec.get("op") not in (">", "<", "change"):
        raise ValueError("Điều kiện con số không hợp lệ.")
    with _lock:
        items = list_watchers(user_dir)
        if sum(1 for x in items if x.get("enabled")) >= MAX_ACTIVE:
            raise ValueError(f"Đã có {MAX_ACTIVE} mục theo dõi đang bật; hãy tắt/xoá bớt.")
        dup = next((x for x in items if x.get("kind") == kind and x.get("target") == target
                    and x.get("keyword", "") == spec.get("keyword", "") and x.get("op") == spec.get("op")
                    and x.get("threshold") == spec.get("threshold")), None)
        if dup:
            return dup
        now = int(time.time() * 1000)
        it = {
            "id": uuid.uuid4().hex[:10], "kind": kind, "target": target,
            "name": (name or _auto_name(kind, spec))[:80],
            "keyword": str(spec.get("keyword") or "")[:60], "what": str(spec.get("what") or "")[:160],
            "op": spec.get("op"), "threshold": spec.get("threshold"), "unit": spec.get("unit") or "",
            "interval_minutes": max(MIN_INTERVAL, min(MAX_INTERVAL, int(spec.get("interval_minutes") or DEFAULT_INTERVAL))),
            "enabled": True, "status": "new", "user_email": user_email or "",
            "created_at": now, "last_check_at": 0, "next_check_at": now, "fail_count": 0,
            "last_error": "", "last_summary": "", "last_alert_at": 0, "alerts": 0, "conv_id": None, "state": {},
        }
        items.insert(0, it)
        _save(user_dir, items)
        return it


def _auto_name(kind, spec):
    tgt = str(spec.get("target") or "")
    if kind == "value":
        cond = "thay đổi" if spec.get("op") == "change" else f"{'>' if spec.get('op') == '>' else '<'} {spec.get('threshold'):g} {spec.get('unit') or ''}"
        return f"{spec.get('what') or 'Con số'} {cond}".strip()
    if kind == "news":
        return f"Tin mới: {tgt}"
    if kind == "page":
        host = re.sub(r"^https?://(www\.)?", "", tgt).split("/")[0]
        return f"Trang {host}" + (f" có “{spec.get('keyword')}”" if spec.get("keyword") else "")
    short = re.sub(r"^https?://(www\.)?", "", tgt)[:60]
    return f"{KIND_LABEL[kind]}: {short}"


def update(user_dir, wid, patch: dict):
    def fn(it):
        if "enabled" in patch:
            it["enabled"] = bool(patch["enabled"])
            if it["enabled"]:
                it["fail_count"], it["next_check_at"] = 0, int(time.time() * 1000)
        if patch.get("name"):
            it["name"] = str(patch["name"])[:80]
        if patch.get("interval_minutes"):
            it["interval_minutes"] = max(MIN_INTERVAL, min(MAX_INTERVAL, int(patch["interval_minutes"])))

    return _patch(user_dir, wid, fn)


def delete(user_dir, wid) -> bool:
    with _lock:
        items = list_watchers(user_dir)
        keep = [x for x in items if x.get("id") != wid]
        if len(keep) == len(items):
            return False
        _save(user_dir, keep)
        return True


def describe(it) -> str:
    every = f"mỗi {it['interval_minutes'] // 60} giờ" if it["interval_minutes"] % 60 == 0 else f"mỗi {it['interval_minutes']} phút"
    if it["kind"] == "value":
        cond = "khi thay đổi" if it["op"] == "change" else f"khi {'vượt' if it['op'] == '>' else 'xuống dưới'} {it['threshold']:g} {it['unit']}".rstrip()
        return f"canh “{it['what']}” tại {it['target']} — báo {cond}, kiểm tra {every}"
    what = {"page": "nội dung mới" + (f" có “{it['keyword']}”" if it.get("keyword") else ""), "news": "tin mới",
            "github": "bản phát hành mới", "youtube": "video mới"}[it["kind"]]
    return f"{KIND_LABEL[it['kind']]} {it['target']} — báo khi có {what}, kiểm tra {every}"


# ---------------- Kiểm tra từng loại ----------------

def _fold(s):
    from core.reach import _strip_accents

    return _strip_accents(s)


def _check_page(it, st):
    from core import browser_tools

    r = browser_tools.page_text(it["target"], limit=30000)
    if not r["ok"]:
        raise RuntimeError(r.get("error") or "không đọc được trang")
    lines = [ln.strip() for ln in r["text"].splitlines() if ln.strip()]
    # Dòng "có nghĩa": ≥4 chữ sau khi bỏ số — bỏ qua ngày giờ, lượt xem, đếm ngược đổi liên tục
    meaningful = [ln for ln in lines if len(re.sub(r"[\d\W_]+", " ", ln).split()) >= 4]
    # Băm sau khi thay chữ số bằng '#': dòng chỉ đổi giờ/lượt xem/giá không bị tính là nội dung mới (con số dùng loại `value`)
    hashes = [hashlib.sha1(re.sub(r"\d+", "#", ln).encode("utf-8")).hexdigest()[:12] for ln in meaningful]
    old = set(st.get("lines") or [])
    new_state = {"lines": hashes[:3000]}
    if not old:
        return None, new_state, f"Đã ghi mốc trang ({len(meaningful)} dòng nội dung)."
    added = [ln for ln, h in zip(meaningful, hashes) if h not in old]
    if it.get("keyword"):
        kw = _fold(it["keyword"])
        added = [ln for ln in added if kw in _fold(ln)]
    if not added:
        return None, new_state, "Không có nội dung mới."
    body = "\n".join(f"- {ln[:220]}" for ln in added[:8]) + (f"\n- … và {len(added) - 8} dòng khác" if len(added) > 8 else "")
    return f"Trang **{r.get('title') or it['target']}** có {len(added)} dòng nội dung mới:\n{body}\n\nNguồn: {it['target']}", \
        new_state, f"{len(added)} dòng mới"


def _check_news(it, st):
    from core import reach

    try:
        items = reach.news(it["target"], 15)
    except reach.ReachError as exc:
        if exc.code == "NOT_FOUND":
            items = []
        else:
            raise
    keys = [i["url"] or i["title"] for i in items]
    seen = st.get("seen")
    new_state = {"seen": (keys + [k for k in (seen or []) if k not in keys])[:300]}
    if seen is None:
        return None, new_state, f"Đã ghi mốc {len(keys)} tin hiện có."
    fresh = [i for i in items if (i["url"] or i["title"]) not in set(seen)]
    if not fresh:
        return None, new_state, "Không có tin mới."
    body = "\n".join(f"- **{i['title']}** — {i['author']}\n  {i['url']}" for i in fresh[:6])
    return f"Có {len(fresh)} tin mới về “{it['target']}”:\n{body}", new_state, f"{len(fresh)} tin mới"


def _check_github(it, st):
    from core import reach

    owner, repo = it["target"].split("/", 1)
    tag, title, url, notes = "", "", "", ""
    try:
        r = reach._get_json(f"https://api.github.com/repos/{owner}/{repo}/releases/latest", reach._gh_headers())
        tag, title, url, notes = r.get("tag_name") or "", r.get("name") or "", r.get("html_url") or "", (r.get("body") or "")[:800]
    except reach.ReachError as exc:
        if exc.code != "NOT_FOUND":
            raise
        tags = reach._get_json(f"https://api.github.com/repos/{owner}/{repo}/tags?per_page=1", reach._gh_headers())
        if tags:
            tag = tags[0].get("name") or ""
            url = f"https://github.com/{owner}/{repo}/releases/tag/{tag}"
    new_state = {"tag": tag}
    if "tag" not in st:
        return None, new_state, f"Đã ghi mốc phiên bản {tag or '(chưa có)'}."
    if not tag or tag == st.get("tag"):
        return None, new_state, f"Vẫn là {tag or '(chưa có phiên bản)'}."
    return (f"Repo **{it['target']}** có phiên bản mới **{tag}**" + (f" — {title}" if title and title != tag else "")
            + f" (trước: {st.get('tag') or 'chưa có'}).\n{url}" + (f"\n\n{notes}" if notes else "")), new_state, f"phiên bản mới {tag}"


def _check_youtube(it, st):
    from core import reach

    url = it["target"].split("?")[0].rstrip("/")
    if not url.endswith("/videos"):
        url += "/videos"

    def run():
        with reach._ydl({"extract_flat": "in_playlist", "playlistend": 10, "noplaylist": False}) as y:
            return y.extract_info(url, download=False)

    info = reach._yt_call(run) or {}
    entries = [e for e in (info.get("entries") or []) if e.get("id")][:10]
    ids = [e["id"] for e in entries]
    seen = st.get("ids")
    new_state = {"ids": (ids + [i for i in (seen or []) if i not in ids])[:100]}
    if seen is None:
        return None, new_state, f"Đã ghi mốc {len(ids)} video gần nhất."
    fresh = [e for e in entries if e["id"] not in set(seen)]
    if not fresh:
        return None, new_state, "Không có video mới."
    body = "\n".join(f"- **{e.get('title')}**\n  https://www.youtube.com/watch?v={e['id']}" for e in fresh[:5])
    return f"Kênh **{info.get('channel') or info.get('title') or it['target']}** có {len(fresh)} video mới:\n{body}", \
        new_state, f"{len(fresh)} video mới"


def _extract_value(it, text):
    from core import llm
    from routes import workspace as ws

    terms = [w for w in _fold(it.get("what") or "").split() if len(w) > 1]
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    pick = [ln for ln in lines if re.search(r"\d", ln) and (not terms or any(t in _fold(ln) for t in terms))]
    ctx_text = "\n".join(pick or lines)[:6000]
    model = ws._pick_model(None)
    if not model:
        raise RuntimeError("AI cục bộ chưa sẵn sàng để đọc con số")
    out = llm.chat_json(model, [
        {"role": "system", "content": (
            "Bạn trích MỘT con số từ nội dung trang web. Trả JSON {\"value\": số hoặc null, \"evidence\": \"đoạn nguyên văn "
            "trong nội dung chứa con số, tối đa 120 ký tự\"}. Chỉ dùng số có thật trong nội dung, không đoán. "
            "Nếu người dùng nêu đơn vị thì quy đổi value về đơn vị đó (vd 160.500.000 đồng → 160.5 khi đơn vị là triệu).")},
        {"role": "user", "content": f"Cần lấy: {it.get('what')}" + (f" (đơn vị: {it['unit']})" if it.get("unit") else "")
                                    + f"\n\nNội dung trang:\n{ctx_text}"},
    ], temperature=0.0, num_predict=200, timeout=90, name="watch-value", retries=1)
    val, ev = (out or {}).get("value"), str((out or {}).get("evidence") or "").strip()
    if val is None or isinstance(val, bool):
        raise RuntimeError("không tìm thấy con số cần theo dõi trên trang")
    try:
        val = float(str(val).replace(",", "."))
    except ValueError:
        raise RuntimeError(f"con số đọc được không hợp lệ: {val}")
    # Chống bịa: đoạn dẫn chứng phải có thật trên trang
    def norm(s):
        return re.sub(r"\s+", " ", s).strip().lower()
    if not ev or norm(ev)[:60] not in norm(text):
        raise RuntimeError("AI đọc ra con số nhưng không chỉ được chỗ trên trang — bỏ qua lần này")
    return val, ev


def _check_value(it, st):
    from core import browser_tools

    r = browser_tools.page_text(it["target"], limit=40000)
    if not r["ok"]:
        raise RuntimeError(r.get("error") or "không đọc được trang")
    val, ev = _extract_value(it, r["text"])
    unit = f" {it['unit']}" if it.get("unit") else ""
    prev_val, prev_hit = st.get("value"), st.get("hit")
    if it["op"] == "change":
        new_state = {"value": val}
        if prev_val is None:
            return None, new_state, f"Đã ghi mốc: {val:g}{unit}."
        if abs(val - prev_val) <= abs(prev_val) * 0.001:
            return None, new_state, f"Vẫn {val:g}{unit}."
        arrow = "tăng" if val > prev_val else "giảm"
        return (f"**{it['what']}** {arrow} từ {prev_val:g} lên {val:g}{unit}" if val > prev_val else
                f"**{it['what']}** {arrow} từ {prev_val:g} xuống {val:g}{unit}") + f"\nDẫn chứng: “{ev}”\nNguồn: {it['target']}", \
            new_state, f"{arrow}: {val:g}{unit}"
    hit = val > it["threshold"] if it["op"] == ">" else val < it["threshold"]
    new_state = {"value": val, "hit": hit}
    if hit and not prev_hit:  # chỉ báo khi VỪA chạm ngưỡng, không báo lặp mỗi chu kỳ
        word = "vượt" if it["op"] == ">" else "xuống dưới"
        return (f"**{it['what']}** đã {word} {it['threshold']:g}{unit}: hiện **{val:g}{unit}**"
                + (f" (lần trước {prev_val:g}{unit})" if prev_val is not None else "")
                + f"\nDẫn chứng: “{ev}”\nNguồn: {it['target']}"), new_state, f"chạm ngưỡng: {val:g}{unit}"
    return None, new_state, f"Hiện {val:g}{unit}" + (" (vẫn ở vùng ngưỡng, đã báo trước đó)" if hit else "")


_CHECKERS = {"page": _check_page, "news": _check_news, "github": _check_github, "youtube": _check_youtube, "value": _check_value}


# ---------------- Chạy & cảnh báo ----------------

def _alert(user_dir, it, text):
    from core import notify
    from routes import workspace as ws

    now = int(time.time() * 1000)
    msg = {"id": uuid.uuid4().hex[:10], "role": "assistant", "content": f"🔔 **{it['name']}**\n\n{text}",
           "execution_steps": [f"Theo dõi: {describe(it)}"], "created_at": now}
    fp = os.path.join(user_dir, "conversations.json")
    with ws._lock:
        try:
            with open(fp, encoding="utf-8") as f:
                convs = json.load(f)
        except (FileNotFoundError, json.JSONDecodeError):
            convs = []
        conv = next((c for c in convs if c.get("id") == it.get("conv_id")), None)
        if conv:
            convs.remove(conv)
            conv["messages"] = (conv.get("messages") or [])[-60:] + [msg]
            conv["updated_at"] = now
        else:
            conv = {"id": uuid.uuid4().hex[:10], "title": f"[Theo dõi] {it['name']}"[:80], "project_id": None, "pinned": False,
                    "messages": [{"id": uuid.uuid4().hex[:10], "role": "user", "content": f"Theo dõi: {describe(it)}",
                                  "attachments": [], "created_at": now}, msg],
                    "created_at": now, "updated_at": now}
        convs.insert(0, conv)
        tmp = fp + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(convs[:100], f, ensure_ascii=False, indent=1)
        os.replace(tmp, fp)
    notify.add(user_dir, f"🔔 {it['name']}", re.sub(r"[#*_`>|]", "", text.split("\n")[0])[:160], conv_id=conv["id"], kind="watch")
    return conv["id"]


def check_now(app_obj, user_dir, wid) -> dict:
    """Kiểm tra một mục ngay. Trả {ok, alerted, summary|error, watcher}."""
    key = (user_dir, wid)
    with _lock:
        if key in _running:
            return {"ok": False, "error": "Mục này đang được kiểm tra."}
        _running.add(key)
    try:
        it = next((x for x in list_watchers(user_dir) if x.get("id") == wid), None)
        if not it:
            return {"ok": False, "error": "Không tìm thấy mục theo dõi."}
        with _slots, app_obj.app_context():
            try:
                alert, state, summary = _CHECKERS[it["kind"]](it, dict(it.get("state") or {}))
                err = None
            except Exception as exc:
                alert, state, summary, err = None, None, "", f"{type(exc).__name__}: {exc}" if not str(exc) else str(exc)
            conv_id = _alert(user_dir, it, alert) if alert else None
        now = int(time.time() * 1000)

        def fn(w):
            w["last_check_at"] = now
            if err:
                w["fail_count"] = int(w.get("fail_count") or 0) + 1
                w["last_error"] = err[:300]
                w["status"] = "error" if w["fail_count"] >= FAIL_NOTIFY_AT else "retrying"
                backoff = min(w["interval_minutes"] * (2 ** w["fail_count"]), MAX_BACKOFF_MIN)
                w["next_check_at"] = now + backoff * 60_000
            else:
                w.update(fail_count=0, last_error="", status="ok", state=state, last_summary=summary[:300],
                         next_check_at=now + w["interval_minutes"] * 60_000)
                if alert:
                    w["alerts"] = int(w.get("alerts") or 0) + 1
                    w["last_alert_at"] = now
                    w["conv_id"] = conv_id

        updated = _patch(user_dir, wid, fn)
        if err and updated and updated["fail_count"] == FAIL_NOTIFY_AT:
            from core import notify

            notify.add(user_dir, f"Theo dõi đang lỗi: {it['name']}",
                       f"{err[:120]} — ZEROXAI vẫn thử lại giãn dần; có thể tắt/xoá trong Brain Studio › Theo dõi.", kind="error")
        if err:
            return {"ok": False, "error": err, "watcher": public(updated or it)}
        return {"ok": True, "alerted": bool(alert), "summary": summary, "watcher": public(updated or it)}
    finally:
        with _lock:
            _running.discard(key)


def due(it, now_ms) -> bool:
    return bool(it.get("enabled")) and now_ms >= int(it.get("next_check_at") or 0)


def start_loop(app_obj, base_dir):
    """Một luồng nền mỗi phút: chạy các mục đến hạn của mọi người dùng."""
    global _started
    with _lock:
        if _started or os.environ.get("PM_WATCHERS", "1") == "0":
            return
        _started = True

    def loop():
        while True:
            time.sleep(60)
            try:
                now = int(time.time() * 1000)
                for entry in os.listdir(base_dir) if os.path.isdir(base_dir) else []:
                    udir = os.path.join(base_dir, entry)
                    for it in list_watchers(udir) if os.path.isdir(udir) else []:
                        if due(it, now) and (udir, it["id"]) not in _running:
                            threading.Thread(target=check_now, args=(app_obj, udir, it["id"]), daemon=True).start()
            except Exception:
                pass

    threading.Thread(target=loop, name="zeroxai-watchers", daemon=True).start()


# ---------------- Tool cho Agent ----------------

def _tool_watch(args: dict, ctx: dict):
    from core import auth

    udir, user = ctx.get("user_dir"), ctx.get("user") or {}
    if not udir or not auth.is_account(user):
        return {"ok": False, "error": "Cần đăng nhập tài khoản để giao việc theo dõi (máy chủ kiểm tra định kỳ thay bạn)."}
    op = str(args.get("operation") or "create").lower().strip()
    items = list_watchers(udir)
    if op == "list":
        lines = [f"- {w['name']}: {describe(w)}" + ("" if w.get("enabled") else " (đang tắt)")
                 + (f" — lỗi: {w['last_error']}" if w.get("status") == "error" else "") for w in items]
        return {"ok": True, "summary": f"{len(items)} mục theo dõi", "output_text": "\n".join(lines) or "Chưa có mục theo dõi nào."}
    if op in ("pause", "resume", "delete"):
        q = _fold(str(args.get("name") or args.get("request") or ""))
        w = next((x for x in items if q and (_fold(x["name"]) in q or q in _fold(x["name"]))), None)
        if not w:
            return {"ok": False, "error": "Không tìm thấy mục theo dõi khớp tên. Xem danh sách trong Brain Studio › Theo dõi."}
        if op == "delete":
            delete(udir, w["id"])
            return {"ok": True, "summary": f"Đã xoá theo dõi {w['name']}", "output_text": f"Đã xoá mục theo dõi **{w['name']}**."}
        update(udir, w["id"], {"enabled": op == "resume"})
        return {"ok": True, "summary": f"Đã {'bật lại' if op == 'resume' else 'tạm dừng'} {w['name']}",
                "output_text": f"Đã {'bật lại' if op == 'resume' else 'tạm dừng'} **{w['name']}**."}
    spec = parse_request(str(args.get("request") or ctx.get("prompt") or ""))
    if spec.get("error"):
        return {"ok": False, "error": spec["error"]}
    try:
        it = create(udir, spec, user.get("email", ""), name=str(args.get("name") or ""))
    except ValueError as exc:
        return {"ok": False, "error": str(exc)}
    return {"ok": True, "summary": f"Đã giao theo dõi: {it['name']}", "watcher": public(it),
            "output_text": (f"Đã nhận theo dõi **{it['name']}**: {describe(it)}.\n\n"
                            "Lần kiểm tra đầu chỉ ghi mốc hiện tại; từ đó khi có thay đổi đáng chú ý, ZEROXAI báo ở chuông thông báo "
                            f"và ghi vào cuộc trò chuyện “[Theo dõi] {it['name']}”. Quản lý trong Brain Studio › Theo dõi.")}


TOOLS = {
    "watch.manage": {
        "module_id": "chat",
        "permission": None,
        "description": (
            "Giao cho ZEROXAI THEO DÕI lâu dài và chỉ báo khi có thay đổi: trang web có nội dung mới (có thể lọc theo từ khoá), "
            "tin báo mới về một chủ đề, repo GitHub có phiên bản mới, kênh YouTube có video mới, con số trên trang (giá/tỷ giá) "
            "vượt hoặc xuống dưới ngưỡng. Ví dụ request: 'báo tôi khi có tin mới về VinFast', "
            "'theo dõi giá vàng SJC ở https://… báo khi trên 160 triệu'. Khác automation.schedule (chạy việc theo giờ cố định)."),
        "params": {"operation": "create|list|pause|resume|delete", "request": "câu yêu cầu nguyên văn của người dùng",
                   "name": "tên mục (khi pause/resume/delete)"},
        "handler": _tool_watch,
    },
}
