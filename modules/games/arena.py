"""/api/games/arena/* — Caro World Cup: giải đấu loại trực tiếp, Bảng Vàng và hồ sơ kỳ thủ.

Một giải tại một thời điểm: lưu thẻ kỳ thủ là vào ghế chờ (không giới hạn thời gian) → ai đang ngồi cũng bấm ghế trống
để thêm Bot AI (ghi rõ là máy; chủ phòng mời bot ra được) → chủ phòng (người thật vào ghế sớm nhất) bấm "Battle": thiếu thì Bot AI vào cho đủ
MIN_PLAYERS → máy chủ khoá danh sách, bốc thăm (secrets.SystemRandom, chia lượt
miễn đấu nếu số người không phải luỹ thừa 2) → từng trận là một phòng caro thật (api._rooms, ghế gắn với kỳ thủ; ghế
của bot do caro_ai đánh) → vòng sau chỉ mở khi mọi trận của vòng trước đã xong → chung kết → Bảng Vàng.
Ghế chờ và nhánh đấu có trò chuyện / ném đồ vào avatar (sự kiện tạm thời trong bộ nhớ, không ghi đĩa); phòng đấu có
bình luận, ném đồ lên sàn và tụng kinh cầu an của khán giả (POST /caro/rooms/<mã>/react).

Danh tính không cần đăng nhập: trình duyệt giữ một khoá bí mật (localStorage), máy chủ chỉ lưu băm của nó.
  id  = sha256(khoá)[:12]   — mã công khai của kỳ thủ
  sk  = sha256("seat:"+khoá) — token ghế trong phòng đấu (không suy ra được khoá)
Mọi thứ (giải đang chạy, nước đi từng trận, Bảng Vàng, hồ sơ) ghi ra <PM_DATA_DIR>/games/arena.json sau mỗi thay đổi;
khởi động lại máy chủ thì nạp lại và dựng lại phòng của các trận đang dở (đánh lại từ các nước đã lưu).

Luật xử lý: trận mở → hai kỳ thủ có CHECKIN giây để vào phòng; chỉ một người vào → người đó thắng (đối thủ vắng mặt);
không ai vào → bốc thăm người đi tiếp (ghi rõ lý do). Đang đánh: mỗi nước tối đa TIMER giây, hết giờ là thua (mất kết
nối quá lâu cũng thành hết giờ). Hoà (kín bàn) → đánh lại ván quyết định, đổi màu. Không xin đi lại, không cầu hoà.
"""

import hashlib
import json
import os
import re
import secrets
import threading
import time
from collections import deque

from flask import jsonify, request

from core import config as hubcfg

from . import api, caro

PATH = os.path.join(hubcfg.DATA_DIR, "games", "arena.json")
RULE, SIZE, OPENING, TIMER = "blocked", 15, "free", 30
CAPACITIES = (4, 8, 16, 32)
CAPACITY = 16
MIN_PLAYERS = 4
STALE = 90           # đăng ký mà quá chừng này giây không mở trang đấu trường → coi như rời giải
ONLINE = 30          # quá chừng này giây không thấy trang → "mất kết nối", quyền chủ phòng chuyển cho người kế tiếp
LEAVE_GRACE = 6      # đóng/tải lại trang: chờ chừng này giây, không quay lại (tải lại xong) thì rời ghế
AUTO_LEVEL = "max"   # Trợ lý ZEROXAI đánh hộ kỳ thủ: mức mạnh nhất của caro_ai
CHECKIN = 100        # giây để vào phòng đấu khi trận mở (vòng 1 tính cả màn bốc thăm)
REPLAY_AFTER = 4     # hoà → giây chờ trước ván quyết định
NEXT_ROUND = 6       # cả vòng đã xong → chừng này giây sau mở vòng kế (avatar người thắng leo lên nhánh)
BOTS = (  # (mã, tên, avatar, mức AI) — luôn hiện nhãn "Bot AI", không giả làm người
    ("bot-gamo", "Bot Gà Mờ", "🐔", "easy"), ("bot-ngongac", "Bot Ngơ Ngác", "🤖", "easy"),
    ("bot-luoi", "Bot Lười Biếng", "🦥", "easy"), ("bot-hamchoi", "Bot Ham Chơi", "🐒", "normal"),
    ("bot-cuong", "Bot Cuồng Caro", "🦾", "normal"), ("bot-thayboi", "Bot Thầy Bói", "🔮", "normal"),
    ("bot-trumcuoi", "Bot Trùm Cuối", "😈", "hard"),
)
TAUNTS = ("Tớ chỉ cần dùng nửa phần sức lực thôi 😎", "Nút đầu hàng ở đâu ấy nhỉ? 🤔", "Đưa cúp đây rồi đi ăn cơm nào 🍚",
          "Run chưa? Thấy tay run run kìa 🤭", "Đánh nhanh còn về ngủ 😴", "Chấp cậu 3 nước đấy 🐔",
          "Hôm nay tớ đẹp nên tớ thắng ✨", "Bot cũng có trái tim, nhưng không có lòng thương 🤖", "GG sớm đi cho đỡ mệt 😏")
BOT_WIN = ("GG! Về luyện thêm nhé 😎", "Dễ như ăn bánh 🍰", "Bot ra tay, thiên hạ đại loạn 🤖")
BOT_LOSE = ("Huhu, tớ mới dùng nửa sức thôi mà 😭", "Mạng lag! Tớ đòi đánh lại 😤", "Được lắm, nhớ mặt nhau đấy 😤")
ITEMS = ("egg", "tomato", "veg", "rock", "slipper", "flower")
ARCHIVE = 20
AVATARS = ("🦁", "🐯", "🦊", "🐼", "🐨", "🐸", "🐵", "🦄", "🐲", "🦅", "🐺", "🐙", "🐧", "🦖", "🐬", "🐝",
           "⚡", "🔥", "🌟", "🎯", "🚀", "👑", "🥷", "🤖")
