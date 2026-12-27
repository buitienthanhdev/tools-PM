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

from core.evals import EXPERT_CASES, FAST_PATH_CASES, SEMANTIC_CASES  # noqa: E402  (ca đo dùng chung với trang Quản trị)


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
