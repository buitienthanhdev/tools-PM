"""Tiến trình OCR PaddleOCR chạy trong venv riêng (scripts/setup_screen_translator_ocr.ps1) để không đụng thư viện
của ZEROXAI. Giao tiếp: mỗi dòng stdin là JSON {"id", "png_b64"}; mỗi dòng stdout là JSON kết quả.

Kết quả cho mỗi dòng chữ tìm thấy: khung (poly) + chữ đọc bởi 3 bộ nhận dạng:
  ch  — PP-OCRv5 (Trung giản/phồn, Nhật, Anh)
  lat — latin PP-OCRv5 (Anh, châu Âu; giữ tốt dấu câu, ký hiệu •, -, +)
  ko  — korean PP-OCRv5 (chỉ chạy cho dòng không có chữ Hán/Kana)
Có tệp ONNX thì bên gọi chỉ xin khung ("boxes_only") rồi tự nhận dạng, nhanh hơn ~20 lần.
Bên gọi (engine.py) chọn kết quả theo bộ chữ và dùng EasyOCR cho tiếng Việt.
"""

import base64
import io
import json
import os
import re
import sys

os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")

import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

CJK = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]")


def main():
    sys.stdin.reconfigure(encoding="utf-8")
    out = sys.stdout  # JSON ensure_ascii → kênh chỉ có ASCII, không phụ thuộc bảng mã console
    sys.stdout = sys.stderr  # log của Paddle không được lẫn vào kênh JSON
    from paddleocr import TextDetection, TextRecognition

    det = TextDetection(model_name="PP-OCRv5_mobile_det", enable_mkldnn=False)
    rec_ch = TextRecognition(model_name="PP-OCRv5_mobile_rec", enable_mkldnn=False)
    rec_lat = TextRecognition(model_name="latin_PP-OCRv5_mobile_rec", enable_mkldnn=False)
    rec_ko = TextRecognition(model_name="korean_PP-OCRv5_mobile_rec", enable_mkldnn=False)
    out.write(json.dumps({"ready": True}) + "\n")
    out.flush()

    for line in sys.stdin:
        try:
            req = json.loads(line)
            img = np.array(Image.open(io.BytesIO(base64.b64decode(req["png_b64"]))).convert("RGB"))
            polys = [np.array(p).astype(int).tolist() for p in det.predict(img)[0]["dt_polys"]]
            crops, boxes = [], []
            h, w = img.shape[:2]
            for p in polys:
                a = np.array(p)
                x0, y0 = np.maximum(a.min(0), 0)
                x1, y1 = np.minimum(a.max(0), [w, h])
                if x1 - x0 < 3 or y1 - y0 < 3:
                    continue
                crops.append(img[y0:y1, x0:x1])
                boxes.append([int(x0), int(y0), int(x1 - x0), int(y1 - y0)])
            res = []
            if req.get("boxes_only"):  # bên gọi tự nhận dạng bằng ONNX (onnx_rec.py)
                res = [{"box": b} for b in boxes]
            elif crops:
                ch = rec_ch.predict(crops)
                lat = rec_lat.predict(crops)
                for i, (c, l) in enumerate(zip(ch, lat)):
                    res.append({"box": boxes[i], "ch": [c["rec_text"], float(c["rec_score"])],
                                "lat": [l["rec_text"], float(l["rec_score"])]})
                # Hàn: thử ở mọi dòng không có chữ Hán/Kana (model ch đọc Hangul thành ký tự rác, điểm vẫn cao)
                weak = [i for i, r in enumerate(res) if not CJK.search(r["ch"][0])]
                if weak:
                    for i, k in zip(weak, rec_ko.predict([crops[i] for i in weak])):
                        res[i]["ko"] = [k["rec_text"], float(k["rec_score"])]
            out.write(json.dumps({"id": req.get("id"), "lines": res}) + "\n")
        except Exception as e:  # noqa: BLE001 — báo lỗi cho bên gọi, tiến trình vẫn sống
            out.write(json.dumps({"id": None, "error": f"{type(e).__name__}: {e}"}) + "\n")
        out.flush()


if __name__ == "__main__":
    main()
