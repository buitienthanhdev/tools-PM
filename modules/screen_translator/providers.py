"""Dịch qua API ngoài có hạn mức miễn phí; hết hạn mức hoặc lỗi thì chuyển sang dịch vụ kế tiếp.

Chuỗi: các dịch vụ đã nhập API key (thứ tự SPECS) → Ollama trên máy chủ (không giới hạn) → MyMemory (không cần key).
API key ở data/config.json → "screen_translator" → "providers" (không vào git, không trả về trình duyệt).
Bộ đếm hạn mức ở data/screen_translator/usage.json: chỉ có con số, không có nội dung dịch.
"""

import html
import json
import math
import os
import re
import textwrap
import threading
import time
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import requests

from core import config

USAGE_PATH = os.path.join(config.DATA_DIR, "screen_translator", "usage.json")

# limit: mức chặn phía mình trong mỗi kỳ (đổi được ở trang Cài đặt), 0 = để dịch vụ tự báo hết. Kiểm tra tài liệu 2026-12-26.
# Google tính tiền phần vượt nên mức chặn thấp hơn hạn mức thật; các gói free còn lại chỉ từ chối khi hết.
SPECS = {
    "gemini": {"label": "Google Gemini", "kind": "llm", "url": "https://generativelanguage.googleapis.com/v1beta/openai",
               "model": "gemini-3.5-flash-lite", "extra": {"reasoning_effort": "low"}, "unit": "lượt", "limit": 500,
               "period": "day", "tz": "America/Los_Angeles", "signup": "https://aistudio.google.com/apikey",
               "note": "Gói miễn phí: Google được dùng nội dung để cải thiện sản phẩm. Hạn mức thật xem trong AI Studio."},
    "groq": {"label": "Groq", "kind": "llm", "url": "https://api.groq.com/openai/v1", "model": "qwen/qwen3.8-27b",
             "extra": {"reasoning_effort": "none"}, "unit": "lượt", "limit": 100, "period": "day", "tz": "UTC",
             "signup": "https://console.groq.com/keys", "note": "Khoảng 100 lượt và 200 nghìn token mỗi ngày."},
    "cloudflare": {"label": "Cloudflare Workers AI", "kind": "llm",
                   "url": "https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1",
                   "model": "@cf/google/gemma-4-26b-a4b-it", "extra": {}, "unit": "neuron", "limit": 10000, "period": "day",
                   "tz": "UTC", "needs": "account_id", "signup": "https://dash.cloudflare.com/profile/api-tokens",
                   "note": "Cần thêm Account ID; token cần quyền Workers AI."},
    "openrouter": {"label": "OpenRouter", "kind": "llm", "url": "https://openrouter.ai/api/v1",
                   "model": "google/gemma-4-31b-it:free", "extra": {"reasoning": {"enabled": False}}, "unit": "lượt",
                   "limit": 50, "period": "day", "tz": "UTC", "signup": "https://openrouter.ai/settings/keys",
                   "note": "Chỉ nhận model có đuôi :free. Đã nạp từ 10 USD thì hạn mức là 1000 lượt/ngày."},
    "azure": {"label": "Azure Translator (F0)", "kind": "mt", "unit": "ký tự", "limit": 2_000_000, "period": "month",
              "tz": "UTC", "signup": "https://portal.azure.com/#create/Microsoft.CognitiveServicesTextTranslation",
              "note": "Chọn đúng gói F0. Tài nguyên theo vùng thì nhập thêm Region."},
    "deepl": {"label": "DeepL API Free", "kind": "mt", "unit": "ký tự", "limit": 500_000, "period": "month", "tz": "UTC",
              "signup": "https://www.deepl.com/pro-api", "note": "Dùng key của gói API Free (đuôi :fx)."},
    "google": {"label": "Google Cloud Translation", "kind": "mt", "unit": "ký tự", "limit": 450_000, "period": "month",
               "tz": "America/Los_Angeles", "signup": "https://console.cloud.google.com/apis/library/translate.googleapis.com",
               "note": "Miễn phí 500 nghìn ký tự/tháng, vượt là tính tiền: đừng nâng mức chặn quá 500 nghìn."},
    "mymemory": {"label": "MyMemory", "kind": "mt", "unit": "ký tự", "limit": 5000, "period": "day", "tz": "UTC", "keyless": True,
                 "signup": "https://mymemory.translated.net/doc/usagelimits.php",
                 "note": "Không cần key, chất lượng thấp hơn nên chỉ dùng khi các dịch vụ khác và Ollama đều hỏng. "
                         "Nhập email thì có thể nâng mức chặn lên 50 nghìn."},
}
FIELDS = ("api_key", "model", "limit", "enabled", "account_id", "region", "email")
_LANG = {"azure": {"zh": "zh-Hans"}, "deepl": {"en": "EN-US", "zh": "ZH-HANS", "pt": "PT-BR"}, "google": {"zh": "zh-CN"},
         "mymemory": {"zh": "zh-CN"}}
