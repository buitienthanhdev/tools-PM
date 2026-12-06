"""Phân tích & chuẩn hoá 4 ảnh Front/Right/Back/Left (chạy trên Hub, CPU: numpy + Pillow + scipy).

Khoá góc nhìn theo camera rig của Pixal3D (đã kiểm bằng render lại mô hình):
  front = nhìn thẳng mặt trước;  right = camera bên phải người xem = thấy bên TRÁI của vật (vật quay mặt sang trái ảnh);
  back  = phía sau;               left  = camera bên trái người xem = thấy bên PHẢI của vật (quay mặt sang phải ảnh).
Giao diện gọi tên theo phía của VẬT (quy ước bản vẽ nhân vật, 右側面 = bên phải nhân vật): "Phải" = khoá left.

Mọi kiểm tra là phép đo có ngưỡng ghi rõ (THRESHOLDS); kết quả là cảnh báo, không tự sửa nội dung ảnh.

Chuẩn hoá (normalize_views): cắt theo khung bao alpha, đưa CHIỀU CAO vật ở cả 4 ảnh về cùng một giá trị
(xoay quanh trục đứng không đổi chiều cao → khử chênh lệch zoom giữa các ảnh), đặt tâm khung bao vào giữa ảnh
vuông, chọn tỉ lệ chung sao cho cạnh lớn nhất trong cả 4 góc chiếm FILL khung — giữ nguyên tỉ lệ dài/rộng.
"""

import hashlib
import io

import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage

VIEWS = ("front", "right", "back", "left")
# Góc chéo tuỳ chọn (ảnh thật 45°). Khoá = camera nội bộ; nhãn theo PHÍA CỦA VẬT như 4 góc chính
# (camera nội bộ "right" thấy bên TRÁI vật → "front_right" thấy trước + trái vật).
DIAGS = ("front_right", "back_right", "back_left", "front_left")
VIEW_LABELS = {"front": "Trước", "left": "Phải (bên phải vật)", "back": "Sau", "right": "Trái (bên trái vật)",
               "front_right": "Chéo trước-trái", "back_right": "Chéo sau-trái",
               "back_left": "Chéo sau-phải", "front_left": "Chéo trước-phải"}
ALL_VIEWS = VIEWS + DIAGS
# Trái↔Phải (cho kiểm tra hướng tự động ở service)
LR_SWAP = {"right": "left", "left": "right", "front_right": "front_left", "front_left": "front_right",
           "back_right": "back_left", "back_left": "back_right"}
FORMATS = {"PNG", "JPEG", "WEBP"}
OUT_SIZE = 1024
FILL = 0.9  # cạnh lớn nhất chiếm 90% khung — vật chuẩn hoá trong khối [-0.5,0.5]³, rig nhìn thấy ±0.55 ở tâm
THRESHOLDS = {
    "min_side": 256,            # px — cạnh ngắn của ảnh gốc
    "min_object_px": 160,       # px — chiều cao vật sau tách nền
    "blur_laplacian_var": 40.0,  # phương sai Laplacian (ảnh xám 512px) dưới mức này → mờ
    "dup_mask_iou": 0.97,       # hai góc (không lật) có mặt nạ trùng ≥ 97% …
    "dup_color_mad": 6.0,       # … và chênh màu trung bình tuyệt đối < 6/255 trên vùng vật (128 px) → nghi trùng
    "width_rel_diff": 0.18,     # |w_front − w_back| / max (sau chuẩn hoá chiều cao)
    "mirror_iou": 0.55,         # IoU(front, lật ngang back) và IoU(right, lật ngang left)
    "color_delta_e": 22.0,
    "lr_swap_score": 0.05,      # điểm hướng Trái/Phải < −0.05 → tự đổi; |điểm| < 0.05 → không kết luận (vật gần đối xứng)      # ΔE giữa màu trung bình vùng vật của hai ảnh
    "clipped_share": 0.35,      # > 35% điểm ảnh CỦA VẬT cháy sáng/tối hoàn toàn
    "edge_touch": 0.02,         # vật chạm mép ảnh gốc (tỉ lệ cạnh có alpha)
    "fragments_share": 0.05,    # mảnh rời > 5% diện tích ngoài mảnh lớn nhất
}


def _issue(level, code, msg, view=None):
    d = {"level": level, "code": code, "msg": msg}
    if view:
        d["view"] = view
    return d


def read_image(data):
    """bytes → (PIL ảnh đã xoay theo EXIF, định dạng). ValueError nếu không đọc được."""
    try:
        with Image.open(io.BytesIO(data)) as im:
            im.verify()
        im = Image.open(io.BytesIO(data))
        fmt = im.format
        im.load()
    except Exception:
        raise ValueError("không đọc được ảnh (hỏng hoặc sai định dạng)") from None
    if fmt not in FORMATS:
        raise ValueError(f"định dạng {fmt} không hỗ trợ — chỉ PNG, JPG, WEBP")
    return ImageOps.exif_transpose(im), fmt


