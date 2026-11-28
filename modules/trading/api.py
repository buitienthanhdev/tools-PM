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
        job.update(answer=engine.ask(sid, question, data, history,
                                     on_wait=lambda n: job.update(msg=f"Đang chờ lượt GPU ({n} tác vụ phía trước)")),
                   status="done")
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
        if sum(1 for j in _jobs.values() if j["owner"] == owner and j["status"] == "running") >= cfg["max_jobs_per_user"]:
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


def init_app(app):
    app.register_blueprint(bp)
