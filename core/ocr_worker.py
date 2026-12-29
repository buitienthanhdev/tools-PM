"""EasyOCR (vi+en) qua worker GPU dùng chung cho kế toán và legal_rag; lỗi worker thì rơi về chạy trong tiến trình web."""

import os
import tempfile

from core import gpu, gpu_worker

svc = gpu_worker.Service("easyocr")
_fallback = None


def readtext(img):
    """-> [(pts, text, conf)] như easyocr.readtext(detail=1)."""
    global _fallback
    import numpy as np

    if gpu_worker.enabled("easyocr"):
        fd, tmp = tempfile.mkstemp(suffix=".npy")
        os.close(fd)
        try:
            np.save(tmp, np.asarray(img))
            return [(pts, t, c) for pts, t, c in svc.call({"npy": tmp})]
        except gpu_worker.WorkerError as e:
            print(f"[ocr] worker lỗi ({e}); chạy trong tiến trình web")
        finally:
            try:
                os.remove(tmp)
            except OSError:
                pass
    if _fallback is None:
        import easyocr
        import torch

        _fallback = easyocr.Reader(["vi", "en"], gpu=gpu.enabled() and torch.cuda.is_available(), verbose=False)
    return _fallback.readtext(img, detail=1, paragraph=False)


def stop():
    global _fallback
    _fallback = None
    svc.stop()


gpu.register("easyocr", stop)  # GPU rảnh quá hạn → tắt worker, trả VRAM (đăng ký ở đây để legal_rag cũng được nhả)
