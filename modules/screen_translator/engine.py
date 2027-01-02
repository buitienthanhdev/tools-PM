"""Screen Translator: ảnh vùng màn hình → OCR (cục bộ) → gom đoạn → dịch → kết quả có toạ độ.

OCR chạy trong máy, ảnh không gửi ra ngoài. Chữ được dịch qua API miễn phí đã nhập key (providers.py), hết hạn mức thì
chuyển dịch vụ, cuối cùng là Ollama ở loopback (`ensure_local_llm`). Ảnh/chữ không ghi log, không lưu lịch sử.
"""

import io
import json
import re
import time
import unicodedata
from urllib.parse import urlsplit

from core import config


def _log(msg):
    """print an toàn với console cp1252 (log tiếng Việt không được làm hỏng lượt dịch)."""
    import sys

    enc = getattr(sys.stdout, "encoding", None) or "utf-8"
    print(msg.encode(enc, "replace").decode(enc, "replace"))

# ── Giới hạn đầu vào ─────────────────────────────────────────
MAX_BYTES = 12 * 1024 * 1024
MAX_SIDE = 4096
MIN_SIDE = 8
UPSCALE_BELOW = 1600  # cạnh dài < 1600px → phóng 2x: chữ giao diện 12-14px đọc đúng dấu tiếng Việt hơn hẳn

OCR_LANGS = ("en", "vi")  # EasyOCR Reader(["vi","en"]) dùng chung với Kế toán/Legal
LANG_NAMES = {"vi": "Tiếng Việt", "en": "English", "zh": "中文", "ja": "日本語", "ko": "한국어", "fr": "Français",
              "de": "Deutsch", "es": "Español", "th": "ไทย", "id": "Bahasa Indonesia", "pt": "Português", "it": "Italiano",
              "ru": "Русский", "ar": "العربية", "hi": "हिन्दी", "lo": "ລາວ", "km": "ខ្មែរ"}
LANG_EN = {"vi": "Vietnamese", "en": "English", "zh": "Chinese", "ja": "Japanese", "ko": "Korean", "fr": "French", "de": "German",
           "es": "Spanish", "th": "Thai", "id": "Indonesian", "pt": "Portuguese", "it": "Italian", "ru": "Russian", "ar": "Arabic",
           "hi": "Hindi", "lo": "Lao", "km": "Khmer"}
PRESETS = {
    "default": {"label": "Mặc định", "hint": ""},
    "ui": {"label": "UI Phần mềm", "hint": "Phong cách giao diện phần mềm (UI/UX): dịch thật ngắn gọn, súc tích, đúng thuật ngữ nút bấm/menu để vừa khung hiển thị."},
    "technical": {"label": "Kỹ thuật / Code", "hint": "Phong cách tài liệu kỹ thuật/lập trình: chính xác thuật ngữ IT, giữ nguyên tên hàm, cờ dòng lệnh, key JSON và cấu trúc code."},
    "manga": {"label": "Truyện tranh / Thoại", "hint": "Phong cách hội thoại truyện tranh/phụ đề: tự nhiên, biểu cảm, ngắn gọn như lời nói đời thường."},
    "business": {"label": "Kinh doanh / Pháp lý", "hint": "Phong cách văn bản doanh nghiệp/hợp đồng: trang trọng, mạch lạc, chuẩn xác thuật ngữ pháp lý và tài chính."},
}
_local_llm_sem = __import__("threading").BoundedSemaphore(1)  # bảo vệ GPU Ollama khi nhiều API ngoài chạy song song
_VI_CHARS = set("ăâđêôơưĂÂĐÊÔƠƯ")
_VI_TONES = {"\u0300", "\u0301", "\u0303", "\u0309", "\u0323"}  # huyền sắc ngã hỏi nặng sau NFD


class TranslatorError(Exception):
    """Lỗi có mã để giao diện hiển thị đúng trạng thái (model_unavailable, bad_image, ...)."""

    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


# ── Ảnh ──────────────────────────────────────────────────────
def load_image(data: bytes):
    """bytes PNG/JPEG/WebP → (ảnh RGB PIL, cảnh báo). Kiểm tra kích thước trước khi giải nén toàn bộ."""
    from PIL import Image, UnidentifiedImageError

    if not data:
        raise TranslatorError("bad_image", "Không nhận được ảnh.")
    if len(data) > MAX_BYTES:
        raise TranslatorError("too_large", f"Ảnh vượt quá {MAX_BYTES // (1024 * 1024)} MB.")
    try:
        img = Image.open(io.BytesIO(data))
        if img.format not in ("PNG", "JPEG", "WEBP", "BMP"):
            raise TranslatorError("bad_image", f"Định dạng ảnh không hỗ trợ: {img.format}")
        w, h = img.size
        if max(w, h) > MAX_SIDE or min(w, h) < MIN_SIDE:
            raise TranslatorError("bad_size", f"Kích thước ảnh {w}×{h} ngoài giới hạn ({MIN_SIDE}–{MAX_SIDE}px).")
        img.load()
    except UnidentifiedImageError:
        raise TranslatorError("bad_image", "Tệp không phải ảnh hợp lệ.") from None
    return img.convert("RGB")


def preprocess(img):
    """Trả (mảng numpy cho OCR, hệ số phóng). Chỉ phóng ảnh nhỏ; toạ độ trả về sẽ chia lại theo hệ số."""
    import numpy as np
    from PIL import Image

    scale = 2.0 if max(img.size) < UPSCALE_BELOW else 1.0
    if scale != 1.0:
        img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    return np.asarray(img), scale


# ── OCR ──────────────────────────────────────────────────────
_cpu_reader = None
_cpu_lock = __import__("threading").Lock()


def ocr_device():
    return (config.get().get("screen_translator") or {}).get("ocr_device", "cpu")


def _readtext_cpu(arr):
    """EasyOCR trên CPU, giữ sẵn trong tiến trình: vùng chụp nhỏ chỉ mất vài trăm ms và không giành GPU với
    Ollama (đổi họ GPU sẽ buộc nạp lại model dịch 35B, mất ~15 giây mỗi lượt)."""
    global _cpu_reader
    with _cpu_lock:
        if _cpu_reader is None:
            import easyocr

            _cpu_reader = easyocr.Reader(list(OCR_LANGS)[::-1], gpu=False, verbose=False)
        return _cpu_reader.readtext(arr, detail=1, paragraph=False)


_CJK = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]")
_HANGUL = re.compile(r"[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]")
_LEAD_MARK = re.compile(r"^([•·▪●○◦■□►▸✓✔\-–—+*])\s*")
_TRAIL_PUNCT = re.compile(r"[.,:;!?…]$")


def has_vietnamese(text):
    nfd = unicodedata.normalize("NFD", text)
    return any(c in _VI_CHARS for c in text) or any(c in _VI_TONES for c in nfd)


def _easy_recognize(arr, boxes):
    """EasyOCR chỉ nhận dạng (không dò) trên các khung Paddle đã tìm. → {box_index: (text, conf)}."""
    global _cpu_reader
    import cv2

    grey = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    hl = [[x, x + w, y, y + h] for x, y, w, h in boxes]
    with _cpu_lock:
        if _cpu_reader is None:
            import easyocr

            _cpu_reader = easyocr.Reader(list(OCR_LANGS)[::-1], gpu=False, verbose=False)
        raw = _cpu_reader.recognize(grey, horizontal_list=hl, free_list=[], detail=1, paragraph=False)
    out = {}
    for pts, text, conf in raw:
        x0, y0 = int(pts[0][0]), int(pts[0][1])
        for i, b in enumerate(hl):
            if i not in out and abs(max(0, b[0]) - x0) <= 1 and abs(max(0, b[2]) - y0) <= 1:
                out[i] = (str(text), float(conf))
                break
    return out


