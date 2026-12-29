"""Bộ đo năng lực ZEROXAI ("measure and iterate" — Building Effective Agents, Anthropic).

Các bộ đo (rẻ, không cần GPU, chạy mỗi đêm 03:00 và khi quản trị viên bấm "Chạy đo ngay"):
  fast_path   câu → công cụ đầu tiên của đường tắt (None = để LLM lập kế hoạch)
  experts     câu → chuyên gia (persona)
  recipes     câu + tệp đính kèm → quy trình liên-Studio
  governance  công cụ + tham số → mức rủi ro L0–L3
  catalog     mọi công cụ khai báo đủ mô tả/tham số/hàm; khách không thấy công cụ chỉ dành cho quản trị
Bộ "quality" (chậm, gọi model qua Model Gateway — đo đúng model đang dùng: local hay cloud) chỉ chạy khi bấm.
Lịch sử: <DATA_DIR>/evals/history.jsonl → trang Quản trị › AI & Gateway vẽ bảng điểm theo thời gian.
Thêm ca mới mỗi khi thấy trợ lý định tuyến sai ngoài thực tế, rồi chạy lại.
"""

import json
import os
import subprocess
import threading
import time
from datetime import datetime

from . import config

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
    ("xoá mục theo dõi Tin mới: VinFast", "watch.manage"),
    ("tạm dừng theo dõi giá vàng", "watch.manage"),
    ("liệt kê các mục theo dõi của tôi", "watch.manage"),
    ("đánh cờ hộ tôi ở đấu trường", "games.arena_autoplay"),
    ("thôi đánh hộ, để tôi tự đánh", "games.arena_autoplay"),
    ("đánh giúp tôi bài văn tả mẹ", None),
    ("bản tin hôm nay có gì", "briefing.manage"),
    ("bật bản tin mỗi sáng 6h30 về AI, chứng khoán", "briefing.manage"),
    ("viết bản tin nội bộ công ty tháng này", None),
    ("trong tài liệu của tôi có nói gì về hợp đồng thuê nhà không", "kb.ask"),
    ("file nào nói về bảo hiểm xã hội", "kb.ask"),
    ("ghi chú: họp khách hàng ABC dời sang thứ 6", "kb.ask"),
    ("kho tài liệu của tôi có gì", "kb.ask"),
    ("viết tài liệu hướng dẫn sử dụng phần mềm", None),
    ("mục tiêu: chuẩn bị ra mắt dòng sơn chống thấm mới trước 1/3/2027", "goal.manage"),
    ("tiến độ mục tiêu ra mắt sơn tới đâu rồi", "goal.manage"),
    ("xong bước 2 của mục tiêu ra mắt sơn", "goal.manage"),
    ("làm bước tiếp theo của mục tiêu", "goal.manage"),
    ("mục tiêu doanh số quý 3 nên đặt bao nhiêu là hợp lý", None),
    ("vẽ biểu đồ doanh thu theo tháng", None),  # không có tệp dữ liệu nào → không chạy phân tích
    ("phân tích xu hướng thị trường sơn năm 2027", None),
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


AUDIO = {"name": "hop.m4a", "stored_name": "x_hop.m4a", "kind": "audio", "url": "/uploads/x_hop.m4a"}
DOC = {"name": "hd.pdf", "stored_name": "x_hd.pdf", "kind": "document", "url": "/uploads/x_hd.pdf"}
IMG = {"name": "hd.jpg", "stored_name": "x_hd.jpg", "kind": "image", "url": "/uploads/x_hd.jpg"}
RECIPE_CASES = [
    ("làm biên bản họp giúp mình", [AUDIO], "bien-ban-hop"),
    ("làm biên bản họp giúp mình", [], None),
    ("hợp đồng này có rủi ro gì không", [DOC], "hop-dong-ra-soat"),
    ("tóm tắt tài liệu này ra file word", [DOC], "tai-lieu-tom-tat"),
    ("chuyển tài liệu này thành bản nghe", [DOC], "tai-lieu-ban-nghe"),
    ("soạn ghi chú từ video https://www.youtube.com/watch?v=dQw4w9WgXcQ", [], "youtube-ghi-chu"),
    ("nhập các hoá đơn này vào excel", [IMG], "hoa-don-excel"),
    ("hôm nay trời đẹp quá", [AUDIO], None),
]

