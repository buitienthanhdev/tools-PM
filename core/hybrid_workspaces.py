"""ZEROXAI Hybrid Execution Workspaces (Phase 3).

Provides three REAL synchronized execution surfaces with authentic telemetry:
1. VisualCanvasEngine   -> Persistent canvas.json (nodes, edges, design tokens) emitting real (x, y) coords.
2. CodeWorkspaceEngine  -> Sandboxed file directory with File Lease Lock Manager, real difflib diffs & checks.
3. BrowserWorkspaceEngine -> Isolated Playwright headless Chrome context with real DOM coordinates & screenshots.
"""

import difflib
import ipaddress
import json
import os
from pathlib import Path
import re
import socket
import threading
import time
import urllib.parse
import uuid

from core.jobs import UPLOAD_DIR


class FileLeaseConflictError(RuntimeError):
    """Raised when two agents attempt concurrent writes to the same file without handoff."""


class VisualCanvasEngine:
    """Real visual design & workflow canvas backed by runs/<run_id>/canvas.json."""

    WIDTH = 1200
    HEIGHT = 760

    def __init__(self, run_dir: str, bus):
        self.path = Path(run_dir) / "canvas.json"
        self.bus = bus
        self._lock = threading.RLock()
        self._state = self._load()

    def _load(self) -> dict:
        if self.path.is_file():
            try:
                return json.loads(self.path.read_text(encoding="utf-8"))
            except Exception:
                pass
        return {
            "width": self.WIDTH,
            "height": self.HEIGHT,
            "tokens": {
                "primary": "#2463EB",
                "surface": "#FFFFFF",
                "background": "#F5F5F7",
                "text": "#1D1D1F",
                "radius": "12px",
            },
            "nodes": [],
            "edges": [],
        }

    def _save(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = str(self.path) + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self._state, f, ensure_ascii=False, indent=1)
        os.replace(tmp, self.path)

    def snapshot(self) -> dict:
        with self._lock:
            return json.loads(json.dumps(self._state))

    def _emit_cursor(self, agent_id: str, x: float, y: float, action: str, target: str = ""):
        cx = max(12.0, min(float(self.WIDTH - 24), float(x)))
        cy = max(12.0, min(float(self.HEIGHT - 24), float(y)))
        self.bus.emit(
            "agent.cursor_moved",
            agent_id=agent_id,
            payload={
                "viewportType": "canvas",
                "viewportId": "canvas:main",
                "x": round(cx, 1),
                "y": round(cy, 1),
                "normX": round(cx / self.WIDTH, 4),
                "normY": round(cy / self.HEIGHT, 4),
                "action": action,
                "target": target,
            },
        )

    def add_node(self, agent_id: str, *, node_id: str = None, title: str, kind: str = "component", x: float = 80, y: float = 80, w: float = 240, h: float = 120, content: str = "", color: str = "#2463EB") -> dict:
        with self._lock:
            nid = node_id or f"node_{uuid.uuid4().hex[:8]}"
            node = {
                "id": nid,
                "title": str(title)[:100],
                "kind": kind,
                "x": round(float(x), 1),
                "y": round(float(y), 1),
                "w": round(float(w), 1),
                "h": round(float(h), 1),
                "content": str(content or "")[:600],
                "color": color,
                "author": agent_id,
            }
            self._state["nodes"] = [n for n in self._state["nodes"] if n["id"] != nid]
            self._state["nodes"].append(node)
            self._save()

        self._emit_cursor(agent_id, node["x"] + node["w"] * 0.5, node["y"] + node["h"] * 0.5, "create", node["title"])
        self.bus.emit("agent.selection_changed", agent_id=agent_id, payload={"viewportId": "canvas:main", "selectedId": nid, "label": node["title"]})
        self.bus.emit("canvas.updated", agent_id=agent_id, payload={"operation": "add_node", "node": node, "canvas": self.snapshot()})
        return node

    def move_node(self, agent_id: str, node_id: str, x: float, y: float) -> dict:
        with self._lock:
            node = next((n for n in self._state["nodes"] if n["id"] == node_id), None)
            if not node:
                raise KeyError(f"Canvas node not found: {node_id}")
            node["x"] = round(float(x), 1)
            node["y"] = round(float(y), 1)
            self._save()
        self._emit_cursor(agent_id, node["x"] + node["w"] * 0.5, node["y"] + node["h"] * 0.5, "drag", node["title"])
        self.bus.emit("canvas.updated", agent_id=agent_id, payload={"operation": "move_node", "node": node, "canvas": self.snapshot()})
        return node

    def connect_nodes(self, agent_id: str, source_id: str, target_id: str, label: str = "") -> dict:
        with self._lock:
            src = next((n for n in self._state["nodes"] if n["id"] == source_id), None)
            dst = next((n for n in self._state["nodes"] if n["id"] == target_id), None)
            if not src or not dst:
                raise KeyError("Source or target node missing")
            edge = {"id": f"edge_{uuid.uuid4().hex[:8]}", "from": source_id, "to": target_id, "label": str(label or "")[:60]}
            self._state["edges"].append(edge)
            self._save()
        mid_x = (src["x"] + src["w"] / 2 + dst["x"] + dst["w"] / 2) / 2
        mid_y = (src["y"] + src["h"] / 2 + dst["y"] + dst["h"] / 2) / 2
        self._emit_cursor(agent_id, mid_x, mid_y, "connect", label or f"{src['title']} -> {dst['title']}")
        self.bus.emit("canvas.updated", agent_id=agent_id, payload={"operation": "connect", "edge": edge, "canvas": self.snapshot()})
        return edge

    def update_tokens(self, agent_id: str, tokens: dict) -> dict:
        with self._lock:
            for k, v in (tokens or {}).items():
                self._state["tokens"][str(k)[:32]] = str(v)[:64]
            self._save()
        self.bus.emit("canvas.updated", agent_id=agent_id, payload={"operation": "tokens", "tokens": self._state["tokens"], "canvas": self.snapshot()})
        return self._state["tokens"]


