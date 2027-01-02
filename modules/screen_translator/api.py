"""/api/screen-translator/* — mở cho mọi người (cả qua sonxit.io.vn). OCR chạy trên máy chủ ZEROXAI;
dịch qua API ngoài có hạn mức miễn phí (providers.py) rồi tới Ollama trên máy chủ.

Bảo vệ:
1. Đổi cài đặt chung (/settings, /selftest, /providers) chỉ từ chính máy chủ (loopback, không qua tunnel) hoặc admin.
2. Nguồn gọi: không có Origin (ứng dụng desktop), cùng origin (trang hub mở ở 127.0.0.1), hoặc tiện ích
   trình duyệt có ID trong danh sách cho phép.
3. Token ngẫu nhiên (header X-ST-Token) cho mọi thao tác, lấy qua /pair (cũng chỉ cho 3 nguồn trên).
"""

import hashlib
import json
import os
import secrets
import subprocess
import sys
import threading
import time
import uuid
from collections import OrderedDict

from flask import Blueprint, Response, jsonify, request, stream_with_context

from core import auth, config

from . import engine, paddle_ocr, providers

bp = Blueprint("screen_translator", __name__, url_prefix="/api/screen-translator")

# ID cố định của tiện ích (sinh từ khoá công khai trong extension/manifest.json, xem extension/README.md)
EXTENSION_IDS = {"lnacgemoahmgcjnfamcbaiopapnlgeen"}
SETTINGS_PATH = os.path.join(config.DATA_DIR, "screen_translator", "settings.json")
TOKEN_PATH = os.path.join(os.path.dirname(auth.SECRET_PATH) or ".", "screen_translator.token")
TARGETS = tuple(engine.LANG_NAMES)
DEFAULTS = {"target_lang": "vi", "display_mode": "overlay", "glossary": {}, "preserve_terms": [], "verified": {}}
JOB_TIMEOUT = 180
MAX_JOBS = 50
MAX_ACTIVE = 6
CACHE_MAX = 24
CACHE_TTL = 600
OCR_TTL = 600
MAX_TEXT_CHARS = 10000
_LOOPBACK = {"127.0.0.1", "::1"}
_LOCAL_HOSTS = {"127.0.0.1", "localhost", "[::1]"}
_TUNNEL_HEADERS = ("CF-Connecting-IP", "CF-Ray", "CF-Visitor", "X-Forwarded-For", "X-Forwarded-Host", "Forwarded")

_lock = threading.Lock()
_jobs = {}  # id -> job (chỉ giữ trong RAM tạm thời để đổi ngôn ngữ/sửa OCR nhanh; không ghi đĩa)
_cache = OrderedDict()  # cache_key -> (timestamp, result)
_ocr_sem = threading.BoundedSemaphore(1)  # chỉ khóa riêng bước OCR CPU; dịch qua API ngoài chạy song song


