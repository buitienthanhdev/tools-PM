"""Flask blueprint /api/webdesigner/* (core.auth._guard: đăng nhập + quyền "webdesigner") + /wd-preview/<token>/.

POST /jobs {url, notes, consent}        → Map → Observe → Build → Compare (job nền)
GET  /jobs                              → bản dựng của tôi
GET  /jobs/<id>                         → trạng thái, phần trang, khác biệt, brief
GET  /jobs/<id>/file/<shots/..>|code    → ảnh chụp / mã HTML
POST /jobs/<id>/sections/<n> {instruction} → dựng lại một phần
GET  /jobs/<id>/download/html|nextjs    → zip HTML tĩnh / gói Next.js (template + research) cho Claude Code
DELETE /jobs/<id>
GET  /wd-preview/<token>/<path>         → xem thử, CSP sandbox (không cần cookie; token khó đoán)
"""

import io
import json
import os
import re
import secrets
import shutil
import threading
import time
import traceback
import zipfile

from flask import Blueprint, Response, jsonify, request, send_file, send_from_directory

from core import auth, llm

from . import build, netguard, observe, settings

bp = Blueprint("webdesigner", __name__, url_prefix="/api/webdesigner")
preview_bp = Blueprint("webdesigner_preview", __name__)
TEMPLATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor", "ai-website-cloner-template")
SOURCE = "https://github.com/JCodesMore/ai-website-cloner-template"
SOURCE_COMMIT = "14085f8"
_jobs = {}
_lock = threading.Lock()
_browser_slots = threading.Semaphore(2)
JOB_ID = re.compile(r"^[a-f0-9]{12}$")
PREVIEW_CSP = ("sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src 'self' data: blob:; "
               "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com; "
               "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; "
               "img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'none'; form-action 'none'; frame-ancestors 'self'")


def _root():
    return os.path.join(settings.get()["data_dir"], "jobs")


def _dir(jid):
    return os.path.join(_root(), jid)


