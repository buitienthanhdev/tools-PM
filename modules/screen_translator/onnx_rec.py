"""Nhận dạng chữ PP-OCRv5 bằng ONNX Runtime (CPU): đúng model của ocr_worker.py, bản ONNX do PaddlePaddle phát hành.

Paddle trên Windows chỉ chạy một nhân (~0.17 giây mỗi dòng mỗi model); bản này cho kết quả giống hệt, nhanh hơn ~20 lần.
Tệp model: %LOCALAPPDATA%/ZEROXAI/st-ocr/onnx/<tên>/ (scripts/setup_screen_translator_ocr.ps1 tải). Thiếu tệp → dùng Paddle.
"""

import math
import os
import threading
from pathlib import Path

import numpy as np

MODELS = {"ch": "PP-OCRv5_mobile_rec", "lat": "latin_PP-OCRv5_mobile_rec", "ko": "korean_PP-OCRv5_mobile_rec"}
_sessions = {}
_lock = threading.Lock()


def _dir():
    return Path(os.environ.get("LOCALAPPDATA", "")) / "ZEROXAI" / "st-ocr" / "onnx"


def available():
    return all((_dir() / m / f).is_file() for m in MODELS.values() for f in ("inference.onnx", "inference.yml"))


def _load(key):
    """→ (phiên ONNX, bảng ký tự); nạp một lần."""
    with _lock:
        if key not in _sessions:
            import onnxruntime as ort
            import yaml

            d = _dir() / MODELS[key]
            opt = ort.SessionOptions()
            opt.intra_op_num_threads = 8
            opt.log_severity_level = 3
            chars = yaml.safe_load((d / "inference.yml").read_text(encoding="utf-8"))["PostProcess"]["character_dict"]
            _sessions[key] = (ort.InferenceSession(str(d / "inference.onnx"), opt, providers=["CPUExecutionProvider"]), ["", *chars, " "])
        return _sessions[key]


def _read(key, crop):
    """Một dòng chữ → [chữ, điểm]. Tiền xử lý và giải mã CTC theo PaddleX."""
    import cv2

    sess, chars = _load(key)
    h, w = crop.shape[:2]
    width = min(3200, int(48 * max(320 / 48, w / h)))
    rw = min(width, math.ceil(48 * w / h))
    x = np.zeros((1, 3, 48, width), np.float32)
    x[0, :, :, :rw] = (cv2.resize(crop, (rw, 48)).astype(np.float32).transpose(2, 0, 1) / 255 - 0.5) / 0.5
    prob = sess.run(None, {sess.get_inputs()[0].name: x})[0][0]
    idx = prob.argmax(1)
    keep = (idx != 0) & np.r_[True, idx[1:] != idx[:-1]]
    return ["".join(chars[i] for i in idx[keep]), float(prob.max(1)[keep].mean()) if keep.any() else 0.0]


def read_lines(img, boxes):
    """img: PIL RGB; boxes: [[x, y, w, h]] → [{box, ch, lat, ko?}] như ocr_worker.py (ko chỉ đọc khi dòng không có chữ Hán/Kana)."""
    from .engine import _CJK

    arr = np.asarray(img)
    out = []
    for b in boxes:
        x, y, w, h = b
        crop = arr[y:y + h, x:x + w]
        ln = {"box": b, "ch": _read("ch", crop), "lat": _read("lat", crop)}
        if not _CJK.search(ln["ch"][0]):
            ln["ko"] = _read("ko", crop)
        out.append(ln)
    return out
