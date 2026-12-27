"""Trạng thái tác vụ (có kiểm tra chủ sở hữu) + xuất file bóc băng."""

import json
import time

from flask import Blueprint, Response, jsonify, request, stream_with_context

from core import auth
from core.jobs import jobs

bp = Blueprint("jobs", __name__)


# ── API: Job Status & SSE Stream ─────────────────────────────
@bp.route("/api/job/<job_id>")
def api_job(job_id):
    if job_id not in jobs:
        return jsonify({"error": "Tác vụ không tồn tại"}), 404
    denied = auth.check_job_owner(jobs[job_id])
    if denied:
        return denied
    return jsonify({k: v for k, v in jobs[job_id].items() if k != "owner"})


@bp.route("/api/job/<job_id>/cancel", methods=["POST"])
def api_job_cancel(job_id):
    if job_id not in jobs:
        return jsonify({"error": "Tác vụ không tồn tại"}), 404
    denied = auth.check_job_owner(jobs[job_id])
    if denied:
        return denied
    from core import jobs as _jobs

    return jsonify({"ok": _jobs.cancel(job_id), "status": jobs[job_id].get("status")})


@bp.route("/api/job/<job_id>/stream")
def api_job_stream(job_id):
    if job_id in jobs:
        denied = auth.check_job_owner(jobs[job_id])
        if denied:
            return denied

    def generate():
        # Giới hạn 2 phút/kết nối: client mất mạng mà không đóng thì luồng vẫn được trả lại;
        # EventSource phía trình duyệt tự nối lại (jobTracker.verifyAndStreamJob).
        deadline = time.monotonic() + 120
        while time.monotonic() < deadline:
            if job_id not in jobs:
                yield f'data: {json.dumps({"error": "Tác vụ không tìm thấy"})}\n\n'
                break
            job = jobs[job_id]
            pub = {k: v for k, v in job.items() if k != "owner"}
            yield f"data: {json.dumps(pub)}\n\n"
            if job["status"] in ("completed", "failed"):
                break
            time.sleep(0.4)

    return Response(stream_with_context(generate()), mimetype="text/event-stream")


# ── API: Export ───────────────────────────────────────────────
@bp.route("/api/export/<fmt>", methods=["POST"])
def api_export(fmt):
    data = request.json or {}
    result = data.get("result", {})
    text = result.get("text", "")
    segments = result.get("segments", [])

    def srt_time(s):
        m, sc = divmod(int(s), 60)
        h, m = divmod(m, 60)
        ms = int((s % 1) * 1000)
        return f"{h:02d}:{m:02d}:{sc:02d},{ms:03d}"

    def vtt_time(s):
        m, sc = divmod(int(s), 60)
        h, m = divmod(m, 60)
        ms = int((s % 1) * 1000)
        return f"{h:02d}:{m:02d}:{sc:02d}.{ms:03d}"

    if fmt == "txt":
        content, mime, name = text, "text/plain", "transcription.txt"
    elif fmt == "srt":
        lines = [
            f'{i}\n{srt_time(s["start"])} --> {srt_time(s["end"])}\n{s["text"]}\n'
            for i, s in enumerate(segments, 1)
        ]
        content, mime, name = "\n".join(lines), "text/plain", "transcription.srt"
    elif fmt == "vtt":
        lines = ["WEBVTT\n"] + [
            f'{vtt_time(s["start"])} --> {vtt_time(s["end"])}\n{s["text"]}\n'
            for s in segments
        ]
        content, mime, name = "\n".join(lines), "text/vtt", "transcription.vtt"
    elif fmt == "docx":
        import io as _io
        import re as _re

        import docx

        doc = docx.Document()
        doc.add_heading(str(data.get("title") or "Bản bóc băng & Biên bản Whisper AI"), level=0)
        summary_md = str(data.get("summary") or result.get("ai_summary") or "").strip()
        if summary_md:
            doc.add_heading("Tóm tắt & Điểm chính (AI)", level=1)
            for ln in summary_md.splitlines():
                s_ln = ln.strip()
                if not s_ln:
                    continue
                if s_ln.startswith(("- ", "* ", "• ")):
                    doc.add_paragraph(s_ln[2:].replace("**", ""), style="List Bullet")
                else:
                    doc.add_paragraph(s_ln.lstrip("# ").replace("**", ""))

        body_text = str(data.get("content") or text or "").strip()
        if segments:
            doc.add_heading("Nội dung chi tiết theo mốc thời gian", level=1)
            for s in segments:
                p = doc.add_paragraph()
                r_ts = p.add_run(f"[{vtt_time(s.get('start', 0))[:8]} → {vtt_time(s.get('end', 0))[:8]}] ")
                r_ts.bold = True
                p.add_run(str(s.get("text") or "").strip())
        elif body_text:
            if summary_md:
                doc.add_heading("Nội dung chi tiết", level=1)
            for para in body_text.splitlines():
                s_ln = para.strip()
                if not s_ln:
                    continue
                if s_ln.startswith("### "):
                    doc.add_heading(s_ln[4:].replace("**", ""), level=3)
                elif s_ln.startswith("## "):
                    doc.add_heading(s_ln[3:].replace("**", ""), level=2)
                elif s_ln.startswith("# "):
                    doc.add_heading(s_ln[2:].replace("**", ""), level=1)
                elif s_ln.startswith(("- ", "* ", "• ")):
                    doc.add_paragraph(s_ln[2:].replace("**", ""), style="List Bullet")
                else:
                    doc.add_paragraph(s_ln.replace("**", ""))

        raw_fname = str(data.get("filename") or "transcription.docx").strip()
        safe_fname = _re.sub(r"[^A-Za-z0-9._-]+", "_", raw_fname) or "document.docx"
        if not safe_fname.lower().endswith(".docx"):
            safe_fname += ".docx"
        buf = _io.BytesIO()
        doc.save(buf)
        return Response(
            buf.getvalue(),
            mimetype="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{safe_fname}"'},
        )
    else:
        return jsonify({"error": f"Unsupported format: {fmt}"}), 400

    return Response(
        content,
        mimetype=mime,
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )
