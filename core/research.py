"""Deep Research: nghiên cứu nhiều bước có trích nguồn.

1. Tách câu hỏi thành 3–4 truy vấn (LLM).   2. Tìm web song song (Brave/Tavily → DuckDuckGo → Bing).
3. Đọc tới 7 nguồn tốt nhất (tải thường, trang JS thì mở Chromium headless).
4. Viết báo cáo chỉ dựa trên nguồn đã đọc, đánh số [n]; danh sách nguồn do máy chủ ghép (không để AI bịa link).
"""

import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from urllib.parse import urlsplit

from core import browser_tools, llm, web_tools

MAX_SOURCES = 7
PER_SOURCE_CHARS = 3500
# Trang tổng hợp/bảng điều khiển hiếm khi có nội dung đọc được
_SKIP_HOSTS = ("facebook.com", "tiktok.com", "instagram.com", "youtube.com", "x.com", "twitter.com", "iboard.ssi.com.vn")


def _plan_queries(model, question):
    try:
        out = llm.chat_json(model, [
            {"role": "system", "content": (
                "Bạn lập kế hoạch nghiên cứu. Tách câu hỏi thành 3-4 truy vấn tìm kiếm web khác góc nhìn "
                "(bối cảnh, số liệu mới nhất, so sánh/phản biện, nguồn chính thống). Mỗi truy vấn là CỤM TỪ KHÓA 3-7 từ "
                "như người ta gõ vào Google: tên riêng + thuộc tính + năm, KHÔNG viết câu, KHÔNG mở đầu bằng 'so sánh', 'là gì', 'cho tôi'. "
                "So sánh A với B thì tách thành truy vấn riêng cho A và cho B. Giữ ngôn ngữ của câu hỏi; "
                "thêm 1 truy vấn tiếng Anh nếu chủ đề quốc tế/kỹ thuật. "
                f'Hôm nay là {date.today():%d/%m/%Y}. Chỉ trả JSON: {{"queries": ["...", "..."]}}')},
            {"role": "user", "content": question},
        ], temperature=0.2, num_predict=300, timeout=60, name="zeroxai-research-plan", retries=1)
        qs = [str(q).strip()[:160] for q in (out.get("queries") or []) if str(q).strip()]
    except Exception:
        qs = []
    return list(dict.fromkeys(qs or [question[:160]]))[:4]


def _norm(url):
    p = urlsplit(url)
    return (p.hostname or "").removeprefix("www.") + p.path.rstrip("/")


def _gather(queries):
    with ThreadPoolExecutor(max_workers=4) as pool:
        lists = list(pool.map(lambda q: web_tools.search_list(q, 5), queries))
        # Wikipedia (vi cho 3 truy vấn đầu, en cho truy vấn đầu): nguồn nền ổn định khi máy tìm kiếm miễn phí trả kết quả kém
        wiki_jobs = [(q, "vi") for q in queries[:3]] + [(queries[0], "en")]
        lists += list(pool.map(lambda j: web_tools.wiki_search(j[0], j[1], 1), wiki_jobs))
    seen, picked = set(), []
    for rank in range(5):  # xen kẽ kết quả các truy vấn: nguồn đầu của mỗi góc nhìn trước
        for lst in lists:
            if rank < len(lst):
                it = lst[rank]
                key = _norm(it["url"])
                host = urlsplit(it["url"]).hostname or ""
                if key in seen or any(host.endswith(h) for h in _SKIP_HOSTS):
                    continue
                seen.add(key)
                picked.append(it)
    return picked


def _read(items):
    def one(it):
        r = browser_tools.page_text(it["url"], limit=PER_SOURCE_CHARS)
        if not r["ok"] or len(r["text"]) < 200:
            return None
        return {"title": r["title"] or it["title"], "url": r["url"], "text": r["text"], "snippet": it.get("snippet", "")}

    with ThreadPoolExecutor(max_workers=4) as pool:
        read = [s for s in pool.map(one, items[:MAX_SOURCES + 3]) if s]
    return read[:MAX_SOURCES]