_CF_NEURONS = (9091, 27273)  # neuron / 1 triệu token vào, ra của model mặc định

_lock = threading.Lock()
_stats = {}  # pid -> {"ok": int, "fail": int, "total_ms": float} (rolling in-memory latency & health stats)


class ProviderError(Exception):
    """Dịch vụ không dịch được. wait: số giây nghỉ trước khi thử lại (0 = lỗi riêng của lượt này)."""

    def __init__(self, message, wait=0):
        super().__init__(message)
        self.wait = wait


# ── Cấu hình ─────────────────────────────────────────────────
def settings(pid):
    p = ((config.get().get("screen_translator") or {}).get("providers") or {}).get(pid) or {}
    spec = SPECS[pid]
    limit = p.get("limit")
    return {"api_key": p.get("api_key") or "", "model": p.get("model") or spec.get("model", ""),
            "limit": spec["limit"] if limit is None else int(limit), "enabled": p.get("enabled", True) is not False,
            "account_id": p.get("account_id") or "", "region": p.get("region") or "", "email": p.get("email") or ""}


def configured(pid):
    s, spec = settings(pid), SPECS[pid]
    return s["enabled"] and (spec.get("keyless") or bool(s["api_key"])) and (not spec.get("needs") or bool(s[spec["needs"]]))


def save(data):
    """Lưu từ trang Cài đặt. api_key trống hoặc còn dạng ••• → giữ key cũ; clear_key → xoá."""
    try:
        with open(config.CONFIG_PATH, encoding="utf-8") as f:
            cfg = json.load(f)
    except FileNotFoundError:
        cfg = {}
    provs = cfg.setdefault("screen_translator", {}).setdefault("providers", {})
    for pid, new in data.items():
        if pid not in SPECS or not isinstance(new, dict):
            raise ValueError("Dịch vụ không hợp lệ.")
        cur = dict(provs.get(pid) or {})
        for k in FIELDS:
            if k not in new:
                continue
            v = new[k]
            if k == "enabled":
                cur[k] = bool(v)
            elif k == "limit":
                try:
                    cur[k] = max(0, int(v))
                except (TypeError, ValueError):
                    raise ValueError("Mức chặn phải là số.") from None
            else:
                v = str(v or "").strip()[:300]
                if k == "api_key" and (not v or "•" in v):
                    continue
                if not v.isascii() or re.search(r"\s", v):
                    raise ValueError(f"{SPECS[pid]['label']}: giá trị {k} có ký tự không hợp lệ.")
                cur[k] = v
        if new.get("clear_key"):
            cur.pop("api_key", None)
        if cur.get("account_id") and not re.fullmatch(r"[0-9a-fA-F]{32}", cur["account_id"]):
            raise ValueError("Account ID Cloudflare gồm 32 ký tự hex.")
        if pid == "openrouter" and cur.get("model") and not cur["model"].endswith(":free"):
            raise ValueError("OpenRouter chỉ nhận model miễn phí (đuôi :free).")
        if pid == "google" and not 0 < cur.get("limit", 1) <= 500_000:
            raise ValueError("Google Cloud tính tiền phần vượt: mức chặn phải từ 1 đến 500000 ký tự.")
        provs[pid] = cur
    tmp = config.CONFIG_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    os.replace(tmp, config.CONFIG_PATH)
    config.reload()
    with _lock:  # cấu hình vừa đổi: bỏ thời gian nghỉ để thử lại ngay (số đã dùng giữ nguyên)
        u = _load()
        for pid in data:
            if pid in u:
                u[pid].update(until=0, error="")
        _store(u)


