"""Governance L0–L3: mỗi lần trợ lý định gọi một công cụ đều được xếp mức rủi ro trước khi chạy.

  L0  đọc / tìm / tính toán, không đổi gì              → chạy luôn
  L1  tạo hoặc ghi (tệp, lịch, theo dõi, ghi nhớ…)      → chạy luôn, ghi nhật ký kiểm toán
  L2  xoá dữ liệu hoặc việc khó hoàn tác                → dừng lại, chờ người dùng bấm Duyệt trong chat
  L3  chạy lệnh / dùng tài khoản riêng (admin_only)     → chỉ quản trị viên (tool_registry chặn sẵn)

Một công cụ khai báo mức của mình bằng "risk" (số, hoặc dict {operation: mức}); không khai báo thì dùng bảng dưới.
Nhật ký kiểm toán: <DATA_DIR>/audit/YYYY-MM.jsonl (chỉ tên công cụ, mức, người dùng, khoá tham số và giá trị cắt ngắn).
"""

import json
import os
import threading
import time
import uuid

from . import config

LEVELS = {0: "Đọc", 1: "Tạo/ghi", 2: "Cần duyệt", 3: "Chỉ quản trị"}
# Mức theo thao tác cho các công cụ nhiều thao tác (thao tác không có trong bảng = L0)
OPS = {
    "memory.manage": {"remember": 1, "forget": 2, "delete": 2, "remove": 2},
    "watch.manage": {"create": 1, "pause": 1, "resume": 1, "delete": 2},
    "project.manage": {"create": 1, "add_tasks": 1, "complete_task": 1},
    "automation.schedule": {"create": 1},
}
DEFAULT_OP = {"watch.manage": "create", "automation.schedule": "create", "memory.manage": "search", "project.manage": "list"}
L1_TOOLS = {"doc.create_word", "doc.create_excel", "voxcpm.speak", "image.process", "video.enhance", "pdf.toolkit",
            "subtitle.convert", "games.arena_autoplay"}
APPROVAL_TTL = 24 * 3600
AUDIT_DIR = None  # None = <DATA_DIR>/audit (test đặt thư mục tạm)
_lock = threading.Lock()


def _audit_dir():
    return AUDIT_DIR or os.path.join(config.DATA_DIR, "audit")


def risk(name, args=None, spec=None) -> int:
    spec = spec or {}
    args = args or {}
    if spec.get("admin_only"):
        return 3
    declared = spec.get("risk")
    ops = declared if isinstance(declared, dict) else OPS.get(name)
    if isinstance(declared, int):
        return declared
    if ops:
        op = str(args.get("operation") or DEFAULT_OP.get(name, "")).lower().strip()
        return int(ops.get(op, 0))
    return 1 if name in L1_TOOLS else 0


def describe(name, args) -> str:
    """Câu ngắn cho người dùng biết sắp làm gì (hiện ở hộp Duyệt)."""
    args = args or {}
    op = str(args.get("operation") or "").lower()
    what = args.get("name") or args.get("query") or args.get("request") or args.get("text") or ""
    verbs = {"forget": "Xoá ký ức", "delete": "Xoá", "remove": "Xoá"}
    label = {"memory.manage": "Bộ nhớ dài hạn", "watch.manage": "mục Theo dõi"}.get(name, name)
    head = f"{verbs.get(op, op or 'Chạy')} {label}" if op else f"Chạy {name}"
    return f"{head}: “{str(what)[:120]}”" if what else head


# ── Duyệt (L2) ───────────────────────────────────────────────────
def _apath(user_dir):
    return os.path.join(user_dir, "approvals.json")


def _read(user_dir):
    try:
        with open(_apath(user_dir), encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def _write(user_dir, items):
    os.makedirs(user_dir, exist_ok=True)
    tmp = _apath(user_dir) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False)
    os.replace(tmp, _apath(user_dir))


def public(ap) -> dict:
    return {k: ap.get(k) for k in ("id", "tool", "label", "risk", "status", "created_at")}


def request(user_dir, name, args, level) -> dict:
    """Ghi một yêu cầu chờ duyệt; trả bản công khai (không có tham số đầy đủ)."""
    now = time.time()
    ap = {"id": uuid.uuid4().hex[:12], "tool": name, "args": args or {}, "label": describe(name, args), "risk": level,
          "status": "pending", "created_at": int(now * 1000)}
    if user_dir:
        with _lock:
            items = [x for x in _read(user_dir) if now * 1000 - x.get("created_at", 0) < APPROVAL_TTL * 1000][-30:]
            _write(user_dir, items + [ap])
    return public(ap)


def decide(user_dir, ap_id, approve: bool):
    """Đánh dấu đã duyệt/từ chối. Trả bản ghi đầy đủ (có args) để chạy, hoặc (None, lý do)."""
    with _lock:
        items = _read(user_dir)
        ap = next((x for x in items if x.get("id") == ap_id), None)
        if not ap:
            return None, "Không tìm thấy yêu cầu duyệt (có thể đã quá 24 giờ)."
        if ap["status"] != "pending":
            return None, "Yêu cầu này đã được xử lý rồi."
        if time.time() * 1000 - ap["created_at"] > APPROVAL_TTL * 1000:
            ap["status"] = "expired"
            _write(user_dir, items)
            return None, "Yêu cầu duyệt đã quá 24 giờ, hãy nhờ lại."
        ap["status"] = "approved" if approve else "rejected"
        ap["decided_at"] = int(time.time() * 1000)
        _write(user_dir, items)
        return ap, None


# ── Nhật ký kiểm toán ────────────────────────────────────────────
def _brief(args):
    out = {}
    for k, v in (args or {}).items():
        if k.startswith("_"):
            continue
        s = v if isinstance(v, (int, float, bool)) or v is None else str(v)
        out[k] = s[:60] + "…" if isinstance(s, str) and len(s) > 60 else s
    return out


def audit(user, name, args, level, ok, note=""):
    try:
        d = _audit_dir()
        os.makedirs(d, exist_ok=True)
        row = {"ts": int(time.time()), "user": (user or {}).get("email") or "khách", "tool": name, "risk": level,
               "ok": bool(ok), "args": _brief(args), "note": note[:120]}
        with _lock, open(os.path.join(d, time.strftime("%Y-%m") + ".jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    except Exception as e:  # nhật ký không được làm hỏng lượt chạy
        print(f"[governance] {e}")


def recent(limit=200, min_risk=1) -> list:
    d = _audit_dir()
    rows = []
    for fn in sorted(os.listdir(d), reverse=True)[:2] if os.path.isdir(d) else []:
        try:
            with open(os.path.join(d, fn), encoding="utf-8") as f:
                rows.extend(json.loads(x) for x in f if x.strip())
        except (OSError, ValueError):
            continue
    rows = [r for r in rows if r.get("risk", 0) >= min_risk]
    rows.sort(key=lambda r: r.get("ts", 0), reverse=True)
    return rows[:limit]
