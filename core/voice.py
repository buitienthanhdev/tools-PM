"""Trợ lý giọng nói: biến câu trả lời Markdown của ZEROXAI thành lời đọc được cho VoxCPM.

Bỏ khối code, bảng, link, trích dẫn [n], mục "Nguồn:", emoji, ký hiệu Markdown; cắt ở ranh giới câu
(đọc dài vừa chậm vừa mệt — phần chi tiết người dùng xem trên màn hình). Chia 2 phần để phát phần đầu sớm
trong lúc GPU đọc phần sau.
"""

import re
import unicodedata

SPEAK_LIMIT = 480
FIRST_PART = 170
MORE = "Chi tiết mình để trên màn hình nhé."
VOICE_CONTROL = "Giọng nữ trẻ, ấm áp, thân thiện, rõ chữ, tốc độ vừa phải như đang trò chuyện."


_DIG = "không một hai ba bốn năm sáu bảy tám chín".split()


def _three(n, full):
    """Đọc 0..999; full=True thì đọc cả 'không trăm' (nhóm không đứng đầu)."""
    h, t, u = n // 100, n // 10 % 10, n % 10
    out = []
    if h or full:
        out += [_DIG[h], "trăm"]
    if t == 0:
        if u and (h or full):
            out.append("lẻ")
    elif t == 1:
        out.append("mười")
    else:
        out += [_DIG[t], "mươi"]
    if u:
        out.append("mốt" if u == 1 and t > 1 else "lăm" if u == 5 and t > 0 else _DIG[u])
    return out


def read_number(n: int) -> str:
    """Số nguyên → chữ tiếng Việt (để VoxCPM không đọc '14' kiểu tiếng Anh)."""
    if n == 0:
        return "không"
    if n >= 10**12:
        return " ".join(_DIG[int(d)] for d in str(n))
    words, groups = [], []
    while n:
        groups.append(n % 1000)
        n //= 1000
    names = ["", "nghìn", "triệu", "tỷ"]
    for i in range(len(groups) - 1, -1, -1):
        g = groups[i]
        if g:
            words += _three(g, full=i != len(groups) - 1) + ([names[i]] if names[i] else [])
    return " ".join(words)


def _numbers(t):
    t = re.sub(r"\b(\d{1,2})h(\d{2})\b", lambda m: f"{m.group(1)} giờ {int(m.group(2))}" if int(m.group(2)) else f"{m.group(1)} giờ", t)
    t = re.sub(r"\b(\d{1,2})h\b", r"\1 giờ", t)
    t = re.sub(r"\b\d{1,3}(?:\.\d{3})+\b", lambda m: m.group(0).replace(".", ""), t)  # 12.000.000 (dấu chấm hàng nghìn)
    t = re.sub(r"(\d)\s*%", r"\1 phần trăm", t)
    t = re.sub(r"\b(\d+),(\d+)\b", lambda m: f"{read_number(int(m.group(1)))} phẩy {' '.join(_DIG[int(d)] for d in m.group(2))}", t)
    t = re.sub(r"\d+", lambda m: read_number(int(m.group(0))) if len(m.group(0)) <= 12 else m.group(0), t)
    return t.replace("/tháng", " một tháng").replace("/năm", " một năm").replace("/ngày", " một ngày")


def _no_emoji(s):
    return "".join(ch for ch in s if unicodedata.category(ch) not in ("So", "Cs", "Co") and ch not in "\ufe0f\u200d")


def speech_text(md: str, limit: int = SPEAK_LIMIT) -> str:
    t = str(md or "").replace("\r\n", "\n")
    t = re.sub(r"```.*?```", " ", t, flags=re.S)  # khối code
    t = re.split(r"\n\s*(?:\*\*)?(?:Nguồn|Nguồn tham khảo|Sources)(?:\*\*)?\s*:?\s*(?:\*\*)?\s*\n", t, maxsplit=1)[0]
    lines = []
    for ln in t.split("\n"):
        s = ln.strip()
        if not s or s.startswith("|") or re.fullmatch(r"[-=*_\s|:]+", s):
            continue  # dòng trống, bảng, đường kẻ
        s = re.sub(r"^#{1,6}\s+", "", s)
        s = re.sub(r"^(?:[-*•>]+|\d+[.)])\s+", "", s)
        s = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", s)  # link → chữ
        s = re.sub(r"https?://\S+", "", s).strip()
        if not s:
            continue
        if s and s[-1] not in ".!?…:;,":
            s += "."
        lines.append(s)
    t = " ".join(lines)
    t = re.sub(r"(?:\s*\[\d{1,3}\])+", "", t)  # trích dẫn [1][2]
    t = re.sub(r"`([^`]*)`", r"\1", t)
    t = re.sub(r"[*_~#]+", "", t)
    t = _no_emoji(t)
    t = _numbers(t)
    t = re.sub(r"\s+([.,!?;:])", r"\1", t)
    t = re.sub(r"([.!?])\.+", r"\1", t)
    t = re.sub(r"\s{2,}", " ", t).strip()
    if len(t) <= limit:
        return t
    cut = max(t.rfind(p, 0, limit) for p in (". ", "! ", "? ", "… "))
    t = t[: cut + 1] if cut > limit // 3 else t[:limit].rsplit(" ", 1)[0] + "…"
    return f"{t} {MORE}"


def split_parts(text: str, first: int = FIRST_PART) -> list:
    """[phần đầu ngắn, phần còn lại] — cắt ở cuối câu gần `first` ký tự nhất."""
    text = (text or "").strip()
    if len(text) <= first + 60:
        return [text] if text else []
    ends = [m.end() for m in re.finditer(r"[.!?…](?=\s)", text)]
    cut = next((e for e in ends if e >= first * 0.6), None)
    if not cut or cut >= len(text) - 20:
        return [text]
    return [text[:cut].strip(), text[cut:].strip()]