def _bare(text):
    """Bỏ dấu và khoảng trắng: 'HỔ ĐỰC' → 'HODUC'."""
    t = unicodedata.normalize("NFD", text.replace("Đ", "D").replace("đ", "d"))
    return "".join(c for c in t if not c.isspace() and not unicodedata.combining(c))


def _agreement(text, line):
    """Mức khớp 0..1 giữa chữ EasyOCR và chữ của Paddle, không kể dấu (Paddle đọc chắc nét nhưng rơi dấu tiếng Việt)."""
    from difflib import SequenceMatcher

    a = _bare(text)
    return max(SequenceMatcher(None, a, _bare(line[k][0]), False).ratio() for k in ("ch", "lat"))


def _mend(text, line):
    """Chữ cái lấy theo Paddle, dấu lấy theo EasyOCR ở những chỗ hai bên lệch nhau đúng một chữ: 'HẨ' + 'HO' → 'HỔ'."""
    from difflib import SequenceMatcher

    chars = [c for c in unicodedata.normalize("NFC", text)]
    pos = [i for i, c in enumerate(chars) if not c.isspace()]
    ref = _bare(line["ch"][0])
    mine = _bare(text)
    if line["ch"][1] < 0.8 or len(mine) != len(pos):
        return text
    for op, a0, a1, b0, b1 in SequenceMatcher(None, mine, ref, False).get_opcodes():
        if op != "replace" or a1 - a0 != b1 - b0:
            continue
        for a, b in zip(range(a0, a1), range(b0, b1)):
            marks = "".join(m for m in unicodedata.normalize("NFD", chars[pos[a]]) if unicodedata.combining(m))
            new = unicodedata.normalize("NFC", ref[b] + marks)
            if ref[b].isalpha() and len(new) == 1:
                chars[pos[a]] = new
    return "".join(chars)


REREAD_BELOW = 0.88  # hai bộ đọc khớp nhau dưới mức này → đọc lại trên ảnh đã tách ruột chữ


def _reread(arr, line, first):
    """Chữ có viền (phụ đề, ảnh bìa video) làm EasyOCR đọc sai: tách riêng phần ruột chữ sáng nhất / tối nhất, thử vài cỡ,
    giữ kết quả khớp với Paddle nhất. first: (chữ, độ tin) của lần đọc thường. → (chữ, độ tin)."""
    import cv2
    import numpy as np

    x, y, w, h = (int(v) for v in line["box"])
    grey = cv2.cvtColor(arr[max(0, y):y + h, max(0, x):x + w], cv2.COLOR_RGB2GRAY)
    if min(grey.shape) < 8:
        return first
    lo, hi = np.percentile(grey, (1, 99))
    v = np.clip((grey.astype(np.float32) - lo) / max(hi - lo, 1), 0, 1)
    best, best_score = first, _agreement(first[0], line) + 0.1 * first[1]
    for ink in (v, 1 - v):  # ruột chữ sáng, rồi ruột chữ tối
        page = (255 * (1 - np.clip((ink - 0.85) / 0.1, 0, 1))).astype(np.uint8)
        for px in (40, 56, 72):
            k = px / page.shape[0]
            im = cv2.resize(page, (max(8, round(page.shape[1] * k)), px), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
            im = cv2.copyMakeBorder(im, 6, 6, 8, 8, cv2.BORDER_CONSTANT, value=255)
            raw = _cpu_reader.recognize(im, horizontal_list=[[0, im.shape[1], 0, im.shape[0]]], free_list=[], detail=1, paragraph=False)
            if raw and raw[0][1].strip():
                got = (str(raw[0][1]), float(raw[0][2]))
                score = _agreement(got[0], line) + 0.1 * got[1]
                if score > best_score:
                    best, best_score = got, score
    return _mend(best[0], line), best[1]


def pick_line_text(line, easy=None):
    """Chọn chữ cho một dòng Paddle theo bộ chữ: CJK → model Trung/Nhật; Hangul → model Hàn; Latin có dấu
    tiếng Việt → EasyOCR (Paddle latin làm rơi dấu chồng của tiếng Việt), bù lại ký hiệu đầu dòng và dấu câu
    cuối mà EasyOCR hay bỏ. → (text, conf, script)."""
    ch, lat, ko = line["ch"], line["lat"], line.get("ko")
    if _CJK.search(ch[0]):
        return ch[0], ch[1], "cjk"
    if ko and _HANGUL.search(ko[0]) and ko[1] >= 0.6:
        return ko[0], ko[1], "ko"
    if easy and easy[0].strip() and (has_vietnamese(easy[0]) or lat[1] < 0.8):
        text, conf = easy[0].strip(), easy[1]
        m = _LEAD_MARK.match(lat[0])
        if m and not _LEAD_MARK.match(text):
            text = f"{m.group(1)} {text}"
        t = _TRAIL_PUNCT.search(lat[0])
        if t and not _TRAIL_PUNCT.search(text):
            text += t.group(0)
        return text, conf, "latin"
    return lat[0], lat[1], "latin"


def _ocr_hybrid(arr):
    """PaddleOCR (dò khung + nhận dạng đa ngôn ngữ) kết hợp EasyOCR cho tiếng Việt. → [(box, text, conf)] theo
    toạ độ arr."""
    from PIL import Image

    from . import paddle_ocr

    lines = paddle_ocr.recognize(Image.fromarray(arr))
    latin = [i for i, ln in enumerate(lines) if not _CJK.search(ln["ch"][0])
             and not (ln.get("ko") and _HANGUL.search(ln["ko"][0]) and ln["ko"][1] >= 0.6)]
    easy = {}
    if latin:
        got = _easy_recognize(arr, [lines[i]["box"] for i in latin])
        easy = {latin[j]: v for j, v in got.items()}
        with _cpu_lock:
            for i, v in easy.items():
                if _agreement(v[0], lines[i]) < REREAD_BELOW:
                    easy[i] = _reread(arr, lines[i], v)
    out = []
    for i, ln in enumerate(lines):
        text, conf, _ = pick_line_text(ln, easy.get(i))
        out.append((ln["box"], text, conf))
    return out


def ocr_engine_name():
    from . import paddle_ocr

    return "paddleocr+easyocr" if paddle_ocr.available() else f"easyocr vi+en ({ocr_device()})"


def ocr(arr, scale=1.0, should_abort=None):
    """→ danh sách block {id, text, confidence, boundingBox, readingOrder, style} theo toạ độ ảnh gốc."""
    from . import paddle_ocr, style

    raw = None
    if paddle_ocr.available():
        try:
            raw = _ocr_hybrid(arr)
        except paddle_ocr.PaddleUnavailable as e:
            _log(f"[screen-translator] PaddleOCR lỗi, dùng EasyOCR: {e}")
    if raw is None:
        raw = []
        for pts, text, conf in _ocr_easy(arr, should_abort):
            xs = [float(p[0]) for p in pts]
            ys = [float(p[1]) for p in pts]
            raw.append(([min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)], text, conf))
    blocks, sure_fonts, all_fonts = [], set(), set()
    for (x, y, w, h), text, conf in raw:
        text = str(text).strip()
        if not text:
            continue
        # Một màn hình chỉ dùng vài phông: sau 8 dòng đầu chỉ so với các phông đã gặp
        known = (all_fonts, style.MATCH_MIN) if len(blocks) >= 8 else (sure_fonts, style.MATCH_SURE)
        try:
            st = style.outlined(arr, [x, y, w, h], scale, text, known) or style.analyze_line(arr, [x, y, w, h], scale, text, known)
            if st.get("fontName"):
                all_fonts.add(st["fontName"])
                if st["_match"] >= style.MATCH_SURE:
                    sure_fonts.add(st["fontName"])
        except Exception as e:  # noqa: BLE001 — định dạng chỉ là phần thêm, không được làm hỏng lượt dịch
            _log(f"[screen-translator] bỏ qua phân tích định dạng: {e}")
            st = {"size": max(8, round(h / scale * 0.8))}
        if st.get("_bh"):
            if _CJK.search(text) or _HANGUL.search(text):  # chữ khối vuông: không có dải x-height
                st["size"] = max(8, round(st["_bh"] * 1.1))
            elif has_vietnamese(text):  # dấu chồng làm dòng cao thêm ~20%
                st["size"] = max(8, round(st["size"] * 0.85))
        blocks.append({"text": text, "confidence": round(float(conf), 4), "style": st,
                       "boundingBox": {"x": round(x / scale), "y": round(y / scale),
                                       "width": round(w / scale), "height": round(h / scale)}})
    return order_blocks(blocks)


