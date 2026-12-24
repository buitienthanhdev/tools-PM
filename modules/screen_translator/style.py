"""Phân tích định dạng chữ từ ảnh (thị giác máy tính thuần, không model): cỡ, màu chữ/nền, đậm, nghiêng, gạch chân,
họ phông (có chân / không chân), ký hiệu đầu dòng, canh lề và thụt lề.

Kết quả là ước lượng: họ phông chỉ phân được serif (→ Times New Roman) và sans (→ Arial); tên phông chính xác
không đọc được từ ảnh. Ngưỡng đã chỉnh trên Arial/Arial Bold/Arial Italic/Times New Roman ở 14–40px.
Chữ nghiêng nhận họ phông bằng cách vẽ lại chính dòng chữ OCR bằng Times Italic / Arial Italic rồi so hình.
"""

import os
import re

import numpy as np

MARKER_RE = re.compile(r"^\s*([•·▪●○◦■□►▸✓✔\-–—+*]|\(?\d{1,3}[.)]|[a-zA-Z][.)])\s+")
FONT_STACK = {"serif": "'Times New Roman', Times, serif", "sans": "Arial, 'Segoe UI', Helvetica, sans-serif"}


def split_marker(text):
    """'• Cài đặt' → ('•', 'Cài đặt'). Không có ký hiệu → ('', text)."""
    m = MARKER_RE.match(text)
    if not m:
        return "", text
    return m.group(1), text[m.end():]


def _hex(rgb):
    return "#%02x%02x%02x" % tuple(int(v) for v in rgb)


def _ink_mask(gray):
    """Otsu; chữ là phần thiểu số (đảo cho nền tối). → mask uint8 0/1."""
    import cv2

    _, th = cv2.threshold(gray, 0, 1, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    if th.mean() > 0.5:  # đa số là 1 → 1 là nền
        th = 1 - th
    return th.astype(np.uint8)


def _runs(v):
    d = np.diff(np.concatenate([[0], v.astype(np.int8), [0]]))
    return np.nonzero(d == -1)[0] - np.nonzero(d == 1)[0]


def _deshear(ink, a):
    """Xén ngược góc nghiêng a (độ): chữ nghiêng đứng thẳng lại."""
    import cv2

    h, w = ink.shape
    k = np.tan(np.radians(a))
    m = np.float32([[1, k, -k * h / 2], [0, 1, 0]])
    return cv2.warpAffine(ink, m, (w, h), flags=cv2.INTER_NEAREST)


def _foot_ratio(body, stroke):
    """Chân chữ (serif): ở đáy dải x-height, các đoạn nét ngang dài hơn hẳn độ dày nét."""
    prof = body.sum(1)
    band = np.nonzero(prof > prof.max() * 0.5)[0]
    b1 = int(band.max())
    foot = [_runs(r) for r in body[max(0, b1 - 1):b1 + 1]]
    foot = np.concatenate(foot) if foot else np.array([])
    return float(np.median(foot)) / max(stroke, 1e-3) if foot.size else 0.0


def _italic_angle(ink):
    """Góc nghiêng (độ) làm hình chiếu dọc sắc nhất: chữ nghiêng thẳng lại khi bị xén ngược đúng góc."""
    best, best_a = -1.0, 0
    for a in range(0, 21, 2):
        sh = _deshear(ink, a)
        score = float((sh.sum(0).astype(np.float64) ** 2).sum())
        if score > best * 1.02:  # ưu tiên góc nhỏ khi ngang nhau
            best, best_a = score, a
    return best_a


_FONT_DIR = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")
# Phông nghiêng mẫu cho từng họ (thường, đậm): so với nhiều phông để Segoe/Calibri/Verdana nghiêng không bị nhận nhầm
# thành Times chỉ vì khác Arial
_ITALIC_FONTS = {
    "sans": [("ariali.ttf", "arialbi.ttf"), ("segoeuii.ttf", "segoeuiz.ttf"), ("calibrii.ttf", "calibriz.ttf"),
             ("verdanai.ttf", "verdanaz.ttf")],
    "serif": [("timesi.ttf", "timesbi.ttf"), ("georgiai.ttf", "georgiaz.ttf"), ("cambriai.ttf", "cambriaz.ttf")],
}


def _render_mask(text, fname, h, w):
    """Vẽ dòng chữ bằng phông fname, xén sát nét rồi co về đúng khung h×w của dòng trong ảnh. None nếu thiếu phông."""
    import cv2
    from PIL import Image, ImageDraw, ImageFont

    path = os.path.join(_FONT_DIR, fname)
    if not os.path.exists(path):
        return None
    font = ImageFont.truetype(path, 64)
    l, t, r, b = font.getbbox(text)
    im = Image.new("L", (r - l + 20, b - t + 20), 0)
    ImageDraw.Draw(im).text((10 - l, 10 - t), text, font=font, fill=255)
    a = np.array(im) > 127
    ys, xs = np.nonzero(a)
    if not len(ys):
        return None
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(np.float32)
    return cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)


