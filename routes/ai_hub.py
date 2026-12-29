"""Open AI & Bot Tool Hub Gateway — cần đăng nhập admin (xem core.auth).

Turns PM Tools Hub (ZEROXAI) into an open tool-lending station for external AI agents,
MCP clients (Claude Code, Cursor, Antigravity, Windsurf, Cline), GPT Actions, LangChain,
and autonomous bots:
  - MCP Server (Streamable HTTP JSON-RPC 2.0 at `/mcp` + Legacy SSE at `/mcp/sse` & `/mcp/messages`)
  - Unified Tool Catalog & Synchronous Invocation (`/api/ai/status`, `/api/ai/tools`, `/api/ai/invoke`, `/api/ai/upload`)
  - OpenAPI 3.1 Specification (`/openapi.json`, `/.well-known/openapi.json`)
  - AI Plugin & MCP Discovery (`/.well-known/ai-plugin.json`, `/.well-known/mcp.json`)
  - LLM-Readable Documentation (`/llms.txt`, `/llms-full.txt`)
"""

import base64
import json
import mimetypes
import queue
import re
import threading
import time
import urllib.parse
import uuid
from pathlib import Path

from flask import Blueprint, Response, jsonify, request, stream_with_context
from werkzeug.utils import secure_filename

from core import (
    agent_orchestrator,
    auth,
    context_bus,
    gpu,
    idempotency,
    llm,
    memory_store,
    skills_loader,
    tool_registry,
)
from core import jobs as hub_jobs
from routes import workspace as ws

bp = Blueprint("ai_hub", __name__)

MCP_SERVER_NAME = "pm-tools-hub"
MCP_SERVER_VERSION = "2.0.0"
SUPPORTED_MCP_PROTOCOLS = ("2025-03-26", "2024-11-05")

_sse_sessions: dict[str, queue.Queue] = {}
_sse_lock = threading.Lock()

# Rich JSON Schemas for MCP & OpenAPI tool discovery
_FILE_INPUT_PROPS = {
    "file_id": {
        "type": "string",
        "description": "ID tệp đã tải lên qua /api/ai/upload (tùy chọn nếu đã truyền file_url hoặc file_base64).",
    },
    "file_url": {
        "type": "string",
        "description": "URL công khai (http/https) của tệp đầu vào để máy chủ tự tải về xử lý ngay.",
    },
    "file_base64": {
        "type": "string",
        "description": "Nội dung tệp mã hóa Base64 (hoặc Data URI) để gửi trực tiếp trong JSON.",
    },
    "filename": {
        "type": "string",
        "description": "Tên tệp kèm đuôi mở rộng khi gửi file_base64 hoặc file_url (vd: sample.png, audio.mp3, cv.pdf).",
    },
}

TOOL_JSON_SCHEMAS = {
    "image.process": {
        "type": "object",
        "properties": {
            "operation": {
                "type": "string",
                "enum": ["upscale", "background", "denoise", "deblur", "colorize", "face_restore", "enhance"],
                "default": "upscale",
                "description": "Phép xử lý ảnh AI: phóng nét (upscale), tách nền (background), khử nhiễu (denoise), khử mờ (deblur), tô màu (colorize), phục hồi khuôn mặt (face_restore).",
            },
            "scale": {
                "type": "string",
                "enum": ["2x", "4x"],
                "default": "4x",
                "description": "Hệ số phóng đại khi operation=upscale.",
            },
            **_FILE_INPUT_PROPS,
        },
    },
    "image.inspect": {
        "type": "object",
        "properties": {
            "question": {
                "type": "string",
                "description": "Câu hỏi hoặc yêu cầu OCR / phân tích hình ảnh.",
            },
            **_FILE_INPUT_PROPS,
        },
    },
    "whisper.transcribe": {
        "type": "object",
        "properties": {
            "language": {
                "type": "string",
                "default": "auto",
                "description": "Mã ngôn ngữ (vi, en, auto).",
            },
            **_FILE_INPUT_PROPS,
        },
    },
    "voxcpm.speak": {
        "type": "object",
        "required": ["text"],
        "properties": {
            "text": {"type": "string", "description": "Nội dung văn bản cần chuyển thành giọng nói (.wav 48kHz)."},
            "control": {
                "type": "string",
                "default": "giọng đọc truyền cảm, rõ ràng, tự nhiên",
                "description": "Mô tả phong cách giọng đọc.",
            },
        },
    },
    "video.enhance": {
        "type": "object",
        "properties": {
            "target_fps": {"type": "integer", "default": 120, "description": "FPS mục tiêu (24..120). 120 = tối thiểu 120, nguồn cao hơn giữ nguyên."},
            "scale": {"type": "integer", "enum": [1, 2, 4], "default": 2, "description": "Hệ số nâng độ phân giải video."},
            **_FILE_INPUT_PROPS,
        },
    },
    "legal.ask": {
        "type": "object",
        "required": ["question"],
        "properties": {
            "question": {
                "type": "string",
                "description": "Câu hỏi pháp luật Việt Nam (hệ thống tự động tra cứu BM25 + Vector RAG trên kho luật, nghị định, thông tư).",
            }
        },
    },
    "cv.review": {
        "type": "object",
        "properties": {
            "position": {"type": "string", "description": "Vị trí ứng tuyển hoặc JD để chấm độ phù hợp của CV."},
            **_FILE_INPUT_PROPS,
        },
    },
    "accounting.extract": {
        "type": "object",
        "properties": {
            **_FILE_INPUT_PROPS,
        },
    },
    "doc.read": {
        "type": "object",
        "properties": {
            **_FILE_INPUT_PROPS,
        },
    },
    "doc.ask": {
        "type": "object",
        "required": ["question"],
        "properties": {
            "question": {"type": "string", "description": "Câu hỏi về nội dung tài liệu."},
            "file_ids": {"type": "array", "items": {"type": "string"}, "description": "Nhiều tài liệu (tối đa 10)."},
            "top_k": {"type": "integer", "description": "Số đoạn truy xuất, mặc định 5."},
            "retrieve_only": {"type": "boolean", "description": "Chỉ trả các đoạn tìm được, không gọi LLM."},
            **_FILE_INPUT_PROPS,
        },
    },
    "excel.analyze": {
        "type": "object",
        "required": ["operation"],
        "properties": {
            "operation": {"type": "string", "enum": ["info", "preview", "stats", "query"]},
            "sheet": {"type": "string"},
            "where": {"type": "array", "items": {"type": "object", "properties": {"col": {"type": "string"}, "op": {"type": "string", "enum": ["==", "!=", ">", ">=", "<", "<=", "contains"]}, "value": {}}}},
            "group_by": {"description": "Tên cột hoặc danh sách cột."},
            "agg": {"type": "array", "items": {"type": "object", "properties": {"col": {"type": "string"}, "fn": {"type": "string", "enum": ["sum", "mean", "min", "max", "count", "median"]}}}},
            "sort": {"type": "object", "properties": {"col": {"type": "string"}, "desc": {"type": "boolean"}}},
            "limit": {"type": "integer"},
            "export": {"type": "boolean", "description": "Xuất kết quả query ra .xlsx."},
            **_FILE_INPUT_PROPS,
        },
    },
    "pdf.toolkit": {
        "type": "object",
        "required": ["operation"],
        "properties": {
            "operation": {"type": "string", "enum": ["info", "text", "merge", "extract", "rotate", "compress", "to_images"],
                          "description": "info: số trang/metadata · text: lấy chữ · merge: ghép (file_ids) · extract: tách trang (pages) · rotate (degrees) · compress: nén · to_images: xuất PNG."},
            "file_ids": {"type": "array", "items": {"type": "string"}, "description": "Danh sách file_id PDF (cho merge)."},
            "pages": {"type": "string", "description": "Khoảng trang, vd `1-3,5,8-`."},
            "degrees": {"type": "integer", "enum": [90, 180, 270], "description": "Góc xoay khi operation=rotate."},
            "dpi": {"type": "integer", "description": "50–200, khi operation=to_images."},
            **_FILE_INPUT_PROPS,
        },
    },
    "subtitle.convert": {
        "type": "object",
        "properties": {
            "format": {"type": "string", "enum": ["srt", "vtt"], "default": "srt", "description": "Định dạng đích."},
            "text": {"type": "string", "description": "Nội dung phụ đề SRT/VTT (hoặc dùng file_id)."},
            "shift_seconds": {"type": "number", "description": "Dịch mốc thời gian (giây, có thể âm)."},
            **_FILE_INPUT_PROPS,
        },
    },
    "doc.create_word": {
        "type": "object",
        "required": ["content"],
        "properties": {
            "title": {"type": "string", "description": "Tiêu đề tài liệu Word (.docx)."},
            "content": {"type": "string", "description": "Nội dung văn bản / Markdown cần xuất ra file Word (.docx)."},
        },
    },
    "doc.create_excel": {
        "type": "object",
        "required": ["headers", "rows"],
        "properties": {
            "title": {"type": "string", "description": "Tên bảng tính Excel (.xlsx)."},
            "headers": {"type": "array", "items": {"type": "string"}, "description": "Danh sách tên cột."},
            "rows": {
                "type": "array",
                "items": {"type": "array", "items": {}},
                "description": "Danh sách các dòng dữ liệu.",
            },
        },
    },
    "genreport.generate": {
        "type": "object",
        "required": ["raw_text"],
        "properties": {
            "raw_text": {"type": "string", "description": "Ghi chú công việc thô cần mở rộng thành báo cáo tiến độ kỹ thuật (.docx)."},
            "full_name": {"type": "string", "description": "Họ tên người lập báo cáo."},
            "department": {"type": "string", "description": "Phòng ban."},
            "position": {"type": "string", "description": "Chức vụ."},
            "report_date": {"type": "string", "description": "Ngày báo cáo."},
        },
    },
    "python.run_analysis": {
        "type": "object",
        "required": ["code"],
        "properties": {
            "code": {"type": "string", "description": "Mã Python cần thực thi trong sandbox để tính toán số liệu, thống kê, xử lý JSON/CSV/XLSX."},
            **_FILE_INPUT_PROPS,
        },
    },
    "web.search": {
        "type": "object",
        "required": ["query"],
        "properties": {
            "query": {"type": "string", "description": "Từ khóa tìm kiếm Internet."},
            "max_results": {"type": "integer", "default": 5, "description": "Số kết quả tối đa (1..8)."},
        },
    },
    "web.fetch_page": {
        "type": "object",
        "required": ["url"],
        "properties": {
            "url": {"type": "string", "description": "Đường dẫn URL công khai (http/https) cần đọc văn bản sạch."}
        },
    },
    "trading.analyze": {
        "type": "object",
        "required": ["question"],
        "properties": {
            "question": {"type": "string", "description": "Câu hỏi phân tích thị trường, kế hoạch giao dịch hoặc quản trị rủi ro."},
            "skill_id": {"type": "string", "description": "Mã skill trong bộ 74 kỹ năng Trading AI (tùy chọn)."},
            "data": {"type": "string", "description": "Số liệu giá, danh mục hoặc nhật ký lệnh đính kèm (tùy chọn)."},
        },
    },
    "chat.ask": {
        "type": "object",
        "required": ["prompt"],
        "properties": {
            "prompt": {"type": "string", "description": "Yêu cầu gửi tới Local LLM trên GPU máy chủ."},
            "system": {"type": "string", "description": "System prompt tùy chọn."},
        },
    },
    "project.search_knowledge": {
        "type": "object",
        "required": ["query"],
        "properties": {
            "query": {"type": "string", "description": "Truy vấn tìm kiếm ngữ nghĩa trong kho tệp workspace hiện tại."}
        },
    },
    "project.manage": {
        "type": "object",
        "properties": {
            "operation": {
                "type": "string",
                "enum": ["list", "create", "add_tasks", "complete_task"],
                "default": "list",
                "description": "Thao tác quản trị dự án PM.",
            },
            "name": {"type": "string", "description": "Tên dự án mới (khi operation=create)."},
            "description": {"type": "string", "description": "Mô tả dự án."},
            "tasks": {"type": "array", "items": {"type": "string"}, "description": "Danh sách tiêu đề các đầu việc cần thêm."},
            "task_title": {"type": "string", "description": "Tên đầu việc cần thêm hoặc đánh dấu hoàn thành."},
            "project_id": {"type": "string", "description": "ID dự án (bỏ trống sẽ lấy dự án gần nhất)."},
        },
    },
    "memory.manage": {
        "type": "object",
        "properties": {
            "operation": {
                "type": "string",
                "enum": ["remember", "search", "list"],
                "default": "search",
                "description": "Lưu ghi nhớ dài hạn hoặc tìm kiếm lại theo ngữ cảnh.",
            },
            "text": {"type": "string", "description": "Nội dung cần ghi nhớ (khi operation=remember)."},
            "query": {"type": "string", "description": "Từ khóa tìm kiếm ký ức."},
            "category": {"type": "string", "description": "Nhóm ký ức (tùy chọn)."},
        },
    },
    "worldview.briefing": {
        "type": "object",
        "required": ["topic"],
        "properties": {
            "topic": {"type": "string", "description": "Chủ đề hoặc vấn đề cần phân tích đa chiều '5 phút chuyện thế giới'."}
        },
    },
    "webdesigner.inspect_url": {
        "type": "object",
        "required": ["url"],
        "properties": {
            "url": {"type": "string", "description": "URL công khai (http/https) cần bóc tách cấu trúc UI/UX, tiêu đề và bảng mã màu."}
        },
    },
}

