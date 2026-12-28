"""ZEROXAI Workspace API — Conversations, Multi-Step Agent (SSE + JSON), Projects, Files, Skills & Capabilities."""

import hashlib
import json
import mimetypes
import os
import queue
import re
import threading
import time
import uuid
from pathlib import Path

from flask import Blueprint, Response, current_app, jsonify, request, stream_with_context
from werkzeug.utils import secure_filename

from core import (
    agent_orchestrator,
    artifacts,
    auth,
    automation_runner,
    config,
    llm,
    memory_store,
    notify,
    skills_loader,
    tool_registry,
    watchers,
)
from core.jobs import UPLOAD_DIR

bp = Blueprint("workspace", __name__, url_prefix="/api/workspace")
_lock = threading.RLock()
WORKSPACE_DIR = os.path.join(config.DATA_DIR, "workspace")
os.makedirs(WORKSPACE_DIR, exist_ok=True)


@bp.record_once
def _start_auto_scheduler(state):
    automation_runner.start_scheduler(state.app, WORKSPACE_DIR)
    watchers.start_loop(state.app, WORKSPACE_DIR)
    from core import briefing

    briefing.start_loop(state.app, WORKSPACE_DIR)
    from core import goals

    goals.start_loop(state.app, WORKSPACE_DIR)
    from core import evals

    evals.start_nightly(state.app)


def _user_dir():
    user = auth.current_user()
    if not user:
        return None
    slug = hashlib.sha256(user["email"].encode("utf-8")).hexdigest()[:16]
    path = os.path.join(WORKSPACE_DIR, slug)
    os.makedirs(path, exist_ok=True)
    return path


def _read_store(name, default):
    udir = _user_dir()
    if not udir:
        return default
    fp = os.path.join(udir, f"{name}.json")
    try:
        with open(fp, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def _write_store(name, data):
    udir = _user_dir()
    if not udir:
        return
    fp = os.path.join(udir, f"{name}.json")
    tmp = fp + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, fp)


