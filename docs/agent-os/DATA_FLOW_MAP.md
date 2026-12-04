# ZEROXAI — Data Flow Map (Phase 0)

```
User Request (AI Chat or Agent Studio)
   |
   v
POST /api/agent-os/runs  (Auth + Project Ownership Check)
   |
   v
Supervisor -> Architect/PM Task Graph (DAG with dependencies)
   |
   v
Agent Runtime (Parallel Worker Pool + File Lease Manager + Approval Policy)
   |
   +--> Canvas Engine  --> mutates canvas.json   --> emits real (x, y) cursor + canvas.updated
   +--> Browser Engine --> Playwright action     --> emits real (x, y) click  + browser.screenshot
   +--> Code Engine    --> acquires file lease   --> writes file + diff       + code.diff_created
   +--> PM Tool Registry (16 existing tools)     --> updates project/artifacts
   |
   v
Normalized Event Bus (sequence, eventId, correlationId, runId, provenance="live")
   |
   +--> Durable Store: data/workspace/<user>/runs/<run_id>/{state.json, events.jsonl}
   +--> SSE Stream: GET /api/agent-os/runs/<run_id>/stream?after=<seq>
   |
   v
ZEROXAI Frontend (Split Panel in /chat + Fullscreen /agent-studio)
   +--> Mouse Swarm Multi-Cursor Overlay (Canvas / Browser / Code)
   +--> Agent Inspector (click cursor/badge -> status, tool history, pause/cancel/retry)
   +--> Execution & Visual Replay Scrubber (loads persisted events.jsonl, labeled REPLAY)
```
