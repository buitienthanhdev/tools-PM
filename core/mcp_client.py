"""MCP client: ZEROXAI dùng tool của các MCP server bên ngoài (giao thức Streamable HTTP, JSON-RPC 2.0).

- Danh sách server: <DATA_DIR>/mcp/servers.json (chỉ admin sửa). Mặc định 3 server chỉ-đọc công khai: Context7, DeepWiki, Microsoft Learn.
- Mỗi server có `tier`: "public" (ai cũng dùng được — chỉ dành cho tool chỉ đọc, vô hại) hoặc "admin" (chỉ admin thật;
  dành cho tool chạy lệnh / ghi file / điều khiển trình duyệt / dùng token của chủ máy).
- Tool của server được nạp vào tool_registry.TOOLS với tên `mcp.<server>.<tool>`, cờ external=True (không xuất ngược ra
  cổng /mcp của ZEROXAI) và admin_only theo tier. Mọi lần gọi ghi vào <DATA_DIR>/mcp/audit.jsonl.
- Danh sách tool lưu đệm ở tools_cache.json để khởi động không phải gọi mạng; làm mới trong luồng nền khi cũ hơn 1 ngày.
"""

import json
import os
import re
import threading
import time
from pathlib import Path

import requests

from core import config, netguard

DIR = Path(config.DATA_DIR) / "mcp"
SERVERS_FILE = DIR / "servers.json"
CACHE_FILE = DIR / "tools_cache.json"
AUDIT_FILE = DIR / "audit.jsonl"
PROTOCOL = "2025-06-18"
CACHE_TTL = 86400
MAX_OUTPUT = 12000

DEFAULT_SERVERS = [
    {"id": "context7", "name": "Context7 — tài liệu thư viện lập trình", "url": "https://mcp.context7.com/mcp", "tier": "public", "enabled": True},
    {"id": "deepwiki", "name": "DeepWiki — tài liệu các kho GitHub", "url": "https://mcp.deepwiki.com/mcp", "tier": "public", "enabled": True},
    {"id": "mslearn", "name": "Microsoft Learn — tài liệu Microsoft/Azure", "url": "https://learn.microsoft.com/api/mcp", "tier": "public", "enabled": True},
]

_lock = threading.RLock()
_sessions: dict = {}
_refreshing = threading.Event()


class MCPError(RuntimeError):
    pass


class _Expired(Exception):
    pass


# ── Cấu hình server ───────────────────────────────────────────
def _read_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def _write_json(path, data):
    DIR.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(path)


def servers() -> list:
    with _lock:
        if not SERVERS_FILE.exists():
            _write_json(SERVERS_FILE, DEFAULT_SERVERS)
        return _read_json(SERVERS_FILE, DEFAULT_SERVERS)


def validate_server(d: dict) -> dict:
    sid = re.sub(r"[^a-z0-9_-]", "", str(d.get("id") or "").lower())[:32]
    url = str(d.get("url") or "").strip()
    if not sid:
        raise ValueError("Thiếu mã server (chữ thường, số, - hoặc _).")
    if not url.startswith("https://") or not netguard.is_public_url(url):
        raise ValueError("URL MCP phải là https:// tới máy chủ công khai (không nhận địa chỉ nội bộ).")
    tier = d.get("tier") if d.get("tier") in ("public", "admin") else "admin"
    headers = {str(k)[:60]: str(v)[:2000] for k, v in (d.get("headers") or {}).items() if str(k).strip()}
    return {"id": sid, "name": str(d.get("name") or sid)[:80], "url": url, "tier": tier,
            "enabled": bool(d.get("enabled", True)), "headers": headers}


def upsert_server(d: dict) -> dict:
    srv = validate_server(d)
    with _lock:
        lst = [s for s in servers() if s["id"] != srv["id"]]
        old = next((s for s in servers() if s["id"] == srv["id"]), None)
        if old and not d.get("headers") and old.get("headers"):
            srv["headers"] = old["headers"]  # sửa tên/tier mà không gửi lại token: giữ token cũ
        lst.append(srv)
        _write_json(SERVERS_FILE, lst)
        _sessions.pop(srv["id"], None)
    return srv