def _ocr_easy(arr, should_abort=None):
    if ocr_device() == "cpu":
        return _readtext_cpu(arr)
    from core import gpu, ocr_worker

    try:
        with gpu.task("screen-translator-ocr", "easyocr", should_abort=should_abort):
            return ocr_worker.readtext(arr)
    except gpu.Aborted:
        raise TranslatorError("cancelled", "Đã huỷ.") from None
    except gpu.QueueFull as e:
        raise TranslatorError("busy", str(e)) from None


def _is_vertical_cjk(blocks):
    """Phát hiện cụm chữ dọc tiếng Nhật/Trung (chiều cao > 1.6× chiều rộng và chứa CJK/Hangul)."""
    if len(blocks) < 2:
        return False
    vert = 0
    for b in blocks:
        bb = b["boundingBox"]
        if bb["height"] > max(bb["width"], 1) * 1.6 and (_CJK.search(b.get("text", "")) or _HANGUL.search(b.get("text", ""))):
            vert += 1
    return vert >= max(2, len(blocks) * 0.6)


def order_blocks(blocks):
    """Thứ tự đọc: mặc định gom dòng ngang trái → phải; nếu chủ yếu là chữ dọc CJK (manga/tài liệu Nhật-Trung)
    thì gom thành cột dọc xếp phải → trái, trong cột từ trên → dưới."""
    if _is_vertical_cjk(blocks):
        cols = []
        for b in sorted(blocks, key=lambda b: -(b["boundingBox"]["x"] + b["boundingBox"]["width"] / 2)):
            bb = b["boundingBox"]
            cx = bb["x"] + bb["width"] / 2
            for col in cols:
                if abs(col["cx"] - cx) <= max(col["w"], bb["width"]) * 0.65:
                    col["items"].append(b)
                    break
            else:
                cols.append({"cx": cx, "w": bb["width"], "items": [b]})
        out = []
        for col in cols:
            for b in sorted(col["items"], key=lambda b: b["boundingBox"]["y"]):
                b["readingOrder"] = len(out)
                b["id"] = f"b{len(out) + 1}"
                out.append(b)
        return out

    rows = []
    for b in sorted(blocks, key=lambda b: b["boundingBox"]["y"] + b["boundingBox"]["height"] / 2):
        bb = b["boundingBox"]
        cy = bb["y"] + bb["height"] / 2
        for row in rows:
            if abs(row["cy"] - cy) <= max(row["h"], bb["height"]) * 0.5:
                row["items"].append(b)
                break
        else:
            rows.append({"cy": cy, "h": bb["height"], "items": [b]})
    out = []
    for row in rows:
        for b in sorted(row["items"], key=lambda b: b["boundingBox"]["x"]):
            b["readingOrder"] = len(out)
            b["id"] = f"b{len(out) + 1}"
            out.append(b)
    return out


def _union(boxes):
    x0 = min(b["x"] for b in boxes)
    y0 = min(b["y"] for b in boxes)
    x1 = max(b["x"] + b["width"] for b in boxes)
    y1 = max(b["y"] + b["height"] for b in boxes)
    return {"x": x0, "y": y0, "width": x1 - x0, "height": y1 - y0}


_URL_BROKEN = re.compile(r"\b(https?):\s*/\s*[/Il|]\s*", re.I)
_HOSTPORT = re.compile(r"\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})[.;,](\d{2,5})\b")


def is_caps(text):
    """Cả đoạn viết HOA (từ 3 chữ hoa; cho phép l thường vì OCR hay đọc nhầm từ I)."""
    s = [c for c in _ANY_TAG.sub("", text) if c.isalpha() and c != "l"]
    return len(s) >= 3 and all(c.isupper() for c in s)


def fix_ocr_text(text):
    """Sửa lỗi OCR hay gặp mà chắc chắn: 'https:/ Idocs' → 'https://docs', '10.0.0.12.5432' → '10.0.0.12:5432'."""
    text = _URL_BROKEN.sub(lambda m: m.group(1).lower() + "://", text)
    text = re.sub(r"[^\W\d_]+l\b", lambda m: m[0][:-1] + "I" if m[0][:-1].isupper() and (len(m[0]) > 2 or is_caps(text)) else m[0], text)
    return _HOSTPORT.sub(r"\1:\2", text)


MARKER_START = re.compile(r"^\s*([•·▪●○◦■□►▸✓✔]|[\-–—+*](?=\s)|\(?\d{1,3}[.)](?=\s)|[a-zA-Z][.)](?=\s))\s*")  # ký hiệu chấm tròn: OCR hay dính liền chữ ("•Open")