class CodeWorkspaceEngine:
    """Sandboxed code workspace with per-file ownership leases, unified diffs, and real validation."""

    def __init__(self, run_dir: str, bus):
        self.root = (Path(run_dir) / "sandbox").resolve()
        self.root.mkdir(parents=True, exist_ok=True)
        self.bus = bus
        self._lock = threading.RLock()
        self._leases = {}  # rel_path -> {"agentId": str, "acquiredAt": float}
        self._diffs = []   # list of diff records

    def _safe_path(self, rel_path: str) -> tuple[str, Path]:
        norm = str(rel_path or "").replace("\\", "/").lstrip("/")
        if not norm or ".." in Path(norm).parts:
            raise ValueError(f"Đường dẫn không hợp lệ: {rel_path}")
        full = (self.root / norm).resolve()
        if full != self.root and self.root not in full.parents:
            raise ValueError("Truy cập ngoài vùng sandbox bị chặn")
        return norm, full

    def acquire_lease(self, rel_path: str, agent_id: str):
        norm, _ = self._safe_path(rel_path)
        with self._lock:
            cur = self._leases.get(norm)
            if cur and cur["agentId"] != agent_id:
                raise FileLeaseConflictError(
                    f"Xung đột ghi tệp `{norm}`: đang thuộc quyền sở hữu của `{cur['agentId']}`, từ chối `{agent_id}`."
                )
            self._leases[norm] = {"agentId": agent_id, "acquiredAt": time.time()}

    def release_lease(self, rel_path: str, agent_id: str):
        norm, _ = self._safe_path(rel_path)
        with self._lock:
            cur = self._leases.get(norm)
            if cur and cur["agentId"] == agent_id:
                self._leases.pop(norm, None)

    def write_file(self, agent_id: str, rel_path: str, content: str, *, hold_lease: bool = False) -> dict:
        norm, full = self._safe_path(rel_path)
        self.acquire_lease(norm, agent_id)
        try:
            old_text = full.read_text(encoding="utf-8", errors="replace") if full.is_file() else ""
            existed = full.is_file()
            full.parent.mkdir(parents=True, exist_ok=True)
            full.write_text(content, encoding="utf-8")

            diff_lines = list(
                difflib.unified_diff(
                    old_text.splitlines(keepends=True),
                    content.splitlines(keepends=True),
                    fromfile=f"a/{norm}",
                    tofile=f"b/{norm}",
                    n=2,
                )
            )
            diff_text = "".join(diff_lines)[:8000]
            first_changed_line = 1
            for dl in diff_lines:
                m = re.match(r"^@@ -\d+(?:,\d+)? \+(\d+)", dl)
                if m:
                    first_changed_line = int(m.group(1))
                    break

            rec = {
                "id": f"diff_{uuid.uuid4().hex[:8]}",
                "path": norm,
                "agentId": agent_id,
                "operation": "updated" if existed else "created",
                "line": first_changed_line,
                "linesTotal": len(content.splitlines()),
                "diff": diff_text,
                "timestamp": time.time(),
            }
            with self._lock:
                self._diffs.append(rec)

            # Real editor telemetry: maps exact file + line number (no random x/y)
            self.bus.emit(
                "agent.selection_changed",
                agent_id=agent_id,
                payload={"viewportType": "editor", "viewportId": f"editor:{norm}", "path": norm, "line": first_changed_line},
            )
            self.bus.emit("code.diff_created", agent_id=agent_id, payload=rec)
            self.bus.emit(
                "agent.artifact_changed",
                agent_id=agent_id,
                payload={"artifactId": norm, "path": norm, "operation": rec["operation"], "kind": "code"},
            )
            return rec
        finally:
            if not hold_lease:
                self.release_lease(norm, agent_id)

    def read_file(self, rel_path: str) -> str:
        _, full = self._safe_path(rel_path)
        if not full.is_file():
            raise FileNotFoundError(rel_path)
        return full.read_text(encoding="utf-8", errors="replace")

    def list_files(self) -> list:
        out = []
        for p in sorted(self.root.rglob("*")):
            if p.is_file():
                rel = p.relative_to(self.root).as_posix()
                st = p.stat()
                out.append({
                    "path": rel,
                    "size": st.st_size,
                    "leaseOwner": (self._leases.get(rel) or {}).get("agentId"),
                })
        return out

    def diffs(self) -> list:
        with self._lock:
            return list(self._diffs)

    def run_validation(self, agent_id: str) -> dict:
        """Run real syntax & structural validation on files inside the sandbox."""
        checks = []
        ok = True
        for f in self.list_files():
            rel = f["path"]
            text = self.read_file(rel)
            if rel.endswith(".py"):
                try:
                    compile(text, rel, "exec")
                    checks.append(f"[PASS] Python syntax OK: {rel}")
                except SyntaxError as exc:
                    ok = False
                    checks.append(f"[FAIL] Python syntax error in {rel}:{exc.lineno}: {exc.msg}")
            elif rel.endswith(".json"):
                try:
                    json.loads(text)
                    checks.append(f"[PASS] JSON valid: {rel}")
                except json.JSONDecodeError as exc:
                    ok = False
                    checks.append(f"[FAIL] JSON error in {rel}: {exc}")
            elif rel.endswith(".html"):
                has_body = "<body" in text.lower() or "<main" in text.lower() or "<div" in text.lower()
                if has_body and len(text.strip()) > 40:
                    checks.append(f"[PASS] HTML structure valid: {rel} ({len(text)} bytes)")
                else:
                    ok = False
                    checks.append(f"[FAIL] HTML incomplete: {rel}")
            else:
                checks.append(f"[PASS] File present: {rel} ({f['size']} bytes)")

        output = "\n".join(checks) if checks else "[INFO] Sandbox has no files yet."
        self.bus.emit("terminal.output", agent_id=agent_id, payload={"command": "zeroxai-validate", "ok": ok, "output": output})
        return {"ok": ok, "output": output, "checks": checks}


