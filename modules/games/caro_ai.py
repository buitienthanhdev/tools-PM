"""Máy chơi cờ caro: heuristic cửa sổ 5 ô + phát hiện đe doạ, theo đúng luật của phòng (caro.py).

Mức độ (đo bằng ván giả lập với "người chơi phổ thông", xem PROFILES):
- easy:   lơ đãng — hay bỏ lỡ nước thắng, chỉ chặn tứ khoảng 1/3 số lần, không để ý ba mở. Người mới thắng được.
- normal: chặn tứ gần như luôn, thỉnh thoảng mới thấy đe doạ kép / ba mở, không tính chuỗi tứ. Người chơi phổ thông thắng ~60%.
- hard:   luôn chặn tứ, tính chuỗi tứ ngắn, hay tạo và chặn đe doạ kép, vẫn còn sơ hở cho người chơi khá.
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


# Tính cách từng mức: xác suất thấy nước thắng / chặn tứ / tạo và chặn đe doạ kép, độ sâu chuỗi tứ,
# trọng số phòng thủ và số nước tốt nhất được bốc ngẫu nhiên (càng nhiều càng "lơ đãng").
PROFILES = {
    "easy":   {"win": 0.7, "block": 0.35, "make2": 0.0, "stop2": 0.0, "vcf": 0, "d": 0.15, "top": 10},
    "normal": {"win": 1.0, "block": 0.85, "make2": 0.35, "stop2": 0.35, "vcf": 0, "d": 0.7, "top": 5},
    "hard":   {"win": 1.0, "block": 1.0, "make2": 0.8, "stop2": 0.6, "vcf": 3, "d": 0.85, "top": 3},
}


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
    if level == "max":
        return _best_max(board, n, rule, opening, me, cands, legal)
    pf = PROFILES[level]

    def value(q):
        return point_score(board, n, q, me) + pf["d"] * point_score(board, n, q, opp)

    # 1. thắng ngay
    if rng.random() < pf["win"]:
        for q in cands:
            if wins_at(board, n, rule, q, me):
                return q
    # 2. chặn nước thắng của đối thủ
    blocks = [q for q in win_points(board, n, rule, opp) if q in legal]
    if blocks and rng.random() < pf["block"]:
        return max(blocks, key=value)
    # 3. chuỗi tứ liên tục dẫn tới thắng
    if pf["vcf"]:
        win = vcf(board, n, rule, opening, me, pf["vcf"], [400])
        if win:
            return win
    # 4. tạo đe doạ kép (tứ mở, 4-4, 4-3): đối thủ không chặn kịp
    if rng.random() < pf["make2"]:
        mine = _double_threats(board, n, rule, opening, me, cands, 20)
        if mine:
            return max(mine, key=value)
    # 5. đối thủ sắp có đe doạ kép (ba mở...) → chặn
    if rng.random() < pf["stop2"]:
        theirs = [q for q in _double_threats(board, n, rule, "free", opp, candidates(board, n)) if q in legal]
        if theirs:
            return max(theirs, key=value)
    ranked = sorted(cands, key=value, reverse=True)
    return rng.choice(ranked[:pf["top"]])


def _best_max(board, n, rule, opening, me, cands, legal, budget_vcf=1500):
    """Mức 'max' (trợ lý đánh hộ): không ngẫu nhiên, đọc chuỗi tứ hai phía và nhìn trước một nước đáp."""
    opp = caro.other(me)

    def value(q):
        return point_score(board, n, q, me) + 0.9 * point_score(board, n, q, opp)

    for q in cands:  # 1. thắng ngay
        if wins_at(board, n, rule, q, me):
            return q
    blocks = [q for q in win_points(board, n, rule, opp) if q in legal]
    if blocks:  # 2. chặn nước thắng của đối thủ
        return max(blocks, key=value)
    win = vcf(board, n, rule, opening, me, 6, [budget_vcf])  # 3. chuỗi tứ của mình
    if win:
        return win
    mine = _double_threats(board, n, rule, opening, me, cands, 25)
    if mine:  # 4. đe doạ kép của mình
        return max(mine, key=value)
    ranked = sorted(cands, key=value, reverse=True)
    top = ranked[:10]
    theirs = [q for q in _double_threats(board, n, rule, "free", opp, candidates(board, n), 25) if q in legal]
    if theirs:  # 5. đối thủ sắp có đe doạ kép: chặn ô đó, hoặc ô làm mất đe doạ
        top = list(dict.fromkeys(theirs + top))[:12]
    opp_vcf = vcf(board, n, rule, "free", opp, 5, [budget_vcf])
    if opp_vcf and opp_vcf in legal:  # 6. đối thủ đang có chuỗi tứ thắng: phải phá
        top = list(dict.fromkeys([opp_vcf] + top))[:12]

    # 7. nhìn trước: sau nước q, đối thủ không được có chuỗi tứ/đe doạ kép; trong các nước an toàn chọn thế tốt nhất
    def risk(q):
        board[q] = me
        try:
            if win_points(board, n, rule, opp):
                return 4
            oc = candidates(board, n)
            if vcf(board, n, rule, "free", opp, 4, [500]):
                return 3
            if any(threats_after(board, n, rule, c, opp) >= 2 for c in sorted(oc, key=lambda c: point_score(board, n, c, opp), reverse=True)[:12]):
                return 2
            return 0
        finally:
            del board[q]

    risks = {q: risk(q) for q in top}
    best = min(risks.values())
    safe = [q for q in top if risks[q] == best]
    if not LOOKAHEAD or len(safe) == 1:
        return min(safe, key=lambda q: -value(q))

    # 8. trong các nước an toàn như nhau: nhìn trước một nước đáp mạnh nhất của đối thủ, chọn thế cờ còn tốt nhất
    def after_reply(q):
        board[q] = me
        try:
            replies = sorted(candidates(board, n), key=lambda c: point_score(board, n, c, opp) + point_score(board, n, c, me),
                             reverse=True)[:6]
            worst = None
            for c in replies:
                board[c] = opp
                e = evaluate(board, n, me)
                del board[c]
                worst = e if worst is None else min(worst, e)
            return worst
        finally:
            del board[q]

    return max(safe, key=after_reply)


LOOKAHEAD = True


def evaluate(board, n, me):
    """Thế cờ nhìn từ phía `me`: tổng trọng số cửa sổ 5 ô của mình trừ của đối thủ (đối thủ đi tiếp nên nặng hơn)."""
    opp = caro.other(me)
    total = 0
    for x in range(n):
        for y in range(n):
            for dx, dy in caro.DIRS:
                ex, ey = x + 4 * dx, y + 4 * dy
                if not (0 <= ex < n and 0 <= ey < n):
                    continue
                a = b = 0
                for k in range(5):
                    v = board.get((x + k * dx, y + k * dy))
                    if v == me:
                        a += 1
                    elif v == opp:
                        b += 1
                if a and not b:
                    total += W[a]
                elif b and not a:
                    total -= 1.2 * W[b]
    return total


def choose_swap(board, n):
    """Khai cuộc Swap, máy cầm O được chọn màu sau 3 quân đầu: lấy X nếu thế X mạnh hơn rõ."""
    cands = candidates(board, n)
    xv = max(point_score(board, n, q, "X") for q in cands)
    ov = max(point_score(board, n, q, "O") for q in cands)
    return "X" if xv > ov * 1.5 else "O"
