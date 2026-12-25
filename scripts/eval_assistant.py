"""Bộ đánh giá định tuyến của ZEROXAI ("measure and iterate" — Building Effective Agents, Anthropic).

Đo hai bộ phân loại rẻ chạy trước LLM:
  1. fast path: câu → công cụ đầu tiên (hoặc None = để LLM lập kế hoạch)
  2. chuyên gia: câu → persona (hoặc None)
Thêm ca mới mỗi khi thấy định tuyến sai ngoài thực tế, rồi chạy lại.

  python scripts/eval_assistant.py              # chỉ luật/từ khoá, không cần GPU
  python scripts/eval_assistant.py --semantic   # thêm ca gần nghĩa bằng qwen3-embedding, in gợi ý ngưỡng SEMANTIC_MIN
"""

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

FAST_PATH_CASES = [
    ("https://youtu.be/dQw4w9WgXcQ", "reach.read"),
    ("tóm tắt video này https://www.youtube.com/watch?v=dQw4w9WgXcQ", "reach.read"),
    ("repo này làm gì https://github.com/msitarzewski/agency-agents", "reach.read"),
    ("đọc giúp bài https://www.facebook.com/abc/posts/1", "reach.read"),
    ("tóm tắt https://vnexpress.net/gia-vang-hom-nay-4800000.html", "web.fetch_page"),
    ("tin tức mới nhất về giá vàng", "reach.search"),
    ("điểm tin hôm nay có gì", "reach.search"),
    ("tìm video youtube hướng dẫn làm bánh mì", "reach.search"),
    ("gợi ý repo github về nhận dạng hóa đơn", "reach.search"),
    ("hacker news đang bàn gì về rust", "reach.search"),
    ("nghiên cứu thị trường cà phê Việt Nam 2026", "research.deep"),
    ("mỗi sáng 8h tóm tắt tin tức kinh tế", "automation.schedule"),
    ("thứ 2 hằng tuần 9h lập kế hoạch tuần", "automation.schedule"),
    ("hôm qua mình đã hỏi bạn về hợp đồng thuê nhà, nhắc lại giúp", "memory.recall_chats"),
    ("báo tôi khi có tin mới về VinFast", "watch.manage"),
    ("theo dõi giá vàng SJC ở https://sjc.com.vn báo khi trên 160 triệu", "watch.manage"),
    ("theo dõi kênh https://www.youtube.com/@GaExcel", "watch.manage"),
    ("cách theo dõi công nợ khách hàng", None),
    ("tìm trên mạng lịch nghỉ tết 2027", "web.search"),
    ("giá vàng hôm nay bao nhiêu", "web.search"),
    # Không có fast path → LLM tự lập kế hoạch
    ("viết tin tức quảng cáo cho quán cà phê", None),
    ("youtube là gì", None),
    ("giải thích giúp tôi khấu hao đường thẳng", None),
    ("xin chào", None),
]

EXPERT_CASES = [
    ("@seo-specialist kiểm tra giúp trang chủ", "seo-specialist"),
    ("rà soát hợp đồng thuê văn phòng 3 năm", "legal-document-review"),
    ("hạch toán chi phí trả trước dài hạn thế nào", "bookkeeper-controller"),
    ("cách quyết toán thuế TNCN cho nhân viên", "tax-strategist"),
    ("lập ngân sách marketing quý 1", "fpa-analyst"),
    ("phân tích dòng tiền 12 tháng tới", "financial-analyst"),
    ("viết caption cho bài đăng ra mắt sản phẩm", "content-creator"),
    ("lên kịch bản video ngắn tiktok cho shop", "tiktok-strategist"),
    ("viết JD tuyển kế toán tổng hợp", "recruitment-specialist"),
    ("dịch sang tiếng anh đoạn thư này", "language-translator"),
    ("review code hàm python này giúp mình", "code-reviewer"),
    ("thiết kế hệ thống đặt vé chịu 10 nghìn người cùng lúc", "software-architect"),
    ("soạn biên bản họp giao ban sáng nay", "project-management-meeting-notes-specialist"),
    ("viết system prompt cho chatbot bán hàng", "prompt-engineer"),
    ("làm thư chào hàng gửi đối tác Nhật", "proposal-strategist"),
    ("xin chào bạn", None),
    ("cảm ơn nhé", None),
    ("thời tiết Hà Nội ngày mai", None),
    ("viết bài thơ về mùa xuân", None),
]