def _file_kind(name: str):
    ext = Path(name).suffix.lower()
    if ext in (".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".svg"):
        return "image"
    if ext in (".mp4", ".webm", ".mov", ".mkv", ".avi"):
        return "video"
    if ext in (".mp3", ".wav", ".m4a", ".flac", ".ogg"):
        return "audio"
    if ext in (".pdf", ".doc", ".docx", ".txt", ".md", ".csv", ".xlsx", ".xls", ".json"):
        return "document"
    return "other"


def _register_workspace_artifact(udir: str, user: dict, orig_name: str, stored_name: str, project_id=None, source="ZEROXAI", extra=None):
    fp = os.path.join(UPLOAD_DIR, stored_name)
    st = os.stat(fp)
    item = {
        "id": uuid.uuid4().hex[:10],
        "name": orig_name,
        "stored_name": stored_name,
        "url": f"/uploads/{stored_name}",
        "kind": _file_kind(orig_name),
        "mime": mimetypes.guess_type(orig_name)[0] or "application/octet-stream",
        "size": st.st_size,
        "project_id": project_id or None,
        "source": source,
        "owner": (user["name"] or user["email"]) if user else "Guest",
        "modified_at": int(st.st_mtime * 1000),
    }
    if extra:
        item.update(extra)
    artifacts.register(stored_name, orig_name, item["owner"], source, upload_dir=UPLOAD_DIR)
    fp_store = os.path.join(udir, "files.json")
    with _lock:
        try:
            with open(fp_store, encoding="utf-8") as f:
                items = json.load(f)
        except (FileNotFoundError, json.JSONDecodeError):
            items = []
        items.insert(0, item)
        tmp = fp_store + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(items[:200], f, ensure_ascii=False, indent=1)
        os.replace(tmp, fp_store)
    if item["kind"] in ("document", "image"):
        from core import knowledge

        knowledge.kick(udir)  # bộ não tài liệu: tệp mới tự vào kho, hỏi được ngay sau vài giây
    return item


LOCKED_CHAT_MODEL = "qwen4:35b-a3b"


def _pick_model(requested=None):
    from core import gateway

    g = gateway.settings()
    if g["mode"] == "cloud" and gateway.cloud_model():
        return gateway.cloud_model()
    installed = llm.installed()
    if not installed:
        return gateway.cloud_model() if g["mode"] != "local" else None  # Ollama tắt: hybrid vẫn trả lời được bằng cloud
    if LOCKED_CHAT_MODEL in installed or f"{LOCKED_CHAT_MODEL}:latest" in installed:
        return LOCKED_CHAT_MODEL
    return next((m for m in installed if "embed" not in m.lower()), installed[0])


# ── Capabilities & Skills (cached 15s for <1ms boot) ──────────
_cap_cache = {"at": 0.0, "data": None}


@bp.route("/capabilities")
def api_capabilities():
    now = time.monotonic()
    if _cap_cache["data"] is not None and (now - _cap_cache["at"]) < 15.0:
        return jsonify(_cap_cache["data"])
    features = current_app.config.get("FEATURES", {})
    caps = [
        {"id": "image", "title": "Chỉnh sửa & nâng cấp ảnh", "subtitle": "Image Workspace", "route": "/Image", "icon": "image", "prompt": "Tôi muốn nâng cấp và phục hồi chất lượng ảnh"},
        {"id": "genreport", "title": "Tạo báo cáo tiến độ", "subtitle": "GenReport (.docx)", "route": "/genreport", "icon": "genreport", "prompt": "Giúp tôi lập dàn ý báo cáo tiến độ dự án tuần này"},
        {"id": "whisper", "title": "Bóc băng âm thanh & phụ đề", "subtitle": "Whisper Speech AI", "route": "/Whisper", "icon": "whisper", "prompt": "Hướng dẫn tôi bóc băng cuộc họp và xuất phụ đề SRT"},
        {"id": "legal", "title": "Tra cứu & tư vấn pháp luật", "subtitle": "Legal RAG AI", "route": "/legal", "icon": "legal", "prompt": "Tra cứu quy định pháp luật Việt Nam liên quan đến hợp đồng lao động"},
    ]
    if features.get("webdesigner"):
        caps.append({"id": "webdesigner", "title": "Thiết kế & dựng website", "subtitle": "Web Designer", "route": "/web-designer", "icon": "webdesigner", "prompt": "Phân tích và dựng lại giao diện một trang web"})
    if features.get("accounting"):
        caps.append({"id": "accounting", "title": "Phân tích chứng từ kế toán", "subtitle": "Kế toán AI", "route": "/accounting", "icon": "accounting", "prompt": "Đối soát hóa đơn, sao kê và đề xuất định khoản"})
    skills = [{"id": s["id"], "name": s["name"], "description": s["description"], "tools": s["tools"]} for s in skills_loader.list_skills()]
    from core import module_manifest

    tools = [{"name": k, "module_id": v["module_id"], "category": module_manifest.tool_category(k, v["module_id"]),
              "description": v["description"]} for k, v in tool_registry.TOOLS.items()
             if not v.get("admin_only")]  # danh sách chung (có cache) → không liệt kê tool chỉ dành cho admin
    data = {
        "capabilities": caps,
        "ollama_models": [LOCKED_CHAT_MODEL],
        "locked_model": LOCKED_CHAT_MODEL,
        "skills": skills,
        "tools": tools,
    }
    _cap_cache["at"] = now
    _cap_cache["data"] = data
    return jsonify(data)


# ── Conversations ─────────────────────────────────────────────
# Lượt trả lời đang chạy nền: (thư mục người dùng, id hội thoại) -> cờ huỷ.
# Đóng tab/tải lại trang không còn huỷ lượt chạy; câu trả lời vẫn được lưu và hiện ra khi mở lại.
_RUNS = {}
_ACKS = {}  # (thư mục người dùng, id hội thoại) -> cờ "trình duyệt đã nhận câu trả lời"
# Tiến trình của lượt đang chạy (mở lại trang giữa chừng vẫn thấy AI đang làm gì): các sự kiện bước + phần chữ đã viết
_PROGRESS = {}
_PROGRESS_EVENTS = ("step", "step_done", "tool_start", "tool_end", "plan", "step_detail")
_runs_lock = threading.Lock()
DELIVERY_GRACE_S = 8  # chờ ack bấy lâu rồi mới báo ở chuông


def _running_ids(udir):
    with _runs_lock:
        return [cid for (d, cid) in _RUNS if d == udir]


@bp.route("/conversations", methods=["GET"])
def list_conversations():
    with _lock:
        convs = _read_store("conversations", [])
    convs.sort(key=lambda c: (not c.get("pinned", False), -(c.get("updated_at") or 0)))
    return jsonify({"conversations": convs, "running": _running_ids(_user_dir())})


@bp.route("/conversations/<conv_id>/ack", methods=["POST"])
def ack_answer(conv_id):
    with _runs_lock:
        ev = _ACKS.get((_user_dir(), conv_id))
    if ev:
        ev.set()
    return jsonify({"ok": True})


def _track_progress(run_key, ev, data):
    pr = _PROGRESS.get(run_key)
    if pr is None:
        return
    if ev == "token":
        pr["text"] += data.get("t") or ""
    elif ev == "replace":
        pr["text"] = data.get("text") or pr["text"]
    elif ev in _PROGRESS_EVENTS:
        pr["events"].append([ev, data, time.time()])
        del pr["events"][:-150]


@bp.route("/conversations/<conv_id>/progress", methods=["GET"])
def run_progress(conv_id):
    with _runs_lock:
        pr = _PROGRESS.get((_user_dir(), conv_id))
        snap = {"events": list(pr["events"]), "text": pr["text"][-6000:], "started": pr["started"]} if pr else None
    return jsonify({"running": bool(snap), **(snap or {"events": [], "text": ""}), "now": time.time()})


@bp.route("/conversations/<conv_id>/cancel", methods=["POST"])
def cancel_run(conv_id):
    with _runs_lock:
        ev = _RUNS.get((_user_dir(), conv_id))
    if ev:
        ev.set()
    return jsonify({"ok": True, "was_running": bool(ev)})


@bp.route("/conversations", methods=["POST"])
def create_conversation():
    d = request.get_json(silent=True) or {}
    now = int(time.time() * 1000)
    conv = {
        "id": uuid.uuid4().hex[:12],
        "title": str(d.get("title") or "Cuộc trò chuyện mới").strip()[:120],
        "project_id": d.get("project_id") or None,
        "pinned": False,
        "created_at": now,
        "updated_at": now,
        "messages": [],
    }
    with _lock:
        convs = _read_store("conversations", [])
        convs.insert(0, conv)
        _write_store("conversations", convs[:100])
    return jsonify({"conversation": conv}), 201


@bp.route("/conversations/<conv_id>", methods=["GET", "PATCH", "DELETE"])
def conversation_detail(conv_id):
    with _lock:
        convs = _read_store("conversations", [])
        idx = next((i for i, c in enumerate(convs) if c["id"] == conv_id), None)
        if idx is None:
            return jsonify({"error": "Không tìm thấy cuộc trò chuyện"}), 404
        if request.method == "GET":
            return jsonify({"conversation": convs[idx]})
        if request.method == "DELETE":
            convs.pop(idx)
            _write_store("conversations", convs)
            return jsonify({"ok": True})
        d = request.get_json(silent=True) or {}
        if "title" in d:
            convs[idx]["title"] = str(d["title"]).strip()[:120] or convs[idx]["title"]
        if "pinned" in d:
            convs[idx]["pinned"] = bool(d["pinned"])
        if "project_id" in d:
            convs[idx]["project_id"] = d["project_id"] or None
        convs[idx]["updated_at"] = int(time.time() * 1000)
        _write_store("conversations", convs)
        return jsonify({"conversation": convs[idx]})


def _prepare_message_turn(conv_id, d):
    content = str(d.get("content") or "").strip()
    attachments = d.get("attachments") or []
    if not content and not attachments:
        return None, (jsonify({"error": "Nội dung tin nhắn trống"}), 400)
    if conv_id in _running_ids(_user_dir()):
        return None, (jsonify({"error": "ZEROXAI vẫn đang trả lời tin nhắn trước trong cuộc trò chuyện này."}), 409)

    now = int(time.time() * 1000)
    user_msg = {
        "id": uuid.uuid4().hex[:10],
        "role": "user",
        "content": content,
        "attachments": attachments[:8],
        "created_at": now,
    }
    udir = _user_dir()
    user = auth.current_user()
    with _lock:
        convs = _read_store("conversations", [])
        conv = next((c for c in convs if c["id"] == conv_id), None)
        if not conv:
            return None, (jsonify({"error": "Không tìm thấy cuộc trò chuyện"}), 404)
        if not conv["messages"] and content:
            conv["title"] = content[:64] + ("…" if len(content) > 64 else "")
        conv["messages"].append(user_msg)
        conv["updated_at"] = now
        history = list(conv["messages"][-12:])
        project_id = conv.get("project_id")
        _write_store("conversations", convs)

        projects = _read_store("projects", [])
        project = next((p for p in projects if p["id"] == project_id), None) if project_id else None
        all_files = _read_store("files", [])

    return {
        "content": content,
        "attachments": attachments,
        "user_msg": user_msg,
        "history": history,
        "project": project,
        "all_files": all_files,
        "user": user,
        "user_dir": udir,
        "model": _pick_model(d.get("model")),
        "expert": str(d.get("expert") or "").strip()[:60] or None,
        "recipe": str(d.get("recipe") or "").strip()[:60] or None,
        "arena_key": (request.headers.get("X-Arena-Key") or "").strip()[:80] or None,
        "voice": bool(d.get("voice")),
    }, None


def _persist_assistant_message(udir, conv_id, agent_res, model_name):
    assistant_msg = {
        "id": uuid.uuid4().hex[:10],
        "role": "assistant",
        "content": agent_res.get("content", ""),
        "error": agent_res.get("error"),
        "model": model_name,
        "execution_steps": agent_res.get("execution_steps", []),
        "experience_id": agent_res.get("experience_id"),
        "artifacts": agent_res.get("artifacts", []),
        "live_job": agent_res.get("live_job"),
        "action": agent_res.get("action"),
        "skills_used": agent_res.get("skills_used", []),
        "expert": agent_res.get("expert"),
        "recipe": agent_res.get("recipe"),
        "plan_steps": agent_res.get("plan_steps") or [],
        "approval": agent_res.get("approval"),
        "analysis": agent_res.get("analysis"),
        "suggested_tools": agent_res.get("suggested_tools", []),
        "created_at": int(time.time() * 1000),
    }
    fp = os.path.join(udir, "conversations.json")
    with _lock:
        try:
            with open(fp, encoding="utf-8") as f:
                convs = json.load(f)
        except (FileNotFoundError, json.JSONDecodeError):
            convs = []
        conv = next((c for c in convs if c["id"] == conv_id), None)
        if conv:
            conv["messages"].append(assistant_msg)
            conv["updated_at"] = assistant_msg["created_at"]
            tmp = fp + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(convs, f, ensure_ascii=False, indent=1)
            os.replace(tmp, fp)
    return assistant_msg, conv


@bp.route("/conversations/<conv_id>/messages", methods=["POST"])
def send_message(conv_id):
    d = request.get_json(silent=True) or {}
    turn, err_resp = _prepare_message_turn(conv_id, d)
    if err_resp:
        return err_resp

    udir, user, proj = turn["user_dir"], turn["user"], turn["project"]
    def reg_art(orig, stored, source="ZEROXAI", extra=None):
        return _register_workspace_artifact(
            udir, user, orig, stored, project_id=proj["id"] if proj else None, source=source, extra=extra
        )
    agent_res = agent_orchestrator.run_agent(
        prompt=turn["content"],
        history=turn["history"],
        attachments=turn["attachments"],
        project=proj,
        all_files=turn["all_files"],
        user=user,
        user_dir=udir,
        model=turn["model"],
        register_artifact=reg_art,
        expert=turn["expert"],
        recipe=turn["recipe"],
        arena_key=turn["arena_key"],
        voice=turn["voice"],
    )
    assistant_msg, conv = _persist_assistant_message(udir, conv_id, agent_res, turn["model"])
    return jsonify({"user_message": turn["user_msg"], "assistant_message": assistant_msg, "conversation": conv})


@bp.route("/conversations/<conv_id>/stream", methods=["POST"])
def stream_message(conv_id):
    """Real-time SSE streaming of multi-step ZEROXAI Agent execution."""
    d = request.get_json(silent=True) or {}
    turn, err_resp = _prepare_message_turn(conv_id, d)
    if err_resp:
        return err_resp

    app_obj = current_app._get_current_object()
    udir, user, proj = turn["user_dir"], turn["user"], turn["project"]
    q = queue.Queue()
    cancel_event = threading.Event()

    run_key = (udir, conv_id)
    with _runs_lock:
        _RUNS[run_key] = cancel_event
    # Trình duyệt nhận được câu trả lời thì gọi /ack. Không dựa vào lỗi ghi socket được: waitress (và Cloudflare phía trước)
    # vẫn "gửi được" vài gói sau khi người dùng đóng tab. Không có ack = người dùng đã rời trang → báo ở chuông.
    delivered = threading.Event()
    with _runs_lock:
        _ACKS[run_key] = delivered
        _PROGRESS[run_key] = {"events": [], "text": "", "started": time.time()}

    def on_event(ev, data):
        q.put((ev, data))
        with _runs_lock:
            _track_progress(run_key, ev, data)

    def worker():
        with app_obj.app_context():
            try:
                def reg_art(orig, stored, source="ZEROXAI", extra=None):
                    return _register_workspace_artifact(
                                    udir, user, orig, stored, project_id=proj["id"] if proj else None, source=source, extra=extra
                                )
                agent_res = agent_orchestrator.run_agent(
                    prompt=turn["content"],
                    history=turn["history"],
                    attachments=turn["attachments"],
                    project=proj,
                    all_files=turn["all_files"],
                    user=user,
                    user_dir=udir,
                    model=turn["model"],
                    register_artifact=reg_art,
                    on_event=on_event,
                    cancel_event=cancel_event,
                    expert=turn["expert"],
                    recipe=turn["recipe"],
                    arena_key=turn["arena_key"],
                    voice=turn["voice"],
                )
                assistant_msg, conv = _persist_assistant_message(udir, conv_id, agent_res, turn["model"])
                q.put(("final", {"user_message": turn["user_msg"], "assistant_message": assistant_msg, "conversation": conv}))
                with _runs_lock:
                    _RUNS.pop(run_key, None)
                    _PROGRESS.pop(run_key, None)
                q.put((None, None))  # đóng luồng ngay, không bắt trình duyệt chờ phần xác nhận bên dưới
                acked = delivered.wait(DELIVERY_GRACE_S)
                with _runs_lock:
                    _ACKS.pop(run_key, None)
                if not acked and not cancel_event.is_set():
                    title = (conv or {}).get("title") or "Cuộc trò chuyện"
                    msg = re.sub(r"[#*_`>|]", "", assistant_msg.get("content") or assistant_msg.get("error") or "")
                    notify.add(udir, "ZEROXAI đã trả lời xong", f"{title[:60]}: {msg[:140]}", conv_id=conv_id, kind="chat")
            except Exception as exc:
                q.put(("error", {"error": str(exc)}))
            finally:
                with _runs_lock:
                    _RUNS.pop(run_key, None)
                    _PROGRESS.pop(run_key, None)
                q.put((None, None))

    threading.Thread(target=worker, daemon=True).start()

    def generate():
        # Trình duyệt ngắt kết nối thì chỉ thôi đẩy sự kiện; lượt chạy tiếp tục và tự lưu câu trả lời.
        # Muốn dừng thật: POST /conversations/<id>/cancel (nút Dừng).
        while True:
            ev, data = q.get()
            if ev is None:
                break
            yield f"event: {ev}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"

    return Response(
        stream_with_context(generate()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ── Projects ──────────────────────────────────────────────────
@bp.route("/projects", methods=["GET"])
def list_projects():
    with _lock:
        projects = _read_store("projects", [])
    projects.sort(key=lambda p: -(p.get("updated_at") or 0))
    return jsonify({"projects": projects})


@bp.route("/projects", methods=["POST"])
def create_project():
    d = request.get_json(silent=True) or {}
    name = str(d.get("name") or "").strip()[:100]
    if not name:
        return jsonify({"error": "Tên dự án không được để trống"}), 400
    now = int(time.time() * 1000)
    proj = {
        "id": uuid.uuid4().hex[:10],
        "name": name,
        "description": str(d.get("description") or "").strip()[:400],
        "status": d.get("status") or "active",
        "modules": list(d.get("modules") or []),
        "tasks": list(d.get("tasks") or []),
        "created_at": now,
        "updated_at": now,
    }
    with _lock:
        projects = _read_store("projects", [])
        projects.insert(0, proj)
        _write_store("projects", projects[:100])
    return jsonify({"project": proj}), 201


@bp.route("/projects/<proj_id>", methods=["GET", "PATCH", "DELETE"])
def project_detail(proj_id):
    with _lock:
        projects = _read_store("projects", [])
        idx = next((i for i, p in enumerate(projects) if p["id"] == proj_id), None)
        if idx is None:
            return jsonify({"error": "Không tìm thấy dự án"}), 404
        if request.method == "GET":
            return jsonify({"project": projects[idx]})
        if request.method == "DELETE":
            projects.pop(idx)
            _write_store("projects", projects)
            return jsonify({"ok": True})
        d = request.get_json(silent=True) or {}
        for k in ("name", "description", "status", "modules", "tasks"):
            if k in d:
                projects[idx][k] = d[k]
        projects[idx]["updated_at"] = int(time.time() * 1000)
        _write_store("projects", projects)
        return jsonify({"project": projects[idx]})


@bp.route("/projects/<proj_id>/ai-tasks", methods=["POST"])
def ai_break_project_tasks(proj_id):
    """Break down a project's goal/description into 5-8 actionable subtasks using Local LLM (with deterministic fallback)."""
    with _lock:
        projects = _read_store("projects", [])
        proj = next((p for p in projects if p["id"] == proj_id), None)
        if not proj:
            return jsonify({"error": "Không tìm thấy dự án"}), 404
        proj_name = str(proj.get("name") or "")
        proj_desc = str(proj.get("description") or "")
        existing_tasks = list(proj.get("tasks") or [])

    d = request.get_json(silent=True) or {}
    goal = str(d.get("goal") or "").strip()
    model = llm.resolve_model(_pick_model(d.get("model")))
    existing_lower = {str(t.get("title") or "").strip().lower() for t in existing_tasks}

    suggested = []
    try:
        st = llm.status(model)
        if st.get("ok"):
            parsed = llm.chat_json(
                model,
                [
                    {
                        "role": "system",
                        "content": (
                            "Bạn là Project Manager AI. Hãy chia nhỏ dự án sau thành 5 đến 7 đầu việc (tasks) cụ thể, hành động được ngay. "
                            'Trả về DUY NHẤT JSON dạng: {"tasks": ["Đầu việc 1", "Đầu việc 2", ...]}. '
                            "Mỗi đầu việc ngắn gọn (< 90 ký tự), rõ kết quả bàn giao, không trùng lặp đầu việc đã có."
                        ),
                    },
                    {
                        "role": "user",
                        "content": (
                            f"Tên dự án: {proj_name}\n"
                            f"Mô tả: {proj_desc or '(chưa có)'}\n"
                            f"Yêu cầu bổ sung: {goal or '(không)'}\n"
                            f"Đầu việc đã có: {', '.join(t.get('title', '') for t in existing_tasks) or '(chưa có)'}"
                        ),
                    },
                ],
                num_ctx=4096,
                num_predict=600,
                temperature=0.2,
                name="workspace_ai_tasks",
                timeout=60,
            )
            raw_list = parsed.get("tasks") if isinstance(parsed, dict) else (parsed if isinstance(parsed, list) else [])
            for item in raw_list or []:
                title = str(item.get("title") if isinstance(item, dict) else item).strip()[:140]
                if title and title.lower() not in existing_lower:
                    suggested.append(title)
                    existing_lower.add(title.lower())
    except Exception:
        suggested = []

    if not suggested:
        focus_label = goal or proj_desc or proj_name
        defaults = [
            f"Xác định mục tiêu, phạm vi & tiêu chí nghiệm thu cho {proj_name}",
            f"Thu thập tài liệu, số liệu & dữ liệu đầu vào ({focus_label[:45]})",
            f"Xây dựng cấu trúc & phương án thực hiện chi tiết cho {proj_name}",
            "Triển khai xử lý & kiểm tra chéo kết quả bằng công cụ AI",
            "Rà soát rủi ro, chuẩn hóa định dạng & xuất tài liệu bàn giao (.docx/.xlsx)",
        ]
        for title in defaults:
            if title.lower() not in existing_lower:
                suggested.append(title)
                existing_lower.add(title.lower())

    new_tasks = [{"title": t, "done": False} for t in suggested[:8]]
    with _lock:
        projects = _read_store("projects", [])
        idx = next((i for i, p in enumerate(projects) if p["id"] == proj_id), None)
        if idx is None:
            return jsonify({"error": "Không tìm thấy dự án"}), 404
        projects[idx].setdefault("tasks", []).extend(new_tasks)
        projects[idx]["updated_at"] = int(time.time() * 1000)
        _write_store("projects", projects)
        updated_proj = projects[idx]
    return jsonify({"ok": True, "added": new_tasks, "project": updated_proj})


# ── Files & Artifacts ─────────────────────────────────────────
@bp.route("/files", methods=["GET"])
def list_files():
    with _lock:
        meta_list = _read_store("files", [])
    existing = []
    for item in meta_list:
        fp = os.path.join(UPLOAD_DIR, item.get("stored_name", ""))
        if os.path.isfile(fp):
            st = os.stat(fp)
            item["size"] = st.st_size
            item["modified_at"] = int(st.st_mtime * 1000)
            existing.append(item)
    existing.sort(key=lambda x: -(x.get("modified_at") or 0))
    return jsonify({"files": existing})


@bp.route("/files", methods=["POST"])
def upload_file():
    if "file" not in request.files:
        return jsonify({"error": "Thiếu tệp tải lên"}), 400
    f = request.files["file"]
    if not f or not f.filename:
        return jsonify({"error": "Tên tệp không hợp lệ"}), 400
    orig = os.path.basename(f.filename)
    safe = secure_filename(orig) or "file"
    fid = uuid.uuid4().hex[:10]
    stored = f"ws_{fid}_{safe}"
    dest = os.path.join(UPLOAD_DIR, stored)
    f.save(dest)
    item = _register_workspace_artifact(
        _user_dir(),
        auth.current_user(),
        orig,
        stored,
        project_id=request.form.get("project_id") or None,
        source=request.form.get("source") or "Upload",
    )
    return jsonify({"file": item}), 201


@bp.route("/files/<file_id>", methods=["GET", "PATCH", "DELETE"])
def file_detail(file_id):
    with _lock:
        items = _read_store("files", [])
        idx = next((i for i, x in enumerate(items) if x["id"] == file_id), None)
        if idx is None:
            return jsonify({"error": "Không tìm thấy tệp"}), 404
        if request.method == "GET":
            return jsonify({"file": items[idx]})
        if request.method == "PATCH":
            d = request.get_json(silent=True) or {}
            if "name" in d and str(d["name"]).strip():
                items[idx]["name"] = str(d["name"]).strip()[:160]
            if "project_id" in d:
                items[idx]["project_id"] = d["project_id"] or None
            items[idx]["modified_at"] = int(time.time() * 1000)
            _write_store("files", items)
            return jsonify({"file": items[idx]})
        item = items.pop(idx)
        _write_store("files", items)
    fp = os.path.join(UPLOAD_DIR, item.get("stored_name", ""))
    try:
        if os.path.isfile(fp):
            os.remove(fp)
    except OSError:
        pass
    return jsonify({"ok": True})


@bp.route("/experts", methods=["GET"])
def list_experts_api():
    """Đội chuyên gia ZEROXAI (persona theo vai trò) để chọn ở khung chat."""
    from core import experts

    return jsonify({"experts": experts.public_list()})


# ── Long-Term Memory (ZEROXAI Memory) ─────────────────────────
@bp.route("/notifications", methods=["GET"])
def list_notifications():
    """Thông báo máy chủ mới hơn `since` (ms). Trình duyệt hỏi mỗi phút rồi đưa vào chuông thông báo."""
    try:
        ts = int(request.args.get("since") or 0)
    except ValueError:
        ts = 0
    return jsonify({"notifications": notify.since(_user_dir(), ts), "now": int(time.time() * 1000)})


@bp.route("/memory", methods=["GET"])
def list_memory():
    return jsonify({"memories": memory_store.list_memories(_user_dir())})


@bp.route("/memory", methods=["POST"])
def create_memory():
    d = request.get_json(silent=True) or {}
    try:
        item = memory_store.add_memory(_user_dir(), d.get("text"), category=d.get("category") or "preference")
        return jsonify({"memory": item}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@bp.route("/memory/<mem_id>", methods=["DELETE"])
def remove_memory(mem_id):
    if not memory_store.delete_memory(_user_dir(), mem_id):
        return jsonify({"error": "Không tìm thấy mục ghi nhớ"}), 404
    return jsonify({"ok": True})


# ── Skill Studio (skills/*/SKILL.md) ──────────────────────────
@bp.route("/skills", methods=["GET"])
def list_skills_api():
    return jsonify({"skills": skills_loader.list_skills(include_disabled=True)})


@bp.route("/skills", methods=["POST"])
def save_skill_api():
    d = request.get_json(silent=True) or {}
    try:
        sk = skills_loader.save_skill(
            name=d.get("name"),
            description=d.get("description") or "",
            triggers=d.get("triggers") or "",
            tools=d.get("tools") or "",
            instructions=d.get("instructions") or "",
            skill_id=d.get("id") or None,
        )
        return jsonify({"skill": sk}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@bp.route("/skills/<skill_id>", methods=["PATCH", "DELETE"])
def skill_detail_api(skill_id):
    if request.method == "DELETE":
        if not skills_loader.delete_skill(skill_id):
            return jsonify({"error": "Không tìm thấy kỹ năng"}), 404
        return jsonify({"ok": True})
    d = request.get_json(silent=True) or {}
    if "enabled" in d:
        if not skills_loader.toggle_skill(skill_id, bool(d["enabled"])):
            return jsonify({"error": "Không tìm thấy kỹ năng"}), 404
        return jsonify({"ok": True, "enabled": bool(d["enabled"])})
    return jsonify({"error": "Thiếu tham số cập nhật"}), 400


# ── Scheduled Agent Automations ───────────────────────────────
@bp.route("/automations", methods=["GET"])
def list_automations_api():
    return jsonify({"automations": automation_runner.list_automations(_user_dir())})


@bp.route("/automations", methods=["POST"])
def create_automation_api():
    d = request.get_json(silent=True) or {}
    user = auth.current_user() or {}
    if not auth.is_account(user):
        return jsonify({"error": "Cần đăng nhập tài khoản để tạo lịch tự động."}), 403
    try:
        it = automation_runner.create_automation(
            _user_dir(),
            name=d.get("name"),
            prompt=d.get("prompt"),
            schedule_type=d.get("schedule_type") or "daily",
            time_hhmm=d.get("time_hhmm") or "08:00",
            interval_minutes=d.get("interval_minutes") or 60,
            project_id=d.get("project_id") or None,
            user_email=user.get("email") or "",
            weekdays=d.get("weekdays"),
            day_of_month=d.get("day_of_month"),
        )
        return jsonify({"automation": it}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@bp.route("/automations/<auto_id>", methods=["PATCH", "DELETE"])
def automation_detail_api(auto_id):
    if request.method == "DELETE":
        if not automation_runner.delete_automation(_user_dir(), auto_id):
            return jsonify({"error": "Không tìm thấy tác vụ tự động"}), 404
        return jsonify({"ok": True})
    d = request.get_json(silent=True) or {}
    it = automation_runner.update_automation(_user_dir(), auto_id, d)
    if not it:
        return jsonify({"error": "Không tìm thấy tác vụ tự động"}), 404
    return jsonify({"automation": it})


# ── Quy trình liên-Studio ─────────────────────────────────────
@bp.route("/recipes", methods=["GET"])
def list_recipes_api():
    from core import recipes

    return jsonify({"builtin": [recipes.public(r) for r in recipes.BUILTIN],
                    "saved": [recipes.public(r) for r in recipes.list_saved(_user_dir())]})


@bp.route("/recipes", methods=["POST"])
def save_recipe_api():
    """Lưu các bước đã chạy của một tin nhắn trợ lý thành quy trình riêng để chạy lại."""
    from core import recipes

    d = request.get_json(silent=True) or {}
    conv = next((c for c in _read_store("conversations", []) if c.get("id") == d.get("conv_id")), None)
    msgs = (conv or {}).get("messages") or []
    idx = next((i for i, m in enumerate(msgs) if m.get("id") == d.get("message_id") and m.get("role") == "assistant"), None)
    if idx is None:
        return jsonify({"error": "Không tìm thấy tin nhắn cần lưu."}), 404
    prompt = next((m.get("content") or "" for m in reversed(msgs[:idx]) if m.get("role") == "user"), "")
    try:
        r = recipes.save_from_steps(_user_dir(), d.get("name"), msgs[idx].get("plan_steps") or [], prompt)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify({"recipe": recipes.public(r)}), 201


@bp.route("/recipes/<slug>", methods=["DELETE"])
def delete_recipe_api(slug):
    from core import recipes

    if not recipes.delete_saved(_user_dir(), slug):
        return jsonify({"error": "Không tìm thấy quy trình (quy trình có sẵn không xoá được)."}), 404
    return jsonify({"ok": True})


# ── Governance: duyệt thao tác L2 ─────────────────────────────
@bp.route("/approvals/<ap_id>", methods=["POST"])
def decide_approval_api(ap_id):
    """Người dùng bấm Duyệt/Từ chối trên tin nhắn trợ lý; duyệt thì chạy đúng công cụ + tham số đã lưu (một lần)."""
    from core import governance, tool_registry

    d = request.get_json(silent=True) or {}
    udir, user = _user_dir(), auth.current_user()
    approve = bool(d.get("approve"))
    ap, err = governance.decide(udir, ap_id, approve)
    if err:
        return jsonify({"error": err}), 409
    now = int(time.time() * 1000)
    if approve:
        ctx = {"prompt": "", "history": [], "attachments": [], "project_id": None, "all_files": _read_store("files", []),
               "user": user, "user_dir": udir, "model": _pick_model(None), "last_artifact": None, "last_output_text": "",
               "emit": lambda *_: None, "approved_call": True,
               "register_artifact": lambda orig, stored, source="ZEROXAI", extra=None: _register_workspace_artifact(
                   udir, user, orig, stored, source=source, extra=extra)}
        res = tool_registry.execute_tool(ap["tool"], ap["args"], ctx)
        content = ("✅ Đã duyệt và làm xong: " if res.get("ok") else "❌ Đã duyệt nhưng chưa làm được: ") + ap["label"]
        detail = res.get("output_text") or res.get("summary") or res.get("error") or ""
        content += f"\n\n{detail}" if detail else ""
    else:
        res, content = {}, f"✖ Đã từ chối: {ap['label']}. ZEROXAI không làm thao tác này."
    msg = {"id": uuid.uuid4().hex[:10], "role": "assistant", "content": content, "artifacts": res.get("artifacts") or [],
           "execution_steps": [f"Governance L{ap['risk']}: {'duyệt' if approve else 'từ chối'} {ap['tool']}"], "created_at": now}
    with _lock:
        convs = _read_store("conversations", [])
        conv = next((c for c in convs if c.get("id") == d.get("conv_id")), None)
        if conv:
            for m in conv["messages"]:
                if (m.get("approval") or {}).get("id") == ap_id:
                    m["approval"] = {**m["approval"], "status": ap["status"]}
            conv["messages"].append(msg)
            conv["updated_at"] = now
            _write_store("conversations", convs)
    return jsonify({"ok": bool(res.get("ok")) if approve else True, "message": msg, "conversation": conv})


# ── Agent theo dõi ────────────────────────────────────────────
@bp.route("/watchers", methods=["GET"])
def list_watchers_api():
    return jsonify({"watchers": [watchers.public(w) for w in watchers.list_watchers(_user_dir())]})


@bp.route("/watchers", methods=["POST"])
def create_watcher_api():
    d = request.get_json(silent=True) or {}
    user = auth.current_user() or {}
    if not auth.is_account(user):
        return jsonify({"error": "Cần đăng nhập tài khoản để giao việc theo dõi."}), 403
    spec = watchers.parse_request(str(d.get("request") or ""))
    if spec.get("error"):
        return jsonify({"error": spec["error"]}), 400
    try:
        it = watchers.create(_user_dir(), spec, user.get("email") or "", name=str(d.get("name") or ""))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify({"watcher": watchers.public(it), "description": watchers.describe(it)}), 201


@bp.route("/watchers/<wid>", methods=["PATCH", "DELETE"])
def watcher_detail_api(wid):
    if request.method == "DELETE":
        if not watchers.delete(_user_dir(), wid):
            return jsonify({"error": "Không tìm thấy mục theo dõi"}), 404
        return jsonify({"ok": True})
    it = watchers.update(_user_dir(), wid, request.get_json(silent=True) or {})
    if not it:
        return jsonify({"error": "Không tìm thấy mục theo dõi"}), 404
    return jsonify({"watcher": watchers.public(it)})


@bp.route("/watchers/<wid>/check", methods=["POST"])
def check_watcher_api(wid):
    if not auth.is_account(auth.current_user() or {}):
        return jsonify({"error": "Cần đăng nhập tài khoản."}), 403
    res = watchers.check_now(current_app._get_current_object(), _user_dir(), wid)
    return jsonify(res), (200 if res.get("ok") or res.get("watcher") else 404)


# ── Mục tiêu dài hạn ─────────────────────────────────────────
@bp.route("/goals", methods=["GET"])
def list_goals_api():
    from core import goals

    return jsonify({"goals": [goals.public(g) for g in goals.list_goals(_user_dir())]})


@bp.route("/goals", methods=["POST"])
def create_goal_api():
    from core import goals

    d = request.get_json(silent=True) or {}
    user = auth.current_user() or {}
    if not auth.is_account(user):
        return jsonify({"error": "Cần đăng nhập tài khoản để giao mục tiêu dài hạn."}), 403
    spec = goals.parse_request(str(d.get("request") or ""))
    try:
        g = goals.create(_user_dir(), spec["objective"], user.get("email") or "", deadline=d.get("deadline") or spec["deadline"])
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify({"goal": goals.public(g)}), 201


@bp.route("/goals/<goal_id>", methods=["PATCH", "DELETE"])
def goal_detail_api(goal_id):
    from core import goals

    udir = _user_dir()
    if request.method == "DELETE":
        return (jsonify({"ok": True}) if goals.delete(udir, goal_id) else (jsonify({"error": "Không tìm thấy mục tiêu"}), 404))
    st = str((request.get_json(silent=True) or {}).get("status") or "")
    if st not in ("active", "paused"):
        return jsonify({"error": "Trạng thái không hợp lệ"}), 400
    g = goals.set_status(udir, goal_id, st)
    return (jsonify({"goal": goals.public(g)}) if g else (jsonify({"error": "Không tìm thấy mục tiêu"}), 404))


@bp.route("/goals/<goal_id>/steps/<step_id>", methods=["POST"])
def goal_step_api(goal_id, step_id):
    from core import goals

    d = request.get_json(silent=True) or {}
    g = goals.mark_step(_user_dir(), goal_id, step_id, done=bool(d.get("done", True)), note="Bạn đánh dấu xong" if d.get("done", True) else "")
    return (jsonify({"goal": goals.public(g)}) if g else (jsonify({"error": "Không tìm thấy bước"}), 404))


@bp.route("/goals/<goal_id>/run", methods=["POST"])
def goal_run_api(goal_id):
    import threading

    from core import goals

    if not auth.is_account(auth.current_user() or {}):
        return jsonify({"error": "Cần đăng nhập tài khoản."}), 403
    udir = _user_dir()
    g = goals.get(udir, goal_id)
    if not g:
        return jsonify({"error": "Không tìm thấy mục tiêu"}), 404
    s = goals.next_auto_step(g)
    if not s:
        return jsonify({"error": "Không còn bước nào ZEROXAI tự làm được lúc này."}), 409
    threading.Thread(target=goals.run_step, args=(current_app._get_current_object(), udir, goal_id), daemon=True).start()
    return jsonify({"ok": True, "step": s["n"], "title": s["title"]}), 202


# ── Bảng phân tích dữ liệu đã lưu (xem lại / chạy lại trên số liệu mới) ──
@bp.route("/analyses", methods=["GET"])
def list_analyses_api():
    from core import data_analyst

    udir = _user_dir()
    return jsonify({"analyses": [data_analyst.public(a) for a in (data_analyst.load(udir) if udir else [])]})


@bp.route("/analyses/<aid>", methods=["DELETE"])
def delete_analysis_api(aid):
    from core import data_analyst

    udir = _user_dir()
    return jsonify({"ok": True}) if udir and data_analyst.delete(udir, aid) else (jsonify({"error": "Không tìm thấy"}), 404)


@bp.route("/analyses/<aid>/run", methods=["POST"])
def rerun_analysis_api(aid):
    from core import data_analyst

    udir = _user_dir()
    if not udir:
        return jsonify({"error": "Cần đăng nhập"}), 401
    user = auth.current_user()
    def reg(orig, stored, source="ZEROXAI", extra=None):
        return _register_workspace_artifact(udir, user, orig, stored, source=source, extra=extra)
    res = data_analyst.rerun(udir, aid, _read_store("files", []), reg)
    if not res.get("ok"):
        return jsonify({"error": res["error"]}), 404 if "Không tìm thấy" in res["error"] else 400
    return jsonify({"analysis": data_analyst.public(res["analysis"]), "run": res["run"]})


@bp.route("/automations/<auto_id>/run", methods=["POST"])
def run_automation_api(auto_id):
    app_obj = current_app._get_current_object()
    udir = _user_dir()
    user = auth.current_user()
    updated, err = automation_runner.run_automation_now(app_obj, udir, auto_id, user=user)
    if err and not updated:
        return jsonify({"error": err}), 404
    return jsonify({"automation": updated, "error": err})