def group_paragraphs(blocks, region_w=None):
    """Gom block liền nhau thành đoạn để dịch có ngữ cảnh: cùng dòng sát nhau, hoặc dòng dưới cách < 0.9 chiều cao
    dòng và chồng lấn ngang. Mỗi đoạn giữ danh sách blockIds để ánh xạ lại vị trí."""
    paras = []
    for b in blocks:
        bb = b["boundingBox"]
        target = None
        for p in reversed(paras[-6:]):
            last = p["_last"]
            lh = max(last["height"], bb["height"], 1)
            same_line = abs((last["y"] + last["height"] / 2) - (bb["y"] + bb["height"] / 2)) <= lh * 0.5
            gap_x = bb["x"] - (last["x"] + last["width"])
            below = -lh * 0.5 <= bb["y"] - (last["y"] + last["height"]) <= lh * 0.9
            ub = p["boundingBox"]
            ov_px = min(ub["x"] + ub["width"], bb["x"] + bb["width"]) - max(ub["x"], bb["x"])
            min_w = max(1, min(ub["width"], bb["width"]))
            overlap_x = ov_px >= min_w * 0.2  # tránh gộp nhầm 2 cột sát nhau của bảng biểu
            # Dòng trên ngắn hơn hẳn dòng dưới (tiêu đề, dòng ngắt chủ động) hoặc cỡ chữ khác hẳn → đoạn mới
            similar_size = max(last["height"], bb["height"]) <= min(last["height"], bb["height"]) * 1.3
            line_full = ub["width"] >= bb["width"] * 0.6
            # Dòng bắt đầu bằng ký hiệu danh sách, hoặc khác hẳn định dạng (đậm, cỡ) → mục/đoạn mới
            sa, sb = p["_styles"][-1], b.get("style") or {}
            list_item = bool(MARKER_START.match(b["text"]))
            same_style = bool(sa.get("bold")) == bool(sb.get("bold")) and \
                max(sa.get("size", 1), sb.get("size", 1)) <= min(sa.get("size", 1), sb.get("size", 1)) * 1.25
            # Dòng tiếp của mục danh sách thường thụt vào sau ký hiệu; thẳng lề ký hiệu → đoạn khác.
            # Đổi hệ chữ (Hán/Hàn ↔ Latin) cũng là đoạn khác.
            after_item = bool(MARKER_START.match(p["_texts"][0])) and bb["x"] < p["_boxes"][0]["x"] + lh * 0.5
            cjk_switch = bool(_CJK.search(p["_texts"][-1]) or _HANGUL.search(p["_texts"][-1])) != \
                bool(_CJK.search(b["text"]) or _HANGUL.search(b["text"]))
            # Nền khác hẳn (dòng dưới nằm trong ô màu/nút riêng) → đoạn khác
            other_bg = sum(abs(int(sa["bg"][i:i + 2], 16) - int(sb["bg"][i:i + 2], 16)) for i in (1, 3, 5)) > 250 \
                if sa.get("bg") and sb.get("bg") else False
            if below and (list_item or not same_style or after_item or cjk_switch or other_bg):
                below = False
            if (same_line and -lh <= gap_x <= lh * 1.5) or (below and overlap_x and similar_size and line_full):
                target = p
                break
        if target is None:
            target = {"blockIds": [], "_texts": [], "_boxes": [], "_styles": []}
            paras.append(target)
        target["blockIds"].append(b["id"])
        target["_texts"].append(b["text"])
        target["_boxes"].append(bb)
        target["_styles"].append(b.get("style") or {})
        target["_last"] = bb
        target["boundingBox"] = _union(target["_boxes"])
    from . import style

    all_left = min((p["boundingBox"]["x"] for p in paras), default=0)
    if region_w is None:
        region_w = max((p["boundingBox"]["x"] + p["boundingBox"]["width"] for p in paras), default=0)
    out = []
    for i, p in enumerate(paras):
        lines = [{"text": t, "box": [b["x"], b["y"], b["width"], b["height"]], "style": s}
                 for t, b, s in zip(p["_texts"], p["_boxes"], p["_styles"])]
        pst = style.paragraph_style(lines, all_left, region_w)
        if pst["marker"]:  # ký hiệu đầu dòng không đưa cho model dịch; thêm lại vào bản dịch
            lines[0]["text"] = style.split_marker(lines[0]["text"])[1]
        out.append({"id": f"p{i + 1}", "blockIds": p["blockIds"], "text": fix_ocr_text(" ".join(p["_texts"])),
                    "tagged": fix_ocr_text(_tag_lines(lines, pst)), "boundingBox": p["boundingBox"], "style": pst,
                    "lineBoxes": list(p["_boxes"])})
    _column_indents(out)
    return out


def _column_indents(paras):
    """Thụt lề chỉ có nghĩa với mục danh sách lồng nhau trong cùng một cột. Nút bấm, chữ ở cột bên cạnh, chữ nằm giữa
    khung… lệch trái so với lề chung nhưng không phải thụt lề → 0 (box bản dịch / Word không bị thụt lệch lung tung)."""
    for i, p in enumerate(paras):
        st = p["style"]
        if not st.get("indent"):
            continue
        if not st.get("marker"):
            st["indent"] = 0
            continue
        bb = p["boundingBox"]
        ref = None  # đoạn gần nhất phía trên, cùng cột (chồng lấn ngang)
        for q in reversed(paras[:i]):
            qb = q["boundingBox"]
            if qb["y"] < bb["y"] and min(qb["x"] + qb["width"], bb["x"] + bb["width"]) > max(qb["x"], bb["x"]):
                ref = q
                break
        if ref is None:
            st["indent"] = 0
            continue
        base = ref["style"].get("indent", 0) if ref["style"].get("marker") else 0
        delta = bb["x"] - ref["boundingBox"]["x"]
        indent = base + delta if abs(delta) >= st.get("size", 14) * 0.8 else base
        st["indent"] = max(0, round(indent))


def _tag_lines(lines, pst):
    """Dòng có đậm/nghiêng/gạch chân khác với cả đoạn → bọc thẻ <b>/<i>/<u> để model dịch giữ đúng chỗ."""
    if not any(bool(ln["style"].get(k)) != bool(pst.get(k)) for ln in lines for k in ("bold", "italic", "underline")):
        return " ".join(ln["text"] for ln in lines)
    parts = []
    for ln in lines:
        t = html_escape(ln["text"])
        for key, tag in (("underline", "u"), ("italic", "i"), ("bold", "b")):
            if bool(ln["style"].get(key)) and not pst.get(key):
                t = f"<{tag}>{t}</{tag}>"
        parts.append(t)
    return " ".join(parts)


def html_escape(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


_TAG_RE = re.compile(r"<(/?)(b|i|u|strong|em)\s*>", re.I)
_ANY_TAG = re.compile(r"<[^<>]{0,40}>")


def sanitize_tagged(text):
    """Bản dịch có thẻ → (html an toàn chỉ gồm <b><i><u>, chữ thuần). Thẻ lạ bị bỏ, thẻ mở thiếu đóng được đóng."""
    norm = {"strong": "b", "em": "i"}
    html, plain, stack, pos = [], [], [], 0

    def add_text(seg):
        seg = _ANY_TAG.sub("", seg)
        seg = seg.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
        plain.append(seg)
        html.append(html_escape(seg))

    for m in _TAG_RE.finditer(text):
        add_text(text[pos:m.start()])
        pos = m.end()
        tag = norm.get(m.group(2).lower(), m.group(2).lower())
        if not m.group(1):
            stack.append(tag)
            html.append(f"<{tag}>")
        elif tag in stack:
            while stack:
                t = stack.pop()
                html.append(f"</{t}>")
                if t == tag:
                    break
    add_text(text[pos:])
    while stack:
        html.append(f"</{stack.pop()}>")
    return "".join(html), re.sub(r"\s+", " ", "".join(plain)).strip()


# ── Ngôn ngữ ─────────────────────────────────────────────────
def detect_language(text: str):
    """Ước lượng theo bộ chữ (không phải model): CJK/Hangul/Kana, dấu tiếng Việt, còn lại chữ Latin → 'en'.
    Trả None nếu không đủ chữ cái. Chỉ dùng để chọn hướng dịch và bỏ qua khi nguồn = đích."""
    letters = [c for c in text if c.isalpha()]
    if len(letters) < 2:
        return None
    n = len(letters)
    kana = sum(1 for c in letters if "\u3040" <= c <= "\u30ff")
    hangul = sum(1 for c in letters if "\uac00" <= c <= "\ud7af")
    han = sum(1 for c in letters if "\u4e00" <= c <= "\u9fff")
    if kana / n > 0.1:
        return "ja"
    if hangul / n > 0.3:
        return "ko"
    if han / n > 0.3:
        return "zh"
    nfd = unicodedata.normalize("NFD", text)
    vi = sum(1 for c in text if c in _VI_CHARS) + sum(1 for c in nfd if c in _VI_TONES)
    if vi / n > 0.04:
        return "vi"
    if all(c.isascii() for c in letters):
        return "en"
    return None


# ── Bảo toàn số / mã / URL ────────────────────────────────────
_KEEP_RE = re.compile(r"https?://[^\s,]+|[\w.+-]+@[\w-]+\.[\w.]+|\b\w+\(\)|\b[A-Za-z0-9]+(?:[-_./:][A-Za-z0-9]+)*")


def protected_tokens(text: str):
    """Chuỗi phải giữ nguyên khi dịch: URL, email, lời gọi hàm foo(), số/mã có chữ số (2.4, 19.99, AB-1234)."""
    out = set()
    for m in _KEEP_RE.finditer(text):
        t = m.group(0)
        if not t.endswith("()"):
            t = t.rstrip(".,;:)")
        if t.startswith(("http://", "https://")) or "@" in t or t.endswith("()") or any(c.isdigit() for c in t):
            out.add(t)
    return sorted(out)


def missing_tokens(source: str, translated: str):
    """Chữ số bản địa (Ả Rập, Hindi…) và dấu phẩy thập phân (12.5 → 12,5) là cách viết đúng của ngôn ngữ đích."""
    text = "".join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in translated).replace("\u066b", ",")
    return [t for t in protected_tokens(source)
            if t not in text and not (re.fullmatch(r"\d+\.\d+", t) and t.replace(".", ",") in text)]