# ── Hạn mức ──────────────────────────────────────────────────
def _load():
    try:
        with open(USAGE_PATH, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _store(u):
    os.makedirs(os.path.dirname(USAGE_PATH), exist_ok=True)
    tmp = USAGE_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(u, f, ensure_ascii=False, indent=1)
    os.replace(tmp, USAGE_PATH)


def _period(pid):
    now = datetime.now(ZoneInfo(SPECS[pid]["tz"]))
    return now.strftime("%Y-%m-%d" if SPECS[pid]["period"] == "day" else "%Y-%m")


def _entry(u, pid):
    e = u.setdefault(pid, {"used": 0, "until": 0, "error": ""})
    if e.get("period") != _period(pid):
        e.update(period=_period(pid), used=0)
    return e


def _reserve(pid, amount, check=True):
    """Trừ hạn mức trước khi gọi (dịch vụ vẫn có thể tính cả lượt lỗi). Không đủ → ProviderError, chuyển dịch vụ khác."""
    limit = settings(pid)["limit"]
    with _lock:
        u = _load()
        e = _entry(u, pid)
        if check and limit and e["used"] + amount > limit:
            raise ProviderError("đã chạm mức chặn của kỳ này")
        e["used"] += amount
        _store(u)


def _rest(pid, err):
    with _lock:
        u = _load()
        _entry(u, pid).update(until=time.time() + err.wait if err.wait else 0, error=str(err)[:200])
        _store(u)


def state(pid):
    """(dùng được ngay?, lý do, số đã dùng)."""
    with _lock:
        e = _entry(_load(), pid)
    s = settings(pid)
    if not configured(pid):
        return False, "Đang tắt" if not s["enabled"] else "Chưa nhập đủ khoá", e["used"]
    if s["limit"] and e["used"] >= s["limit"]:
        return False, "Hết hạn mức kỳ này", e["used"]
    if e["until"] > time.time():
        return False, f"{e['error']} · thử lại sau {math.ceil((e['until'] - time.time()) / 60)} phút", e["used"]
    return True, "", e["used"]


def order():
    """Thứ tự ưu tiên các dịch vụ có key (có thể tuỳ biến từ trang Cài đặt qua provider_order)."""
    default = [pid for pid in SPECS if not SPECS[pid].get("keyless")]
    raw = (config.get().get("screen_translator") or {}).get("provider_order") or []
    seen, out = set(), []
    for pid in raw:
        if pid in default and pid not in seen:
            out.append(pid)
            seen.add(pid)
    for pid in default:
        if pid not in seen:
            out.append(pid)
    return out


def save_order(ids):
    """Lưu thứ tự ưu tiên dịch vụ (chỉ nhận các dịch vụ có key hợp lệ)."""
    if not isinstance(ids, list):
        raise ValueError("Danh sách thứ tự phải là mảng.")
    valid = [pid for pid in SPECS if not SPECS[pid].get("keyless")]
    seen, clean = set(), []
    for pid in ids:
        if isinstance(pid, str) and pid in valid and pid not in seen:
            clean.append(pid)
            seen.add(pid)
    for pid in valid:
        if pid not in seen:
            clean.append(pid)
    try:
        with open(config.CONFIG_PATH, encoding="utf-8") as f:
            cfg = json.load(f)
    except FileNotFoundError:
        cfg = {}
    cfg.setdefault("screen_translator", {})["provider_order"] = clean
    tmp = config.CONFIG_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    os.replace(tmp, config.CONFIG_PATH)
    config.reload()
    return clean


def ready():
    """Các dịch vụ có key đang dùng được, theo thứ tự ưu tiên (không gồm MyMemory: chỉ dùng sau Ollama)."""
    return [pid for pid in order() if state(pid)[0]]


def supports(pid, target):
    """DeepL không chắc nhận các ngôn ngữ này: bỏ qua để một mã lạ không làm cả dịch vụ bị nghỉ."""
    return pid != "deepl" or target not in ("hi", "lo", "km")


def external():
    """Tên các dịch vụ ngoài đã bật: nội dung chữ có thể được gửi tới đây (hiện cho người dùng biết)."""
    return [SPECS[pid]["label"] for pid in SPECS if configured(pid)]


def name(pid):
    m = settings(pid)["model"]
    return f"{SPECS[pid]['label']} · {m}" if m else SPECS[pid]["label"]


def public():
    """Cho trang quản trị; key chỉ hiện 4 ký tự cuối, theo đúng thứ tự ưu tiên hiện tại."""
    ordered = order() + [pid for pid in SPECS if SPECS[pid].get("keyless")]
    out = []
    with _lock:
        stats_snap = {k: dict(v) for k, v in _stats.items()}
    for pid in ordered:
        spec = SPECS[pid]
        s, (ok, why, used) = settings(pid), state(pid)
        st = stats_snap.get(pid) or {"ok": 0, "fail": 0, "total_ms": 0.0}
        avg_ms = round(st["total_ms"] / st["ok"]) if st["ok"] else None
        key = s.pop("api_key")
        out.append({"id": pid, **{k: spec.get(k) for k in ("label", "kind", "unit", "period", "signup", "note", "keyless", "needs")},
                    **s, "key": "••••" + key[-4:] if len(key) > 8 else ("••••" if key else ""), "ready": ok, "why": why,
                    "used": round(used), "avg_ms": avg_ms, "ok_count": st["ok"], "fail_count": st["fail"]})
    return out


# ── Gọi API ──────────────────────────────────────────────────
def _until_midnight(tz):
    now = datetime.now(ZoneInfo(tz))
    nxt = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return (nxt.astimezone(timezone.utc) - now.astimezone(timezone.utc)).total_seconds() + 60


def _check(pid, r):
    """Phản hồi lỗi → ProviderError kèm thời gian nghỉ phù hợp."""
    if r.status_code == 200:
        return
    text = r.text[:3000]
    if r.status_code in (402, 456) or "403001" in text:
        raise ProviderError("Hết hạn mức", _until_midnight(SPECS[pid]["tz"]))  # kỳ tháng: mỗi ngày thử lại một lần
    if r.status_code == 429:
        if re.search(r"per[ _-]?day|daily|neurons", text, re.I):
            raise ProviderError("Hết hạn mức ngày", _until_midnight(SPECS[pid]["tz"]))
        try:
            wait = float(r.headers.get("Retry-After") or 60)
        except ValueError:
            wait = 60
        raise ProviderError("Gọi quá nhanh", min(max(wait, 5), 86400))
    if r.status_code in (401, 403) or (r.status_code == 400 and "api key" in text.lower()):
        raise ProviderError(f"API key bị từ chối (HTTP {r.status_code})", 3600)
    if r.status_code == 404:
        raise ProviderError("Model hoặc địa chỉ không còn tồn tại (HTTP 404)", 3600)
    raise ProviderError(f"Lỗi HTTP {r.status_code}", 60 if r.status_code >= 500 else 0)


def _http(pid, method, url, **kw):
    try:
        r = requests.request(method, url, allow_redirects=False, **kw)
    except requests.Timeout:
        raise ProviderError("Không trả lời kịp", 120) from None
    except requests.RequestException as e:
        raise ProviderError(f"Không kết nối được ({type(e).__name__})", 60) from None
    return r


def _json(r, kind=dict):
    try:
        d = r.json()
    except ValueError:
        d = None
    if not isinstance(d, kind):
        raise ProviderError("Phản hồi không hợp lệ")
    return d


def chat(pid, messages, max_tokens, timeout):
    """Một lượt gọi LLM kiểu OpenAI → nội dung trả lời."""
    spec, s = SPECS[pid], settings(pid)
    neurons = spec["unit"] == "neuron"
    _reserve(pid, sum(len(m["content"]) for m in messages) / 2 * _CF_NEURONS[0] / 1e6 if neurons else 1)
    body = {"model": s["model"], "messages": messages, "temperature": 0.1, "max_tokens": max_tokens,
            "response_format": {"type": "json_object"}, **spec["extra"]}
    url, headers = spec["url"].format(account_id=s["account_id"]) + "/chat/completions", {"Authorization": f"Bearer {s['api_key']}"}
    r = _http(pid, "POST", url, headers=headers, json=body, timeout=(8, timeout))
    if r.status_code == 400 and "api key" not in r.text.lower():  # model không nhận tham số phụ: gọi lại dạng tối giản
        body = {k: v for k, v in body.items() if k != "response_format" and k not in spec["extra"]}
        r = _http(pid, "POST", url, headers=headers, json=body, timeout=(8, timeout))
    _check(pid, r)
    data = _json(r)
    if neurons:
        _reserve(pid, ((data.get("usage") or {}).get("completion_tokens") or 0) * _CF_NEURONS[1] / 1e6, check=False)
    try:
        text = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        text = None
    if not text:
        raise ProviderError("Không trả về nội dung")
    return text


_TAGGED = re.compile(r"</?[biu]>")
_SPAN = re.compile(r"</?span[^>]*>")


def _to_html(p, glossary, preserve):
    """Đoạn → HTML cho máy dịch; thuật ngữ bắt buộc và từ giữ nguyên được bọc thẻ không dịch."""
    src = p.get("tagged") or p["text"]
    src = src if _TAGGED.search(src) else html.escape(src, quote=False)
    terms = {**{t: t for t in preserve or []}, **(glossary or {})}
    terms = {html.escape(k, quote=False).lower(): html.escape(v, quote=False) for k, v in terms.items() if k.strip()}
    if not terms:
        return src
    alt = "|".join(re.escape(k) for k in sorted(terms, key=len, reverse=True))
    return re.sub(rf"(<[^>]*>)|(?<!\w)({alt})(?!\w)", lambda m: m.group(1) or
                  f'<span class="notranslate" translate="no">{terms[m.group(2).lower()]}</span>', src, flags=re.I)


def _from_html(p, out):
    out = _SPAN.sub("", out)
    return (out if _TAGGED.search(p.get("tagged") or "") else html.unescape(out)).strip()


def _mt_batch(pid, texts, target, timeout):
    s, lang = settings(pid), _LANG[pid].get(target, target)
    _reserve(pid, sum(len(t) for t in texts))
    kw = {"timeout": (8, timeout)}
    if pid == "azure":
        h = {"Ocp-Apim-Subscription-Key": s["api_key"]}
        if s["region"]:
            h["Ocp-Apim-Subscription-Region"] = s["region"]
        r = _http(pid, "POST", "https://api.cognitive.microsofttranslator.com/translate", headers=h,
                  params={"api-version": "3.0", "to": lang, "textType": "html"}, json=[{"Text": t} for t in texts], **kw)
        pick = lambda d: [x["translations"][0]["text"] for x in d]  # noqa: E731
    elif pid == "deepl":
        r = _http(pid, "POST", "https://api-free.deepl.com/v2/translate", headers={"Authorization": f"DeepL-Auth-Key {s['api_key']}"},
                  json={"text": texts, "target_lang": lang.upper(), "tag_handling": "html"}, **kw)
        pick = lambda d: [x["text"] for x in d["translations"]]  # noqa: E731
    else:
        r = _http(pid, "POST", "https://translation.googleapis.com/language/translate/v2", headers={"X-goog-api-key": s["api_key"]},
                  json={"q": texts, "target": lang, "format": "html"}, **kw)
        pick = lambda d: [x["translatedText"] for x in d["data"]["translations"]]  # noqa: E731
    _check(pid, r)
    try:
        out = pick(_json(r, (dict, list)))
    except (KeyError, IndexError, TypeError):
        raise ProviderError("Phản hồi không hợp lệ") from None
    if len(out) != len(texts):
        raise ProviderError("Trả về thiếu đoạn")
    return out


def _mymemory(text, target, source, timeout):
    pid, out = "mymemory", []
    lang = lambda c: _LANG[pid].get(c, c)  # noqa: E731
    for part in textwrap.wrap(text, 160):  # giới hạn 500 byte mỗi lượt gọi
        _reserve(pid, len(part))
        q = {"q": part, "langpair": f"{lang(source) if source else 'Autodetect'}|{lang(target)}"}
        if settings(pid)["email"]:
            q["de"] = settings(pid)["email"]
        r = _http(pid, "GET", "https://api.mymemory.translated.net/get", params=q, timeout=(8, timeout))
        _check(pid, r)
        d = _json(r)
        got = str((d.get("responseData") or {}).get("translatedText") or "")
        if d.get("quotaFinished") or str(d.get("responseStatus")) == "429" or got.startswith("MYMEMORY WARNING"):
            raise ProviderError("Hết hạn mức ngày", _until_midnight("UTC"))
        if str(d.get("responseStatus")) != "200" or not got:
            raise ProviderError("Không dịch được đoạn này")
        out.append(html.unescape(got))
    return " ".join(out)


def machine_translate(pid, paras, target, source, glossary, preserve, out, end):
    """Dịch bằng API máy dịch, ghi dần vào `out` ({id: bản dịch}) để giữ phần đã xong nếu giữa chừng hết hạn mức."""
    def left():
        t = end - time.monotonic()
        if t < 1:
            raise ProviderError("Hết thời gian của lượt dịch")
        return min(20, t)

    if pid == "mymemory":
        for p in paras:
            out[p["id"]] = _mymemory(p["text"], target, source, left())
        return
    for i in range(0, len(paras), 50):  # DeepL nhận tối đa 50 đoạn mỗi lượt
        batch = paras[i:i + 50]
        for p, t in zip(batch, _mt_batch(pid, [_to_html(p, glossary, preserve) for p in batch], target, left())):
            if t.strip():
                out[p["id"]] = _from_html(p, t)


def attempt(pid, fn):
    """Chạy fn() với dịch vụ pid; lỗi thì ghi thời gian nghỉ và trả về ProviderError thay vì ném."""
    t0 = time.perf_counter()
    try:
        fn()
        ms = (time.perf_counter() - t0) * 1000.0
        with _lock:
            st = _stats.setdefault(pid, {"ok": 0, "fail": 0, "total_ms": 0.0})
            st["ok"] += 1
            st["total_ms"] += ms
        return None
    except ProviderError as e:
        with _lock:
            st = _stats.setdefault(pid, {"ok": 0, "fail": 0, "total_ms": 0.0})
            st["fail"] += 1
        _rest(pid, e)
        print(f"[screen-translator] {pid}: {str(e).encode('ascii', 'replace').decode()}")
        return e
