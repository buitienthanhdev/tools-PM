"""Flask blueprint /api/worldview/*. core.auth._guard đã yêu cầu đăng nhập + quyền công cụ "worldview".

POST /ask {question}                       → job mới: lập truy vấn → thu thập 30 ngày → AI viết góc nhìn
POST /ask {question, followup: <job>, history} → hỏi tiếp trên bằng chứng của job cũ (không cào lại)
GET  /jobs/<id>                            → trạng thái / kết quả
"""

import threading
import time
import traceback
import uuid

from flask import Blueprint, jsonify, request

from core import auth

from . import engine, settings

bp = Blueprint("worldview", __name__, url_prefix="/api/worldview")
_jobs = {}
_lock = threading.Lock()
JOB_TTL = 6 * 3600
PUBLIC = ("status", "msg", "error", "answer", "title", "sources", "footer", "coverage", "query", "stage")


def _wait(job):
    return lambda n: job.update(msg=f"Đang chờ lượt GPU ({n} tác vụ phía trước)")


def _run_new(job, question):
    cfg = settings.get()
    try:
        job.update(stage=1, msg="Đang hiểu vấn đề của bạn")
        q = engine.plan(question, cfg)
        job.update(query=q, title=q["title_vi"], stage=2,
                   msg="Đang đọc thế giới 30 ngày qua (Reddit, Hacker News, Polymarket, báo chí, Lemmy)")
        ev = engine.gather(q, cfg)
        evidence = engine.evidence_text(ev, cfg["max_evidence_chars"])
        sources, footer = engine.sources_of(ev)
        refs = engine.ref_map(ev)
        job.update(evidence=evidence, refs=refs, sources=sources, footer=footer, coverage=ev["errors"], stage=3,
                   msg="AI đang viết góc nhìn cho bạn")
        ans = engine.synthesize(question, evidence, on_wait=_wait(job), cfg=cfg, refs=refs)
        job.update(answer=ans, status="done", stage=4)
        from core import context_bus

        context_bus.publish_standalone(
            tool="worldview.briefing",
            module="worldview",
            summary=f"5 phút thế giới: {job.get('title') or question[:70]}",
            output_text=ans,
            owner_email=job.get("owner"),
            source_label="5 Phút Chuyện Thế Giới",
        )
    except Exception as e:  # LLMError đã có thông điệp rõ ràng
        traceback.print_exc()
        job.update(status="error", error=str(e))


def _run_followup(job, question, evidence, history, refs):
    try:
        job.update(stage=3, msg="AI đang trả lời")
        ans = engine.synthesize(question, evidence, history, on_wait=_wait(job), refs=refs)
        job.update(answer=ans, status="done", stage=4)
        from core import context_bus

        context_bus.publish_standalone(
            tool="worldview.followup",
            module="worldview",
            summary=f"Hỏi sâu Thế giới: {question[:70]}",
            output_text=ans,
            owner_email=job.get("owner"),
            source_label="5 Phút Chuyện Thế Giới",
        )
    except Exception as e:
        traceback.print_exc()
        job.update(status="error", error=str(e))


@bp.route("/status")
def status():
    return jsonify(engine.status())


@bp.route("/ask", methods=["POST"])
def ask():
    cfg = settings.get()
    body = request.get_json(silent=True) or {}
    question = str(body.get("question") or "").strip()
    if len(question) < 5:
        return jsonify({"error": "Hãy viết vấn đề của bạn (ít nhất vài chữ)"}), 400
    if len(question) > cfg["max_input_chars"]:
        return jsonify({"error": f"Vấn đề quá dài (tối đa {cfg['max_input_chars']:,} ký tự)"}), 400
    owner = auth.current_user()["email"]
    parent = None
    if body.get("followup"):
        parent = _jobs.get(str(body["followup"]))
        if not parent or parent.get("status") != "done":
            return jsonify({"error": "Không còn bài đọc gốc (có thể máy chủ vừa khởi động lại) — hãy hỏi mới"}), 400
    st = engine.status()
    if not st["llm"]:
        return jsonify({"error": st["error"]}), 503
    now = time.time()
    with _lock:
        for k in [k for k, j in _jobs.items() if now - j["t"] > JOB_TTL]:
            _jobs.pop(k, None)
        max_jobs = cfg.get("max_jobs_per_user") or 0
        if max_jobs > 0 and sum(1 for j in _jobs.values() if j["owner"] == owner and j["status"] == "running") >= max_jobs:
            return jsonify({"error": "Bạn đang có một bài đọc đang chạy, đợi xong rồi hỏi tiếp"}), 429
        jid = uuid.uuid4().hex[:12]
        job = _jobs[jid] = {"status": "running", "msg": "Đang chờ lượt", "t": now, "owner": owner, "stage": 0}
    if parent:
        history = body.get("history") if isinstance(body.get("history"), list) else []
        job.update(evidence=parent["evidence"], refs=parent.get("refs"), title=parent.get("title"),
                   sources=parent.get("sources"), footer=parent.get("footer"), coverage=parent.get("coverage"))
        threading.Thread(target=_run_followup, args=(job, question, parent["evidence"], history, parent.get("refs")),
                         daemon=True).start()
    else:
        threading.Thread(target=_run_new, args=(job, question), daemon=True).start()
    return jsonify({"job": jid})


@bp.route("/jobs/<jid>")
def job_status(jid):
    job = _jobs.get(jid)
    if not job:
        return jsonify({"status": "error", "error": "Không thấy tác vụ (có thể server vừa khởi động lại)"})
    denied = auth.check_job_owner(job)
    if denied:
        return denied
    return jsonify({k: job[k] for k in PUBLIC if k in job})


def init_app(app):
    app.register_blueprint(bp)
