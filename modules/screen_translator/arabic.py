"""Chữ Ả Rập cho Pillow bản không có libraqm: nối nét (đổi sang dạng trình bày U+FB50–FEFF) và sắp ký tự của một dòng
theo thứ tự nhìn từ trái sang phải (UAX #9 rút gọn: đoạn viết phải→trái, không có ký tự nhúng hướng).

Giới hạn: dấu nguyên âm ngắn (tashkeel) bị bỏ khi vẽ vì cần định vị GPOS; bản dịch dạng chữ vẫn giữ đủ.
"""

import re
import unicodedata as ud

ARABIC = re.compile(r"[\u0600-\u06ff]")
_FORMS = {}  # chuỗi gốc ("ب", "لا") → {isolated|final|initial|medial: ký tự trình bày}
for _cp in (*range(0xFB50, 0xFC00), *range(0xFE80, 0xFEFD)):
    _d = ud.decomposition(chr(_cp)).split()
    if _d:
        _FORMS.setdefault("".join(chr(int(x, 16)) for x in _d[1:]), {})[_d[0].strip("<>")] = chr(_cp)


def shape(text):
    """Nối nét, vẫn giữ thứ tự đọc."""
    s = "".join(c for c in text if not (ud.combining(c) and ARABIC.match(c)))
    letters, i = [], 0
    while i < len(s):
        n = 2 if s[i:i + 2] in _FORMS else 1  # lam + alef luôn viết thành một nét
        letters.append(s[i:i + n])
        i += n

    def joins_next(k):
        return 0 <= k < len(letters) and (letters[k] in "\u0640\u200d" or "initial" in _FORMS.get(letters[k], {}))

    def joins_prev(k):
        return k < len(letters) and (letters[k] in "\u0640\u200d" or "final" in _FORMS.get(letters[k], {}))

    out = []
    for k, c in enumerate(letters):
        f = _FORMS.get(c)
        if f:
            before, after = joins_next(k - 1) and "final" in f, "initial" in f and joins_prev(k + 1)
            c = f.get("medial" if before and after else "final" if before else "initial" if after else "isolated", c)
        out.append(c)
    return "".join(out).replace("\u200c", "").replace("\u200d", "")


def visual_order(line):
    """Dòng (thứ tự đọc) → [(vị trí ký tự gốc, ký tự để vẽ)] từ trái sang phải."""
    n = len(line)
    kind = []
    for c in line:
        b = ud.bidirectional(c)
        kind.append("R" if b in ("R", "AL") else "L" if b == "L" else "N" if b in ("EN", "AN") else b)
    for i in range(1, n - 1):  # 12.5 · 10:30 · 1,000
        if kind[i] in ("CS", "ES") and kind[i - 1] == kind[i + 1] == "N":
            kind[i] = "N"
    for order in (range(1, n), range(n - 2, -1, -1)):  # 50% · $20
        for i in order:
            if kind[i] == "ET" and kind[i - 1 if order.step > 0 else i + 1] == "N":
                kind[i] = "N"
    strong = "R"
    for i, t in enumerate(kind):  # số đi sau chữ Latinh thuộc về cụm Latinh (iPhone 15)
        if t in ("L", "R"):
            strong = t
        elif t == "N" and strong == "L":
            kind[i] = "L"
    for m in re.finditer(r"\([^()]*\)|\[[^\[\]]*\]", line):  # iPhone 15 (Pro): cả cặp ngoặc thuộc cụm Latinh đứng trước
        a, z = m.start(), m.end() - 1
        prev = next((t for t in reversed(kind[:a]) if t in ("L", "R")), "R")
        if prev == "L" and "L" in kind[a:z] and "R" not in kind[a:z]:
            kind[a] = kind[z] = "L"
    i = 0
    while i < n:  # dấu câu/khoảng trắng: chỉ theo hướng Latinh khi nằm giữa hai chữ Latinh
        j = i
        while j < n and kind[j] not in ("L", "R", "N"):
            j += 1
        if j > i:
            kind[i:j] = ["L" if i and j < n and kind[i - 1] == kind[j] == "L" else "R"] * (j - i)
        i = max(j, i + 1)
    out, end = [], n
    while end:  # đảo thứ tự các cụm; trong cụm Latinh/số giữ nguyên chiều
        start = end - 1
        if kind[start] == "R":
            c = line[start]
            out.append((start, _MIRROR.get(c, c)))
        else:
            while start and kind[start - 1] != "R":
                start -= 1
            out.extend((k, line[k]) for k in range(start, end))
        end = start
    return out


_MIRROR = dict(zip("()[]{}<>«»", ")(][}{><»«"))
