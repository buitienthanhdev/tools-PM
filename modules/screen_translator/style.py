"""Phân tích định dạng chữ từ ảnh (thị giác máy tính thuần, không model): cỡ, màu chữ/nền, đậm, nghiêng, gạch chân,
họ phông (có chân / không chân), ký hiệu đầu dòng, canh lề và thụt lề.

Kết quả là ước lượng: họ phông chỉ phân được serif (→ Times New Roman) và sans (→ Arial); tên phông chính xác
không đọc được từ ảnh. Ngưỡng đã chỉnh trên Arial/Arial Bold/Arial Italic/Times New Roman ở 14–40px.
Chữ nghiêng nhận họ phông bằng cách vẽ lại chính dòng chữ OCR bằng Times Italic / Arial Italic rồi so hình.
"""

import re

import numpy as np

MARKER_RE = re.compile(r"^\s*([•·▪●○◦■□►▸✓✔]|[\-–—+*](?=\s)|\(?\d{1,3}[.)](?=\s)|[a-zA-Z][.)](?=\s))\s*")  # ký hiệu chấm tròn: OCR hay dính liền chữ ("•Open")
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


_font_cache = {}
LATIN_RE = re.compile(r"[A-Za-zÀ-ɏḀ-ỿ]")


def _font_obj(path, size=48):
    from PIL import ImageFont

    key = (path, size)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(path, size)
    return _font_cache[key]


def _render_tight(text, path, size=48):
    """Vẽ dòng chữ bằng phông path (48px), xén sát nét. → mảng float 0..1 hoặc None."""
    from PIL import Image, ImageDraw

    font = _font_obj(path, size)
    l, t, r, b = font.getbbox(text)
    if r - l < 2 or b - t < 2:
        return None
    im = Image.new("L", (r - l + 8, b - t + 8), 0)
    ImageDraw.Draw(im).text((4 - l, 4 - t), text, font=font, fill=255)
    a = np.asarray(im, dtype=np.float32) / 255.0
    ys, xs = np.nonzero(a > 0.5)
    if not len(ys):
        return None
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def _word_cols(ink, n):
    """Chia dòng mực thành n từ theo n-1 khe trống rộng nhất giữa các cột. → [(x0, x1)] hoặc None nếu không đủ khe."""
    col = ink.any(0)
    gaps, x = [], 0
    W = len(col)
    while x < W:
        if not col[x]:
            s = x
            while x < W and not col[x]:
                x += 1
            if s > 0 and x < W:
                gaps.append((x - s, s, x))
        else:
            x += 1
    if n <= 1:
        return [(0, W)]
    if len(gaps) < n - 1:
        return None
    cut = sorted(sorted(gaps, reverse=True)[:n - 1], key=lambda g: g[1])
    edges, x0 = [], 0
    for _, s, e in cut:
        edges.append((x0, s))
        x0 = e
    edges.append((x0, W))
    return edges


def _blurz(a, sig):
    import cv2

    v = cv2.GaussianBlur(a.astype(np.float32), (0, 0), sig).ravel()
    v -= v.mean()
    return v / (np.linalg.norm(v) + 1e-6)


def _shape_score(src_ink, r, sig):
    """Tương quan hình (co bản vẽ về khung ảnh gốc) trừ phạt lệch tỉ lệ rộng/cao."""
    import cv2

    h, w = src_ink.shape
    if r is None or h < 2 or w < 2:
        return None
    aspect = (r.shape[1] / r.shape[0]) / (w / h)
    m = cv2.resize(r, (w, h), interpolation=cv2.INTER_AREA)
    return float(_blurz(src_ink, sig) @ _blurz(m, sig)) - ASPECT_W * abs(np.log(aspect))


def _rows_tight(a):
    ys = np.nonzero(a.any(1))[0]
    return a[ys.min():ys.max() + 1] if ys.size else a


