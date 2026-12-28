"""
Lịch khung hình theo TIMESTAMP cho engine nâng fps. Thuần Python (không torch) → Hub dùng để lập kế hoạch, tiến trình GPU
dùng để chạy, và kiểm thử được không cần GPU. Mọi mốc thời gian là Fraction (giây) nên không tích luỹ sai số.

Chính sách: fps đầu ra = max(120, fps gốc).
- "cfr":  nguồn dưới 120 → lưới đều k/fps_ra; khung nằm giữa hai khung gốc được nội suy đúng tỉ lệ thời gian.
- "fill": nguồn fps biến thiên có đoạn trên 120 → giữ MỌI khung gốc đúng timestamp, chỉ chèn khung vào chỗ thưa hơn 1/120 s.
- "copy": nguồn đã đủ 120 → chép nguyên luồng hình. "encode": như copy nhưng phải mã hoá lại, vẫn đúng từng khung gốc.
"""

import math
import statistics
from fractions import Fraction

MIN_FPS = 120
STD_FPS = [Fraction(24000, 1001), Fraction(24), Fraction(25), Fraction(30000, 1001), Fraction(30), Fraction(48),
           Fraction(50), Fraction(60000, 1001), Fraction(60), Fraction(100), Fraction(120000, 1001), Fraction(120)]
GRID_TOL = 0.0012  # MKV/WebM làm tròn timestamp tới 1 ms


def std_fps(fps):
    """fps đo được → phân số chuẩn gần nhất (24 → 24, 23.976 → 24000/1001), sai số tối đa 0,2%."""
    best = min(STD_FPS, key=lambda f: abs(float(f) - fps))
    if abs(float(best) - fps) / fps <= 0.002:
        return best
    return Fraction(fps).limit_denominator(1001)


def cadence(pts, hints=()):
    """Nhịp thật của video từ timestamp mọi khung. Trả None nếu quá ít khung.
    grid: fps cố định mà các khung nằm đúng trên lưới (None = fps biến thiên); peak: fps cao nhất đo trên 9 khung liền nhau."""
    p = sorted(set(pts))
    n = len(p)
    if n < 3:
        return None
    span = p[-1] - p[0]
    gaps = [b - a for a, b in zip(p, p[1:])]
    median = statistics.median(gaps)
    avg = (n - 1) / span
    peak = max(8 / (p[i + 8] - p[i]) for i in range(n - 8)) if n > 8 else avg
    grid = None
    # Lưới đúng = fps mà hầu hết khung rơi vào đúng ô, mỗi ô một khung, thiếu ô không quá 5%. Không tin riêng avg/r_frame_rate.
    for f in dict.fromkeys([*(std_fps(h) for h in hints if h), std_fps(avg), std_fps(1 / median)]):
        ff = float(f)
        idx = [round((x - p[0]) * ff) for x in p]
        off = sum(1 for x, i in zip(p, idx) if abs(x - p[0] - i / ff) > GRID_TOL)
        if off <= max(1, n * 0.005) and n - len(set(idx)) <= max(1, n * 0.005) and n / (idx[-1] + 1) >= 0.95:
            grid = f
            break
    return {"frames": n, "span": span, "avg": avg, "median_gap": median, "max_gap": max(gaps), "jitter": statistics.pstdev(gaps), "peak": peak, "grid": grid}


def decide(fps, vfr, peak=None, max_gap=None, minimum=MIN_FPS):
    """Chọn chế độ theo chính sách fps tối thiểu. fps biến thiên: xét nhịp cục bộ, không chỉ fps trung bình."""
    if vfr and peak:
        if peak <= minimum * 1.02:
            return "cfr"
        return "copy" if max_gap * minimum <= 1.05 else "fill"
    return "copy" if fps >= minimum - 0.001 else "cfr"


class Scheduler:
    """Mốc thời gian đầu ra cho từng cặp khung gốc liền nhau, theo thứ tự tăng dần.
    pair() → [(t, alpha)]: alpha 0 = khung trước nguyên bản, 1 = khung sau nguyên bản, còn lại = nội suy tại alpha."""

    def __init__(self, mode, fps, nominal_gap, grid=None):
        self.mode, self.fps, self.grid = mode, Fraction(fps), grid and Fraction(grid)
        self.nominal = Fraction(nominal_gap)
        self.snap = 1 / self.fps / 10  # lệch dưới 1/10 khung đầu ra → dùng khung gốc, không nội suy vô ích
        self.k = 0

    def regular(self, t):
        """Bỏ sai số làm tròn của container: đưa timestamp về đúng lưới fps gốc nếu lệch không đáng kể."""
        if self.grid:
            g = Fraction(round(t * self.grid)) / self.grid
            if abs(g - t) <= GRID_TOL:
                return g
        return t

    def _steps(self, gap):
        return 1 if self.mode == "encode" else max(1, math.ceil(gap * self.fps - Fraction(1, 10)))

    def pair(self, t0, t1):
        # Khoảng trống dài (quay màn hình đứng yên, mất nhiều khung): giữ khung trước, chỉ nội suy trong một nhịp cuối —
        # nếu không, một chuyển động tức thời bị kéo thành cảnh biến hình nhiều giây.
        start = t1 - self.nominal if t1 - t0 > max(3 * self.nominal, Fraction(1, 10)) else t0

        def alpha(t):
            if t - start < self.snap:
                return Fraction(0)
            return Fraction(1) if t1 - t < self.snap else (t - start) / (t1 - start)

        if self.mode != "cfr":
            n = self._steps(t1 - t0)
            ts = [t0 + (t1 - t0) * j / n for j in range(n)]
            return [(t, alpha(t) if j else Fraction(0)) for j, t in enumerate(ts)]
        out = []
        while Fraction(self.k) / self.fps < t1:
            t = Fraction(self.k) / self.fps
            out.append((t, alpha(t)))
            self.k += 1
        return out

    def tail(self, t_last, duration):
        """Sau khung gốc cuối không còn gì để nội suy → giữ khung cuối cho đủ thời lượng gốc."""
        if self.mode != "cfr":
            n = self._steps(duration - t_last)
            return [t_last + (duration - t_last) * j / n for j in range(n)]
        out = []
        while self.k < round(duration * self.fps):
            out.append(Fraction(self.k) / self.fps)
            self.k += 1
        return out


def is_cut(before, now, after, local):
    """Không nội suy giữa hai khung này? Đơn vị: chênh lệch màu 0–255 của ảnh thu nhỏ 64×36.
    before/now/after: cặp trước, cặp này, cặp sau (cùng vị trí điểm ảnh); local: cặp này, sau khi cho mỗi điểm tự tìm chỗ khớp
    nhất quanh nó. Máy lia nhanh cho now lớn nhưng local nhỏ; cắt cảnh và chớp sáng cho local lớn.
    Ngưỡng đo trên 4 phút phim thật (Tears of Steel, 79 lần cắt) và cảnh đua ngựa 12–30 fps — docs/video-workspace.md."""
    if now < 8:
        return False
    return local > 7 or (local > 3 and now > 2.5 * max(before or 0, after or 0))
