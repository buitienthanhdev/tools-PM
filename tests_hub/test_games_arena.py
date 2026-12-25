"""Caro World Cup (modules/games/arena.py): đăng ký, bốc thăm, loại trực tiếp, Bảng Vàng, xử lý vắng mặt/khôi phục."""

import json
import time

import pytest
from flask import Flask

from modules.games import api, arena


@pytest.fixture
def client(tmp_path, monkeypatch):
    api._rooms.clear()
    arena.reset(str(tmp_path / "arena.json"))
    app = Flask(__name__)
    app.register_blueprint(api.bp)
    yield app.test_client()
    arena.reset()


def key(i):
    return f"testplayer-key-{i:04d}-abcdef"


def st(c, k=None):
    return c.get("/api/games/arena?v=-999", headers={"X-Arena-Key": k} if k else {}).get_json()


def tick(dt=0.0):
    with api._lock:
        arena.tick(time.time() + dt)


def register(c, n, ready=True):
    ks = [key(i) for i in range(n)]
    for i, k in enumerate(ks):
        assert c.post("/api/games/arena/join", json={"key": k, "name": f"Kỳ thủ {i}", "avatar": "🦁"}).get_json()["ok"]
        if ready:
            c.post("/api/games/arena/ready", json={"key": k, "ready": True})
    return ks


def start(c, n):
    ks = register(c, n)
    tick()
    tick(arena.COUNTDOWN + 1)
    s = st(c, ks[0])
    assert s["tournament"]["status"] == "running", s["tournament"]
    return ks


def room(c, code, tok=""):
    return c.get(f"/api/games/caro/rooms/{code}?v=-1", headers={"X-Caro-Token": tok}).get_json()


def play_match(c, ks, winner_key=None):
    """Hai kỳ thủ của một trận đang mở cùng vào phòng; người cầm X (hoặc winner_key) xếp 5 quân."""
    mine = {k: st(c, k)["me"].get("match") for k in ks}
    mine = {k: m for k, m in mine.items() if m}
    k1 = winner_key or next(iter(mine))
    m1 = mine[k1]
    k2 = next(k for k, m in mine.items() if m["room"] == m1["room"] and k != k1)
    code, tok = m1["room"], {m1["color"]: m1["token"], mine[k2]["color"]: mine[k2]["token"]}
    room(c, code, tok["X"])
    s = room(c, code, tok["O"])
    assert s["status"] == "playing" and s["arena"]
    win = m1["color"]
    mv = lambda col, x, y: c.post(f"/api/games/caro/rooms/{code}/move", json={"token": tok[col], "x": x, "y": y})
    if win == "O":
        assert mv("X", 0, 0).status_code == 200
    for i in range(5):
        assert mv(win, 3 + i, 7).status_code == 200
        if i < 4:
            assert mv("O" if win == "X" else "X", 3 + i, 12 if win == "X" else 13).status_code == 200
    assert room(c, code)["winner"] == win
    return k1, k2


def test_identity_and_duplicate_registration(client):
    assert client.post("/api/games/arena/join", json={"key": "short"}).status_code == 400
    register(client, 1, ready=False)
    j = client.post("/api/games/arena/join", json={"key": key(0)}).get_json()
    assert j["already"]
    s = st(client, key(0))
    assert len(s["tournament"]["players"]) == 1 and s["me"]["registered"] and not s["me"]["ready"]
    assert "key" not in json.dumps(s) or key(0) not in json.dumps(s)  # khoá bí mật không bao giờ bị trả ra


def test_not_enough_players_keeps_registration_open(client):
    ks = register(client, 3)
    tick()
    s = st(client)
    assert s["tournament"]["status"] == "registration" and s["tournament"]["countdown"] is None
    client.post("/api/games/arena/join", json={"key": key(9)})
    client.post("/api/games/arena/ready", json={"key": key(9)})
    assert 0 < st(client)["tournament"]["countdown"] <= arena.COUNTDOWN
    # một người rời trước khai mạc: hết đủ người, đếm ngược huỷ
    client.post("/api/games/arena/leave", json={"key": ks[0]})
    s = st(client)
    assert s["tournament"]["status"] == "registration" and s["tournament"]["countdown"] is None
    assert len(s["tournament"]["players"]) == 3


