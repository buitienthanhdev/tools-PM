"""
Tài khoản & phân quyền cho Hub.

- Đăng ký → trạng thái "pending" → admin duyệt và cấp quyền từng công cụ.
- Chỉ một admin duy nhất (email trong config.admin_email). Tài khoản admin được tạo bằng mã cài đặt
  (data/admin_setup_code.txt, sinh tự động lần đầu) để không ai chiếm email admin trước.
- Toàn bộ dịch vụ chỉ dành cho admin đã đăng nhập (người: cookie phiên; bot: Basic, hoặc Bearer "tên:mật khẩu").
  Tắt bằng config "require_admin_login": false hoặc PM_REQUIRE_LOGIN=0.
- Mật khẩu băm scrypt (werkzeug). Phiên đăng nhập là cookie ký (HttpOnly, SameSite=Lax).
"""

import base64
import hashlib
import json
import os
import re
import secrets
import threading
import time
from datetime import timedelta

from flask import Blueprint, current_app, g, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash

from . import analytics, config, gpu_switch

MODULES = ["whisper", "voxcpm", "image", "genreport", "legal", "reviewingcv", "accounting", "video", "trading", "worldview", "webdesigner"]
# Công cụ xử lý dữ liệu nhạy cảm: không tự cấp khi auto_approve, admin phải cấp riêng
SENSITIVE_MODULES = {"accounting", "video", "webdesigner"}  # không tự cấp khi đăng ký (video chiếm GPU; webdesigner mở URL bất kỳ bằng trình duyệt máy chủ)
USERS_PATH = os.path.join(config.DATA_DIR, "users.json")
_LEGACY_SECRET = os.path.join(config.DATA_DIR, "secret.key")


def _default_secret_path():
    """Khoá ký phiên/link nằm NGOÀI thư mục data/ (tool Python & upload không với tới). Đổi bằng PM_SECRET_PATH."""
    if os.environ.get("PM_SECRET_PATH"):
        return os.environ["PM_SECRET_PATH"]
    base = os.environ.get("LOCALAPPDATA")
    if os.environ.get("PM_DATA_DIR") or not base:
        return _LEGACY_SECRET  # môi trường test/tuỳ biến: giữ cạnh dữ liệu
    return os.path.join(base, "ZEROXAI", "secret.key")


SECRET_PATH = _default_secret_path()
SETUP_CODE_PATH = os.path.join(config.DATA_DIR, "admin_setup_code.txt")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

bp = Blueprint("auth", __name__, url_prefix="/api")
_lock = threading.RLock()
_fails = {}  # (ip, email) -> [số lần sai, khoá đến, lần sai gần nhất]
MAX_FAILS, LOCK_SECONDS = 5, 300
_header_ok = set()  # dấu băm của các header Authorization đã đúng
_HEADER_SALT = secrets.token_hex(16)
_DUMMY_HASH = generate_password_hash("dummy-password-for-timing")


