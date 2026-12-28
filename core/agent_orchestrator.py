"""ZEROXAI Multi-Round ReAct & Parallel Agent Orchestrator (Plan -> Act -> Observe -> Reflect -> Synthesize).

Combines:
- Neural Cross-Tool Context Bus (core/context_bus.py)
- Pluggable Composite Skill Packs (core/skills_loader.py)
- Project Vector RAG Knowledge Base (core/project_rag.py)
- Relevance-Ranked Long-Term User Memory (core/memory_store.py)
- Self-Healing & Cross-Linking Tool Registry (core/tool_registry.py)
- Parallel Multi-Agent Execution + Iterative Multi-Round ReAct Reflection + Native Vision Streaming
"""

import json
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from flask import current_app

from core import (
    auth,
    brain,
    context_bus,
    data_analyst,
    experts,
    goals,
    knowledge,
    llm,
    memory_store,
    project_rag,
    reach,
    recipes,
    skills_loader,
    tool_registry,
)
from core.jobs import UPLOAD_DIR

LEGAL_KEYWORDS = (
    "đúng luật", "trái luật", "pháp luật", "bộ luật", "nghị định", "thông tư",
    "lương ot", "tăng ca", "làm thêm giờ", "hợp đồng lao động", "thử việc",
    "bảo hiểm xã hội", "nghỉ việc", "sa thải", "phạt nguội", "mức phạt",
    "rà soát hợp đồng", "vi phạm pháp luật", "điều khoản",
)

VOICE_SUFFIX_KEYWORDS = (
    "rồi đọc thành giọng nói", "và đọc thành giọng nói", "kèm file âm thanh",
    "kèm giọng đọc", "xuất âm thanh", "chuyển kết quả thành giọng nói",
)


def _maybe_append_exports(steps: list, p: str, default_word_title: str = "Báo cáo tổng hợp ZEROXAI") -> list:
    """Automatically append Word / Excel / Voice export steps when requested in natural language."""
    existing = {s["tool"] for s in steps}
    if any(k in p for k in ("báo cáo tiến độ", "genreport")) and "genreport.generate" not in existing:
        steps.append({"tool": "genreport.generate", "args": {"raw_text": "$last_output"}})
    elif any(k in p for k in ("xuất word", "file word", ".docx", "tạo word", "báo cáo word")) and "doc.create_word" not in existing:
        steps.append({"tool": "doc.create_word", "args": {"title": default_word_title, "content": "$last_output"}})

    if any(k in p for k in ("xuất excel", "file excel", ".xlsx", "tạo excel", "bảng tính excel")) and "doc.create_excel" not in existing:
        steps.append({"tool": "doc.create_excel", "args": {"title": "Bang_tong_hop_ZEROXAI"}})

    if any(k in p for k in VOICE_SUFFIX_KEYWORDS) and "voxcpm.speak" not in existing:
        steps.append({"tool": "voxcpm.speak", "args": {"text": "$last_output"}})
    return steps


_SCHED_EXPLICIT = re.compile(
    r"đặt lịch|lên lịch|hẹn giờ|hẹn lịch|tạo lịch tự động|tác vụ định kỳ|chạy định kỳ|tự động (?:mỗi|hằng|hàng)|"
    r"nhắc (?:tôi|mình).*(?:mỗi|hằng|hàng) (?:sáng|trưa|chiều|tối|ngày)|(?:mỗi|hằng|hàng) (?:sáng|trưa|chiều|tối|ngày).*nhắc (?:tôi|mình)")
_WD = r"(?:thứ\s*(?:hai|ba|tư|năm|sáu|bảy|[2-7])|chủ\s*nhật)"
_WDS = _WD + r"(?:\s*(?:và|,)\s*" + _WD + r")*"
# Thứ/ngày trong tháng chỉ tính là lịch khi có "mỗi/hằng/hàng" ("thứ 2 kiểm tra file giúp tôi" là việc một lần)
_SCHED_LEAD = re.compile(
    r"^(?:hãy\s+|nhờ\s+|bạn\s+)?(?:nhắc\s+(?:tôi|mình)\s+)?(?:vào\s+)?"
    r"(?:(?:mỗi|hằng|hàng)\s+(?:sáng|trưa|chiều|tối|đêm|ngày|giờ|tiếng|tuần|tháng)|(?:mỗi|cứ)\s+\d+\s*(?:phút|giờ|tiếng)"
    r"|mỗi\s+" + _WDS + r"|" + _WDS + r"\s+(?:hằng|hàng|mỗi)\s+tuần|ngày\s*\d{1,2}\s+(?:hằng|hàng|mỗi)\s+tháng"
    r"|(?:đầu|cuối)\s+(?:mỗi|hằng|hàng)\s+tháng|mỗi\s+cuối\s+tuần)"
    r"(?:\s+(?:lúc|vào)?\s*\d{1,2}\s*(?:h|giờ|:)\s*\d{0,2}(?:\s*phút)?)?\s*(?:sáng|trưa|chiều|tối)?\s*,?\s*"
    r"(?:hãy\s+|bạn\s+|zeroxai\s+|thì\s+)?(?:nhắc|tóm tắt|gửi|báo cáo|kiểm tra|tổng hợp|cập nhật|tìm|theo dõi|phân tích|đọc|viết|lấy|xem|tra|soạn|lập|thống kê|check|gợi ý|tổng kết)")


def _is_schedule_request(p: str) -> bool:
    if re.search(r"lịch (học|thi|làm việc|họp|trình|sử)|thời khóa biểu|lịch âm|lịch dương", p):
        return False
    return bool(_SCHED_EXPLICIT.search(p) or _SCHED_LEAD.search(p.strip()))


_WATCH_ALERT = re.compile(r"(?:báo|thông báo|nhắc|ping)\s+(?:cho\s+)?(?:tôi|mình|em)\s+(?:ngay\s+)?(?:khi|nếu|lúc|mỗi khi)\s+(?:nào\s+)?"
                          r"(?:có|giá|tỷ giá|tỉ giá|trang|repo|kênh|video|bài|nó|.{0,40}?(?:vượt|xuống dưới|dưới|trên|thay đổi|cập nhật|mới))")
_WATCH_LEAD = re.compile(r"^(?:hãy\s+|giúp\s+(?:tôi|mình)\s+|nhờ\s+bạn\s+)?(?:theo dõi|canh|giám sát)\s+(?:giúp\s+)?"
                         r"(?:(?:trang|link|giá|tỷ giá|tin|kênh|repo)\b|https?://)")


def _is_watch_request(p: str) -> bool:
    return bool(_WATCH_ALERT.search(p) or _WATCH_LEAD.search(p.strip()))


_WATCH_OPS = (("delete", r"(xoá|xóa|huỷ|hủy|bỏ)"), ("pause", r"(tạm dừng|tạm ngưng|dừng|ngừng|tắt)"),
              ("resume", r"(bật lại|tiếp tục|mở lại)"), ("list", r"(danh sách|liệt kê|xem|có những)"))


def _watch_op_intent(p: str):
    """'xoá theo dõi VinFast' → ('delete', 'VinFast'); None nếu không phải câu quản lý mục theo dõi."""
    for op, verb in _WATCH_OPS:
        m = re.search(verb + r"\s+(?:các\s+|những\s+)?(?:mục\s+)?theo dõi\b[\s:]*(.*)$", p, flags=re.I)
        if m:
            return op, m.group(m.lastindex).strip(" .\"'“”")
    return None


def _arena_autoplay_intent(p: str):
    """True = nhờ đánh cờ hộ ở Đấu trường, False = thôi đánh hộ, None = không phải câu này."""
    if not re.search(r"(đánh|chơi)( cờ( caro)?| caro)? (hộ|giùm|giúp|thay)|thay (tôi|mình|em|tao|tớ) (đánh|chơi)", p):
        return None
    if re.search(r"thôi|dừng|ngừng|tắt|huỷ|hủy|đừng|không cần|tự đánh|tự chơi", p):
        return False
    if not re.search(r"cờ|caro|đấu trường|world cup|arena|giải đấu|trận", p):
        return None
    return True


_DATA_CUES = re.compile(r"phân tích|thống kê|tổng hợp|biểu đồ|vẽ|tính|bao nhiêu|trung bình|tỷ lệ|tỉ lệ|xu hướng|so sánh|top \d|"
                        r"lọc|đếm|doanh thu|chi phí|lợi nhuận|theo (tháng|quý|năm|vùng|khu vực|nhóm|sản phẩm)|dashboard")


