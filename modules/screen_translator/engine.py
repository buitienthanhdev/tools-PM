"""Screen Translator: ảnh vùng màn hình → OCR (EasyOCR cục bộ) → gom đoạn → dịch bằng LLM cục bộ (Ollama) → kết quả có toạ độ.

Ràng buộc cục bộ: OCR chạy trong máy; dịch chỉ gọi Ollama ở loopback với model không phải bản cloud
(kiểm tra `ensure_local_llm`). Không có nhánh dự phòng lên dịch vụ ngoài. Ảnh/chữ không ghi log, không lưu lịch sử.
"""

import io
import re
import time
import unicodedata
from urllib.parse import urlsplit

from core import config

# ── Giới hạn đầu vào ─────────────────────────────────────────
MAX_BYTES = 12 * 1024 * 1024
MAX_SIDE = 4096
MIN_SIDE = 8
UPSCALE_BELOW = 700  # cạnh dài < 700px → phóng 2x cho OCR đọc chữ nhỏ tốt hơn

OCR_LANGS = ("en", "vi")  # EasyOCR Reader(["vi","en"]) dùng chung với Kế toán/Legal
LANG_NAMES = {"vi": "Tiếng Việt", "en": "English", "zh": "中文", "ja": "日本語", "ko": "한국어", "fr": "Français",
              "de": "Deutsch", "es": "Español", "th": "ไทย"}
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


def ocr(arr, scale=1.0, should_abort=None):
    """→ danh sách block {id, text, confidence, boundingBox, readingOrder} theo toạ độ ảnh gốc (trước khi phóng)."""
    if ocr_device() == "cpu":
        raw = _readtext_cpu(arr)
    else:
        from core import gpu, ocr_worker

        try:
            with gpu.task("screen-translator-ocr", "easyocr", should_abort=should_abort):
                raw = ocr_worker.readtext(arr)
        except gpu.Aborted:
            raise TranslatorError("cancelled", "Đã huỷ.") from None
        except gpu.QueueFull as e:
            raise TranslatorError("busy", str(e)) from None
    blocks = []
    for pts, text, conf in raw:
        text = str(text).strip()
        if not text:
            continue
        xs = [float(p[0]) / scale for p in pts]
        ys = [float(p[1]) / scale for p in pts]
        x, y = min(xs), min(ys)
        blocks.append({"text": text, "confidence": round(float(conf), 4),
                       "boundingBox": {"x": round(x), "y": round(y), "width": round(max(xs) - x), "height": round(max(ys) - y)}})
    return order_blocks(blocks)


def order_blocks(blocks):
    """Thứ tự đọc: gom thành dòng theo trùng lặp chiều dọc, trong dòng xếp trái → phải; gán id b1, b2, ..."""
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


def fix_ocr_text(text):
    """Sửa lỗi OCR hay gặp mà chắc chắn: 'https:/ Idocs' → 'https://docs', '10.0.0.12.5432' → '10.0.0.12:5432'."""
    text = _URL_BROKEN.sub(lambda m: m.group(1).lower() + "://", text)
    return _HOSTPORT.sub(r"\1:\2", text)


def group_paragraphs(blocks):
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
            overlap_x = min(ub["x"] + ub["width"], bb["x"] + bb["width"]) - max(ub["x"], bb["x"]) > 0
            # Dòng trên ngắn hơn hẳn dòng dưới (tiêu đề, dòng ngắt chủ động) hoặc cỡ chữ khác hẳn → đoạn mới
            similar_size = max(last["height"], bb["height"]) <= min(last["height"], bb["height"]) * 1.3
            line_full = ub["width"] >= bb["width"] * 0.6
            if (same_line and -lh <= gap_x <= lh * 1.5) or (below and overlap_x and similar_size and line_full):
                target = p
                break
        if target is None:
            target = {"blockIds": [], "_texts": [], "_boxes": []}
            paras.append(target)
        target["blockIds"].append(b["id"])
        target["_texts"].append(b["text"])
        target["_boxes"].append(bb)
        target["_last"] = bb
        target["boundingBox"] = _union(target["_boxes"])
    out = []
    for i, p in enumerate(paras):
        out.append({"id": f"p{i + 1}", "blockIds": p["blockIds"], "text": fix_ocr_text(" ".join(p["_texts"])),
                    "boundingBox": p["boundingBox"]})
    return out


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
    return [t for t in protected_tokens(source) if t not in translated]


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


def translation_model():
    from routes.workspace import LOCKED_CHAT_MODEL

    return (config.get().get("screen_translator") or {}).get("model") or LOCKED_CHAT_MODEL


def _resident_ctx(model, default=16384):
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
    """Nạp sẵn model dịch vào VRAM (gọi khi người dùng bắt đầu kéo chọn vùng) để lúc thả chuột không phải chờ nạp."""
    from core import llm

    model = translation_model()
    try:
        ensure_local_llm(model)
        llm._chat_one(model, [{"role": "user", "content": "ok"}], num_predict=1, num_ctx=_resident_ctx(model),
                      timeout=120, name="screen-translator-warm")
    except Exception as e:  # noqa: BLE001 — chỉ là tối ưu, lỗi thật sẽ hiện ở lượt dịch
        print(f"[screen-translator] warm-up bỏ qua: {e}")