GOVERNANCE_CASES = [
    ("web.search", {"query": "giá vàng"}, 0),
    ("doc.read", {}, 0),
    ("doc.create_word", {"title": "x"}, 1),
    ("automation.schedule", {"request": "mỗi sáng 8h tóm tắt tin"}, 1),
    ("watch.manage", {"request": "báo tôi khi có tin về VinFast"}, 1),
    ("watch.manage", {"operation": "delete", "name": "VinFast"}, 2),
    ("memory.manage", {"operation": "search", "query": "sở thích"}, 0),
    ("memory.manage", {"operation": "forget", "query": "địa chỉ nhà"}, 2),
    ("games.arena_autoplay", {"on": True}, 1),
]

# Câu hỏi có đáp án kiểm được bằng từ khoá (không cần model chấm): đo chất lượng model đang dùng qua Gateway
QUALITY_CASES = [
    ("Thủ đô của Việt Nam là thành phố nào? Trả lời ngắn.", ["hà nội"]),
    ("Thuế suất thuế GTGT phổ thông ở Việt Nam là bao nhiêu phần trăm? Chỉ trả lời con số.", ["10"]),
    ("17 nhân 23 bằng bao nhiêu? Chỉ ghi kết quả.", ["391"]),
    ("Viết đúng một từ tiếng Anh nghĩa là 'hoá đơn'.", ["invoice", "bill"]),
    ("Năm 2024 có phải năm nhuận không? Trả lời có hoặc không.", ["có"]),
    ("Trong Excel, hàm nào cộng các ô thoả một điều kiện? Chỉ ghi tên hàm.", ["sumif"]),
    ("Bộ luật Lao động hiện hành của Việt Nam ban hành năm nào? Chỉ ghi năm.", ["2019"]),
    ("Đổi 2,5 giờ ra phút. Chỉ ghi số.", ["150"]),
]

HISTORY = os.path.join(config.DATA_DIR, "evals", "history.jsonl")
_lock = threading.Lock()
_running = {"on": False}
_started = False


def _score(cases, fn):
    ok, fails = 0, []
    for case in cases:
        *inp, want = case
        try:
            got = fn(*inp)
        except Exception as exc:
            got = f"lỗi: {type(exc).__name__}: {exc}"[:120]
        if got == want:
            ok += 1
        else:
            fails.append({"case": str(inp[0])[:100], "want": want, "got": got})
    return {"total": len(cases), "correct": ok, "accuracy": round(ok / len(cases), 4) if cases else 1.0, "failures": fails}


def suite_fast_path(app_obj):
    from core import agent_orchestrator as ao

    ctx = {"user": {"email": "eval@zeroxai.local", "role": "user"}, "attachments": [], "all_files": []}

    def fast(prompt):
        with app_obj.app_context():
            plan = ao._detect_fast_plan(prompt, [], ctx) or []
        return plan[0]["tool"] if plan else None

    return _score(FAST_PATH_CASES, fast)


def suite_experts():
    from core import experts

    def expert(prompt):
        e, _ = experts.route(prompt)
        return e["slug"] if e else None

    return _score(EXPERT_CASES, expert)


def suite_recipes():
    from core import recipes

    def det(prompt, atts):
        ctx = {"user": {"email": "eval@zeroxai.local", "role": "user"}, "attachments": list(atts), "history": [],
               "all_files": [], "user_dir": "", "project_id": None, "last_artifact": None}
        r = recipes.detect(prompt, atts, ctx)
        return r["slug"] if r else None

    return _score(RECIPE_CASES, det)


def suite_governance():
    from core import governance, tool_registry

    return _score(GOVERNANCE_CASES, lambda name, args: governance.risk(name, args, tool_registry.TOOLS.get(name)))


def suite_catalog():
    from core import tool_registry

    def check(name):
        spec = tool_registry.TOOLS[name]
        if not (spec.get("description") and isinstance(spec.get("params"), dict) and callable(spec.get("handler"))):
            return "thiếu mô tả/tham số/hàm"
        guest = {t["name"] for t in tool_registry.catalog_for_llm({"role": "user"})}
        if spec.get("admin_only") and name in guest:
            return "khách thấy công cụ chỉ dành cho quản trị"
        return True

    return _score([(n, True) for n in tool_registry.TOOLS], check)