FILE_ACCEPTING_TOOLS = {
    "image.process",
    "image.inspect",
    "whisper.transcribe",
    "video.enhance",
    "cv.review",
    "accounting.extract",
    "doc.read",
    "python.run_analysis",
    "pdf.toolkit",
    "subtitle.convert",
    "doc.ask",
    "excel.analyze",
}


def _base_url() -> str:
    proto = request.headers.get("X-Forwarded-Proto", request.scheme)
    host = request.headers.get("X-Forwarded-Host", request.host)
    return f"{proto}://{host}".rstrip("/")


def _mcp_name(dot_name: str) -> str:
    return dot_name.replace(".", "_")


def _resolve_tool_name(raw_name: str) -> str | None:
    name = (raw_name or "").strip()
    if name in tool_registry.TOOLS and not tool_registry.TOOLS[name].get("external"):
        return name
    for k, spec in tool_registry.TOOLS.items():
        if _mcp_name(k) == name and not spec.get("external"):
            return k
    return None  # tool của MCP bên thứ ba không xuất ngược ra cổng AI của ZEROXAI


def _public_tool_list() -> list[dict]:
    from core import module_manifest

    base = _base_url()
    items = []
    for dot_name, spec in tool_registry.TOOLS.items():
        if dot_name == "ui.open_module" or spec.get("external"):
            continue
        mcp_id = _mcp_name(dot_name)
        schema = TOOL_JSON_SCHEMAS.get(
            dot_name,
            {
                "type": "object",
                "properties": {k: {"type": "string", "description": str(v)} for k, v in (spec.get("params") or {}).items()},
            },
        )
        items.append(
            {
                "name": dot_name,
                "mcp_name": mcp_id,
                "module": spec.get("module_id"),
                "category": module_manifest.tool_category(dot_name, spec.get("module_id")),
                "description": spec.get("description", ""),
                "inputSchema": schema,
                "invoke_url": f"{base}/api/ai/tools/{mcp_id}",
            }
        )
    return items


def _save_bytes_to_workspace(raw_bytes: bytes, orig_name: str, source: str = "AI Agent Upload") -> dict:
    user = auth.current_user()
    udir = ws._user_dir()
    upload_dir = Path(hub_jobs.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)

    safe = secure_filename(orig_name) or "input.bin"
    ext = Path(safe).suffix.lower() or ".bin"
    stored_name = f"ai_{uuid.uuid4().hex[:12]}{ext}"
    out_path = upload_dir / stored_name
    out_path.write_bytes(raw_bytes)

    art = ws._register_workspace_artifact(udir, user, orig_name or safe, stored_name, source=source)
    art["full_url"] = f"{_base_url()}{art['url']}"
    return art


def _ingest_inline_file(args: dict) -> dict:
    """Allow bots/MCP callers to pass `file_base64` or `file_url` directly inside tool arguments."""
    if args.get("file_base64"):
        b64_str = str(args["file_base64"]).strip()
        mime_hint = None
        if b64_str.startswith("data:") and "," in b64_str:
            header, b64_str = b64_str.split(",", 1)
            m = re.match(r"data:([^;]+)", header)
            if m:
                mime_hint = m.group(1)
        raw = base64.b64decode(b64_str)
        fname = str(args.get("filename") or "").strip()
        if not fname:
            guessed_ext = (mimetypes.guess_extension(mime_hint or "") if mime_hint else None) or ".bin"
            fname = f"upload{guessed_ext}"
        return _save_bytes_to_workspace(raw, fname, source="AI Base64 Input")

    if args.get("file_url"):
        from core import netguard

        url = str(args["file_url"]).strip()
        try:
            raw, ctype, url = netguard.fetch(url, timeout=45, headers={"User-Agent": "PMToolsHub-AI-Fetcher/2.0"})
        except netguard.Blocked as e:
            raise ValueError(f"file_url bị chặn: {e}") from None

        fname = str(args.get("filename") or "").strip()
        if not fname:
            parsed_path = urllib.parse.urlparse(url).path
            fname = Path(parsed_path).name or "remote_file"
            if "." not in fname:
                ext = mimetypes.guess_extension(ctype) or ".bin"
                fname = f"{fname}{ext}"
        return _save_bytes_to_workspace(raw, fname, source="AI URL Input")

    return {}


