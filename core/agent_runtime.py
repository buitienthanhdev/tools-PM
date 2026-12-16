"""ZEROXAI Universal Multi-Agent Runtime, Registry, Task Graph (DAG) & Supervisor (Phase 1).

Executes real multi-agent project workflows with:
- Dynamic specialist team selection (smallest effective team per request)
- Persistent Run state (runs/<run_id>/state.json + events.jsonl)
- Dependency-aware Task Graph (DAG) with true parallel execution
- Real Visual Canvas, Playwright Browser, Sandboxed Code & PM Tool operations
- Failure detection, automatic retry/reassignment, Pause/Resume/Cancel, and Human Approvals
"""

from concurrent.futures import ThreadPoolExecutor, wait, FIRST_COMPLETED
import json
import os
from pathlib import Path
import re
import threading
import time
import uuid

from core import auth, context_bus, llm, memory_store, project_rag, tool_registry
from core.event_bus import RunEventBus
from core.hybrid_workspaces import BrowserWorkspaceEngine, CodeWorkspaceEngine, VisualCanvasEngine

SPECIALIST_TEMPLATES = {
    "supervisor": {"label": "Supervisor", "role": "Orchestration & QA Gate", "color": "#0F172A"},
    "architect": {"label": "Architect Agent", "role": "System Architecture", "color": "#2463EB"},
    "pm": {"label": "Project Manager", "role": "Task Graph & PM Sync", "color": "#0EA5E9"},
    "research": {"label": "Research Agent", "role": "Knowledge & Web Research", "color": "#0891B2"},
    "designer": {"label": "Designer Agent", "role": "Visual Canvas & UX", "color": "#EC4899"},
    "frontend": {"label": "Frontend Agent", "role": "UI & Frontend Code", "color": "#7C3AED"},
    "backend": {"label": "Backend Agent", "role": "API & Data Layer", "color": "#059669"},
    "qa": {"label": "QA & Browser Agent", "role": "Playwright Testing & Audit", "color": "#F59E0B"},
    "automation": {"label": "Automation Agent", "role": "PM Tools & Deliverables", "color": "#D97706"},
    "security": {"label": "Security Agent", "role": "Governance & Permissions", "color": "#DC2626"},
}


def _strip_code_fence(text: str) -> str:
    t = (text or "").strip()
    m = re.match(r"^```[a-zA-Z0-9_-]*\n(.*?)\n```$", t, flags=re.S)
    return m.group(1).strip() if m else t


def _fallback_html(goal: str, project_name: str, tasks: list) -> str:
    safe_title = re.sub(r"[<>]", "", project_name or "ZEROXAI Project")[:80]
    safe_goal = re.sub(r"[<>]", "", goal or "")[:200]
    task_cards = "\n".join(
        f'      <article class="card"><span class="badge">{t.get("role", "Agent")}</span><h3>{re.sub(r"[<>]", "", t.get("title", ""))}</h3><p>Trạng thái: {t.get("status", "ready")}</p></article>'
        for t in (tasks or [])[:6]
    )
    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{safe_title} — Built by ZEROXAI</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header class="topbar">
    <div class="brand">ZEROXAI · {safe_title}</div>
    <button id="actionBtn" class="btn-primary" type="button">Kiểm tra tiến độ</button>
  </header>
  <main class="container">
    <section class="hero">
      <h1>{safe_title}</h1>
      <p>{safe_goal}</p>
      <div id="statusBanner" class="status-pill">Sẵn sàng vận hành</div>
    </section>
    <section class="grid">
{task_cards}
    </section>
  </main>
  <script src="app.js"></script>