# ── LLM cục bộ ───────────────────────────────────────────────
_LOOPBACK = {"127.0.0.1", "localhost", "::1"}


def ensure_local_llm(model: str):
    """Chặn mọi đường dịch ra ngoài máy: Ollama phải ở loopback và model không phải bản cloud (remote_host)."""
    import requests

    url = config.get().get("ollama_url", "http://127.0.0.1:11434")
    host = (urlsplit(url).hostname or "").lower()
    if host not in _LOOPBACK:
        raise TranslatorError("not_local", f"Ollama ({host}) không ở máy này; Screen Translator chỉ chạy cục bộ.")
    if model.endswith(("-cloud", ":cloud")):
        raise TranslatorError("not_local", f"Model {model} là bản cloud, không được dùng.")
    try:
        tags = requests.get(f"{url}/api/tags", timeout=5).json().get("models", [])
    except Exception:
        raise TranslatorError("model_unavailable", "Ollama chưa chạy trên máy này (localhost:11434).") from None
    info = next((m for m in tags if m.get("name") == model or m.get("model") == model), None)
    if not info:
        raise TranslatorError("model_unavailable", f"Chưa cài model dịch {model} trong Ollama.")
    if info.get("remote_host") or info.get("remote_model"):
        raise TranslatorError("not_local", f"Model {model} chạy trên máy chủ từ xa, không được dùng.")
    return info


GEMMA_MODEL = "gemma4:12b"  # model chính: hiểu thành ngữ, chịu được chữ đọc sai, xem cả màn hình một lượt; ~10 GB VRAM
HY_MODEL = "hf.co/tencent/Hy-MT3-1.8B-GGUF:Q4_K_M"  # dự phòng 1: chuyên dịch, 102 ngôn ngữ, ~2 GB VRAM (docs/screen-translator/README.md)
DEFAULT_MODEL = "qwen3:4b-instruct"  # dự phòng 2
MODELS = (GEMMA_MODEL, HY_MODEL, DEFAULT_MODEL)


def model_label(model):
    return "Hy-MT3-1.8B" if model == HY_MODEL else model


def translation_model():
    """Model trong cấu hình; không có thì model đầu tiên trong MODELS đã cài, cuối cùng là model chat chung."""
    import requests

    from routes.workspace import LOCKED_CHAT_MODEL

    m = (config.get().get("screen_translator") or {}).get("model")
    if m:
        return m
    try:
        tags = requests.get(f"{config.get().get('ollama_url', 'http://127.0.0.1:11434')}/api/tags", timeout=3,
                            proxies={"http": None, "https": None}).json().get("models", [])
        names = {t.get("name") for t in tags}
        for name in MODELS:
            if name in names:
                return name
    except (requests.RequestException, ValueError):
        pass
    return LOCKED_CHAT_MODEL


def _resident_ctx(model, default=8192):
    """Ollama nạp lại model (~20-40 giây) khi num_ctx khác bản đang nằm trong VRAM. Nếu model đã được nạp
    (bởi công cụ khác) thì dùng đúng context_length của bản đó để dịch ngay, không nạp lại."""
    import requests

    try:
        r = requests.get(f"{config.get()['ollama_url']}/api/ps", timeout=2, proxies={"http": None, "https": None})
        for m in r.json().get("models") or []:
            if m.get("name") == model and int(m.get("context_length") or 0) >= 4096:
                return int(m["context_length"])
    except (requests.RequestException, ValueError, TypeError):
        pass
    return default


def warm_up():
    """Chuẩn bị bộ đọc chữ khi người dùng bắt đầu kéo chọn vùng. Không nạp model dịch: chỉ lên GPU khi có việc thật."""
    from . import paddle_ocr

    paddle_ocr.warm()


def _rules(target, source, glossary, preserve, preset="default"):
    tname = LANG_NAMES.get(target, target)
    rules = [
        f"Dịch từng đoạn sang {tname} ({target}), tự nhiên và đúng nghĩa; các đoạn là chữ đọc được trên cùng một màn hình.",
        "Các đoạn liền nhau có thể là một câu bị ngắt giữa chừng: hiểu cả câu rồi mới dịch từng đoạn, sao cho đọc nối lại vẫn đúng nghĩa.",
        "Giữ nguyên: số, đơn vị, URL, email, mã sản phẩm, tên biến/hàm/lệnh, phím tắt, tên riêng và thương hiệu.",
        "Chữ nguồn đọc bằng OCR nên có thể sai dấu tiếng Việt, dính chữ hoặc sai dấu câu (dấu phẩy thành ';', dấu chấm thành ':', '-' hay '_'): "
        "dịch theo nghĩa đúng và dùng dấu câu chuẩn trong bản dịch.",
        "Đoạn có thẻ <b>, <i>, <u> (đậm, nghiêng, gạch chân): giữ đúng các thẻ đó quanh phần dịch tương ứng; "
        "đoạn không có thẻ thì không tự thêm thẻ.",
        "Không thêm giải thích. Không gộp hay tách đoạn. Đoạn đã ở ngôn ngữ đích thì giữ nguyên.",
        'Trả về JSON đúng dạng {"translations":[{"id":"p1","text":"..."}]} với đủ mọi id.',
    ]
    hint = (PRESETS.get(preset) or {}).get("hint")
    if hint:
        rules.insert(1, hint)
    if source:
        rules.insert(1, f"Ngôn ngữ nguồn (ước lượng): {LANG_NAMES.get(source, source)}.")
    if glossary:
        rules.append("Bảng thuật ngữ bắt buộc: " + "; ".join(f"{k} → {v}" for k, v in list(glossary.items())[:60]))
    if preserve:
        rules.append("Không dịch các thuật ngữ: " + ", ".join(list(preserve)[:60]))
    return "\n".join(rules)