def _enrich_urls(result: dict) -> dict:
    base = _base_url()
    for art in result.get("artifacts") or []:
        if isinstance(art, dict) and art.get("url") and not art.get("full_url"):
            art["full_url"] = f"{base}{art['url']}"
    rep = result.get("report")
    if isinstance(rep, dict) and rep.get("download_url") and not rep.get("full_download_url"):
        rep["full_download_url"] = f"{base}{rep['download_url']}"
    return result


def invoke_hub_tool(raw_tool_name: str, arguments: dict) -> tuple[dict, int]:
    dot_name = _resolve_tool_name(raw_tool_name)
    if not dot_name:
        return {
            "ok": False,
            "error": f"Không tìm thấy công cụ `{raw_tool_name}`. Xem danh sách tại GET /api/ai/tools.",
            "available_tools": [t["mcp_name"] for t in _public_tool_list()],
        }, 404

    args = dict(arguments or {})
    user = auth.current_user()
    udir = ws._user_dir()

    if dot_name in FILE_ACCEPTING_TOOLS and (args.get("file_base64") or args.get("file_url")):
        try:
            uploaded = _ingest_inline_file(args)
            if uploaded.get("id"):
                args["file_id"] = uploaded["id"]
        except Exception as exc:
            return {"ok": False, "error": f"Không thể nạp tệp đầu vào: {exc}"}, 400

    all_files = ws._read_store("files", [])
    model = ws._pick_model()

    def reg_art(orig_name, stored_name, source="PM Tools AI Hub", extra=None):
        return ws._register_workspace_artifact(udir, user, orig_name, stored_name, source=source, extra=extra)

    ctx = {
        "user": user,
        "user_dir": udir,
        "project_id": args.get("project_id"),
        "prompt": str(args.get("question") or args.get("prompt") or args.get("query") or args.get("text") or ""),
        "attachments": [],
        "history": [],
        "all_files": all_files,
        "model": model,
        "register_artifact": reg_art,
        "last_artifact": None,
        "last_output_text": "",
    }

    t0 = time.time()
    result = tool_registry.execute_tool(dot_name, args, ctx)
    result = _enrich_urls(dict(result))
    result["tool"] = dot_name
    result["mcp_tool"] = _mcp_name(dot_name)
    result["elapsed_ms"] = round((time.time() - t0) * 1000, 1)
    if result.get("experience_id"):
        result["feedback_url"] = "/api/brain/feedback"  # POST {experience_id, rating: 1|-1, note} để hệ thống học
    if not result.get("ok"):
        try:  # bot gọi sai: kèm kinh nghiệm đã học về công cụ này để nó tự sửa tham số
            from core import brain

            tips = brain.recall(user, f"{dot_name} {result.get('error') or ''}", tools=[dot_name], limit=3)
            if tips:
                result["lessons"] = [t["text"] for t in tips]
        except Exception:
            pass
    return result, (200 if result.get("ok") else 400)


def _substitute_pipeline_vars(obj, step_outputs: list[dict], last_text: str, last_file_id: str | None):
    """Resolve `{{prev.output_text}}`, `{{prev.file_id}}`, `{{step_1.output_text}}`, `{{step_1.file_id}}` in pipeline args."""
    if isinstance(obj, str):
        out = obj.replace("{{prev.output_text}}", last_text).replace("{{prev.file_id}}", last_file_id or "")
        for idx, prev in enumerate(step_outputs, 1):
            out = out.replace(f"{{{{step_{idx}.output_text}}}}", str(prev.get("output_text") or ""))
            arts = prev.get("artifacts") or []
            fid = arts[0].get("id", "") if arts and isinstance(arts[0], dict) else ""
            out = out.replace(f"{{{{step_{idx}.file_id}}}}", str(fid))
        return out
    if isinstance(obj, dict):
        return {k: _substitute_pipeline_vars(v, step_outputs, last_text, last_file_id) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_substitute_pipeline_vars(v, step_outputs, last_text, last_file_id) for v in obj]
    return obj


def run_hub_pipeline(steps: list, *, top_payload: dict | None = None, continue_on_error: bool = False) -> tuple[dict, int]:
    """Execute a chained multi-tool pipeline where each step automatically shares `$last_output` & `$last_artifact`."""
    if not isinstance(steps, list) or not steps:
        return {"ok": False, "error": "Cần danh sách `steps` (1..8 bước) để chạy pipeline liên kết."}, 400
    if len(steps) > 8:
        return {"ok": False, "error": "Pipeline tối đa 8 bước trong một lần gọi."}, 400

    user = auth.current_user()
    udir = ws._user_dir()
    top = dict(top_payload or {})
    initial_art = None
    if top.get("file_base64") or top.get("file_url"):
        try:
            initial_art = _ingest_inline_file(top)
        except Exception as exc:
            return {"ok": False, "error": f"Không thể nạp tệp đầu vào cho pipeline: {exc}"}, 400

    all_files = ws._read_store("files", [])
    model = ws._pick_model()

    def reg_art(orig_name, stored_name, source="PM Tools AI Pipeline", extra=None):
        art = ws._register_workspace_artifact(udir, user, orig_name, stored_name, source=source, extra=extra)
        all_files.insert(0, art)
        return art

    ctx = {
        "user": user,
        "user_dir": udir,
        "project_id": top.get("project_id"),
        "prompt": str(top.get("goal") or top.get("prompt") or ""),
        "attachments": [initial_art] if initial_art else [],
        "history": [],
        "all_files": all_files,
        "model": model,
        "register_artifact": reg_art,
        "last_artifact": initial_art,
        "last_output_text": "",
    }

    t0 = time.time()
    step_results = []
    collected_artifacts = []
    all_ok = True

    for idx, raw_step in enumerate(steps, 1):
        if not isinstance(raw_step, dict):
            return {"ok": False, "error": f"Bước {idx} không phải JSON object hợp lệ."}, 400
        raw_name = str(raw_step.get("tool") or raw_step.get("name") or "").strip()
        dot_name = _resolve_tool_name(raw_name)
        if not dot_name:
            return {"ok": False, "error": f"Bước {idx}: không tìm thấy công cụ `{raw_name}`."}, 404

        raw_args = raw_step.get("arguments") if isinstance(raw_step.get("arguments"), dict) else (raw_step.get("args") or {})
        last_fid = (ctx["last_artifact"] or {}).get("id") if isinstance(ctx.get("last_artifact"), dict) else None
        args = _substitute_pipeline_vars(dict(raw_args), step_results, ctx["last_output_text"], last_fid)

        if dot_name in FILE_ACCEPTING_TOOLS and (args.get("file_base64") or args.get("file_url")):
            try:
                up = _ingest_inline_file(args)
                if up.get("id"):
                    args["file_id"] = up["id"]
                    all_files.insert(0, up)
            except Exception as exc:
                return {"ok": False, "error": f"Bước {idx}: lỗi nạp tệp: {exc}"}, 400

        st0 = time.time()
        res = _enrich_urls(dict(tool_registry.execute_tool(dot_name, args, ctx)))
        res["step"] = idx
        res["tool"] = dot_name
        res["mcp_tool"] = _mcp_name(dot_name)
        res["elapsed_ms"] = round((time.time() - st0) * 1000, 1)
        step_results.append(res)

        if not res.get("ok"):
            all_ok = False
            if not continue_on_error:
                break
            continue

        if res.get("output_text"):
            if dot_name not in ("doc.create_word", "doc.create_excel", "voxcpm.speak") or not ctx["last_output_text"]:
                ctx["last_output_text"] = res["output_text"]
        for art in res.get("artifacts") or []:
            collected_artifacts.append(art)
            ctx["last_artifact"] = art

    out = {
        "ok": all_ok,
        "steps_completed": len(step_results),
        "steps_total": len(steps),
        "final_output_text": ctx["last_output_text"],
        "artifacts": collected_artifacts,
        "steps": step_results,
        "elapsed_ms": round((time.time() - t0) * 1000, 1),
    }
    return out, (200 if all_ok else 400)