ROUND_NAMES = {2: "Chung kết", 4: "Bán kết", 8: "Tứ kết", 16: "Vòng 1/8", 32: "Vòng 1/16"}
REASONS = {"five": "xếp đủ 5 quân", "timeout": "đối thủ hết giờ", "resign": "đối thủ bỏ cuộc", "left": "đối thủ rời trận",
           "bye": "miễn đấu (bốc thăm)", "noshow": "đối thủ không vào trận", "coin": "cả hai vắng mặt, bốc thăm người đi tiếp"}
BADGES = (  # (mã, biểu tượng, tên, mô tả, điều kiện)
    ("first_win", "🥇", "Chiến thắng đầu tiên", "Thắng trận đầu tiên ở đấu trường", lambda p: p["wins"] >= 1),
    ("fighter", "⚔️", "Chiến binh đấu trường", "Tham dự 3 kỳ World Cup", lambda p: p["apps"] >= 3),
    ("quarter", "🎖️", "Vào Tứ kết", "Lọt vào nhóm 8 người cuối cùng", lambda p: 0 < p["best"] <= 8),
    ("semi", "🏅", "Vào Bán kết", "Lọt vào nhóm 4 người cuối cùng", lambda p: 0 < p["best"] <= 4),
    ("champ", "🏆", "Nhà vô địch World Cup", "Giành cúp vô địch", lambda p: p["titles"] >= 1),
    ("legend", "👑", "Huyền thoại", "Vô địch 3 lần trở lên", lambda p: p["titles"] >= 3),
)

_data = None
_version = 0
_events = deque(maxlen=80)  # sự kiện ghế chờ/nhánh đấu: trò chuyện, sticker (tạm thời; cũng là lịch sử khung chat chung)
_ev_seq = 0
_rl = {}  # chống spam: người gửi → lúc gửi gần nhất
_ticker = None
_KEY = re.compile(r"^[A-Za-z0-9_-]{16,64}$")


# ── Lưu trữ ─────────────────────────────────────────────────
def _blank():
    return {"edition": 0, "current": None, "last": None, "hall": [], "archive": [], "profiles": {}}


def _save():
    os.makedirs(os.path.dirname(PATH), exist_ok=True)
    tmp = PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(_data, f, ensure_ascii=False)
    os.replace(tmp, PATH)


def _changed():
    global _version
    _version += 1
    _save()
    api._cond.notify_all()


def _ensure():
    """Gọi khi giữ api._lock: nạp dữ liệu lần đầu, dựng lại phòng các trận đang dở, chạy luồng nhịp."""
    global _data, _ticker
    if _data is None:
        try:
            with open(PATH, encoding="utf-8") as f:
                _data = {**_blank(), **json.load(f)}
        except (OSError, ValueError):
            _data = _blank()
        t = _data["current"]
        if t and t["status"] == "running":
            for m in _matches(t):
                if m["status"] in ("checkin", "playing"):
                    _open_room(t, m, resume=True)
        if not t or t["status"] != "registration" and t["status"] != "running":
            _new_tournament()
        _save()
    if _ticker is None or not _ticker.is_alive():
        _ticker = threading.Thread(target=_tick_loop, daemon=True)
        _ticker.start()


def reset(path=None):
    """Cho kiểm thử: đổi tệp lưu và xoá trạng thái trong bộ nhớ."""
    global _data, PATH
    with api._lock:
        if path:
            PATH = path
        for c in [c for c, r in api._rooms.items() if r.get("arena")]:
            del api._rooms[c]
        _data = None


def _tick_loop():
    while True:
        time.sleep(1)
        try:
            with api._lock:
                if _data is not None:
                    tick(time.time())
        except Exception as e:  # nhịp lỗi không được làm chết luồng
            print(f"[arena] nhịp lỗi: {type(e).__name__}: {e}")


# ── Kỳ thủ ──────────────────────────────────────────────────
def _ident(key):
    if not key or not _KEY.match(str(key)):
        return None, None
    return hashlib.sha256(key.encode()).hexdigest()[:12], hashlib.sha256(("seat:" + key).encode()).hexdigest()[:32]


def _profile(pid, sk=None, name=None, avatar=None):
    p = _data["profiles"].get(pid)
    if not p:
        p = _data["profiles"][pid] = {"name": "Kỳ thủ", "avatar": AVATARS[int(pid[:4], 16) % len(AVATARS)], "sk": sk,
                                      "apps": 0, "wins": 0, "losses": 0, "titles": 0, "best": 0, "history": [],
                                      "created": time.time()}
    if sk:
        p["sk"] = sk
    if name is not None:
        p["name"] = api._name(name, p["name"])
    if avatar in AVATARS:
        p["avatar"] = avatar
    return p


def _pub(pid):
    p = _data["profiles"].get(pid) or {}
    v = {"id": pid, "name": p.get("name", "Kỳ thủ"), "avatar": p.get("avatar", "🎯")}
    if p.get("bot"):
        v["bot"] = True
    return v


def _bot_profile(b):
    pid, name, avatar, level = b
    p = _data["profiles"].get(pid)
    if not p:
        p = _data["profiles"][pid] = {"name": name, "avatar": avatar, "sk": secrets.token_hex(16), "apps": 0, "wins": 0,
                                      "losses": 0, "titles": 0, "best": 0, "history": [], "created": time.time()}
    p.update(name=name, avatar=avatar, bot=level)
    return pid


def _event(kind, frm, **kw):
    """Sự kiện tạm thời ở đấu trường (không ghi đĩa): chỉ đánh thức các long-poll."""
    global _ev_seq, _version
    _ev_seq += 1
    _events.append({"id": _ev_seq, "t": time.time(), "kind": kind, "from": _pub(frm), **kw})
    _version += 1
    api._cond.notify_all()


def _spam(who, now, gap=0.7):
    if now - _rl.get(who, 0) < gap:
        return True
    if len(_rl) > 5000:
        _rl.clear()
    _rl[who] = now
    return False


def _text(v):
    return " ".join(str(v or "").split())[:80]


def _badges(p):
    return [{"id": b[0], "icon": b[1], "name": b[2], "desc": b[3], "got": bool(b[4](p))} for b in BADGES]