def translate_paragraphs(paras, target, *, source=None, glossary=None, preserve=None, timeout=120):
    """Dịch một lượt mọi đoạn (giữ ngữ cảnh chung). → {id: bản dịch}. Đoạn model bỏ sót → không có khoá (báo lỗi riêng)."""
    from core import llm

    model = translation_model()
    ensure_local_llm(model)
    tname = LANG_NAMES.get(target, target)
    rules = [
        f"Dịch từng đoạn sang {tname} ({target}), tự nhiên và đúng nghĩa; các đoạn là chữ đọc được trên cùng một màn hình.",
        "Giữ nguyên: số, đơn vị, URL, email, mã sản phẩm, tên biến/hàm/lệnh, phím tắt, tên riêng và thương hiệu.",
        "Chữ nguồn đọc bằng OCR nên có thể sai dấu câu (dấu phẩy thành ';', dấu chấm thành ':', '-' hay '_'): "
        "dịch theo nghĩa đúng và dùng dấu câu chuẩn trong bản dịch.",
        "Không thêm giải thích. Không gộp hay tách đoạn. Đoạn đã ở ngôn ngữ đích thì giữ nguyên.",
        'Trả về JSON đúng dạng {"translations":[{"id":"p1","text":"..."}]} với đủ mọi id.',
    ]
    if source:
        rules.insert(1, f"Ngôn ngữ nguồn (ước lượng): {LANG_NAMES.get(source, source)}.")
    if glossary:
        rules.append("Bảng thuật ngữ bắt buộc: " + "; ".join(f"{k} → {v}" for k, v in list(glossary.items())[:60]))
    if preserve:
        rules.append("Không dịch các thuật ngữ: " + ", ".join(list(preserve)[:60]))
    payload = {"paragraphs": [{"id": p["id"], "text": p["text"]} for p in paras]}
    import json

    msgs = [{"role": "system", "content": "\n".join(rules)},
            {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}]
    chars = sum(len(p["text"]) for p in paras)
    try:
        # _chat_one: gọi đúng model đã kiểm tra là cục bộ, không đi qua danh sách model dự phòng
        text = llm._chat_one(model, msgs, fmt="json", temperature=0.1, num_predict=min(8192, 256 + chars * 4),
                             num_ctx=_resident_ctx(model), timeout=timeout, name="screen-translator")
        data = llm.parse_json_loose(text)
    except llm.LLMError as e:
        raise TranslatorError("translate_failed", f"AI dịch cục bộ chưa trả lời được: {e}") from None
    except ValueError:
        raise TranslatorError("translate_failed", "AI dịch trả về dữ liệu không hợp lệ.") from None
    out = {}
    for item in (data or {}).get("translations") or []:
        if isinstance(item, dict) and isinstance(item.get("id"), str) and isinstance(item.get("text"), str):
            out[item["id"]] = item["text"].strip()
    return out, model


def run_pipeline(data: bytes, target: str, *, settings=None, on_state=None, should_abort=None, deadline=None):
    """Toàn bộ đường xử lý cho một ảnh. on_state(state) báo tiến độ; should_abort() → huỷ giữa các bước."""
    settings = settings or {}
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
    blocks = ocr(arr, scale, should_abort=should_abort)
    m["ocrMs"] = round((time.perf_counter() - t) * 1000)

    step("LANGUAGE_DETECTION")
    full = "\n".join(b["text"] for b in blocks)
    source = detect_language(full)
    paras = group_paragraphs(blocks)

    result = {"imageWidth": img.width, "imageHeight": img.height, "sourceLanguage": source, "targetLanguage": target,
              "originalBlocks": blocks, "paragraphs": [], "warnings": [], "ocrEngine": f"easyocr vi+en ({ocr_device()})"}
    if not blocks:
        m["translationMs"] = 0
        result["warnings"].append("Không tìm thấy chữ trong vùng đã chọn.")
    elif source == target:
        m["translationMs"] = 0
        result["warnings"].append(f"Chữ đã ở {LANG_NAMES.get(target, target)}, không cần dịch.")
        result["paragraphs"] = [{**p, "translatedText": p["text"], "status": "same_language"} for p in paras]
    else:
        step("TRANSLATING")
        t = time.perf_counter()
        remaining = max(10, int(deadline - time.monotonic())) if deadline else 120
        tr, model = translate_paragraphs(paras, target, source=source, glossary=settings.get("glossary"),
                                         preserve=settings.get("preserve_terms"), timeout=remaining)
        m["translationMs"] = round((time.perf_counter() - t) * 1000)
        result["translationModel"] = model
        step("RESULT_MAPPING")
        for p in paras:
            if p["id"] in tr and tr[p["id"]]:
                lost = missing_tokens(p["text"], tr[p["id"]])
                result["paragraphs"].append({**p, "translatedText": tr[p["id"]], "status": "ok", "missingTokens": lost})
                if lost:
                    result["warnings"].append(f"Đoạn {p['id']}: bản dịch thiếu {', '.join(lost[:5])}.")
            else:
                result["paragraphs"].append({**p, "translatedText": None, "status": "not_translated"})
                result["warnings"].append(f"Đoạn {p['id']} chưa được AI dịch (hiển thị chữ gốc).")
    m["totalMs"] = round((time.perf_counter() - t0) * 1000)
    result["processingMetrics"] = m
    return result
