"""Dựng ảnh dịch kiểu Google Lens: xoá chữ gốc (mặt nạ nét chữ + phục hồi nền), rồi vẽ bản dịch vào đúng khung đoạn
với phông gần nhất (có chân/không chân, đậm/nghiêng/gạch chân theo đoạn và theo từng phần <b><i><u>), màu chữ và canh lề gốc.

Ảnh gốc không bị sửa: hàm nhận ảnh gốc, trả ảnh mới cùng kích thước. Toàn bộ chạy cục bộ (OpenCV + Pillow).
Phông: dùng đúng phông nhận được (style.fontName, xem fonts.py) nếu phông đó có đủ nét cho bản dịch, không thì họ phông. Giới hạn: nền ảnh chụp/hoa văn phức tạp chỉ phục hồi gần đúng
(cv2.inpaint); bản dịch dài hơn khung được ngắt dòng, co chữ tới 9px rồi mới cho tràn xuống dưới.
"""

import io
import os
import re
from html import unescape

import numpy as np

FONT_DIR = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")
# (họ, đậm, nghiêng) → tệp phông; thiếu tệp thì lùi về bản thường của họ đó rồi Arial
FONTS = {
    ("sans", False, False): "arial.ttf", ("sans", True, False): "arialbd.ttf",
    ("sans", False, True): "ariali.ttf", ("sans", True, True): "arialbi.ttf",
    ("serif", False, False): "times.ttf", ("serif", True, False): "timesbd.ttf",
    ("serif", False, True): "timesi.ttf", ("serif", True, True): "timesbi.ttf",
}
CJK_FONTS = {"zh": ("msyh.ttc", "msyhbd.ttc"), "ja": ("msgothic.ttc", "msgothic.ttc"),
             "ko": ("malgun.ttf", "malgunbd.ttf"), "th": ("LEELAWAD.TTF", "LEELAWAD.TTF")}
MIN_SIZE = 9
_TAG = re.compile(r"<(/?)([biu])>")
_cache = {}


def _font(family, bold, italic, size, lang=None):
    from PIL import ImageFont

    from . import fonts

    if lang in CJK_FONTS:
        name = CJK_FONTS[lang][1 if bold else 0]
    elif family in fonts.BY_NAME:  # tên phông nhận được từ ảnh (style.fontName)
        name = fonts.file_for(family, bold, italic)
    else:
        name = FONTS.get((family if family in ("sans", "serif") else "sans", bold, italic))
    key = (name, size)
    if key not in _cache:
        for cand in (name, FONTS[("sans", bold, False)], "arial.ttf"):
            try:
                _cache[key] = ImageFont.truetype(os.path.join(FONT_DIR, cand), size)
                break
            except OSError:
                continue
        else:
            _cache[key] = ImageFont.load_default()
    return _cache[key]


def _hex_rgb(h, default=(17, 17, 17)):
    try:
        h = h.lstrip("#")
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    except (AttributeError, ValueError):
        return default


# ── Xoá chữ gốc ───────────────────────────────────────────────
def text_mask(img_arr, boxes):
    """Mặt nạ các điểm ảnh nét chữ (kể cả viền khử răng cưa) trong các khung chữ. → uint8 0/255."""
    import cv2

    H, W = img_arr.shape[:2]
    gray = cv2.cvtColor(img_arr, cv2.COLOR_RGB2GRAY)
    mask = np.zeros((H, W), np.uint8)
    for b in boxes:
        pad = max(2, round(b["height"] * 0.12))
        x0, y0 = max(0, b["x"] - pad), max(0, b["y"] - pad)
        x1, y1 = min(W, b["x"] + b["width"] + pad), min(H, b["y"] + b["height"] + pad)
        if x1 - x0 < 3 or y1 - y0 < 3:
            continue
        g = gray[y0:y1, x0:x1]
        _, th = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        if (th > 0).mean() > 0.5:
            th = 255 - th
        k = max(1, round(b["height"] / 12))
        mask[y0:y1, x0:x1] |= cv2.dilate(th, np.ones((2 * k + 1, 2 * k + 1), np.uint8))
    return mask


def restore_background(img_arr, boxes, mask):
    """Nền đơn sắc trong khung → tô màu nền (sạch, không nhoè); nền phức tạp → cv2.inpaint (Telea).
    → (ảnh đã xoá chữ, số khung phải dùng inpaint)."""
    import cv2

    out = img_arr.copy()
    H, W = out.shape[:2]
    need = np.zeros_like(mask)
    complex_n = 0
    for b in boxes:
        pad = max(2, round(b["height"] * 0.12))
        x0, y0 = max(0, b["x"] - pad), max(0, b["y"] - pad)
        x1, y1 = min(W, b["x"] + b["width"] + pad), min(H, b["y"] + b["height"] + pad)
        m = mask[y0:y1, x0:x1] > 0
        region = out[y0:y1, x0:x1]
        bgpx = region[~m]
        if bgpx.size == 0:
            continue
        if bgpx.reshape(-1, 3).std(0).max() < 10:  # nền phẳng
            region[m] = np.median(bgpx.reshape(-1, 3), axis=0).astype(np.uint8)
        else:
            need[y0:y1, x0:x1] |= mask[y0:y1, x0:x1]
            complex_n += 1
    if need.any():
        out = cv2.inpaint(out, need, 5, cv2.INPAINT_TELEA)
    return out, complex_n