def _messages(rules, batch):
    payload = {"paragraphs": [{"id": p["id"], "text": p.get("tagged") or p["text"]} for p in batch]}
    return [{"role": "system", "content": rules}, {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}]


def _parse_translations(text, batch):
    """JSON của LLM → {id: bản dịch}, chỉ nhận id có trong lô. Hỏng → ValueError."""
    from core import llm

    data, ids, got = llm.parse_json_loose(text), {p["id"] for p in batch}, {}
    for item in (data.get("translations") if isinstance(data, dict) else data) or []:
        if not (isinstance(item, dict) and isinstance(item.get("id"), str) and item["id"] in ids):
            continue
        val = item.get("text")
        if not isinstance(val, str):  # model nhỏ đôi khi viết sai tên khoá ("": "...") → lấy chuỗi duy nhất còn lại
            vals = [v for k, v in item.items() if k != "id" and isinstance(v, str)]
            val = vals[0] if len(vals) == 1 else None
        if val and val.strip():
            got[item["id"]] = val.strip()
    return got


LOCAL_RESERVE = 60  # giây chừa lại cho Ollama khi các API ngoài đều chậm


def translate_with(pid, paras, target, out, *, source=None, glossary=None, preserve=None, preset="default", end):
    """Dịch các đoạn còn thiếu bằng một dịch vụ ngoài, ghi vào `out`. → ProviderError nếu lỗi, None nếu xong."""
    from . import providers

    todo = [p for p in paras if p["id"] not in out]

    def run():
        if providers.SPECS[pid]["kind"] == "mt":
            return providers.machine_translate(pid, todo, target, source, glossary, preserve, out, end)
        chars = sum(len(p["text"]) for p in todo)
        text = providers.chat(pid, _messages(_rules(target, source, glossary, preserve, preset=preset), todo),
                              min(8192, 1024 + chars * 4), max(5, min(25, end - time.monotonic())))
        try:
            out.update(_parse_translations(text, todo))
        except ValueError:
            raise providers.ProviderError("Trả về dữ liệu không hợp lệ") from None

    return providers.attempt(pid, run)


def translate_paragraphs(paras, target, *, source=None, glossary=None, preserve=None, preset="default", timeout=120, image=None):
    """Dịch mọi đoạn: API ngoài còn hạn mức → Ollama → MyMemory; dịch vụ sau chỉ dịch các đoạn còn thiếu.
    image: ảnh PIL của vùng chụp, chỉ đưa cho model cục bộ xem được ảnh, không bao giờ gửi cho API ngoài.
    → ({id: bản dịch}, tên các dịch vụ đã dùng). Đoạn không ai dịch được → không có khoá (báo lỗi riêng)."""
    from . import providers

    end = time.monotonic() + timeout
    # Tiếng Việt viết HOA cả đoạn làm model nhỏ dịch sai hẳn ('HỔ ĐỰC…' → 'The bullet…'): dịch bản chữ thường rồi viết hoa lại
    caps = {p["id"] for p in paras if is_caps(p["text"]) and has_vietnamese(p["text"])}
    paras = [{**p, **{k: _recase(p[k], str.lower) for k in ("text", "tagged") if p.get(k)}} if p["id"] in caps else p for p in paras]
    kw = {"source": source, "glossary": glossary, "preserve": preserve, "preset": preset}
    out, used, err = {}, [], None

    def via(pid, until):
        before = len(out)
        translate_with(pid, paras, target, out, end=until, **kw)
        if len(out) > before:
            used.append(providers.name(pid))

    for pid in providers.ready():
        if not providers.supports(pid, target):
            continue
        if len(out) == len(paras) or time.monotonic() > end - LOCAL_RESERVE:
            break
        via(pid, end - LOCAL_RESERVE + 5)
    if len(out) < len(paras):
        try:
            wait_s = max(5, end - time.monotonic())
            if not _local_llm_sem.acquire(timeout=wait_s):
                raise TranslatorError("busy", "GPU AI cục bộ đang bận, thử lại sau ít giây.")
            try:
                got, model = _translate_local([p for p in paras if p["id"] not in out], target, end=end, image=image, **kw)
            finally:
                _local_llm_sem.release()
            out.update(got)
            if got:
                used.append(model)
        except TranslatorError as e:
            err = e
    if len(out) < len(paras) and err and providers.state("mymemory")[0]:
        via("mymemory", end)
    if not out and err:
        raise err
    return {k: _recase(t, str.upper) if k in caps else t for k, t in out.items()}, " + ".join(used)


def _recase(text, fn):
    """Đổi hoa/thường, chừa thẻ định dạng, link và email."""
    s = re.sub(r"(<[^<>]{0,40}>|https?://\S+|\S+@\S+)|([^<\s]+|<)", lambda m: m[1] or fn(m[2]), text)
    return s[:1].upper() + s[1:]


def _tags(text):
    return sorted(re.findall(r"</?[biu]>", text or ""))


def _translate_hy(paras, target, glossary, preserve, end):
    """Hy-MT3: mỗi đoạn một lệnh theo đúng khuôn của Tencent (khuôn Ollama tự suy ra làm rơi mất câu cần dịch).
    Đoạn trống, mất số/link hoặc hỏng thẻ được dịch lại một lần, giữ bản ít lỗi hơn. → {id: bản dịch}, có thể thiếu đoạn."""
    from core import llm

    terms = {**(glossary or {}), **{w: w for w in preserve or []}}

    def prompt(p):
        text = p.get("tagged") or p["text"]
        refs = [f"{k} translates to {v}" for k, v in terms.items() if k.lower() in p["text"].lower()][:60]
        head = "Reference the following translations:\n" + "\n".join(refs) + "\n\n" if refs else ""
        return (f"<｜hy_begin▁of▁sentence｜><｜hy_User｜>{head}Translate the following text into {LANG_EN[target]}. Note that you should "
                f"only output the translated result without any additional explanation:\n\n{text}<｜hy_Assistant｜>")

    def faults(p, t):
        return len(missing_tokens(p["text"], t)) + (_tags(t) != _tags(p.get("tagged")) if "<" in (p.get("tagged") or "") else 0)

    out, todo = {}, list(paras)
    for temperature in (0, 0.5):
        left = int(end - time.monotonic())
        if not todo or (temperature and left < 10):
            break
        got = llm.complete_raw(HY_MODEL, [prompt(p) for p in todo], max_tokens=[min(4096, 128 + len(p["text"]) * 4) for p in todo],
                               options={"temperature": temperature, "top_p": 0.6, "top_k": 20, "repeat_penalty": 1.05, "num_ctx": 8192,
                                        "stop": ["<｜hy_place▁holder▁no▁2｜>"]},
                               name="screen-translator", timeout=max(10, left))
        for p, t in zip(todo, got):
            if t and (p["id"] not in out or faults(p, t) < faults(p, out[p["id"]])):
                out[p["id"]] = t
        todo = [p for p in todo if p["id"] not in out or faults(p, out[p["id"]])]
    return out


