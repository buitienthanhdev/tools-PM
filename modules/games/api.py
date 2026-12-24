"""/api/games/caro/* — cờ caro online 2 người, phòng giữ trong bộ nhớ (mất khi khởi động lại server).

Không cần đăng nhập: mỗi ghế có token ngẫu nhiên (trình duyệt giữ trong localStorage). Người thứ ba trở đi là
khán giả. Cập nhật thời gian thực bằng long-poll: GET .../rooms/<mã>?v=<phiên bản> chờ tối đa ~20 giây đến khi
phòng đổi; số kết nối chờ có giới hạn để không chiếm hết luồng của waitress (vượt thì trả ngay, client tự hỏi lại).
"""

import random
import secrets
import threading
import time

from flask import Blueprint, jsonify, request

from . import caro

bp = Blueprint("games", __name__, url_prefix="/api/games")

MAX_ROOMS = 300
ROOM_IDLE = 45 * 60  # phòng không ai hỏi tới quá 45 phút thì xoá
ONLINE_GRACE = 12  # giây không thấy hỏi phòng → coi là mất kết nối
WAIT_MAX = 20
TIMERS = (0, 15, 30, 60, 120)
_waiters = threading.BoundedSemaphore(24)
_lock = threading.Lock()
_cond = threading.Condition(_lock)
_rooms = {}


def _err(msg, status=400):
    return jsonify({"ok": False, "error": msg}), status


def _name(v, fallback):
    s = " ".join(str(v or "").split())[:24]
    return s or fallback


def _code():
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    while True:
        c = "".join(random.choice(alphabet) for _ in range(5))
        if c not in _rooms:
            return c


def _sweep(now):
    for c in [c for c, r in _rooms.items() if now - r["touched"] > ROOM_IDLE]:
        del _rooms[c]


def _seat(token, name):
    return {"token": token, "name": name, "score": 0, "seen": time.time()}


def _bump(r):
    r["version"] += 1
    r["touched"] = time.time()
    _cond.notify_all()


def _new_game(r):
    r.update(moves=[], board={}, status="playing" if all(r["players"].values()) else "waiting", winner=None, line=None,
             reason=None, pending={}, last_at=time.time(), forbidden=[])


def _turn(r):
    return "X" if len(r["moves"]) % 2 == 0 else "O"


def _actor(r):
    """Màu của ghế phải đi lúc này (khai cuộc swap: người cầm X đặt cả 3 quân đầu)."""
    if r["status"] == "choose":
        return "O"
    if r["opening"] == "swap" and len(r["moves"]) < 3:
        return "X"
    return _turn(r)


def _who(r, token):
    for col in ("X", "O"):
        s = r["players"][col]
        if s and token and secrets.compare_digest(s["token"], token):
            return col
    return None


def _finish(r, winner, reason, line=None):
    r.update(status="finished", winner=winner, reason=reason, line=line, pending={})
    if winner:
        r["players"][winner]["score"] += 1


def _check_timeout(r, now):
    if r["status"] == "playing" and r["timer"] and r["moves"] and now > r["last_at"] + r["timer"]:
        loser = _actor(r)
        _finish(r, caro.other(loser), "timeout")
        _bump(r)


def _refresh_forbidden(r):
    r["forbidden"] = (caro.forbidden_points(r["board"], r["size"])
                      if r["rule"] == "renju" and r["status"] == "playing" and _turn(r) == "X" else [])


def _view(r, token):
    now = time.time()
    you = _who(r, token)
    if you:
        r["players"][you]["seen"] = now
    players = {}
    for col in ("X", "O"):
        s = r["players"][col]
        players[col] = s and {"name": s["name"], "score": s["score"], "online": now - s["seen"] < ONLINE_GRACE}
    deadline = (r["last_at"] + r["timer"]) if r["timer"] and r["status"] == "playing" and r["moves"] else None
    return {
        "ok": True, "code": r["code"], "version": r["version"], "rule": r["rule"], "size": r["size"],
        "opening": r["opening"], "timer": r["timer"], "public": r["public"], "status": r["status"],
        "players": players, "you": you, "turn": _turn(r), "actor": _actor(r), "moves": r["moves"],
        "winner": r["winner"], "reason": r["reason"], "line": r["line"], "pending": r["pending"],
        "forbidden": r["forbidden"], "game_no": r["game_no"],
        "remaining": max(0.0, deadline - now) if deadline else None,
        "spectators": sum(1 for t in r["watchers"].values() if now - t < ONLINE_GRACE),
    }