def _serif_by_render(ink, text, bold):
    """So ảnh dòng chữ nghiêng với chính dòng đó vẽ bằng Times Italic và Arial Italic (cùng khung, làm mờ nhẹ cho
    chịu lệch vài pixel); hệ số tương quan cao hơn → họ phông đó."""
    import cv2

    text = split_marker(text.strip())[1] or text.strip()
    h, w = ink.shape
    if len(text) < 4 or h < 8 or w < 20:
        return False
    sig = max(1.0, h / 18)
    src = cv2.GaussianBlur(ink.astype(np.float32), (0, 0), sig).ravel()
    src -= src.mean()
    score = {}
    for fam, files in _ITALIC_FONTS.items():
        best = None
        for pair in files:
            m = _render_mask(text, pair[1 if bold else 0], h, w)
            if m is None:  # máy thiếu phông này: bỏ qua
                continue
            v = cv2.GaussianBlur(m, (0, 0), sig).ravel()
            v -= v.mean()
            s = float(src @ v / (np.linalg.norm(src) * np.linalg.norm(v) + 1e-6))
            best = s if best is None else max(best, s)
        if best is None:
            return False
        score[fam] = best
    return score["serif"] > score["sans"] + 0.01


def analyze_line(img, box, scale=1.0, text=None):
    """img: mảng RGB (ảnh đã phóng), box: [x, y, w, h] theo toạ độ ảnh đó; text: chữ OCR của dòng (dùng để nhận
    phông chữ nghiêng). → dict định dạng của dòng."""
    import cv2

    x, y, w, h = [int(v) for v in box]
    H, W = img.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    crop = img[y0:y1, x0:x1]
    if crop.size and 6 <= y1 - y0 < 40:  # chữ nhỏ: phóng 2× để đo nét/chân chữ (ngưỡng chỉnh ở độ phân giải này)
        win = img[y0:min(H, y1 + max(3, h // 5)), x0:x1]
        big = cv2.resize(win, (win.shape[1] * 2, win.shape[0] * 2), interpolation=cv2.INTER_LANCZOS4)
        return analyze_line(big, [0, 0, (x1 - x0) * 2, (y1 - y0) * 2], scale * 2, text)
    if crop.size == 0 or h < 6 or w < 6:
        return {"size": max(8, round(h / scale * 0.8))}
    gray = cv2.cvtColor(crop, cv2.COLOR_RGB2GRAY)
    ink = _ink_mask(gray)
    ys, xs = np.nonzero(ink)
    if len(ys) < 10:
        return {"size": max(8, round(h / scale * 0.8))}
    # Khung sát nét chữ (bỏ lề trắng của bộ dò)
    ty0, ty1, tx0, tx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    ink_t = ink[ty0:ty1, tx0:tx1]
    bg = np.median(crop[ink == 0], axis=0) if (ink == 0).any() else np.array([255, 255, 255])
    # Màu chữ: chỉ lấy nửa điểm mực xa nền nhất (bỏ viền khử răng cưa pha màu nền)
    dist = np.abs(crop.astype(np.int16) - bg.astype(np.int16)).sum(2)
    core = (ink == 1) & (dist >= np.percentile(dist[ink == 1], 50))
    color = np.median(crop[core], axis=0)

    # Gạch chân: một hàng gần đáy (hoặc ngay dưới khung) có nét liền ≥ 70% bề ngang chữ
    below = img[y1:min(H, y1 + max(3, h // 5)), x0:x1]
    rows = [ink_t[-max(2, (ty1 - ty0) // 6):]]
    if below.size:
        rows.append(_ink_mask(np.vstack([gray, cv2.cvtColor(below, cv2.COLOR_RGB2GRAY)]))[gray.shape[0]:, tx0:tx1])
    underline = False
    for blk in rows:
        for r in blk:
            if r.size and r.mean() >= 0.7:
                underline = True
                break
    ink_body = ink_t
    if underline:  # bỏ hàng gạch chân trước khi đo nét
        keep = ink_t.mean(1) < 0.7
        ink_body = ink_t[keep] if keep.any() else ink_t

    ys2 = np.nonzero(ink_body.any(1))[0]
    if ys2.size:
        ink_body = ink_body[ys2.min():ys2.max() + 1]
    bh = ink_body.shape[0]
    # Độ dày nét = 2 × diện tích / chu vi (dưới pixel, ổn định hơn distance transform ở chữ nhỏ)
    cs, _ = cv2.findContours(ink_body, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    per = sum(cv2.arcLength(c, True) for c in cs)
    stroke = 2 * float(ink_body.sum()) / max(per, 1.0)
    # Dải x-height (các hàng dày mực) ổn định hơn chiều cao dòng: dòng toàn chữ thường không có nét lên/xuống
    prof = ink_body.sum(1)
    band = np.nonzero(prof > prof.max() * 0.5)[0]
    b1 = int(band.max())
    xh = max(1, b1 - int(band.min()) + 1)
    bold_ratio = stroke / xh
    foot_ratio = _foot_ratio(ink_body, stroke)
    italic = _italic_angle(ink_body) >= 8
    # Cỡ phông: chiều cao từ đỉnh chữ hoa tới đuôi g,p ≈ 0.95 cỡ; dòng thiếu nét lên/xuống thì suy từ x-height
    size = round((bh * 1.05 if bh >= xh * 1.5 else xh * 1.9) / scale)
    bold = bold_ratio >= (0.207 if size < 17 else 0.195)
    if italic:
        # Chữ nghiêng: chân chữ Times Italic chỉ là nét móc nhỏ, đo "chân" không phân biệt được với Arial Italic
        # → vẽ lại đúng dòng chữ OCR đọc được bằng hai phông rồi so hình với ảnh, phông nào giống hơn thì chọn
        serif = _serif_by_render(ink_body, text, bold) if text else False
    else:
        serif = foot_ratio >= 1.9 and size >= 16  # chữ nhỏ hơn: răng cưa làm giả chân chữ
    return {
        "size": max(8, size), "color": _hex(color), "bg": _hex(bg),
        "bold": bool(bold), "italic": bool(italic), "underline": underline,
        "font": "serif" if serif else "sans", "_bh": round(bh / scale, 1), "_stroke": round(bold_ratio, 3), "_foot": round(foot_ratio, 2),
    }


def paragraph_style(lines, all_left, region_w, scale=1.0):
    """Gộp định dạng các dòng của một đoạn. lines: [{text, box(ảnh gốc), style}]; all_left: lề trái nhỏ nhất
    của mọi đoạn (để tính thụt lề); region_w: bề ngang ảnh gốc."""
    sts = [ln["style"] for ln in lines]

    def most(key):
        v = [s.get(key, False) for s in sts]
        return sum(1 for b in v if b) * 2 > len(v)

    sizes = sorted(s.get("size", 14) for s in sts)
    fonts = [s.get("font", "sans") for s in sts]
    lefts = [ln["box"][0] for ln in lines]
    cents = [ln["box"][0] + ln["box"][2] / 2 for ln in lines]
    left = min(lefts)
    align = "left"
    if len(lines) >= 2 and max(lefts) - min(lefts) > 8 and max(cents) - min(cents) < 8:
        align = "center"
    elif len(lines) == 1 and region_w > 200 and left - all_left > region_w * 0.15 \
            and abs(cents[0] - region_w / 2) < region_w * 0.05:
        align = "center"
    marker, _ = split_marker(lines[0]["text"])
    indent = max(0, round(left - all_left))  # lệch vài px do bộ dò khung không phải thụt lề
    return {
        "size": sizes[len(sizes) // 2], "color": sts[0].get("color", "#000000"), "bg": sts[0].get("bg", "#ffffff"),
        "bold": most("bold"), "italic": most("italic"), "underline": most("underline"),
        "font": max(set(fonts), key=fonts.count), "align": align, "marker": marker,
        "indent": indent if align == "left" and indent >= sizes[len(sizes) // 2] * 0.8 else 0,
    }