def _translate_local(paras, target, *, source, glossary, preserve, preset="default", end, image=None):
    """Dịch bằng Ollama trên máy chủ: model chính trước, đoạn nào nó không dịch được thì model dự phòng kế tiếp trong MODELS.
    → ({id: bản dịch}, tên các model đã dùng)."""
    from core import llm

    first = translation_model()
    chain = [first] + [m for m in MODELS if m != first] if first in MODELS else [first]
    out, used, err = {}, [], None
    for model in chain:
        rest = [p for p in paras if p["id"] not in out]
        if not rest or (err and time.monotonic() > end - 10):
            break
        try:
            ensure_local_llm(model)
            if model == HY_MODEL:
                got = _translate_hy(rest, target, glossary, preserve, end)
            else:
                got, _ = _translate_chat(model, rest, target, source=source, glossary=glossary, preserve=preserve,
                                         preset=preset, end=end, image=image if model == GEMMA_MODEL else None)
            out.update(got)
            used += [model_label(model)] if got else []
        except (llm.LLMError, TranslatorError) as e:
            _log(f"[screen-translator] {model} không dịch được: {e}")
            err = err or (e if isinstance(e, TranslatorError) else TranslatorError("translate_failed", f"AI dịch cục bộ chưa trả lời được: {e}"))
    if not out and err:
        raise err
    return out, " + ".join(used)


def _shot(img):
    """Ảnh vùng chụp → JPEG base64 cạnh dài 768–1280px cho model xem được ảnh."""
    import base64

    side = max(img.size)
    k = min(max(side, 768), 1280) / side
    buf = io.BytesIO()
    img.resize((max(1, round(img.width * k)), max(1, round(img.height * k)))).save(buf, "JPEG", quality=92)
    return base64.b64encode(buf.getvalue()).decode()


def _plain_like(source, text):
    """Bỏ những thứ model tự thêm khi nhìn ảnh: thẻ có thuộc tính, xuống dòng, biểu tượng cảm xúc không có trong chữ gốc."""
    text = re.sub(r"<(/?[biu])\s[^<>]*>", r"<\1>", text)
    text = "".join(c for c in text if c in source or not (unicodedata.category(c) == "So" or c in "\u200d\ufe0f"))
    return re.sub(r"\s+", " ", text).strip()


def _translate_chat(model, paras, target, *, source, glossary, preserve, preset="default", end, image=None):
    """Một model chat đa năng: cả lô trong một lệnh, trả JSON (giữ ngữ cảnh chung). → ({id: bản dịch}, model)."""
    from core import llm

    rules = _rules(target, source, glossary, preserve, preset=preset)
    if image is not None:
        rules += "\nCó kèm ảnh chụp màn hình: nhìn ảnh để biết chữ đúng khi đoạn bị đọc sai, và để hiểu ngữ cảnh. Chỉ dịch các đoạn đã cho."
        image = _shot(image)

    def once(batch, temperature, timeout):
        chars = sum(len(p["text"]) for p in batch)
        # JSON schema (Ollama structured output): khoá chỉ được là id/text → model nhỏ không viết lạc khoá rồi lặp vô tận
        schema = {"type": "object", "required": ["translations"], "properties": {"translations": {
            "type": "array", "items": {"type": "object", "required": ["id", "text"], "properties": {
                "id": {"type": "string", "enum": [p["id"] for p in batch]}, "text": {"type": "string"}}}}}}
        # _chat_one: gọi đúng model đã kiểm tra là cục bộ, không đi qua danh sách model dự phòng
        msgs = _messages(rules, batch)
        if image:
            msgs[1]["images"] = [image]
        text = llm._chat_one(model, msgs, fmt=schema, temperature=temperature,
                             num_predict=min(8192, 256 + chars * 4), num_ctx=_resident_ctx(model), timeout=timeout,
                             name="screen-translator")
        got = _parse_translations(text, batch)
        src = {p["id"]: p.get("tagged") or p["text"] for p in batch}
        return {k: _plain_like(src[k], t) for k, t in got.items()} if image else got

    out, err = {}, None
    for temperature in (0.1, 0.3):  # lần 2: chỉ dịch lại các đoạn còn thiếu (hoặc cả lô nếu lần 1 hỏng/bị cắt)
        todo = [p for p in paras if p["id"] not in out]
        left = int(end - time.monotonic())
        if not todo or (out or err) and left < 10:
            break
        try:
            out.update(once(todo, temperature, max(10, left)))
        except llm.LLMError as e:
            err = f"AI dịch cục bộ chưa trả lời được: {e}"
        except ValueError:
            err = "AI dịch trả về dữ liệu không hợp lệ."
    if not out and err:
        raise TranslatorError("translate_failed", err)
    return out, model


def render_translation(p, translated):
    """Bản dịch (có thể có thẻ) → {translatedText: chữ thuần kèm ký hiệu đầu dòng, html: an toàn, giữ thẻ}."""
    if "<" in (p.get("tagged") or ""):
        html, plain = sanitize_tagged(translated)
    else:  # gốc không có thẻ: bỏ thẻ <b><i><u> model tự thêm (đậm/nghiêng của cả đoạn đã nằm trong style)
        plain = re.sub(r"</?[biuBIU]>", "", translated).strip()
        html = html_escape(plain)
    marker = (p.get("style") or {}).get("marker")
    if marker:
        plain, html = f"{marker} {plain}", f"{html_escape(marker)} {html}"
    return {"translatedText": plain, "html": html}


NO_RENDER = {"hi", "lo", "km"}  # chữ phải xếp nét: Pillow ở đây không có libraqm nên vẽ ra sai chữ (Ả Rập: xem arabic.py)


def _detect_qr_codes(img):
    """Dò mã QR an toàn ngay trong vùng chụp (không bao giờ làm hỏng lượt dịch nếu lỗi)."""
    try:
        from modules.qr_scanner import decoder as qr_decoder

        res = qr_decoder.decode_pil(img)
        return res.get("items") or []
    except Exception:
        return []