def _detect_fast_plan(prompt: str, attachments: list, ctx: dict):
    """Fast deterministic planner for single, composite chained, or parallel multi-tool workflows."""
    p = (prompt or "").lower().strip()
    user = ctx.get("user")
    features = current_app.config.get("FEATURES", {})

    # 1. Explicit URL fetch (+ optional Legal / Excel / Word / Voice chaining!)
    url_m = re.search(r"https?://[^\s<>\"']+", prompt or "")
    # 1'. Link YouTube/GitHub/Hacker News/mạng xã hội: đọc theo đúng loại nguồn (lời thoại video, README, bình luận)
    if url_m and reach.is_special_url(url_m.group(0)):
        rest = p.replace(url_m.group(0).lower(), "").strip()
        if len(rest) < 4 or any(k in p for k in ("đọc", "tóm tắt", "phân tích", "trích xuất", "xem", "nói gì", "nói về", "nội dung",
                                                     "video", "repo", "issue", "giải thích", "review", "đánh giá", "ý chính", "dịch")):
            steps = [{"tool": "reach.read", "args": {"url": url_m.group(0)}}]
            return _maybe_append_exports(steps, p, "Tóm tắt nội dung")
    if url_m and any(k in p for k in ("đọc", "tóm tắt", "phân tích", "trích xuất", "xem trang", "link", "url", "web", "đối chiếu")):
        steps = [{"tool": "web.fetch_page", "args": {"url": url_m.group(0)}}]
        if any(k in p for k in LEGAL_KEYWORDS):
            steps.append({"tool": "legal.ask", "args": {"question": prompt}})
        return _maybe_append_exports(steps, p, "Tóm tắt & Phân tích trang web")

    # 1a00. Nhờ đánh cờ caro hộ ở Đấu trường ("đánh cờ hộ tôi", "thôi đánh hộ")
    if not attachments:
        autoplay = _arena_autoplay_intent(p)
        if autoplay is not None:
            return [{"tool": "games.arena_autoplay", "args": {"on": autoplay}}]

    # 1a01. Bản tin tổng hợp: xem ngay / bật–tắt bản tin mỗi sáng (đứng trước hẹn lịch vì câu hay có "mỗi sáng")
    if not attachments and re.search(r"\bbản tin\b", p) and not re.search(r"viết|soạn|mẫu|cách làm", p):
        return [{"tool": "briefing.manage", "args": {"request": prompt}}]

    # 1a014. Mục tiêu dài hạn: "mục tiêu: … trước 1/3", "tiến độ mục tiêu", "xong bước 2", "làm bước tiếp theo của mục tiêu"
    if not attachments:
        g_op = goals.intent(prompt)
        if g_op:
            return [{"tool": "goal.manage", "args": {"request": prompt, "operation": g_op[0], **g_op[1]}}]

    # 1a015. Kho tài liệu riêng: "trong tài liệu của tôi …", "file nào nói về …", "ghi chú: …", "kho tài liệu của tôi có gì"
    if not attachments:
        kb_op = knowledge.intent(prompt)
        if kb_op:
            return [{"tool": "kb.ask", "args": {"question": prompt, "operation": kb_op}}]

    # 1a02. Quản lý mục theo dõi bằng lời ("xoá theo dõi VinFast" — xoá là thao tác L2, sẽ chờ người dùng duyệt)
    if not attachments:
        wop = _watch_op_intent((prompt or "").strip())  # giữ hoa/thường của tên mục
        if wop:
            return [{"tool": "watch.manage", "args": {"operation": wop[0], "name": wop[1], "request": prompt}}]

    # 1a0. Giao việc theo dõi lâu dài ("báo tôi khi có tin mới về X", "theo dõi https://… báo khi trên 160 triệu")
    if not attachments and _is_watch_request(p):
        return [{"tool": "watch.manage", "args": {"request": prompt}}]

    # 1a. Hẹn lịch tác vụ định kỳ ("mỗi sáng 8h tóm tắt giá vàng") — đứng trước tìm web vì câu hẹn hay chứa "tin tức/giá".
    # Chặt tay: tạo nhầm lịch tốn GPU mỗi ngày, còn "mỗi ngày tôi uống 2 lít nước…" không phải câu hẹn.
    if not attachments and _is_schedule_request(p):
        return [{"tool": "automation.schedule", "args": {"request": prompt}}]

    # 1a'. Nhớ lại hội thoại cũ (nhầm cũng rẻ: chỉ là tìm từ khoá trong lịch sử, câu trả lời vẫn được tổng hợp)
    if not attachments and (
        re.search(r"cuộc trò chuyện (trước|cũ)|nhắc lại (những gì|nội dung|chuyện)", p)
        or (re.search(r"lần trước|hôm qua|hôm trước|tuần trước|trước đây|lúc trước|hồi trước|đã|từng", p)
            and re.search(r"(mình|tôi|bạn|chúng ta)\s+(đã\s+|từng\s+|có\s+)?(hỏi|bàn|trao đổi|nhắc|nói chuyện|trả lời|gợi ý|tư vấn)", p))
    ):
        return [{"tool": "memory.recall_chats", "args": {"query": prompt}}]

    # 1b. Deep Research nhiều nguồn có trích dẫn (không áp dụng khi đang hỏi về tệp đính kèm)
    research_kw = ("nghiên cứu", "tìm hiểu sâu", "tìm hiểu kỹ", "deep research", "tổng hợp nhiều nguồn",
                   "tổng hợp từ nhiều nguồn", "phân tích chuyên sâu", "so sánh chi tiết", "báo cáo thị trường")
    if not attachments and any(k in p for k in research_kw):
        return _maybe_append_exports([{"tool": "research.deep", "args": {"question": prompt}}], p, f"Báo cáo nghiên cứu: {prompt[:60]}")

    # 1c. Tìm theo nền tảng: YouTube / GitHub / Hacker News / báo Việt Nam (RSS + Google Tin tức)
    if not attachments:
        plat = reach.detect_platform_search(prompt)
        if plat:
            platform, query = plat
            steps = [{"tool": "reach.search", "args": {"platform": platform, "query": query, "max_results": 8 if platform == "news" else 6}}]
            return _maybe_append_exports(steps, p, f"Tổng hợp: {prompt[:60]}")

    # 2. Real Web Search (+ optional Excel / Word / Voice chaining)
    web_search_kw = (
        "tìm trên mạng", "tìm kiếm web", "tìm kiếm trên mạng", "tra google", "search web",
        "tìm google", "tin tức mới nhất", "hôm nay giá", "giá hôm nay", "tỷ giá hôm nay",
        "thời tiết hôm nay", "cập nhật mới nhất về",
    )
    if any(k in p for k in web_search_kw) or re.search(r"\b(?:giá|tỷ giá)\s+(?:\S+\s+){1,3}(?:hôm nay|bây giờ|hiện nay|mới nhất)", p):
        steps = [{"tool": "web.search", "args": {"query": prompt, "max_results": 5}}]
        return _maybe_append_exports(steps, p, f"Tổng hợp: {prompt[:60]}")

    # 3. Video FPS / Enhance
    if any(k in p for k in ("khung hình", "fps", "hz", "frame interpolation", "nâng cấp video", "làm nét video", "xử lý video", "upscale video")):
        fps_m = re.search(r"(\d{2,3})\s*(?:fps|hz)", p)
        target_fps = int(fps_m.group(1)) if fps_m else None
        scale = 2 if any(k in p for k in ("2x", "upscale", "nét", "4k")) else 1
        return [{"tool": "video.enhance", "args": {"target_fps": target_fps, "scale": scale}}]

    parallel_steps = []

    # 4. Image Pipeline (Ordered Multi-Step Enhance OR Vision Inspect / Invoice -> Excel)
    has_img = tool_registry._resolve_file_from_ctx(ctx, kind="image")
    img_ops = []
    if any(k in p for k in ("tách nền", "xóa nền", "xoá nền", "remove background", "remove bg", "bỏ nền", "cắt nền")):
        img_ops.append(("background", "4x"))
    if any(k in p for k in ("khử nhiễu", "giảm nhiễu", "bớt nhiễu", "hết nhiễu", "denoise")):
        img_ops.append(("denoise", "4x"))
    if any(k in p for k in ("khử mờ", "hết mờ", "bớt mờ", "deblur")):
        img_ops.append(("deblur", "4x"))
    if any(k in p for k in ("tô màu", "phục chế màu", "lên màu", "colorize", "ảnh đen trắng")):
        img_ops.append(("colorize", "4x"))
    if any(k in p for k in ("phục hồi khuôn mặt", "phục hồi mặt", "làm đẹp mặt", "nét mặt", "face restore")):
        img_ops.append(("face_restore", "4x"))

    upscale_kw = (
        "upscale", "phóng to", "làm nét", "tăng nét", "nét hơn", "độ nét", "sắc nét",
        "rõ nét", "rõ hơn", "nâng cấp ảnh", "tăng độ phân giải", "nâng độ phân giải",
        "cải thiện ảnh", "cải thiện chất lượng", "chất lượng cao", "lên 4k", "lên hd",
        "sharpen", "enhance", "super resolution",
    )
    natural_sharpen = bool(has_img) and (
        ("nét" in p)
        or ("mờ" in p and any(v in p for v in ("làm", "giúp", "dùm", "giùm", "sửa", "xử lý", "nâng", "cải thiện", "rõ")))
        or ("rõ" in p and any(v in p for v in ("làm", "ảnh", "hình", "giúp", "dùm", "giùm")))
    )
    if any(k in p for k in upscale_kw) or natural_sharpen:
        scale = "2x" if ("2x" in p or "x2" in p) else "4x"
        img_ops.append(("upscale", scale))

    if img_ops and has_img and auth.can(user, "image"):
        for idx, (op, sc) in enumerate(img_ops):
            a = {"operation": op, "scale": sc}
            if idx > 0:
                a["file_id"] = "$last_artifact"
            parallel_steps.append({"tool": "image.process", "args": a})
    elif has_img and (attachments or any(k in p for k in ("ảnh", "hình", "hóa đơn", "hoá đơn", "chứng từ", "biên lai", "ocr"))):
        if any(k in p for k in ("hóa đơn", "hoá đơn", "chứng từ", "bóc tách hóa đơn", "biên lai", "kế toán")):
            steps = [{"tool": "accounting.extract", "args": {}}]
            return _maybe_append_exports(steps, p, "Báo cáo bóc tách chứng từ")
        if any(k in p for k in ("đọc ảnh", "đọc chữ", "ocr", "trong ảnh", "ảnh này là gì", "ảnh này chụp", "phân tích ảnh", "mô tả ảnh", "xem ảnh", "trích xuất chữ", "bảng trong ảnh", "số liệu trong ảnh")):
            steps = [{"tool": "image.inspect", "args": {"question": prompt}}]
            if any(k in p for k in LEGAL_KEYWORDS):
                steps.append({"tool": "legal.ask", "args": {"question": prompt}})
            return _maybe_append_exports(steps, p, "Nội dung trích xuất từ ảnh")

    # 5. Whisper Audio -> GenReport / Word / Legal / Voice chain
    if any(k in p for k in ("bóc băng", "transcribe", "chuyển thành văn bản", "chép lời", "biên bản họp")):
        has_aud = tool_registry._resolve_file_from_ctx(ctx, kind="audio")
        if has_aud:
            parallel_steps.append({"tool": "whisper.transcribe", "args": {"language": "vi"}})
            if any(k in p for k in ("báo cáo tiến độ", "genreport")):
                parallel_steps.append({"tool": "genreport.generate", "args": {"raw_text": "$last_output"}})
            elif any(k in p for k in ("word", "docx", "báo cáo", "biên bản")):
                parallel_steps.append({"tool": "doc.create_word", "args": {"title": "Biên bản bóc băng cuộc họp", "content": "$last_output"}})

    if parallel_steps:
        return parallel_steps

    # 6. VoxCPM Text-to-Speech (supports reading previous turn output via Context Bus!)
    if any(k in p for k in ("đọc thành giọng nói", "tạo giọng đọc", "chuyển thành giọng nói", "tạo file âm thanh", "voxcpm")):
        m_q = re.search(r"[\"“](.+?)[\"”]", prompt)
        if m_q:
            txt = m_q.group(1)
        elif any(k in p for k in ("câu trả lời trên", "vừa rồi", "ở trên", "nội dung trên", "bản tóm tắt trên")):
            txt = "$last_output"
        else:
            txt = re.sub(r"^.*?(?:đọc thành giọng nói|tạo giọng đọc|chuyển thành giọng nói|tạo file âm thanh|voxcpm)\s*[:,-]?\s*", "", prompt, flags=re.I).strip()
        return [{"tool": "voxcpm.speak", "args": {"text": txt or "$last_output"}}]

    # 7. Reviewing CV (+ optional Word export)
    if any(k in p for k in ("chấm cv", "đánh giá cv", "review cv", "soát cv", "phân tích cv")):
        if tool_registry._resolve_file_from_ctx(ctx, kind=None):
            steps = [{"tool": "cv.review", "args": {"position": prompt}}]
            return _maybe_append_exports(steps, p, "Đánh giá hồ sơ ứng viên (CV)")

    # 7a. Phân tích dữ liệu: đính kèm (hoặc nhắc tên) tệp Excel/CSV → AI viết & chạy mã pandas, ra số đúng + biểu đồ + Excel kết quả
    data_files = data_analyst.find_files(ctx) if (attachments or _DATA_CUES.search(p)) else []
    if data_files and not re.search(r"hóa đơn|hoá đơn|chứng từ|biên lai|bảng kê thuế|dịch\b|dịch sang|hợp đồng", p):
        steps = [{"tool": "data.analyze", "args": {"question": prompt}}]
        p_no_xl = re.sub(r"xuất excel|file excel|\.xlsx|tạo excel|bảng tính excel", "", p)  # data.analyze đã xuất Excel kết quả
        return _maybe_append_exports(steps, p_no_xl, "Báo cáo phân tích dữ liệu")

    # 7b. Attached Document Reader + Cross-Module Chaining (Contract -> Legal RAG -> Word/Excel!)
    doc_exts = (".pdf", ".docx", ".doc", ".xlsx", ".xls", ".csv", ".txt", ".md", ".json", ".xml", ".html", ".py", ".js", ".ts")
    has_doc = any(
        (a.get("kind") in ("document", "file", "code", "text"))
        or str(a.get("name") or "").lower().endswith(doc_exts)
        for a in (attachments or [])
    )
    if has_doc:
        is_invoice = any(k in p for k in ("hóa đơn", "hoá đơn", "chứng từ", "biên lai", "bảng kê thuế"))
        steps = [{"tool": "accounting.extract" if is_invoice else "doc.read", "args": {}}]
        if any(k in p for k in LEGAL_KEYWORDS):
            steps.append({"tool": "legal.ask", "args": {"question": prompt}})
        return _maybe_append_exports(steps, p, "Phân tích & Rà soát tài liệu")

    # 8. Legal RAG (+ optional Word / Excel / Voice export)
    if any(k in p for k in LEGAL_KEYWORDS):
        steps = [{"tool": "legal.ask", "args": {"question": prompt}}]
        return _maybe_append_exports(steps, p, "Tư vấn pháp luật ZEROXAI")

    # 8b. Standalone Technical Progress Report (GenReport .docx)
    if any(k in p for k in ("lập báo cáo tiến độ", "tạo báo cáo tiến độ", "viết báo cáo tiến độ", "xuất báo cáo tiến độ")) and len(p) > 25:
        return [{"tool": "genreport.generate", "args": {"raw_text": prompt}}]

    # 8c. Trading & Market Risk Analysis
    if any(k in p for k in ("kế hoạch lệnh", "quản trị rủi ro giao dịch", "position sizing", "khối lượng vào lệnh", "phân tích swing trade")):
        return _maybe_append_exports([{"tool": "trading.analyze", "args": {"question": prompt}}], p, "Phân tích chiến lược giao dịch")

    # 8d. Natural-language Project & Task creation ("tạo dự án mới tên là ...")
    m_proj = re.search(r"(?:tạo|lập)\s+dự\s+án(?:\s+mới)?(?:\s+tên(?:\s+là)?)?\s*[:\"“]?\s*([^\"”\n,;.]{3,80})", prompt or "", flags=re.I)
    if m_proj:
        return [{"tool": "project.manage", "args": {"operation": "create", "name": m_proj.group(1).strip()}}]

    # 9. Explicit UI open command
    if any(v in p for v in ("mở ", "chuyển sang ", "đi tới ", "vào ", "open ")) and len(p) <= 80:
        targets = [
            (("image workspace", "công cụ ảnh", "chỉnh ảnh", "nét ảnh"), "image", "Image Workspace", "/Image"),
            (("whisper", "bóc băng"), "whisper", "Whisper Speech AI", "/Whisper"),
            (("voxcpm", "giọng nói", "tts"), "voxcpm", "VoxCPM Voice AI", "/VoxCPM"),
            (("genreport", "báo cáo tiến độ"), "genreport", "Báo Cáo Tiến Độ (GenReport)", "/genreport"),
            (("pháp luật", "legal"), "legal", "AI Tư vấn pháp luật", "/legal"),
            (("spacet", "địa cầu"), "spacet", "SpaceT", "/SpaceT"),
            (("reviewing cv", "chấm cv"), "reviewingcv", "Reviewing CV", "/reviewingCV"),
            (("kế toán", "accounting"), "accounting", "Kế toán AI", "/accounting"),
            (("video workspace", "nâng cấp video"), "video", "Video Workspace", "/video"),
            (("trading", "giao dịch"), "trading", "Trading AI", "/trading"),
            (("thế giới", "worldview"), "worldview", "5 phút chuyện thế giới", "/5-phut-chuyen-the-gioi"),
            (("web designer", "thiết kế web"), "webdesigner", "Web Designer", "/web-designer"),
            (("ai hub", "cổng ai", "mcp"), "ai_hub", "AI & Bot Access (MCP / API)", "/ai-hub"),
            (("tình trạng máy", "task manager", "system status"), "system", "Tình trạng máy", "/system-status"),
            (("dự án", "projects"), "projects", "Projects", "/projects"),
            (("tệp", "files"), "files", "Files & Assets", "/files"),
        ]
        for keys, mid, name, route in targets:
            if mid in ("accounting", "video", "trading", "worldview", "webdesigner") and not features.get(mid):
                continue
            if any(k in p for k in keys):
                return [{"tool": "ui.open_module", "args": {"route": route, "name": name}}]

    return None


