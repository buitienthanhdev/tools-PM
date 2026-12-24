"""Máy chơi cờ caro: heuristic cửa sổ 5 ô + phát hiện đe doạ, theo đúng luật của phòng (caro.py).

Mức độ:
- easy:   thắng ngay nếu được, chặn nước thắng của người ~60% số lần, còn lại chọn ngẫu nhiên trong vài nước tốt.
- normal: thắng ngay, chặn nước thắng, tạo/chặn đe doạ kép (tứ mở, 4-3...), rồi chọn nước có điểm cao nhất.
- hard:   như normal, chặn đe doạ kép kỹ hơn (thử từng nước phòng thủ) và nhìn trước một nước của đối thủ.
"""

import random

from . import caro

LEVELS = ("easy", "normal", "hard")
LEVEL_NAMES = {"easy": "Dễ", "normal": "Vừa", "hard": "Khó"}
# Trọng số theo số quân của mình trong một cửa sổ 5 ô không có quân đối phương (tính cả quân sắp đặt)
W = (0, 1, 12, 160, 2600, 60000)


def _inside(n, x, y):
    return 0 <= x < n and 0 <= y < n


def candidates(board, n, radius=2):
    if not board:
        return [(n // 2, n // 2)]
    out = set()
    for x, y in board:
        for dx in range(-radius, radius + 1):
            for dy in range(-radius, radius + 1):
                q = (x + dx, y + dy)
                if _inside(n, *q) and q not in board:
                    out.add(q)
    return list(out)


def point_score(board, n, q, p):
    """Giá trị ô trống q với người p: tổng trọng số các cửa sổ 5 ô chứa q mà không có quân đối phương."""
    opp = caro.other(p)
    x, y = q
    total = 0
    for dx, dy in caro.DIRS:
        for s in range(-4, 1):
            cnt = 0
            for k in range(s, s + 5):
                c = (x + k * dx, y + k * dy)
                if not _inside(n, *c):
                    break
                v = board.get(c)
                if v == opp:
                    break
                if v == p:
                    cnt += 1
            else:
                total += W[cnt + 1]
    return total


def wins_at(board, n, rule, q, p):
    board[q] = p
    try:
        return caro.winning_line(board, n, rule, *q) is not None
    finally:
        del board[q]


def win_points(board, n, rule, p):
    """Các ô trống mà p đặt vào là thắng ngay (ô thắng luôn kề một quân của p)."""
    pts = set()
    for (x, y), v in list(board.items()):
        if v != p:
            continue
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (x + dx, y + dy)
                if q not in pts and _inside(n, *q) and q not in board and wins_at(board, n, rule, q, p):
                    pts.add(q)
    return pts


def threats_after(board, n, rule, q, p):
    """Số ô thắng ngay của p tạo ra trên các đường qua q sau khi p đặt ở q (>= 2: đối phương không chặn kịp)."""
    board[q] = p
    try:
        pts = set()
        for dx, dy in caro.DIRS:
            for k in range(-4, 5):
                c = (q[0] + k * dx, q[1] + k * dy)
                if k and c not in pts and _inside(n, *c) and c not in board and wins_at(board, n, rule, c, p):
                    pts.add(c)
        return len(pts)
    finally:
        del board[q]


def _new_win_points(board, n, rule, q, p):
    """Ô thắng ngay của p trên các đường qua q (q vừa được p đặt)."""
    pts = set()
    for dx, dy in caro.DIRS:
        for k in range(-4, 5):
            c = (q[0] + k * dx, q[1] + k * dy)
            if k and c not in pts and _inside(n, *c) and c not in board and wins_at(board, n, rule, c, p):
                pts.add(c)
    return pts


def vcf(board, n, rule, opening, p, depth, budget=None):
    """Thắng bằng chuỗi 'tứ' liên tục (VCF): mỗi nước của p tạo ô thắng, đối thủ buộc phải chặn đúng ô đó.
    Trả nước đầu tiên của chuỗi, hoặc None. `budget` giới hạn số thế cờ xét để không chạy quá lâu.
    Giả định đối thủ hiện không có ô thắng ngay (đã kiểm tra trước khi gọi)."""
    budget = budget if budget is not None else [2500]
    if depth <= 0 or budget[0] <= 0:
        return None
    opp = caro.other(p)
    for q in candidates(board, n, 2):
        budget[0] -= 1
        if budget[0] <= 0:
            return None
        if not _legal(board, n, rule, opening, q, p):
            continue
        board[q] = p
        try:
            if caro.winning_line(board, n, rule, *q):
                return q
            pts = _new_win_points(board, n, rule, q, p)
            if len(pts) >= 2:
                return q
            if len(pts) == 1:
                block = next(iter(pts))
                if rule == "renju" and opp == "X" and caro.forbidden(board, n, *block):
                    return q  # X không được chặn ở ô cấm
                board[block] = opp
                try:
                    if caro.winning_line(board, n, rule, *block) or _new_win_points(board, n, rule, block, opp):
                        continue  # chặn xong đối thủ lại có tứ/thắng: chuỗi đứt
                    if vcf(board, n, rule, opening, p, depth - 1, budget):
                        return q
                finally:
                    del board[block]
        finally:
            del board[q]
    return None


def _legal(board, n, rule, opening, q, p):
    if caro.opening_error(opening, n, len(board), *q):
        return False
    return not (rule == "renju" and p == "X" and caro.forbidden(board, n, *q))


def _double_threats(board, n, rule, opening, p, cands, limit=15):
    """Những ô p đặt vào tạo đe doạ kép, xét trong các ô có điểm tấn công cao nhất của p."""
    top = sorted(cands, key=lambda q: point_score(board, n, q, p), reverse=True)[:limit]
    return [q for q in top if threats_after(board, n, rule, q, p) >= 2 and _legal(board, n, rule, opening, q, p)]


def choose_move(board, n, rule, opening, me, level="normal", rng=random):
    """Nước đi (x, y) cho máy cầm quân `me`, hoặc None nếu không còn nước hợp lệ. Không sửa `board`."""
    board = dict(board)
    opp = caro.other(me)
    cands = [q for q in candidates(board, n) if _legal(board, n, rule, opening, q, me)]
    if not cands:  # khai cuộc Pro: nước X thứ hai phải ra xa tâm, ngoài vùng ứng viên
        cands = [(x, y) for x in range(n) for y in range(n)
                 if (x, y) not in board and _legal(board, n, rule, opening, (x, y), me)]
    if not cands:
        return None
    if len(cands) == 1:
        return cands[0]
    legal = set(cands)
    a, d = {"easy": (1.0, 0.6), "normal": (1.0, 0.9), "hard": (1.1, 1.0)}[level]

    def value(q):
        return a * point_score(board, n, q, me) + d * point_score(board, n, q, opp)

    # 1. thắng ngay
    for q in cands:
        if wins_at(board, n, rule, q, me):
            return q
    # 2. chặn nước thắng của đối thủ
    blocks = [q for q in win_points(board, n, rule, opp) if q in legal]
    if blocks and (level != "easy" or rng.random() < 0.6):
        return max(blocks, key=value)
    if level != "easy":
        # 2b. chuỗi tứ liên tục dẫn tới thắng
        win = vcf(board, n, rule, opening, me, 12 if level == "hard" else 4, [3000 if level == "hard" else 400])
        if win:
            return win
        # 3. tạo đe doạ kép (tứ mở, 4-4, 4-3): đối thủ không chặn kịp
        mine = _double_threats(board, n, rule, opening, me, cands, 20)
        if mine:
            return max(mine, key=value)
        # 4. đối thủ sắp có đe doạ kép → phòng thủ
        opp_cands = candidates(board, n)
        theirs = _double_threats(board, n, rule, "free", opp, opp_cands)
        if level == "hard" and not theirs:
            # đối thủ có chuỗi tứ thắng → chọn nước phá được chuỗi đó
            threat = vcf(board, n, rule, "free", opp, 10, [1500])
            if threat:
                pool = {threat} | set(sorted(cands, key=value, reverse=True)[:10])
                safe = []
                for q in pool:
                    if q not in legal:
                        continue
                    board[q] = me
                    try:
                        broken = not vcf(board, n, rule, "free", opp, 10, [800])
                    finally:
                        del board[q]
                    if broken:
                        safe.append(q)
                if safe:
                    return max(safe, key=value)
        if theirs:
            if level == "normal":
                ok = [q for q in theirs if q in legal]
                if ok:
                    return max(ok, key=value)
            else:
                pool = set(q for q in theirs if q in legal) | set(sorted(cands, key=value, reverse=True)[:10])
                best, best_key = None, None
                for q in pool:
                    board[q] = me
                    try:
                        left = len(_double_threats(board, n, rule, "free", opp,
                                                   [c for c in opp_cands if c not in board]))
                    finally:
                        del board[q]
                    key = (-left, threats_after(board, n, rule, q, me), value(q))
                    if best_key is None or key > best_key:
                        best, best_key = q, key
                if best:
                    return best
    ranked = sorted(cands, key=value, reverse=True)
    if level == "easy":
        return rng.choice(ranked[:4])
    if level == "normal":
        top = [q for q in ranked[:3] if value(q) >= value(ranked[0]) * 0.9]
        return rng.choice(top)
    # 5. hard: nhìn trước nước đáp tốt nhất của đối thủ
    best, best_v = ranked[0], None
    for q in ranked[:8]:
        board[q] = me
        try:
            replies = candidates(board, n)
            r = max((point_score(board, n, c, opp) + 0.9 * point_score(board, n, c, me) for c in replies), default=0)
        finally:
            del board[q]
        v = value(q) - 0.5 * r
        if best_v is None or v > best_v:
            best, best_v = q, v
    return best


def choose_swap(board, n):
    """Khai cuộc Swap, máy cầm O được chọn màu sau 3 quân đầu: lấy X nếu thế X mạnh hơn rõ."""
    cands = candidates(board, n)
    xv = max(point_score(board, n, q, "X") for q in cands)
    ov = max(point_score(board, n, q, "O") for q in cands)
    return "X" if xv > ov * 1.5 else "O"
