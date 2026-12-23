"""Tiến trình con chạy tác vụ GPU nặng (đọc JSON từ stdin, in kết quả ở dòng cuối `@@RESULT@@ {json}`).
Thoát tiến trình = VRAM được trả hết, lỗi/OOM không làm sập web server."""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.chdir(ROOT)


def _whisper(p):
    import whisper

    model = whisper.load_model(p.get("model", "turbo"))
    res = model.transcribe(p["path"], **(p.get("decode") or {}))
    segs = [{"id": s.get("id", i), "start": float(s["start"]), "end": float(s["end"]), "text": s["text"]}
            for i, s in enumerate(res.get("segments", []))]
    return {"text": res.get("text", ""), "language": res.get("language", "unknown"), "segments": segs}


KINDS = {"whisper": _whisper}


def main():
    kind = sys.argv[1]
    try:
        out = {"ok": True, "result": KINDS[kind](json.loads(sys.stdin.read()))}
    except BaseException as e:  # noqa: BLE001 — mọi lỗi đều phải báo về cha
        import traceback

        out = {"ok": False, "error": f"{type(e).__name__}: {e}", "trace": traceback.format_exc()[-2000:]}
    sys.stdout.write("\n@@RESULT@@ " + json.dumps(out, ensure_ascii=False) + "\n")
    sys.stdout.flush()


if __name__ == "__main__":
    main()
