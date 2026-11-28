"""
Nạp bộ skill (knowledge/skills/<id>/SKILL.md + references/*.md, danh mục knowledge/skills-index.yaml) và gọi AI local.

Repo gốc là skill cho Claude Code: nhiều skill chạy script Python gọi API dữ liệu thị trường (FMP, FINVIZ, Alpaca...).
Hub KHÔNG chạy các script đó (cần khoá API, mạng ngoài): AI dùng phương pháp luận trong SKILL.md và references để phân
tích dữ liệu người dùng cung cấp; skill cần dữ liệu ngoài được đánh dấu để người dùng tự dán số liệu vào.
"""

import functools
import os
import re

import yaml

from core import llm

from . import settings

KNOWLEDGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "knowledge")
SKILLS_DIR = os.path.join(KNOWLEDGE, "skills")
SOURCE = "https://github.com/tradermonty/claude-trading-skills"
SOURCE_COMMIT = "5810880"

CATEGORY_VI = {
    "market-regime": "Bối cảnh thị trường",
    "core-portfolio": "Danh mục cốt lõi",
    "dividend-income": "Cổ tức & thu nhập",
    "swing-opportunity": "Cơ hội swing",
    "trade-planning": "Lập kế hoạch lệnh",
    "trade-memory": "Nhật ký & rút kinh nghiệm",
    "strategy-research": "Nghiên cứu chiến lược",
    "advanced-satellite": "Nâng cao",
    "meta": "Điều hướng & tiện ích",
}

SYSTEM = """Bạn là trợ lý phân tích giao dịch trong PM Tools Hub. Bạn đang làm theo skill "{name}" dưới đây.

Quy tắc:
- Trả lời bằng tiếng Việt (giữ nguyên thuật ngữ/mã chứng khoán tiếng Anh khi cần), trình bày Markdown rõ ràng \
(tiêu đề, danh sách, bảng); KHÔNG dùng công thức LaTeX ($...$), viết phép tính dạng chữ thường, vd 500.000.000 × 1% = 5.000.000.
- Làm đúng phương pháp, khung chấm điểm và định dạng đầu ra mà skill mô tả, nhưng KHÔNG được chạy script, gọi API hay \
truy cập Internet. Bỏ qua các bước "run script"/"call API"; nếu skill cần dữ liệu thị trường mà người dùng chưa cung cấp, \
nói rõ cần số liệu nào và phân tích phần làm được.
- Chỉ dùng số liệu người dùng đưa ra. Không bịa giá, chỉ số, tin tức hay ngày tháng; giả định nào cũng phải ghi rõ là giả định.
- Kết thúc bằng một dòng nhắc: đây là phân tích tham khảo, không phải khuyến nghị đầu tư.

===== SKILL: {name} =====
{skill}
{refs}"""


def _front(text):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", text, re.S)
    if not m:
        return {}, text
    try:
        meta = yaml.safe_load(m.group(1)) or {}
    except yaml.YAMLError:
        meta = {}
    return meta, text[m.end():]


@functools.lru_cache(maxsize=1)
def catalog():
    """Danh sách skill có SKILL.md, kèm thông tin từ skills-index.yaml."""
    try:
        with open(os.path.join(KNOWLEDGE, "skills-index.yaml"), encoding="utf-8") as f:
            index = {s["id"]: s for s in (yaml.safe_load(f) or {}).get("skills", [])}
    except (OSError, yaml.YAMLError):
        index = {}
    out = []
    for sid in sorted(os.listdir(SKILLS_DIR)) if os.path.isdir(SKILLS_DIR) else []:
        path = os.path.join(SKILLS_DIR, sid, "SKILL.md")
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as f:
            meta, _ = _front(f.read())
        info = index.get(sid, {})
        needs = [i.get("id") for i in info.get("integrations") or []
                 if i.get("requirement") == "required" and i.get("type") not in ("local_file", "none")]
        cat = info.get("category") or "meta"
        refdir = os.path.join(SKILLS_DIR, sid, "references")
        out.append({
            "id": sid,
            "name": info.get("display_name") or sid.replace("-", " ").title(),
            "category": cat,
            "category_vi": CATEGORY_VI.get(cat, cat),
            "summary": info.get("summary") or str(meta.get("description") or "")[:300],
            "description": str(meta.get("description") or ""),
            "timeframe": info.get("timeframe"),
            "difficulty": info.get("difficulty"),
            "inputs": info.get("inputs") or [],
            "outputs": info.get("outputs") or [],
            "needs_data": needs,  # nguồn dữ liệu ngoài skill gốc cần (Hub không gọi) → người dùng tự dán số liệu
            "references": sorted(os.listdir(refdir)) if os.path.isdir(refdir) else [],
        })
    return out


def get_skill(sid):
    return next((s for s in catalog() if s["id"] == sid), None)


def _load_prompt(sid, max_ref):
    with open(os.path.join(SKILLS_DIR, sid, "SKILL.md"), encoding="utf-8") as f:
        _, body = _front(f.read())
    refs, used = [], 0
    for name in get_skill(sid)["references"]:
        with open(os.path.join(SKILLS_DIR, sid, "references", name), encoding="utf-8") as f:
            txt = f.read()
        if used + len(txt) > max_ref:
            refs.append(f"\n----- (bỏ bớt tài liệu tham khảo {name} do giới hạn ngữ cảnh) -----")
            continue
        used += len(txt)
        refs.append(f"\n----- REFERENCE: {name} -----\n{txt}")
    return body.strip(), "".join(refs)


def status():
    cfg = settings.get()
    st = llm.status(cfg["model"])
    return {"llm": st["ok"], "model": st["model"], "error": st.get("error"), "skills": len(catalog()),
            "source": SOURCE, "commit": SOURCE_COMMIT, "max_input_chars": cfg["max_input_chars"]}


def ask(sid, question, data="", history=None, on_wait=None):
    cfg = settings.get()
    skill = get_skill(sid)
    if not skill:
        raise ValueError("Không có skill này")
    body, refs = _load_prompt(sid, cfg["max_reference_chars"])
    msgs = [{"role": "system", "content": SYSTEM.format(name=skill["name"], skill=body, refs=refs)}]
    for h in (history or [])[-6:]:  # vài lượt gần nhất để hỏi tiếp
        if h.get("role") in ("user", "assistant") and isinstance(h.get("content"), str):
            msgs.append({"role": h["role"], "content": h["content"][:8000]})
    user = question.strip()
    if data.strip():
        user += "\n\n### Dữ liệu tôi cung cấp\n```\n" + data.strip() + "\n```"
    msgs.append({"role": "user", "content": user})
    return llm.chat(cfg["model"], msgs, num_ctx=cfg["num_ctx"], num_predict=cfg["num_predict"],
                    temperature=0.3, name="trading", on_wait=on_wait)