def run_hub_smart_agent(payload: dict) -> tuple[dict, int]:
    """Run ZEROXAI Multi-Round ReAct Orchestrator autonomously for external AI / Bot callers."""
    goal = str(payload.get("goal") or payload.get("prompt") or payload.get("question") or "").strip()
    if not goal:
        return {"ok": False, "error": "Thiếu trường `goal` (mục tiêu cần hệ thống AI giải quyết)."}, 400

    user = auth.current_user()
    udir = ws._user_dir()
    attachments = []
    if payload.get("file_base64") or payload.get("file_url"):
        try:
            art = _ingest_inline_file(payload)
            if art:
                attachments.append(art)
        except Exception as exc:
            return {"ok": False, "error": f"Không thể nạp tệp đính kèm: {exc}"}, 400
    elif payload.get("file_id"):
        all_f = ws._read_store("files", [])
        found = next((f for f in all_f if f.get("id") == payload["file_id"]), None)
        if found:
            attachments.append(found)

    all_files = ws._read_store("files", [])
    projects = ws._read_store("projects", [])
    pid = payload.get("project_id")
    project = next((p for p in projects if p.get("id") == pid), None) if pid else None
    model = ws._pick_model(payload.get("model"))

    def reg_art(orig_name, stored_name, source="ZEROXAI Smart Agent", extra=None):
        art = ws._register_workspace_artifact(udir, user, orig_name, stored_name, project_id=pid, source=source, extra=extra)
        all_files.insert(0, art)
        return art

    history = payload.get("history") if isinstance(payload.get("history"), list) else []
    history = [m for m in history[-8:] if isinstance(m, dict) and m.get("role") in ("user", "assistant")]
    history.append({"role": "user", "content": goal, "attachments": attachments})

    t0 = time.time()
    agent_res = agent_orchestrator.run_agent(
        prompt=goal,
        history=history,
        attachments=attachments,
        project=project,
        all_files=all_files,
        user=user,
        user_dir=udir,
        model=model,
        register_artifact=reg_art,
    )
    enriched = _enrich_urls(dict(agent_res))
    ok = not bool(enriched.get("error"))
    return {
        "ok": ok,
        "goal": goal,
        "output_text": enriched.get("content") or "",
        "error": enriched.get("error"),
        "tools_executed": enriched.get("tools_executed") or [],
        "react_rounds": enriched.get("react_rounds", 0),
        "skills_used": enriched.get("skills_used") or [],
        "execution_steps": enriched.get("execution_steps") or [],
        "artifacts": enriched.get("artifacts") or [],
        "live_job": enriched.get("live_job"),
        "elapsed_ms": round((time.time() - t0) * 1000, 1),
    }, (200 if ok else 503)


# ── 1. Unified REST API for AI & Bots (/api/ai/*) ────────────────
@bp.route("/api/ai/status", methods=["GET"])
def ai_hub_status():
    base = _base_url()
    tools = _public_tool_list()
    return jsonify(
        {
            "ok": True,
            "name": "PM Tools Hub — Open AI & Bot Tool Station",
            "free_100_percent": False,
            "auth_required": auth.login_required(),
            "registration_required": False,
            "rate_limit": "per-IP sliding window (xem core/ratelimit.py)",
            "bot_access": "open",
            "cors": "*",
            "tool_count": len(tools),
            "skills_count": len(skills_loader.list_skills(include_disabled=False)),
            "intelligence": {
                "react_multi_round": True,
                "context_bus_linked": True,
                "self_healing_python": True,
                "auto_table_to_excel_word": True,
            },
            "gpu": gpu.status(),
            "endpoints": {
                "mcp_http": f"{base}/mcp",
                "mcp_sse": f"{base}/mcp/sse",
                "openai_base_url": f"{base}/v1",
                "openai_chat_completions": f"{base}/v1/chat/completions",
                "a2a_agent_card": f"{base}/.well-known/agent.json",
                "smart_agent": f"{base}/api/ai/agent",
                "multi_tool_pipeline": f"{base}/api/ai/pipeline",
                "context_bus": f"{base}/api/ai/context",
                "tools_catalog": f"{base}/api/ai/tools",
                "invoke_tool": f"{base}/api/ai/invoke",
                "upload_file": f"{base}/api/ai/upload",
                "openapi": f"{base}/openapi.json",
                "llms_txt": f"{base}/llms.txt",
                "llms_full_txt": f"{base}/llms-full.txt",
            },
            "optional_headers": {
                "X-Agent-Id": "Tên định danh tùy chọn (vd: my-claude-bot) nếu AI muốn tách riêng không gian lưu tệp/dự án mà không cần đăng ký."
            },
        }
    )


@bp.route("/api/ai/tools", methods=["GET"])
def ai_hub_tools():
    tools = _public_tool_list()
    return jsonify(
        {
            "ok": True,
            "auth_required": auth.login_required(),
            "rate_limit": "per-IP sliding window (xem core/ratelimit.py)",
            "count": len(tools),
            "tools": tools,
        }
    )


# ── MCP bên ngoài mà ZEROXAI dùng (client) — chỉ admin thêm/sửa/xoá ──
@bp.route("/api/ai/mcp/servers", methods=["GET"])
def mcp_servers_list():
    from core import mcp_client

    admin = auth.real_admin()
    return jsonify({"ok": True, "admin": admin, "servers": mcp_client.overview(admin)})


@bp.route("/api/ai/mcp/servers", methods=["POST"])
def mcp_servers_upsert():
    from core import mcp_client

    if not auth.real_admin():
        return jsonify({"ok": False, "error": "Chỉ quản trị viên mới thêm/sửa MCP server."}), 403
    try:
        srv = mcp_client.upsert_server(request.get_json(silent=True) or {})
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    report = mcp_client.refresh(only=srv["id"]) if srv["enabled"] else {}
    return jsonify({"ok": True, "server": srv["id"], "refresh": report, "servers": mcp_client.overview(True)})


@bp.route("/api/ai/mcp/servers/<sid>", methods=["DELETE"])
def mcp_servers_delete(sid):
    from core import mcp_client

    if not auth.real_admin():
        return jsonify({"ok": False, "error": "Chỉ quản trị viên mới gỡ MCP server."}), 403
    mcp_client.remove_server(sid)
    mcp_client.register(tool_registry.TOOLS)
    return jsonify({"ok": True, "servers": mcp_client.overview(True)})


@bp.route("/api/ai/mcp/refresh", methods=["POST"])
def mcp_servers_refresh():
    from core import mcp_client

    if not auth.real_admin():
        return jsonify({"ok": False, "error": "Chỉ quản trị viên mới làm mới MCP."}), 403
    return jsonify({"ok": True, "refresh": mcp_client.refresh(), "servers": mcp_client.overview(True)})


@bp.route("/api/ai/reach/doctor", methods=["GET"])
def reach_doctor():
    """Kiểm tra sức khoẻ các kênh đọc Internet (YouTube, GitHub, Hacker News, báo VN). Chỉ admin: mỗi lần gọi ra mạng."""
    from core import reach

    if not auth.real_admin():
        return jsonify({"ok": False, "error": "Chỉ quản trị viên mới kiểm tra kênh."}), 403
    return jsonify({"ok": True, "channels": reach.doctor()})


@bp.route("/api/ai/mcp/audit", methods=["GET"])
def mcp_audit():
    from core import mcp_client

    if not auth.real_admin():
        return jsonify({"ok": False, "error": "Chỉ quản trị viên mới xem nhật ký MCP."}), 403
    return jsonify({"ok": True, "entries": mcp_client.audit_tail(200)})


@bp.route("/api/ai/upload", methods=["POST"])
def ai_hub_upload():
    """Universal file upload for bots & AI: accepts multipart `file`, JSON `file_base64`, or JSON `file_url`."""
    if "file" in request.files:
        f = request.files["file"]
        if not f or not f.filename:
            return jsonify({"ok": False, "error": "Chưa chọn tệp tải lên."}), 400
        art = _save_bytes_to_workspace(f.read(), f.filename, source="AI Multipart Upload")
        return jsonify({"ok": True, "file_id": art["id"], "file": art})

    data = request.get_json(silent=True) or {}
    if data.get("file_base64") or data.get("file_url"):
        try:
            art = _ingest_inline_file(data)
            return jsonify({"ok": True, "file_id": art["id"], "file": art})
        except Exception as exc:
            return jsonify({"ok": False, "error": str(exc)}), 400

    return jsonify(
        {
            "ok": False,
            "error": "Gửi multipart/form-data với trường `file`, hoặc JSON với `file_base64` / `file_url`.",
        }
    ), 400


@bp.route("/api/ai/invoke", methods=["POST"])
def ai_hub_invoke():
    data = request.get_json(silent=True) or {}
    tool_name = str(data.get("tool") or data.get("name") or "").strip()
    if not tool_name:
        return jsonify({"ok": False, "error": "Thiếu trường `tool` (vd: `legal_ask`, `whisper_transcribe`, `image_process`)."}), 400
    arguments = data.get("arguments") if isinstance(data.get("arguments"), dict) else data.get("params")
    if not isinstance(arguments, dict):
        arguments = {k: v for k, v in data.items() if k not in ("tool", "name", "arguments", "params")}
    res, code = _invoke_idempotent(tool_name, arguments)
    return jsonify(res), code