# ── Cài đặt & token ──────────────────────────────────────────
def load_settings():
    try:
        with open(SETTINGS_PATH, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        data = {}
    return {**DEFAULTS, **{k: v for k, v in data.items() if k in DEFAULTS}}


def save_settings(s):
    os.makedirs(os.path.dirname(SETTINGS_PATH), exist_ok=True)
    tmp = SETTINGS_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(s, f, ensure_ascii=False, indent=1)
    os.replace(tmp, SETTINGS_PATH)


def token():
    try:
        with open(TOKEN_PATH, encoding="ascii") as f:
            t = f.read().strip()
        if len(t) >= 32:
            return t
    except OSError:
        pass
    t = secrets.token_urlsafe(32)
    os.makedirs(os.path.dirname(TOKEN_PATH) or ".", exist_ok=True)
    with open(TOKEN_PATH, "w", encoding="ascii") as f:
        f.write(t)
    return t


# ── Kiểm soát truy cập ───────────────────────────────────────
def _host_ok():
    host = (request.host or "").lower()
    host = host.rsplit(":", 1)[0] if not host.startswith("[") else host.split("]")[0] + "]"
    return host in _LOCAL_HOSTS


def is_local_request():
    return (request.remote_addr in _LOOPBACK and _host_ok()
            and not any(request.headers.get(h) for h in _TUNNEL_HEADERS))


def caller_kind():
    """'desktop' | 'hub' | 'extension' | None (nguồn không được phép)."""
    origin = request.headers.get("Origin")
    if not origin:
        return "desktop"
    if origin.startswith("chrome-extension://") and origin[len("chrome-extension://"):].strip("/") in EXTENSION_IDS:
        return "extension"
    if origin.lower() in {f"{s}://{request.host.lower()}" for s in ("http", "https")}:
        return "hub"
    return None


def _deny(code, msg, status):
    return jsonify({"ok": False, "code": code, "error": msg}), status


# Cài đặt chung của máy chủ (thuật ngữ, ngôn ngữ mặc định, đánh dấu kiểm chứng): chỉ đổi từ chính máy chủ hoặc admin
_SHARED_WRITE = ("screen_translator.update_settings", "screen_translator.selftest",
                 "screen_translator.get_providers", "screen_translator.save_providers",
                 "screen_translator.save_provider_order", "screen_translator.test_provider")


@bp.before_request
def _guard():
    if request.method == "OPTIONS":
        return None
    if request.endpoint in _SHARED_WRITE and not (is_local_request() or auth.is_admin()):
        return _deny("admin_only", "Chỉ quản trị viên mới đổi được cài đặt chung.", 403)
    if caller_kind() is None:
        return _deny("bad_origin", "Nguồn gọi không được phép.", 403)
    if request.endpoint in ("screen_translator.pair", "screen_translator.health", "screen_translator.download"):
        return None
    if not secrets.compare_digest(request.headers.get("X-ST-Token", ""), token()):
        return _deny("bad_token", "Thiếu hoặc sai token ghép nối.", 401)
    return None


@bp.after_request
def _cors(resp):
    origin = request.headers.get("Origin", "")
    if origin.startswith("chrome-extension://") and caller_kind() == "extension":
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type, X-ST-Token"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        resp.headers["Vary"] = "Origin"
    resp.headers["Cache-Control"] = "no-store"
    return resp


# ── Job & Cache helpers ──────────────────────────────────────
def _public(job):
    keys = ("id", "state", "created_at", "updated_at", "error", "code", "result", "target", "preset", "ocr_preview", "can_retranslate")
    out = {k: job.get(k) for k in keys}
    out["can_retranslate"] = bool(job.get("_ocr"))
    return out


def _sweep():
    now = time.time()
    for jid in [j for j, v in _jobs.items() if v["state"] in ("COMPLETED", "FAILED", "CANCELLED", "TIMEOUT")
                and now - v["updated_at"] > 900]:
        _jobs.pop(jid, None)
    for v in _jobs.values():
        if v.get("_ocr") and now - v["updated_at"] > OCR_TTL:
            v.pop("_ocr", None)
    while len(_jobs) > MAX_JOBS:
        oldest = min(_jobs.values(), key=lambda v: v["created_at"])
        _jobs.pop(oldest["id"], None)
    for ck in [k for k, (ts, _) in _cache.items() if now - ts > CACHE_TTL]:
        _cache.pop(ck, None)
    while len(_cache) > CACHE_MAX:
        _cache.popitem(last=False)


def _merge_user_settings(base_settings, user_glossary=None, user_preserve=None):
    merged = {
        **base_settings,
        "glossary": dict(base_settings.get("glossary") or {}),
        "preserve_terms": list(base_settings.get("preserve_terms") or []),
    }
    if isinstance(user_glossary, dict):
        for k, v in list(user_glossary.items())[:50]:
            ks, vs = str(k or "").strip()[:80], str(v or "").strip()[:80]
            if ks and vs:
                merged["glossary"][ks] = vs
    if isinstance(user_preserve, list):
        seen = {x.lower() for x in merged["preserve_terms"]}
        for item in user_preserve[:50]:
            s = str(item or "").strip()[:80]
            if s and s.lower() not in seen:
                merged["preserve_terms"].append(s)
                seen.add(s.lower())
    return merged


def _cache_key(data: bytes, target: str, preset: str, settings: dict):
    digest = hashlib.sha256(data).hexdigest()
    g_items = sorted((k, v) for k, v in (settings.get("glossary") or {}).items())
    p_items = sorted(settings.get("preserve_terms") or [])
    meta = json.dumps({"g": g_items, "p": p_items}, ensure_ascii=False, sort_keys=True)
    return (digest, target, preset, hashlib.sha1(meta.encode("utf-8")).hexdigest()[:12])


def _set(job, **kw):
    with _lock:
        job.update(kw, updated_at=time.time())


def _run(job, data, target, settings, preset="default", cache_key=None):
    deadline = time.monotonic() + JOB_TIMEOUT
    try:
        def on_ocr(snap):
            preview = [{"id": p["id"], "text": p["text"]} for p in snap["paras"]]
            _set(job, _ocr=snap, ocr_preview=preview)

        res = engine.run_pipeline(
            data,
            target,
            settings=settings,
            preset=preset,
            on_state=lambda s: _set(job, state=s),
            on_ocr=on_ocr,
            ocr_lock=_ocr_sem,
            should_abort=lambda: job["cancel"],
            deadline=deadline,
        )
        if cache_key is not None and not res.get("warnings"):
            with _lock:
                _cache[cache_key] = (time.time(), res)
                _cache.move_to_end(cache_key)
                _sweep()
        _set(job, state="COMPLETED", result=res)
        print(f"[screen-translator] {job['id']} xong: {len(res['originalBlocks'])} block, {res['processingMetrics']}")
    except engine.TranslatorError as e:
        state = {"cancelled": "CANCELLED", "timeout": "TIMEOUT"}.get(e.code, "FAILED")
        _set(job, state=state, code=e.code, error=str(e))
        print(f"[screen-translator] {job['id']} {state}: {e.code}")
    except Exception as e:
        import traceback

        traceback.print_exc()
        _set(job, state="FAILED", code="internal", error=f"{type(e).__name__}: {e}")
    finally:
        del data


def _run_retranslate(job, ocr_snap, target, settings, preset="default", overrides=None):
    deadline = time.monotonic() + JOB_TIMEOUT
    try:
        res = engine.retranslate_from_ocr(
            ocr_snap["img"],
            ocr_snap["paras"],
            ocr_snap["source"],
            target,
            settings=settings,
            preset=preset,
            overrides=overrides,
            qr_codes=ocr_snap.get("qr_codes"),
            on_state=lambda s: _set(job, state=s),
            should_abort=lambda: job["cancel"],
            deadline=deadline,
        )
        # Keep updated OCR snapshot if user edited source lines
        if overrides:
            new_paras = []
            for p in ocr_snap["paras"]:
                nv = overrides.get(p["id"])
                if isinstance(nv, str) and nv.strip():
                    new_paras.append({**p, "text": nv.strip(), "tagged": engine.html_escape(nv.strip())})
                else:
                    new_paras.append(p)
            ocr_snap = {**ocr_snap, "paras": new_paras}
            _set(job, _ocr=ocr_snap, ocr_preview=[{"id": p["id"], "text": p["text"]} for p in new_paras])
        _set(job, state="COMPLETED", result=res)
    except engine.TranslatorError as e:
        state = {"cancelled": "CANCELLED", "timeout": "TIMEOUT"}.get(e.code, "FAILED")
        _set(job, state=state, code=e.code, error=str(e))
    except Exception as e:
        import traceback

        traceback.print_exc()
        _set(job, state="FAILED", code="internal", error=f"{type(e).__name__}: {e}")


# ── Route ────────────────────────────────────────────────────
@bp.route("/health")
def health():
    return jsonify({"ok": True, "local": is_local_request()})


_warm_lock = threading.Lock()


@bp.route("/warm", methods=["POST"])
def warm():
    """Khởi động bộ đọc chữ (CPU) khi người dùng bắt đầu chọn vùng; trả về ngay, nạp chạy nền (chỉ một luồng mỗi lúc)."""
    def run():
        try:
            engine.warm_up()
        finally:
            _warm_lock.release()

    if _warm_lock.acquire(blocking=False):
        threading.Thread(target=run, daemon=True, name="st-warm").start()
    return jsonify({"ok": True})


@bp.route("/pair", methods=["POST"])
def pair():
    return jsonify({"ok": True, "token": token(), "caller": caller_kind()})


@bp.route("/capabilities")
def capabilities():
    s = load_settings()
    model = engine.translation_model()
    label = engine.model_label(model)
    try:
        engine.ensure_local_llm(model)
        llm = {"ok": True, "model": label}
    except engine.TranslatorError as e:
        llm = {"ok": False, "model": label, "code": e.code, "error": str(e)}
    ready = providers.ready() or ([] if llm["ok"] or not providers.state("mymemory")[0] else ["mymemory"])
    known = {label, *(providers.name(p) for p in providers.SPECS)}
    llm["local"] = not ready
    if ready:
        llm = {"ok": True, "model": providers.name(ready[0]), "local": False}
    verified = {k: v for k, v in (s.get("verified") or {}).items() if v.get("model") in known}
    return jsonify({
        "ok": True,
        "ocr": {"engine": "PaddleOCR + EasyOCR" if paddle_ocr.available() else "EasyOCR", "device": engine.ocr_device(),
                "languages": ["vi", "en", "zh", "ja", "ko"] if paddle_ocr.available() else list(engine.OCR_LANGS),
                "note": "Chữ Latin (Việt, Anh, Pháp…), Trung, Nhật, Hàn" if paddle_ocr.available() else "Chữ Latin (Việt, Anh…)"},
        "translation": llm,
        "external": providers.external(),
        "targets": [{"id": t, "name": engine.LANG_NAMES[t], "verified": t in verified,
                     "verified_at": (verified.get(t) or {}).get("at")} for t in TARGETS],
        "presets": [{"id": k, "label": v["label"]} for k, v in engine.PRESETS.items()],
        "can_edit_settings": is_local_request() or auth.is_admin(),
        "local": is_local_request(),
        "exe_available": os.path.isfile(os.path.join(config.DATA_DIR, "screen_translator", "ZEROXAI-ScreenTranslator.exe")),
        "settings": {k: s[k] for k in ("target_lang", "display_mode", "glossary", "preserve_terms")},
    })


@bp.route("/launch-desktop", methods=["POST"])
def launch_desktop():
    """Mở trực tiếp ứng dụng nổi Windows khi truy cập cục bộ (127.0.0.1 / không qua proxy)."""
    if not is_local_request():
        return _deny("local_only", "Chỉ mở trực tiếp được trên chính máy Windows (127.0.0.1). Hãy dùng nút Tải cho Windows (.exe) hoặc zeroxai-st://start.", 403)
    exe = os.path.join(config.DATA_DIR, "screen_translator", "ZEROXAI-ScreenTranslator.exe")
    flags = getattr(subprocess, "DETACHED_PROCESS", 0) | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    if os.path.isfile(exe):
        args, cwd = [exe], os.path.dirname(exe)
    else:
        script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "desktop", "zx_screen_translator.py")
        if not os.path.isfile(script):
            return _deny("not_found", "Không tìm thấy ứng dụng Screen Translator trên máy.", 404)
        venv_pyw = os.path.join(config.BASE_DIR, ".venv", "Scripts", "pythonw.exe")
        py = venv_pyw if os.path.isfile(venv_pyw) else sys.executable
        args, cwd = [py, script], os.path.dirname(script)
    try:
        subprocess.Popen(args, cwd=cwd, creationflags=flags, close_fds=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception as exc:
        return _deny("launch_failed", f"Không khởi chạy được ứng dụng Windows: {exc}", 500)
    return jsonify({"ok": True, "launched": True})


@bp.route("/settings", methods=["POST"])
def update_settings():
    d = request.get_json(silent=True) or {}
    s = load_settings()
    if "target_lang" in d:
        if d["target_lang"] not in TARGETS:
            return _deny("bad_lang", "Ngôn ngữ đích không hỗ trợ.", 400)
        s["target_lang"] = d["target_lang"]
    if "display_mode" in d:
        if d["display_mode"] not in ("popup", "overlay"):
            return _deny("bad_mode", "Chế độ hiển thị không hợp lệ.", 400)
        s["display_mode"] = d["display_mode"]
    if "glossary" in d:
        g = d["glossary"]
        if not isinstance(g, dict) or len(g) > 200:
            return _deny("bad_glossary", "Bảng thuật ngữ không hợp lệ (tối đa 200 mục).", 400)
        s["glossary"] = {str(k)[:80]: str(v)[:80] for k, v in g.items() if str(k).strip()}
    if "preserve_terms" in d:
        p = d["preserve_terms"]
        if not isinstance(p, list) or len(p) > 200:
            return _deny("bad_terms", "Danh sách giữ nguyên không hợp lệ.", 400)
        s["preserve_terms"] = [str(x)[:80] for x in p if str(x).strip()]
    save_settings(s)
    return jsonify({"ok": True})


SELFTEST_TEXT = "Click Save to keep your changes. Version 2.4 costs $19.99 at https://example.com."


@bp.route("/selftest", methods=["POST"])
def selftest():
    """Kiểm chứng thật một ngôn ngữ đích: dịch câu mẫu, kiểm tra có kết quả, khác câu gốc và giữ số/URL."""
    target = (request.get_json(silent=True) or {}).get("target") or "vi"
    if target not in TARGETS:
        return _deny("bad_lang", "Ngôn ngữ đích không hỗ trợ.", 400)
    para = [{"id": "p1", "text": SELFTEST_TEXT}]
    t = time.perf_counter()
    try:
        tr, model = engine.translate_paragraphs(para, target, source="en", timeout=150)
    except engine.TranslatorError as e:
        return _deny(e.code, str(e), 503)
    out = tr.get("p1") or ""
    lost = engine.missing_tokens(SELFTEST_TEXT, out)
    ok = bool(out) and (target == "en" or out != SELFTEST_TEXT) and not lost
    if target == "vi":
        ok = ok and engine.detect_language(out) == "vi"
    if ok:
        s = load_settings()
        s.setdefault("verified", {})[target] = {"model": model, "at": int(time.time())}
        save_settings(s)
    return jsonify({"ok": ok, "target": target, "model": model, "sample": out, "missingTokens": lost,
                    "ms": round((time.perf_counter() - t) * 1000)})


@bp.route("/providers")
def get_providers():
    return jsonify({"ok": True, "providers": providers.public()})


@bp.route("/providers", methods=["POST"])
def save_providers():
    d = request.get_json(silent=True)
    if not isinstance(d, dict) or not d:
        return _deny("bad_provider", "Dữ liệu không hợp lệ.", 400)
    try:
        providers.save(d)
    except ValueError as e:
        return _deny("bad_provider", str(e), 400)
    return jsonify({"ok": True, "providers": providers.public()})


@bp.route("/providers/order", methods=["POST"])
def save_provider_order():
    d = request.get_json(silent=True) or {}
    try:
        providers.save_order(d.get("order"))
    except ValueError as e:
        return _deny("bad_provider", str(e), 400)
    return jsonify({"ok": True, "providers": providers.public()})


@bp.route("/providers/test", methods=["POST"])
def test_provider():
    """Dịch thật một câu bằng đúng dịch vụ này (tốn một lượt hạn mức)."""
    pid = (request.get_json(silent=True) or {}).get("id")
    if pid not in providers.SPECS:
        return _deny("bad_provider", "Dịch vụ không hợp lệ.", 400)
    if not providers.configured(pid):
        return _deny("bad_provider", "Dịch vụ đang tắt hoặc chưa nhập đủ khoá.", 400)
    out, t = {}, time.perf_counter()
    err = engine.translate_with(pid, [{"id": "p1", "text": SELFTEST_TEXT}], "vi", out, source="en", end=time.monotonic() + 30)
    if not out:
        return _deny("provider_failed", str(err or "Không trả về bản dịch."), 502)
    return jsonify({"ok": True, "sample": out["p1"], "ms": round((time.perf_counter() - t) * 1000)})


def _parse_json_field(raw, expected):
    if isinstance(raw, expected):
        return raw
    if isinstance(raw, str) and raw.strip():
        try:
            obj = json.loads(raw)
            return obj if isinstance(obj, expected) else None
        except ValueError:
            return None
    return None


@bp.route("/jobs", methods=["POST"])
def create_job():
    f = request.files.get("image")
    data = f.read(engine.MAX_BYTES + 1) if f else request.get_data(cache=False)[: engine.MAX_BYTES + 1]
    if len(data) > engine.MAX_BYTES:
        return _deny("too_large", "Ảnh quá lớn.", 413)
    s = load_settings()
    target = request.form.get("target") or request.args.get("target") or s["target_lang"]
    if target not in TARGETS:
        return _deny("bad_lang", "Ngôn ngữ đích không hỗ trợ.", 400)
    preset = request.form.get("preset") or request.args.get("preset") or "default"
    if preset not in engine.PRESETS:
        preset = "default"
    user_gloss = _parse_json_field(request.form.get("glossary"), dict)
    user_keep = _parse_json_field(request.form.get("preserve_terms"), list)
    merged = _merge_user_settings(s, user_gloss, user_keep)
    try:
        engine.load_image(data)
    except engine.TranslatorError as e:
        return _deny(e.code, str(e), 400)

    ck = _cache_key(data, target, preset, merged)
    with _lock:
        _sweep()
        cached = _cache.get(ck)
        if cached and time.time() - cached[0] <= CACHE_TTL:
            _cache.move_to_end(ck)
            now = time.time()
            job = {"id": uuid.uuid4().hex, "state": "COMPLETED", "created_at": now, "updated_at": now,
                   "cancel": False, "target": target, "preset": preset, "result": {**cached[1], "cached": True},
                   "error": None, "code": None}
            _jobs[job["id"]] = job
            return jsonify({"ok": True, "job": _public(job), "cached": True}), 202

        active = sum(1 for j in _jobs.values() if j["state"] not in ("COMPLETED", "FAILED", "CANCELLED", "TIMEOUT"))
        if active >= MAX_ACTIVE:
            return _deny("busy", "Đang có quá nhiều yêu cầu dịch, thử lại sau.", 429)
        now = time.time()
        job = {"id": uuid.uuid4().hex, "state": "CREATED", "created_at": now, "updated_at": now, "cancel": False,
               "target": target, "preset": preset, "result": None, "error": None, "code": None}
        _jobs[job["id"]] = job
    threading.Thread(target=_run, args=(job, data, target, merged, preset, ck), daemon=True, name=f"st-{job['id'][:8]}").start()
    return jsonify({"ok": True, "job": _public(job)}), 202


@bp.route("/jobs/<jid>/retranslate", methods=["POST"])
def retranslate_job(jid):
    """Dịch lại nhanh từ kết quả OCR đã lưu trong RAM (hỗ trợ đổi ngôn ngữ, preset, sửa chữ OCR)."""
    orig = _get(jid)
    if not orig or not orig.get("_ocr"):
        return _deny("ocr_expired", "Kết quả OCR tạm thời đã hết hạn — hãy gửi lại ảnh.", 404)
    body = request.get_json(silent=True) or {}
    s = load_settings()
    target = str(body.get("target") or orig.get("target") or s["target_lang"])
    if target not in TARGETS:
        return _deny("bad_lang", "Ngôn ngữ đích không hỗ trợ.", 400)
    preset = str(body.get("preset") or orig.get("preset") or "default")
    if preset not in engine.PRESETS:
        preset = "default"
    overrides = body.get("overrides") if isinstance(body.get("overrides"), dict) else None
    merged = _merge_user_settings(s, body.get("glossary"), body.get("preserve_terms"))
    ocr_snap = orig["_ocr"]
    with _lock:
        _sweep()
        active = sum(1 for j in _jobs.values() if j["state"] not in ("COMPLETED", "FAILED", "CANCELLED", "TIMEOUT"))
        if active >= MAX_ACTIVE:
            return _deny("busy", "Đang có quá nhiều yêu cầu dịch, thử lại sau.", 429)
        now = time.time()
        job = {"id": uuid.uuid4().hex, "state": "TRANSLATING", "created_at": now, "updated_at": now, "cancel": False,
               "target": target, "preset": preset, "_ocr": ocr_snap,
               "ocr_preview": [{"id": p["id"], "text": p["text"]} for p in ocr_snap["paras"]],
               "result": None, "error": None, "code": None}
        _jobs[job["id"]] = job
    threading.Thread(
        target=_run_retranslate,
        args=(job, ocr_snap, target, merged, preset, overrides),
        daemon=True,
        name=f"st-re-{job['id'][:8]}",
    ).start()
    return jsonify({"ok": True, "job": _public(job)}), 202


@bp.route("/jobs/<jid>/events")
def job_events(jid):
    """SSE stream cập nhật trạng thái + chữ OCR ngay khi đọc xong trong lúc AI vẫn đang dịch."""
    job = _get(jid)
    if not job:
        return _deny("not_found", "Không có tác vụ này.", 404)

    def gen():
        last_sig = None
        deadline = time.monotonic() + JOB_TIMEOUT + 10
        while time.monotonic() < deadline:
            cur = _get(jid)
            if not cur:
                yield f"event: error\ndata: {json.dumps({'error': 'Không còn tác vụ này.'}, ensure_ascii=False)}\n\n"
                return
            state = cur["state"]
            sig = (state, len(cur.get("ocr_preview") or []))
            if sig != last_sig:
                last_sig = sig
                if state == "COMPLETED":
                    yield f"event: done\ndata: {json.dumps({'job': _public(cur)}, ensure_ascii=False)}\n\n"
                    return
                if state in ("FAILED", "CANCELLED", "TIMEOUT"):
                    yield f"event: error\ndata: {json.dumps({'job': _public(cur)}, ensure_ascii=False)}\n\n"
                    return
                yield f"event: state\ndata: {json.dumps({'job': _public(cur)}, ensure_ascii=False)}\n\n"
            time.sleep(0.35)
        yield f"event: error\ndata: {json.dumps({'error': 'Quá thời gian chờ SSE.'}, ensure_ascii=False)}\n\n"

    return Response(
        stream_with_context(gen()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@bp.route("/translate-text", methods=["POST"])
def translate_text():
    """Dịch văn bản thuần (tính năng Ctrl+Alt+C dịch chữ vừa copy trên Windows / API nhanh)."""
    body = request.get_json(silent=True) or {}
    text = str(body.get("text") or "").strip()
    if not text:
        return _deny("empty_text", "Thiếu văn bản cần dịch.", 400)
    if len(text) > MAX_TEXT_CHARS:
        return _deny("too_large", f"Văn bản tối đa {MAX_TEXT_CHARS:,} ký tự.", 413)
    s = load_settings()
    target = str(body.get("target") or s["target_lang"])
    if target not in TARGETS:
        return _deny("bad_lang", "Ngôn ngữ đích không hỗ trợ.", 400)
    preset = str(body.get("preset") or "default")
    if preset not in engine.PRESETS:
        preset = "default"
    merged = _merge_user_settings(s, body.get("glossary"), body.get("preserve_terms"))
    try:
        res = engine.translate_plain_text(text, target, settings=merged, preset=preset)
    except engine.TranslatorError as e:
        return _deny(e.code, str(e), 503 if e.code != "empty_text" else 400)
    return jsonify({"ok": True, **res})


def _get(jid):
    if not (isinstance(jid, str) and len(jid) == 32 and all(c in "0123456789abcdef" for c in jid)):
        return None
    return _jobs.get(jid)


@bp.route("/jobs/<jid>")
def get_job(jid):
    job = _get(jid)
    if not job:
        return _deny("not_found", "Không có tác vụ này.", 404)
    return jsonify({"ok": True, "job": _public(job)})


@bp.route("/jobs/<jid>/cancel", methods=["POST"])
def cancel_job(jid):
    job = _get(jid)
    if not job:
        return _deny("not_found", "Không có tác vụ này.", 404)
    _set(job, cancel=True)
    return jsonify({"ok": True})


_PKG_DIR = os.path.dirname(os.path.abspath(__file__))
_DOWNLOADS = {"extension": ("extension", "zeroxai-screen-translator-extension.zip"),
              "desktop": ("desktop", "zeroxai-screen-translator-windows.zip")}


@bp.route("/download/<kind>")
def download(kind):
    """Gói thư mục tiện ích / ứng dụng Windows thành zip để người dùng khác tải về."""
    from flask import send_file

    if kind == "exe":
        exe = os.path.join(config.DATA_DIR, "screen_translator", "ZEROXAI-ScreenTranslator.exe")
        if not os.path.isfile(exe):
            return _deny("not_built", "Chưa đóng gói bản .exe (chạy scripts/build_screen_translator_exe.ps1).", 404)
        return send_file(exe, mimetype="application/vnd.microsoft.portable-executable", as_attachment=True,
                         download_name="ZEROXAI-ScreenTranslator.exe", max_age=0)
    if kind not in _DOWNLOADS:
        return _deny("not_found", "Không có gói này.", 404)
    import io
    import zipfile

    sub, name = _DOWNLOADS[kind]
    root = os.path.join(_PKG_DIR, sub)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for d, dirs, files in os.walk(root):
            dirs[:] = [x for x in dirs if x != "__pycache__"]
            for fn in files:
                if fn.endswith(".pyc"):
                    continue
                p = os.path.join(d, fn)
                z.write(p, os.path.join(sub, os.path.relpath(p, root)))
    buf.seek(0)
    return send_file(buf, mimetype="application/zip", as_attachment=True, download_name=name)


def init_app(app):
    app.register_blueprint(bp)