def _sanitize_planned_steps(steps: list, ctx: dict, max_steps: int = 6) -> list:
    valid = [s for s in (steps or []) if isinstance(s, dict) and s.get("tool") in tool_registry.TOOLS][:max_steps]
    if not tool_registry._resolve_file_from_ctx(ctx, kind="image"):
        valid = [s for s in valid if s.get("tool") not in ("image.process", "image.inspect")]
    return valid


def _llm_plan_tools(model: str, prompt: str, matched_skills: list, ctx: dict):
    """Ask the local Ollama LLM to compose a multi-tool chain or parallel plan using Context Bus & Skills."""
    p_low = (prompt or "").lower()
    has_attachments = bool(ctx.get("attachments"))
    action_hints = (
        "tạo file", "xuất file", "xuất word", "tạo word", "docx", "xuất excel", "tạo excel", "xlsx",
        "bảng tính", "chạy python", "python", "tính toán", "thống kê", "phân tích số liệu", "lập bảng",
        "tạo báo cáo", "báo cáo tiến độ", "xử lý ảnh", "chỉnh ảnh", "ảnh", "video", "âm thanh", "audio",
        "bóc băng", "pháp luật", "luật", "hợp đồng", "tìm kiếm", "tra cứu", "giọng đọc", "cv", "hóa đơn",
        "hoá đơn", "chứng từ", "cổ phiếu", "giao dịch", "vừa rồi", "ở trên",
    )
    if not has_attachments and not matched_skills and not any(h in p_low for h in action_hints):
        return []

    (ctx.get("emit") or (lambda *_a: None))("step", {"phase": "plan", "label": "Lập kế hoạch: chọn công cụ & các bước cần làm"})
    use_model = llm.resolve_model(model)
    catalog = [t for t in tool_registry.catalog_for_llm(ctx.get("user")) if t["name"] != "ui.open_module"]
    skill_notes = "\n".join(f"- Skill [{s['name']}]: {s['instructions']}" for s in matched_skills)
    att_notes = ""
    if has_attachments:
        att_list = ", ".join(f"{a.get('name', 'file')} ({a.get('kind', 'file')})" for a in ctx.get("attachments", []))
        att_notes = f"\nTệp đính kèm hiện tại: {att_list}\n"
    bus_notes = context_bus.format_for_prompt(ctx.get("user_dir") or "", query=prompt, limit=3)
    brain_notes, brain_ids = brain.format_for_prompt(ctx.get("user"), prompt)
    ctx["brain_lesson_ids"] = list(dict.fromkeys((ctx.get("brain_lesson_ids") or []) + brain_ids))

    planner_prompt = (
        "Bạn là Bộ lập kế hoạch đa công cụ (Multi-Tool ReAct Planner) của ZEROXAI.\n"
        "Hãy chọn chuỗi công cụ tối ưu (tối đa 6 bước) để giải quyết trọn vẹn yêu cầu người dùng.\n"
        "- Cần tìm hiểu kỹ/so sánh/số liệu mới từ nhiều nguồn: dùng `research.deep`. Trang web động (web.fetch_page đọc không ra): dùng `browser.read`.\n"
        "- Link YouTube/GitHub/Hacker News: dùng `reach.read` (có lời thoại video, README). Tìm video/repo/tin báo Việt Nam: "
        "`reach.search` với platform youtube|github|hackernews|news. Facebook/TikTok/X/Reddit cần đăng nhập: không đọc được, "
        "hãy nhờ người dùng dán nội dung.\n"
        "- Câu hỏi về thư viện lập trình, kho GitHub, tài liệu Microsoft: dùng các công cụ `mcp.*` tương ứng.\n"
        "- Người dùng nhắc tới cuộc trò chuyện cũ: `memory.recall_chats`. Muốn ZEROXAI tự làm việc gì đó định kỳ: `automation.schedule`. Muốn được BÁO KHI có thay đổi (tin mới, trang đổi, giá vượt ngưỡng, video/phiên bản mới): `watch.manage`.\n"
        "QUY TẮC LIÊN KẾT CÔNG CỤ:\n"
        "- Cần soạn lại/tóm tắt/biến đổi kết quả bước trước trước khi xuất file: chèn `text.transform` với `instruction` (vd: whisper.transcribe → text.transform → doc.create_word).\n"
        "- Bước sau có thể lấy văn bản bước trước bằng `\"$last_output\"` (vd: `doc.create_word`, `doc.create_excel`, `genreport.generate`, `voxcpm.speak`).\n"
        "- Bước xử lý ảnh nối tiếp có thể lấy tệp ảnh bước trước bằng `\"file_id\": \"$last_artifact\"`.\n"
        "- Khi cần tính toán số liệu chính xác, luôn ưu tiên gọi `python.run_analysis`.\n"
        '- Trả về DUY NHẤT JSON dạng: {"steps": [{"tool": "<tool_name>", "args": {...}}]}. Nếu không cần công cụ, trả về {"steps": []}.\n'
        f"Danh mục công cụ:\n{json.dumps(catalog, ensure_ascii=False)}\n"
        + att_notes
        + (f"\nKỹ năng phối hợp:\n{skill_notes}\n" if skill_notes else "")
        + bus_notes
        + brain_notes
    )
    try:
        plan = llm.chat_json(
            use_model,
            [{"role": "system", "content": planner_prompt}, {"role": "user", "content": prompt}],
            temperature=0.1,
            num_predict=1024,
            timeout=60,
            name="zeroxai-planner",
            retries=1,
        )
        steps = plan.get("steps") if isinstance(plan, dict) else []
        return _sanitize_planned_steps(steps, ctx, max_steps=6)
    except Exception:
        return []


