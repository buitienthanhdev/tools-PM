"""
PM Tools Hub — Unified Flask Backend
Single server serving Dashboard + Whisper STT + VoxCPM TTS + GenReport APIs
"""

import os
import sys

# Log ra file dùng cp1252 trên Windows → tiếng Việt/emoji trong print làm sập server
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

from flask import Flask, request
from flask_cors import CORS

from core import analytics, auth, gpu_switch, linksign, quota, ratelimit

# ── Path Setup ───────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

import torchaudio

try:
    if "soundfile" in torchaudio.list_audio_backends():
        torchaudio.set_audio_backend("soundfile")
except Exception:
    pass

# ── FFmpeg ───────────────────────────────────────────────────
try:
    import shutil

    import imageio_ffmpeg

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    ffmpeg_dir = os.path.dirname(ffmpeg_exe)
    target_ff = os.path.join(ffmpeg_dir, "ffmpeg.exe")
    if not os.path.exists(target_ff):
        shutil.copyfile(ffmpeg_exe, target_ff)
    if ffmpeg_dir not in os.environ.get("PATH", ""):
        os.environ["PATH"] = ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")
    print(f"[FFmpeg] OK: {target_ff}")
except Exception as e:
    print(f"[FFmpeg] Warning: {e}")

# ── Flask App (dịch vụ cần đăng nhập admin, xem core/auth._guard) ──
app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 600 * 1024 * 1024
# Audit 2026-12-23 S-5: chỉ API dành cho bot/AI công khai mới mở CORS "*"; phần còn lại (cookie phiên, quản trị) chỉ same-origin.
_OPEN_CORS = r"/(api/ai|mcp|v1|openapi\.json|llms.*\.txt|\.well-known|api/health|api/ping|api/track).*"
CORS(
    app,
    resources={_OPEN_CORS: {"origins": "*"}},
    allow_headers="*",
    expose_headers=["Content-Disposition", "Mcp-Session-Id", "X-Agent-Id"],
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
)
auth.init_app(app)
app.before_request(gpu_switch.guard)  # admin tắt GPU → chặn các API không chạy được bằng CPU
@app.before_request
def _llm_owner():
    from core import llm_usage

    u = auth.current_user()
    llm_usage.set_owner(u["email"] if u else None)


linksign.init_app(app)  # ký mọi link /uploads/... trong phản hồi JSON/SSE (đi kèm uploads.require_signature)
quota.init_app(app)
ratelimit.init_app(app)  # 429 khi một IP gọi quá nhiều (audit 2026-12-23 S-3)
analytics.init_app(app)  # theo dõi truy cập cho dashboard quản trị (data/analytics/)


# Audit 2026-12-03 S-4: the enforced part only holds what cannot break a working page (no plugins, no <base>
# hijack, no framing by other sites, forms post to this site only). The full policy runs Report-Only first: the
# browser console lists what it would block, without blocking it; enforce it once nothing legitimate shows up.
_CSP = "object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'"
_CSP_REPORT_ONLY = ("default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com "
                    "https://ajax.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                    "media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; "
                    "frame-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; "
                    "form-action 'self'")


@app.after_request
def _security_headers(resp):
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    resp.headers.setdefault("Referrer-Policy", "same-origin")
    # S-5: no camera/geolocation/payment/USB for this site or embedded frames; the microphone stays allowed for
    # this origin (Whisper and the voice tools record from the browser)
    resp.headers.setdefault("Permissions-Policy", "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)")
    resp.headers.setdefault("Content-Security-Policy", _CSP)
    resp.headers.setdefault("Content-Security-Policy-Report-Only", _CSP_REPORT_ONLY)
    # S-3: HSTS only on the public HTTPS host (the Cloudflare tunnel forwards X-Forwarded-Proto: https), never on
    # http://127.0.0.1. No includeSubDomains: the other subdomains were not checked.
    if request.headers.get("X-Forwarded-Proto", request.scheme) == "https":
        resp.headers.setdefault("Strict-Transport-Security", "max-age=15552000")
    return resp


from core.jobs import start_cleanup  # noqa: E402
from modules.legal_rag.api import bp as legal_bp  # noqa: E402
from modules.reviewingcv.api import bp as cv_bp  # noqa: E402
from routes import (  # noqa: E402
    admin_analytics,
    agent_os,
    ai_hub,
    brain,
    genreport,
    image,
    jobs,
    speech,
    system,
    workspace,
)

for _bp in (
    ai_hub.bp,
    brain.bp,
    admin_analytics.bp,
    agent_os.bp,
    legal_bp,
    cv_bp,
    speech.bp,
    genreport.bp,
    image.bp,
    jobs.bp,
    workspace.bp,
    system.bp,
):
    app.register_blueprint(_bp)

# Accounting AI (/accounting): chỉ gắn khi được bật (data/config.json "accounting.enabled" hoặc PM_ACCOUNTING=1)
from modules.accounting import settings as accounting_settings  # noqa: E402
from modules.trading import settings as trading_settings  # noqa: E402
from modules.video_workspace import settings as video_settings  # noqa: E402
from modules.webdesigner import settings as webdesigner_settings  # noqa: E402
from modules.worldview import settings as worldview_settings  # noqa: E402

app.config["FEATURES"] = {"accounting": bool(accounting_settings.get()["enabled"]),
                          "video": bool(video_settings.get()["enabled"]),
                          "trading": bool(trading_settings.get()["enabled"]),
                          "worldview": bool(worldview_settings.get()["enabled"]),
                          "webdesigner": bool(webdesigner_settings.get()["enabled"])}
if app.config["FEATURES"]["accounting"]:
    from modules.accounting.api import init_app as accounting_init  # noqa: E402

    accounting_init(app)

# Video Workspace (/video): backend REAL-Video-Enhancer chạy trong venv riêng, worker nền; bật bằng "video.enabled" / PM_VIDEO=1
if app.config["FEATURES"]["video"]:
    from modules.video_workspace.api import init_app as video_init  # noqa: E402

    video_init(app)

# Trading AI (/trading): skill tradermonty/claude-trading-skills + Ollama; bật bằng "trading.enabled" / PM_TRADING=1
if app.config["FEATURES"]["trading"]:
    from modules.trading.api import init_app as trading_init  # noqa: E402

    trading_init(app)

# 5 phút chuyện thế giới (/5-phut-chuyen-the-gioi): mvanhorn/last30days-skill + Ollama; bật bằng "worldview.enabled" / PM_WORLDVIEW=1
if app.config["FEATURES"]["worldview"]:
    from modules.worldview.api import init_app as worldview_init  # noqa: E402

    worldview_init(app)

# Web Designer (/web-designer): JCodesMore/ai-website-cloner-template + Playwright + Ollama vision; bật bằng "webdesigner.enabled" / PM_WEBDESIGNER=1
if app.config["FEATURES"]["webdesigner"]:
    from modules.webdesigner.api import init_app as webdesigner_init  # noqa: E402

    webdesigner_init(app)

# Công cụ thả vào modules/<tên>/ kèm module.json có "autoload": true (xem modules/README.md)
from core import module_manifest  # noqa: E402

module_manifest.load_backends(app)

start_cleanup()

if __name__ == "__main__":
    print("=" * 60)
    print("  PM Tools Hub — Dev Server")
    print("  http://localhost:5000")
    print("=" * 60)
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=os.environ.get("PM_DEBUG") == "1",
        threaded=True,
    )