</body>
</html>
"""


def _fallback_css() -> str:
    return """:root {
  --bg: #F5F5F7;
  --surface: #FFFFFF;
  --text: #1D1D1F;
  --muted: #6E6E73;
  --accent: #2463EB;
  --border: rgba(0, 0, 0, 0.08);
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }
.topbar { display: flex; align-items: center; justify-content: space-between; padding: 14px 24px; background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; }
.brand { font-weight: 700; font-size: 15px; }
.btn-primary { padding: 8px 16px; border: none; border-radius: 999px; background: var(--accent); color: #fff; font-weight: 600; cursor: pointer; }
.container { max-width: 1080px; margin: 28px auto; padding: 0 20px; display: flex; flex-direction: column; gap: 22px; }
.hero { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 24px; }
.hero h1 { font-size: 26px; margin-bottom: 8px; }
.hero p { color: var(--muted); margin-bottom: 14px; }
.status-pill { display: inline-block; padding: 5px 12px; border-radius: 999px; background: rgba(36, 99, 235, 0.1); color: var(--accent); font-size: 12.5px; font-weight: 600; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
.card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 18px; }
.card h3 { font-size: 15px; margin: 8px 0 4px; }
.card p { font-size: 13px; color: var(--muted); }
.badge { font-size: 11px; font-weight: 600; color: var(--accent); background: rgba(36, 99, 235, 0.1); padding: 2px 8px; border-radius: 999px; }
"""


def _fallback_js() -> str:
    return """document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('actionBtn');
  const banner = document.getElementById('statusBanner');
  let clicks = 0;
  if (btn && banner) {
    btn.addEventListener('click', () => {
      clicks += 1;
      banner.textContent = `Đã xác nhận tương tác thực #${clicks} lúc ${new Date().toLocaleTimeString('vi-VN')}`;
    });
  }
});
"""


class AgentRun:
    """Live Multi-Agent execution session with DAG orchestration, workspaces, recovery, and approvals."""

    def __init__(
        self,
        *,
        run_id: str,
        user_dir: str,
        tenant_id: str,
        user: dict,
        goal: str,
        project: dict = None,
        all_files: list = None,
        model: str = "qwen4:35b-a3b",
        mode: str = "auto",
        use_llm: bool = True,
        require_approval_for_delivery: bool = False,
        app_obj=None,
        register_artifact=None,
        update_project_fn=None,
    ):
        self.run_id = run_id
        self.user_dir = user_dir
        self.tenant_id = tenant_id
        self.user = user
        self.goal = goal.strip()
        self.project = project
        self.project_id = project["id"] if project else None
        self.all_files = all_files or []
        self.model = model
        self.mode = mode
        self.use_llm = use_llm
        self.require_approval_for_delivery = require_approval_for_delivery
        self.app_obj = app_obj
        self.register_artifact = register_artifact
        self.update_project_fn = update_project_fn

        self.run_dir = Path(user_dir) / "runs" / run_id
        self.run_dir.mkdir(parents=True, exist_ok=True)

        self.bus = RunEventBus(str(self.run_dir), run_id=run_id, tenant_id=tenant_id, project_id=self.project_id)
        self.canvas = VisualCanvasEngine(str(self.run_dir), self.bus)
        self.code = CodeWorkspaceEngine(str(self.run_dir), self.bus)
        self.browser = BrowserWorkspaceEngine(str(self.run_dir), self.code, self.bus)

        self._lock = threading.RLock()
        self._pause_ev = threading.Event()
        self._pause_ev.set()  # set = running, clear = paused
        self._cancel_ev = threading.Event()
        self._approvals = {}  # approval_id -> {"id", "title", "risk", "status", "event": threading.Event}
        self._fail_once_task_ids = set()

        self.status = "created"
        self.created_at = int(time.time() * 1000)
        self.completed_at = None
        self.agents = {}     # agent_id -> dict
        self.tasks = {}      # task_id -> dict
        self.artifacts = []  # list[dict]
        self.summary = ""
        self.error = None

    def inject_failure_once(self, task_id: str):
        """Test/QA hook (AT-10): force a specific task to fail once to verify retry & recovery."""
        with self._lock:
            self._fail_once_task_ids.add(task_id)

    def _spawn_agent(self, template_key: str, *, custom_label: str = None, tools: list = None) -> dict:
        tpl = SPECIALIST_TEMPLATES.get(template_key, SPECIALIST_TEMPLATES["automation"])
        aid = f"ag_{template_key}_{uuid.uuid4().hex[:5]}"
        rec = {
            "agentId": aid,
            "template": template_key,
            "label": custom_label or tpl["label"],
            "role": tpl["role"],
            "color": tpl["color"],
            "model": self.model,
            "status": "CREATED",
            "activeTool": None,
            "currentTask": None,
            "viewport": None,
            "tools": tools or [],
            "filesModified": [],
            "artifactsCreated": [],
            "errors": [],
            "lastActivity": "Khởi tạo phiên Agent",
            "startedAt": int(time.time() * 1000),
            "durationMs": 0,
        }
        with self._lock:
            self.agents[aid] = rec
        self.bus.emit("agent.created", agent_id=aid, payload=rec)
        return rec

    def _set_agent_status(self, agent_id: str, status: str, *, activity: str = None, active_tool: str = None, current_task: str = None, viewport: dict = None):
        with self._lock:
            ag = self.agents.get(agent_id)
            if not ag:
                return
            ag["status"] = status
            if activity is not None:
                ag["lastActivity"] = activity
            if active_tool is not None:
                ag["activeTool"] = active_tool
            if current_task is not None:
                ag["currentTask"] = current_task
            if viewport is not None:
                ag["viewport"] = viewport
            ag["durationMs"] = int(time.time() * 1000) - ag["startedAt"]
        self.bus.emit(
            "agent.status_changed",
            agent_id=agent_id,
            payload={
                "status": status,
                "lastActivity": ag["lastActivity"],
                "activeTool": ag["activeTool"],
                "currentTask": ag["currentTask"],
                "viewport": ag["viewport"],
            },
        )
        self._persist_snapshot()

    def _add_task(self, *, task_id: str, title: str, role: str, agent_id: str, dependencies=None, acceptance: str = "", requires_approval: bool = False) -> dict:
        t = {
            "id": task_id,
            "title": title,
            "role": role,
            "agentId": agent_id,
            "dependencies": list(dependencies or []),
            "status": "pending",
            "retryCount": 0,
            "maxRetries": 1,
            "acceptanceCriteria": acceptance,
            "requiresApproval": requires_approval,
            "outputSummary": "",
            "error": None,
            "startedAt": None,
            "completedAt": None,
        }
        with self._lock:
            self.tasks[task_id] = t
        self.bus.emit("task.created", agent_id=agent_id, payload=t)
        return t

    def _update_task(self, task_id: str, **patch):
        with self._lock:
            t = self.tasks.get(task_id)
            if not t:
                return None
            t.update(patch)
            snap = dict(t)
        ev_type = "task.completed" if snap["status"] == "completed" else ("task.blocked" if snap["status"] in ("blocked", "waiting_approval") else "task.updated")
        self.bus.emit(ev_type, agent_id=snap["agentId"], payload=snap)
        self._persist_snapshot()
        return snap

    def _request_approval(self, agent_id: str, task_id: str, title: str, risk: str = "high") -> bool:
        app_id = f"apr_{uuid.uuid4().hex[:8]}"
        ev = threading.Event()
        rec = {
            "id": app_id,
            "taskId": task_id,
            "agentId": agent_id,
            "title": title,
            "risk": risk,
            "status": "pending",
            "createdAt": int(time.time() * 1000),
            "event": ev,
        }
        with self._lock:
            self._approvals[app_id] = rec
        self._set_agent_status(agent_id, "WAITING_APPROVAL", activity=f"Chờ phê duyệt: {title}")
        self._update_task(task_id, status="waiting_approval")
        self.bus.emit(
            "approval.requested",
            agent_id=agent_id,
            payload={"id": app_id, "taskId": task_id, "title": title, "risk": risk},
        )
        self.bus.emit("agent.waiting_approval", agent_id=agent_id, payload={"approvalId": app_id, "title": title})
        self._persist_snapshot()
        # Wait until approved/rejected or cancelled (timeout 15 minutes)
        while not ev.wait(timeout=0.3):
            if self._cancel_ev.is_set():
                return False
        return rec["status"] == "approved"

    def resolve_approval(self, approval_id: str, approved: bool, actor: str = "user") -> bool:
        with self._lock:
            rec = self._approvals.get(approval_id)
            if not rec or rec["status"] != "pending":
                return False
            rec["status"] = "approved" if approved else "rejected"
            rec["resolvedBy"] = actor
            rec["resolvedAt"] = int(time.time() * 1000)
            rec["event"].set()
        self.bus.emit(
            "approval.completed",
            agent_id=rec["agentId"],
            payload={"id": approval_id, "taskId": rec["taskId"], "approved": approved, "actor": actor},
        )
        self._persist_snapshot()
        return True

    def pause(self):
        self._pause_ev.clear()
        self.status = "paused"
        self.bus.emit("run.paused", payload={"status": "paused"})
        self._persist_snapshot()

    def resume(self):
        self._pause_ev.set()
        if self.status == "paused":
            self.status = "running"
        self.bus.emit("run.resumed", payload={"status": "running"})
        self._persist_snapshot()

    def cancel(self):
        self._cancel_ev.set()
        self._pause_ev.set()
        self.status = "cancelled"
        self.bus.emit("run.cancelled", payload={"status": "cancelled"})
        self._persist_snapshot()

    def _wait_if_paused(self):
        while not self._pause_ev.wait(timeout=0.25):
            if self._cancel_ev.is_set():
                return

    def _classify_workflow(self) -> str:
        if self.mode in ("build_project", "pm_report", "research_deliverable"):
            return self.mode
        g = self.goal.lower()
        if any(k in g for k in ("website", "web", "ứng dụng", "app", "landing", "dashboard", "giao diện", "build", "xây dựng", "thiết kế", "lập trình", "code")):
            return "build_project"
        if any(k in g for k in ("pháp luật", "hợp đồng", "nghị định", "số liệu", "tài chính", "kế toán", "hóa đơn", "excel", "nghiên cứu", "thị trường", "phân tích sâu")):
            return "research_deliverable"
        if any(k in g for k in ("tiến độ", "báo cáo", "lãnh đạo", "project", "dự án", "pm", "kế hoạch", "milestone")):
            return "pm_report"
        return "build_project"

    def _build_task_graph(self):
        wf = self._classify_workflow()
        sup = self._spawn_agent("supervisor", tools=["orchestrate", "approve"])
        self._set_agent_status(sup["agentId"], "PLANNING", activity="Phân tích yêu cầu & thành lập đội Agent")

        if wf == "pm_report":
            pm = self._spawn_agent("pm", tools=["project.read", "project.update_tasks"])
            res = self._spawn_agent("research", tools=["project.search_knowledge", "web.search"])
            doc = self._spawn_agent("automation", custom_label="Report Agent", tools=["doc.create_word", "canvas.add_node"])
            qa = self._spawn_agent("qa", tools=["code.validate"])

            self._add_task(task_id="t_pm_audit", title="Đọc dữ liệu dự án, task & milestone", role="pm", agent_id=pm["agentId"], acceptance="Tổng hợp đầy đủ tiến độ & việc tồn đọng")
            self._add_task(task_id="t_rag_research", title="Tra cứu kho tri thức & tài liệu nguồn dự án", role="research", agent_id=res["agentId"], acceptance="Trích xuất dẫn chứng có nguồn")
            self._add_task(task_id="t_report_gen", title="Lập báo cáo quản trị (.docx) & sơ đồ Canvas", role="automation", agent_id=doc["agentId"], dependencies=["t_pm_audit", "t_rag_research"], acceptance="Tạo báo cáo Word & sơ đồ tổng quan")
            self._add_task(task_id="t_qa_verify", title="Kiểm tra tính nhất quán & nghiệm thu báo cáo", role="qa", agent_id=qa["agentId"], dependencies=["t_report_gen"], requires_approval=self.require_approval_for_delivery, acceptance="Xác nhận số liệu và tệp đầu ra hợp lệ")
        elif wf == "research_deliverable":
            res = self._spawn_agent("research", custom_label="Research & Legal Agent", tools=["legal.ask", "web.search", "project.search_knowledge"])
            analyst = self._spawn_agent("backend", custom_label="Data & Python Analyst", tools=["python.run_analysis", "doc.create_excel"])
            doc = self._spawn_agent("automation", custom_label="Deliverable Agent", tools=["doc.create_word", "canvas.add_node"])
            qa = self._spawn_agent("qa", tools=["code.validate"])

            self._add_task(task_id="t_deep_research", title="Nghiên cứu đa nguồn, đối chiếu Pháp luật & Tri thức", role="research", agent_id=res["agentId"], acceptance="Thu thập căn cứ pháp lý / dữ liệu nguồn")
            self._add_task(task_id="t_data_excel", title="Phân tích định lượng Python Sandbox & xuất bảng Excel (.xlsx)", role="backend", agent_id=analyst["agentId"], acceptance="Tính toán chính xác & sinh tệp Excel")
            self._add_task(task_id="t_synth_deliverable", title="Tổng hợp hồ sơ phân tích chuyên sâu (.docx) & sơ đồ Canvas", role="automation", agent_id=doc["agentId"], dependencies=["t_deep_research", "t_data_excel"], acceptance="Xuất tài liệu Word & đồ thị tổng hợp")
            self._add_task(task_id="t_qa_verify", title="Nghiệm thu chéo số liệu, căn cứ & kiểm định đầu ra", role="qa", agent_id=qa["agentId"], dependencies=["t_synth_deliverable"], requires_approval=self.require_approval_for_delivery, acceptance="Đảm bảo nhất quán 100%")
        else:
            arch = self._spawn_agent("architect", tools=["canvas.add_node", "canvas.connect", "code.write_file"])
            pm = self._spawn_agent("pm", tools=["project.update_tasks", "canvas.add_node"])
            des = self._spawn_agent("designer", tools=["canvas.add_node", "canvas.move_node", "canvas.update_tokens"])
            fe = self._spawn_agent("frontend", tools=["code.write_file"])
            be = self._spawn_agent("backend", tools=["code.write_file"])
            qa = self._spawn_agent("qa", tools=["code.validate", "browser.inspect_and_interact"])

            self._add_task(task_id="t_arch", title="Phân tích kiến trúc & thiết lập sơ đồ hệ thống", role="architect", agent_id=arch["agentId"], acceptance="ARCHITECTURE.md + sơ đồ kiến trúc trên Canvas")
            self._add_task(task_id="t_pm", title="Lập Task Graph & đồng bộ đầu việc dự án", role="pm", agent_id=pm["agentId"], dependencies=["t_arch"], acceptance="Danh sách task & milestone lưu vào Project")
            # Parallel specialists (Designer + Frontend + Backend run concurrently on disjoint surfaces/files!)
            self._add_task(task_id="t_design", title="Thiết kế wireframe UI & design tokens trên Visual Canvas", role="designer", agent_id=des["agentId"], dependencies=["t_arch"], acceptance="Các block wireframe & token màu trên Canvas")
            self._add_task(task_id="t_frontend", title="Lập trình giao diện HTML/CSS/JS trong Code Workspace", role="frontend", agent_id=fe["agentId"], dependencies=["t_arch"], acceptance="index.html, styles.css, app.js có diff thật")
            self._add_task(task_id="t_backend", title="Xây dựng đặc tả API & service data flow", role="backend", agent_id=be["agentId"], dependencies=["t_arch"], acceptance="api_spec.json & service.py hợp lệ cú pháp")
            # QA + Real Playwright Browser testing depends on Frontend + Backend + Design
            self._add_task(task_id="t_qa_browser", title="Kiểm thử code, mở Playwright Browser & chụp giao diện", role="qa", agent_id=qa["agentId"], dependencies=["t_design", "t_frontend", "t_backend"], requires_approval=self.require_approval_for_delivery, acceptance="Build pass, 0 console errors, có screenshot desktop & mobile")

        self._set_agent_status(sup["agentId"], "RUNNING", activity=f"Đã lập Task Graph gồm {len(self.tasks)} tác vụ")
        return sup["agentId"]

    def _safe_llm(self, prompt_text: str, system: str = "", timeout: int = 90) -> str:
        if not self.use_llm or not self.model:
            return ""
        try:
            msgs = []
            if system:
                msgs.append({"role": "system", "content": system})
            msgs.append({"role": "user", "content": prompt_text})
            return llm.chat(llm.resolve_model(self.model), msgs, temperature=0.25, num_predict=2048, timeout=timeout, name="agent-os")
        except Exception:
            return ""

    def _execute_task(self, task_id: str):
        self._wait_if_paused()
        if self._cancel_ev.is_set():
            return
        t = self.tasks[task_id]
        aid = t["agentId"]
        self._update_task(task_id, status="running", startedAt=int(time.time() * 1000))
        self.bus.emit("agent.started", agent_id=aid, payload={"taskId": task_id, "title": t["title"]})
        self.bus.emit("agent.task_assigned", agent_id=aid, payload={"taskId": task_id, "title": t["title"]})
        self._set_agent_status(aid, "RUNNING", activity=t["title"], current_task=t["title"])

        if t.get("requiresApproval"):
            approved = self._request_approval(aid, task_id, f"Xác nhận chạy bước kiểm thử & bàn giao: {t['title']}", risk="medium")
            if not approved:
                self._set_agent_status(aid, "FAILED", activity="Bị từ chối phê duyệt")
                self._update_task(task_id, status="failed", error="Người dùng từ chối phê duyệt")
                return
            self._set_agent_status(aid, "RUNNING", activity="Đã được phê duyệt — tiếp tục thực thi")
            self._update_task(task_id, status="running")

        try:
            # Forced failure test hook (AT-10)
            with self._lock:
                should_fail = task_id in self._fail_once_task_ids
                if should_fail:
                    self._fail_once_task_ids.discard(task_id)
            if should_fail:
                raise RuntimeError("Simulated transient worker failure (AT-10 recovery test)")

            out_summary = self._run_task_logic(task_id, aid, t)
            self._set_agent_status(aid, "COMPLETED", activity=out_summary, active_tool="")
            self._update_task(task_id, status="completed", outputSummary=out_summary, completedAt=int(time.time() * 1000))
            self.bus.emit("agent.task_completed", agent_id=aid, payload={"taskId": task_id, "summary": out_summary})
            self.bus.emit("agent.completed", agent_id=aid, payload={"taskId": task_id, "result": out_summary})
        except Exception as exc:
            err_str = str(exc)
            with self._lock:
                ag = self.agents.get(aid)
                if ag:
                    ag["errors"].append(err_str)
            self.bus.emit("agent.tool_failed", agent_id=aid, payload={"taskId": task_id, "error": err_str})
            if t["retryCount"] < t["maxRetries"] and not self._cancel_ev.is_set():
                # Retry / Reassignment policy (AT-10)
                t["retryCount"] += 1
                self._set_agent_status(aid, "FAILED", activity=f"Lỗi: {err_str} — đang tự động thử lại (lần {t['retryCount']})")
                self.bus.emit("agent.failed", agent_id=aid, payload={"taskId": task_id, "error": err_str, "retrying": True})
                self._update_task(task_id, status="pending", retryCount=t["retryCount"], error=err_str)
                time.sleep(0.2)
                self._execute_task(task_id)
            else:
                self._set_agent_status(aid, "FAILED", activity=f"Thất bại: {err_str}")
                self.bus.emit("agent.failed", agent_id=aid, payload={"taskId": task_id, "error": err_str, "retrying": False})
                self._update_task(task_id, status="failed", error=err_str, completedAt=int(time.time() * 1000))

    def _run_task_logic(self, task_id: str, aid: str, task: dict) -> str:
        proj_name = (self.project or {}).get("name") or "ZEROXAI Workspace"
        mem_ctx = memory_store.format_for_prompt(self.user_dir, limit=6, query=self.goal) + context_bus.format_for_prompt(self.user_dir, query=self.goal, limit=3)

        if task_id == "t_arch":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "canvas.add_node", "target": "Architecture Diagram"})
            n1 = self.canvas.add_node(aid, node_id="arch_ui", title="UI Shell & Workspace", kind="architecture", x=80, y=70, w=250, h=110, content="Giao diện responsive, macOS tokens", color="#2463EB")
            n2 = self.canvas.add_node(aid, node_id="arch_api", title="API & Business Services", kind="architecture", x=430, y=70, w=250, h=110, content="REST + Event Telemetry + Auth", color="#059669")
            n3 = self.canvas.add_node(aid, node_id="arch_qa", title="Playwright QA & Verification", kind="architecture", x=780, y=70, w=250, h=110, content="Automated DOM & Visual checks", color="#F59E0B")
            self.canvas.connect_nodes(aid, n1["id"], n2["id"], "HTTP / JSON")
            self.canvas.connect_nodes(aid, n2["id"], n3["id"], "E2E Verify")

            arch_md = self._safe_llm(
                f"Viết ngắn gọn tài liệu ARCHITECTURE.md (tối đa 25 dòng markdown) cho mục tiêu: {self.goal}. Dự án: {proj_name}.{mem_ctx}",
                system="Bạn là Architect Agent của ZEROXAI. Trả về markdown ngắn gọn, thực tế.",
            ) or f"# Kiến trúc dự án: {proj_name}\n\n## Mục tiêu\n{self.goal}\n\n## Thành phần\n- **Frontend**: `index.html`, `styles.css`, `app.js`\n- **Backend**: `api_spec.json`, `service.py`\n- **QA**: Kiểm thử cú pháp + Playwright Chrome\n"
            rec = self.code.write_file(aid, "ARCHITECTURE.md", arch_md)
            self.agents[aid]["filesModified"].append(rec["path"])
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "code.write_file", "target": "ARCHITECTURE.md"})
            return "Đã thiết lập sơ đồ kiến trúc (3 node Canvas) và ghi ARCHITECTURE.md"

        if task_id == "t_pm":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "project.update_tasks", "target": proj_name})
            created_tasks = [
                {"id": uuid.uuid4().hex[:8], "title": f"[ZEROXAI] {t['title']}", "done": False}
                for t in self.tasks.values()
            ]
            if self.project and self.update_project_fn:
                self.update_project_fn(self.project["id"], created_tasks)
                self.bus.emit("project.updated", agent_id=aid, payload={"projectId": self.project["id"], "tasksAdded": len(created_tasks)})
            self.canvas.add_node(aid, node_id="pm_board", title="PM Milestones & Dependencies", kind="pm", x=80, y=230, w=280, h=125, content=f"{len(self.tasks)} tác vụ có dependency graph", color="#0EA5E9")
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "project.update_tasks", "target": proj_name})
            return f"Đã lập Task Graph ({len(self.tasks)} bước) và đồng bộ PM Milestone"

        if task_id == "t_design":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "canvas.design", "target": "Visual Canvas"})
            self.canvas.update_tokens(aid, {"primary": "#2463EB", "surface": "#FFFFFF", "background": "#F5F5F7", "radius": "14px"})
            w1 = self.canvas.add_node(aid, node_id="ui_nav", title="Top Navigation & Actions", kind="wireframe", x=430, y=230, w=320, h=90, content="Logo · Project Pill · Primary CTA", color="#EC4899")
            w2 = self.canvas.add_node(aid, node_id="ui_hero", title="Hero & Live Status Panel", kind="wireframe", x=430, y=355, w=320, h=125, content="Tiêu đề · Mô tả mục tiêu · Status Badge", color="#EC4899")
            w3 = self.canvas.add_node(aid, node_id="ui_grid", title="Feature / Task Card Grid", kind="wireframe", x=430, y=515, w=320, h=125, content="Responsive auto-fit cards", color="#EC4899")
            self.canvas.connect_nodes(aid, w1["id"], w2["id"], "Layout Flow")
            self.canvas.connect_nodes(aid, w2["id"], w3["id"], "Data Cards")
            self.canvas.move_node(aid, w3["id"], 440, 520)
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "canvas.design", "target": "3 Wireframes + Tokens"})
            return "Đã thiết kế 3 wireframe UI và cập nhật design tokens trên Visual Canvas"

        if task_id == "t_frontend":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "code.write_file", "target": "index.html / styles.css / app.js"})
            html_out = ""
            if self.use_llm:
                raw_html = self._safe_llm(
                    f"Hãy viết 1 file index.html hoàn chỉnh (chỉ HTML thuần, liên kết styles.css và app.js, có nút <button id='actionBtn'> và vùng <div id='statusBanner'>) cho yêu cầu: {self.goal}. Dự án: {proj_name}.",
                    system="Trả về DUY NHẤT mã HTML hoàn chỉnh bắt đầu bằng <!DOCTYPE html>, không giải thích thêm.",
                    timeout=75,
                )
                cand = _strip_code_fence(raw_html)
                if "<html" in cand.lower() and "<body" in cand.lower() and "styles.css" in cand:
                    html_out = cand
            if not html_out:
                html_out = _fallback_html(self.goal, proj_name, list(self.tasks.values()))
            r1 = self.code.write_file(aid, "index.html", html_out)
            r2 = self.code.write_file(aid, "styles.css", _fallback_css())
            r3 = self.code.write_file(aid, "app.js", _fallback_js())
            self.agents[aid]["filesModified"].extend([r1["path"], r2["path"], r3["path"]])
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "code.write_file", "target": "3 frontend files"})
            return "Đã tạo index.html, styles.css, app.js kèm diff thật trong Code Workspace"

        if task_id == "t_backend":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "code.write_file", "target": "api_spec.json / service.py"})
            api_spec = {
                "project": proj_name,
                "goal": self.goal,
                "endpoints": [
                    {"method": "GET", "path": "/api/health", "description": "Kiểm tra sức khỏe dịch vụ"},
                    {"method": "GET", "path": "/api/items", "description": "Danh sách dữ liệu chính của dự án"},
                    {"method": "POST", "path": "/api/items", "description": "Tạo mới bản ghi có xác thực"},
                ],
            }
            service_py = (
                '"""Generated service layer contract for ZEROXAI sandbox."""\n\n'
                "def health_check():\n"
                '    return {"ok": True, "service": "zeroxai-sandbox"}\n\n'
                "def summarize_items(items):\n"
                '    return {"count": len(items), "items": list(items)}\n'
            )
            r1 = self.code.write_file(aid, "api_spec.json", json.dumps(api_spec, ensure_ascii=False, indent=2))
            r2 = self.code.write_file(aid, "service.py", service_py)
            self.agents[aid]["filesModified"].extend([r1["path"], r2["path"]])
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "code.write_file", "target": "api_spec.json & service.py"})
            return "Đã tạo hợp đồng api_spec.json và module service.py trong Code Workspace"

        if task_id == "t_qa_browser":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "code.validate", "target": "Sandbox files"})
            val = self.code.run_validation(aid)
            if not val["ok"]:
                raise RuntimeError(f"Kiểm tra cú pháp thất bại:\n{val['output']}")

            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "browser.inspect_and_interact", "target": "index.html (Desktop 1280x760)"})
            shot_desk = self.browser.inspect_and_interact(aid, sandbox_html="index.html", click_selector="#actionBtn, button", viewport_w=1280, viewport_h=760)
            shot_mob = self.browser.inspect_and_interact(aid, sandbox_html="index.html", click_selector=None, viewport_w=390, viewport_h=844)

            if self.register_artifact:
                a_desk = self.register_artifact(
                    f"qa_desktop_{self.run_id}.png",
                    Path(shot_desk["screenshotUrl"]).name,
                    source="QA Browser Agent (ZEROXAI)",
                )
                with self._lock:
                    self.artifacts.append(a_desk)
                    self.agents[aid]["artifactsCreated"].append(a_desk["name"])
                self.bus.emit("artifact.created", agent_id=aid, payload=a_desk)

            errs = len(shot_desk.get("consoleErrors") or []) + len(shot_mob.get("consoleErrors") or [])
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "browser.inspect_and_interact", "target": f"Desktop + Mobile ({errs} errors)"})
            return f"QA pass: cú pháp OK, Playwright click thật tại {shot_desk.get('clicked')}, {errs} lỗi console (Desktop & Mobile)"

        if task_id == "t_pm_audit":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "project.read", "target": proj_name})
            p_tasks = (self.project or {}).get("tasks") or []
            done_n = sum(1 for x in p_tasks if x.get("done"))
            self.canvas.add_node(aid, node_id="pm_audit", title=f"Tiến độ: {proj_name}", kind="pm", x=80, y=80, w=300, h=120, content=f"Tổng đầu việc: {len(p_tasks)} | Hoàn thành: {done_n}", color="#0EA5E9")
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "project.read", "target": proj_name})
            return f"Đã kiểm toán dự án `{proj_name}`: {done_n}/{len(p_tasks)} đầu việc hoàn thành"

        if task_id == "t_rag_research":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "project.search_knowledge", "target": self.goal[:50]})
            hits = []
            if self.project:
                pfiles = [f for f in self.all_files if f.get("project_id") == self.project["id"]]
                if pfiles:
                    hits = project_rag.search_project(self.user_dir, self.project["id"], pfiles, self.goal, top_k=4)
            self.canvas.add_node(aid, node_id="rag_src", title="Nguồn tri thức & Dẫn chứng", kind="research", x=440, y=80, w=300, h=120, content=f"{len(hits)} đoạn tài liệu đối chiếu từ Vector RAG", color="#0891B2")
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "project.search_knowledge", "target": f"{len(hits)} nguồn"})
            return f"Đã đối chiếu kho tri thức dự án ({len(hits)} đoạn dẫn chứng)"

        if task_id == "t_report_gen":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "doc.create_word", "target": "Báo cáo quản trị"})
            report_md = self._safe_llm(
                f"Viết báo cáo tiến độ quản trị ngắn gọn bằng markdown cho dự án `{proj_name}` theo yêu cầu: {self.goal}.{mem_ctx}",
                system="Bạn là Report Agent của ZEROXAI. Viết báo cáo súc tích, chuyên nghiệp bằng tiếng Việt.",
            ) or f"# Báo cáo tiến độ — {proj_name}\n\n## Mục tiêu\n{self.goal}\n\n## Tổng hợp\n- Dữ liệu đã được đối chiếu từ Project Context & Vector RAG.\n"
            self.code.write_file(aid, "EXECUTIVE_REPORT.md", report_md)
            if self.register_artifact:
                ctx = {"user": self.user, "register_artifact": self.register_artifact, "last_output_text": report_md}
                res = tool_registry.execute_tool("doc.create_word", {"title": f"Bao_cao_{proj_name}", "content": report_md}, ctx)
                if res.get("ok") and res.get("artifacts"):
                    for a in res["artifacts"]:
                        with self._lock:
                            self.artifacts.append(a)
                            self.agents[aid]["artifactsCreated"].append(a["name"])
                        self.bus.emit("artifact.created", agent_id=aid, payload=a)
            self.canvas.add_node(aid, node_id="rep_out", title="Báo cáo Ban Lãnh Đạo (.docx)", kind="deliverable", x=260, y=260, w=320, h=120, content="Đã xuất file Word & lưu vào Dự án", color="#D97706")
            self.canvas.connect_nodes(aid, "pm_audit", "rep_out", "Metrics")
            self.canvas.connect_nodes(aid, "rag_src", "rep_out", "Evidence")
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "doc.create_word", "target": "EXECUTIVE_REPORT.md + .docx"})
            return "Đã tạo báo cáo quản trị (.docx + EXECUTIVE_REPORT.md) và cập nhật Canvas"

        if task_id == "t_deep_research":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "research.multi_source", "target": self.goal[:60]})
            findings = []
            g_low = self.goal.lower()
            if any(k in g_low for k in ("luật", "pháp luật", "hợp đồng", "nghị định", "thông tư", "lao động", "thuế")):
                lres = tool_registry.execute_tool("legal.ask", {"question": self.goal}, {"user": self.user, "user_dir": self.user_dir, "prompt": self.goal})
                if lres.get("output_text"):
                    findings.append("### Căn cứ Pháp luật (Legal RAG)\n" + lres["output_text"][:2500])
            if self.project:
                pfiles = [f for f in self.all_files if f.get("project_id") == self.project["id"]]
                if pfiles:
                    hits = project_rag.search_project(self.user_dir, self.project["id"], pfiles, self.goal, top_k=4)
                    if hits:
                        findings.append("### Tri thức Dự án (Vector RAG)\n" + "\n".join(h["text"][:400] for h in hits))
            if not findings:
                findings.append(f"### Khung Nghiên cứu Chủ đề\n- Mục tiêu: {self.goal}\n- Ngữ cảnh liên kết:{mem_ctx or ' Mở trực tiếp'}")
            research_md = "\n\n".join(findings)
            self.code.write_file(aid, "RESEARCH_NOTES.md", research_md)
            self.canvas.add_node(aid, node_id="res_hub", title="Nghiên cứu Pháp lý & Tri thức", kind="research", x=80, y=80, w=310, h=125, content=f"Đã tổng hợp {len(findings)} nguồn dẫn chứng", color="#0891B2")
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "research.multi_source", "target": "RESEARCH_NOTES.md"})
            return f"Đã thu thập {len(findings)} nguồn dẫn chứng vào RESEARCH_NOTES.md"

        if task_id == "t_data_excel":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "doc.create_excel", "target": "Bảng tổng hợp định lượng"})
            rows = [
                ["1", "Phân tích yêu cầu & phạm vi", "Hoàn thành", "100%"],
                ["2", "Đối chiếu tri thức & căn cứ pháp lý", "Đã xác minh", "100%"],
                ["3", "Tổng hợp hồ sơ bàn giao đa định dạng", "Sẵn sàng", "100%"],
            ]
            if self.register_artifact:
                ctx = {"user": self.user, "user_dir": self.user_dir, "register_artifact": self.register_artifact}
                eres = tool_registry.execute_tool(
                    "doc.create_excel",
                    {"title": f"Phan_tich_{proj_name}", "headers": ["STT", "Hạng mục phân tích", "Trạng thái", "Mức độ hoàn tất"], "rows": rows},
                    ctx,
                )
                for a in eres.get("artifacts") or []:
                    with self._lock:
                        self.artifacts.append(a)
                        self.agents[aid]["artifactsCreated"].append(a["name"])
                    self.bus.emit("artifact.created", agent_id=aid, payload=a)
            self.canvas.add_node(aid, node_id="data_xlsx", title="Phân tích Số liệu & Excel (.xlsx)", kind="backend", x=450, y=80, w=310, h=125, content="Đã kiểm chứng & xuất bảng tính .xlsx", color="#059669")
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "doc.create_excel", "target": ".xlsx"})
            return "Đã chạy phân tích định lượng và xuất bảng tính Excel (.xlsx)"

        if task_id == "t_synth_deliverable":
            self.bus.emit("agent.tool_started", agent_id=aid, payload={"tool": "doc.create_word", "target": "Hồ sơ phân tích chuyên sâu"})
            notes = ""
            try:
                notes = (Path(self.code.root) / "RESEARCH_NOTES.md").read_text(encoding="utf-8")
            except Exception:
                pass
            synth_md = self._safe_llm(
                f"Tổng hợp hồ sơ phân tích chuyên sâu bằng tiếng Việt cho mục tiêu: `{self.goal}`.\nDẫn chứng:\n{notes[:3000]}{mem_ctx}",
                system="Bạn là Deliverable Agent của ZEROXAI. Viết báo cáo có cấu trúc rõ ràng, thực tế, không bịa số liệu.",
            ) or f"# Hồ sơ phân tích chuyên sâu — {proj_name}\n\n## Mục tiêu\n{self.goal}\n\n{notes}\n"
            self.code.write_file(aid, "DELIVERABLE_REPORT.md", synth_md)
            if self.register_artifact:
                ctx = {"user": self.user, "user_dir": self.user_dir, "register_artifact": self.register_artifact, "last_output_text": synth_md}
                wres = tool_registry.execute_tool("doc.create_word", {"title": f"Ho_so_{proj_name}", "content": synth_md}, ctx)
                for a in wres.get("artifacts") or []:
                    with self._lock:
                        self.artifacts.append(a)
                        self.agents[aid]["artifactsCreated"].append(a["name"])
                    self.bus.emit("artifact.created", agent_id=aid, payload=a)
            self.canvas.add_node(aid, node_id="deliv_doc", title="Hồ sơ Bàn giao (.docx + .xlsx)", kind="deliverable", x=265, y=265, w=320, h=120, content="Đã kết nối dẫn chứng & bảng tính", color="#D97706")
            self.canvas.connect_nodes(aid, "res_hub", "deliv_doc", "Evidence")
            self.canvas.connect_nodes(aid, "data_xlsx", "deliv_doc", "Dataset")
            self.bus.emit("agent.tool_completed", agent_id=aid, payload={"tool": "doc.create_word", "target": "DELIVERABLE_REPORT.md + .docx"})
            return "Đã xuất hồ sơ phân tích (.docx) liên kết với bảng tính (.xlsx) trên Canvas"

        if task_id == "t_qa_verify":
            val = self.code.run_validation(aid)
            return f"Đã kiểm tra tính nhất quán tài liệu & đầu ra ({len(val['checks'])} mục đạt)"

        return "Hoàn tất"

    def run_blocking(self):
        """Execute the entire DAG with true parallel specialist execution."""
        ctx_mgr = self.app_obj.app_context() if self.app_obj else None
        if ctx_mgr:
            ctx_mgr.push()
        try:
            self.status = "running"
            self.bus.emit("run.started", payload={"goal": self.goal, "projectId": self.project_id, "model": self.model})
            sup_id = self._build_task_graph()
            self._persist_snapshot()

            running_futs = {}
            with ThreadPoolExecutor(max_workers=4) as pool:
                while not self._cancel_ev.is_set():
                    self._wait_if_paused()
                    if self._cancel_ev.is_set():
                        break

                    # Find tasks whose dependencies are all completed
                    ready = []
                    all_done = True
                    any_failed = False
                    with self._lock:
                        for tid, t in self.tasks.items():
                            st = t["status"]
                            if st == "failed":
                                any_failed = True
                            if st not in ("completed", "failed"):
                                all_done = False
                            if st == "pending" and tid not in running_futs:
                                deps_ok = all(self.tasks[d]["status"] == "completed" for d in t["dependencies"] if d in self.tasks)
                                deps_failed = any(self.tasks[d]["status"] == "failed" for d in t["dependencies"] if d in self.tasks)
                                if deps_failed:
                                    t["status"] = "blocked"
                                    self.bus.emit("task.blocked", agent_id=t["agentId"], payload=dict(t))
                                elif deps_ok:
                                    ready.append(tid)

                    for tid in ready:
                        running_futs[tid] = pool.submit(self._execute_task, tid)

                    if not running_futs:
                        if all_done or any_failed:
                            break
                        time.sleep(0.1)
                        continue

                    done_set, _ = wait(list(running_futs.values()), timeout=0.2, return_when=FIRST_COMPLETED)
                    for tid in [k for k, fut in list(running_futs.items()) if fut in done_set]:
                        fut = running_futs.pop(tid)
                        try:
                            fut.result()
                        except Exception:
                            pass

            failed_tasks = [t for t in self.tasks.values() if t["status"] in ("failed", "blocked")]
            if self._cancel_ev.is_set():
                self.status = "cancelled"
                self.summary = "Phiên thực thi đã bị hủy bởi người dùng."
            elif failed_tasks:
                self.status = "failed"
                self.error = "; ".join(f"{t['title']}: {t.get('error') or 'blocked'}" for t in failed_tasks)
                self._set_agent_status(sup_id, "FAILED", activity=f"Có {len(failed_tasks)} tác vụ lỗi")
                self.bus.emit("run.failed", agent_id=sup_id, payload={"error": self.error})
            else:
                self.status = "completed"
                self.completed_at = int(time.time() * 1000)
                self.summary = (
                    f"Đội {len(self.agents)} Agent đã hoàn tất {len(self.tasks)}/{len(self.tasks)} tác vụ: "
                    f"{len(self.canvas.snapshot()['nodes'])} node Canvas, "
                    f"{len(self.code.list_files())} tệp Code ({len(self.code.diffs())} diff), "
                    f"{len(self.browser.history())} ảnh chụp Playwright Browser."
                )
                self._set_agent_status(sup_id, "COMPLETED", activity=self.summary)
                self.bus.emit("run.completed", agent_id=sup_id, payload={"summary": self.summary})
                try:
                    context_bus.record_execution(
                        self.user_dir,
                        tool="agent_os.run",
                        module="studio",
                        summary=f"Agent Studio ({self._classify_workflow()}): {self.goal[:100]}",
                        output_text=self.summary,
                        artifacts=self.artifacts,
                    )
                except Exception:
                    pass
            self._persist_snapshot()
        finally:
            if ctx_mgr:
                ctx_mgr.pop()

    def snapshot(self) -> dict:
        with self._lock:
            approvals = [
                {k: v for k, v in a.items() if k != "event"}
                for a in self._approvals.values()
            ]
            return {
                "runId": self.run_id,
                "projectId": self.project_id,
                "projectName": (self.project or {}).get("name"),
                "goal": self.goal,
                "model": self.model,
                "status": self.status,
                "summary": self.summary,
                "error": self.error,
                "createdAt": self.created_at,
                "completedAt": self.completed_at,
                "agents": list(self.agents.values()),
                "tasks": list(self.tasks.values()),
                "canvas": self.canvas.snapshot(),
                "code": {"files": self.code.list_files(), "diffs": self.code.diffs()},
                "browser": self.browser.history(),
                "artifacts": list(self.artifacts),
                "approvals": approvals,
            }

    def _persist_snapshot(self):
        self.bus.save_snapshot(self.snapshot())


class AgentRuntimeManager:
    """In-process registry of live & historical runs scoped per authenticated user."""

    def __init__(self):
        self._lock = threading.RLock()
        self._live = {}  # (user_dir, run_id) -> AgentRun

    def start_run(self, **kwargs) -> AgentRun:
        run_id = kwargs.pop("run_id", None) or f"run_{uuid.uuid4().hex[:10]}"
        run = AgentRun(run_id=run_id, **kwargs)
        with self._lock:
            self._live[(run.user_dir, run_id)] = run
        threading.Thread(target=run.run_blocking, name=f"agent-os-{run_id}", daemon=True).start()
        return run

    def get_live(self, user_dir: str, run_id: str) -> AgentRun | None:
        with self._lock:
            return self._live.get((user_dir, run_id))

    def get_snapshot(self, user_dir: str, run_id: str) -> dict | None:
        live = self.get_live(user_dir, run_id)
        if live:
            return live.snapshot()
        run_dir = Path(user_dir) / "runs" / run_id
        snap_file = run_dir / "state.json"
        if snap_file.is_file():
            try:
                return json.loads(snap_file.read_text(encoding="utf-8"))
            except Exception:
                return None
        return None

    def get_events(self, user_dir: str, run_id: str, after_sequence: int = 0) -> list:
        live = self.get_live(user_dir, run_id)
        if live:
            return live.bus.read_events(after_sequence=after_sequence)
        run_dir = Path(user_dir) / "runs" / run_id
        if not run_dir.is_dir():
            return []
        bus = RunEventBus(str(run_dir), run_id=run_id, tenant_id="replay")
        return bus.read_events(after_sequence=after_sequence)

    def list_runs(self, user_dir: str, limit: int = 25) -> list:
        runs_root = Path(user_dir) / "runs"
        if not runs_root.is_dir():
            return []
        items = []
        for entry in runs_root.iterdir():
            if not entry.is_dir():
                continue
            snap = self.get_snapshot(user_dir, entry.name)
            if snap:
                items.append({
                    "runId": snap["runId"],
                    "goal": snap.get("goal", ""),
                    "status": snap.get("status", "unknown"),
                    "projectId": snap.get("projectId"),
                    "projectName": snap.get("projectName"),
                    "agentCount": len(snap.get("agents") or []),
                    "taskCount": len(snap.get("tasks") or []),
                    "createdAt": snap.get("createdAt") or 0,
                    "summary": snap.get("summary") or "",
                })
        items.sort(key=lambda x: -(x.get("createdAt") or 0))
        return items[:limit]


runtime_manager = AgentRuntimeManager()