def deep_research(question, model, emit=None):
    """Trả {ok, report, sources[], queries[]} hoặc {ok: False, error}."""
    emit = emit or (lambda *_: None)
    model = llm.resolve_model(model)
    emit("step", {"phase": "research", "label": "Deep Research: lập kế hoạch truy vấn"})
    queries = _plan_queries(model, question)
    emit("step", {"phase": "research", "label": f"Tìm web theo {len(queries)} góc nhìn"})
    items = _gather(queries)
    if not items:
        return {"ok": False, "error": "Không tìm được nguồn web nào (máy tìm kiếm đang chặn hoặc mất mạng)."}
    emit("step", {"phase": "research", "label": f"Đọc {min(len(items), MAX_SOURCES)} nguồn (trang động mở bằng trình duyệt)"})
    sources = _read(items)
    if not sources:  # không đọc được trang nào: vẫn dùng đoạn tóm tắt của máy tìm kiếm
        sources = [{"title": it["title"], "url": it["url"], "text": it.get("snippet", ""), "snippet": ""} for it in items[:MAX_SOURCES]]
    emit("step", {"phase": "research", "label": f"Tổng hợp báo cáo từ {len(sources)} nguồn có trích dẫn"})
    corpus = "\n\n".join(f"[{i}] {s['title']} — {s['url']}\n{s['text']}" for i, s in enumerate(sources, 1))
    report = llm.chat(model, [
        {"role": "system", "content": (
            "Bạn là chuyên gia nghiên cứu của ZEROXAI. Viết báo cáo bằng ngôn ngữ của câu hỏi, CHỈ dựa trên các nguồn được cung cấp. "
            "Mỗi ý có số liệu/khẳng định phải kèm số nguồn dạng [1], [2]. Nguồn mâu thuẫn thì nêu rõ cả hai. "
            "Không có trong nguồn thì nói là chưa tìm thấy, không tự bịa. Không tự viết danh sách link nguồn ở cuối.\n"
            "Bố cục markdown: ## Kết luận nhanh (2-4 câu) · ## Phát hiện chính (gạch đầu dòng) · "
            "## Số liệu & so sánh (bảng nếu hợp) · ## Điểm chưa chắc chắn\n"
            f"Hôm nay là {date.today():%d/%m/%Y}.")},
        {"role": "user", "content": f"Câu hỏi: {question}\n\nNGUỒN ĐÃ ĐỌC:\n{corpus}"},
    ], temperature=0.2, num_predict=2500, timeout=300, name="zeroxai-research")
    report = llm.strip_think(report).strip()
    n = len(sources)
    report = re.sub(r"\[(\d+)\]", lambda m: m.group(0) if 1 <= int(m.group(1)) <= n else "", report)  # bỏ số nguồn không tồn tại
    return {"ok": True, "report": report, "sources": sources, "queries": queries}


def _tool_research_deep(args: dict, ctx: dict):
    question = str(args.get("question") or ctx.get("prompt") or "").strip()
    if not question:
        return {"ok": False, "error": "Thiếu câu hỏi cần nghiên cứu."}
    r = deep_research(question, ctx.get("model"), ctx.get("emit"))
    if not r["ok"]:
        return r
    refs = "\n".join(f"{i}. [{s['title'][:90]}]({s['url']})" for i, s in enumerate(r["sources"], 1))
    return {
        "ok": True,
        "summary": f"Deep Research: {len(r['queries'])} truy vấn, đọc {len(r['sources'])} nguồn",
        "output_text": f"{r['report']}\n\n## Nguồn\n{refs}",
        "suggested_tool": {"id": "worldview", "name": "5 phút chuyện thế giới", "route": "/5-phut-chuyen-the-gioi"},
    }


TOOLS = {
    "research.deep": {
        "module_id": "worldview",
        "permission": None,
        "description": "Nghiên cứu chuyên sâu nhiều bước: tự tách truy vấn, tìm và đọc tới 7 nguồn web, viết báo cáo có trích dẫn [n]. Dùng khi cần tìm hiểu kỹ, so sánh, số liệu mới, tổng hợp nhiều nguồn.",
        "params": {"question": "câu hỏi/chủ đề cần nghiên cứu"},
        "handler": _tool_research_deep,
    },
}