def match_font(ink, text, bold, italic, prefer=None, only=None):
    """Nhận tên phông: vẽ lại chính dòng chữ OCR bằng từng phông đã cài (đúng kiểu đậm/nghiêng), so với ảnh dòng chữ.
    Điểm = tương quan hình (đã co về cùng khung, làm mờ nhẹ cho chịu lệch vài pixel) trừ phạt lệch tỉ lệ rộng/cao
    (bề rộng chữ là dấu hiệu mạnh nhất phân biệt Arial/Segoe/Verdana…); so cả dòng và từng từ, lấy điểm cao hơn.
    Đo trên 87 phông (18 Windows + 69 Google Fonts) × thường/đậm/nghiêng: đúng tên 12px 54%, 16px 85%, 24px 90%, 32px 96%
    (chỉ 18 phông Windows: 92.6%). Vòng loại nhanh chọn TOP_K phông rồi mới so kỹ.
    → (tên, họ, điểm, điểm phông thứ hai, chiều cao dòng / cỡ chữ của phông đó) hoặc None."""
    from . import fonts

    if prefer and prefer[0]:  # (tên phông, điểm đủ nhận): phông đã gặp ở dòng khác trong cùng ảnh: khớp chắc thì khỏi so cả danh mục (~0.2 giây mỗi dòng)
        m = match_font(ink, text, bold, italic, only=prefer[0])
        if m and m[2] >= prefer[1]:
            return m
    text = text.strip()  # giữ cả ký hiệu đầu dòng: nét của nó cũng nằm trong ảnh dòng
    h, w = ink.shape
    letters = [c for c in text if c.isalpha()]
    if len(text) < 4 or h < 8 or w < 20 or len(letters) < 3 or \
            sum(1 for c in letters if not LATIN_RE.match(c)) > len(letters) * 0.4:
        return None  # chữ Hán/Nhật/Hàn/Thái: danh mục chỉ có phông Latin
    sig = max(1.0, h / SIG_DIV)
    # So thêm từng từ riêng rồi lấy điểm cao hơn: ở cỡ nhỏ giãn chữ/hinting làm cả dòng trôi lệch dần, so theo từ thì không
    words = text.split()
    cols = _word_cols(ink, len(words)) if len(words) > 1 else None
    segs = [(wd, _rows_tight(ink[:, a:b])) for wd, (a, b) in zip(words, cols)] if cols else []
    # Vòng loại nhanh: cả dòng, vẽ cỡ nhỏ, chỉ độ đậm đo được; chỉ TOP_K phông dẫn đầu vào vòng so kỹ bên dưới
    pre = []
    for name, fam in fonts.installed():
        if only is not None and name not in only:
            continue
        p = fonts.file_for(name, bold, italic)
        s = _shape_score(ink, _render_tight(text, p, PRE_SIZE), sig) if p else None
        if s is not None:
            pre.append((s, name, fam))
    pre.sort(reverse=True)
    scores = []
    for _, name, fam in pre[:TOP_K]:
        best = None
        # thử cả bản thường lẫn bản đậm: đo đậm bằng độ dày nét dễ sai ở phông nét mảnh/dày tự nhiên (Verdana, Tahoma…)
        for b in ((bold, not bold) if BOTH_WEIGHTS else (bold,)):
            p = fonts.file_for(name, b, italic)
            r = _render_tight(text, p) if p else None
            s = _shape_score(ink, r, sig)
            if s is None:
                continue
            if segs:
                tot = ws = 0.0
                for wd, seg in segs:
                    ss = _shape_score(seg, _render_tight(wd, p), max(1.0, seg.shape[0] / SIG_DIV))
                    if ss is not None:
                        tot += ss * seg.shape[1]
                        ws += seg.shape[1]
                if ws:
                    s = max(s, tot / ws)
            s -= WEIGHT_PEN if b != bold else 0
            if best is None or s > best[0]:
                best = (s, r.shape[0] / 48.0)  # chiều cao dòng vẽ ở cỡ 48 / 48 → suy ra cỡ chữ thật
        if best is not None:
            scores.append((best[0], name, fam, best[1]))
    if not scores:
        return None
    scores.sort(reverse=True)
    top = scores[0]
    return top[1], top[2], top[0], scores[1][0] if len(scores) > 1 else -1.0, top[3]


PRE_SIZE = 48  # cỡ vẽ ở vòng loại (24 nhanh hơn nhưng loại nhầm phông đúng)
TOP_K = 15  # số phông vào vòng so kỹ (cả dòng + từng từ, cả thường lẫn đậm)
ASPECT_W = 0.5  # trọng số phạt lệch tỉ lệ rộng/cao (chỉnh trên ảnh mẫu, xem tests)
SIG_DIV = 28  # độ mờ khi so hình = chiều cao dòng / SIG_DIV
BOTH_WEIGHTS = True
WEIGHT_PEN = 0.02  # phạt nhẹ khi khớp bằng độ đậm khác với độ đậm đo được
MATCH_SURE = 0.9  # từ ngưỡng này coi như đúng phông (phông khác cùng loại chỉ tới ~0.86)
MATCH_MIN = 0.55  # dưới ngưỡng này coi như không nhận được (ảnh nhoè, OCR sai nhiều) → dùng ước lượng có chân/không chân

