"""Flask blueprint: /api/legal/*"""

import os
import threading
import uuid

from flask import Blueprint, jsonify, request

from . import engine

bp = Blueprint("legal", __name__, url_prefix="/api/legal")
_jobs = {}


def _guard():
    from core import auth

    if auth.is_admin():
        return None
    return jsonify({"error": "Chỉ admin mới nạp hoặc xoá văn bản luật"}), 403


@bp.route("/chat", methods=["POST"])
def chat():
    from core import auth, context_bus

    data = request.get_json(silent=True) or {}
    q = (data.get("question") or "").strip()
    if not q:
        return jsonify({"error": "Vui lòng nhập câu hỏi"}), 400
    ans = engine.answer(q[:2000], data.get("history") or [])
    if ans.get("answer"):
        u = auth.current_user()
        context_bus.publish_standalone(
            tool="legal.ask",
            module="legal",
            summary=f"Tra cứu pháp luật: {q[:90]}",
            output_text=ans["answer"],
            owner_email=(u or {}).get("email"),
            source_label="Legal RAG AI",
        )
    return jsonify(ans)


@bp.route("/review-doc", methods=["POST"])
def review_doc():
    """Upload a contract or document (.pdf, .docx, .txt, .md) or text for AI legal compliance & risk review."""
    from core import auth, context_bus

    doc_name = "văn bản"
    doc_text = ""
    question = ""
    history = []

    if request.files.get("file"):
        f = request.files["file"]
        doc_name = os.path.basename(f.filename or "document.txt")
        raw_bytes = f.read()
        if not raw_bytes:
            return jsonify({"error": "File đính kèm trống"}), 400
        try:
            doc_text = engine.extract_text(doc_name, raw_bytes)
        except Exception as e:
            return jsonify({"error": f"Không đọc được file {doc_name}: {e}"}), 400
        question = (request.form.get("question") or "").strip()
    else:
        data = request.get_json(silent=True) or {}
        doc_name = str(data.get("doc_name") or data.get("filename") or "văn bản").strip()
        doc_text = str(data.get("text") or "").strip()
        question = str(data.get("question") or "").strip()
        history = data.get("history") or []

    doc_text = doc_text.strip()
    if not doc_text:
        return jsonify({"error": "Không tìm thấy nội dung chữ trong tài liệu"}), 400

    task_q = question or (
        "Hãy rà soát tính hợp pháp, quyền và nghĩa vụ các bên, điều khoản bất lợi/rủi ro pháp lý "
        "và đề xuất chỉnh sửa theo pháp luật Việt Nam hiện hành."
    )
    combined_prompt = (
        f"[RÀ SOÁT TÀI LIỆU: {doc_name}]\n"
        f"Yêu cầu: {task_q}\n\n"
        f"NỘI DUNG TÀI LIỆU (trích):\n{doc_text[:9000]}"
    )
    ans = engine.answer(combined_prompt, history)
    if ans.get("answer"):
        u = auth.current_user()
        context_bus.publish_standalone(
            tool="legal.review_doc",
            module="legal",
            summary=f"Rà soát pháp lý {doc_name}: {task_q[:80]}",
            output_text=ans["answer"],
            owner_email=(u or {}).get("email"),
            orig_filename=doc_name,
            source_label="Legal RAG Review",
        )
    return jsonify({**ans, "doc_name": doc_name, "chars": len(doc_text)})


@bp.route("/status")
def status():
    from core import config as hubcfg
    from core import llm

    st = llm.status(hubcfg.model("legal"))
    return jsonify(
        {
            "laws": len(engine.list_laws()),
            "llm": st["ok"],
            "model": st["model"],
            "error": st.get("error"),
            "index": engine.index_status(),
        }
    )


@bp.route("/admin/login", methods=["POST"])
def admin_login():
    return _guard() or jsonify({"ok": True})


@bp.route("/admin/laws", methods=["GET"])
def admin_list():
    return _guard() or jsonify({"laws": engine.list_laws()})


def _run_job(job, name, filename, data):
    try:
        text = engine.extract_text(
            filename,
            data,
            lambda d, t: job.update(msg=f"Đang đọc trang {d}/{t}…", pct=d * 100 // t),
        )
        if not text.strip():
            raise ValueError("Không đọc được chữ nào từ file")
        doc = engine.add_law(name, text)
        job.update(msg="Đang tạo chỉ mục vector…", pct=90)
        idx = engine.get_index(rebuild=True)
        job.update(
            status="done",
            pct=100,
            articles=len(doc["chunks"]),
            warnings=doc["quality"]["warnings"],
            vectors=idx.vecs is not None,
        )
    except ImportError as e:
        job.update(status="error", error=f"Thiếu thư viện đọc file: {e.name}")
    except Exception as e:
        job.update(status="error", error=str(e))


@bp.route("/admin/laws", methods=["POST"])
def admin_add():
    if (g := _guard()) is not None:
        return g
    name = (request.form.get("name") or "").strip()
    text = request.form.get("text") or ""
    f = request.files.get("file")
    if f:  # file có thể là PDF scan cần OCR lâu → chạy nền, client poll
        name = name or os.path.splitext(f.filename)[0]
        job = {"status": "running", "pct": 0, "msg": "Đang xử lý file…"}
        jid = uuid.uuid4().hex[:8]
        _jobs[jid] = job
        threading.Thread(
            target=_run_job, args=(job, name, f.filename, f.read()), daemon=True
        ).start()
        return jsonify({"ok": True, "job": jid})
    try:
        if not name or not text.strip():
            return (
                jsonify({"error": "Cần tên luật và nội dung (dán text hoặc tải file)"}),
                400,
            )
        doc = engine.add_law(name, text)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    idx = engine.get_index(rebuild=True)
    return jsonify(
        {
            "ok": True,
            "articles": len(doc["chunks"]),
            "warnings": doc["quality"]["warnings"],
            "vectors": idx.vecs is not None,
        }
    )


@bp.route("/admin/jobs/<jid>")
def admin_job(jid):
    if (g := _guard()) is not None:
        return g
    return jsonify(_jobs.get(jid) or {"status": "error", "error": "Không thấy tác vụ"})


@bp.route("/admin/reindex", methods=["POST"])
def admin_reindex():
    if (g := _guard()) is not None:
        return g
    try:
        return jsonify({"ok": True, **engine.reindex()})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@bp.route("/admin/laws/<doc_id>", methods=["DELETE"])
def admin_delete(doc_id):
    if (g := _guard()) is not None:
        return g
    return jsonify({"ok": engine.delete_law(doc_id)})
