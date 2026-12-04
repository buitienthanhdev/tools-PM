# ZEROXAI — Implementation Roadmap (Phase 0–6)

- **Phase 0 (Done)**: Codebase inventory, architecture gap analysis, dependency & data flow maps, security review.
- **Phase 1**: Core Agent OS Runtime (`core/agent_runtime.py`) — Agent Registry, Specialist Templates, Dependency-aware Task Graph (DAG), Parallel Execution, File Lease Lock Manager, Retry & Reassignment, Human Approval Gates.
- **Phase 2**: Normalized Event Bus & Persistence (`core/event_bus.py`) — Versioned schema (`v1`), monotonic `sequence`, `events.jsonl` persistence, `state.json` snapshot recovery, reconnection (`after=<seq>`), LIVE vs REPLAY provenance.
- **Phase 3**: Real Hybrid Workspace Backends (`core/hybrid_workspaces.py`) — Visual Canvas Engine (real node/layout ops + `(x,y)`), Playwright Browser Workspace (real navigate/click/type/DOM/screenshot + `(x,y)`), Sandboxed Code Workspace (file tree, real edits, `difflib` diffs, test runner) + REST/SSE API (`routes/agent_os.py`).
- **Phase 4**: Visual Swarm Engine + Full-Screen Agent Studio (`static/components/swarmWorkspace.js`, `static/modules/studio/studioModule.js`) — Multi-cursor overlay (real coordinates only; status-only indicator when no coordinates), Canvas/Browser/Code/TaskGraph/Artifacts/Replay views, clickable Agent Inspector, bottom Terminal/Events/Tests drawer, Pause/Resume/Approve/Replay toolbar.
- **Phase 5**: Split Workspace in AI Chat (`static/modules/chat/chatModule.js`) + Sidebar entry (`Agent Studio`) + Universal PM Tool cross-module integration.
- **Phase 6**: Mandatory Acceptance Tests (`AT-01` through `AT-15`), `scripts/build_frontend.py`, live verification & controlled Watchdog reload.
