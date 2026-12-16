"""GenReport: AI viết báo cáo tiến độ + xuất Word."""

import threading
import traceback

from flask import Blueprint, jsonify, request

from core.jobs import jobs, new_job

bp = Blueprint("genreport", __name__)


def worker_genreport(job_id, form_data):
    jobs[job_id].update(
        {
            "status": "processing",
            "progress": 15,
            "message": "[1/3] Đang nạp dữ liệu & khởi tạo AI local...",
        }
    )
    try:
        import genreport_service

        jobs[job_id].update(
            {
                "progress": 40,
                "message": "[2/3] AI local đang tổng hợp suy luận kỹ thuật chuyên sâu...",
            }
        )

        res = genreport_service.generate_word_report(form_data)

        jobs[job_id].update(
            {
                "progress": 90,
                "message": "[3/3] Đang đóng gói & map dữ liệu vào mẫu Word chuẩn (.docx)...",
            }
        )

        jobs[job_id].update(
            {
                "status": "completed",
                "progress": 100,
                "message": "🎉 Đã tạo báo cáo tiến độ kỹ thuật & file Word thành công!",
                "result": res,
            }
        )
        from core import context_bus

        context_bus.publish_standalone(
            tool="genreport.generate",
            module="genreport",
            summary=f"GenReport đã tạo báo cáo tiến độ ({res.get('filename', 'report.docx')})",
            output_text=res.get("general_summary") or "",
            owner_email=jobs[job_id].get("owner"),
            stored_filename=res.get("filename"),
            orig_filename=res.get("filename"),
            source_label="GenReport AI",
        )
    except Exception as e:
        jobs[job_id].update(
            {
                "status": "failed",
                "progress": 0,
                "message": f"Lỗi tạo báo cáo: {e}",
                "error": traceback.format_exc(),
            }
        )


# ── API: GenReport Generate ──────────────────────────────────
@bp.route("/api/genreport/generate", methods=["POST"])
def api_genreport_generate():
    try:
        data = request.get_json(force=True, silent=True)
        if not data:
            data = request.form.to_dict()

        if not data:
            return jsonify({"error": "Dữ liệu báo cáo không hợp lệ"}), 400

        job_id = new_job("Khởi tạo tác vụ GenReport...")
        threading.Thread(
            target=worker_genreport, args=(job_id, data), daemon=True
        ).start()
        return jsonify({"job_id": job_id, "status": "queued"})
    except Exception as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/api/genreport/parse-notes", methods=["POST"])
def api_genreport_parse_notes():
    """Distribute free-form notes / meeting transcript / project tasks across 6 weekdays (Mon..Sat)."""
    import re

    from core import config as hubcfg
    from core import llm

    data = request.get_json(silent=True) or {}
    notes = str(data.get("notes") or "").strip()
    if len(notes) < 5:
        return jsonify({"error": "Vui lòng nhập ghi chú công việc cần phân bổ."}), 400

    days = None
    try:
        model = llm.resolve_model(hubcfg.model("genreport"))
        st = llm.status(model)
        if st.get("ok"):
            parsed = llm.chat_json(
                model,
                [
                    {
                        "role": "system",
                        "content": (
                            "Phân bổ danh sách ghi chú công việc sau vào 6 ngày làm việc trong tuần (day_idx từ 1=Thứ 2 đến 6=Thứ 7). "
                            'Trả về DUY NHẤT JSON dạng: {"days": [{"day_idx": 1, "subtasks": [{"content": "...", "progress": "100%"}]}, ...]}. '
                            "Viết lại câu chữ gọn gàng, chuyên nghiệp, giữ đúng sự thật trong ghi chú."
                        ),
                    },
                    {"role": "user", "content": notes[:8000]},
                ],
                temperature=0.2,
                timeout=60,
                name="genreport-parse",
                retries=0,
            )
            if isinstance(parsed, dict) and isinstance(parsed.get("days"), list):
                days = parsed["days"]
    except Exception:
        days = None

    if not days:
        # Deterministic fast distribution across 6 days when LLM is offline/busy
        raw_items = [
            re.sub(r"^[-*•\d.)+\[\]xX\s]+", "", ln).strip()
            for ln in notes.splitlines()
            if len(re.sub(r"^[-*•\d.)+\[\]xX\s]+", "", ln).strip()) >= 3
        ]
        if not raw_items:
            raw_items = [notes]
        buckets = {i: [] for i in range(1, 7)}
        for idx, item in enumerate(raw_items):
            d_idx = (idx % 6) + 1
            pct_m = re.search(r"(\d{1,3}%)", item)
            pct = pct_m.group(1) if pct_m else "100%"
            buckets[d_idx].append({"content": item[:300], "progress": pct})
        days = [{"day_idx": i, "subtasks": buckets[i] or [{"content": "", "progress": "100%"}]} for i in range(1, 7)]

    return jsonify({"ok": True, "days": days})