def remove_server(sid: str):
    with _lock:
        _write_json(SERVERS_FILE, [s for s in servers() if s["id"] != sid])
        _sessions.pop(sid, None)
        cache = _read_json(CACHE_FILE, {})
        cache.get("servers", {}).pop(sid, None)
        _write_json(CACHE_FILE, cache)


# ── Phiên JSON-RPC qua Streamable HTTP ────────────────────────
class _Session:
    def __init__(self, srv):
        self.srv = srv
        self.sid = None
        self.ready = False
        self.next_id = 0
        self.lock = threading.Lock()

    def _post(self, payload, timeout=60):
        if not netguard.is_public_url(self.srv["url"]):
            raise MCPError("Địa chỉ MCP server không còn là máy chủ công khai, đã chặn.")
        h = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream",
             "MCP-Protocol-Version": PROTOCOL, **(self.srv.get("headers") or {})}
        if self.sid:
            h["Mcp-Session-Id"] = self.sid
        r = requests.post(self.srv["url"], json=payload, headers=h, timeout=timeout, stream=True,
                          allow_redirects=False, proxies={"http": None, "https": None})
        try:
            if r.status_code == 404 and self.sid:
                raise _Expired()
            if r.status_code >= 400:
                raise MCPError(f"{self.srv['id']} trả HTTP {r.status_code}: {r.text[:200]}")
            if r.headers.get("Mcp-Session-Id"):
                self.sid = r.headers["Mcp-Session-Id"]
            if "id" not in payload:  # notification: không chờ trả lời
                return None
            ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip()
            r.encoding = "utf-8"  # text/event-stream không ghi charset: requests đoán ISO-8859-1 làm vỡ chữ
            msg = r.json() if ctype == "application/json" else self._from_sse(r, payload["id"], timeout)
        finally:
            r.close()
        if not isinstance(msg, dict):
            raise MCPError(f"{self.srv['id']} trả dữ liệu không hợp lệ.")
        if msg.get("error"):
            raise MCPError(f"{self.srv['id']}: {msg['error'].get('message') or msg['error']}")
        return msg.get("result") or {}

    @staticmethod
    def _from_sse(r, want_id, timeout):
        start, size, data = time.time(), 0, []
        for line in r.iter_lines(decode_unicode=True):
            size += len(line or "")
            if size > 5_000_000 or time.time() - start > timeout:
                break
            if line is None:
                continue
            if line.startswith("data:"):
                data.append(line[5:].strip())
            elif line == "" and data:
                try:
                    msg = json.loads("\n".join(data))
                except ValueError:
                    msg = None
                data = []
                if isinstance(msg, dict) and msg.get("id") == want_id:
                    return msg
        if data:
            try:
                msg = json.loads("\n".join(data))
                if isinstance(msg, dict) and msg.get("id") == want_id:
                    return msg
            except ValueError:
                pass
        raise MCPError("MCP server không trả lời (hết thời gian chờ).")

    def _init(self):
        self.sid, self.ready = None, False
        self.next_id += 1
        self._post({"jsonrpc": "2.0", "id": self.next_id, "method": "initialize", "params": {
            "protocolVersion": PROTOCOL, "capabilities": {}, "clientInfo": {"name": "ZEROXAI", "version": "1.0"}}}, timeout=30)
        self._post({"jsonrpc": "2.0", "method": "notifications/initialized"}, timeout=15)
        self.ready = True

    def call(self, method, params, timeout=60):
        with self.lock:
            if not self.ready:
                self._init()
            for attempt in (0, 1):
                self.next_id += 1
                try:
                    return self._post({"jsonrpc": "2.0", "id": self.next_id, "method": method, "params": params}, timeout)
                except _Expired:
                    if attempt:
                        raise MCPError(f"{self.srv['id']}: phiên hết hạn.")
                    self._init()


def _session(srv) -> _Session:
    with _lock:
        s = _sessions.get(srv["id"])
        if not s or s.srv != srv:
            s = _sessions[srv["id"]] = _Session(srv)
        return s


