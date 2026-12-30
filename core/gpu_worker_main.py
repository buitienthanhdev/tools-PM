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


def _tinyasr(p):
    from core import tiny_asr

    return tiny_asr.transcribe(p["path"], p.get("language", "auto"), p.get("candidates"))


KINDS = {"whisper": _whisper, "tinyasr": _tinyasr}

_ocr = None


def _easyocr(p):
    """Chế độ dịch vụ: giữ Reader trong bộ nhớ giữa các lượt (nạp model ~10s)."""
    global _ocr
    import numpy as np

    if _ocr is None:
        import easyocr
        import torch

        _ocr = easyocr.Reader(["vi", "en"], gpu=torch.cuda.is_available(), verbose=False)
    img = np.load(p["npy"])
    return [[[[float(x), float(y)] for x, y in pts], str(t), float(c)] for pts, t, c in _ocr.readtext(img, detail=1, paragraph=False)]


_vox = None


def _voxcpm(p):
    global _vox
    import numpy as np

    if _vox is None:
        from core.voxengine import VoxEngine

        _vox = VoxEngine(model_id="openbmb/VoxCPM2", device="auto")
        _vox.load()
    sr, wav, seed = _vox.generate_tts_audio(**p["kwargs"])
    np.save(p["out_npy"], np.asarray(wav))
    return {"sr": int(sr), "seed": seed}


_wcpu = None


def _whisper_cpu(p):
    """Chế độ dịch vụ cho trợ lý giọng nói: Whisper chạy CPU, giữ model trong RAM giữa các câu nói.
    Câu ngắn trên CPU chỉ vài giây và không phải tranh GPU / đẩy model chat ra khỏi VRAM."""
    global _wcpu
    import warnings

    warnings.filterwarnings("ignore")
    import whisper

    if _wcpu is None:
        _wcpu = whisper.load_model(p.get("model", "turbo"), device="cpu")
    decode = dict(p.get("decode") or {})
    decode["fp16"] = False
    res = _wcpu.transcribe(p["path"], **decode)
    return {"text": res.get("text", ""), "language": res.get("language", "unknown")}


SERVICES = {"easyocr": _easyocr, "voxcpm": _voxcpm, "whisper_cpu": _whisper_cpu, "tinyasr": _tinyasr}


def serve(kind):
    for line in sys.stdin:
        try:
            out = {"ok": True, "result": SERVICES[kind](json.loads(line))}
        except BaseException as e:  # noqa: BLE001
            out = {"ok": False, "error": f"{type(e).__name__}: {e}"}
        sys.stdout.write("\n@@RESULT@@ " + json.dumps(out, ensure_ascii=False) + "\n")
        sys.stdout.flush()


def main():
    sys.stdin.reconfigure(encoding="utf-8")  # web đọc/ghi UTF-8; mặc định của Windows (cp1252) không in được tiếng Việt
    sys.stdout.reconfigure(encoding="utf-8")
    kind = sys.argv[1]
    if len(sys.argv) > 2 and sys.argv[2] == "--serve":
        return serve(kind)
    try:
        out = {"ok": True, "result": KINDS[kind](json.loads(sys.stdin.read()))}
    except BaseException as e:  # noqa: BLE001 — mọi lỗi đều phải báo về cha
        import traceback

        out = {"ok": False, "error": f"{type(e).__name__}: {e}", "trace": traceback.format_exc()[-2000:]}
    sys.stdout.write("\n@@RESULT@@ " + json.dumps(out, ensure_ascii=False) + "\n")
    sys.stdout.flush()


if __name__ == "__main__":
    main()