# ── Vẽ bản dịch ───────────────────────────────────────────────
def _runs(p):
    """Đoạn → [(từ, bold, italic, underline)] từ html bản dịch (đã lọc chỉ còn <b><i><u>) và kiểu của đoạn."""
    st = p.get("style") or {}
    src = p.get("html") or ""
    if not src:
        from .engine import html_escape

        src = html_escape(p.get("translatedText") or "")
    on, pos, words = set(), 0, []

    def add(seg):
        for w in re.split(r"(\s+)", unescape(seg)):
            if w and not w.isspace():
                words.append((w, bool(st.get("bold")) or "b" in on, bool(st.get("italic")) or "i" in on,
                              bool(st.get("underline")) or "u" in on, False))
            elif w:
                words.append((" ", False, False, False, True))

    for m in _TAG.finditer(src):
        add(src[pos:m.start()])
        (on.discard if m.group(1) else on.add)(m.group(2))
        pos = m.end()
    add(src[pos:])
    return words


def _layout(words, family, size, width, lang):
    """Ngắt dòng theo bề rộng. Chữ không dấu cách (Hán/Nhật) được ngắt theo từng ký tự."""
    lines, cur, cur_w = [], [], 0.0
    space = _font(family, False, False, size, lang).getlength(" ")
    pieces = []
    for w, b, i, u, is_space in words:
        if is_space:
            pieces.append(None)
        elif lang in ("zh", "ja") or re.search(r"[\u3040-\u30ff\u3400-\u9fff]", w):
            pieces.extend((ch, b, i, u) for ch in w)
        else:
            pieces.append((w, b, i, u))
    pending_space = False
    for pc in pieces:
        if pc is None:
            pending_space = bool(cur)
            continue
        w, b, i, u = pc
        f = _font(family, b, i, size, lang)
        ww = f.getlength(w)
        add = ww + (space if pending_space and cur else 0)
        if cur and cur_w + add > width:
            lines.append(cur)
            cur, cur_w = [], 0.0
            add = ww
        elif pending_space and cur:
            cur.append((" ", b, i, u, f, space))
        cur.append((w, b, i, u, f, ww))
        cur_w += add
        pending_space = False
    if cur:
        lines.append(cur)
    return lines


def _rtl_line(ln):
    """Dòng chữ Ả Rập → các mẩu theo thứ tự vẽ từ trái sang phải."""
    from .arabic import visual_order

    owner = [t for t in ln for _ in t[0]]
    out = []
    for i, ch in visual_order("".join(t[0] for t in ln)):
        _w, b, it, u, f, _ww = owner[i]
        if out and out[-1][1:5] == (b, it, u, f):
            ch = out.pop()[0] + ch
        out.append((ch, b, it, u, f, f.getlength(ch)))
    return out


def _fit(words, family, size, box_w, box_h, max_h, lang):
    """Cỡ lớn nhất ≤ cỡ gốc mà đoạn vừa khung; không vừa ở MIN_SIZE thì cho cao tới max_h."""
    s = max(MIN_SIZE, int(size))
    while True:
        lines = _layout(words, family, s, box_w, lang)
        lh = round(s * 1.25)
        # Một dòng vừa bề ngang thì giữ cỡ gốc: khung OCR của dòng không có nét lên/xuống (a, c, e…) thấp hơn
        # 1.25 × cỡ chữ, so theo chiều cao sẽ co chữ nhỏ hẳn so với dòng bên cạnh
        one_line = len(lines) == 1 and sum(t[5] for t in lines[0]) <= box_w * 1.02
        if one_line or len(lines) * lh <= box_h * 1.08 or s <= MIN_SIZE:
            return s, lines, lh, len(lines) * lh <= max_h
        s -= 1


def _room(clean, b):
    """Khoảng trống cùng màu nền ở hai bên khung (không đè lên nút, biểu tượng, ra khỏi ô màu). → (trái, phải) px,
    None nếu nền không phẳng."""
    y0, y1, x0, x1 = max(0, b["y"]), b["y"] + b["height"], max(0, b["x"]), b["x"] + b["width"]
    band = clean[y0:y1].astype(np.int16)
    inner = band[:, x0:x1].reshape(-1, 3)
    if not inner.size or inner.std(0).max() >= 14:
        return None
    other = (np.abs(band - np.median(inner, axis=0)).sum(2) > 90).any(0)
    left = other[:x0][::-1]
    right = other[x1:]
    return (int(left.argmax()) if left.any() else len(left)), (int(right.argmax()) if right.any() else len(right))