def list_tools(srv) -> list:
    out, cursor = [], None
    for _ in range(10):
        res = _session(srv).call("tools/list", {"cursor": cursor} if cursor else {}, timeout=30)
        out += res.get("tools") or []
        cursor = res.get("nextCursor")
        if not cursor:
            break
    return out


def call_tool(srv, name, arguments, timeout=90) -> dict:
    return _session(srv).call("tools/call", {"name": name, "arguments": arguments or {}}, timeout=timeout)


# ── Đăng ký vào tool_registry ─────────────────────────────────
def _tool_key(sid, name):
    return f"mcp.{sid}.{re.sub(r'[^A-Za-z0-9_-]', '_', name)}"[:80]


def _compact_params(schema) -> dict:
    props = (schema or {}).get("properties") or {}
    req = set((schema or {}).get("required") or [])
    out = {}
    for k, v in list(props.items())[:12]:
        t = v.get("type") if isinstance(v, dict) else ""
        desc = re.sub(r"\s+", " ", str((v or {}).get("description") or ""))[:110] if isinstance(v, dict) else ""
        out[k] = f"{t or 'any'}{' (bắt buộc)' if k in req else ''} — {desc}".strip(" —")
    return out


def _coerce(args, schema):
    props = (schema or {}).get("properties") or {}
    out = {}
    for k, v in (args or {}).items():
        if props and k not in props:
            continue  # LLM hay thêm tham số thừa
        t = (props.get(k) or {}).get("type")
        if t in ("integer", "number") and isinstance(v, str) and re.fullmatch(r"-?\d+(\.\d+)?", v.strip()):
            v = int(float(v)) if t == "integer" else float(v)
        elif t == "boolean" and isinstance(v, str):
            v = v.strip().lower() in ("true", "1", "yes", "có")
        out[k] = v
    return out


def _result_text(res) -> str:
    parts = []
    for c in res.get("content") or []:
        if c.get("type") == "text":
            parts.append(c.get("text") or "")
        elif c.get("type") == "resource":
            r = c.get("resource") or {}
            parts.append(r.get("text") or f"[tài nguyên {r.get('uri', '')}]")
        elif c.get("type") == "resource_link":
            parts.append(f"[{c.get('name') or 'liên kết'}] {c.get('uri', '')}")
        else:
            parts.append(f"[{c.get('type')} — chưa hiển thị được]")
    if not parts and res.get("structuredContent") is not None:
        parts.append(json.dumps(res["structuredContent"], ensure_ascii=False)[:MAX_OUTPUT])
    return "\n\n".join(p for p in parts if p).strip()