# Sản phẩm người dùng đòi trong câu: (nhãn, mẫu câu, đuôi tệp chứng minh đã làm, bước bù nếu còn thiếu)
_DELIVERABLES = (
    ("tệp Word", r"xuất word|file word|tạo word|báo cáo word|\.docx", (".docx",),
     {"tool": "doc.create_word", "args": {"title": "Báo cáo tổng hợp ZEROXAI", "content": "$last_output"}}),
    ("tệp Excel", r"xuất excel|file excel|tạo excel|bảng tính excel|\.xlsx", (".xlsx",),
     {"tool": "doc.create_excel", "args": {"title": "Bang_tong_hop_ZEROXAI"}}),
    ("biểu đồ", r"biểu đồ|đồ thị|\bchart\b", (".png",), {"tool": "data.analyze", "args": {}}),
    ("tệp âm thanh", r"đọc thành giọng nói|tạo giọng đọc|file âm thanh|kèm giọng đọc", (".wav", ".mp3"),
     {"tool": "voxcpm.speak", "args": {"text": "$last_output"}}),
)


def _missing_deliverables(prompt: str, artifacts: list, ctx: dict) -> list:
    """Sản phẩm người dùng yêu cầu mà chưa có tệp nào chứng minh -> [(nhãn, bước bù)] (bỏ qua khi không bù được)."""
    p = (prompt or "").lower()
    names = [str(a.get("name") or "").lower() for a in artifacts or []]
    out = []
    for label, rx, exts, step in _DELIVERABLES:
        if not re.search(rx, p) or any(n.endswith(exts) for n in names):
            continue
        if step["tool"] == "data.analyze":
            if not data_analyst.find_files(ctx):
                continue
            step = {"tool": "data.analyze", "args": {"question": prompt}}
        elif not ctx.get("last_output_text"):
            continue
        out.append((label, step))
    return out


