"""ZEROXAI Multi-Step & Parallel Agent Orchestrator (Plan -> Act -> Observe -> Synthesize).

Combines:
- Pluggable Skill Packs (core/skills_loader.py)
- Project Vector RAG Knowledge Base (core/project_rag.py)
- Long-Term User Memory (core/memory_store.py)
- Unified Capability & Tool Registry (core/tool_registry.py)
- Parallel Multi-Agent Execution + Real-time Live Agent Windows & Virtual Cursor SSE
- Native Vision AI + Token-by-token Streaming + Cancel Support
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
import json
from pathlib import Path
import re
from flask import current_app

from core import auth, llm, memory_store, project_rag, skills_loader, tool_registry
from core.jobs import UPLOAD_DIR


def _detect_fast_plan(prompt: str, attachments: list, ctx: dict):
    """Fast deterministic planner for crystal-clear single, chained, or parallel requests."""
    p = (prompt or "").lower().strip()
    user = ctx.get("user")
    features = current_app.config.get("FEATURES", {})

    # 1. Explicit URL fetch ("đọc link https://...", "tóm tắt https://...")
    url_m = re.search(r"https?://[^\s<>\"']+", prompt or "")
    if url_m and any(k in p for k in ("đọc", "tóm tắt", "phân tích", "trích xuất", "xem trang", "link", "url", "web")):
        steps = [{"tool": "web.fetch_page", "args": {"url": url_m.group(0)}}]
        if any(k in p for k in ("xuất word", "file word", ".docx", "báo cáo word")):
            steps.append({"tool": "doc.create_word", "args": {"title": "Tóm tắt trang web"}})
        return steps

    # 2. Real Web Search ("tìm kiếm trên mạng", "tra google", "tin tức mới nhất", "giá vàng hôm nay")
    web_search_kw = (
        "tìm trên mạng", "tìm kiếm web", "tìm kiếm trên mạng", "tra google", "search web",
        "tìm google", "tin tức mới nhất", "hôm nay giá", "giá hôm nay", "tỷ giá hôm nay",
        "thời tiết hôm nay", "cập nhật mới nhất về",
    )
    if any(k in p for k in web_search_kw):
        steps = [{"tool": "web.search", "args": {"query": prompt, "max_results": 5}}]
        if any(k in p for k in ("xuất word", "file word", ".docx", "báo cáo word")):
            steps.append({"tool": "doc.create_word", "args": {"title": f"Tổng hợp: {prompt[:60]}"}})
        return steps

    # 3. Video FPS / Enhance
    if any(k in p for k in ("khung hình", "fps", "hz", "frame interpolation", "nâng cấp video", "làm nét video", "xử lý video", "upscale video")):
        fps_m = re.search(r"(\d{2,3})\s*(?:fps|hz)", p)
        target_fps = int(fps_m.group(1)) if fps_m else None
        scale = 2 if any(k in p for k in ("2x", "upscale", "nét", "4k")) else 1
        return [{"tool": "video.enhance", "args": {"target_fps": target_fps, "scale": scale}}]

    # Collect potentially parallel multi-media tasks (e.g. attached image + audio together!)
    parallel_steps = []

    # 4. Image Pipeline (Process OR Vision Inspect / Invoice Extract)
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
    elif has_img:
        # Invoice / Accounting extraction from image
        if any(k in p for k in ("hóa đơn", "hoá đơn", "chứng từ", "bóc tách hóa đơn", "biên lai", "kế toán")) and auth.can(user, "accounting"):
            steps = [{"tool": "accounting.extract", "args": {}}]
            if any(k in p for k in ("excel", "xlsx", "bảng tính")):
                steps.append({"tool": "doc.create_excel", "args": {"title": "Bang_ke_hoa_don"}})
            return steps
        # General Vision AI inspection / OCR ("đọc ảnh", "trong ảnh có gì", "trích xuất chữ")
        if any(k in p for k in ("đọc ảnh", "đọc chữ", "ocr", "trong ảnh", "ảnh này là gì", "ảnh này chụp", "phân tích ảnh", "mô tả ảnh", "xem ảnh", "trích xuất chữ", "bảng trong ảnh", "số liệu trong ảnh")):
            steps = [{"tool": "image.inspect", "args": {"question": prompt}}]
            if any(k in p for k in ("xuất word", "file word", ".docx")):
                steps.append({"tool": "doc.create_word", "args": {"title": "Nội dung trích xuất từ ảnh"}})
            return steps

    # 5. Whisper + Optional Word Report chain ("bóc băng rồi xuất word")
    if any(k in p for k in ("bóc băng", "transcribe", "chuyển thành văn bản", "chép lời", "biên bản họp")):
        has_aud = tool_registry._resolve_file_from_ctx(ctx, kind="audio")
        if has_aud and auth.can(user, "whisper"):
            parallel_steps.append({"tool": "whisper.transcribe", "args": {"language": "vi"}})
            if any(k in p for k in ("word", "docx", "báo cáo", "biên bản")):
                parallel_steps.append({"tool": "doc.create_word", "args": {"title": "Biên bản bóc băng cuộc họp"}})

    if parallel_steps:
        return parallel_steps

    # 6. VoxCPM Text-to-Speech ("đọc thành giọng nói", "tạo giọng đọc", "tts")
    if any(k in p for k in ("đọc thành giọng nói", "tạo giọng đọc", "chuyển thành giọng nói", "tạo file âm thanh", "voxcpm")) and auth.can(user, "voxcpm"):
        m_q = re.search(r"[\"“](.+?)[\"”]", prompt)
        txt = m_q.group(1) if m_q else re.sub(r"^.*?(?:đọc thành giọng nói|tạo giọng đọc|chuyển thành giọng nói|voxcpm)\s*[:,-]?\s*", "", prompt, flags=re.I).strip()
        if txt:
            return [{"tool": "voxcpm.speak", "args": {"text": txt}}]

    # 7. Reviewing CV ("chấm cv", "đánh giá cv", "review cv")
    if any(k in p for k in ("chấm cv", "đánh giá cv", "review cv", "soát cv", "phân tích cv")) and auth.can(user, "reviewingcv"):
        if tool_registry._resolve_file_from_ctx(ctx, kind=None):
            return [{"tool": "cv.review", "args": {"position": prompt}}]

    # 7b. Attached Document Reader (PDF, DOCX, XLSX, CSV, TXT, code -> "tóm tắt", "đọc", "phân tích", "dịch", ...)
    doc_exts = (".pdf", ".docx", ".doc", ".xlsx", ".xls", ".csv", ".txt", ".md", ".json", ".xml", ".html", ".py", ".js", ".ts")
    has_doc = any(
        (a.get("kind") in ("document", "file", "code", "text"))
        or str(a.get("name") or "").lower().endswith(doc_exts)
        for a in (attachments or [])
    )
    if has_doc:
        steps = [{"tool": "doc.read", "args": {}}]
        if any(k in p for k in ("xuất word", "file word", ".docx", "tạo word")):
            steps.append({"tool": "doc.create_word", "args": {"title": f"Tóm tắt tài liệu"}})
        return steps

    # 8. Legal RAG (+ optional Word export)
    legal_kw = ("đúng luật", "trái luật", "pháp luật", "bộ luật", "nghị định", "thông tư", "lương ot", "tăng ca", "làm thêm giờ", "hợp đồng lao động", "thử việc", "bảo hiểm xã hội", "nghỉ việc", "sa thải", "phạt nguội", "mức phạt")
    if any(k in p for k in legal_kw) and auth.can(user, "legal"):
        plan = [{"tool": "legal.ask", "args": {"question": prompt}}]
        if any(k in p for k in ("xuất word", "file word", ".docx")):
            plan.append({"tool": "doc.create_word", "args": {"title": "Tư vấn pháp luật ZEROXAI"}})
        return plan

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


def _llm_plan_tools(model: str, prompt: str, matched_skills: list, ctx: dict):
    """Ask the local Ollama LLM whether any tools should be chained or executed in parallel."""
    p_low = (prompt or "").lower()
    has_attachments = bool(ctx.get("attachments"))
    action_hints = (
        "tạo file", "xuất file", "xuất word", "tạo word", "docx", "xuất excel", "tạo excel", "xlsx",
        "bảng tính", "chạy python", "tính toán", "thống kê", "phân tích số liệu", "lập bảng", "tạo báo cáo",
        "xử lý ảnh", "chỉnh ảnh", "ảnh", "video", "âm thanh", "audio", "bóc băng", "pháp luật",
        "tìm kiếm", "tra cứu", "giọng đọc", "cv", "hóa đơn", "hoá đơn",
    )
    if not has_attachments and not any(h in p_low for h in action_hints):
        return []

    catalog = tool_registry.catalog_for_llm(ctx.get("user"))
    skill_notes = "\n".join(f"- Skill [{s['name']}]: {s['instructions']}" for s in matched_skills)
    att_notes = ""
    if has_attachments:
        att_list = ", ".join(f"{a.get('name', 'file')} ({a.get('kind', 'file')})" for a in ctx.get("attachments", []))
        att_notes = f"\nTệp người dùng vừa đính kèm: {att_list}\n"
    planner_prompt = (
        "Bạn là bộ lập kế hoạch công cụ (Tool Planner) của ZEROXAI.\n"
        "Dựa vào yêu cầu người dùng, tệp đính kèm và danh sách công cụ bên dưới, hãy trả về DUY NHẤT một JSON hợp lệ dạng:\n"
        '{"steps": [{"tool": "<tool_name>", "args": {...}}]}\n'
        "Nếu không cần gọi công cụ nào, trả về {\"steps\": []}. Tối đa 3 bước.\n"
        f"Danh sách công cụ:\n{json.dumps(catalog, ensure_ascii=False)}\n"
        + att_notes
        + (f"\nKỹ năng liên quan:\n{skill_notes}\n" if skill_notes else "")
    )
    try:
        plan = llm.chat_json(
            model,
            [{"role": "system", "content": planner_prompt}, {"role": "user", "content": prompt}],
            temperature=0.1,
            num_predict=1024,
            timeout=60,
            name="zeroxai-planner",
            retries=0,
        )
        steps = plan.get("steps") if isinstance(plan, dict) else []
        valid = [s for s in (steps or []) if isinstance(s, dict) and s.get("tool") in tool_registry.TOOLS][:3]
        # Guard: never allow planner to invoke image-only tools when no image exists in context
        if not tool_registry._resolve_file_from_ctx(ctx, kind="image"):
            valid = [s for s in valid if s.get("tool") not in ("image.process", "image.inspect")]
        return valid
    except Exception:
        return []


def _can_run_parallel(plan: list) -> bool:
    """True if plan has 2+ independent steps (no $last_artifact chaining and no doc.create_* depending on previous output)."""
    if len(plan) < 2:
        return False
    for step in plan:
        tname = step.get("tool") or ""
        targs = step.get("args") or {}
        if any(str(v) == "$last_artifact" for v in targs.values()):
            return False
        if tname in ("doc.create_word", "doc.create_excel") and not targs.get("content") and not targs.get("rows"):
            return False
    return True


_AGENT_META = {
    "image": ("Image AI", "#2463EB", "/Image"),
    "whisper": ("Whisper AI", "#7C3AED", "/Whisper"),
    "voxcpm": ("VoxCPM Voice AI", "#EC4899", "/VoxCPM"),
    "video": ("Video AI", "#0284C7", "/video"),
    "legal": ("Legal AI", "#248A52", "/legal"),
    "reviewingcv": ("Reviewing CV AI", "#F59E0B", "/reviewingCV"),
    "genreport": ("Document AI", "#D97706", "/genreport"),
    "accounting": ("Kế toán & Excel AI", "#059669", "/accounting"),
    "worldview": ("Web Research AI", "#0891B2", "/5-phut-chuyen-the-gioi"),
    "chat": ("ZEROXAI Sandbox", "#4F46E5", "/chat"),
}


def run_agent(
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
):
    """Execute the full ZEROXAI Agent loop and return assistant message fields."""
    emit = on_event or (lambda _ev, _data: None)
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
    }

    # Step 0: Long-term Memory auto-capture ("hãy nhớ...")
    saved_mem = memory_store.maybe_auto_remember(user_dir, prompt)
    if saved_mem:
        execution_steps.append(f"Đã lưu vào Bộ nhớ dài hạn: {saved_mem['text'][:80]}")
        emit("step_done", {"label": "Đã lưu thông tin vào ZEROXAI Memory"})

    # Step 1: Match pluggable skills + Project Vector RAG
    emit("step", {"phase": "analyze", "label": "Phân tích yêu cầu & chọn Skill phù hợp"})
    matched_skills = skills_loader.match_skills(prompt)
    skill_names = [s["name"] for s in matched_skills]
    if skill_names:
        execution_steps.append(f"Kích hoạt Skill: {', '.join(skill_names)}")
        emit("step_done", {"label": f"Kích hoạt Skill: {', '.join(skill_names)}"})

    rag_snippets = []
    if project:
        proj_files = [f for f in all_files if f.get("project_id") == project["id"]]
        if proj_files:
            emit("step", {"phase": "rag", "label": f"Tìm kiếm kho tri thức dự án ({len(proj_files)} tệp)"})
            rag_snippets = project_rag.search_project(user_dir, project["id"], proj_files, prompt, top_k=5)
            if rag_snippets:
                execution_steps.append(f"Tra cứu Vector RAG dự án: {len(rag_snippets)} đoạn tài liệu liên quan")
                emit("step_done", {"label": f"Tra cứu Vector RAG dự án ({len(rag_snippets)} đoạn)"})

    # Step 2: Plan tool chain (Fast-path or LLM Planner)
    plan = _detect_fast_plan(prompt, attachments, ctx)
    if plan is None and model:
        plan = _llm_plan_tools(model, prompt, matched_skills, ctx)
    plan = plan or []

    # Step 3: Execute multi-step OR parallel tool chain
    observations = []
    seen_tool_routes = set()
    app_obj = current_app._get_current_object()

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
        emit("cursor_action", {"id": win_id, "target": "input", "action": "move", "label": "Đang nạp dữ liệu đầu vào…"})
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
        return idx, tname, res

    if _can_run_parallel(plan):
        emit("step", {"phase": "parallel", "label": f"Điều phối song song {len(plan)} AI con cùng lúc"})
        results_map = {}
        with ThreadPoolExecutor(max_workers=min(3, len(plan))) as pool:
            futs = [pool.submit(_run_one_step, idx, step, len(plan)) for idx, step in enumerate(plan, 1)]
            for fut in as_completed(futs):
                idx, tname, res = fut.result()
                results_map[idx] = (tname, res)
        for idx in sorted(results_map):
            tname, res = results_map[idx]
            if not res.get("ok"):
                execution_steps.append(f"Bước {idx} ({tname}) lỗi: {res.get('error')}")
                observations.append(f"[{tname} LỖI]: {res.get('error')}")
                continue
            if res.get("summary"):
                execution_steps.append(res["summary"])
            if res.get("output_text"):
                ctx["last_output_text"] = res["output_text"]
                cap = 20000 if tname == "doc.read" else 3500
                observations.append(f"[{tname}]: {res['output_text'][:cap]}")
            for a in res.get("artifacts") or []:
                artifacts.append(a)
                ctx["last_artifact"] = a
                emit("artifact", a)
            if res.get("live_job"):
                live_job = res["live_job"]
            if res.get("action"):
                action = res["action"]
            if res.get("suggested_tool"):
                st = res["suggested_tool"]
                if st["route"] not in seen_tool_routes:
                    seen_tool_routes.add(st["route"])
                    suggested_tools.append(st)
    else:
        for idx, step in enumerate(plan, 1):
            if cancel_event is not None and cancel_event.is_set():
                break
            _, tname, res = _run_one_step(idx, step, len(plan))
            if not res.get("ok"):
                execution_steps.append(f"Bước {idx} ({tname}) dừng: {res.get('error')}")
                observations.append(f"[{tname} LỖI]: {res.get('error')}")
                if len(plan) == 1:
                    return {
                        "content": res.get("error") or "Không thể thực hiện yêu cầu.",
                        "error": None,
                        "execution_steps": execution_steps,
                        "artifacts": artifacts,
                        "live_job": live_job,
                        "action": action,
                        "skills_used": skill_names,
                        "suggested_tools": suggested_tools,
                    }
                break
            if res.get("summary"):
                execution_steps.append(res["summary"])
            if res.get("output_text"):
                ctx["last_output_text"] = res["output_text"]
                cap = 20000 if tname == "doc.read" else 3500
                observations.append(f"[{tname}]: {res['output_text'][:cap]}")
            for a in res.get("artifacts") or []:
                artifacts.append(a)
                ctx["last_artifact"] = a
                emit("artifact", a)
            if res.get("live_job"):
                live_job = res["live_job"]
            if res.get("action"):
                action = res["action"]
            if res.get("suggested_tool"):
                st = res["suggested_tool"]
                if st["route"] not in seen_tool_routes:
                    seen_tool_routes.add(st["route"])
                    suggested_tools.append(st)

    # Direct return for pure navigation, live_job, or pure media/vision/cv/legal single-step outputs
    if action or live_job or (len(plan) >= 1 and all(s["tool"] in ("image.process", "voxcpm.speak") for s in plan) and artifacts):
        final_text = ctx["last_output_text"] or (execution_steps[-1] if execution_steps else "Đã hoàn tất.")
        if len(plan) > 1 and all(s["tool"] == "image.process" for s in plan):
            final_text = f"**ZEROXAI** đã tự động phối hợp **{len(plan)} bước xử lý ảnh** liên tiếp:\n" + "\n".join(f"- {s}" for s in execution_steps)
        return {
            "content": final_text,
            "error": None,
            "execution_steps": execution_steps,
            "artifacts": artifacts,
            "live_job": live_job,
            "action": action,
            "skills_used": skill_names,
            "suggested_tools": suggested_tools,
        }

    if len(plan) == 1 and plan[0]["tool"] in ("legal.ask", "image.inspect", "cv.review", "accounting.extract") and ctx["last_output_text"]:
        return {
            "content": ctx["last_output_text"],
            "error": None,
            "execution_steps": execution_steps,
            "artifacts": artifacts,
            "live_job": None,
            "action": None,
            "skills_used": skill_names,
            "suggested_tools": suggested_tools,
        }

    # Step 4: Synthesize final grounded answer via Ollama (Streaming token-by-token + Native Vision!)
    emit("step", {"phase": "synthesize", "label": "Tổng hợp, rà soát & trả lời trực tiếp"})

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

    mem_block = memory_store.format_for_prompt(user_dir)
    obs_block = ("\n\n=== KẾT QUẢ THỰC THI CÔNG CỤ THẬT ===\n" + "\n\n".join(observations)) if observations else ""
    skill_block = ("\n\n=== HƯỚNG DẪN SKILL ĐANG KÍCH HOẠT ===\n" + "\n".join(f"[{s['name']}]: {s['instructions']}" for s in matched_skills)) if matched_skills else ""
    avail_tools = ", ".join(t["name"] for t in tool_registry.catalog_for_llm(user))

    system_prompt = (
        "Bạn là ZEROXAI — trợ lý AI trung tâm do buitienthanhdev phát triển. "
        f"Các công cụ thật tích hợp sẵn trong hệ thống của bạn gồm: {avail_tools}. "
        "Trả lời rõ ràng, ngắn gọn, chính xác bằng tiếng Việt (hoặc theo ngôn ngữ người dùng). "
        "Luôn xưng là ZEROXAI (của buitienthanhdev), không dùng tên SONXIT. "
        "NGUYÊN TẮC TRUNG THỰC TUYỆT ĐỐI: Chỉ báo cáo kết quả công cụ có thật trong mục KẾT QUẢ THỰC THI CÔNG CỤ THẬT; "
        "KHÔNG BAO GIỜ bịa đặt đã chạy hoặc tạo tệp nếu mục đó không có."
        + mem_block
        + skill_block
        + project_block
        + obs_block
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
    use_model = llm.pick_vision_model(model) if vision_images else model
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
                temperature=0.35,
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

    return {
        "content": ai_text if not ai_error else "",
        "error": ai_error,
        "execution_steps": execution_steps,
        "artifacts": artifacts,
        "live_job": live_job,
        "action": action,
        "skills_used": skill_names,
        "suggested_tools": suggested_tools,
    }