def analyze_line(img, box, scale=1.0, text=None, prefer=None):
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
        return analyze_line(big, [0, 0, (x1 - x0) * 2, (y1 - y0) * 2], scale * 2, text, prefer)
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

    # Gạch chân: một hàng gần đáy (hoặc ngay dưới khung) có mực ≥ 70% bề ngang chữ, trong đó một vạch liền ≥ nửa bề ngang
    # (đáy chữ HOA có viền cũng dày mực nhưng đứt theo từng chữ) và mỏng (mép ô màu/nút thì dày tới hết khung)
    below = img[y1:min(H, y1 + max(3, h // 5)), x0:x1]
    foot = ink[:, tx0:tx1]
    if below.size:
        foot = _ink_mask(np.vstack([gray, cv2.cvtColor(below, cv2.COLOR_RGB2GRAY)]))[:, tx0:tx1]
    foot = foot[ty1 - max(2, (ty1 - ty0) // 6):]
    thin = max(2, (ty1 - ty0) // 8)

    def is_line(r):
        return r.size and r.mean() >= 0.7 and _runs(r).max() >= r.size * 0.5

    marks = np.array([is_line(r) for r in foot], dtype=np.int8)
    if below.size and marks[-1]:  # còn dày tới hàng cuối: mép ô màu, không phải vạch
        marks[len(marks) - 1 - int(np.argmin(marks[::-1])) if not marks.all() else 0:] = 0
    underline = bool(marks.any()) and _runs(marks).max() <= thin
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
    # Ước lượng họ phông khi không nhận được tên (chữ nhỏ hơn 16px: răng cưa làm giả chân chữ; chữ nghiêng: không đo được)
    serif = foot_ratio >= 1.9 and size >= 16 and not italic
    m = match_font(ink_body, text, bold, italic, prefer) if text else None
    name = None
    if m and m[2] >= MATCH_MIN:
        name, fam = m[0], m[1]
        if m[4] > 0.2:  # cỡ chữ đúng theo phông đã nhận: không phụ thuộc dòng có nét lên/xuống hay không
            size = round(bh / m[4] / scale)
        serif = fam == "serif"
    out = {
        "size": max(8, size), "color": _hex(color), "bg": _hex(bg),
        "bold": bool(bold), "italic": bool(italic), "underline": underline,
        "font": "serif" if serif else "sans", "_bh": round(bh / scale, 1), "_stroke": round(bold_ratio, 3), "_foot": round(foot_ratio, 2),
    }
    if name:
        out["fontName"] = name
        out["_match"] = round(m[2], 3)
    return out


def outlined(img, box, scale, text, prefer=None):
    """Chữ có viền (phụ đề, ảnh bìa video): tách ruột chữ khỏi viền để đo đúng màu, phông, cỡ.
    → kiểu như analyze_line kèm "stroke" (màu viền), hoặc None nếu chữ không có viền."""
    import cv2

    x, y, w, h = (max(0, int(v)) for v in box)
    crop = img[y:y + h, x:x + w]
    if min(crop.shape[:2]) < 16:
        return None
    grey = cv2.cvtColor(crop, cv2.COLOR_RGB2GRAY)
    lo, hi = np.percentile(grey, (1, 99))
    if hi - lo < 90:
        return None
    v = (grey.astype(np.float32) - lo) / (hi - lo)
    edge = np.concatenate([crop[:2].reshape(-1, 3), crop[-2:].reshape(-1, 3), crop[:, :2].reshape(-1, 3), crop[:, -2:].reshape(-1, 3)])
    bg = np.median(edge, axis=0)
    for fill in (v > 0.88, v < 0.12):
        if not 0.05 < fill.mean() < 0.5:
            continue
        color = np.median(crop[fill], axis=0)
        near = cv2.dilate(fill.astype(np.uint8), np.ones((3, 3), np.uint8))
        far = cv2.dilate(near, np.ones((5, 5), np.uint8))
        ring = np.median(crop[(far > 0) & (near == 0)], axis=0)
        if min(np.abs(ring - bg).sum(), np.abs(ring - color).sum(), np.abs(color - bg).sum()) < 90:
            continue  # quanh ruột chữ là nền luôn → không có viền
        page = np.where(fill[..., None], 0, 255).astype(np.uint8).repeat(3, 2)
        st = analyze_line(page, [0, 0, page.shape[1], page.shape[0]], scale, text, prefer)
        return {**st, "color": _hex(color), "bg": _hex(bg), "stroke": _hex(ring), "underline": False}
    return None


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
    # Tên phông của đoạn: phông được nhận nhiều nhất (cộng điểm khớp, dòng dài/rõ nặng ký hơn)
    votes = {}
    for s in sts:
        if s.get("fontName"):
            votes[s["fontName"]] = votes.get(s["fontName"], 0) + s.get("_match", 0.5)
    font_name = max(votes, key=votes.get) if votes else None
    out = {
        "size": sizes[len(sizes) // 2], "color": sts[0].get("color", "#000000"), "bg": sts[0].get("bg", "#ffffff"),
        "bold": most("bold"), "italic": most("italic"), "underline": most("underline"),
        "font": max(set(fonts), key=fonts.count), "align": align, "marker": marker,
        "indent": indent if align == "left" and indent >= sizes[len(sizes) // 2] * 0.8 else 0,
    }
    if sts[0].get("stroke"):
        out["stroke"] = sts[0]["stroke"]
    if font_name:
        from . import fonts

        out["fontName"] = font_name
        out["font"] = "serif" if fonts.BY_NAME[font_name][0] == "serif" else "sans"
    return out