def test_unready_and_stale_players_are_not_drawn(client):
    ks = register(client, 4)
    client.post("/api/games/arena/join", json={"key": key(7)})  # đăng ký nhưng không bấm sẵn sàng
    tick()
    tick(arena.COUNTDOWN + 1)
    t = st(client, ks[0])["tournament"]
    assert t["status"] == "running" and t["size"] == 4 and t["bracket"] == 4
    names = {p["name"] for m in t["rounds"][0]["matches"] for p in (m["a"], m["b"])}
    assert "Kỳ thủ 7" not in names and t["dropped"]
    assert client.post("/api/games/arena/join", json={"key": key(8)}).status_code == 400  # giải đã khoá


def test_full_odd_tournament_to_hall_of_fame(client, tmp_path):
    ks = start(client, 5)
    t = st(client, ks[0])["tournament"]
    assert t["bracket"] == 8 and [r["name"] for r in t["rounds"]] == ["Tứ kết", "Bán kết", "Chung kết"]
    first = t["rounds"][0]["matches"]
    byes = [m for m in first if m["reason"] == "bye"]
    assert len(byes) == 3 and all(m["b"] is None for m in byes)
    ids = [p["id"] for m in first for p in (m["a"], m["b"]) if p]
    assert len(ids) == len(set(ids)) == 5  # không ai bị bốc hai lần hay gặp chính mình
    rounds_played = 0
    while st(client)["tournament"]["status"] == "running":
        before = st(client)["tournament"]["edition"]
        play_match(client, ks)
        rounds_played += 1
        assert rounds_played < 10
        if st(client)["tournament"]["edition"] != before:
            break
    assert rounds_played == 4  # 1 trận tứ kết + 2 bán kết + chung kết
    s = st(client, ks[0])
    assert s["tournament"]["status"] == "registration" and s["tournament"]["edition"] == 2
    champ = s["last"]["champion"]
    assert s["champion"]["champion"]["id"] == champ["id"] and s["champion"]["size"] == 5
    hall = client.get("/api/games/arena/hall").get_json()
    assert len(hall["hall"]) == 1 and hall["hall"][0]["champion"]["name"] == champ["name"]
    prof = client.get(f"/api/games/arena/profile?id={champ['id']}").get_json()["profile"]
    assert prof["titles"] == 1 and prof["apps"] == 1 and prof["best_name"] == "Vô địch"
    assert {b["id"] for b in prof["badges"] if b["got"]} >= {"first_win", "champ", "semi", "quarter"}
    # tải lại máy chủ: Bảng Vàng và lịch sử còn nguyên, giải mới vẫn mở đăng ký
    arena.reset()
    api._rooms.clear()
    hall2 = client.get("/api/games/arena/hall").get_json()
    assert hall2["hall"][0]["tid"] == hall["hall"][0]["tid"] and len(hall2["archive"]) == 1
    assert st(client)["tournament"]["edition"] == 2
    with api._lock:  # ghi kết quả lần nữa cho cùng giải không tạo bản ghi trùng
        last = arena._data["last"]
        arena._finish_tournament(last, last["champion"], last["runner_up"], time.time())
        assert len(arena._data["hall"]) == 1


def test_sixteen_players_four_rounds(client):
    ks = start(client, 16)
    t = st(client)["tournament"]
    assert [r["name"] for r in t["rounds"]] == ["Vòng 1/8", "Tứ kết", "Bán kết", "Chung kết"]
    # nhiều trận cùng lúc: cả 8 trận vòng 1 mở phòng riêng
    rooms = {m["room"] for m in t["rounds"][0]["matches"]}
    assert len(rooms) == 8 and None not in rooms
    for _ in range(15):
        play_match(client, ks)
    assert st(client)["last"]["champion"]["id"]
    assert len(client.get("/api/games/arena/hall").get_json()["hall"]) == 1


def test_no_show_and_both_absent(client):
    ks = start(client, 4)
    matches = st(client)["tournament"]["rounds"][0]["matches"]
    me = {k: st(client, k)["me"]["match"] for k in ks}
    # trận 1: chỉ một người vào phòng
    m0 = matches[0]
    present = next(k for k in ks if me[k]["room"] == m0["room"])
    room(client, m0["room"], me[present]["token"])
    assert room(client, m0["room"])["status"] == "waiting"
    with api._lock:  # hết thời gian vào phòng của vòng 1
        for m in arena._data["current"]["rounds"][0]:
            m["checkin_until"] = time.time() - 1
    tick()
    t = st(client)["tournament"]
    m0v = t["rounds"][0]["matches"][0]
    assert m0v["reason"] == "noshow" and m0v["winner"] == arena._ident(present)[0]
    m1v = t["rounds"][0]["matches"][1]
    assert m1v["reason"] == "coin" and m1v["winner"] in (m1v["a"]["id"], m1v["b"]["id"])
    assert t["rounds"][1]["matches"][0]["status"] == "checkin"  # chung kết đã mở
    assert room(client, m0["room"])["status"] == "finished"