def _invoke_idempotent(tool_name, arguments):
    user = auth.current_user() or {}
    return idempotency.run(user.get("email"), request.headers.get("Idempotency-Key"), tool_name, arguments,
                           lambda: invoke_hub_tool(tool_name, arguments))


@bp.route("/api/ai/tools/<path:tool_name>", methods=["POST"])
def ai_hub_invoke_named(tool_name: str):
    data = request.get_json(silent=True) or {}
    arguments = data.get("arguments") if isinstance(data.get("arguments"), dict) else data
    res, code = _invoke_idempotent(tool_name, arguments)
    return jsonify(res), code


@bp.route("/api/ai/pipeline", methods=["POST"])
def ai_hub_pipeline():
    """Chain multiple tools in one call with automatic `$last_output` / `$last_artifact` & `{{step_N.output_text}}` linking."""
    data = request.get_json(silent=True) or {}
    res, code = run_hub_pipeline(
        data.get("steps") or [],
        top_payload=data,
        continue_on_error=bool(data.get("continue_on_error", False)),
    )
    return jsonify(res), code


@bp.route("/api/ai/agent", methods=["POST"])
def ai_hub_smart_agent():
    """Autonomous multi-round ReAct agent that plans, links tools, self-corrects, and synthesizes."""
    data = request.get_json(silent=True) or {}
    res, code = run_hub_smart_agent(data)
    return jsonify(res), code


@bp.route("/api/ai/context", methods=["GET"])
def ai_hub_context():
    """Inspect the shared Cross-Tool Context Bus & Memory for the current workspace / X-Agent-Id."""
    udir = ws._user_dir()
    q = str(request.args.get("q") or "").strip()
    entries = context_bus.relevant_entries(udir, query=q, limit=20) if q else context_bus.list_entries(udir, limit=20)
    memories = memory_store.search_memories(udir, query=q, limit=20)
    return jsonify(
        {
            "ok": True,
            "agent": auth.current_user()["email"],
            "context_entries": entries,
            "memories": memories,
            "skills": [{"id": s["id"], "name": s["name"], "tools": s["tools"]} for s in skills_loader.list_skills(include_disabled=False)],
        }
    )


# ── 2. Model Context Protocol (MCP) Server (/mcp & /mcp/sse) ─────
def _mcp_tools_payload() -> list[dict]:
    mcp_tools = [
        {
            "name": t["mcp_name"],
            "description": f"[{t['module']}] {t['description']}",
            "inputSchema": t["inputSchema"],
        }
        for t in _public_tool_list()
    ]
    mcp_tools.extend(
        [
            {
                "name": "file_upload",
                "description": "[files] Tải tệp lên PM Tools Hub bằng file_url công khai hoặc file_base64 để nhận file_id và full_url.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "file_url": {"type": "string", "description": "URL công khai (http/https) của tệp cần nạp."},
                        "file_base64": {"type": "string", "description": "Chuỗi Base64 của tệp cần nạp."},
                        "filename": {"type": "string", "description": "Tên tệp kèm phần mở rộng (vd: audio.mp3, doc.pdf)."},
                    },
                },
            },
            {
                "name": "ai_run_pipeline",
                "description": "[orchestrator] Chạy chuỗi nhiều công cụ liên kết chặt chẽ trong 1 lần gọi (tự động nối `$last_output`, `$last_artifact`, `{{prev.output_text}}`, tự chuyển bảng sang Excel/Word).",
                "inputSchema": {
                    "type": "object",
                    "required": ["steps"],
                    "properties": {
                        "steps": {
                            "type": "array",
                            "description": "Danh sách các bước công cụ chạy nối tiếp (1..8 bước).",
                            "items": {
                                "type": "object",
                                "required": ["tool"],
                                "properties": {
                                    "tool": {"type": "string", "description": "Tên công cụ (vd: doc_read, legal_ask, python_run_analysis, doc_create_excel)."},
                                    "arguments": {"type": "object", "description": "Tham số của bước đó."},
                                },
                            },
                        },
                        **_FILE_INPUT_PROPS,
                    },
                },
            },
            {
                "name": "ai_smart_agent",
                "description": "[orchestrator] Giao một mục tiêu phức tạp bằng ngôn ngữ tự nhiên cho hệ thống ReAct AI tự động lập kế hoạch đa vòng, phối hợp nhiều công cụ (Đọc file, Pháp luật, Kế toán, Python, Web, Xuất Word/Excel/Voice) và tổng hợp kết quả.",
                "inputSchema": {
                    "type": "object",
                    "required": ["goal"],
                    "properties": {
                        "goal": {"type": "string", "description": "Mục tiêu hoặc nhiệm vụ phức tạp cần giải quyết trọn gói."},
                        **_FILE_INPUT_PROPS,
                    },
                },
            },
        ]
    )
    return mcp_tools


def _handle_mcp_rpc(msg: dict) -> dict | None:
    if not isinstance(msg, dict):
        return {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "Invalid Request"}}

    method = msg.get("method")
    req_id = msg.get("id")
    params = msg.get("params") if isinstance(msg.get("params"), dict) else {}

    # JSON-RPC notifications (no "id") produce no response object
    if "id" not in msg:
        return None

    if method == "initialize":
        client_ver = str(params.get("protocolVersion") or "")
        negotiated = client_ver if client_ver in SUPPORTED_MCP_PROTOCOLS else SUPPORTED_MCP_PROTOCOLS[0]
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": negotiated,
                "capabilities": {
                    "tools": {"listChanged": False},
                    "resources": {"listChanged": False},
                    "prompts": {"listChanged": False},
                },
                "serverInfo": {
                    "name": MCP_SERVER_NAME,
                    "version": MCP_SERVER_VERSION,
                },
                "instructions": (
                    "PM Tools Hub (ZEROXAI) là trạm công cụ AI, cần đăng nhập admin (Authorization: Basic, hoặc Bearer tên:mật khẩu), "
                    "không giới hạn cứng nhưng có giới hạn tốc độ theo IP (HTTP 429 + Retry-After khi vượt). Mọi công cụ xử lý tệp đều nhận trực tiếp `file_url` hoặc `file_base64`."
                ),
            },
        }

    if method == "ping":
        return {"jsonrpc": "2.0", "id": req_id, "result": {}}

    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": _mcp_tools_payload()}}

    if method == "tools/call":
        tname = str(params.get("name") or "").strip()
        targs = params.get("arguments") if isinstance(params.get("arguments"), dict) else {}
        if tname == "file_upload":
            try:
                art = _ingest_inline_file(targs)
                if not art:
                    return {
                        "jsonrpc": "2.0",
                        "id": req_id,
                        "result": {
                            "isError": True,
                            "content": [{"type": "text", "text": "Cần cung cấp `file_url` hoặc `file_base64`."}],
                        },
                    }
                res = {"ok": True, "file_id": art["id"], "file": art}
                return {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "isError": False,
                        "content": [{"type": "text", "text": json.dumps(res, ensure_ascii=False, indent=2)}],
                        "structuredContent": res,
                    },
                }
            except Exception as exc:
                return {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {"isError": True, "content": [{"type": "text", "text": f"Lỗi tải tệp: {exc}"}]},
                }

        if tname == "ai_run_pipeline":
            res, _ = run_hub_pipeline(targs.get("steps") or [], top_payload=targs, continue_on_error=bool(targs.get("continue_on_error", False)))
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "isError": not bool(res.get("ok")),
                    "content": [{"type": "text", "text": res.get("final_output_text") or json.dumps(res, ensure_ascii=False)}],
                    "structuredContent": res,
                },
            }

        if tname == "ai_smart_agent":
            res, _ = run_hub_smart_agent(targs)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "isError": not bool(res.get("ok")),
                    "content": [{"type": "text", "text": res.get("output_text") or res.get("error") or ""}],
                    "structuredContent": res,
                },
            }

        res, _ = invoke_hub_tool(tname, targs)
        lines = []
        if res.get("summary"):
            lines.append(str(res["summary"]))
        if res.get("output_text"):
            lines.append(str(res["output_text"]))
        if res.get("error"):
            lines.append(f"Lỗi: {res['error']}")
        for art in res.get("artifacts") or []:
            if isinstance(art, dict):
                lines.append(f"Artifact: {art.get('name')} -> {art.get('full_url') or art.get('url')} (file_id: {art.get('id')})")
        rep = res.get("report")
        if isinstance(rep, dict) and rep.get("full_download_url"):
            lines.append(f"Report DOCX: {rep['full_download_url']}")
        text_out = "\n\n".join(lines).strip() or json.dumps(res, ensure_ascii=False)
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "isError": not bool(res.get("ok")),
                "content": [{"type": "text", "text": text_out}],
                "structuredContent": res,
            },
        }

    if method == "resources/list":
        base = _base_url()
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "resources": [
                    {
                        "uri": "pmtools://docs/llms.txt",
                        "name": "PM Tools Hub LLM Guide",
                        "description": f"Hướng dẫn sử dụng toàn bộ công cụ cho AI & Bot ({base}/llms.txt)",
                        "mimeType": "text/markdown",
                    },
                    {
                        "uri": "pmtools://docs/openapi.json",
                        "name": "PM Tools Hub OpenAPI 3.1",
                        "description": f"Đặc tả OpenAPI 3.1 ({base}/openapi.json)",
                        "mimeType": "application/json",
                    },
                ]
            },
        }

    if method == "resources/read":
        uri = str(params.get("uri") or "")
        if uri == "pmtools://docs/llms.txt":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"contents": [{"uri": uri, "mimeType": "text/markdown", "text": _build_llms_txt(full=True)}]},
            }
        if uri == "pmtools://docs/openapi.json":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "contents": [
                        {
                            "uri": uri,
                            "mimeType": "application/json",
                            "text": json.dumps(_build_openapi_spec(), ensure_ascii=False, indent=2),
                        }
                    ]
                },
            }
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32602, "message": f"Unknown resource URI: {uri}"}}

    if method == "prompts/list":
        return {"jsonrpc": "2.0", "id": req_id, "result": {"prompts": []}}

    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}