# ── Giải đấu ────────────────────────────────────────────────
def _new_tournament():
    _data["edition"] += 1
    _data["current"] = {"tid": secrets.token_hex(6), "edition": _data["edition"], "status": "registration",
                        "created": time.time(), "capacity": CAPACITY, "players": {},
                        "rounds": [], "dropped": [], "champion": None, "runner_up": None}


def _matches(t):
    return [m for rnd in t["rounds"] for m in rnd]


def _round_name(t, r):
    return ROUND_NAMES.get(2 * len(t["rounds"][r]), f"Vòng {r + 1}")


def _host(t, now=None):
    """Chủ phòng: người thật vào ghế chờ sớm nhất ĐANG CÓ MẶT (rời ghế/đóng trang/mất kết nối thì người kế tiếp lên thay)."""
    now = now or time.time()
    humans = [(pid, p) for pid, p in t["players"].items() if not p.get("bot")]  # dict giữ thứ tự vào ghế
    present = [pid for pid, p in humans if not p.get("leaving") and now - p["seen"] < ONLINE]
    return present[0] if present else (humans[0][0] if humans else None)


def _eligible(t, now):
    auto = t.get("auto", [])
    return [pid for pid, p in t["players"].items() if p["ready"] and (p.get("bot") or pid in auto or now - p["seen"] < STALE)]


def _add_bots(t, n, now):
    """Thêm tối đa n Bot AI chưa có mặt vào ghế chờ; bot vào là chọc một câu. Trả về số bot đã thêm."""
    free = [b for b in BOTS if b[0] not in t["players"]]
    n = max(0, min(n, len(free), t["capacity"] - len(t["players"])))
    for i, b in enumerate(secrets.SystemRandom().sample(free, n)):
        pid = _bot_profile(b)
        t["players"][pid] = {"name": b[1], "avatar": b[2], "ready": True, "seen": now, "joined": now + i * 1e-3, "bot": True}
        _event("chat", pid, text=secrets.choice(TAUNTS))
    return n