# ── API ──────────────────────────────────────────────────────
@bp.route("/caro/rooms", methods=["GET"])
def list_rooms():
    now = time.time()
    with _lock:
        _sweep(now)
        rows = [{"code": r["code"], "host": r["players"]["X"]["name"] if r["players"]["X"] else r["players"]["O"]["name"],
                 "rule": r["rule"], "size": r["size"], "opening": r["opening"], "timer": r["timer"],
                 "status": r["status"], "players": sum(1 for s in r["players"].values() if s)}
                for r in _rooms.values() if r["public"] and now - r["touched"] < 120]
    rows.sort(key=lambda x: (x["status"] != "waiting", x["code"]))
    return jsonify({"ok": True, "rooms": rows[:50]})


@bp.route("/caro/rooms", methods=["POST"])
def create_room():
    d = request.get_json(silent=True) or {}
    rule = d.get("rule") if d.get("rule") in caro.RULES else "freestyle"
    size = 15 if rule == "renju" else (d.get("size") if d.get("size") in caro.SIZES else 19)
    opening = d.get("opening") if d.get("opening") in caro.OPENINGS else "free"
    timer = d.get("timer") if d.get("timer") in TIMERS else 0
    side = d.get("side") if d.get("side") in ("X", "O", "random") else "random"
    if side == "random":
        side = random.choice("XO")
    now = time.time()
    with _lock:
        _sweep(now)
        if len(_rooms) >= MAX_ROOMS:
            return _err("Máy chủ đang có quá nhiều phòng, thử lại sau ít phút.", 503)
        token = secrets.token_urlsafe(18)
        r = {"code": _code(), "rule": rule, "size": size, "opening": opening, "timer": timer,
             "public": bool(d.get("public", True)), "players": {"X": None, "O": None}, "watchers": {},
             "version": 0, "touched": now, "game_no": 1}
        r["players"][side] = _seat(token, _name(d.get("name"), "Người chơi 1"))
        _new_game(r)
        _rooms[r["code"]] = r
        return jsonify({"ok": True, "code": r["code"], "token": token, "you": side})


@bp.route("/caro/rooms/<code>/join", methods=["POST"])
def join_room(code):
    d = request.get_json(silent=True) or {}
    with _lock:
        r = _rooms.get(code.upper())
        if not r:
            return _err("Không tìm thấy phòng (mã sai hoặc phòng đã đóng).", 404)
        col = _who(r, d.get("token"))
        if col:
            return jsonify({"ok": True, "code": r["code"], "token": d["token"], "you": col})
        free = [c for c in ("X", "O") if not r["players"][c]]
        if not free:
            return jsonify({"ok": True, "code": r["code"], "token": None, "you": None})  # khán giả
        token = secrets.token_urlsafe(18)
        r["players"][free[0]] = _seat(token, _name(d.get("name"), "Người chơi 2"))
        if r["status"] == "waiting":
            r["status"] = "playing"
            r["last_at"] = time.time()
        _bump(r)
        return jsonify({"ok": True, "code": r["code"], "token": token, "you": free[0]})


@bp.route("/caro/rooms/<code>", methods=["GET"])
def room_state(code):
    """Long-poll: trả ngay nếu phiên bản khác ?v, ngược lại chờ tới khi phòng đổi (tối đa WAIT_MAX giây)."""
    token = request.headers.get("X-Caro-Token") or ""
    try:
        since = int(request.args.get("v", -1))
    except ValueError:
        since = -1
    got = _waiters.acquire(blocking=False)
    try:
        with _lock:
            r = _rooms.get(code.upper())
            if not r:
                return _err("Phòng đã đóng hoặc không tồn tại.", 404)
            if not _who(r, token):
                r["watchers"][request.headers.get("X-Caro-Viewer", "")[:40] or request.remote_addr] = time.time()
            r["touched"] = time.time()
            end = time.time() + (WAIT_MAX if got else 0)
            while True:
                now = time.time()
                _check_timeout(r, now)
                if r["version"] != since or now >= end or r["code"] not in _rooms:
                    break
                wait = end - now
                if r["timer"] and r["status"] == "playing" and r["moves"]:
                    wait = min(wait, max(0.05, r["last_at"] + r["timer"] - now + 0.05))
                _cond.wait(wait)
            body = _view(r, token)
            body["waited"] = got
            return jsonify(body)
    finally:
        if got:
            _waiters.release()


def _room_and_player(code):
    d = request.get_json(silent=True) or {}
    r = _rooms.get(code.upper())
    if not r:
        return d, None, None, _err("Phòng đã đóng hoặc không tồn tại.", 404)
    col = _who(r, d.get("token"))
    if not col:
        return d, r, None, _err("Bạn đang xem, không phải người chơi trong phòng này.", 403)
    r["players"][col]["seen"] = time.time()
    return d, r, col, None