def render_translation(img, paragraphs, target=None):
    """img: PIL RGB (ảnh gốc, không bị sửa); paragraphs: kết quả run_pipeline (toạ độ ảnh gốc).
    → (PIL ảnh dịch, thông tin {masked, inpainted, overflow})."""
    from PIL import Image, ImageDraw

    from . import arabic, fonts

    arr = np.asarray(img.convert("RGB"))
    todo = [p for p in paragraphs if p.get("translatedText") and p.get("status") == "ok"]
    lang = target if target in CJK_FONTS else None
    boxes = [p["boundingBox"] for p in todo]
    line_boxes = [b for p in todo for b in (p.get("lineBoxes") or [p["boundingBox"]])]
    mask = text_mask(arr, line_boxes)
    clean, n_inpaint = restore_background(arr, line_boxes, mask)
    out = Image.fromarray(clean)
    draw = ImageDraw.Draw(out)
    W, H = out.size
    overflow = 0
    for idx, p in enumerate(todo):
        st = p.get("style") or {}
        b = p["boundingBox"]
        # Khoảng trống bên dưới tới đoạn kế tiếp: chỗ cho bản dịch dài hơn
        below = [q["y"] for q in boxes if q is not b and q["y"] >= b["y"] + b["height"] * 0.5
                 and min(q["x"] + q["width"], b["x"] + b["width"]) > max(q["x"], b["x"])]
        max_h = (min(below) if below else H) - b["y"]
        box_w = max(b["width"], 20)
        size = st.get("size") or max(10, round(b["height"] / max(1, len(p.get("blockIds") or [1])) * 0.8))
        words = _runs(p)
        rtl = any(arabic.ARABIC.search(w[0]) for w in words)
        if rtl:  # bản nghiêng của Arial, Times… không có chữ Ả Rập
            words = [(arabic.shape(w), wb, False, u, sp) for w, wb, _i, u, sp in words]
        family = st.get("font", "sans")
        fn = st.get("fontName")
        # vẽ bằng đúng phông gốc nếu phông đó có đủ nét cho bản dịch (vd Georgia không có chữ Việt → lùi về họ phông)
        if fn and all(fonts.covers(fn, wb, wi, w) for w, wb, wi, _u, sp in words if not sp):
            family = fn
        s, lines, lh, fits = _fit(words, family, size, box_w, b["height"], max_h, lang)
        if s < size * 0.85:  # bản dịch dài hơn hẳn: nới khung sang phải tới đoạn bên cạnh/mép ảnh trước khi co chữ
            right = [q["x"] for q in boxes if q is not b and q["x"] >= b["x"] + b["width"]
                     and min(q["y"] + q["height"], b["y"] + b["height"]) > max(q["y"], b["y"])]
            wide = (min(right) if right else W) - b["x"] - 6
            room = _room(clean, b)
            shift = 0
            if room:
                wide = min(wide, b["width"] + room[1] - 4)
                if st.get("align") == "center":  # nới đều hai bên để chữ vẫn nằm giữa
                    shift = max(0, min(room[0] - 4, wide - b["width"]))
                    wide = b["width"] + 2 * shift
            if wide > box_w * 1.15:
                b = {**b, "x": b["x"] - shift}
                box_w = wide
                s, lines, lh, fits = _fit(words, family, size, box_w, b["height"], max_h, lang)
        align = st.get("align")
        if rtl:
            lines = [_rtl_line(ln) for ln in lines]
            align = "center" if align == "center" else "right"
            box_w = max(b["width"], *(sum(t[5] for t in ln) for ln in lines))  # khung đã nới: chỉ lấy đủ dòng dài nhất
        overflow += 0 if fits else 1
        color = _hex_rgb(st.get("color"))
        stroke = {"stroke_width": max(1, round(s / 14)), "stroke_fill": _hex_rgb(st["stroke"])} if st.get("stroke") else {}
        y = b["y"] + max(0, (b["height"] - len(lines) * lh) // 2) if len(lines) == 1 else b["y"]
        for ln in lines:
            lw = sum(t[5] for t in ln)
            x = b["x"] + ((box_w - lw) / 2 if align == "center" else (box_w - lw) if align == "right" else 0)
            for w, bold, it, ul, f, ww in ln:
                draw.text((x, y + (lh - s * 1.15) / 2), w, font=f, fill=color, **stroke)
                if ul:
                    uy = y + lh * 0.9
                    draw.line([(x, uy), (x + ww, uy)], fill=color, width=max(1, s // 14))
                x += ww
            y += lh
            if y > H:
                break
    return out, {"masked": int((mask > 0).sum()), "inpaintedRegions": n_inpaint, "overflowParagraphs": overflow}


def to_png(img):
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=False)
    return buf.getvalue()
