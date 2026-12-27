"""ZEROXAI Normalized Event Bus, Persistence & Snapshot Recovery (Phase 2).

Separates durable business/task/artifact/audit events from high-frequency cursor telemetry.
Every event has:
- eventId (unique, deduplicated)
- sequence (monotonic per run)
- schemaVersion ("1.0")
- runId, projectId, tenantId, agentId, traceId, correlationId
- timestamp (ISO-8601 UTC)
- provenance ("live")
"""

from datetime import datetime, timezone
import json
import os
from pathlib import Path
import queue
import threading
import time
import uuid

SCHEMA_VERSION = "1.0"

CORE_EVENT_TYPES = {
    "run.started",
    "run.completed",
    "run.failed",
    "run.paused",
    "run.resumed",
    "run.cancelled",
    "agent.created",
    "agent.started",
    "agent.status_changed",
    "agent.tool_started",
    "agent.tool_completed",
    "agent.tool_failed",
    "agent.cursor_moved",
    "agent.selection_changed",
    "agent.task_assigned",
    "agent.task_completed",
    "agent.failed",
    "agent.waiting_approval",
    "agent.artifact_changed",
    "agent.completed",
    "task.created",
    "task.updated",
    "task.blocked",
    "task.completed",
    "project.updated",
    "artifact.created",
    "artifact.updated",
    "approval.requested",
    "approval.completed",
    "canvas.updated",
    "browser.screenshot",
    "code.diff_created",
    "terminal.output",
}


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


class RunEventBus:
    """Thread-safe, durable event bus for a single Multi-Agent execution run."""

    def __init__(self, run_dir: str, *, run_id: str, tenant_id: str, project_id=None, trace_id=None):
        self.run_dir = Path(run_dir)
        self.run_dir.mkdir(parents=True, exist_ok=True)
        self.events_path = self.run_dir / "events.jsonl"
        self.snapshot_path = self.run_dir / "state.json"

        self.run_id = run_id
        self.tenant_id = tenant_id
        self.project_id = project_id
        self.trace_id = trace_id or uuid.uuid4().hex[:16]

        self._lock = threading.RLock()
        self._seq = 0
        self._seen_ids = set()
        self._subscribers = []  # list[queue.Queue]
        self._last_cursor = {}  # agentId -> (ts_mono, viewportId, x, y)
        self._load_existing_seq()

    def _load_existing_seq(self):
        if not self.events_path.is_file():
            return
        try:
            with open(self.events_path, encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        ev = json.loads(line)
                        self._seq = max(self._seq, int(ev.get("sequence") or 0))
                        if ev.get("eventId"):
                            self._seen_ids.add(ev["eventId"])
                    except json.JSONDecodeError:
                        continue
        except OSError:
            pass

    def emit(
        self,
        event_type: str,
        *,
        agent_id: str = None,
        correlation_id: str = None,
        event_id: str = None,
        payload: dict = None,
    ) -> dict | None:
        if event_type not in CORE_EVENT_TYPES:
            raise ValueError(f"Unsupported event type: {event_type}")
        data = dict(payload or {})

        with self._lock:
            eid = event_id or f"ev_{uuid.uuid4().hex[:12]}"
            if eid in self._seen_ids:
                return None

            # Coalesce redundant high-frequency cursor telemetry without dropping real movement
            if event_type == "agent.cursor_moved" and agent_id:
                now_m = time.monotonic()
                vp = data.get("viewportId") or ""
                x = round(float(data.get("x") or 0), 1)
                y = round(float(data.get("y") or 0), 1)
                prev = self._last_cursor.get(agent_id)
                if prev and (now_m - prev[0]) < 0.04 and prev[1] == vp and prev[2] == x and prev[3] == y:
                    return None
                self._last_cursor[agent_id] = (now_m, vp, x, y)

            self._seq += 1
            self._seen_ids.add(eid)
            event = {
                "eventId": eid,
                "sequence": self._seq,
                "schemaVersion": SCHEMA_VERSION,
                "type": event_type,
                "runId": self.run_id,
                "tenantId": self.tenant_id,
                "projectId": self.project_id,
                "agentId": agent_id,
                "traceId": self.trace_id,
                "correlationId": correlation_id or self.run_id,
                "timestamp": _utc_now(),
                "provenance": "live",
                "payload": data,
            }

            # Persist all events (business + real cursor telemetry) for exact Execution & Visual Replay
            with open(self.events_path, "a", encoding="utf-8") as f:
                f.write(json.dumps(event, ensure_ascii=False) + "\n")

            dead = []
            for q in self._subscribers:
                try:
                    q.put_nowait(event)
                except queue.Full:
                    dead.append(q)
            for q in dead:
                if q in self._subscribers:
                    self._subscribers.remove(q)

            return event

    def subscribe(self) -> queue.Queue:
        q = queue.Queue(maxsize=500)
        with self._lock:
            self._subscribers.append(q)
        return q

    def unsubscribe(self, q: queue.Queue):
        with self._lock:
            if q in self._subscribers:
                self._subscribers.remove(q)

    def read_events(self, after_sequence: int = 0, limit: int = 2000) -> list:
        out = []
        if not self.events_path.is_file():
            return out
        with self._lock:
            try:
                with open(self.events_path, encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if not line:
                            continue
                        try:
                            ev = json.loads(line)
                            if int(ev.get("sequence") or 0) > after_sequence:
                                out.append(ev)
                                if len(out) >= limit:
                                    break
                        except json.JSONDecodeError:
                            continue
            except OSError:
                pass
        return out

    def save_snapshot(self, state: dict):
        with self._lock:
            snap = dict(state)
            snap["sequence"] = self._seq
            snap["schemaVersion"] = SCHEMA_VERSION
            snap["updatedAt"] = _utc_now()
            tmp = str(self.snapshot_path) + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(snap, f, ensure_ascii=False, indent=1)
            os.replace(tmp, self.snapshot_path)

    def load_snapshot(self) -> dict | None:
        if not self.snapshot_path.is_file():
            return None
        try:
            return json.loads(self.snapshot_path.read_text(encoding="utf-8"))
        except Exception:
            return None