def _finish_translation(img, paras, source, target, *, settings=None, preset="default", qr_codes=None, on_state=None,
                        should_abort=None, deadline=None, t0=None, metrics=None, blocks=None):
    settings = settings or {}
    t0 = t0 if t0 is not None else time.perf_counter()
    m = dict(metrics or {})

    def step(state):
        if should_abort and should_abort():
            raise TranslatorError("cancelled", "Đã huỷ.")
        if deadline and time.monotonic() > deadline:
            raise TranslatorError("timeout", "Quá thời gian xử lý.")
        if on_state:
            on_state(state)

    result = {
        "imageWidth": img.width,
        "imageHeight": img.height,
        "sourceLanguage": source,
        "targetLanguage": target,
        "preset": preset,
        "originalBlocks": blocks if blocks is not None else [],
        "paragraphs": [],
        "warnings": [],
        "ocrEngine": ocr_engine_name(),
        "qrCodes": qr_codes or [],
    }
    if not paras:
        m["translationMs"] = 0
        result["warnings"].append("Không tìm thấy chữ trong vùng đã chọn.")
    elif source == target:
        m["translationMs"] = 0
        result["warnings"].append(f"Chữ đã ở {LANG_NAMES.get(target, target)}, không cần dịch.")
        result["paragraphs"] = [{**p, **render_translation(p, p.get("tagged") or p["text"]), "status": "same_language"}
                                for p in paras]
    else:
        step("TRANSLATING")
        t = time.perf_counter()
        remaining = max(10, int(deadline - time.monotonic())) if deadline else 120
        tr, model = translate_paragraphs(
            paras,
            target,
            source=source,
            glossary=settings.get("glossary"),
            preserve=settings.get("preserve_terms"),
            preset=preset,
            timeout=remaining,
            image=img,
        )
        m["translationMs"] = round((time.perf_counter() - t) * 1000)
        result["translationModel"] = model
        step("RESULT_MAPPING")
        for p in paras:
            if p["id"] in tr and tr[p["id"]]:
                out = render_translation(p, tr[p["id"]])
                lost = missing_tokens(p["text"], out["translatedText"])
                result["paragraphs"].append({**p, **out, "status": "ok", "missingTokens": lost})
                if lost:
                    result["warnings"].append(f"Đoạn {p['id'][1:]}: bản dịch thiếu {', '.join(lost[:5])}.")
            else:
                result["paragraphs"].append({**p, "translatedText": None, "status": "not_translated"})
                result["warnings"].append(f"Đoạn {p['id'][1:]} chưa được AI dịch (hiển thị chữ gốc).")
    if target in NO_RENDER:
        result["warnings"].append(f"Chưa vẽ được chữ {LANG_NAMES[target]} vào ảnh; hiển thị bản dịch dạng chữ.")
    elif any(p.get("status") == "ok" for p in result["paragraphs"]):
        step("RENDERING")
        t = time.perf_counter()
        try:
            import base64

            from . import render

            out, info = render.render_translation(img, result["paragraphs"], target)
            result["translatedImage"] = "data:image/png;base64," + base64.b64encode(render.to_png(out)).decode()
            result["render"] = info
            if info["overflowParagraphs"]:
                result["warnings"].append(f"{info['overflowParagraphs']} đoạn dịch dài hơn khung gốc, chữ được co nhỏ.")
        except Exception as e:  # noqa: BLE001 — ảnh dịch lỗi vẫn còn bản dịch chữ
            _log(f"[screen-translator] dựng ảnh dịch lỗi: {e}")
            result["warnings"].append("Không dựng được ảnh dịch; hiển thị bản dịch dạng chữ.")
        m["renderMs"] = round((time.perf_counter() - t) * 1000)
    m["totalMs"] = round((time.perf_counter() - t0) * 1000)
    result["processingMetrics"] = m
    return result


def retranslate_from_ocr(img, paras, source, target, *, settings=None, preset="default", overrides=None,
                         qr_codes=None, on_state=None, should_abort=None, deadline=None):
    """Dịch lại & dựng ảnh mới trực tiếp từ kết quả OCR đã có trong RAM (không chạy lại OCR)."""
    edited = []
    ov = overrides if isinstance(overrides, dict) else {}
    for p in paras or []:
        new_txt = ov.get(p["id"])
        if isinstance(new_txt, str) and new_txt.strip() and new_txt.strip() != p.get("text"):
            cleaned = new_txt.strip()
            edited.append({**p, "text": cleaned, "tagged": html_escape(cleaned)})
        else:
            edited.append(dict(p))
    if ov:
        source = detect_language("\n".join(p["text"] for p in edited)) or source
    return _finish_translation(
        img,
        edited,
        source,
        target,
        settings=settings,
        preset=preset,
        qr_codes=qr_codes,
        on_state=on_state,
        should_abort=should_abort,
        deadline=deadline,
        metrics={"ocrMs": 0, "reusedOcr": True},
    )


def translate_plain_text(text: str, target: str, *, settings=None, preset="default", timeout=60):
    """Dịch văn bản thuần (tính năng Ctrl+Alt+C dịch chữ đã sao chép, không cần OCR)."""
    settings = settings or {}
    t0 = time.perf_counter()
    raw_paras = [ln.strip() for ln in re.split(r"\n{2,}|\r?\n", (text or "").strip()) if ln.strip()]
    if not raw_paras:
        raise TranslatorError("empty_text", "Không có nội dung văn bản cần dịch.")
    paras = [{"id": f"p{i + 1}", "text": t, "tagged": html_escape(t)} for i, t in enumerate(raw_paras[:80])]
    source = detect_language("\n".join(raw_paras))
    if source == target:
        return {
            "sourceLanguage": source,
            "targetLanguage": target,
            "preset": preset,
            "translatedText": "\n".join(raw_paras),
            "paragraphs": [{"id": p["id"], "text": p["text"], "translatedText": p["text"], "status": "same_language"} for p in paras],
            "translationModel": "same_language",
            "ms": round((time.perf_counter() - t0) * 1000),
        }
    tr, model = translate_paragraphs(
        paras,
        target,
        source=source,
        glossary=settings.get("glossary"),
        preserve=settings.get("preserve_terms"),
        preset=preset,
        timeout=timeout,
    )
    out_paras = []
    out_lines = []
    for p in paras:
        t_out = tr.get(p["id"])
        if t_out:
            plain = re.sub(r"</?[biuBIU]>", "", t_out).strip()
            out_paras.append({"id": p["id"], "text": p["text"], "translatedText": plain, "status": "ok"})
            out_lines.append(plain)
        else:
            out_paras.append({"id": p["id"], "text": p["text"], "translatedText": None, "status": "not_translated"})
            out_lines.append(p["text"])
    return {
        "sourceLanguage": source,
        "targetLanguage": target,
        "preset": preset,
        "translatedText": "\n".join(out_lines),
        "paragraphs": out_paras,
        "translationModel": model,
        "ms": round((time.perf_counter() - t0) * 1000),
    }


def run_pipeline(data: bytes, target: str, *, settings=None, preset="default", on_state=None, on_ocr=None,
                 ocr_lock=None, should_abort=None, deadline=None):
    """Toàn bộ đường xử lý cho một ảnh. on_state(state) báo tiến độ; on_ocr(snapshot) trả sớm chữ OCR trước khi dịch."""
    t0 = time.perf_counter()
    m = {}

    def step(state):
        if should_abort and should_abort():
            raise TranslatorError("cancelled", "Đã huỷ.")
        if deadline and time.monotonic() > deadline:
            raise TranslatorError("timeout", "Quá thời gian xử lý.")
        if on_state:
            on_state(state)

    step("PREPROCESSING")
    t = time.perf_counter()
    img = load_image(data)
    arr, scale = preprocess(img)
    m["preprocessingMs"] = round((time.perf_counter() - t) * 1000)

    step("OCR_PROCESSING")
    t = time.perf_counter()
    if ocr_lock is not None:
        while not ocr_lock.acquire(timeout=0.5):
            if should_abort and should_abort():
                raise TranslatorError("cancelled", "Đã huỷ.")
            if deadline and time.monotonic() > deadline:
                raise TranslatorError("timeout", "Quá thời gian chờ lượt OCR.")
        try:
            blocks = ocr(arr, scale, should_abort=should_abort)
        finally:
            ocr_lock.release()
    else:
        blocks = ocr(arr, scale, should_abort=should_abort)
    m["ocrMs"] = round((time.perf_counter() - t) * 1000)

    step("LANGUAGE_DETECTION")
    full = "\n".join(b["text"] for b in blocks)
    source = detect_language(full)
    paras = group_paragraphs(blocks, img.width)
    qr_codes = _detect_qr_codes(img)
    if on_ocr:
        try:
            on_ocr({"img": img, "paras": paras, "source": source, "qr_codes": qr_codes, "blocks": blocks})
        except Exception:
            pass

    return _finish_translation(
        img,
        paras,
        source,
        target,
        settings=settings,
        preset=preset,
        qr_codes=qr_codes,
        on_state=on_state,
        should_abort=should_abort,
        deadline=deadline,
        t0=t0,
        metrics=m,
        blocks=blocks,
    )