def suite_quality():
    from core import gateway, llm

    model = llm.resolve_model(config.get()["models"].get("legal"))
    used = gateway.route(model, [])
    t0 = time.time()

    def ask(q):
        out = llm.chat(model, [{"role": "system", "content": "Trả lời ngắn gọn, chính xác, bằng tiếng Việt."},
                               {"role": "user", "content": q}], num_predict=128, temperature=0, name="eval-quality", timeout=180)
        return out.lower()

    keys = dict(QUALITY_CASES)
    res = _score([(q, True) for q in keys], lambda q: any(k in ask(q) for k in keys[q]))
    llm.unload(used)
    res["model"] = used
    res["avg_ms"] = int((time.time() - t0) * 1000 / max(1, len(QUALITY_CASES)))
    return res


def _commit():
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True, timeout=5,
                              cwd=config.BASE_DIR).stdout.strip() or None
    except Exception:
        return None


def run_all(app_obj, quality=False, save=True, trigger="manual") -> dict:
    t0 = time.time()
    suites = {"fast_path": suite_fast_path(app_obj), "experts": suite_experts(), "recipes": suite_recipes(),
              "governance": suite_governance(), "catalog": suite_catalog()}
    if quality:
        try:
            suites["quality"] = suite_quality()
        except Exception as exc:
            suites["quality"] = {"total": len(QUALITY_CASES), "correct": 0, "accuracy": 0.0,
                                 "failures": [{"case": "model", "want": "trả lời", "got": f"{type(exc).__name__}: {exc}"[:160]}]}
    if os.environ.get("PM_MEMORY_SEMANTIC", "1") != "0":  # suite_experts có thể đã dùng model embedding
        from core import llm

        llm.unload(config.model("embed"))
    rep = {"ts": int(time.time()), "commit": _commit(), "trigger": trigger, "ms": int((time.time() - t0) * 1000),
           "suites": suites}
    prev = history(1)
    rep["regressions"] = [k for k, v in suites.items()
                          if prev and k in prev[0]["suites"] and v["accuracy"] < prev[0]["suites"][k]["accuracy"]]
    if save:
        os.makedirs(os.path.dirname(HISTORY), exist_ok=True)
        with _lock, open(HISTORY, "a", encoding="utf-8") as f:
            f.write(json.dumps(rep, ensure_ascii=False) + "\n")
    return rep


def history(limit=60) -> list:
    """Các lần đo gần nhất, mới nhất trước."""
    try:
        with open(HISTORY, encoding="utf-8") as f:
            rows = [json.loads(x) for x in f if x.strip()]
    except (OSError, ValueError):
        return []
    return rows[::-1][:limit]


def run_background(app_obj, quality=False) -> bool:
    with _lock:
        if _running["on"]:
            return False
        _running["on"] = True

    def job():
        try:
            run_all(app_obj, quality=quality)
        except Exception as exc:
            print(f"[evals] {type(exc).__name__}: {exc}")
        finally:
            _running["on"] = False

    threading.Thread(target=job, name="zeroxai-evals", daemon=True).start()
    return True


def is_running() -> bool:
    return _running["on"]


def start_nightly(app_obj, hhmm="03:00"):
    """Đo các bộ rẻ mỗi đêm để thấy nâng cấp nào làm trợ lý giỏi lên hay kém đi."""
    global _started
    with _lock:
        if _started or os.environ.get("PM_EVALS", "1") == "0":
            return
        _started = True

    def loop():
        last = ""
        while True:
            time.sleep(50)
            now = datetime.now()
            if now.strftime("%H:%M") == hhmm and last != now.strftime("%Y-%m-%d"):
                last = now.strftime("%Y-%m-%d")
                try:
                    run_all(app_obj, trigger="nightly")
                except Exception as exc:
                    print(f"[evals] {type(exc).__name__}: {exc}")

    threading.Thread(target=loop, name="zeroxai-evals-nightly", daemon=True).start()