def _compute_followup_steps(
    *,
    prompt: str,
    executed_records: list[tuple[str, dict, dict]],
    ctx: dict,
    model: str | None,
    round_idx: int,
    artifacts: list | None = None,
) -> list[dict]:
    """Reflect on executed tool results and return follow-up steps (self-healing fallbacks + multi-hop reasoning)."""
    already_called = {(t, json.dumps(a, sort_keys=True, ensure_ascii=False)) for t, a, _ in executed_records}
    used_tools = {t for t, _, _ in executed_records}
    followups = []

    # 1. Deterministic Grounding Fallbacks (0 latency, high reliability)
    for tname, _targs, res in executed_records:
        if tname == "legal.ask" and (not res.get("ok") or res.get("no_grounding")) and "web.search" not in used_tools:
            followups.append({"tool": "web.search", "args": {"query": f"quy định pháp luật Việt Nam {prompt[:160]}", "max_results": 5}})
        elif tname == "web.fetch_page" and (not res.get("ok") or len(res.get("output_text") or "") < 600) \
                and "browser.read" not in used_tools and _targs.get("url"):
            followups.append({"tool": "browser.read", "args": {"url": _targs["url"]}})  # trang dựng bằng JavaScript
        elif tname == "project.search_knowledge" and not res.get("ok") and "doc.read" not in used_tools:
            if tool_registry._resolve_file_from_ctx(ctx, kind=None):
                followups.append({"tool": "doc.read", "args": {}})

    if followups:
        return [
            s for s in followups
            if (s["tool"], json.dumps(s.get("args") or {}, sort_keys=True, ensure_ascii=False)) not in already_called
        ][:3]

    # 1b. Làm trọn việc: người dùng đòi tệp Word/Excel/biểu đồ/âm thanh mà chưa có → tự làm nốt (mỗi loại một lần)
    missing = [(lb, st) for lb, st in _missing_deliverables(prompt, artifacts or [], ctx) if st["tool"] not in used_tools]
    if missing:
        (ctx.get("emit") or (lambda *_a: None))("step", {"phase": "reflect", "label": f"Kiểm tra sản phẩm: còn thiếu {', '.join(lb for lb, _ in missing)} — làm nốt"})
        return [st for _, st in missing][:3]

    # 2. LLM Multi-Hop Reflection (only when prompt asks for multi-stage reasoning or a step failed)
    p_low = (prompt or "").lower()
    multihop_cues = ("sau đó", "rồi ", "tiếp theo", "đối chiếu", "so sánh với", "kiểm chứng", "kết hợp", "tính tổng", "chênh lệch")
    any_failed = any(not r.get("ok") for _, _, r in executed_records)
    chained_mcp = any(t.startswith("mcp.") for t in used_tools)  # tool MCP thường phải gọi nối (tra mã thư viện → đọc tài liệu)
    if round_idx > 2 or not model or (not any_failed and not chained_mcp and not any(c in p_low for c in multihop_cues)):
        return []

    obs_digest = "\n".join(
        f"- {t} {json.dumps(a, ensure_ascii=False)[:200]}: {'OK' if r.get('ok') else 'LỖI'} | {(r.get('output_text') or r.get('error') or '')[:900]}"
        for t, a, r in executed_records
    )
    catalog = [t for t in tool_registry.catalog_for_llm(ctx.get("user")) if t["name"] != "ui.open_module"]
    reflect_prompt = (
        "Bạn là Bộ phản tư (ReAct Critic & Follow-up Planner) của ZEROXAI.\n"
        "Xem yêu cầu gốc và kết quả các công cụ vừa chạy ở Vòng 1. Nếu ĐÃ ĐỦ dữ liệu và tệp để trả lời trọn vẹn, trả về `{\"steps\": []}`.\n"
        "Nếu CÒN THIẾU bước tiếp theo (ví dụ: cần tính toán Python trên số liệu vừa đọc, cần tra cứu thêm luật/web cho điều khoản vừa trích xuất, hoặc xuất file Word/Excel mà Vòng 1 chưa làm), "
        "hãy trả về tối đa 3 bước bổ sung dạng `{\"steps\": [{\"tool\": \"...\", \"args\": {...}}]}`.\n"
        "KHÔNG lặp lại đúng công cụ + tham số đã chạy thành công.\n"
        f"Danh mục công cụ:\n{json.dumps(catalog, ensure_ascii=False)}"
    )
    try:
        out = llm.chat_json(
            llm.resolve_model(model),
            [
                {"role": "system", "content": reflect_prompt},
                {"role": "user", "content": f"Yêu cầu người dùng: {prompt}\n\nKết quả Vòng 1:\n{obs_digest}"},
            ],
            temperature=0.1,
            num_predict=600,
            timeout=45,
            name="zeroxai-reflect",
            retries=0,
        )
        raw_steps = _sanitize_planned_steps(out.get("steps") if isinstance(out, dict) else [], ctx, max_steps=3)
        return [
            s for s in raw_steps
            if (s["tool"], json.dumps(s.get("args") or {}, sort_keys=True, ensure_ascii=False)) not in already_called
        ]
    except Exception:
        return []


def _step_label(step: dict) -> str:
    spec = tool_registry.TOOLS.get(step.get("tool")) or {}
    desc = re.split(r"[(:.;]| — ", spec.get("description") or "", maxsplit=1)[0].strip()
    return (desc[:70] or step.get("tool") or "Bước").rstrip(",")


def _can_run_parallel(plan: list) -> bool:
    """True if plan has 2+ independent steps (no $last_artifact/$last_output dependency)."""
    if len(plan) < 2:
        return False
    dependent_tools = {"doc.create_word", "doc.create_excel", "genreport.generate", "voxcpm.speak"}
    for idx, step in enumerate(plan):
        tname = step.get("tool") or ""
        targs = step.get("args") or {}
        if any(str(v) in ("$last_artifact", "$last_output", "$last_text") for v in targs.values()):
            return False
        if idx > 0 and tname in dependent_tools and not (targs.get("content") or targs.get("rows") or targs.get("raw_text") or targs.get("text")):
            return False
        if idx > 0 and tname == "legal.ask" and any(s.get("tool") in ("doc.read", "image.inspect", "web.fetch_page") for s in plan[:idx]):
            return False
    return True


def _verify_answer(model, prompt, observations, draft) -> list:
    """Người kiểm định: trả danh sách lỗi cụ thể của bản nháp so với kết quả công cụ (rỗng = đạt)."""
    obs = "\n\n".join(observations)[:24000]
    out = llm.chat_json(model, [
        {"role": "system", "content": (
            "Bạn là người kiểm định câu trả lời của trợ lý AI. Đối chiếu BẢN NHÁP với KẾT QUẢ CÔNG CỤ và YÊU CẦU. Chỉ báo lỗi THẬT, cụ thể:\n"
            "1) số liệu/khẳng định quan trọng không có hoặc trái với kết quả công cụ;\n"
            "2) bỏ sót phần người dùng yêu cầu mà kết quả công cụ có dữ liệu để trả lời;\n"
            "3) nói đã tạo tệp/chạy công cụ mà kết quả không có.\n"
            "Không bắt bẻ văn phong, độ dài hay kiến thức phổ thông hiển nhiên. "
            'Chỉ trả JSON: {"ok": true, "issues": []} hoặc {"ok": false, "issues": ["lỗi 1", "lỗi 2"]}')},
        {"role": "user", "content": f"YÊU CẦU: {prompt}\n\nKẾT QUẢ CÔNG CỤ:\n{obs}\n\nBẢN NHÁP:\n{draft[:12000]}"},
    ], temperature=0.0, num_predict=600, timeout=90, name="zeroxai-verify", retries=1)
    if not isinstance(out, dict):
        return []
    issues = [str(i).strip()[:300] for i in (out.get("issues") or []) if str(i).strip()][:6]
    return [] if out.get("ok") is True else issues


_AGENT_META = {
    "image": ("Image AI", "#2463EB", "/Image"),
    "whisper": ("Whisper AI", "#7C3AED", "/Whisper"),
    "voxcpm": ("VoxCPM Voice AI", "#EC4899", "/VoxCPM"),
    "video": ("Video AI", "#0284C7", "/video"),
    "legal": ("Legal AI", "#248A52", "/legal"),
    "reviewingcv": ("Reviewing CV AI", "#F59E0B", "/reviewingCV"),
    "genreport": ("Document AI", "#D97706", "/genreport"),
    "accounting": ("Kế toán & Excel AI", "#059669", "/accounting"),
    "trading": ("Trading AI", "#0D9488", "/trading"),
    "worldview": ("Web Research AI", "#0891B2", "/5-phut-chuyen-the-gioi"),
    "chat": ("ZEROXAI Sandbox", "#4F46E5", "/chat"),
}