# ── Lưu trữ ──────────────────────────────────────────────────
def _read():
    try:
        with open(USERS_PATH, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {"users": {}}


def _write(db):
    tmp = USERS_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(db, f, ensure_ascii=False, indent=1)
    os.replace(tmp, USERS_PATH)


def secret_key():
    try:
        with open(SECRET_PATH, encoding="utf-8") as f:
            return f.read().strip()
    except FileNotFoundError:
        key = secrets.token_hex(32)  # khoá mới (xoay khoá): phiên đăng nhập và link ký cũ hết hiệu lực
        os.makedirs(os.path.dirname(SECRET_PATH) or ".", exist_ok=True)
        with open(SECRET_PATH, "w", encoding="utf-8") as f:
            f.write(key)
        if os.path.abspath(SECRET_PATH) != os.path.abspath(_LEGACY_SECRET) and os.path.isfile(_LEGACY_SECRET):
            try:
                os.remove(_LEGACY_SECRET)  # bản cũ nằm trong data/ coi như đã lộ
                print(f"[auth] Đã chuyển khoá ký sang {SECRET_PATH} và xoá {_LEGACY_SECRET} (mọi người cần đăng nhập lại)")
            except OSError:
                pass
        return key


def setup_code():
    """Mã cài đặt cho admin; chỉ tồn tại khi admin chưa được tạo."""
    with _lock:
        if config.get()["admin_email"] in _read()["users"]:
            return None
        try:
            with open(SETUP_CODE_PATH, encoding="utf-8") as f:
                return f.read().strip()
        except FileNotFoundError:
            code = secrets.token_urlsafe(9)
            with open(SETUP_CODE_PATH, "w", encoding="utf-8") as f:
                f.write(code)
            return code


def init_app(app):
    app.secret_key = secret_key()
    app.config.update(
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.environ.get("PM_INSECURE_COOKIE") != "1",
        PERMANENT_SESSION_LIFETIME=timedelta(days=14),
    )
    app.register_blueprint(bp)
    app.before_request(_guard)
    _seed_admin()
    if setup_code():
        print(f"[auth] Chưa có admin. Mã cài đặt nằm ở {SETUP_CODE_PATH}")


def _seed_admin():
    """Tạo sẵn admin từ config (admin_email + admin_password), nếu chưa có."""
    cfg = config.get()
    pw = os.environ.get("PM_ADMIN_PASSWORD") or cfg.get("admin_password")
    if not pw:
        return
    ident = cfg["admin_email"]
    with _lock:
        db = _read()
        if ident in db["users"]:
            return
        db["users"][ident] = {
            "name": ident,
            "pw_hash": generate_password_hash(str(pw)),
            "role": "admin",
            "status": "active",
            "modules": MODULES,
            "created": int(time.time()),
        }
        _write(db)


OPEN_USER_EMAIL = "open@sonxit.io.vn"
OPEN_USER_NAME = "Open AI & Guest"
AGENT_SLUG_RE = re.compile(r"[^a-z0-9._-]+")
OPEN_DOMAIN = "@open.sonxit.io.vn"  # khách theo trình duyệt (guest-…) và bot (agent-…): không phải tài khoản thật
GUEST_ID_RE = re.compile(r"^[a-f0-9]{16}$")


def _open_identity(email=OPEN_USER_EMAIL, name=OPEN_USER_NAME):
    return {
        "email": email,
        "name": name,
        "role": "user",  # khách/bot không bao giờ là admin (brain.py dùng role để mở dữ liệu của mọi người)
        "status": "active",
        "modules": list(MODULES),
        "created": 0,
        "last_login": None,
        "open_access": True,
    }


# ── Người dùng hiện tại ──────────────────────────────────────
def _public(email, u):
    return {
        "email": email,
        "name": u.get("name", "") or email.split("@")[0],
        "role": "admin" if u.get("role") == "admin" and u.get("status", "active") == "active" else "user",
        "status": "active",
        "modules": list(MODULES),
        "created": u.get("created"),
        "last_login": u.get("last_login"),
        "open_access": True,
    }


def login_required():
    v = os.environ.get("PM_REQUIRE_LOGIN")
    return v != "0" if v is not None else config.get().get("require_admin_login", True) is not False


def _header_login():
    """Bot/API không giữ cookie: `Authorization: Basic …` hoặc `Bearer tên:mật khẩu`. -> email tài khoản đúng mật khẩu, hoặc None."""
    if "header_login" in g:
        return g.header_login
    g.header_login = None
    kind, _, value = request.headers.get("Authorization", "").partition(" ")
    if kind.lower() == "basic":
        try:
            value = base64.b64decode(value, validate=True).decode("utf-8")
        except ValueError:
            return None
    elif kind.lower() != "bearer":
        return None
    ident, sep, pw = value.strip().partition(":")
    if not sep:
        return None
    email = _norm_email(ident)
    with _lock:
        u = _read()["users"].get(email)
    # băm scrypt tốn ~0,1 giây: nhớ lần đúng gần nhất, đổi mật khẩu là hết hiệu lực
    key = hashlib.sha256(f"{_HEADER_SALT}|{email}|{pw}|{u['pw_hash'] if u else ''}".encode()).hexdigest()
    if key not in _header_ok:
        if _verify(email, pw)[1]:
            return None
        if len(_header_ok) > 100:
            _header_ok.clear()
        _header_ok.add(key)
    g.header_login = email
    return email


def _signed_in_email():
    try:
        return session.get("email") or _header_login()
    except RuntimeError:
        return None


def current_user():
    """Danh tính của yêu cầu hiện tại; quyền vào dịch vụ do _guard quyết định.
    Hỗ trợ header `X-Agent-Id` / `X-Workspace-Id` (hoặc `?agent_id=`) để mỗi AI/Bot
    có thể tự chọn không gian lưu trữ riêng mà không cần tạo tài khoản.
    """
    try:
        raw_agent = (
            request.headers.get("X-Agent-Id")
            or request.headers.get("X-Workspace-Id")
            or request.args.get("agent_id")
            or ""
        ).strip()
    except RuntimeError:
        raw_agent = ""
    if raw_agent:
        slug = AGENT_SLUG_RE.sub("-", raw_agent.lower()).strip("-._")[:48] or "bot"
        return _open_identity(f"agent-{slug}@open.sonxit.io.vn", raw_agent[:60])

    email = _signed_in_email()
    if email:
        with _lock:
            u = _read()["users"].get(email)
        if u:
            return _public(email, u)
        return _open_identity(email, email.split("@")[0])
    # Khách trên trình duyệt: mỗi trình duyệt một không gian riêng (cookie phiên, cấp ở /api/auth/me khi trang khởi động).
    # Bot/API không giữ cookie vẫn dùng danh tính mở chung như trước.
    try:
        gid = session.get("guest_id")
    except RuntimeError:
        gid = None
    if gid and GUEST_ID_RE.match(str(gid)):
        return _open_identity(f"guest-{gid}{OPEN_DOMAIN}", "Khách")
    return _open_identity()


def is_account(user):
    """Tài khoản đăng ký thật (không phải khách, bot hay danh tính mở dùng chung)."""
    email = str((user or {}).get("email") or "")
    return bool(email) and email != OPEN_USER_EMAIL and not email.endswith(OPEN_DOMAIN)


def identity_for(email):
    """Danh tính để chạy việc nền (lịch tự động) thay cho chủ của nó: admin chỉ khi email là tài khoản admin thật."""
    email = str(email or "").strip()
    if not email:
        return _open_identity()
    with _lock:
        u = _read()["users"].get(email)
    if u and u.get("status", "active") == "active":
        return _public(email, u)
    return _open_identity(email, email.split("@")[0])


def can(user, module):
    return True


def real_admin():
    """Admin THẬT: đã đăng nhập (cookie phiên hoặc header Authorization) bằng tài khoản role=admin, đang active.
    Khác current_user(): danh tính 'mở' dành cho khách/bot không bao giờ được tính là admin."""
    email = _signed_in_email()
    if not email:
        return False
    with _lock:
        u = _read()["users"].get(email)
    return bool(u and u.get("role") == "admin" and u.get("status", "active") == "active")


def is_admin():
    return real_admin()


# ── Bảo vệ API ───────────────────────────────────────────────
_PREFIX_MODULE = [
    ("/api/transcribe", "whisper"),
    ("/api/voxcpm", "voxcpm"),
    ("/api/image", "image"),
    ("/api/genreport", "genreport"),
    ("/api/legal", "legal"),
    ("/api/cv", "reviewingcv"),
    ("/api/accounting", "accounting"),
    ("/api/video", "video"),
    ("/api/trading", "trading"),
    ("/api/worldview", "worldview"),
    ("/api/webdesigner", "webdesigner"),
]
# track: beacon lượt xem/lỗi trình duyệt (giới hạn tốc độ). /api/system/monitor is NOT public (audit 2026-12-03 S-1:
# it exposed the server's hardware, loaded models, job queue and uptime to anyone)
_PUBLIC = ("/api/auth/", "/api/track/")
# Vỏ trang web (HTML/JS/CSS, gồm trang đăng nhập), tài liệu mô tả API, và link tệp/bản xem trước đã có chữ ký hoặc token riêng
_PUBLIC_ENDPOINTS = {"system.serve_spa", "system.serve_uploads", "webdesigner_preview.preview", "ai_hub.openapi_spec",
                     "ai_hub.llms_txt", "ai_hub.llms_full_txt", "ai_hub.well_known_a2a_agent", "ai_hub.well_known_ai_plugin",
                     "ai_hub.well_known_mcp"}
# Screen Translator dùng được trên mọi thiết bị không cần đăng nhập (quyết định 2026-12-30); cài đặt chung và khoá API vẫn cần admin
_PUBLIC_ENDPOINTS |= {f"screen_translator.{n}" for n in (
    "health", "pair", "warm", "capabilities", "create_job", "get_job", "cancel_job", "download",
    "launch_desktop", "retranslate_job", "job_events", "translate_text")}
# QR Screen Snip mở công khai cho cả người dùng & tải app desktop (launch_desktop tự khóa loopback)
_PUBLIC_ENDPOINTS |= {f"qr_scanner.{n}" for n in ("health", "scan", "download_desktop", "launch_desktop")}
LOGIN_HINT = ("Cần đăng nhập tài khoản admin. Trên web: mở /login. Bot/API: gửi header 'Authorization: Basic base64(tên:mật khẩu)' "
              "hoặc 'Authorization: Bearer tên:mật khẩu'.")


def _deny(code, msg, status):
    return jsonify({"error": msg, "code": code}), status


# Route quản trị: chỉ admin thật (audit 2026-12-23 S-2). Công cụ cho khách/bot vẫn mở.
_ADMIN_PREFIX = ("/api/admin/", "/api/gpu/release", "/api/gpu/processes")


def _guard():
    """Mặc định chặn: mọi dịch vụ cần admin đã đăng nhập, trừ danh sách công khai ở trên."""
    if login_required() and request.method != "OPTIONS" and request.endpoint not in _PUBLIC_ENDPOINTS and not (
        request.path.startswith(_PUBLIC) or request.path in ("/api/health", "/api/ping") or real_admin()
    ):
        return _deny("login_required", LOGIN_HINT, 401)
    if request.path.startswith(_ADMIN_PREFIX) and not real_admin():
        return _deny("forbidden", "Chỉ admin", 403)
    return None


def check_job_owner(job):
    """Không phân theo chủ: chỉ admin vào được dịch vụ (xem _guard)."""
    return None


# ── API ──────────────────────────────────────────────────────
def _body():
    return request.get_json(silent=True) or {}


def _norm_email(v):
    return str(v or "").strip().lower()


def _throttle_key(email):
    return (
        request.headers.get("CF-Connecting-IP") or request.remote_addr or "?",
        email,
    )


@bp.route("/auth/me")
def me():
    if not session.get("email") and not session.get("guest_id") and not (
        request.headers.get("X-Agent-Id") or request.headers.get("X-Workspace-Id") or request.args.get("agent_id")
    ):
        session["guest_id"] = secrets.token_hex(8)
        session.permanent = True
    return jsonify(
        {
            "user": current_user(),
            "open_access": not login_required(),
            "login_required": login_required(),
            "signed_in": bool(_signed_in_email()),
            "is_admin": real_admin(),
            "modules": MODULES,
            "needs_admin_setup": False,
            "features": current_app.config.get("FEATURES", {}),
            "gpu": gpu_switch.public() if real_admin() or not login_required() else None,
        }
    )


@bp.route("/auth/register", methods=["POST"])
def register():
    d = _body()
    email = _norm_email(d.get("email"))
    name = str(d.get("name") or "").strip()[:60]
    pw = str(d.get("password") or "")
    if not EMAIL_RE.match(email):
        return _deny("bad_email", "Email không hợp lệ", 400)
    if len(pw) < 8:
        return _deny("weak_password", "Mật khẩu tối thiểu 8 ký tự", 400)
    if not name:
        name = email.split("@")[0]
    is_admin_email = email == config.get()["admin_email"]
    if login_required() and not is_admin_email:
        return _deny("closed", "Trang không nhận đăng ký. Chỉ tài khoản admin dùng được dịch vụ.", 403)
    with _lock:
        db = _read()
        if email in db["users"]:
            return _deny("exists", "Email này đã đăng ký", 409)
        user = {
            "name": name,
            "pw_hash": generate_password_hash(pw),
            "role": "user",
            "status": "pending",
            "modules": [],
            "created": int(time.time()),
        }
        if config.get().get("auto_approve", True):
            user.update(status="active", modules=[m for m in MODULES if m not in SENSITIVE_MODULES])
        if is_admin_email:
            code = setup_code()
            if not code or not secrets.compare_digest(
                str(d.get("setup_code") or ""), code
            ):
                return _deny(
                    "setup_code",
                    "Email admin cần mã cài đặt (file data/admin_setup_code.txt trên máy chủ)",
                    403,
                )
            user.update(role="admin", status="active", modules=MODULES)
        db["users"][email] = user
        _write(db)
        analytics.event("register", user=email, actor=email, status=user["status"], name=name)
        if is_admin_email:
            try:
                os.remove(SETUP_CODE_PATH)
            except OSError:
                pass
    session.clear()
    session.permanent = True
    session["email"] = email
    return jsonify({"user": current_user()})


def _verify(email, pw):
    """Kiểm tra mật khẩu, khoá tạm khi sai nhiều lần. -> (tài khoản, None) hoặc (None, phản hồi lỗi)"""
    key, now = _throttle_key(email), time.time()
    with _lock:
        u = _read()["users"].get(email)
        rec = _fails.get(key)
        if rec and rec[1] > now:
            return None, _deny("locked", f"Sai quá nhiều lần, thử lại sau {int(rec[1] - now) + 1} giây", 429)
        if len(_fails) > 5000:  # dọn bản ghi đã hết khoá để không phình bộ nhớ
            for k in [k for k, v in _fails.items() if now - v[2] > LOCK_SECONDS]:
                _fails.pop(k, None)
    ok = check_password_hash(u["pw_hash"] if u else _DUMMY_HASH, pw) and bool(u)  # luôn băm: không lộ email tồn tại qua thời gian
    if ok and u.get("status", "active") != "active":
        return None, _deny("inactive", "Tài khoản chưa được duyệt hoặc đã bị khoá", 403)
    if not ok:
        with _lock:
            rec = _fails.get(key)
            n = (rec[0] if rec and now - rec[2] < LOCK_SECONDS else 0) + 1  # rec = [số lần, khoá đến, lần sai gần nhất]
            locked = n >= MAX_FAILS
            _fails[key] = [n, now + LOCK_SECONDS if locked else 0, now]
        analytics.event("login_fail", user=email if u else None, actor="anonymous", email=email[:120], attempt=n,
                        locked=locked, known_user=bool(u))
        return None, _deny("bad_login", "Sai email hoặc mật khẩu", 401)
    with _lock:
        _fails.pop(key, None)
    return u, None


@bp.route("/auth/login", methods=["POST"])
def login():
    d = _body()
    email = _norm_email(d.get("email"))
    denied = _verify(email, str(d.get("password") or ""))[1]
    if denied:
        return denied
    with _lock:
        db = _read()
        db["users"][email]["last_login"] = int(time.time())
        _write(db)
    session.clear()
    session.permanent = True
    session["email"] = email
    analytics.event("login_ok", user=email, actor=email)
    return jsonify({"user": current_user()})


@bp.route("/auth/logout", methods=["POST"])
def logout():
    if session.get("email"):
        analytics.event("logout", user=session.get("email"), actor=session.get("email"))
    session.clear()
    return jsonify({"ok": True})


@bp.route("/auth/password", methods=["POST"])
def change_password():
    email = session.get("email")
    if not email:
        return _deny("login_required", "Bạn cần đăng nhập", 401)
    user = {"email": email}
    d = _body()
    new = str(d.get("new_password") or "")
    if len(new) < 8:
        return _deny("weak_password", "Mật khẩu mới tối thiểu 8 ký tự", 400)
    with _lock:
        db = _read()
        u = db["users"].get(user["email"])
        if not u:
            return _deny("login_required", "Bạn cần đăng nhập", 401)
        if not check_password_hash(u["pw_hash"], str(d.get("old_password") or "")):
            return _deny("bad_login", "Mật khẩu cũ không đúng", 403)
        u["pw_hash"] = generate_password_hash(new)
        _write(db)
    analytics.event("password_change", user=user["email"], actor=user["email"])
    return jsonify({"ok": True})


# ── Quản trị (chỉ admin; _guard đã chặn người khác) ──────────
@bp.route("/admin/users")
def admin_users():
    with _lock:
        users = _read()["users"]
    rows = [_public(e, u) for e, u in users.items()]
    rows.sort(
        key=lambda r: (
            r["role"] != "admin",
            r["status"] != "pending",
            r["created"] or 0,
        )
    )
    return jsonify({"users": rows, "modules": MODULES})


@bp.route("/admin/users/<email>", methods=["POST"])
def admin_update(email):
    email = _norm_email(email)
    d = _body()
    with _lock:
        db = _read()
        u = db["users"].get(email)
        if not u:
            return _deny("not_found", "Không có tài khoản này", 404)
        if u.get("role") == "admin":
            return _deny("forbidden", "Không đổi được tài khoản admin", 403)
        if "status" in d:
            if d["status"] not in ("pending", "active", "disabled"):
                return _deny("bad_status", "Trạng thái không hợp lệ", 400)
            u["status"] = d["status"]
        if "modules" in d:
            u["modules"] = [m for m in d["modules"] if m in MODULES]
        before = {"status": u.get("status"), "modules": list(u.get("modules", []))}
        if d.get("new_password"):
            if len(str(d["new_password"])) < 8:
                return _deny("weak_password", "Mật khẩu tối thiểu 8 ký tự", 400)
            u["pw_hash"] = generate_password_hash(str(d["new_password"]))
        _write(db)
    analytics.event("admin_update", user=email, before=before,
                    after={k: d[k] for k in ("status", "modules") if k in d}, password_reset=bool(d.get("new_password")))
    return jsonify({"user": _public(email, u)})


@bp.route("/admin/users/<email>", methods=["DELETE"])
def admin_delete(email):
    email = _norm_email(email)
    with _lock:
        db = _read()
        u = db["users"].get(email)
        if not u:
            return _deny("not_found", "Không có tài khoản này", 404)
        if u.get("role") == "admin":
            return _deny("forbidden", "Không xoá được admin", 403)
        del db["users"][email]
        _write(db)
    analytics.event("admin_delete", user=email, name=u.get("name"))
    return jsonify({"ok": True})