@bp.route("/caro/rooms/<code>/move", methods=["POST"])
def move(code):
    with _lock:
        d, r, col, err = _room_and_player(code)
        if err:
            return err
        _check_timeout(r, time.time())
        if r["status"] != "playing":
            return _err("Ván chưa bắt đầu hoặc đã kết thúc.")
        if _actor(r) != col:
            return _err("Chưa tới lượt bạn.")
        try:
            x, y = int(d.get("x")), int(d.get("y"))
        except (TypeError, ValueError):
            return _err("Toạ độ không hợp lệ.")
        n = r["size"]
        if not (0 <= x < n and 0 <= y < n):
            return _err("Ngoài bàn cờ.")
        if (x, y) in r["board"]:
            return _err("Giao điểm này đã có quân.")
        if r["moves"] and isinstance(d.get("n"), int) and d["n"] != len(r["moves"]):
            return _err("Bàn cờ vừa thay đổi, hãy xem lại.")
        msg = caro.opening_error(r["opening"], n, len(r["moves"]), x, y)
        if msg:
            return _err(msg)
        piece = _turn(r)
        if r["rule"] == "renju" and piece == "X":
            why = caro.forbidden(r["board"], n, x, y)
            if why:
                return _err(f"Nước cấm của X theo luật Renju ({why}).")
        r["board"][(x, y)] = piece
        r["moves"].append([x, y])
        r["last_at"] = time.time()
        r["pending"] = {}
        line = caro.winning_line(r["board"], n, r["rule"], x, y)
        if line:
            _finish(r, piece, "five", [list(c) for c in line])
        elif len(r["moves"]) >= n * n:
            _finish(r, None, "full")
        elif r["opening"] == "swap" and len(r["moves"]) == 3:
            r["status"] = "choose"
        _refresh_forbidden(r)
        _bump(r)
        return jsonify({"ok": True})


@bp.route("/caro/rooms/<code>/action", methods=["POST"])
def action(code):
    with _lock:
        d, r, col, err = _room_and_player(code)
        if err:
            return err
        _check_timeout(r, time.time())
        act = d.get("action")
        opp = caro.other(col)
        pend = r["pending"]

        if act == "rename":
            r["players"][col]["name"] = _name(d.get("name"), r["players"][col]["name"])
        elif act == "leave":
            if r["status"] == "playing" and r["moves"] and r["players"][opp]:
                _finish(r, opp, "left")
            r["players"][col] = None
            if not any(r["players"].values()):
                del _rooms[r["code"]]
                _cond.notify_all()
                return jsonify({"ok": True})
            if r["status"] != "finished":
                _new_game(r)
        elif act == "swap_choice":
            if r["status"] != "choose" or col != "O":
                return _err("Không phải lúc chọn màu.")
            if d.get("pick") == "X":  # người chọn lấy X: đổi ghế, người đặt 3 quân đầu thành O và đi nước 4
                r["players"]["X"], r["players"]["O"] = r["players"]["O"], r["players"]["X"]
            r["status"] = "playing"
            r["last_at"] = time.time()
            _refresh_forbidden(r)
        elif act == "resign":
            if r["status"] not in ("playing", "choose") or not r["players"][opp]:
                return _err("Không có ván nào đang diễn ra.")
            _finish(r, opp, "resign")
        elif act in ("undo", "draw"):
            if r["status"] != "playing" or not r["moves"]:
                return _err("Chưa thể làm việc này lúc này.")
            if act == "undo" and r["opening"] == "swap" and len(r["moves"]) <= 3:
                return _err("Không xin đi lại trong lúc khai cuộc Swap.")
            pend[act] = col
        elif act in ("undo_reply", "draw_reply"):
            kind = act[:-6]
            if pend.get(kind) != opp:
                return _err("Không có đề nghị nào để trả lời.")
            del pend[kind]
            if d.get("accept"):
                if kind == "draw":
                    _finish(r, None, "draw")
                else:
                    # bỏ nước cho tới khi lại tới lượt người xin (1 hoặc 2 nước)
                    while r["moves"]:
                        x, y = r["moves"].pop()
                        r["board"].pop((x, y), None)
                        if _turn(r) == opp:
                            break
                    r["last_at"] = time.time()
                    _refresh_forbidden(r)
        elif act == "rematch":
            if r["status"] != "finished":
                return _err("Ván hiện tại chưa kết thúc.")
            pend.setdefault("rematch", [])
            if col not in pend["rematch"]:
                pend["rematch"].append(col)
            if not r["players"][opp] or len(pend["rematch"]) == 2:
                # ván mới: hai người đổi màu, người đi trước luân phiên
                if r["players"][opp]:
                    r["players"]["X"], r["players"]["O"] = r["players"]["O"], r["players"]["X"]
                r["game_no"] += 1
                _new_game(r)
        elif act == "rematch_decline":
            pend.pop("rematch", None)
        else:
            return _err("Hành động không hợp lệ.")
        _bump(r)
        return jsonify({"ok": True})