# Chế độ giọng nói: câu trả lời sẽ được VoxCPM đọc to → ngắn, nói được thành lời
VOICE_RULE = ("\n\n=== NGƯỜI DÙNG ĐANG NÓI CHUYỆN BẰNG GIỌNG NÓI ===\nCâu trả lời sẽ được đọc to. Trả lời ngắn gọn như đang nói chuyện: "
              "2–4 câu, câu chính trước; không bảng, không khối code, hạn chế gạch đầu dòng; viết số và đơn vị cho dễ đọc. "
              "Nếu cần chi tiết dài, nói ý chính rồi mời người dùng xem thêm trên màn hình.")


def run_agent(**kw):
    """Chạy Agent rồi ghi lượt trả lời vào Brain (để người dùng chấm 👍/👎 và AI rút kinh nghiệm)."""
    import time as _time

    t0 = _time.time()
    remember = kw.pop("remember", True)  # lịch tự động chạy lại cùng một lệnh: không cần rút ký ức
    res = _run_agent_inner(**kw)
    # Giai đoạn 2: rút thông tin bền vững về người dùng vào Bộ nhớ dài hạn (chạy nền, không làm chậm câu trả lời)
    if remember:
        try:
            memory_store.extract_async(kw.get("user_dir"), kw.get("prompt"), kw.get("user"))
        except Exception:
            pass
    try:
        exp_id = brain.record(
            "chat.answer",
            {"tools": res.get("tools_executed") or []},
            {"user": kw.get("user"), "prompt": kw.get("prompt")},
            {"ok": not res.get("error"), "error": res.get("error") or "", "summary": (res.get("content") or "")[:300]},
            (_time.time() - t0) * 1000,
            res.pop("_brain_lesson_ids", None),
        )
        res["experience_id"] = exp_id
    except Exception:
        pass
    return res