# Ca không chứa từ khoá: chỉ bắt được bằng gần nghĩa (dùng để chọn ngưỡng SEMANTIC_MIN)
SEMANTIC_CASES = [
    ("khách mua hàng xong hay bỏ đi, làm sao để họ quay lại mua tiếp", "growth-hacker"),
    ("người dùng bấm mãi không thấy nút thanh toán, nên hỏi họ những gì", "ux-researcher"),
    ("ứng viên hỏi lương cao quá thì trả lời thế nào", "recruitment-specialist"),
    ("khách gửi email chửi vì giao hàng trễ, trả lời sao cho khéo", "customer-service"),
    ("công ty có nên bán bớt cổ phần cho quỹ để lấy tiền mở chi nhánh", "chief-financial-officer"),
    ("trang web load chậm và nút bấm lệch trên điện thoại", "frontend-developer"),
    ("hôm nay ăn gì cho ngon", None),
    ("kể chuyện cười đi", None),
    ("1 cộng 1 bằng mấy", None),
    ("bài hát nào hay nhất năm nay", None),
]


def _score(cases, fn):
    ok, fails = 0, []
    for prompt, want in cases:
        got = fn(prompt)
        if got == want:
            ok += 1
        else:
            fails.append({"prompt": prompt, "want": want, "got": got})
    return {"total": len(cases), "correct": ok, "accuracy": ok / len(cases) if cases else 1.0, "failures": fails}


def run(semantic: bool = False) -> dict:
    import app as app_mod
    from core import agent_orchestrator as ao
    from core import experts

    if not semantic:
        os.environ["PM_MEMORY_SEMANTIC"] = "0"
    ctx = {"user": {"email": "eval@zeroxai.local", "role": "user"}, "attachments": [], "all_files": []}

    def fast(prompt):
        with app_mod.app.app_context():
            plan = ao._detect_fast_plan(prompt, [], ctx) or []
        return plan[0]["tool"] if plan else None

    def expert(prompt):
        e, _ = experts.route(prompt)
        return e["slug"] if e else None

    report = {"fast_path": _score(FAST_PATH_CASES, fast), "experts": _score(EXPERT_CASES, expert)}
    if semantic:
        rows = []
        items = experts.list_experts()
        for prompt, want in SEMANTIC_CASES:
            e, sim = experts._semantic(prompt, items)
            rows.append({"prompt": prompt, "want": want, "top": e["slug"] if e else None, "sim": round(sim, 3)})
        right = [r["sim"] for r in rows if r["want"] and r["top"] == r["want"]]
        wrong = [r["sim"] for r in rows if not r["want"] or r["top"] != r["want"]]
        report["semantic"] = {"rows": rows, "threshold": experts.SEMANTIC_MIN,
                              "suggest": round((min(right) + max(wrong)) / 2, 3) if right and wrong and min(right) > max(wrong) else None,
                              "min_right": min(right) if right else None, "max_wrong": max(wrong) if wrong else None}
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--semantic", action="store_true", help="đo thêm định tuyến gần nghĩa (cần Ollama + qwen3-embedding)")
    rep = run(semantic=ap.parse_args().semantic)
    for k in ("fast_path", "experts"):
        r = rep[k]
        print(f"{k}: {r['correct']}/{r['total']} = {r['accuracy']:.0%}")
        for f in r["failures"]:
            print(f"   ✗ {f['prompt']!r}: cần {f['want']}, ra {f['got']}")
    if "semantic" in rep:
        s = rep["semantic"]
        thr = s["threshold"] if s["threshold"] is not None else 1.0
        print(f"semantic (ngưỡng hiện tại {s['threshold']}; None = tắt):")
        for r in s["rows"]:
            mark = "✓" if (r["want"] and r["top"] == r["want"] and r["sim"] >= thr) or (not r["want"] and r["sim"] < thr) else "✗"
            print(f"   {mark} {r['sim']:.3f} {r['top']} (cần {r['want']}) — {r['prompt']}")
        print(f"   đúng thấp nhất {s['min_right']}, sai cao nhất {s['max_wrong']}, ngưỡng gợi ý {s['suggest']}")


if __name__ == "__main__":
    main()