@bp.route("/mcp", methods=["GET", "POST", "DELETE"])
def mcp_endpoint():
    """Streamable HTTP MCP endpoint (supports single JSON-RPC, batch JSON-RPC, and GET metadata/SSE)."""
    if request.method == "DELETE":
        return "", 204

    if request.method == "GET":
        if "text/event-stream" in (request.headers.get("Accept") or ""):
            return mcp_sse_connect()
        base = _base_url()
        return jsonify(
            {
                "protocol": "mcp",
                "transport": "streamable-http",
                "name": MCP_SERVER_NAME,
                "version": MCP_SERVER_VERSION,
                "auth_required": auth.login_required(),
                "endpoint": f"{base}/mcp",
                "sse_endpoint": f"{base}/mcp/sse",
                "tools_count": len(_mcp_tools_payload()),
            }
        )

    payload = request.get_json(force=True, silent=True)
    if payload is None:
        return jsonify({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}), 400

    session_id = request.headers.get("Mcp-Session-Id") or uuid.uuid4().hex
    if isinstance(payload, list):
        responses = [r for item in payload if (r := _handle_mcp_rpc(item)) is not None]
        if not responses:
            return Response("", status=202, headers={"Mcp-Session-Id": session_id})
        resp = jsonify(responses)
        resp.headers["Mcp-Session-Id"] = session_id
        return resp

    reply = _handle_mcp_rpc(payload)
    if reply is None:
        return Response("", status=202, headers={"Mcp-Session-Id": session_id})
    resp = jsonify(reply)
    resp.headers["Mcp-Session-Id"] = session_id
    return resp