def test_resign_leave_and_fair_play_guards(client):
    ks = start(client, 4)
    me = {k: st(client, k)["me"]["match"] for k in ks}
    k1 = ks[0]
    code = me[k1]["room"]
    k2 = next(k for k in ks if k != k1 and me[k]["room"] == code)
    room(client, code, me[k1]["token"])
    room(client, code, me[k2]["token"])
    act = lambda k, a: client.post(f"/api/games/caro/rooms/{code}/action", json={"token": me[k]["token"], "action": a})
    assert act(k1, "undo").status_code == 400 and act(k1, "draw").status_code == 400 and act(k1, "rematch").status_code == 400
    # khán giả / người ngoài không đi được, không tự nhận thắng được
    assert client.post(f"/api/games/caro/rooms/{code}/move", json={"token": "x" * 32, "x": 1, "y": 1}).status_code == 403
    xk = k1 if me[k1]["color"] == "X" else k2
    ok = lambda k: client.post(f"/api/games/caro/rooms/{code}/move", json={"token": me[k]["token"], "x": 7, "y": 7})
    other = k2 if xk == k1 else k1
    assert ok(other).status_code == 400  # chưa tới lượt
    assert ok(xk).status_code == 200
    assert ok(other).status_code == 400  # trùng giao điểm
    assert act(k1, "leave").status_code == 200  # rời trận = bỏ cuộc
    s = st(client, k1)
    assert s["me"]["eliminated"]
    m = next(m for m in s["tournament"]["rounds"][0]["matches"] if m["room"] == code)
    assert m["winner"] == arena._ident(k2)[0] and m["reason"] == "left"


def test_timeout_forfeits_disconnected_player(client):
    ks = start(client, 4)
    me = {k: st(client, k)["me"]["match"] for k in ks}
    code = me[ks[0]]["room"]
    pair = [k for k in ks if me[k]["room"] == code]
    for k in pair:
        room(client, code, me[k]["token"])
    api._rooms[code]["last_at"] -= arena.TIMER + 1  # X không đi (mất kết nối) quá thời gian một nước
    tick()
    m = next(m for m in st(client)["tournament"]["rounds"][0]["matches"] if m["room"] == code)
    xk = next(k for k in pair if me[k]["color"] == "X")
    assert m["reason"] == "timeout" and m["winner"] != arena._ident(xk)[0]


def test_draw_replays_deciding_game(client):
    ks = start(client, 4)
    me = {k: st(client, k)["me"]["match"] for k in ks}
    code = me[ks[0]]["room"]
    for k in [k for k in ks if me[k]["room"] == code]:
        room(client, code, me[k]["token"])
    r = api._rooms[code]
    xname = r["players"]["X"]["name"]
    with api._lock:
        api._finish(r, None, "full")
        r["last_at"] -= arena.REPLAY_AFTER + 1
        arena.tick(time.time())
    s = room(client, code)
    assert s["status"] == "playing" and s["game_no"] == 2 and s["players"]["O"]["name"] == xname


def test_server_restart_restores_running_match(client):
    ks = start(client, 4)
    me = {k: st(client, k)["me"]["match"] for k in ks}
    code = me[ks[0]]["room"]
    pair = [k for k in ks if me[k]["room"] == code]
    for k in pair:
        room(client, code, me[k]["token"])
    xk = next(k for k in pair if me[k]["color"] == "X")
    ok = client.post(f"/api/games/caro/rooms/{code}/move", json={"token": me[xk]["token"], "x": 7, "y": 7})
    assert ok.status_code == 200
    arena.reset()  # mô phỏng khởi động lại: mất hết phòng và trạng thái trong bộ nhớ
    api._rooms.clear()
    s = room(client, code, me[xk]["token"])
    assert s["status"] == "playing" and s["moves"] == [[7, 7]] and s["you"] == "X" and s["arena"]["note"]
    t = st(client, ks[0])["tournament"]
    assert t["status"] == "running" and sum(1 for m in t["rounds"][0]["matches"] if m["room"]) == 2
