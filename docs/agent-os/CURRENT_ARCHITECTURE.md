# ZEROXAI — Current Architecture & Gaps (Phase 0)

## Current Strengths (Reused)
1. Unified Flask server with CSRF origin guard, CSP, session auth & per-module RBAC (`core/auth.py`).
2. Centralized GPU task queue & eviction coordinator (`core/gpu.py`) + Ollama streaming/vision client (`core/llm.py`).
3. Existing Tool Registry (`core/tool_registry.py`: 16 tools), Project Vector RAG (`core/project_rag.py`), Memory Store (`core/memory_store.py`), Skill Packs (`core/skills_loader.py`), and Scheduled Automations (`core/automation_runner.py`).
4. macOS-inspired SPA shell (`static/layouts/`, `static/modules/chat/chatModule.js`) with SSE streaming and `Live Agent Windows` (`static/components/agentStage.js`).

## Identified Architectural Gaps (To Be Built in Phases 1–5)
1. **No Persistent Multi-Agent Run / Task Graph Engine**: Current `agent_orchestrator.py` executes a flat list of 1–3 steps without persistent Run IDs, DAG dependencies, per-agent sessions, failure retry/reassignment, or pause/approval gates.
2. **No Normalized Durable Event Bus & Replay Store**: SSE events are ephemeral in-memory queue tuples (`window_open`, `cursor_action`) with no `sequence`, `eventId`, persistence, reconnection snapshot recovery, or LIVE vs REPLAY provenance tags.
3. **No Real Hybrid Execution Surfaces**:
   - No real **Visual Canvas** state store where Designer/Architect agents add, move, resize, and connect real UI/workflow nodes with real `(x, y)` coordinates.
   - No isolated **Playwright Browser Workspace** where Browser/QA agents navigate, click real coordinates `(x, y)`, inspect DOM, and capture live screenshots.
   - No sandboxed **Code Workspace** where Frontend/Backend agents write/edit real project files with file leases/conflict detection, unified diffs, and command/test execution.
4. **No Agent Inspector / Full-Screen Agent Studio**: Users cannot click a cursor to inspect agent session details, pause/resume/cancel/retry, view live diffs, or scrub execution replay.
