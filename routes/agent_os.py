"""ZEROXAI Multi-Agent OS Blueprint (/api/agent-os/*).

Exposes real Multi-Agent Runs, Task Graph, Canvas/Browser/Code Workspace snapshots,
normalized SSE streaming with reconnection catch-up, Execution Replay, Pause/Resume/Cancel,
and Risk-based Human Approval endpoints.
"""

import hashlib
import json
import os
from pathlib import Path
import queue
import time

from flask import Blueprint, Response, current_app, jsonify, request, stream_with_context

from core import auth, config
from core.agent_runtime import runtime_manager
from routes import workspace as ws

bp = Blueprint("agent_os", __name__, url_prefix="/api/agent-os")


def _tenant_dir():
    user = auth.current_user()
    if not user:
        return None, None, None
    slug = hashlib.sha256(user["email"].encode("utf-8")).hexdigest()[:16]
    udir = os.path.join(ws.WORKSPACE_DIR, slug)
    os.makedirs(udir, exist_ok=True)
    return user, slug, udir


@bp.before_request
def _require_auth():
    if auth.AUTH_ENABLED and not auth.current_user():
        return jsonify({"error": "Vui lòng đăng nhập để sử dụng ZEROXAI Agent OS", "code": "auth_required"}), 401


@bp.route("/runs", methods=["GET"])
def list_runs():
    _, _, udir = _tenant_dir()
    return jsonify({"runs": runtime_manager.list_runs(udir)})


@bp.route("/runs", methods=["POST"])
def create_run():
    user, slug, udir = _tenant_dir()
    d = request.get_json(silent=True) or {}
    goal = str(d.get("goal") or "").strip()
    if not goal:
        return jsonify({"error": "Mục tiêu thực thi không được để trống"}), 400

    project_id = d.get("project_id") or None
    projects = []
    all_files = []
    with ws._lock:
        try:
            with open(os.path.join(udir, "projects.json"), encoding="utf-8") as f:
                projects = json.load(f)
        except Exception:
            projects = []
        try:
            with open(os.path.join(udir, "files.json"), encoding="utf-8") as f:
                all_files = json.load(f)
        except Exception:
            all_files = []

    proj = next((p for p in projects if p.get("id") == project_id), None) if project_id else None
    if project_id and not proj:
        return jsonify({"error": "Không tìm thấy dự án hoặc không có quyền truy cập"}), 404

    def _update_project_tasks(pid, new_tasks):
        fp = os.path.join(udir, "projects.json")
        with ws._lock:
            try:
                with open(fp, encoding="utf-8") as f:
                    plist = json.load(f)
            except Exception:
                return
            for p in plist:
                if p.get("id") == pid:
                    existing = p.get("tasks") or []
                    existing_titles = {x.get("title") for x in existing}
                    for nt in new_tasks:
                        if nt["title"] not in existing_titles:
                            existing.append(nt)
                    p["tasks"] = existing
                    p["updated_at"] = int(time.time() * 1000)
                    break
            tmp = fp + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(plist, f, ensure_ascii=False, indent=1)
            os.replace(tmp, fp)

    reg_art = lambda orig, stored, source="ZEROXAI Agent OS", extra=None: ws._register_workspace_artifact(
        udir, user, orig, stored, project_id=proj["id"] if proj else None, source=source, extra=extra
    )

    run = runtime_manager.start_run(
        user_dir=udir,
        tenant_id=slug,
        user=user,
        goal=goal,
        project=proj,
        all_files=all_files,
        model=ws.LOCKED_CHAT_MODEL,
        mode=str(d.get("mode") or "auto"),
        use_llm=bool(d.get("use_llm", True)),
        require_approval_for_delivery=bool(d.get("require_approval", False)),
        app_obj=current_app._get_current_object(),
        register_artifact=reg_art,
        update_project_fn=_update_project_tasks,
    )
    return jsonify({"run": run.snapshot()}), 201


@bp.route("/runs/<run_id>", methods=["GET"])
def get_run(run_id):
    _, _, udir = _tenant_dir()
    snap = runtime_manager.get_snapshot(udir, run_id)
    if not snap:
        return jsonify({"error": "Không tìm thấy phiên thực thi"}), 404
    is_live = runtime_manager.get_live(udir, run_id) is not None and snap.get("status") in ("created", "running", "paused")
    return jsonify({"run": snap, "mode": "live" if is_live else "replay"})


@bp.route("/runs/<run_id>/events", methods=["GET"])
def get_run_events(run_id):
    _, _, udir = _tenant_dir()
    snap = runtime_manager.get_snapshot(udir, run_id)
    if not snap:
        return jsonify({"error": "Không tìm thấy phiên thực thi"}), 404
    after = int(request.args.get("after") or 0)
    events = runtime_manager.get_events(udir, run_id, after_sequence=after)
    is_live = runtime_manager.get_live(udir, run_id) is not None and snap.get("status") in ("created", "running", "paused")
    return jsonify({"events": events, "mode": "live" if is_live else "replay", "total": len(events)})