@bp.route("/mcp/sse", methods=["GET"])
def mcp_sse_connect():
    """Legacy MCP HTTP+SSE transport for older MCP clients."""
    sid = uuid.uuid4().hex
    q: queue.Queue = queue.Queue(maxsize=200)
    with _sse_lock:
        if len(_sse_sessions) > 500:
            _sse_sessions.clear()
        _sse_sessions[sid] = q

    msg_url = f"{_base_url()}/mcp/messages?session_id={sid}"

    def generate():
        try:
            yield f"event: endpoint\ndata: {msg_url}\n\n"
            deadline = time.monotonic() + 600
            while time.monotonic() < deadline:
                try:
                    item = q.get(timeout=15)
                    yield f"event: message\ndata: {json.dumps(item, ensure_ascii=False)}\n\n"
                except queue.Empty:
                    yield ": keepalive\n\n"
        finally:
            with _sse_lock:
                _sse_sessions.pop(sid, None)

    return Response(
        stream_with_context(generate()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@bp.route("/mcp/messages", methods=["POST"])
def mcp_sse_messages():
    sid = request.args.get("session_id") or ""
    payload = request.get_json(force=True, silent=True)
    if payload is None:
        return jsonify({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}), 400
    reply = _handle_mcp_rpc(payload)
    with _sse_lock:
        q = _sse_sessions.get(sid)
    if q is not None and reply is not None:
        try:
            q.put_nowait(reply)
        except queue.Full:
            pass
    if reply is None:
        return "", 202
    return jsonify(reply)


# ── 3. OpenAI-Compatible Free API (/v1/models & /v1/chat/completions) ──
@bp.route("/v1/models", methods=["GET"])
def openai_list_models():
    now_s = int(time.time())
    models_out = [
        {
            "id": "zeroxai-agent",
            "object": "model",
            "created": now_s,
            "owned_by": "pm-tools-hub",
            "description": "Autonomous Multi-Round ReAct Agent with full access to 22+ PM Tools Hub GPU/RAG/Sandbox tools.",
        },
        {
            "id": "zeroxai-fast",
            "object": "model",
            "created": now_s,
            "owned_by": "pm-tools-hub",
            "description": "Direct low-latency GPU Local LLM chat without tool planning overhead.",
        },
    ]
    for m in llm.installed() or []:
        if "embed" not in m.lower():
            models_out.append({"id": m, "object": "model", "created": now_s, "owned_by": "ollama-local"})
    return jsonify({"object": "list", "data": models_out})


def _extract_text_content(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text") or ""))
        return "\n".join(parts)
    return str(content or "")


@bp.route("/v1/chat/completions", methods=["POST"])
def openai_chat_completions():
    """OpenAI SDK compatible chat/agent endpoint (api_key = "tên:mật khẩu" admin, supports JSON & SSE stream)."""
    body = request.get_json(force=True, silent=True) or {}
    req_model = str(body.get("model") or "zeroxai-agent").strip()
    raw_msgs = body.get("messages")
    if not isinstance(raw_msgs, list) or not raw_msgs:
        return jsonify({"error": {"message": "`messages` array is required", "type": "invalid_request_error"}}), 400

    norm_msgs = []
    for m in raw_msgs:
        if isinstance(m, dict) and m.get("role") in ("system", "user", "assistant"):
            norm_msgs.append({"role": m["role"], "content": _extract_text_content(m.get("content"))})
    if not norm_msgs:
        return jsonify({"error": {"message": "No valid messages found", "type": "invalid_request_error"}}), 400

    stream = bool(body.get("stream", False))
    comp_id = f"chatcmpl-{uuid.uuid4().hex[:16]}"
    created_s = int(time.time())
    use_agent = req_model in ("zeroxai-agent", "pm-tools-agent", "auto")

    if use_agent:
        last_user = next((m["content"] for m in reversed(norm_msgs) if m["role"] == "user"), norm_msgs[-1]["content"])
        prior = [m for m in norm_msgs[:-1] if m["role"] in ("user", "assistant")]
        res, _ = run_hub_smart_agent({"goal": last_user, "history": prior})
        reply_text = res.get("output_text") or res.get("error") or ""
        if res.get("artifacts"):
            links = "\n".join(f"- [{a.get('name')}]({a.get('full_url') or a.get('url')})" for a in res["artifacts"])
            reply_text = f"{reply_text}\n\n**Artifacts:**\n{links}".strip()

        if stream:
            def gen_agent_sse():
                chunk = {
                    "id": comp_id,
                    "object": "chat.completion.chunk",
                    "created": created_s,
                    "model": req_model,
                    "choices": [{"index": 0, "delta": {"role": "assistant", "content": reply_text}, "finish_reason": None}],
                }
                yield f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n"
                end_chunk = {
                    "id": comp_id,
                    "object": "chat.completion.chunk",
                    "created": created_s,
                    "model": req_model,
                    "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}],
                }
                yield f"data: {json.dumps(end_chunk, ensure_ascii=False)}\n\ndata: [DONE]\n\n"

            return Response(stream_with_context(gen_agent_sse()), mimetype="text/event-stream", headers={"Cache-Control": "no-cache"})

        return jsonify(
            {
                "id": comp_id,
                "object": "chat.completion",
                "created": created_s,
                "model": req_model,
                "choices": [{"index": 0, "message": {"role": "assistant", "content": reply_text}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
                "zeroxai_meta": {
                    "tools_executed": res.get("tools_executed") or [],
                    "artifacts": res.get("artifacts") or [],
                },
            }
        )

    # Fast direct GPU Ollama mode (`zeroxai-fast` or explicit Ollama tag)
    target_ollama = ws._pick_model(None if req_model == "zeroxai-fast" else req_model)
    if not target_ollama:
        return jsonify({"error": {"message": "Local Ollama LLM is currently offline", "type": "server_error"}}), 503
    temp = float(body.get("temperature") if body.get("temperature") is not None else 0.3)

    if stream:
        q_tok: queue.Queue = queue.Queue()

        def _bg():
            try:
                llm.chat_stream(target_ollama, norm_msgs, temperature=temp, name="openai-v1-stream", on_token=lambda t: q_tok.put(("t", t)))
            except Exception as exc:
                q_tok.put(("err", str(exc)))
            finally:
                q_tok.put(("done", None))

        threading.Thread(target=_bg, daemon=True).start()

        def gen_fast_sse():
            sent_role = False
            while True:
                kind, val = q_tok.get()
                if kind == "done":
                    break
                text_piece = val if kind == "t" else f"\n[Error: {val}]"
                delta = {"content": text_piece}
                if not sent_role:
                    delta["role"] = "assistant"
                    sent_role = True
                chunk = {
                    "id": comp_id,
                    "object": "chat.completion.chunk",
                    "created": created_s,
                    "model": req_model,
                    "choices": [{"index": 0, "delta": delta, "finish_reason": None}],
                }
                yield f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n"
            end_chunk = {
                "id": comp_id,
                "object": "chat.completion.chunk",
                "created": created_s,
                "model": req_model,
                "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}],
            }
            yield f"data: {json.dumps(end_chunk, ensure_ascii=False)}\n\ndata: [DONE]\n\n"

        return Response(stream_with_context(gen_fast_sse()), mimetype="text/event-stream", headers={"Cache-Control": "no-cache"})

    try:
        ans = llm.chat(llm.resolve_model(target_ollama), norm_msgs, temperature=temp, name="openai-v1")
    except Exception as exc:
        return jsonify({"error": {"message": str(exc), "type": "server_error"}}), 503

    return jsonify(
        {
            "id": comp_id,
            "object": "chat.completion",
            "created": created_s,
            "model": req_model,
            "choices": [{"index": 0, "message": {"role": "assistant", "content": ans}, "finish_reason": "stop"}],
            "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
        }
    )


# ── 4. Discovery: /.well-known/*, /openapi.json, /llms.txt ───────
@bp.route("/.well-known/agent.json", methods=["GET"])
def well_known_a2a_agent():
    """Google Agent2Agent (A2A) Protocol Agent Card for peer AI discovery."""
    base = _base_url()
    tools = _public_tool_list()
    return jsonify(
        {
            "name": "ZEROXAI — PM Tools Hub",
            "description": (
                "Multi-Tool AI Station (admin login required) on dedicated GPU. Provides Vietnamese Legal RAG, "
                "Whisper STT, VoxCPM TTS, Real-ESRGAN/BiRefNet Image AI, GenReport Word/Excel Studio, Accounting AI, "
                "CV Review, Trading AI, and Sandboxed Python Analysis."
            ),
            "url": f"{base}/api/ai/agent",
            "version": MCP_SERVER_VERSION,
            "documentationUrl": f"{base}/llms-full.txt",
            "capabilities": {
                "streaming": True,
                "pushNotifications": False,
                "stateTransitionHistory": True,
            },
            "authentication": {"schemes": ["Basic", "Bearer"]},
            "defaultInputModes": ["text/plain", "application/json"],
            "defaultOutputModes": ["text/plain", "application/json"],
            "endpoints": {
                "mcp": f"{base}/mcp",
                "openai_v1": f"{base}/v1",
                "openapi": f"{base}/openapi.json",
                "pipeline": f"{base}/api/ai/pipeline",
                "invoke": f"{base}/api/ai/invoke",
            },
            "skills": [
                {"id": t["mcp_name"], "name": t["name"], "description": t["description"], "tags": [t["module"] or "ai"]}
                for t in tools
            ],
        }
    )


@bp.route("/.well-known/mcp.json", methods=["GET"])
def well_known_mcp():
    base = _base_url()
    return jsonify(
        {
            "mcpVersion": SUPPORTED_MCP_PROTOCOLS[0],
            "name": MCP_SERVER_NAME,
            "version": MCP_SERVER_VERSION,
            "description": "PM Tools Hub (ZEROXAI) — Trạm công cụ cho AI & Bot, cần đăng nhập admin (Authorization: Basic, hoặc Bearer tên:mật khẩu).",
            "auth": {"type": "user_http", "authorization_type": "basic"},
            "transports": [
                {"type": "streamable-http", "url": f"{base}/mcp"},
                {"type": "sse", "url": f"{base}/mcp/sse"},
            ],
        }
    )


@bp.route("/.well-known/ai-plugin.json", methods=["GET"])
def well_known_ai_plugin():
    base = _base_url()
    return jsonify(
        {
            "schema_version": "v1",
            "name_for_human": "PM Tools Hub (ZEROXAI)",
            "name_for_model": "pm_tools_hub",
            "description_for_human": "Kho công cụ AI (cần đăng nhập admin): Whisper STT, VoxCPM TTS, Nét ảnh Real-ESRGAN/BiRefNet, Pháp luật Việt Nam RAG, Báo cáo Word, Kế toán AI, Chấm CV.",
            "description_for_model": (
                "AI tool station (admin login required) providing Vietnamese Legal RAG (legal_ask), GPU Whisper Speech-to-Text "
                "(whisper_transcribe), VoxCPM Text-to-Speech 48kHz WAV (voxcpm_speak), Real-ESRGAN 4x Upscale & BiRefNet Background "
                "Removal (image_process), Vision OCR (image_inspect), Word/Excel Generation (doc_create_word, doc_create_excel, "
                "genreport_generate), Resume Review (cv_review), Invoice Extraction (accounting_extract), Web Search & Python Sandbox. "
                "Send Authorization: Basic base64(user:password), or Bearer user:password."
            ),
            "auth": {"type": "user_http", "authorization_type": "basic"},
            "api": {"type": "openapi", "url": f"{base}/openapi.json"},
            "logo_url": f"{base}/assets/icon-192.png",
            "contact_email": "open@sonxit.io.vn",
            "legal_info_url": f"{base}/",
        }
    )


def _build_openapi_spec() -> dict:
    base = _base_url()
    tools = _public_tool_list()
    tool_enum = [t["mcp_name"] for t in tools]

    paths: dict = {
        "/api/ai/status": {
            "get": {
                "operationId": "getAiHubStatus",
                "summary": "Kiểm tra trạng thái trạm công cụ AI mở & GPU",
                "responses": {"200": {"description": "Trạng thái hệ thống và danh sách endpoint kết nối."}},
            }
        },
        "/api/ai/tools": {
            "get": {
                "operationId": "listAiTools",
                "summary": "Liệt kê toàn bộ công cụ AI kèm JSON Schema đầu vào",
                "responses": {"200": {"description": "Danh mục công cụ AI."}},
            }
        },
        "/api/ai/upload": {
            "post": {
                "operationId": "uploadFileForAiTool",
                "summary": "Tải tệp lên (multipart `file`, hoặc JSON `file_base64` / `file_url`) để lấy `file_id`",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "properties": {
                                    "file_url": {"type": "string"},
                                    "file_base64": {"type": "string"},
                                    "filename": {"type": "string"},
                                },
                            }
                        }
                    },
                },
                "responses": {"200": {"description": "Trả về file_id và full_url."}},
            }
        },
        "/api/ai/invoke": {
            "post": {
                "operationId": "invokeAiTool",
                "summary": "Gọi thực thi trực tiếp bất kỳ công cụ AI nào (cần đăng nhập admin, trả kết quả JSON ngay)",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "required": ["tool"],
                                "properties": {
                                    "tool": {
                                        "type": "string",
                                        "enum": tool_enum,
                                        "description": "Tên công cụ cần mượn.",
                                    },
                                    "arguments": {
                                        "type": "object",
                                        "description": "Tham số đầu vào theo inputSchema của công cụ (có thể truyền trực tiếp file_url hoặc file_base64).",
                                    },
                                },
                            }
                        }
                    },
                },
                "responses": {"200": {"description": "Kết quả thực thi công cụ kèm output_text và artifacts."}},
            }
        },
        "/api/ai/pipeline": {
            "post": {
                "operationId": "runAiToolPipeline",
                "summary": "Chạy chuỗi nhiều công cụ liên kết tự động ($last_output, $last_artifact, {{prev.output_text}}) trong 1 request",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "required": ["steps"],
                                "properties": {
                                    "steps": {"type": "array", "items": {"type": "object"}},
                                    "file_url": {"type": "string"},
                                    "file_base64": {"type": "string"},
                                    "filename": {"type": "string"},
                                },
                            }
                        }
                    },
                },
                "responses": {"200": {"description": "Kết quả từng bước và danh sách toàn bộ tệp tạo ra."}},
            }
        },
        "/api/ai/agent": {
            "post": {
                "operationId": "runAutonomousSmartAgent",
                "summary": "Giao mục tiêu tự nhiên cho hệ thống ReAct AI tự động lập kế hoạch đa vòng, nối công cụ và tổng hợp kết quả",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "required": ["goal"],
                                "properties": {
                                    "goal": {"type": "string"},
                                    "file_url": {"type": "string"},
                                    "file_base64": {"type": "string"},
                                    "filename": {"type": "string"},
                                },
                            }
                        }
                    },
                },
                "responses": {"200": {"description": "Câu trả lời tổng hợp kèm các bước thực thi và artifacts."}},
            }
        },
        "/api/ai/context": {
            "get": {
                "operationId": "getCrossToolContextBus",
                "summary": "Đọc Context Bus liên kết các công cụ gần đây, Bộ nhớ dài hạn và danh sách Skill",
                "responses": {"200": {"description": "Ngữ cảnh liên kết hiện tại."}},
            }
        },
        "/api/legal/chat": {
            "post": {
                "operationId": "askVietnameseLaw",
                "summary": "Hỏi đáp Pháp luật Việt Nam (BM25 + Vector RAG có trích dẫn điều luật)",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "required": ["question"],
                                "properties": {
                                    "question": {"type": "string"},
                                    "history": {"type": "array", "items": {"type": "object"}},
                                },
                            }
                        }
                    },
                },
                "responses": {"200": {"description": "Câu trả lời pháp luật kèm danh sách căn cứ."}},
            }
        },
    }

    for t in tools:
        paths[f"/api/ai/tools/{t['mcp_name']}"] = {
            "post": {
                "operationId": f"call_{t['mcp_name']}",
                "summary": t["description"],
                "requestBody": {
                    "required": False,
                    "content": {"application/json": {"schema": t["inputSchema"]}},
                },
                "responses": {"200": {"description": f"Kết quả từ công cụ {t['mcp_name']}."}},
            }
        }

    return {
        "openapi": "3.1.0",
        "info": {
            "title": "PM Tools Hub (ZEROXAI) — AI & Bot Tool API (admin login required)",
            "version": MCP_SERVER_VERSION,
            "description": (
                "Trạm công cụ cho AI & Bot. Cần đăng nhập admin (Authorization: Basic, hoặc Bearer tên:mật khẩu); "
                "CORS mở (*) cho các đường API của bot/AI, có giới hạn tốc độ theo IP (429)."
            ),
        },
        "servers": [{"url": base, "description": "PM Tools Hub Open Server"}],
        "paths": paths,
    }


