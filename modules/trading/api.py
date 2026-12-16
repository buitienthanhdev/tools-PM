"""Flask blueprint /api/trading/*. core.auth._guard đã yêu cầu đăng nhập + quyền công cụ "trading"."""

import threading
import time
import traceback
import uuid

from flask import Blueprint, jsonify, request

from core import auth

from . import engine, settings

bp = Blueprint("trading", __name__, url_prefix="/api/trading")
_jobs = {}
_lock = threading.Lock()
JOB_TTL = 3600


def _run(job, sid, question, data, history):
    try:
        job["msg"] = "AI đang phân tích"
        ans = engine.ask(sid, question, data, history,
                         on_wait=lambda n: job.update(msg=f"Đang chờ lượt GPU ({n} tác vụ phía trước)"))
        job.update(answer=ans, status="done")
        from core import context_bus

        context_bus.publish_standalone(
            tool="trading.analyze",
            module="trading",
            summary=f"Trading AI ({sid}): {question[:80]}",
            output_text=ans,
            owner_email=job.get("owner"),
            source_label="Trading AI",
        )
    except Exception as e:  # LLMError đã có thông điệp rõ ràng
        traceback.print_exc()
        job.update(status="error", error=str(e))


@bp.route("/status")
def status():
    return jsonify(engine.status())


@bp.route("/skills")
def skills():
    return jsonify({"skills": engine.catalog(), "categories": engine.CATEGORY_VI})


@bp.route("/ask", methods=["POST"])
def ask():
    cfg = settings.get()
    body = request.get_json(silent=True) or {}
    sid = str(body.get("skill") or "")
    question = str(body.get("question") or "").strip()
    data = str(body.get("data") or "")
    history = body.get("history") if isinstance(body.get("history"), list) else []
    if not engine.get_skill(sid):
        return jsonify({"error": "Chọn một skill hợp lệ"}), 400
    if len(question) < 3:
        return jsonify({"error": "Nhập câu hỏi / yêu cầu"}), 400
    if len(question) + len(data) > cfg["max_input_chars"]:
        return jsonify({"error": f"Nội dung quá dài (tối đa {cfg['max_input_chars']:,} ký tự)"}), 400
    st = engine.status()
    if not st["llm"]:
        return jsonify({"error": st["error"]}), 503
    owner = auth.current_user()["email"]
    now = time.time()
    with _lock:
        for k in [k for k, j in _jobs.items() if now - j["t"] > JOB_TTL]:
            _jobs.pop(k, None)
        max_jobs = cfg.get("max_jobs_per_user") or 0
        if max_jobs > 0 and sum(1 for j in _jobs.values() if j["owner"] == owner and j["status"] == "running") >= max_jobs:
            return jsonify({"error": "Bạn đang có tác vụ chạy, đợi xong rồi hỏi tiếp"}), 429
        jid = uuid.uuid4().hex[:12]
        job = _jobs[jid] = {"status": "running", "msg": "Đang chờ lượt", "t": now, "owner": owner, "skill": sid}
    threading.Thread(target=_run, args=(job, sid, question, data, history), daemon=True).start()
    return jsonify({"job": jid})


@bp.route("/jobs/<jid>")
def job_status(jid):
    job = _jobs.get(jid)
    if not job:
        return jsonify({"status": "error", "error": "Không thấy tác vụ (có thể server vừa khởi động lại)"})
    denied = auth.check_job_owner(job)
    if denied:
        return denied
    return jsonify({k: v for k, v in job.items() if k not in ("t", "owner")})


@bp.route("/parse-file", methods=["POST"])
def parse_file():
    """Parse uploaded .xlsx/.xls/.csv/.txt/.json market/portfolio file into a clean CSV/text table."""
    import csv as _csv
    import io as _io
    import json as _json
    import os as _os

    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify({"error": "Vui lòng chọn file .xlsx, .csv, .txt hoặc .json"}), 400

    filename = _os.path.basename(f.filename)
    ext = _os.path.splitext(filename)[1].lower()
    raw = f.read()
    if not raw:
        return jsonify({"error": "File tải lên bị trống"}), 400

    lines = []
    if ext in (".xlsx", ".xls"):
        try:
            import openpyxl

            wb = openpyxl.load_workbook(_io.BytesIO(raw), read_only=True, data_only=True)
            ws = wb.active
            for idx, row in enumerate(ws.iter_rows(values_only=True)):
                if idx >= 200:
                    break
                cells = [str(c if c is not None else "").replace("\n", " ").strip() for c in row]
                if any(cells):
                    lines.append(",".join(cells))
            wb.close()
        except Exception as e:
            return jsonify({"error": f"Không đọc được file Excel {filename}: {e}"}), 400
    elif ext in (".csv", ".tsv", ".txt"):
        txt = None
        for enc in ("utf-8-sig", "utf-16", "cp1258", "latin-1"):
            try:
                txt = raw.decode(enc)
                break
            except UnicodeError:
                continue
        txt = txt if txt is not None else raw.decode("utf-8", errors="ignore")
        if ext == ".csv":
            reader = _csv.reader(_io.StringIO(txt))
            for idx, row in enumerate(reader):
                if idx >= 200:
                    break
                if any(c.strip() for c in row):
                    lines.append(",".join(c.strip() for c in row))
        else:
            lines = [ln.rstrip() for ln in txt.splitlines()[:200] if ln.strip()]
    elif ext == ".json":
        try:
            obj = _json.loads(raw.decode("utf-8", errors="ignore"))
            if isinstance(obj, list) and obj and isinstance(obj[0], dict):
                cols = list(obj[0].keys())
                lines.append(",".join(str(c) for c in cols))
                for item in obj[:200]:
                    lines.append(",".join(str(item.get(c, "")) for c in cols))
            else:
                lines = [_json.dumps(obj, ensure_ascii=False, indent=2)[:12000]]
        except Exception as e:
            return jsonify({"error": f"JSON không hợp lệ: {e}"}), 400
    else:
        return jsonify({"error": f"Định dạng {ext} chưa hỗ trợ (dùng .xlsx, .csv, .txt, .json)"}), 400

    preview = "\n".join(lines)[:12000].strip()
    if not preview:
        return jsonify({"error": "Không tìm thấy dòng dữ liệu hợp lệ trong file"}), 400

    return jsonify({"ok": True, "filename": filename, "rows": len(lines), "preview_text": preview})


def init_app(app):
    app.register_blueprint(bp)