def _audit(entry):
    try:
        DIR.mkdir(parents=True, exist_ok=True)
        with AUDIT_FILE.open("a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except OSError:
        pass


def audit_tail(n=200) -> list:
    try:
        lines = AUDIT_FILE.read_text(encoding="utf-8").splitlines()[-n:]
    except OSError:
        return []
    out = []
    for ln in reversed(lines):
        try:
            out.append(json.loads(ln))
        except ValueError:
            pass
    return out


def _make_handler(sid, tool_name, schema):
    def handler(args: dict, ctx: dict):
        srv = next((s for s in servers() if s["id"] == sid and s.get("enabled")), None)
        if not srv:
            return {"ok": False, "error": f"MCP server `{sid}` đã tắt hoặc bị gỡ."}
        user = ctx.get("user") or {}
        t0 = time.time()
        entry = {"t": int(t0), "user": user.get("email") or user.get("id") or "?", "server": sid, "tool": tool_name,
                 "args": json.dumps(args, ensure_ascii=False)[:500]}
        try:
            res = call_tool(srv, tool_name, _coerce(args, schema))
            text = _result_text(res)[:MAX_OUTPUT]
            ok = not res.get("isError")
            entry.update(ok=ok, ms=int((time.time() - t0) * 1000), out=len(text))
            _audit(entry)
            if not ok:
                return {"ok": False, "error": f"{sid}/{tool_name}: {text[:500] or 'lỗi không rõ'}"}
            return {"ok": True, "summary": f"Đã gọi MCP {sid} → {tool_name}", "output_text": text or "(không có nội dung)"}
        except (MCPError, requests.RequestException) as exc:
            entry.update(ok=False, ms=int((time.time() - t0) * 1000), error=str(exc)[:300])
            _audit(entry)
            return {"ok": False, "error": f"Không gọi được MCP {sid}/{tool_name}: {exc}"}

    return handler


def register(tools: dict):
    """Nạp tool MCP (từ bộ đệm) vào bảng TOOLS; cũ/thiếu đệm thì làm mới trong luồng nền."""
    with _lock:
        for k in [k for k, v in tools.items() if v.get("external") and k.startswith("mcp.")]:
            tools.pop(k, None)
        cache = _read_json(CACHE_FILE, {})
        cached = cache.get("servers") or {}
        for srv in servers():
            if not srv.get("enabled"):
                continue
            for t in (cached.get(srv["id"]) or {}).get("tools") or []:
                schema = t.get("inputSchema") or {}
                tools[_tool_key(srv["id"], t["name"])] = {
                    "module_id": "chat",
                    "permission": None,
                    "external": True,
                    "admin_only": srv.get("tier") != "public",
                    "mcp_server": srv["id"],
                    "description": f"[MCP {srv['name']}] {re.sub(r'\s+', ' ', t.get('description') or t['name'])[:280]}",
                    "params": _compact_params(schema),
                    "handler": _make_handler(srv["id"], t["name"], schema),
                }
        stale = time.time() - float(cache.get("at") or 0) > CACHE_TTL or any(
            s.get("enabled") and s["id"] not in cached for s in servers())
    if stale and os.environ.get("PM_MCP_AUTOREFRESH", "1") != "0" and not _refreshing.is_set():
        threading.Thread(target=refresh, args=(tools,), daemon=True, name="mcp-refresh").start()


def refresh(tools: dict | None = None, only: str | None = None) -> dict:
    """Gọi tools/list trên các server đang bật, lưu đệm rồi nạp lại vào TOOLS. Trả {server_id: số tool | 'lỗi: ...'}."""
    _refreshing.set()
    try:
        cache = _read_json(CACHE_FILE, {})
        cached = cache.setdefault("servers", {})
        report = {}
        for srv in servers():
            if not srv.get("enabled") or (only and srv["id"] != only):
                continue
            try:
                lst = list_tools(srv)
                cached[srv["id"]] = {"at": int(time.time()), "tools": [
                    {"name": t["name"], "description": t.get("description") or "", "inputSchema": t.get("inputSchema") or {}}
                    for t in lst if t.get("name")]}
                report[srv["id"]] = len(lst)
            except Exception as exc:
                report[srv["id"]] = f"lỗi: {exc}"
                cached.setdefault(srv["id"], {})["error"] = str(exc)[:300]
        cache["at"] = int(time.time())
        with _lock:
            _write_json(CACHE_FILE, cache)
        if tools is None:
            from core import tool_registry
            tools = tool_registry.TOOLS
        register(tools)
        return report
    finally:
        _refreshing.clear()


def overview(is_admin: bool) -> list:
    """Danh sách server + tool cho trang AI Hub (người thường chỉ thấy server public; không bao giờ trả token)."""
    cached = _read_json(CACHE_FILE, {}).get("servers") or {}
    out = []
    for s in servers():
        if not is_admin and (s.get("tier") != "public" or not s.get("enabled")):
            continue
        c = cached.get(s["id"]) or {}
        out.append({"id": s["id"], "name": s["name"], "url": s["url"], "tier": s.get("tier"), "enabled": bool(s.get("enabled")),
                    "has_headers": bool(s.get("headers")), "error": c.get("error"), "refreshed_at": c.get("at"),
                    "tools": [{"name": t["name"], "key": _tool_key(s["id"], t["name"]), "description": (t.get("description") or "")[:200]}
                              for t in c.get("tools") or []]})
    return out