@bp.route("/runs/<run_id>/stream", methods=["GET"])
def stream_run_events(run_id):
    """Real-time SSE stream with Last-Event-ID / after=<seq> catch-up recovery."""
    _, _, udir = _tenant_dir()
    snap = runtime_manager.get_snapshot(udir, run_id)
    if not snap:
        return jsonify({"error": "Không tìm thấy phiên thực thi"}), 404

    after_str = request.args.get("after") or request.headers.get("Last-Event-ID") or "0"
    try:
        after_seq = int(after_str)
    except ValueError:
        after_seq = 0

    live = runtime_manager.get_live(udir, run_id)

    def generate():
        # 1. Catch up any missed persisted events strictly in sequence order
        last_sent = after_seq
        backlog = runtime_manager.get_events(udir, run_id, after_sequence=after_seq)
        for ev in backlog:
            last_sent = max(last_sent, int(ev.get("sequence") or 0))
            yield f"id: {last_sent}\nevent: agent_event\ndata: {json.dumps(ev, ensure_ascii=False)}\n\n"

        # 2. If live run is active, stream subsequent events until terminal state
        if live and live.status in ("created", "running", "paused"):
            q = live.bus.subscribe()
            try:
                while True:
                    try:
                        ev = q.get(timeout=1.0)
                        seq = int(ev.get("sequence") or 0)
                        if seq <= last_sent:
                            continue
                        last_sent = seq
                        yield f"id: {seq}\nevent: agent_event\ndata: {json.dumps(ev, ensure_ascii=False)}\n\n"
                        if ev.get("type") in ("run.completed", "run.failed", "run.cancelled"):
                            break
                    except queue.Empty:
                        if live.status in ("completed", "failed", "cancelled"):
                            break
                        yield ": keepalive\n\n"
            finally:
                live.bus.unsubscribe(q)

        # 3. Emit final synchronized snapshot
        final_snap = runtime_manager.get_snapshot(udir, run_id)
        yield f"event: snapshot\ndata: {json.dumps(final_snap, ensure_ascii=False)}\n\n"

    return Response(
        stream_with_context(generate()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@bp.route("/runs/<run_id>/files/<path:rel_path>", methods=["GET"])
def read_sandbox_file(run_id, rel_path):
    _, _, udir = _tenant_dir()
    run_dir = Path(udir) / "runs" / run_id
    sandbox_root = (run_dir / "sandbox").resolve()
    if not sandbox_root.is_dir():
        return jsonify({"error": "Không tìm thấy sandbox"}), 404
    norm = rel_path.replace("\\", "/").lstrip("/")
    if not norm or ".." in Path(norm).parts:
        return jsonify({"error": "Đường dẫn không hợp lệ"}), 400
    full = (sandbox_root / norm).resolve()
    if full != sandbox_root and sandbox_root not in full.parents:
        return jsonify({"error": "Truy cập bị từ chối"}), 403
    if not full.is_file():
        return jsonify({"error": "Không tìm thấy tệp"}), 404
    return jsonify({"path": norm, "content": full.read_text(encoding="utf-8", errors="replace")})


@bp.route("/runs/<run_id>/control", methods=["POST"])
def control_run(run_id):
    _, _, udir = _tenant_dir()
    live = runtime_manager.get_live(udir, run_id)
    if not live:
        return jsonify({"error": "Phiên thực thi không còn đang chạy"}), 404
    action = str((request.get_json(silent=True) or {}).get("action") or "").lower().strip()
    if action == "pause":
        live.pause()
    elif action == "resume":
        live.resume()
    elif action == "cancel":
        live.cancel()
    else:
        return jsonify({"error": "Hành động không hợp lệ (pause|resume|cancel)"}), 400
    return jsonify({"run": live.snapshot()})


@bp.route("/runs/<run_id>/approvals/<approval_id>", methods=["POST"])
def resolve_approval(run_id, approval_id):
    user, _, udir = _tenant_dir()
    live = runtime_manager.get_live(udir, run_id)
    if not live:
        return jsonify({"error": "Phiên thực thi không còn hoạt động"}), 404
    approved = bool((request.get_json(silent=True) or {}).get("approved", False))
    ok = live.resolve_approval(approval_id, approved, actor=user.get("email", "user"))
    if not ok:
        return jsonify({"error": "Không tìm thấy yêu cầu phê duyệt đang chờ"}), 404
    return jsonify({"ok": True, "run": live.snapshot()})