def _save(job):
    d = _dir(job["id"])
    os.makedirs(d, exist_ok=True)
    tmp = os.path.join(d, "job.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(job, f, ensure_ascii=False)
    os.replace(tmp, os.path.join(d, "job.json"))


def _update(job, **kw):
    job.update(kw)
    _save(job)


def _load_all():
    root = _root()
    if not os.path.isdir(root):
        return
    for jid in os.listdir(root):
        if jid in _jobs or not JOB_ID.match(jid):
            continue
        try:
            with open(os.path.join(root, jid, "job.json"), encoding="utf-8") as f:
                job = json.load(f)
        except (OSError, ValueError):
            continue
        if job.get("status") == "running":
            job.update(status="error" if not job.get("sections") else "done",
                       error=None if job.get("sections") else "Máy chủ khởi động lại khi đang dựng — hãy chạy lại",
                       msg="", busy=None)
        _jobs[jid] = job


def _cleanup(cfg):
    limit = time.time() - cfg["retention_days"] * 86400
    for jid, job in list(_jobs.items()):
        if job.get("created", 0) < limit and job.get("status") != "running":
            shutil.rmtree(_dir(jid), ignore_errors=True)
            _jobs.pop(jid, None)


def _ex(jid):
    with open(os.path.join(_dir(jid), "extract.json"), encoding="utf-8") as f:
        return json.load(f)


def _write_site(jid, ex, frags, notes):
    with open(os.path.join(_dir(jid), "site", "index.html"), "w", encoding="utf-8") as f:
        f.write(build.assemble(ex, frags, notes))


def _frag_path(jid, i):
    return os.path.join(_dir(jid), "sections", f"{i + 1:02d}.html")


def _read_frags(jid, n):
    out = []
    for i in range(n):
        try:
            with open(_frag_path(jid, i), encoding="utf-8") as f:
                out.append(f.read())
        except OSError:
            out.append(f"<section class='p-10 text-center opacity-60'>Phần {i + 1} chưa dựng được</section>")
    return out


def _sections_public(ex):
    return [{"n": i + 1, "tag": s["tag"], "h": s["box"]["h"], "y": s["box"]["y"],
             "title": (s["headings"][0]["text"] if s["headings"] else s["text"][:80]) or s["tag"]}
            for i, s in enumerate(ex["sections"])]


def _do_compare(job, ex, cfg):
    _update(job, stage=4, msg="Đang so sánh bản dựng với trang gốc (desktop + mobile)")
    with _browser_slots:
        gaps, heights = build.compare(_dir(job["id"]), cfg)
    job["gaps"] = gaps + build.section_gaps(ex, heights) + build.static_gaps(ex)
    job["cloneHeights"] = heights


def _run(job, notes):
    cfg = settings.get()
    jid, d = job["id"], _dir(job["id"])
    wait = lambda n: _update(job, msg=f"Đang chờ lượt GPU ({n} tác vụ phía trước)")  # noqa: E731
    try:
        _update(job, stage=1, msg="Lập bản đồ: kiểm tra địa chỉ và tuyến trang")
        url = netguard.check_url(job["url"])
        slug = observe.site_slug(url)
        _update(job, slug=slug, stage=2, msg="Đang mở trang nguồn")
        with _browser_slots:
            ex = observe.capture(url, d, cfg, on_msg=lambda m: _update(job, msg=m))
        if not ex["sections"]:
            raise RuntimeError("Không nhận ra phần nào trên trang (trang trống hoặc chặn trình duyệt tự động)")
        brief = observe.write_brief(ex, d, slug)
        _update(job, title=ex["title"] or slug, finalUrl=ex["finalUrl"], sections=_sections_public(ex), brief=brief,
                passwordFields=ex["passwordFields"], stage=3)
        build.load_b64(ex, d)
        os.makedirs(os.path.join(d, "sections"), exist_ok=True)
        frags, failed = [], []
        for i in range(len(ex["sections"])):
            _update(job, msg=f"AI đang dựng phần {i + 1}/{len(ex['sections'])}", progress=[i, len(ex["sections"])])
            try:
                frag = build.generate_section(ex, i, cfg, notes, on_wait=wait)
                with open(_frag_path(jid, i), "w", encoding="utf-8") as f:
                    f.write(frag)
            except llm.LLMError as e:
                if i == 0 and not frags:
                    raise
                failed.append(f"Phần {i + 1}: {e}")
            frags = _read_frags(jid, i + 1)
            _write_site(jid, ex, frags + [], notes)
        llm.unload(cfg["model"])  # xong cả đợt dựng, bước so sánh không cần AI
        ex.pop("_b64", None)
        _do_compare(job, ex, cfg)
        job["gaps"] = failed + job["gaps"]
        _update(job, status="done", stage=5, msg="", progress=None, finished=time.time())
        from core import context_bus

        context_bus.publish_standalone(
            tool="webdesigner.clone",
            module="webdesigner",
            summary=f"WebDesigner AI đã phân tích & dựng lại: {job.get('title') or slug}",
            output_text=brief or f"URL: {url}\nSections: {len(ex.get('sections') or [])}",
            owner_email=job.get("owner"),
            source_label="WebDesigner AI",
        )
    except netguard.Blocked as e:
        _update(job, status="error", error=str(e))
    except Exception as e:
        traceback.print_exc()
        _update(job, status="error", error=str(e)[:400])


def _run_section(job, i, instruction):
    cfg = settings.get()
    jid, d = job["id"], _dir(job["id"])
    try:
        ex = _ex(jid)
        build.load_b64(ex, d)
        try:
            with open(_frag_path(jid, i), encoding="utf-8") as f:
                cur = f.read()
        except OSError:
            cur = ""
        _update(job, stage=3, msg=f"AI đang dựng lại phần {i + 1}")
        frag = build.generate_section(ex, i, cfg, job.get("notes", ""), instruction=instruction, current=cur,
                                      on_wait=lambda n: _update(job, msg=f"Đang chờ lượt GPU ({n} tác vụ phía trước)"))
        if cur:
            os.makedirs(os.path.join(d, "sections", "history"), exist_ok=True)
            with open(os.path.join(d, "sections", "history", f"{i + 1:02d}-{int(time.time())}.html"), "w", encoding="utf-8") as f:
                f.write(cur)
        with open(_frag_path(jid, i), "w", encoding="utf-8") as f:
            f.write(frag)
        ex.pop("_b64", None)
        _write_site(jid, ex, _read_frags(jid, len(ex["sections"])), job.get("notes", ""))
        _do_compare(job, ex, cfg)
        _update(job, status="done", stage=5, msg="", busy=None, edits=job.get("edits", 0) + 1)
    except Exception as e:
        traceback.print_exc()
        _update(job, status="done", stage=5, msg="", busy=None, error=None, lastError=str(e)[:300])


PUBLIC = ("id", "url", "finalUrl", "title", "status", "stage", "msg", "error", "lastError", "created", "finished",
          "sections", "gaps", "brief", "notes", "progress", "slug", "passwordFields", "busy", "token")


def _public(job):
    out = {k: job[k] for k in PUBLIC if k in job}
    if job.get("token"):
        out["preview"] = f"/wd-preview/{job['token']}/index.html"
    return out


def _get(jid):
    job = _jobs.get(jid) if JOB_ID.match(jid or "") else None
    if not job:
        return None, (jsonify({"error": "Không thấy bản dựng"}), 404)
    denied = auth.check_job_owner(job)
    return (None, denied) if denied else (job, None)


def status():
    cfg = settings.get()
    st = llm.status(cfg["model"])
    vision = False
    if st["ok"]:
        try:
            import requests

            from core import config as hubcfg

            r = requests.post(f"{hubcfg.get()['ollama_url']}/api/show", json={"model": cfg["model"]}, timeout=5)
            vision = "vision" in (r.json().get("capabilities") or [])
        except Exception:
            vision = False
    err = st.get("error") or (None if vision else f"Model {cfg['model']} không đọc được ảnh (cần model có vision)")
    return {"llm": st["ok"] and vision, "model": cfg["model"], "error": err, "source": SOURCE, "commit": SOURCE_COMMIT,
            "maxSections": cfg["max_sections"], "retentionDays": cfg["retention_days"]}


@bp.route("/status")
def status_route():
    return jsonify(status())


@bp.route("/jobs", methods=["GET"])
def list_jobs():
    all_jobs = sorted(_jobs.values(), key=lambda j: -j.get("created", 0))
    return jsonify([{k: j.get(k) for k in ("id", "url", "title", "status", "created", "stage")} for j in all_jobs[:30]])


@bp.route("/jobs", methods=["POST"])
def create_job():
    cfg = settings.get()
    body = request.get_json(silent=True) or {}
    if body.get("consent") is not True:
        return jsonify({"error": "Hãy xác nhận bạn sở hữu hoặc được phép dựng lại trang này"}), 400
    notes = str(body.get("notes") or "").strip()[:1500]
    try:
        url = netguard.check_url(str(body.get("url") or ""))
    except netguard.Blocked as e:
        return jsonify({"error": str(e)}), 400
    st = status()
    if not st["llm"]:
        return jsonify({"error": st["error"]}), 503
    owner = auth.current_user()["email"]
    with _lock:
        _cleanup(cfg)
        max_jobs = cfg.get("max_jobs_per_user") or 0
        if max_jobs > 0 and sum(1 for j in _jobs.values() if j.get("owner") == owner and j.get("status") == "running") >= max_jobs:
            return jsonify({"error": "Bạn đang có một bản dựng đang chạy, đợi xong rồi làm tiếp"}), 429
        jid = secrets.token_hex(6)
        job = _jobs[jid] = {"id": jid, "owner": owner, "url": url, "notes": notes, "created": time.time(),
                            "status": "running", "stage": 0, "msg": "Đang chờ lượt", "token": secrets.token_urlsafe(18)}
        _save(job)
    threading.Thread(target=_run, args=(job, notes), daemon=True).start()
    return jsonify({"job": jid})


@bp.route("/jobs/<jid>", methods=["GET"])
def get_job(jid):
    job, err = _get(jid)
    return err or jsonify(_public(job))


@bp.route("/jobs/<jid>", methods=["DELETE"])
def delete_job(jid):
    job, err = _get(jid)
    if err:
        return err
    if job.get("status") == "running" or job.get("busy"):
        return jsonify({"error": "Bản dựng đang chạy"}), 409
    shutil.rmtree(_dir(jid), ignore_errors=True)
    _jobs.pop(jid, None)
    return jsonify({"ok": True})


@bp.route("/jobs/<jid>/file/<path:name>")
def job_file(jid, name):
    job, err = _get(jid)
    if err:
        return err
    if name == "code":
        try:
            with open(os.path.join(_dir(jid), "site", "index.html"), encoding="utf-8") as f:
                return Response(f.read(), mimetype="text/plain; charset=utf-8")
        except OSError:
            return jsonify({"error": "Chưa có mã"}), 404
    if not re.match(r"^shots/[a-z0-9-]+\.jpg$", name):
        return jsonify({"error": "Không có file này"}), 404
    resp = send_from_directory(_dir(jid), name, max_age=0)
    resp.headers["Cache-Control"] = "private, no-cache"
    return resp


@bp.route("/jobs/<jid>/sections/<int:n>", methods=["POST"])
def redo_section(jid, n):
    job, err = _get(jid)
    if err:
        return err
    if job.get("status") != "done" or job.get("busy"):
        return jsonify({"error": "Bản dựng chưa xong hoặc đang sửa phần khác"}), 409
    if not 1 <= n <= len(job.get("sections") or []):
        return jsonify({"error": "Không có phần này"}), 400
    instruction = str((request.get_json(silent=True) or {}).get("instruction") or "").strip()[:1500]
    if len(instruction) < 3:
        instruction = "Dựng lại phần này khớp ảnh chụp hơn: bố cục, khoảng cách, cỡ chữ, màu."
    st = status()
    if not st["llm"]:
        return jsonify({"error": st["error"]}), 503
    _update(job, status="running", busy=n, lastError=None)
    threading.Thread(target=_run_section, args=(job, n - 1, instruction), daemon=True).start()
    return jsonify({"ok": True})


def _zip_dir(z, src, prefix, skip=()):
    for base, dirs, files in os.walk(src):
        dirs[:] = [x for x in dirs if x not in skip]
        for fn in files:
            p = os.path.join(base, fn)
            z.write(p, prefix + os.path.relpath(p, src).replace("\\", "/"))


GUIDE = """# Hướng dẫn — {slug}

Gói này do PM Tools Web Designer tạo từ {url} ({date}).

- `docs/research/{slug}/` — bằng chứng đã quan sát: `page-brief.md` (bố cục, chữ, màu, tài sản, tương tác),
  `extract.json` (số đo DOM), `shots/` (ảnh chụp desktop/mobile/từng phần), `draft.html` (bản nháp HTML do AI local dựng).
- `public/sites/{slug}/` — ảnh, SVG, favicon thật đã tải từ trang nguồn.
- Phần còn lại là template gốc [JCodesMore/ai-website-cloner-template]({source}) (MIT, commit {commit}).

## Chạy
1. Cài Node.js 24+, rồi trong thư mục này: `npm install` → `npm run dev`.
2. Mở thư mục bằng Claude Code (bật trình duyệt), gõ:

   /clone-website {url}

   và dặn thêm: "Đọc trước docs/research/{slug}/ (đã có page brief, ảnh chụp, tài sản ở public/sites/{slug}/
   và bản nháp draft.html) — dùng làm điểm xuất phát, kiểm tra lại với trang thật."
3. `npm run check` để kiểm tra lint + typecheck + build.

## Lưu ý
Chỉ dựng lại trang bạn sở hữu hoặc được phép. Không dùng để mạo danh, lừa đảo; logo, thương hiệu và nội dung gốc thuộc
chủ sở hữu (xem mục "Not Intended For" trong README).
"""


@bp.route("/jobs/<jid>/download/<kind>")
def download(jid, kind):
    job, err = _get(jid)
    if err:
        return err
    if kind not in ("html", "nextjs") or job.get("status") not in ("done",) and not job.get("busy"):
        return jsonify({"error": "Bản dựng chưa xong"}), 409
    d, slug = _dir(jid), job.get("slug") or "site"
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        if kind == "html":
            _zip_dir(z, os.path.join(d, "site"), f"{slug}/")
            name = f"{slug}-html.zip"
        else:
            root = f"{slug}-nextjs/"
            _zip_dir(z, TEMPLATE, root, skip=("node_modules", ".next"))
            res = f"{root}docs/research/{slug}/"
            for fn in ("page-brief.md", "extract.json"):
                z.write(os.path.join(d, fn), res + fn)
            z.write(os.path.join(d, "site", "index.html"), res + "draft.html")
            _zip_dir(z, os.path.join(d, "shots"), res + "shots/")
            if os.path.isdir(os.path.join(d, "site", "assets")):
                _zip_dir(z, os.path.join(d, "site", "assets"), f"{root}public/sites/{slug}/")
            z.writestr(root + "HUONG-DAN.md", GUIDE.format(slug=slug, url=job.get("finalUrl") or job["url"],
                                                           date=time.strftime("%Y-%m-%d"), source=SOURCE, commit=SOURCE_COMMIT))
            name = f"{slug}-nextjs.zip"
    buf.seek(0)
    return send_file(buf, mimetype="application/zip", as_attachment=True, download_name=name)


@preview_bp.route("/wd-preview/<token>/<path:name>")
def preview(token, name):
    job = next((j for j in _jobs.values() if j.get("token") and secrets.compare_digest(j["token"], token)), None)
    if not job or not re.match(r"^(index\.html|assets/[A-Za-z0-9._-]+)$", name):
        return Response("Không thấy bản xem thử", status=404, mimetype="text/plain; charset=utf-8")
    resp = send_from_directory(os.path.join(_dir(job["id"]), "site"), name, max_age=0)
    resp.headers["Content-Security-Policy"] = PREVIEW_CSP
    resp.headers["X-Robots-Tag"] = "noindex, nofollow"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Cache-Control"] = "private, no-cache"
    return resp


def init_app(app):
    _load_all()
    app.register_blueprint(bp)
    app.register_blueprint(preview_bp)