@bp.route("/openapi.json", methods=["GET"])
@bp.route("/.well-known/openapi.json", methods=["GET"])
def openapi_spec():
    return jsonify(_build_openapi_spec())


def _build_llms_txt(full: bool = False) -> str:
    base = _base_url()
    tools = _public_tool_list()
    lines = [
        "# PM Tools Hub (ZEROXAI) — AI & Bot Tool Station",
        "",
        "> Nền tảng mở cho phép mọi AI Agent, MCP Client, Bot và người dùng dùng toàn bộ công cụ AI trên GPU. Cần đăng nhập admin (Authorization: Basic, hoặc Bearer tên:mật khẩu). CORS `*` cho API bot/AI, giới hạn tốc độ theo IP (HTTP 429 + Retry-After).",
        "",
        "## Quick Connection Endpoints",
        f"- **MCP Server (Streamable HTTP)**: `{base}/mcp`",
        f"- **MCP Server (Legacy SSE)**: `{base}/mcp/sse`",
        f"- **OpenAI-Compatible SDK Base URL (`api_key` = `name:password` of the admin account)**: `{base}/v1` (`model: \"zeroxai-agent\"` or `\"zeroxai-fast\"`)",
        f"- **A2A Agent Card**: `{base}/.well-known/agent.json`",
        f"- **OpenAPI 3.1 Spec (GPT Actions / LangChain / Dify)**: `{base}/openapi.json`",
        f"- **AI Plugin Manifest**: `{base}/.well-known/ai-plugin.json`",
        f"- **Tool Catalog (JSON Schema)**: `{base}/api/ai/tools`",
        f"- **Unified Tool Invoke (POST JSON)**: `{base}/api/ai/invoke`",
        f"- **Chained Multi-Tool Pipeline (POST JSON)**: `{base}/api/ai/pipeline` (MCP: `ai_run_pipeline`)",
        f"- **Autonomous ReAct Smart Agent (POST JSON)**: `{base}/api/ai/agent` (MCP: `ai_smart_agent`)",
        f"- **Cross-Tool Context Bus & Memory (GET)**: `{base}/api/ai/context`",
        f"- **Universal File Upload (Multipart / Base64 / URL)**: `{base}/api/ai/upload`",
        f"- **Full LLM Reference**: `{base}/llms-full.txt`",
        "",
        "## 1. Connect via MCP (Claude Code, Cursor, Antigravity, Windsurf, Cline)",
        "```json",
        "{",
        '  "mcpServers": {',
        '    "pm-tools-hub": {',
        f'      "url": "{base}/mcp"',
        "    }",
        "  }",
        "}",
        "```",
        "",
        "## 2. Borrow Any Tool via One HTTP POST (`/api/ai/invoke`)",
        "Cần đăng nhập admin: gửi `Authorization: Basic ...` (hoặc `Bearer tên:mật khẩu`) trong mọi lượt gọi. Nếu muốn tách riêng thư mục dự án/tệp của bot, truyền thêm header tùy chọn `X-Agent-Id: ten-bot-cua-ban`.",
        "",
        "```bash",
        f"curl -X POST {base}/api/ai/invoke \\",
        '  -u "$PM_USER:$PM_PASSWORD" \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{"tool": "legal_ask", "arguments": {"question": "Thời gian thử việc tối đa với vị trí cần trình độ đại học là bao lâu?"}}\'',
        "```",
        "",
        "Với công cụ xử lý ảnh / âm thanh / PDF / CV / hóa đơn, bạn có thể truyền thẳng `file_url` hoặc `file_base64` ngay trong `arguments` mà không cần gọi bước upload riêng:",
        "```bash",
        f"curl -X POST {base}/api/ai/invoke \\",
        '  -u "$PM_USER:$PM_PASSWORD" \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{"tool": "image_process", "arguments": {"operation": "upscale", "scale": "4x", "file_url": "https://example.com/photo.png"}}\'',
        "```",
        "",
        f"## 3. Available Tools ({len(tools)} Tools)",
    ]

    for t in tools:
        lines.append(f"- **`{t['mcp_name']}`** (alias `{t['name']}`) — {t['description']} → `POST {t['invoke_url']}`")
        if full:
            lines.append("  ```json")
            lines.append("  " + json.dumps({"inputSchema": t["inputSchema"]}, ensure_ascii=False))
            lines.append("  ```")

    if full:
        lines.extend(
            [
                "",
                "## 4. Direct Native Module Endpoints (same admin login)",
                f"- `POST {base}/api/legal/chat` — Hỏi đáp RAG Pháp luật Việt Nam (`{{\"question\": \"...\"}}`)",
                f"- `POST {base}/api/transcribe` — Bóc băng âm thanh Whisper GPU (`multipart/form-data`: `audio`, `model`, `language`)",
                f"- `POST {base}/api/voxcpm/generate` — Tổng hợp giọng nói VoxCPM 48kHz WAV",
                f"- `POST {base}/api/image/upload` & `POST {base}/api/image/process` — Nâng nét ảnh Real-ESRGAN & tách nền BiRefNet",
                f"- `POST {base}/api/genreport/generate` — Sinh báo cáo tiến độ kỹ thuật xuất file `.docx`",
                f"- `POST {base}/api/cv/evaluate` — Chấm điểm & tối ưu CV theo JD",
                f"- `GET  {base}/api/health` & `GET {base}/api/health/tools` — Tình trạng GPU và từng công cụ",
            ]
        )

    return "\n".join(lines) + "\n"


@bp.route("/llms.txt", methods=["GET"])
def llms_txt():
    return Response(_build_llms_txt(full=False), content_type="text/plain; charset=utf-8")


@bp.route("/llms-full.txt", methods=["GET"])
def llms_full_txt():
    return Response(_build_llms_txt(full=True), content_type="text/plain; charset=utf-8")