def has_alpha(im):
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        lo, _ = im.convert("RGBA").getchannel("A").getextrema()
        return lo < 250
    return False


def blur_score(im):
    g = np.asarray(im.convert("L").resize((512, max(1, round(512 * im.height / im.width)))), dtype=np.float32)
    lap = ndimage.laplace(g)
    return float(lap.var())


def _small(rgba):
    """128 px: (mặt nạ bool, RGB float) để so sánh trùng lặp."""
    im = rgba.resize((128, 128), Image.Resampling.BILINEAR)
    return np.asarray(im.getchannel("A")) >= 128, np.asarray(im.convert("RGB"), dtype=np.float32)


def _rgb_to_lab(rgb):
    c = rgb.astype(np.float64) / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]).T
    xyz /= np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def inspect_original(name, data):
    """Kiểm tra một ảnh gốc (trước tách nền). Trả (info, issues)."""
    im, fmt = read_image(data)
    info = {"view": name, "format": fmt, "width": im.width, "height": im.height, "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "hasAlpha": has_alpha(im)}
    issues = []
    if min(im.size) < THRESHOLDS["min_side"]:
        issues.append(_issue("error", "too_small", f"Ảnh quá nhỏ ({im.width}×{im.height}); cần cạnh ngắn ≥ {THRESHOLDS['min_side']} px", name))
    info["blur"] = round(blur_score(im), 1)
    if info["blur"] < THRESHOLDS["blur_laplacian_var"]:
        issues.append(_issue("warn", "blurry", f"Ảnh có vẻ mờ (độ nét {info['blur']} < {THRESHOLDS['blur_laplacian_var']})", name))
    if not info["hasAlpha"]:
        rgb = np.asarray(im.convert("RGB"), dtype=np.float32)
        border = np.concatenate([rgb[:4].reshape(-1, 3), rgb[-4:].reshape(-1, 3), rgb[:, :4].reshape(-1, 3), rgb[:, -4:].reshape(-1, 3)])
        info["borderStd"] = round(float(border.std(axis=0).mean()), 1)
        if info["borderStd"] > 40:
            issues.append(_issue("warn", "busy_background", "Nền phức tạp — tách nền có thể sót hoặc mất chi tiết", name))
    return im, info, issues


def clean_mask(original, rgba, hole_share=0.03, keep_share=0.02):
    """Làm sạch mặt nạ do BiRefNet tách: bỏ mảnh rời < keep_share mảnh lớn nhất (chữ, nhãn, đường kẻ trên bản vẽ)
    và lấp lỗ kín < hole_share diện tích vật (vd. tất/kính trắng trên nền trắng bị đục). Lỗ lớn (quai cốc, khe ghế) giữ nguyên.
    Màu lấy lại từ ảnh gốc. Trả (RGBA mới, thống kê)."""
    alpha = np.asarray(rgba.getchannel("A"))
    m = alpha >= 128
    labels, n = ndimage.label(m)
    if not n:
        return rgba, {"removedFragments": 0, "filledHolePx": 0}
    sizes = np.bincount(labels.ravel())[1:]
    keep_ids = np.nonzero(sizes >= sizes.max() * keep_share)[0] + 1
    keep = np.isin(labels, keep_ids)
    filled = ndimage.binary_fill_holes(keep)
    holes, nh = ndimage.label(filled & ~keep)
    add = np.zeros_like(keep)
    if nh:
        hs = np.bincount(holes.ravel())[1:]
        small = np.nonzero(hs < keep.sum() * hole_share)[0] + 1
        add = np.isin(holes, small)
    new_a = np.where(keep, alpha, 0)
    new_a = np.where(add, 255, new_a).astype(np.uint8)
    out = original.convert("RGB").copy()
    out.putalpha(Image.fromarray(new_a))
    return out, {"removedFragments": int(n - len(keep_ids)), "filledHolePx": int(add.sum())}


def inspect_cutout(name, rgba):
    """Kiểm tra mặt nạ sau tách nền. rgba: PIL RGBA cùng kích thước ảnh gốc."""
    a = np.asarray(rgba.getchannel("A")) >= 128
    info, issues = {}, []
    if not a.any():
        return {"empty": True}, [_issue("error", "no_object", "Không tách được vật thể khỏi nền", name)]
    ys, xs = np.nonzero(a)
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    info.update(bbox=[x0, y0, x1, y1], objectWidth=x1 - x0, objectHeight=y1 - y0, coverage=round(float(a.mean()), 4))
    lum = np.asarray(rgba.convert("L"), dtype=np.float32)[a]
    info["meanLuma"] = round(float(lum.mean()), 1)
    clipped = float(((lum <= 2) | (lum >= 253)).mean())
    info["clippedShare"] = round(clipped, 3)
    if clipped > THRESHOLDS["clipped_share"]:
        issues.append(_issue("warn", "exposure", f"{clipped:.0%} điểm ảnh của vật cháy sáng/tối hoàn toàn — mất chi tiết bề mặt", name))
    if y1 - y0 < THRESHOLDS["min_object_px"]:
        issues.append(_issue("error", "object_small", f"Vật thể quá nhỏ trong ảnh (cao {y1 - y0} px)", name))
    edge = max(a[0].mean(), a[-1].mean(), a[:, 0].mean(), a[:, -1].mean())
    if edge > THRESHOLDS["edge_touch"]:
        issues.append(_issue("warn", "cropped", "Vật thể chạm mép ảnh — có thể bị cắt mất một phần", name))
    labels, n = ndimage.label(a)
    if n > 1:
        sizes = np.bincount(labels.ravel())[1:]
        rest = 1 - sizes.max() / sizes.sum()
        info["fragments"] = int(n)
        if rest > THRESHOLDS["fragments_share"]:
            issues.append(_issue("warn", "fragmented", f"Mặt nạ gồm {n} mảnh rời ({rest:.0%} ngoài mảnh chính) — kiểm tra tách nền", name))
    return info, issues


def normalize_views(cutouts, size=OUT_SIZE, fill=FILL):
    """{view: PIL RGBA} → ({view: PIL RGBA size×size}, meta). Một tỉ lệ chung theo chiều cao vật."""
    crops = {}
    for name, rgba in cutouts.items():
        bbox = rgba.getchannel("A").point(lambda v: 255 if v >= 16 else 0).getbbox()
        crops[name] = rgba.crop(bbox) if bbox else rgba
    h_ref = float(np.median([c.height for c in crops.values()]))
    # Sau khi cùng chiều cao h_ref, cạnh lớn nhất trong 4 góc phải bằng fill*size
    widths = {n: c.width * h_ref / c.height for n, c in crops.items()}
    longest = max(h_ref, *widths.values())
    scale = fill * size / longest
    out, meta = {}, {"targetHeightPx": round(h_ref * scale, 1), "size": size, "fill": fill, "views": {}}
    for name, c in crops.items():
        s = h_ref * scale / c.height
        w, h = max(1, round(c.width * s)), max(1, round(c.height * s))
        resized = c.resize((w, h), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        canvas.alpha_composite(resized, ((size - w) // 2, (size - h) // 2))
        out[name] = canvas
        meta["views"][name] = {"scale": round(s, 4), "width": w, "height": h, "zoomFactor": round(c.height / h_ref, 3)}
    return out, meta


def _mask(rgba):
    return np.asarray(rgba.getchannel("A")) >= 128


def _iou(a, b):
    u = np.logical_or(a, b).sum()
    return float(np.logical_and(a, b).sum() / u) if u else 0.0


def cross_view_checks(normalized, originals_info, norm_meta):
    """Kiểm tra các ảnh (4 góc chính + góc chéo nếu có) đã chuẩn hoá có cùng một vật, cùng tư thế. Trả (metrics, issues)."""
    metrics, issues = {}, []
    masks = {n: _mask(im) for n, im in normalized.items()}
    widths = {n: int(m.any(0).sum()) for n, m in masks.items()}
    metrics["widthPx"] = widths
    for a, b in (("front", "back"), ("right", "left"), ("front_right", "back_left"), ("back_right", "front_left")):
        if a in masks and b in masks:
            rel = abs(widths[a] - widths[b]) / max(widths[a], widths[b], 1)
            iou = _iou(masks[a], masks[b][:, ::-1])
            metrics[f"{a}_{b}"] = {"widthRelDiff": round(rel, 3), "mirrorIoU": round(iou, 3)}
            if rel > THRESHOLDS["width_rel_diff"]:
                issues.append(_issue("warn", "width_mismatch",
                                     f"{VIEW_LABELS[a]} và {VIEW_LABELS[b]} lệch bề rộng {rel:.0%} (cùng chiều cao) — có thể khác vật, khác tư thế hoặc phối cảnh mạnh"))
            if iou < THRESHOLDS["mirror_iou"]:
                issues.append(_issue("warn", "silhouette_mismatch",
                                     f"Đường viền {VIEW_LABELS[a]} không khớp ảnh lật của {VIEW_LABELS[b]} (IoU {iou:.2f} < {THRESHOLDS['mirror_iou']}) — kiểm tra lại góc chụp/tư thế"))
    zooms = [v["zoomFactor"] for v in norm_meta["views"].values()]
    metrics["zoomSpread"] = round(max(zooms) / min(zooms), 3)
    if metrics["zoomSpread"] > 1.5:
        issues.append(_issue("info", "zoom_normalized", f"Các ảnh chụp ở độ phóng khác nhau tới {metrics['zoomSpread']}× — đã đưa về cùng chiều cao"))
    labs = {}
    for n, im in normalized.items():
        rgb = np.asarray(im.convert("RGB"))[masks[n]]
        if len(rgb):
            labs[n] = _rgb_to_lab(rgb[:: max(1, len(rgb) // 20000)]).mean(0)
    pairs = {}
    names = list(labs)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            pairs[f"{a}_{b}"] = round(float(np.linalg.norm(labs[a] - labs[b])), 1)
    metrics["meanColorDeltaE"] = pairs
    if pairs and max(pairs.values()) > THRESHOLDS["color_delta_e"]:
        worst = max(pairs, key=pairs.get)
        issues.append(_issue("warn", "color_mismatch", f"Màu trung bình lệch mạnh giữa {worst.replace('_', ' / ')} (ΔE {pairs[worst]}) — ánh sáng/cân bằng trắng khác nhau hoặc khác vật"))
    small = {n: _small(im) for n, im in normalized.items()}
    shas = {}
    for n, info in originals_info.items():
        if info.get("sha256") in shas:
            issues.append(_issue("error", "duplicate_file", f"{VIEW_LABELS[n]} là cùng một file với {VIEW_LABELS[shas[info['sha256']]]}"))
        shas.setdefault(info.get("sha256"), n)
    for i, a in enumerate(ALL_VIEWS):
        for b in ALL_VIEWS[i + 1:]:
            if a in small and b in small:
                (ma, ca), (mb, cb) = small[a], small[b]
                iou, both = _iou(ma, mb), ma & mb
                mad = float(np.abs(ca[both] - cb[both]).mean()) if both.any() else 255.0
                if (iou >= THRESHOLDS["dup_mask_iou"] and mad < THRESHOLDS["dup_color_mad"]
                        and not any(x["code"] == "duplicate_file" for x in issues)):
                    issues.append(_issue("warn", "duplicate_view", f"{VIEW_LABELS[a]} và {VIEW_LABELS[b]} gần như giống hệt (mặt nạ trùng {iou:.0%}, chênh màu {mad:.1f}/255) — có thể tải nhầm cùng một góc"))
    return metrics, issues


def _lab_hist(rgb, mask):
    x = rgb[mask]
    if not len(x):
        return np.zeros(6 * 8 * 8)
    lab = _rgb_to_lab(x[:: max(1, len(x) // 20000)])
    h, _ = np.histogramdd(lab, bins=(6, 8, 8), range=((0, 100), (-80, 80), (-80, 80)))
    return h.ravel() / max(h.sum(), 1)


def _hellinger(h1, h2):
    return float(np.sqrt(0.5 * ((np.sqrt(h1) - np.sqrt(h2)) ** 2).sum()))


def lr_orientation_score(cutouts, frac=0.35):
    """Ảnh cạnh có được gán đúng Trái/Phải không, dựa trên màu (không cần GPU).

    Ở ảnh cạnh, phần vật gần mặt trước phải giống màu ảnh Trước hơn ảnh Sau, và ngược lại. Camera nội bộ
    "right" (thấy bên trái vật) có mặt trước vật ở mép TRÁI ảnh; "left" có mặt trước ở mép PHẢI. Điểm > 0: khớp
    với cách gán hiện tại; < 0: nghi gán ngược; ≈ 0: không phân biệt được (vật có trước/sau giống nhau).
    Đo trên 1 ảnh nhân vật thật + 5 vật tổng hợp có ground truth: gán đúng luôn ≥ 0 (0.00 … +0.41), gán ngược ≤ 0."""
    arrays = {}
    for n in ("front", "back", "right", "left"):
        a = np.asarray(cutouts[n].convert("RGBA"))
        arrays[n] = (a[..., :3], a[..., 3] >= 128)
    F, B = _lab_hist(*arrays["front"]), _lab_hist(*arrays["back"])
    score = 0.0
    for name, front_edge_left in (("right", True), ("left", False)):
        rgb, m = arrays[name]
        cols = np.where(m.any(0))[0]
        if not len(cols):
            return 0.0
        x0, x1 = cols.min(), cols.max() + 1
        k = max(1, int((x1 - x0) * frac))
        left, right = m.copy(), m.copy()
        left[:, x0 + k:] = False
        right[:, :x1 - k] = False
        fe, be = (left, right) if front_edge_left else (right, left)
        hf, hb = _lab_hist(rgb, fe), _lab_hist(rgb, be)
        score += (_hellinger(hf, B) - _hellinger(hf, F)) + (_hellinger(hb, F) - _hellinger(hb, B))
    return round(score, 3)
