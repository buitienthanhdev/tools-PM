"""Luật cờ caro (gomoku) — thuần Python, không phụ thuộc Flask, để kiểm thử riêng.

Quân đặt trên giao điểm (x, y), 0 <= x, y < size. Bàn cờ: dict {(x, y): "X" | "O"}. X luôn đi trước.

Luật thắng:
- freestyle  (Tự do):        5 quân liên tiếp trở lên.
- standard   (Chuẩn):        đúng 5 quân; 6 trở lên không tính.
- blocked    (Chặn 2 đầu):   5 trở lên, nhưng không thắng nếu cả hai đầu dãy đều bị quân đối phương chặn
                             (biên bàn cờ không tính là chặn: giấy kẻ ô coi như rộng vô hạn).
- renju      (Renju):        X thắng khi đúng 5; X bị cấm nước 3-3, 4-4 và dãy dài (6+), trừ khi nước đó tạo đúng 5.
                             O thắng với 5 trở lên, không bị cấm.

Khai cuộc:
- free:     tự do.
- pro:      nước 1 ở tâm; nước 3 (X thứ hai) cách tâm từ 3 giao điểm trở lên.
- longpro:  như pro nhưng nước 3 cách tâm từ 4 trở lên.
- swap:     người cầm X đặt 3 quân đầu (X, O, X), người kia chọn cầm X hay O rồi O đi nước 4.
"""

RULES = ("freestyle", "standard", "blocked", "renju")
OPENINGS = ("free", "pro", "longpro", "swap")
SIZES = (15, 19, 25)
DIRS = ((1, 0), (0, 1), (1, 1), (1, -1))


def other(p):
    return "O" if p == "X" else "X"


def _run(board, size, x, y, dx, dy, p):
    """Dãy quân p liên tiếp qua (x, y) theo hướng (dx, dy): (danh sách ô, ô sau đầu âm, ô sau đầu dương)."""
    cells = [(x, y)]
    i, j = x - dx, y - dy
    while 0 <= i < size and 0 <= j < size and board.get((i, j)) == p:
        cells.insert(0, (i, j))
        i, j = i - dx, j - dy
    neg = (i, j)
    i, j = x + dx, y + dy
    while 0 <= i < size and 0 <= j < size and board.get((i, j)) == p:
        cells.append((i, j))
        i, j = i + dx, j + dy
    return cells, neg, (i, j)


def _blocked(board, size, cell, p):
    i, j = cell
    return 0 <= i < size and 0 <= j < size and board.get(cell) == other(p)


def winning_line(board, size, rule, x, y):
    """Sau khi quân ở (x, y) vừa đặt: trả danh sách ô của dãy thắng, hoặc None."""
    p = board.get((x, y))
    if not p:
        return None
    for dx, dy in DIRS:
        cells, neg, pos = _run(board, size, x, y, dx, dy, p)
        n = len(cells)
        if n < 5:
            continue
        exact = rule == "standard" or (rule == "renju" and p == "X")
        if exact and n != 5:
            continue
        if rule == "blocked" and _blocked(board, size, neg, p) and _blocked(board, size, pos, p):
            continue
        return cells
    return None


# ── Renju: nước cấm của X ────────────────────────────────────
def _line_len(board, size, x, y, dx, dy, p):
    return len(_run(board, size, x, y, dx, dy, p)[0])


def _five_points(board, size, x, y, dx, dy, p):
    """Các ô trống q trên đường qua (x, y) mà đặt p vào q tạo đúng 5 quân liên tiếp chứa (x, y).
    Trả {q: frozenset(4 quân cũ của dãy 5)} — hai q cùng một bộ 4 quân là cùng một 'tứ' (tứ mở)."""
    out = {}
    for k in range(-4, 5):
        q = (x + k * dx, y + k * dy)
        if k == 0 or not (0 <= q[0] < size and 0 <= q[1] < size) or q in board:
            continue
        board[q] = p
        try:
            cells, _, _ = _run(board, size, x, y, dx, dy, p)
            if len(cells) == 5 and q in cells:
                out[q] = frozenset(c for c in cells if c != q)
        finally:
            del board[q]
    return out


def _fours(board, size, x, y, dx, dy, p):
    return len(set(_five_points(board, size, x, y, dx, dy, p).values()))


def _straight_four(board, size, x, y, dx, dy, p):
    """Có 'tứ thẳng' (4 quân liền, hai đầu đều đặt thành đúng 5) chứa (x, y) theo hướng này không."""
    pts = _five_points(board, size, x, y, dx, dy, p)
    groups = {}
    for q, stones in pts.items():
        groups.setdefault(stones, []).append(q)
    return any(len(v) >= 2 for v in groups.values())


def _is_three(board, size, x, y, dx, dy, depth):
    """Hướng này có 'tam' của X qua (x, y): một nước X hợp lệ nữa tạo tứ thẳng."""
    for k in range(-4, 5):
        q = (x + k * dx, y + k * dy)
        if k == 0 or not (0 <= q[0] < size and 0 <= q[1] < size) or q in board:
            continue
        board[q] = "X"
        try:
            if _straight_four(board, size, x, y, dx, dy, "X") and not forbidden(board, size, q[0], q[1], depth + 1, placed=True):
                return True
        finally:
            del board[q]
    return False


def forbidden(board, size, x, y, depth=0, placed=False):
    """Lý do cấm ("dài", "4-4", "3-3") nếu X đặt ở (x, y) theo luật Renju, ngược lại None.
    placed=True: quân đã nằm sẵn ở (x, y) (gọi đệ quy)."""
    if not placed:
        if (x, y) in board:
            return None
        board[(x, y)] = "X"
    try:
        lens = [_line_len(board, size, x, y, dx, dy, "X") for dx, dy in DIRS]
        if 5 in lens:
            return None  # đúng 5 thì thắng, không xét cấm
        if any(n > 5 for n in lens):
            return "dài"
        if depth > 2:
            return None  # đệ quy đủ sâu: coi như hợp lệ
        if sum(_fours(board, size, x, y, dx, dy, "X") for dx, dy in DIRS) >= 2:
            return "4-4"
        if sum(1 for dx, dy in DIRS if _is_three(board, size, x, y, dx, dy, depth)) >= 2:
            return "3-3"
        return None
    finally:
        if not placed:
            del board[(x, y)]


def forbidden_points(board, size):
    """Mọi ô trống gần quân X (trong 4 ô) là nước cấm của X — để hiện dấu cho người chơi."""
    cand = set()
    for (i, j), p in board.items():
        if p != "X":
            continue
        for dx in range(-4, 5):
            for dy in range(-4, 5):
                q = (i + dx, j + dy)
                if 0 <= q[0] < size and 0 <= q[1] < size and q not in board:
                    cand.add(q)
    return sorted([q[0], q[1], r] for q in cand if (r := forbidden(board, size, q[0], q[1])))


# ── Khai cuộc ────────────────────────────────────────────────
def opening_error(opening, size, n, x, y):
    """Lý do nước thứ n+1 (n = số quân đã có) vi phạm luật khai cuộc, hoặc None."""
    c = size // 2
    if opening in ("pro", "longpro"):
        if n == 0 and (x, y) != (c, c):
            return "Nước đầu tiên phải đặt ở tâm bàn cờ."
        need = 3 if opening == "pro" else 4
        if n == 2 and max(abs(x - c), abs(y - c)) < need:
            return f"Nước X thứ hai phải cách tâm từ {need} giao điểm trở lên."
    return None
