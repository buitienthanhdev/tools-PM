# ZEROXAI — Module Dependency Map & Data Flow (Phase 0)

## Dependency Topology
- `app.py` → registers blueprints (`workspace`, `system`, `image`, `speech`, `genreport`, `legal_rag`, `reviewingcv`, optional feature blueprints + new `agent_os` blueprint).
- `routes/agent_os.py` (new) → `core/agent_runtime.py` + `core/event_bus.py` + `core/hybrid_workspaces.py` + `core/tool_registry.py` + `core/auth.py`.
- `core/agent_runtime.py` (new) → orchestrates specialist agents (`Architect`, `PM`, `Research`, `Designer`, `Frontend`, `Backend`, `QA`, `Automation`, `Supervisor`), manages Task Graph (DAG), file ownership leases, approval gates, retries, and emits normalized events to `core/event_bus.py`.
- `core/event_bus.py` (new) → assigns monotonic `sequence` + `eventId` + `schemaVersion`, persists durable business/task/artifact/audit events to `data/workspace/<user>/runs/<run_id>/events.jsonl`, coalesces high-frequency cursor telemetry, supports SSE streaming with `Last-Event-ID` / snapshot recovery.
- `core/hybrid_workspaces.py` (new) → real execution backends for:
  1. **Visual Canvas Store** (`canvas.json`: nodes, edges, tokens, layout mutations with exact `(x, y)` telemetry).
  2. **Browser Session Runner** (Playwright headless Chrome isolated `BrowserContext`, SSRF-guarded URLs, real click/type/scroll `(x, y)` telemetry + live PNG screenshots).
  3. **Code Workspace Sandbox** (`data/workspace/<user>/projects/<proj_id>/code/`, file-lease lock manager, conflict detection, real `difflib` unified diffs, safe build/test runner).
- `static/components/swarmWorkspace.js` (new) → hybrid visual workspace UI (Split right of AI Chat + Full-screen `/agent-studio`) consuming ONLY verified backend events (`LIVE` or `REPLAY` mode clearly labeled).
