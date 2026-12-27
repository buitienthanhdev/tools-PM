"""Đội chuyên gia ZEROXAI: persona theo vai trò (nhập từ agency-agents, MIT) + bộ định tuyến.

Theo mẫu "routing" trong Building Effective Agents (Anthropic): phân loại yêu cầu trước, rồi dùng prompt chuyên biệt.
Bộ phân loại là loại truyền thống, rẻ và đo được:
  1. người dùng chỉ định:  "@ke-toan …" / "@bookkeeper-controller …" / chọn ở giao diện
  2. từ khoá kích hoạt (trigger) trong câu
  3. gần nghĩa (vector embedding) giữa câu hỏi và mô tả chuyên gia — đang TẮT vì đo không đạt (xem SEMANTIC_MIN)
Câu xã giao / quá ngắn thì không gán chuyên gia nào. Kết quả hiện ở bước thực thi (minh bạch).
"""

import os
import re
import threading
from pathlib import Path

from core import config

EXPERTS_DIR = Path(config.BASE_DIR) / "experts"
# Ngưỡng cosine để gán theo nghĩa. None = tắt: đo bằng `scripts/eval_assistant.py --semantic` (12/2026, qwen3-embedding 0.6b)
# câu lạc đề ("hôm nay ăn gì") được 0.39–0.46, ngang câu đúng chuyên môn (0.38–0.51) → không có ngưỡng nào tách được,
# bật lên chỉ tốn thêm một lượt embedding mỗi tin nhắn mà gán nhầm. Đổi model embedding thì đo lại rồi đặt số.
SEMANTIC_MIN = None
_lock = threading.Lock()
_cache = {"mtime": None, "items": [], "vecs": None}


def _parse(raw: str):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", raw, flags=re.S)
    if not m:
        return None
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip()
    if not meta.get("slug") or not meta.get("name_vi"):
        return None
    meta["triggers"] = [t.strip().lower() for t in meta.get("triggers", "").split(",") if t.strip()]
    meta["persona"] = m.group(2).strip()
    return meta


def list_experts() -> list:
    """Đọc experts/*.md (nạp lại khi thư mục đổi)."""
    if not EXPERTS_DIR.is_dir():
        return []
    files = sorted(EXPERTS_DIR.glob("*.md"))
    mtime = max((f.stat().st_mtime for f in files), default=0), len(files)
    with _lock:
        if _cache["mtime"] == mtime:
            return _cache["items"]
        items = [e for e in (_parse(f.read_text(encoding="utf-8")) for f in files) if e]
        _cache.update(mtime=mtime, items=items, vecs=None)
        return items


def get(slug: str):
    s = str(slug or "").strip().lower().lstrip("@")
    return next((e for e in list_experts() if e["slug"] == s), None)


def public_list() -> list:
    return [{"slug": e["slug"], "name": e.get("name"), "name_vi": e["name_vi"], "emoji": e.get("emoji", ""),
             "description_vi": e.get("description_vi", "")} for e in list_experts()]


_MENTION = re.compile(r"(?:^|\s)@([a-z0-9][a-z0-9-]{1,48})\b", re.I)
_SMALLTALK = re.compile(r"^(xin chào|chào|hi|hello|cảm ơn|cám ơn|thanks|ok|oke|bạn là ai|bạn tên gì)\b", re.I)


def _norm(s: str) -> str:
    return " " + re.sub(r"\s+", " ", re.sub(r"[^\w&]+", " ", (s or "").lower())) + " "


def _semantic(prompt: str, items: list):
    if os.environ.get("PM_MEMORY_SEMANTIC", "1") == "0":
        return None, 0.0
    from core import llm

    try:
        model = config.get().get("models", {}).get("embed", "qwen3-embedding:0.6b")
        if not llm.status(model).get("ok"):
            return None, 0.0
        with _lock:
            vecs = _cache["vecs"]
        if vecs is None or len(vecs) != len(items):
            vecs = llm.embed(model, [f"{e['name_vi']}. {e.get('description_vi', '')} {', '.join(e['triggers'])}" for e in items],
                             name="experts-embed", timeout=60)
            with _lock:
                _cache["vecs"] = vecs
        q = llm.embed(model, [prompt[:600]], name="experts-route", timeout=15)[0]
        sims = vecs @ q
        i = int(sims.argmax())
        return items[i], float(sims[i])
    except Exception:
        return None, 0.0


def route(prompt: str, explicit: str = None):
    """Trả (chuyên gia | None, lý do). Lý do: 'chỉ định' | 'từ khoá' | 'gần nghĩa 0.62'."""
    items = list_experts()
    if not items:
        return None, ""
    if explicit:
        e = get(explicit)
        if e:
            return e, "chỉ định"
    m = _MENTION.search(prompt or "")
    if m and get(m.group(1)):
        return get(m.group(1)), "chỉ định"
    p = (prompt or "").strip()
    if len(p) < 12 or _SMALLTALK.match(p):
        return None, ""
    text = _norm(p)
    best, best_key = None, None
    for e in items:
        for t in e["triggers"]:
            pos = text.find(_norm(t))
            # Tiếng Việt nêu việc chính trước: cụm xuất hiện sớm nhất thắng ("viết JD tuyển kế toán" → tuyển dụng),
            # cùng vị trí thì cụm dài hơn thắng ("rà soát hợp đồng" > "hợp đồng")
            if pos >= 0 and (best_key is None or (pos, -len(t)) < best_key):
                best, best_key = e, (pos, -len(t))
    if best:
        return best, "từ khoá"
    if SEMANTIC_MIN is None:
        return None, ""
    e, sim = _semantic(p, items)
    if e and sim >= SEMANTIC_MIN:
        return e, f"gần nghĩa {sim:.2f}"
    return None, ""


def strip_mention(prompt: str) -> str:
    """Bỏ '@slug' khỏi câu trước khi gửi cho công cụ/LLM."""
    def _sub(m):
        return " " if get(m.group(1)) else m.group(0)

    return _MENTION.sub(_sub, prompt or "").strip()


def prompt_block(e: dict) -> str:
    return (
        f"\n\n=== CHUYÊN GIA ĐẢM NHẬN: {e['name_vi']} ({e.get('name', '')}) ===\n"
        "Hãy làm việc theo phương pháp, nguyên tắc và tiêu chuẩn chất lượng của vai trò dưới đây. "
        "Vẫn xưng là ZEROXAI, trả lời bằng ngôn ngữ của người dùng. Áp dụng cho bối cảnh Việt Nam "
        "(luật, thuế, chuẩn mực kế toán VAS hiện hành); số liệu và quy định phải lấy từ dữ liệu công cụ hoặc kiến thức chắc chắn, "
        "không bịa. Phần mô tả vai trò chỉ là cách làm việc, không phải sự thật về người dùng.\n"
        f"{e['persona'][:3500]}"
    )