def _start(t, now):
    """Khoá danh sách, bốc thăm, mở các trận vòng 1."""
    eligible = _eligible(t, now)
    t["dropped"] = [t["players"][pid]["name"] for pid in t["players"] if pid not in eligible]
    t["players"] = {pid: t["players"][pid] for pid in eligible}
    rng = secrets.SystemRandom()
    rng.shuffle(eligible)
    size = 1
    while size < len(eligible):
        size *= 2
    byes = size - len(eligible)
    # mỗi trận nhận tối đa một lượt miễn đấu: byes trận đầu có 1 người, còn lại 2 người (thứ tự đã xáo ngẫu nhiên)
    first, it = [], iter(eligible)
    for i in range(size // 2):
        a = next(it)
        b = None if i < byes else next(it)
        first.append((a, b))
    rng.shuffle(first)  # rải các trận miễn đấu khắp nhánh đấu
    t["rounds"] = []
    n = size // 2
    r = 0
    while n >= 1:
        t["rounds"].append([{"id": f"r{r}m{i}", "r": r, "i": i, "a": None, "b": None, "status": "pending", "winner": None,
                             "reason": None, "room": None, "colors": None, "moves": [], "game_no": 1, "checkin_until": None,
                             "in": [], "ended": None} for i in range(n)])
        n //= 2
        r += 1
    t.update(status="running", started=now, size=len(eligible), bracket=size)
    for pid in eligible:
        p = _profile(pid)
        p["apps"] += 1
        p["best"] = min(p["best"] or 999, size)
    for m, (a, b) in zip(t["rounds"][0], first):
        m["a"], m["b"] = a, b
        if b is None:
            _decide(t, m, a, "bye", now)
        else:
            _open_room(t, m)


def _open_room(t, m, resume=False):
    now = time.time()
    if not m["colors"]:
        pair = [m["a"], m["b"]]
        secrets.SystemRandom().shuffle(pair)
        m["colors"] = {"X": pair[0], "O": pair[1]}
    code = m["room"] or api._code()
    seats = {}
    for col in ("X", "O"):
        prof = _data["profiles"][m["colors"][col]]
        seats[col] = api._seat(prof["sk"], prof["name"], bot=prof.get("bot"))
        seats[col]["seen"] = 0
        if m["colors"][col] in t.get("auto", []):
            seats[col]["auto"] = AUTO_LEVEL
    r = {"code": code, "rule": RULE, "size": SIZE, "opening": OPENING, "timer": TIMER, "public": False, "players": seats,
         "watchers": {}, "version": 0, "touched": now, "game_no": m["game_no"], "ai": None,
         "arena": {"tid": t["tid"], "mid": m["id"], "edition": t["edition"], "round": _round_name(t, m["r"]),
                   "final": m["r"] == len(t["rounds"]) - 1}}
    api._new_game(r)
    if m["status"] == "playing":
        for x, y in m["moves"]:  # dựng lại ván dở sau khi máy chủ khởi động lại
            if api._apply_move(r, x, y):
                break
        r["last_at"] = now
        if r["status"] == "finished":  # không thể xảy ra: ván đã xong thì trận đã được ghi kết quả
            r["status"] = "playing"
    else:
        m["in"] = [pid for pid in (m["a"], m["b"]) if _data["profiles"][pid].get("bot") or pid in t.get("auto", [])]  # bot/đánh hộ luôn có mặt
        m["checkin_until"] = now + CHECKIN
        m["status"] = "playing" if len(m["in"]) == 2 else "checkin"
        r["status"] = "playing" if len(m["in"]) == 2 else "waiting"
    if resume:
        r["arena"]["note"] = "Máy chủ vừa khởi động lại: ván đấu được khôi phục, đồng hồ tính lại từ đầu."
    r["arena"]["checkin_until"] = m["checkin_until"] or 0
    m["room"] = code
    api._rooms[code] = r
    api._bump(r)


def _decide(t, m, winner, reason, now):
    if m["status"] == "done":
        return
    loser = m["b"] if winner == m["a"] else m["a"]
    m.update(status="done", winner=winner, reason=reason, ended=now)
    rname = _round_name(t, m["r"])
    if reason != "bye":
        pw = _profile(winner)
        pw["wins"] += 1
        if loser:
            pl = _profile(loser)
            pl["losses"] += 1
            pl["history"].insert(0, {"edition": t["edition"], "at": now, "result": f"Dừng bước ở {rname}",
                                     "by": _pub(winner)["name"]})
            del pl["history"][10:]
    final = m["r"] == len(t["rounds"]) - 1
    if final:
        _finish_tournament(t, winner, loser, now)
        return
    nxt = t["rounds"][m["r"] + 1][m["i"] // 2]
    nxt["a" if m["i"] % 2 == 0 else "b"] = winner
    remaining = 2 * len(t["rounds"][m["r"] + 1])
    p = _profile(winner)
    p["best"] = min(p["best"] or 999, remaining)
    if all(x["status"] == "done" for x in t["rounds"][m["r"]]):
        t["next_at"] = now + (NEXT_ROUND if m["r"] or any(x["reason"] != "bye" for x in t["rounds"][0]) else 0)


def _finish_tournament(t, champ, runner, now):
    t.update(status="finished", champion=champ, runner_up=runner, finished_at=now)
    pc = _profile(champ)
    pc["titles"] += 1
    pc["best"] = 1
    pc["history"].insert(0, {"edition": t["edition"], "at": now, "result": "🏆 Vô địch", "by": None})
    del pc["history"][10:]
    if not any(h["tid"] == t["tid"] for h in _data["hall"]):  # không ghi trùng một giải
        _data["hall"].append({"tid": t["tid"], "edition": t["edition"], "at": now, "size": t["size"],
                              "champion": _pub(champ), "runner_up": _pub(runner) if runner else None})
    _data["archive"].insert(0, _compact(t))
    del _data["archive"][ARCHIVE:]
    _data["last"] = t
    _new_tournament()


def _compact(t):
    return {"tid": t["tid"], "edition": t["edition"], "size": t.get("size"), "started": t.get("started"),
            "finished_at": t.get("finished_at"), "champion": t["champion"], "runner_up": t["runner_up"]}


def on_room_finish(r):
    """api._finish gọi (giữ khoá): ghi kết quả trận. Hoà thì nhịp sẽ mở ván quyết định."""
    a = r.get("arena")
    t = _data and _data["current"]
    if not a or not t or t["tid"] != a["tid"] or not r["winner"]:
        return
    m = next((m for m in _matches(t) if m["id"] == a["mid"]), None)
    if m and m["status"] == "playing":
        m["moves"] = [list(q) for q in r["moves"]]
        _decide(t, m, m["colors"][r["winner"]], r["reason"], time.time())
        for col in ("X", "O"):
            pid = m["colors"][col]
            if _data["profiles"][pid].get("bot"):
                room_event(r, "chat", {**_pub(pid), "col": col}, text=secrets.choice(BOT_WIN if col == r["winner"] else BOT_LOSE), bump=False)
        _changed()


def on_room_change(r):
    """api._bump gọi: lưu nước đi để khôi phục được nếu máy chủ khởi động lại."""
    a = r.get("arena")
    t = _data and _data["current"]
    if not t or t["tid"] != a["tid"]:
        return
    m = next((m for m in _matches(t) if m["id"] == a["mid"]), None)
    if m and m["status"] == "playing" and m["moves"] != r["moves"]:
        m["moves"] = [list(q) for q in r["moves"]]
        _save()


def on_room_seen(r, col):
    """Kỳ thủ mở phòng đấu: ghi nhận có mặt; đủ hai người thì bắt đầu (đồng hồ chạy từ đây)."""
    a = r.get("arena")
    t = _data and _data["current"]
    if not t or t["tid"] != a["tid"] or r["status"] != "waiting":
        return
    m = next((m for m in _matches(t) if m["id"] == a["mid"]), None)
    if not m or m["status"] != "checkin":
        return
    pid = m["colors"][col]
    if pid not in m["in"]:
        m["in"].append(pid)
        if len(m["in"]) == 2:
            m["status"] = "playing"
            r["status"] = "playing"
            r["last_at"] = time.time()
        api._bump(r)
        _changed()


def tick(now):
    t = _data["current"]
    dirty = False
    if t["status"] == "registration":
        players = t["players"]
        auto = t.get("auto", [])
        for pid in [pid for pid, p in players.items() if not p.get("bot") and pid not in auto and (now - p["seen"] > STALE
                    or (p.get("leaving") and now - p["leaving"] > LEAVE_GRACE))]:
            del players[pid]
            dirty = True
        humans = [pid for pid, p in players.items() if not p.get("bot")]
        host = _host(t, now)
        if host != t.get("host_seen"):  # chủ phòng đổi do mất kết nối/rời đi: đẩy ngay cho mọi trang
            t["host_seen"] = host
            dirty = True
        if not humans:  # hết người thật: bot cũng về
            for pid in [pid for pid, p in players.items() if p.get("bot")]:
                del players[pid]
                dirty = True
        else:  # ghế chờ không đếm giờ: chỉ khai mạc khi chủ phòng bấm Battle
            bots = [pid for pid, p in players.items() if p.get("bot")]
            if bots and secrets.randbelow(10) == 0:  # bot thỉnh thoảng chọc người thật
                if secrets.randbelow(3):
                    _event("chat", secrets.choice(bots), text=secrets.choice(TAUNTS))
                else:
                    to = secrets.choice(humans)
                    _event("throw", secrets.choice(bots), to=to, to_name=_pub(to)["name"], item=secrets.choice(ITEMS[:5]))
    elif t["status"] == "running":
        if t.get("next_at") and now >= t["next_at"]:  # cả vòng trước đã xong: mở vòng kế cùng lúc
            t["next_at"] = None
            for m in _matches(t):
                if m["status"] == "pending" and m["a"] and m["b"]:
                    _open_room(t, m)
            dirty = True
        for m in _matches(t):
            r = api._rooms.get(m["room"]) if m["room"] else None
            if m["status"] == "checkin" and now > m["checkin_until"]:
                if len(m["in"]) == 1:
                    _decide(t, m, m["in"][0], "noshow", now)
                else:
                    _decide(t, m, secrets.choice([m["a"], m["b"]]), "coin", now)
                if r:
                    w = "X" if m["colors"]["X"] == m["winner"] else "O"
                    api._finish(r, w, "noshow" if m["reason"] == "noshow" else "coin")
                    api._bump(r)
                dirty = True
            elif m["status"] == "playing" and r:
                api._check_timeout(r, now)
                if r["status"] == "finished" and not r["winner"] and now - r["last_at"] > REPLAY_AFTER:
                    # hoà trong trận loại trực tiếp: đánh lại ván quyết định, đổi màu
                    r["players"]["X"], r["players"]["O"] = r["players"]["O"], r["players"]["X"]
                    m["colors"] = {"X": m["colors"]["O"], "O": m["colors"]["X"]}
                    m["game_no"] += 1
                    r["game_no"] = m["game_no"]
                    m["moves"] = []
                    api._new_game(r)
                    api._bump(r)
                    dirty = True
        if t is not _data["current"]:
            dirty = True
    # phòng các trận đã xong: giữ 10 phút cho người xem lại rồi bỏ
    for c in [c for c, r in api._rooms.items() if r.get("arena") and r["status"] == "finished"
              and r["winner"] and now - r["touched"] > 600]:
        del api._rooms[c]
    if dirty:
        _changed()


# ── Trình bày ───────────────────────────────────────────────
def _match_view(t, m, pid):
    a, b = (_pub(m["a"]) if m["a"] else None), (_pub(m["b"]) if m["b"] else None)
    v = {"id": m["id"], "r": m["r"], "i": m["i"], "a": a, "b": b, "status": m["status"], "winner": m["winner"],
         "reason": m["reason"], "why": REASONS.get(m["reason"]), "room": m["room"] if m["status"] != "pending" else None,
         "game_no": m["game_no"], "checkin_left": max(0, m["checkin_until"] - time.time()) if m["status"] == "checkin" else None}
    if m["colors"]:
        v["x"] = m["colors"]["X"]
    if pid and pid in (m["a"], m["b"]):
        v["mine"] = True
    return v


def _bracket(t, pid):
    return [{"name": _round_name(t, r), "matches": [_match_view(t, m, pid) for m in rnd]} for r, rnd in enumerate(t["rounds"])]


def _state(pid, sk):
    t = _data["current"]
    now = time.time()
    me = None
    if pid:
        p = _data["profiles"].get(pid)
        me = {"id": pid, "name": p["name"], "avatar": p["avatar"], "titles": p["titles"]} if p else {"id": pid}
        reg = t["players"].get(pid)
        me["registered"] = bool(reg)
        me["ready"] = bool(reg and reg["ready"])
        me["auto"] = pid in t.get("auto", [])
        if t["status"] == "running":
            mine = [m for m in _matches(t) if pid in (m["a"], m["b"])]
            alive = [m for m in mine if m["status"] != "done" or m["winner"] == pid]
            me["eliminated"] = bool(mine) and not alive
            cur = next((m for m in mine if m["status"] in ("checkin", "playing")), None)
            if cur:
                opp = cur["b"] if cur["a"] == pid else cur["a"]
                me["match"] = {"id": cur["id"], "room": cur["room"], "token": sk, "round": _round_name(t, cur["r"]),
                               "opponent": _pub(opp), "status": cur["status"],
                               "color": "X" if cur["colors"]["X"] == pid else "O",
                               "checkin_left": max(0, cur["checkin_until"] - now) if cur["status"] == "checkin" else None}
            elif mine and alive:
                me["waiting_next"] = True
    titles = {}
    for h in _data["hall"]:
        titles[h["champion"]["id"]] = titles.get(h["champion"]["id"], 0) + 1
    champ = _data["hall"][-1] if _data["hall"] else None
    last = _data["last"]
    return {
        "ok": True, "version": _version, "now": now,
        "settings": {"rule": RULE, "size": SIZE, "timer": TIMER, "min": MIN_PLAYERS,
                     "checkin": CHECKIN, "avatars": AVATARS},
        "tournament": {
            "tid": t["tid"], "edition": t["edition"], "status": t["status"], "capacity": t["capacity"],
            "players": sorted(({**_pub(k), "ready": v["ready"], "online": bool(v.get("bot")) or k in t.get("auto", []) or (now - v["seen"] < ONLINE and not v.get("leaving")), "joined": v["joined"],
                                "titles": titles.get(k, 0)} for k, v in t["players"].items()), key=lambda x: x["joined"]),
            "host": _host(t) if t["status"] == "registration" else None,
            "rounds": _bracket(t, pid), "size": t.get("size"), "started": t.get("started"), "bracket": t.get("bracket"), "dropped": t.get("dropped", []),
            "next_in": max(0, t["next_at"] - now) if t.get("next_at") else None,
        },
        "events": list(_events),
        "me": me,
        "champion": champ and {**champ, "titles": titles.get(champ["champion"]["id"], 0)},
        "last": last and {"tid": last["tid"], "edition": last["edition"], "size": last.get("size"),
                          "finished_at": last.get("finished_at"), "champion": _pub(last["champion"]),
                          "runner_up": _pub(last["runner_up"]) if last["runner_up"] else None,
                          "rounds": _bracket(last, pid)},
    }


# ── API ─────────────────────────────────────────────────────
def _body_ident():
    d = request.get_json(silent=True) or {}
    pid, sk = _ident(d.get("key"))
    return d, pid, sk


@api.bp.route("/arena", methods=["GET"])
def arena_state():
    pid, sk = _ident(request.headers.get("X-Arena-Key"))
    try:
        since = int(request.args.get("v", -1))
    except ValueError:
        since = -1
    started = time.time()
    got = api._waiters.acquire(blocking=False)
    try:
        with api._lock:
            _ensure()
            end = time.time() + (api.WAIT_MAX if got else 0)
            reg = pid and _data["current"]["players"].get(pid)
            if reg and reg.get("leaving") and started > reg["leaving"]:
                reg.pop("leaving")  # tải lại trang xong: vẫn giữ ghế (và quyền chủ phòng)
                _changed()
            while True:
                now = time.time()
                reg = pid and _data["current"]["players"].get(pid)
                if reg:
                    reg["seen"] = now
                if _version != since or now >= end:
                    break
                _ensure()
                api._cond.wait(min(end - now, 5))
            body = _state(pid, sk)
            body["waited"] = got
            return jsonify(body)
    finally:
        if got:
            api._waiters.release()


@api.bp.route("/arena/profile", methods=["POST"])
def arena_profile_save():
    d, pid, sk = _body_ident()
    if not pid:
        return api._err("Thiếu mã kỳ thủ.")
    with api._lock:
        _ensure()
        p = _profile(pid, sk, d.get("name"), d.get("avatar"))
        reg = _data["current"]["players"].get(pid)
        if reg:
            reg.update(name=p["name"], avatar=p["avatar"])
        _changed()
        return jsonify({"ok": True})


@api.bp.route("/arena/join", methods=["POST"])
def arena_join():
    d, pid, sk = _body_ident()
    if not pid:
        return api._err("Thiếu mã kỳ thủ.")
    with api._lock:
        _ensure()
        t = _data["current"]
        if t["status"] != "registration":
            return api._err("Giải đang thi đấu, hãy chờ kỳ sau.")
        if pid in t.get("kicked", []):
            return api._err("Chủ phòng đã mời bạn ra khỏi giải này. Hãy chờ kỳ sau nhé!", 403)
        p = _profile(pid, sk, d.get("name"), d.get("avatar"))
        if pid in t["players"]:
            t["players"][pid]["seen"] = time.time()
            t["players"][pid].pop("leaving", None)
            return jsonify({"ok": True, "already": True})
        if len(t["players"]) >= t["capacity"]:
            return api._err("Giải đã đủ chỗ. Hãy chờ kỳ sau nhé!")
        now = time.time()
        t["players"][pid] = {"name": p["name"], "avatar": p["avatar"], "ready": True, "seen": now, "joined": now}
        tick(now)
        _changed()
        return jsonify({"ok": True})


@api.bp.route("/arena/ready", methods=["POST"])
def arena_ready():
    d, pid, _ = _body_ident()
    with api._lock:
        _ensure()
        t = _data["current"]
        reg = pid and t["players"].get(pid)
        if t["status"] != "registration" or not reg:
            return api._err("Bạn chưa đăng ký giải này.")
        reg["ready"] = bool(d.get("ready", True))
        reg["seen"] = time.time()
        tick(time.time())
        _changed()
        return jsonify({"ok": True})


@api.bp.route("/arena/leave", methods=["POST"])
def arena_leave():
    """Rời ghế chờ. soft=true (trang bị đóng/tải lại, gửi bằng sendBeacon): rời sau LEAVE_GRACE giây nếu không quay lại."""
    d, pid, _ = _body_ident()
    with api._lock:
        _ensure()
        t = _data["current"]
        if t["status"] != "registration" or not pid or pid not in t["players"]:
            return api._err("Bạn không ở trong danh sách đăng ký.")
        if d.get("soft"):
            t["players"][pid]["leaving"] = time.time()
            _changed()
            return jsonify({"ok": True, "pending": True})
        del t["players"][pid]
        tick(time.time())
        _changed()
        return jsonify({"ok": True})


@api.bp.route("/arena/bot", methods=["POST"])
def arena_add_bot():
    """Bấm ghế trống trong ghế chờ → thêm một Bot AI ngay."""
    _, pid, _ = _body_ident()
    with api._lock:
        _ensure()
        t = _data["current"]
        if t["status"] != "registration":
            return api._err("Giải đang thi đấu, hãy chờ kỳ sau.")
        if not pid or pid not in t["players"]:
            return api._err("Vào ghế chờ trước rồi mới mời bot được nhé.", 403)
        if len(t["players"]) >= t["capacity"]:
            return api._err("Ghế chờ đã kín chỗ.")
        now = time.time()
        t["players"][pid]["seen"] = now
        if not _add_bots(t, 1, now):
            return api._err("Hết Bot AI để mời rồi 😅")
        _changed()
        return jsonify({"ok": True})


@api.bp.route("/arena/kick", methods=["POST"])
def arena_kick_bot():
    """Chủ phòng mời một người (bot hoặc người thật) ra khỏi ghế chờ; người thật bị mời ra không vào lại được kỳ này."""
    d, pid, _ = _body_ident()
    with api._lock:
        _ensure()
        t = _data["current"]
        if t["status"] != "registration":
            return api._err("Giải đang thi đấu, không đổi người được nữa.")
        if not pid or pid != _host(t):
            return api._err("Chỉ chủ phòng mới mời người khác ra được.", 403)
        tid = str(d.get("id") or "")
        target = t["players"].get(tid)
        if not target:
            return api._err("Người này không còn ở ghế chờ.")
        if tid == pid:
            return api._err("Chủ phòng muốn đi thì bấm Rời ghế nhé.")
        del t["players"][tid]
        if not target.get("bot"):
            t.setdefault("kicked", []).append(tid)
            _event("chat", pid, text=f"đã mời {target['name']} ra khỏi ghế chờ 👋")
        t["players"][pid]["seen"] = time.time()
        _changed()
        return jsonify({"ok": True})


@api.bp.route("/arena/battle", methods=["POST"])
def arena_battle():
    """Chủ phòng bấm Battle: thiếu người thì Bot AI vào cho đủ rồi khai mạc ngay."""
    _, pid, _ = _body_ident()
    with api._lock:
        _ensure()
        t = _data["current"]
        if t["status"] != "registration":
            return api._err("Giải đã khai mạc rồi.")
        if not pid or pid != _host(t):
            return api._err("Chỉ chủ phòng mới bấm Battle được.", 403)
        now = time.time()
        t["players"][pid]["seen"] = now
        _add_bots(t, MIN_PLAYERS - len(_eligible(t, now)), now)
        if len(_eligible(t, now)) < 2:
            return api._err("Chưa đủ người để khai mạc.")
        _start(t, now)
        _changed()
        return jsonify({"ok": True})


@api.bp.route("/arena/hall", methods=["GET"])
def arena_hall():
    with api._lock:
        _ensure()
        counts = {}
        for h in _data["hall"]:
            counts[h["champion"]["id"]] = counts.get(h["champion"]["id"], 0) + 1
        hall = [{**h, "champion": _pub(h["champion"]["id"]) if h["champion"]["id"] in _data["profiles"] else h["champion"],
                 "titles": counts[h["champion"]["id"]]} for h in reversed(_data["hall"])]
        kings = sorted(({**_pub(k), "titles": v} for k, v in counts.items()), key=lambda x: -x["titles"])[:10]
        return jsonify({"ok": True, "hall": hall, "kings": kings, "archive": [
            {**a, "champion": _pub(a["champion"]), "runner_up": _pub(a["runner_up"]) if a["runner_up"] else None}
            for a in _data["archive"]]})


@api.bp.route("/arena/profile", methods=["GET"])
def arena_profile():
    pid = request.args.get("id") or _ident(request.headers.get("X-Arena-Key"))[0]
    with api._lock:
        _ensure()
        p = pid and _data["profiles"].get(pid)
        if not p:
            return jsonify({"ok": True, "profile": None})
        return jsonify({"ok": True, "profile": {
            "id": pid, "name": p["name"], "avatar": p["avatar"], "apps": p["apps"], "wins": p["wins"], "losses": p["losses"],
            "titles": p["titles"], "best": p["best"], "best_name": "Vô địch" if p["best"] == 1 else ROUND_NAMES.get(p["best"]),
            "history": p["history"], "badges": _badges(p)}})


def room_event(r, kind, who, bump=True, **kw):
    r["ev_seq"] = r.get("ev_seq", 0) + 1
    ev = r.setdefault("events", [])
    ev.append({"id": r["ev_seq"], "t": time.time(), "kind": kind, "from": who, **kw})
    del ev[:-30]
    if bump:
        api._bump(r)


def aud_id(viewer):
    """Mã công khai của một khán giả trong phòng (băm từ mã trình duyệt, không suy ngược được)."""
    return hashlib.sha256(("aud:" + viewer).encode()).hexdigest()[:10]


def seat_audience(r, viewer, key, now):
    """api.room_state gọi (giữ khoá) cho người xem: ngồi vào hàng ghế khán giả, tên/avatar lấy từ thẻ kỳ thủ nếu có."""
    pid, _ = _ident(key)
    p = _data["profiles"].get(pid) if pid else None
    name, avatar = (p["name"], p["avatar"]) if p else ("Khán giả", "👀")
    aud = r.setdefault("audience", {})
    old = aud.get(viewer)
    back = not old or now - old["t"] > api.ONLINE_GRACE
    aud[viewer] = {"id": aud_id(viewer), "pid": pid if p else None, "name": name, "avatar": avatar, "t": now,
                   "since": now if back else old["since"]}
    for k in [k for k, v in aud.items() if now - v["t"] > 300]:
        del aud[k]
    if back or old["name"] != name or old["avatar"] != avatar:
        api._bump(r)


def audience(r, now):
    rows = sorted((v for v in r.get("audience", {}).values() if now - v["t"] < api.ONLINE_GRACE), key=lambda v: v["since"])
    return [{"id": v["id"], "name": v["name"], "avatar": v["avatar"]} for v in rows[:30]]


def _spot(d):
    """Chỗ thả sticker: x, y theo % khung (0–100), None nếu không có/không hợp lệ."""
    try:
        x, y = float(d.get("x")), float(d.get("y"))
    except (TypeError, ValueError):
        return None
    return {"x": round(x, 1), "y": round(y, 1)} if 0 <= x <= 100 and 0 <= y <= 100 else None


@api.bp.route("/arena/react", methods=["POST"])
def arena_react():
    """Đấu trường: chat chung (bong bóng trên avatar) hoặc kéo thả sticker — ném đồ / cầu an — vào avatar hay một chỗ bất kì."""
    d, pid, _ = _body_ident()
    kind = d.get("kind")
    with api._lock:
        _ensure()
        if not pid or pid not in _data["profiles"]:
            return api._err("Hãy tạo thẻ kỳ thủ trước.")
        if _spam(pid, time.time()):
            return api._err("Từ từ thôi, nói nhanh quá! 😅", 429)
        if kind == "chat":
            text = _text(d.get("text"))
            if not text:
                return api._err("Chưa nhập gì cả.")
            _event("chat", pid, text=text)
            return jsonify({"ok": True})
        if kind not in ("throw", "pray") or (kind == "throw" and d.get("item") not in ITEMS):
            return api._err("Hành động không hợp lệ.")
        to = str(d.get("to") or "")
        where = {"to": to, "to_name": _pub(to)["name"]} if to in _data["profiles"] else _spot(d)
        if not where:
            return api._err("Thả sticker vào đâu vậy?")
        _event(kind, pid, **where, **({"item": d["item"]} if kind == "throw" else {}))
        return jsonify({"ok": True})


@api.bp.route("/caro/rooms/<code>/react", methods=["POST"])
def room_react(code):
    """Phòng đấu: chat, kéo thả sticker lên sàn (tự ẩn sau 3 giây), vào thẻ kỳ thủ hay khán giả, tụng kinh cầu an cho một bên."""
    d = request.get_json(silent=True) or {}
    pid, _ = _ident(d.get("key"))
    kind = d.get("kind")
    with api._lock:
        _ensure()
        r = api._rooms.get(code.upper())
        if not r:
            return api._err("Phòng đã đóng hoặc không tồn tại.", 404)
        viewer = str(d.get("viewer") or request.remote_addr)[:40]
        if _spam(pid or viewer, time.time()):
            return api._err("Từ từ thôi! 😅", 429)
        who = _pub(pid) if pid and pid in _data["profiles"] else {"id": None, "name": "Khán giả", "avatar": "👀"}
        seat = api._who(r, str(d.get("token") or ""))
        if seat:
            who.update(name=r["players"][seat]["name"], col=seat)
        else:
            who["aud"] = aud_id(viewer)
        target = d.get("target") if d.get("target") in ("X", "O") and r["players"].get(d.get("target")) else None
        if kind == "chat":
            text = _text(d.get("text"))
            if not text:
                return api._err("Chưa nhập gì cả.")
            room_event(r, "chat", who, text=text)
        elif kind == "throw":
            if d.get("item") not in ITEMS:
                return api._err("Ném gì vậy?")
            aud = next((v for v in r.get("audience", {}).values() if v["id"] == d.get("to")), None)
            if target:
                where = {"target": target, "to_name": r["players"][target]["name"]}
            elif aud:
                where = {"to": aud["id"], "to_name": aud["name"]}
            else:
                where = _spot(d) or {"x": secrets.randbelow(80) + 10, "y": secrets.randbelow(80) + 10}
            room_event(r, "throw", who, item=d["item"], **where)
        elif kind == "pray":
            if not target:
                return api._err("Cầu an cho ai? Thả 🙏 lên thẻ kỳ thủ nhé.")
            room_event(r, "pray", who, target=target, to_name=r["players"][target]["name"])
        else:
            return api._err("Hành động không hợp lệ.")
        return jsonify({"ok": True})


# ── Trợ lý ZEROXAI đánh hộ (tool games.arena_autoplay trong /chat) ──
def autopilot(key, on=True):
    """Bật/tắt đánh hộ cho kỳ thủ có mã `key` (mã bí mật của trình duyệt người ra lệnh). Trả {ok, text} hoặc {ok: False, error}.
    Chỉ có hiệu lực trong giải đang mở; giải sau phải nhờ lại."""
    pid, sk = _ident(key)
    if not pid:
        return {"ok": False, "error": "Trình duyệt này chưa có mã kỳ thủ Đấu trường. Mở /games?g=arena, đặt tên rồi vào ghế chờ, sau đó nhờ lại nhé."}
    with api._lock:
        _ensure()
        t = _data["current"]
        auto = t.setdefault("auto", [])
        prof = _data["profiles"].get(pid)
        if not on:
            if pid in auto:
                auto.remove(pid)
            for m in _matches(t) if t["status"] == "running" else []:
                r = api._rooms.get(m["room"]) if m["room"] and m["status"] in ("checkin", "playing") else None
                if r and pid in (m["a"], m["b"]):
                    col = "X" if m["colors"]["X"] == pid else "O"
                    r["players"][col].pop("auto", None)
                    api._bump(r)
            _changed()
            return {"ok": True, "text": "Đã thôi đánh hộ. Từ giờ bạn tự đánh nhé — vào Đấu trường để tiếp tục."}
        if t["status"] == "registration":
            if pid not in t["players"]:
                if pid in t.get("kicked", []):
                    return {"ok": False, "error": "Chủ phòng đã mời bạn ra khỏi giải này nên không đánh hộ được. Chờ kỳ sau nhé!"}
                if not prof or not prof.get("name"):
                    return {"ok": False, "error": "Bạn chưa có hồ sơ kỳ thủ. Mở /games?g=arena, đặt tên rồi vào ghế chờ, sau đó nhờ lại nhé."}
                if len(t["players"]) >= t["capacity"]:
                    return {"ok": False, "error": "Giải đã đủ chỗ, chờ kỳ sau nhé."}
                now = time.time()
                # "seen" lùi ONLINE giây: chưa mở trang Đấu trường thì không làm chủ phòng (không ai ở đó bấm Battle)
                t["players"][pid] = {"name": prof["name"], "avatar": prof["avatar"], "ready": True, "seen": now - ONLINE, "joined": now}
            t["players"][pid]["ready"] = True
            if pid not in auto:
                auto.append(pid)
            tick(time.time())
            _changed()
            return {"ok": True, "text": (f"Đã giữ ghế cho **{prof['name']}** ở Đấu trường kỳ {t['edition']}. Khi chủ phòng bấm Battle, "
                                         "mình sẽ đánh hộ bạn từng trận bằng mức mạnh nhất — bạn có thể đóng trang. "
                                         "Muốn tự đánh lại thì nói \"thôi đánh hộ\".")}
        mine = [m for m in _matches(t) if pid in (m["a"], m["b"])]
        alive = [m for m in mine if m["status"] != "done" or m["winner"] == pid]
        if not mine or not alive:
            return {"ok": False, "error": "Bạn không còn trong giải đang đấu (chưa đăng ký hoặc đã bị loại). Chờ kỳ sau rồi nhờ lại nhé."}
        if pid not in auto:
            auto.append(pid)
        cur = next((m for m in mine if m["status"] in ("checkin", "playing")), None)
        r = cur and api._rooms.get(cur["room"])
        if r:
            col = "X" if cur["colors"]["X"] == pid else "O"
            r["players"][col]["auto"] = AUTO_LEVEL
            if cur["status"] == "checkin" and pid not in cur["in"]:
                cur["in"].append(pid)
                if len(cur["in"]) == 2:
                    cur["status"] = "playing"
                    r["status"] = "playing"
                    r["last_at"] = time.time()
            api._bump(r)
        _changed()
        if cur:
            opp = _pub(cur["b"] if cur["a"] == pid else cur["a"])["name"]
            return {"ok": True, "text": f"Đang đánh hộ bạn trận **{_round_name(t, cur['r'])}** với **{opp}**, sau đó đánh tiếp các vòng sau tới hết giải."}
        return {"ok": True, "text": "Đã nhận đánh hộ: vòng kế tiếp mở là mình vào đánh thay bạn tới hết giải."}


def _tool_autoplay(args, ctx):
    on = str(args.get("on", True)).lower() not in ("false", "0", "off", "no", "tắt")
    res = autopilot(ctx.get("arena_key"), on)
    if res.get("ok"):
        return {"ok": True, "summary": "Đánh cờ hộ: " + ("đã bật" if on else "đã tắt"), "output_text": res["text"]}
    return res


TOOLS = {
    "games.arena_autoplay": {
        "module_id": "chat",
        "permission": None,
        "description": ("Nhờ ZEROXAI ĐÁNH CỜ CARO HỘ người dùng ở Đấu trường World Cup (/games?g=arena), dùng chính ghế/kỳ thủ "
                        "của họ, mức mạnh nhất. on=false để thôi đánh hộ. Ví dụ: 'đánh cờ hộ tôi', 'thôi đánh hộ'."),
        "params": {"on": "true để bật (mặc định), false để tắt"},
        "handler": _tool_autoplay,
    },
}