def _is_safe_public_url(url: str) -> tuple[bool, str]:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return False, "Chỉ cho phép http/https"
    host = parsed.hostname or ""
    if not host or host in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        return False, "Bị chặn truy cập nội bộ (SSRF)"
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
        for _, _, _, _, sockaddr in infos:
            ip = ipaddress.ip_address(sockaddr[0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
                return False, "Bị chặn địa chỉ IP nội bộ (SSRF)"
    except Exception:
        return False, "Không phân giải được tên miền"
    return True, ""


class BrowserWorkspaceEngine:
    """Real isolated Playwright Chrome browser workspace emitting authentic DOM coordinates & screenshots."""

    VIEWPORT_W = 1280
    VIEWPORT_H = 760

    def __init__(self, run_dir: str, code_ws: CodeWorkspaceEngine, bus):
        self.run_dir = Path(run_dir)
        self.code_ws = code_ws
        self.bus = bus
        self._lock = threading.RLock()
        self._history = []

    def history(self) -> list:
        with self._lock:
            return list(self._history)

    def inspect_and_interact(
        self,
        agent_id: str,
        *,
        sandbox_html: str = None,
        url: str = None,
        click_selector: str = None,
        viewport_w: int = 1280,
        viewport_h: int = 760,
    ) -> dict:
        """Launch an isolated Playwright Chrome context, open target, optionally click a real selector, inspect DOM & screenshot."""
        from playwright.sync_api import sync_playwright

        target_url = None
        if sandbox_html:
            _, full = self.code_ws._safe_path(sandbox_html)
            if not full.is_file():
                raise FileNotFoundError(f"Sandbox HTML not found: {sandbox_html}")
            target_url = full.as_uri()
        elif url:
            safe, reason = _is_safe_public_url(url)
            if not safe:
                raise PermissionError(reason)
            target_url = url
        else:
            raise ValueError("Cần sandbox_html hoặc url công khai")

        console_errors = []
        clicked_pos = None
        dom_info = {}
        shot_name = f"agent_browser_{uuid.uuid4().hex[:10]}.png"
        shot_path = Path(UPLOAD_DIR) / shot_name

        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", headless=True)
            context = browser.new_context(viewport={"width": viewport_w, "height": viewport_h})
            page = context.new_page()
            page.on("pageerror", lambda err: console_errors.append(str(err)))
            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)

            page.goto(target_url, wait_until="load", timeout=25000)
            page.wait_for_timeout(250)

            if click_selector:
                loc = page.locator(click_selector).first
                if loc.count() > 0:
                    box = loc.bounding_box()
                    if box:
                        cx = round(box["x"] + box["width"] / 2, 1)
                        cy = round(box["y"] + box["height"] / 2, 1)
                        clicked_pos = (cx, cy)
                        # Emit REAL Playwright element coordinate!
                        self.bus.emit(
                            "agent.cursor_moved",
                            agent_id=agent_id,
                            payload={
                                "viewportType": "browser",
                                "viewportId": "browser:main",
                                "x": cx,
                                "y": cy,
                                "normX": round(cx / viewport_w, 4),
                                "normY": round(cy / viewport_h, 4),
                                "action": "click",
                                "target": click_selector,
                            },
                        )
                        page.mouse.click(cx, cy)
                        page.wait_for_timeout(200)

            dom_info = page.evaluate("""() => ({
                title: document.title || '',
                headings: Array.from(document.querySelectorAll('h1,h2')).slice(0, 6).map(e => (e.innerText || '').trim()),
                buttons: document.querySelectorAll('button, a.btn, [role="button"]').length,
                inputs: document.querySelectorAll('input, textarea, select').length,
                brokenImages: Array.from(document.querySelectorAll('img')).filter(i => !i.complete || i.naturalWidth === 0).length,
                overflowX: document.documentElement.scrollWidth > window.innerWidth + 4,
            })""")

            page.screenshot(path=str(shot_path), full_page=False)
            context.close()
            browser.close()

        shot_url = f"/uploads/{shot_name}"
        rec = {
            "id": f"shot_{uuid.uuid4().hex[:8]}",
            "agentId": agent_id,
            "target": sandbox_html or url,
            "viewport": {"w": viewport_w, "h": viewport_h},
            "screenshotUrl": shot_url,
            "clicked": clicked_pos,
            "dom": dom_info,
            "consoleErrors": console_errors[:10],
            "timestamp": time.time(),
        }
        with self._lock:
            self._history.append(rec)

        self.bus.emit("browser.screenshot", agent_id=agent_id, payload=rec)
        return rec