def _run_agent_inner(
    *,
    prompt: str,
    history: list,
    attachments: list,
    project: dict,
    all_files: list,
    user: dict,
    user_dir: str,
    model: str,
    register_artifact,
    on_event=None,
    cancel_event=None,
    expert=None,
    recipe=None,
    arena_key=None,
    voice=False,
):
    """Execute the multi-round ZEROXAI ReAct Agent loop and return assistant message fields."""
    emit = on_event or (lambda _ev, _data: None)
    # Định tuyến tới chuyên gia (persona) trước tiên: "@slug" / chọn ở giao diện / từ khoá / gần nghĩa
    chosen_expert, expert_why = experts.route(prompt, explicit=expert)
    if chosen_expert:
        prompt = experts.strip_mention(prompt) or prompt
    execution_steps = []
    artifacts = []
    suggested_tools = []
    live_job = None
    action = None

    ctx = {
        "prompt": prompt,
        "history": history,
        "attachments": attachments,
        "project_id": project["id"] if project else None,
        "all_files": all_files,
        "user": user,
        "user_dir": user_dir,
        "model": model,
        "register_artifact": register_artifact,
        "last_artifact": None,
        "last_output_text": "",
        "emit": emit,  # tool chạy lâu (research.deep) báo tiến độ từng bước
        "arena_key": arena_key,  # mã kỳ thủ Đấu trường của trình duyệt ra lệnh (không đưa vào prompt/nhật ký)
    }

    # Step 0: Long-term Memory auto-capture
    saved_mem = memory_store.maybe_auto_remember(user_dir, prompt)
    if saved_mem:
        execution_steps.append(f"Đã lưu vào Bộ nhớ dài hạn: {saved_mem['text'][:80]}")
        emit("step_done", {"label": "Đã lưu thông tin vào ZEROXAI Memory"})

    # Step 1: Match pluggable composite skills + Project Vector RAG
    emit("step", {"phase": "analyze", "label": "Phân tích yêu cầu, liên kết ngữ cảnh & chọn Skill"})
    matched_skills = skills_loader.match_skills(prompt, attachments=attachments)
    skill_names = [s["name"] for s in matched_skills]
    if skill_names:
        execution_steps.append(f"Kích hoạt Skill liên kết: {', '.join(skill_names)}")
        emit("step_done", {"label": f"Kích hoạt Skill: {', '.join(skill_names)}"})
    if chosen_expert:
        label = f"Chuyên gia: {chosen_expert.get('emoji', '')} {chosen_expert['name_vi']} ({expert_why})".replace("  ", " ")
        execution_steps.append(label)
        emit("step_done", {"label": label})

    rag_snippets = []
    if project:
        proj_files = [f for f in all_files if f.get("project_id") == project["id"]]
        if proj_files:
            emit("step", {"phase": "rag", "label": f"Tìm kiếm kho tri thức dự án ({len(proj_files)} tệp)"})
            rag_snippets = project_rag.search_project(user_dir, project["id"], proj_files, prompt, top_k=5)
            if rag_snippets:
                execution_steps.append(f"Tra cứu Vector RAG dự án: {len(rag_snippets)} đoạn tài liệu liên quan")
                emit("step_done", {"label": f"Tra cứu Vector RAG dự án ({len(rag_snippets)} đoạn)"})

    # Step 2: Initial Tool Plan — Quy trình liên-Studio (chọn tay / tự nhận) → Fast-path → LLM Planner
    chosen_recipe = recipes.get(recipe, user_dir) if recipe else recipes.detect(prompt, attachments, ctx)
    if recipe and not chosen_recipe:
        return {"content": "Không tìm thấy quy trình đã chọn (có thể đã bị xoá).", "error": None, "execution_steps": execution_steps,
                "artifacts": [], "live_job": None, "action": None, "skills_used": skill_names, "suggested_tools": [],
                "tools_executed": [], "react_rounds": 0}
    current_plan = None
    if chosen_recipe:
        current_plan, recipe_err = recipes.plan(chosen_recipe, prompt, ctx)
        if recipe_err:
            return {"content": recipe_err, "error": None, "execution_steps": execution_steps, "artifacts": [], "live_job": None,
                    "action": None, "skills_used": skill_names, "suggested_tools": [], "tools_executed": [], "react_rounds": 0}
        label = f"Quy trình: {chosen_recipe['emoji']} {chosen_recipe['name']} ({len(current_plan)} bước)"
        execution_steps.append(label)
        emit("step_done", {"label": label})
    else:
        current_plan = _detect_fast_plan(prompt, attachments, ctx)
    used_fast_plan = current_plan is not None
    if current_plan is None and model:
        current_plan = _llm_plan_tools(model, prompt, matched_skills, ctx)
    current_plan = current_plan or []

    # Step 3: Multi-Round ReAct Execution (Plan -> Act -> Observe -> Reflect/Heal)
    observations = []
    seen_tool_routes = set()
    executed_records: list[tuple[str, dict, dict]] = []
    app_obj = current_app._get_current_object()
    step_counter = 0
    react_rounds = 0

    def _run_one_step(idx, step, total):
        tname = step["tool"]
        targs = step.get("args") or {}
        spec = tool_registry.TOOLS.get(tname)
        mod_id = spec.get("module_id") if spec else "chat"
        ag_name, ag_color, ag_route = _AGENT_META.get(mod_id, ("ZEROXAI Agent", "#2463EB", "/"))
        if tname == "image.inspect":
            ag_name, ag_color = "Vision AI", "#6366F1"
        win_id = f"win_{idx}_{mod_id}"

        emit("window_open", {
            "id": win_id,
            "module_id": mod_id,
            "name": ag_name,
            "color": ag_color,
            "route": ag_route,
            "tool": tname,
            "args": targs,
            "step": idx,
            "total": total,
        })
        emit("cursor_action", {"id": win_id, "target": "input", "action": "move", "label": "Đang nạp dữ liệu liên kết…"})
        emit("cursor_action", {"id": win_id, "target": "config", "action": "click", "label": f"Chọn công cụ: {tname}"})
        emit("cursor_action", {"id": win_id, "target": "run", "action": "process", "label": f"Đang thực thi {ag_name}…"})

        emit("tool_start", {"step": idx, "total": total, "tool": tname, "module_id": mod_id, "label": f"Bước {idx}/{total}: Đang gọi {tname}"})
        with app_obj.app_context():
            res = tool_registry.execute_tool(tname, targs, ctx)
        emit("tool_end", {"step": idx, "tool": tname, "module_id": mod_id, "ok": res.get("ok", False), "summary": res.get("summary") or res.get("error") or ""})

        if res.get("artifacts"):
            for a in res["artifacts"]:
                emit("window_artifact", {"id": win_id, "artifact": a})
        if res.get("live_job"):
            emit("window_progress", {"id": win_id, "live_job": res["live_job"]})

        emit("cursor_action", {
            "id": win_id,
            "target": "output",
            "action": "done" if res.get("ok") else "error",
            "label": res.get("summary") or res.get("error") or "Hoàn tất",
        })
        emit("window_done", {
            "id": win_id,
            "ok": bool(res.get("ok")),
            "summary": res.get("summary") or res.get("error") or "",
            "output_preview": (res.get("output_text") or "")[:360],
            "live_job": res.get("live_job"),
        })
        return idx, tname, targs, res

    pending_approval = None

    analysis = None

    def _absorb_result(idx_label: int, tname: str, targs: dict, res: dict):
        nonlocal live_job, action, pending_approval, analysis
        if res.get("needs_approval"):  # Governance L2: dừng cả lượt, chờ người dùng bấm Duyệt
            pending_approval = res["needs_approval"]
            execution_steps.append(f"Chờ duyệt: {pending_approval['label']}")
            return
        executed_records.append((tname, targs, res))
        if not res.get("ok"):
            execution_steps.append(f"Bước {idx_label} ({tname}) lỗi: {res.get('error')}")
            observations.append(f"[{tname} LỖI]: {res.get('error')}")
            return
        if res.get("summary"):
            execution_steps.append(res["summary"])
        if res.get("output_text"):
            # Do not overwrite rich upstream analysis text with a short "Đã xuất tệp Word..." status line
            if tname not in ("doc.create_word", "doc.create_excel", "voxcpm.speak") or not ctx["last_output_text"]:
                ctx["last_output_text"] = res["output_text"]
            cap = 20000 if tname == "doc.read" else 5000
            observations.append(f"[{tname}]: {res['output_text'][:cap]}")
        for a in res.get("artifacts") or []:
            artifacts.append(a)
            ctx["last_artifact"] = a
            emit("artifact", a)
        if res.get("live_job"):
            live_job = res["live_job"]
        if res.get("analysis"):
            analysis = res["analysis"]
        if res.get("action"):
            action = res["action"]
        if res.get("suggested_tool"):
            st = res["suggested_tool"]
            if st["route"] not in seen_tool_routes:
                seen_tool_routes.add(st["route"])
                suggested_tools.append(st)

    while current_plan and react_rounds < 4:
        if cancel_event is not None and cancel_event.is_set():
            break
        react_rounds += 1
        total_in_batch = step_counter + len(current_plan)
        if len(current_plan) >= 2 or react_rounds > 1:  # danh sách việc sắp làm: giao diện tích dần khi từng bước xong
            emit("plan", {"steps": [{"step": step_counter + i, "tool": st["tool"], "label": _step_label(st)}
                                    for i, st in enumerate(current_plan, 1)]})

        if _can_run_parallel(current_plan):
            emit("step", {"phase": "parallel", "label": f"Vòng {react_rounds}: Điều phối song song {len(current_plan)} công cụ AI"})
            results_map = {}
            with ThreadPoolExecutor(max_workers=min(3, len(current_plan))) as pool:
                futs = [
                    pool.submit(_run_one_step, step_counter + idx, step, total_in_batch)
                    for idx, step in enumerate(current_plan, 1)
                ]
                for fut in as_completed(futs):
                    s_idx, tname, targs, res = fut.result()
                    results_map[s_idx] = (tname, targs, res)
            for s_idx in sorted(results_map):
                tname, targs, res = results_map[s_idx]
                _absorb_result(s_idx, tname, targs, res)
            step_counter += len(current_plan)
        else:
            for step in current_plan:
                if cancel_event is not None and cancel_event.is_set():
                    break
                step_counter += 1
                _, tname, targs, res = _run_one_step(step_counter, step, total_in_batch)
                _absorb_result(step_counter, tname, targs, res)
                if pending_approval:
                    break

        if action or live_job or pending_approval:
            break

        # Reflect & check if follow-up grounding or multi-hop step is needed
        followups = _compute_followup_steps(
            prompt=prompt,
            executed_records=executed_records,
            ctx=ctx,
            model=None if (used_fast_plan and all(r.get("ok") and not r.get("no_grounding") for _, _, r in executed_records)) else model,
            round_idx=react_rounds,
            artifacts=artifacts,
        )
        if followups:
            emit("step", {"phase": "reflect", "label": f"Tự phản tư & liên kết thêm {len(followups)} công cụ bổ trợ"})
        current_plan = followups

    all_tools_run = [t for t, _, _ in executed_records]
    plan_steps = recipes.plan_steps_from_records(executed_records)

    if pending_approval:
        done = f"\n\nĐã làm xong trước đó: {len(executed_records)} bước." if executed_records else ""
        return {
            "content": f"⚠️ **Cần bạn duyệt** trước khi làm: {pending_approval['label']}\n\n"
                       f"Đây là thao tác mức L{pending_approval['risk']} (khó hoàn tác). Bấm **Duyệt** để làm, hoặc **Từ chối**.{done}",
            "error": None, "execution_steps": execution_steps, "artifacts": artifacts, "live_job": None, "action": None,
            "skills_used": skill_names, "suggested_tools": suggested_tools, "tools_executed": all_tools_run,
            "react_rounds": react_rounds, "approval": pending_approval,
            "expert": chosen_expert["slug"] if chosen_expert else None,
        }

    # Quy trình chạy trọn vẹn: trả thẳng sản phẩm của các bước (không tổng hợp lại bằng LLM lần nữa)
    if chosen_recipe and executed_records and not live_job and all(r.get("ok") for _, _, r in executed_records):
        head = f"**{chosen_recipe['emoji']} {chosen_recipe['name']}** — đã chạy xong {len(executed_records)} bước."
        return {
            "content": head + ("\n\n" + ctx["last_output_text"] if ctx["last_output_text"] else ""),
            "error": None, "execution_steps": execution_steps, "artifacts": artifacts, "live_job": None, "action": action,
            "skills_used": skill_names, "suggested_tools": suggested_tools, "tools_executed": all_tools_run,
            "react_rounds": react_rounds, "recipe": chosen_recipe["slug"], "plan_steps": plan_steps,
            "expert": chosen_expert["slug"] if chosen_expert else None,
        }

    # Direct return if single tool failed and no recovery succeeded
    if len(executed_records) == 1 and not executed_records[0][2].get("ok"):
        return {
            "content": executed_records[0][2].get("error") or "Không thể thực hiện yêu cầu.",
            "error": None,
            "execution_steps": execution_steps,
            "artifacts": artifacts,
            "live_job": live_job,
            "action": action,
            "skills_used": skill_names,
            "suggested_tools": suggested_tools,
            "tools_executed": all_tools_run,
            "react_rounds": react_rounds,
        }

    # Direct return for pure navigation, live_job, or pure media/voice pipelines
    if action or live_job or (all_tools_run and all(t in ("image.process", "voxcpm.speak") for t in all_tools_run) and artifacts):
        final_text = ctx["last_output_text"] or (execution_steps[-1] if execution_steps else "Đã hoàn tất.")
        if len(all_tools_run) > 1 and all(t == "image.process" for t in all_tools_run):
            final_text = f"**ZEROXAI** đã tự động phối hợp **{len(all_tools_run)} bước xử lý ảnh** liên tiếp:\n" + "\n".join(f"- {s}" for s in execution_steps)
        return {
            "content": final_text,
            "error": None,
            "execution_steps": execution_steps,
            "artifacts": artifacts,
            "live_job": live_job,
            "action": action,
            "skills_used": skill_names,
            "suggested_tools": suggested_tools,
            "tools_executed": all_tools_run,
            "react_rounds": react_rounds,
            "plan_steps": plan_steps,
        }

    if len(executed_records) == 1 and all_tools_run[0] in ("legal.ask", "image.inspect", "cv.review", "accounting.extract", "research.deep", "automation.schedule", "watch.manage", "games.arena_autoplay", "briefing.manage", "kb.ask", "goal.manage") and ctx["last_output_text"]:
        return {
            "content": ctx["last_output_text"],
            "error": None,
            "execution_steps": execution_steps,
            "artifacts": artifacts,
            "live_job": None,
            "action": None,
            "skills_used": skill_names,
            "suggested_tools": suggested_tools,
            "tools_executed": all_tools_run,
            "react_rounds": react_rounds,
        }

    # Step 4: Synthesize final grounded answer via Ollama (Streaming token-by-token + Native Vision + Context Bus!)
    emit("step", {"phase": "synthesize", "label": "Tổng hợp chéo dữ liệu từ các công cụ & kiểm chứng câu trả lời"})

    project_block = ""
    if project:
        lines = [f"\n\n=== DỰ ÁN HIỆN TẠI: {project['name']} ==="]
        if project.get("description"):
            lines.append(f"Mô tả: {project['description']}")
        if project.get("tasks"):
            lines.append("Đầu việc:\n" + "\n".join(f"- [{'x' if t.get('done') else ' '}] {t.get('title', '')}" for t in project["tasks"][:15]))
        if rag_snippets:
            lines.append("Đoạn tài liệu liên quan nhất (Vector RAG):")
            for sn in rag_snippets:
                lines.append(f"--- [{sn['file_name']}] ---\n{sn['text']}")
        project_block = "\n".join(lines)

    # Kho tài liệu riêng: câu hỏi thường mà kho có đoạn khớp mạnh → tự chèn kèm trích dẫn trang (không cần lệnh tra kho)
    kb_block = ""
    if not project and not attachments and not observations:
        kb_block, kb_hits = knowledge.ground_block(user_dir, prompt, all_files)
        if kb_hits:
            label = f"Tra kho tài liệu riêng: {len(kb_hits)} đoạn khớp ({', '.join(dict.fromkeys(h['name'] for h in kb_hits))[:80]})"
            execution_steps.append(label)
            emit("step_done", {"label": label})

    mem_block = memory_store.format_for_prompt(user_dir, query=prompt)
    brain_block, _brain_ids = brain.format_for_prompt(user, prompt, tools=all_tools_run)
    ctx["brain_lesson_ids"] = list(dict.fromkeys((ctx.get("brain_lesson_ids") or []) + _brain_ids))
    mem_block += brain_block
    bus_block = context_bus.format_for_prompt(user_dir, query=prompt, limit=4) if not observations else ""
    obs_block = ("\n\n=== KẾT QUẢ THỰC THI CHUỖI CÔNG CỤ THẬT ===\n" + "\n\n".join(observations)) if observations else ""
    skill_block = ("\n\n=== HƯỚNG DẪN SKILL ĐANG KÍCH HOẠT ===\n" + "\n".join(f"[{s['name']}]: {s['instructions']}" for s in matched_skills)) if matched_skills else ""
    avail_tools = ", ".join(t["name"] for t in tool_registry.catalog_for_llm(user))

    system_prompt = (
        "Bạn là ZEROXAI — hệ thống AI trung tâm điều phối đa công cụ trên PM Tools Hub (do buitienthanhdev phát triển). "
        f"Các công cụ thật liên kết chặt chẽ trong hệ thống của bạn gồm: {avail_tools}. "
        "Hãy phân tích sâu sắc, kết nối logic giữa các nguồn dữ liệu (tài liệu, điều luật, số liệu Python, tìm kiếm web, tệp vừa xuất) và trình bày rõ ràng, mạch lạc bằng tiếng Việt (hoặc theo ngôn ngữ người dùng). "
        "Luôn xưng là ZEROXAI, không dùng tên SONXIT. "
        "NGUYÊN TẮC TRUNG THỰC TUYỆT ĐỐI: Chỉ báo cáo số liệu, căn cứ luật và tệp xuất ra có thật trong mục KẾT QUẢ THỰC THI CHUỖI CÔNG CỤ THẬT hoặc CONTEXT BUS; "
        "KHÔNG BAO GIỜ bịa đặt đã chạy công cụ hoặc tạo tệp nếu mục đó không có."
        + ("\nCó kết quả PHÂN TÍCH DỮ LIỆU do Python tính: dùng ĐÚNG các con số đã in (không tự tính lại, không làm tròn khác), "
           "trình bày gọn (bảng markdown khi có nhiều dòng), nêu nhận xét/ý nghĩa chính; biểu đồ và tệp Excel đã hiện bên dưới tin nhắn "
           "nên chỉ cần nhắc tên, không chèn link, không chép lại mã." if "data.analyze" in all_tools_run else "")
        + mem_block
        + bus_block
        + skill_block
        + (experts.prompt_block(chosen_expert) if chosen_expert else "")
        + project_block
        + kb_block
        + obs_block
        + (VOICE_RULE if voice else "")
    )

    # Auto-attach base64 images to the latest user turn if any image is attached (Native Vision AI!)
    vision_images = []
    if attachments:
        for att in attachments[:3]:
            f = tool_registry._resolve_file_from_ctx(ctx, att.get("id"), kind="image")
            if f and f.get("kind") == "image" and f.get("stored_name"):
                fp = Path(UPLOAD_DIR) / f["stored_name"]
                if fp.is_file():
                    try:
                        vision_images.append(llm.encode_image_b64(str(fp)))
                    except Exception:
                        pass

    llm_messages = [{"role": "system", "content": system_prompt}]
    for i, m in enumerate(history):
        text = m.get("content") or ""
        if m.get("attachments"):
            names = ", ".join(a.get("name", "file") for a in m["attachments"])
            text = f"{text}\n[Tệp đính kèm: {names}]".strip()
        msg_obj = {"role": m["role"], "content": text}
        if i == len(history) - 1 and m["role"] == "user" and vision_images:
            msg_obj["images"] = vision_images
        llm_messages.append(msg_obj)

    ai_error = None
    ai_text = ""
    use_model = llm.pick_vision_model(model) if vision_images else llm.resolve_model(model)
    if not use_model:
        if observations:
            ai_text = "\n\n".join(observations)
        else:
            ai_error = "Ollama local chưa chạy hoặc chưa cài model nào (localhost:11434)."
    else:
        try:
            ai_text = llm.chat_stream(
                use_model,
                llm_messages,
                temperature=0.3,
                timeout=180,
                name="workspace-chat",
                on_token=lambda tok: emit("token", {"t": tok}),
                cancel_event=cancel_event,
            )
        except llm.LLMError as exc:
            if observations:
                ai_text = "\n\n".join(observations)
            else:
                ai_error = str(exc)

    # Step 5: Tự kiểm tra — đối chiếu bản nháp với kết quả công cụ thật, có lỗi thì viết lại trước khi lưu
    verified = None
    if observations and ai_text and use_model and not ai_error and not (cancel_event is not None and cancel_event.is_set()):
        emit("step", {"phase": "verify", "label": "Tự kiểm tra câu trả lời với dữ liệu thật"})
        try:
            issues = _verify_answer(use_model, prompt, observations, ai_text)
            verified = not issues
            if issues:
                emit("step", {"phase": "verify", "label": f"Tự kiểm tra: phát hiện {len(issues)} điểm cần sửa — đang viết lại"})
                fixed = llm.strip_think(llm.chat(use_model, llm_messages + [
                    {"role": "assistant", "content": ai_text},
                    {"role": "user", "content": "Người kiểm định phát hiện các lỗi sau trong câu trả lời của bạn:\n"
                     + "\n".join(f"- {i}" for i in issues)
                     + "\nHãy viết lại TOÀN BỘ câu trả lời đã sửa: giữ phần đúng, sửa hoặc bỏ phần sai, "
                       "chỉ dùng dữ liệu có trong kết quả công cụ, không nhắc tới việc kiểm định."},
                ], temperature=0.2, timeout=180, name="zeroxai-revise")).strip()
                if fixed:
                    ai_text = fixed
                    emit("replace", {"text": ai_text})
                execution_steps.append(f"Tự kiểm tra: đã sửa {len(issues)} điểm ({'; '.join(i[:80] for i in issues[:3])})")
            else:
                execution_steps.append("Tự kiểm tra: câu trả lời khớp với dữ liệu công cụ")
        except Exception as exc:  # AI bận/JSON hỏng: giữ bản nháp, không chặn câu trả lời
            execution_steps.append(f"Tự kiểm tra: bỏ qua ({str(exc)[:80]})")

    return {
        "content": ai_text if not ai_error else "",
        "error": ai_error,
        "execution_steps": execution_steps,
        "artifacts": artifacts,
        "live_job": live_job,
        "action": action,
        "skills_used": skill_names,
        "suggested_tools": suggested_tools,
        "tools_executed": all_tools_run,
        "react_rounds": react_rounds,
        "verified": verified,
        "analysis": analysis,
        "expert": chosen_expert["slug"] if chosen_expert else None,
        "recipe": chosen_recipe["slug"] if chosen_recipe else None,
        "plan_steps": plan_steps,
        "_brain_lesson_ids": ctx.get("brain_lesson_ids") or [],
    }
