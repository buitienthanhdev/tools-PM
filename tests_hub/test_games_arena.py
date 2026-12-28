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
    monkeypatch.setattr(api, "BOT_DELAY", 0.005)
    arena._rl.clear()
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


def battle(c, k):
    return c.post("/api/games/arena/battle", json={"key": k})


def start(c, n):
    ks = register(c, n)
    assert battle(c, ks[0]).get_json()["ok"]
    s = st(c, ks[0])
    assert s["tournament"]["status"] == "running", s["tournament"]
    return ks


def room(c, code, tok=""):
    return c.get(f"/api/games/caro/rooms/{code}?v=-1", headers={"X-Caro-Token": tok}).get_json()


def play_match(c, ks, winner_key=None):
    """Hai kỳ thủ của một trận đang mở cùng vào phòng; người cầm X (hoặc winner_key) xếp 5 quân."""
    mine = {k: st(c, k)["me"].get("match") for k in ks}
    if not any(mine.values()):  # vòng trước vừa xong: vòng kế mở sau NEXT_ROUND giây
        tick(arena.NEXT_ROUND + 1)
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
    def mv(col, x, y):
        return c.post(f"/api/games/caro/rooms/{code}/move", json={"token": tok[col], "x": x, "y": y})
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
    assert len(s["tournament"]["players"]) == 1 and s["me"]["registered"] and s["me"]["ready"]
    assert "key" not in json.dumps(s) or key(0) not in json.dumps(s)  # khoá bí mật không bao giờ bị trả ra


def test_waiting_room_has_no_timer_and_everyone_leaving_cancels(client):
    ks = register(client, 5, ready=False)  # vào ghế chờ là sẵn sàng luôn
    tick(arena.STALE - 5)  # ghế chờ không đếm giờ: đủ người cũng không tự khai mạc
    s = st(client, ks[0])
    assert s["me"]["ready"] and s["tournament"]["status"] == "registration" and len(s["tournament"]["players"]) == 5
    assert s["tournament"]["host"] == arena._ident(ks[0])[0]
    client.post("/api/games/arena/leave", json={"key": ks[0]})  # chủ phòng rời ghế → người kế tiếp làm chủ phòng
    assert st(client)["tournament"]["host"] == arena._ident(ks[1])[0]
    for k in ks[1:]:
        client.post("/api/games/arena/leave", json={"key": k})
    s = st(client)
    assert s["tournament"]["status"] == "registration" and s["tournament"]["players"] == [] and s["tournament"]["host"] is None


def test_click_empty_seat_adds_bot_and_only_host_battles(client, monkeypatch):
    monkeypatch.setattr(arena, "CAPACITY", 6)
    arena.reset(arena.PATH)
    ks = register(client, 2)
    def add(k):
        return client.post("/api/games/arena/bot", json={"key": k})
    assert add(key(9)).status_code == 403  # chưa ngồi ghế chờ thì không mời bot được
    assert add(ks[1]).get_json()["ok"]
    t = st(client)["tournament"]
    assert len(t["players"]) == 3 and t["players"][-1]["bot"]
    for _ in range(3):
        add(ks[0])
    assert add(ks[0]).status_code == 400  # kín 6 ghế
    assert len(st(client)["tournament"]["players"]) == 6
    def kick(k, i):
        return client.post("/api/games/arena/kick", json={"key": k, "id": i})
    bot_id = next(p["id"] for p in st(client)["tournament"]["players"] if p.get("bot"))
    assert kick(ks[1], bot_id).status_code == 403  # chỉ chủ phòng mời bot ra
    assert kick(ks[0], arena._ident(ks[0])[0]).status_code == 400  # chủ phòng không tự đá mình
    assert kick(ks[0], bot_id).get_json()["ok"]
    t = st(client)["tournament"]
    assert len(t["players"]) == 5 and bot_id not in {p["id"] for p in t["players"]}
    assert add(ks[0]).get_json()["ok"]
    assert battle(client, ks[1]).status_code == 403  # chỉ chủ phòng bấm Battle
    assert battle(client, ks[0]).get_json()["ok"]
    t = st(client, ks[0])["tournament"]
    assert t["status"] == "running" and t["size"] == 6 and t["bracket"] == 8
    assert add(ks[0]).status_code == 400 and battle(client, ks[0]).status_code == 400


def test_host_kicks_humans_and_kicked_cannot_rejoin(client):
    ks = register(client, 3)
    def kick(k, i):
        return client.post("/api/games/arena/kick", json={"key": k, "id": i})
    assert kick(ks[1], arena._ident(ks[2])[0]).status_code == 403  # người thường không có dấu ✕
    assert kick(ks[0], arena._ident(ks[1])[0]).get_json()["ok"]  # chủ phòng đá được cả người thật
    s = st(client, ks[0])
    assert arena._ident(ks[1])[0] not in {p["id"] for p in s["tournament"]["players"]}
    assert any(e["kind"] == "chat" and "ra khỏi ghế chờ" in e.get("text", "") for e in s["events"])
    assert client.post("/api/games/arena/join", json={"key": ks[1]}).status_code == 403  # không vào lại giải này
    assert not st(client, ks[1])["me"]["registered"]


def test_host_passes_on_when_offline_or_page_closed(client):
    ks = register(client, 3)
    ids = [arena._ident(k)[0] for k in ks]
    players = arena._data["current"]["players"]
    players[ids[0]]["seen"] -= arena.ONLINE + 1  # chủ phòng mất mạng: người thứ 2 cầm trịch
    v = arena._version
    tick()
    assert arena._version != v  # đổi chủ phòng được đẩy ngay cho mọi trang
    assert st(client)["tournament"]["host"] == ids[1]
    assert battle(client, ks[0]).status_code == 403
    st(client, ks[0])  # quay lại: lấy lại quyền vì vào trước
    assert st(client)["tournament"]["host"] == ids[0]
    # đóng trang (sendBeacon soft) rồi tải lại ngay: vẫn giữ ghế
    assert client.post("/api/games/arena/leave", json={"key": ks[0], "soft": True}).get_json()["pending"]
    assert st(client)["tournament"]["host"] == ids[1]
    players[ids[0]]["leaving"] -= 0.1  # đồng hồ Windows nhảy ~16 ms: tải lại phải muộn hơn lúc đóng trang
    st(client, ks[0])
    tick(arena.LEAVE_GRACE + 1)
    assert st(client)["tournament"]["host"] == ids[0]
    # đóng trang hẳn: quá LEAVE_GRACE là mất ghế, người kế tiếp làm chủ phòng
    client.post("/api/games/arena/leave", json={"key": ks[0], "soft": True})
    tick(arena.LEAVE_GRACE + 1)
    t = st(client)["tournament"]
    assert ids[0] not in {p["id"] for p in t["players"]} and t["host"] == ids[1]
    assert battle(client, ks[1]).get_json()["ok"]


def test_bots_fill_when_not_enough_players(client, monkeypatch):
    monkeypatch.setattr(arena, "BOTS", tuple(b for b in arena.BOTS if b[3] == "easy"))  # trận bot–bot đánh nhanh
    ks = register(client, 1)
    assert battle(client, ks[0]).get_json()["ok"]  # chủ phòng bấm Battle khi mới có 1 người: bot vào cho đủ 4
    s = st(client, ks[0])
    assert s["tournament"]["status"] == "running" and s["tournament"]["size"] == 4
    bots = [p for p in s["tournament"]["players"] if p.get("bot")]
    assert len(bots) == 3 and all(p["name"].startswith("Bot") for p in bots)
    assert any(e["kind"] == "chat" and e["from"].get("bot") for e in s["events"])  # bot vào là chọc ngay
    # trận bot gặp bot tự đánh xong; trận của người thật chờ người đó vào phòng
    deadline = time.time() + 30
    while time.time() < deadline:
        ms = st(client)["tournament"]["rounds"][0]["matches"]
        if sum(m["status"] == "done" for m in ms) == 1:
            break
        time.sleep(0.2)
    ms = st(client)["tournament"]["rounds"][0]["matches"]
    botm = next(m for m in ms if not m.get("mine") and m["a"]["id"] != arena._ident(ks[0])[0] and m["b"]["id"] != arena._ident(ks[0])[0])
    assert botm["status"] == "done" and botm["reason"] == "five"
    me = s["me"]["match"]
    assert me["opponent"]["bot"]
    # người thật đấu với bot: vào phòng là bắt đầu ngay (bot luôn có mặt), bot tự đi khi tới lượt
    r = room(client, me["room"], me["token"])
    assert r["status"] == "playing"
    if me["color"] == "O":
        time.sleep(0.3)
        assert len(room(client, me["room"])["moves"]) == 1
    client.post(f"/api/games/caro/rooms/{me['room']}/action", json={"token": me["token"], "action": "resign"})
    r = room(client, me["room"])
    assert r["status"] == "finished" and any(e["kind"] == "chat" and e["from"].get("bot") for e in r["events"])
    assert st(client, ks[0])["me"]["eliminated"]


def test_unready_and_stale_players_are_not_drawn(client):
    ks = register(client, 4)
    client.post("/api/games/arena/join", json={"key": key(7)})
    client.post("/api/games/arena/ready", json={"key": key(7), "ready": False})  # huỷ sẵn sàng
    assert battle(client, ks[0]).get_json()["ok"]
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
    assert t["next_in"] is not None and t["rounds"][1]["matches"][0]["status"] == "pending"  # chờ cả vòng
    tick(arena.NEXT_ROUND + 1)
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
    def act(k, a):
        return client.post(f"/api/games/caro/rooms/{code}/action", json={"token": me[k]["token"], "action": a})
    assert act(k1, "undo").status_code == 400 and act(k1, "draw").status_code == 400 and act(k1, "rematch").status_code == 400
    # khán giả / người ngoài không đi được, không tự nhận thắng được
    assert client.post(f"/api/games/caro/rooms/{code}/move", json={"token": "x" * 32, "x": 1, "y": 1}).status_code == 403
    xk = k1 if me[k1]["color"] == "X" else k2
    def ok(k):
        return client.post(f"/api/games/caro/rooms/{code}/move", json={"token": me[k]["token"], "x": 7, "y": 7})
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


def test_round_waits_for_all_matches(client):
    ks = start(client, 4)
    play_match(client, ks)
    t = st(client)["tournament"]
    assert t["rounds"][1]["matches"][0]["status"] == "pending" and t["next_in"] is None  # trận kia chưa xong
    play_match(client, ks)
    t = st(client)["tournament"]
    assert t["next_in"] is not None and t["rounds"][1]["matches"][0]["status"] == "pending"
    tick(arena.NEXT_ROUND + 1)
    assert st(client)["tournament"]["rounds"][1]["matches"][0]["status"] == "checkin"


def test_arena_chat_and_throw(client):
    ks = register(client, 2)
    assert client.post("/api/games/arena/react", json={"key": "nobody-key-000000000", "kind": "chat", "text": "hi"}).status_code == 400
    assert client.post("/api/games/arena/react", json={"key": ks[0], "kind": "chat", "text": "  Nút đầu hàng ở đâu ấy nhỉ?  "}).get_json()["ok"]
    assert client.post("/api/games/arena/react", json={"key": ks[0], "kind": "chat", "text": "spam"}).status_code == 429
    to = arena._ident(ks[0])[0]
    assert client.post("/api/games/arena/react", json={"key": ks[1], "kind": "throw", "item": "tomato", "to": to}).get_json()["ok"]
    assert client.post("/api/games/arena/react", json={"key": ks[1], "kind": "throw", "item": "bomb", "to": to}).status_code in (400, 429)
    ev = st(client)["events"]
    assert ev[-2]["text"] == "Nút đầu hàng ở đâu ấy nhỉ?" and ev[-1]["item"] == "tomato" and ev[-1]["to"] == to
    assert ev[-1]["id"] > ev[-2]["id"]


def test_spectator_reactions_in_room(client):
    ks = start(client, 4)
    code = st(client, ks[0])["me"]["match"]["room"]
    url = f"/api/games/caro/rooms/{code}/react"
    assert client.post(url, json={"viewer": "v1", "kind": "chat", "text": "Cố lên!"}).get_json()["ok"]
    assert client.post(url, json={"key": ks[2], "kind": "throw", "item": "egg"}).get_json()["ok"]
    assert client.post(url, json={"key": ks[3], "kind": "pray", "target": "X"}).get_json()["ok"]
    assert client.post(url, json={"key": ks[1], "kind": "pray", "target": "Z"}).status_code == 400
    ev = room(client, code)["events"]
    assert [e["kind"] for e in ev] == ["chat", "throw", "pray"]
    assert ev[0]["from"]["name"] == "Khán giả" and ev[2]["from"]["name"] == "Kỳ thủ 3" and 0 <= ev[1]["x"] <= 100


def test_stickers_drop_on_avatar_or_spot(client):
    ks = register(client, 2)
    to = arena._ident(ks[0])[0]
    def react(k, **b):
        return client.post("/api/games/arena/react", json={"key": k, **b})
    assert react(ks[1], kind="pray", to=to).get_json()["ok"]
    arena._rl.clear()
    assert react(ks[1], kind="throw", item="egg", x=30, y=55.5).get_json()["ok"]
    arena._rl.clear()
    assert react(ks[1], kind="throw", item="egg", x=130, y=5).status_code == 400  # ngoài khung
    arena._rl.clear()
    assert react(ks[1], kind="pray").status_code == 400  # không nói thả vào đâu
    ev = st(client)["events"]
    assert ev[-2]["kind"] == "pray" and ev[-2]["to"] == to and ev[-2]["to_name"] == "Kỳ thủ 0"
    assert ev[-1]["kind"] == "throw" and (ev[-1]["x"], ev[-1]["y"]) == (30, 55.5) and "to" not in ev[-1]
    for i in range(3):  # khung chat chung giữ lịch sử, không chỉ 20 giây gần nhất
        arena._rl.clear()
        react(ks[0], kind="chat", text=f"tin {i}")
    assert [e["text"] for e in st(client)["events"] if e["kind"] == "chat"][-3:] == ["tin 0", "tin 1", "tin 2"]


def test_spectators_sit_on_audience_bench(client):
    ks = start(client, 4)
    code = st(client, ks[0])["me"]["match"]["room"]
    def watch(viewer, k=None):
        return client.get(f"/api/games/caro/rooms/{code}?v=-1", headers={
            "X-Caro-Viewer": viewer, **({"X-Arena-Key": k} if k else {})}).get_json()
    s1 = watch("viewer-one", ks[2])
    s2 = watch("viewer-two")
    assert [a["name"] for a in s2["audience"]] == ["Kỳ thủ 2", "Khán giả"]
    assert s1["aud"] == s1["audience"][0]["id"] and s2["aud"] == s2["audience"][1]["id"]
    url = f"/api/games/caro/rooms/{code}/react"
    assert client.post(url, json={"viewer": "viewer-two", "kind": "throw", "item": "tomato", "to": s1["aud"]}).get_json()["ok"]
    assert client.post(url, json={"viewer": "viewer-one", "key": ks[2], "kind": "throw", "item": "egg", "target": "X"}).get_json()["ok"]
    assert client.post(url, json={"viewer": "viewer-three", "kind": "throw", "item": "veg", "x": 12, "y": 80}).get_json()["ok"]
    ev = room(client, code)["events"]
    assert ev[0]["to"] == s1["aud"] and ev[0]["to_name"] == "Kỳ thủ 2" and ev[0]["from"]["aud"] == s2["aud"]
    assert ev[1]["target"] == "X" and ev[2]["x"] == 12 and ev[2]["y"] == 80
    me = st(client, ks[0])["me"]["match"]
    assert client.post(url, json={"token": me["token"], "kind": "chat", "text": "gg"}).get_json()["ok"]
    assert room(client, code)["events"][-1]["from"]["col"] == me["color"]


# ── Trợ lý ZEROXAI đánh hộ ─────────────────────────────────
def test_autopilot_needs_profile_and_keeps_seat(client):
    assert not arena.autopilot("", True)["ok"]  # trình duyệt chưa có mã kỳ thủ
    with api._lock:
        arena._ensure()
    assert "hồ sơ" in arena.autopilot(key(5), True)["error"]  # chưa từng đặt tên ở Đấu trường
    ks = register(client, 2)
    res = arena.autopilot(ks[1], True)
    assert res["ok"] and "Battle" in res["text"]
    assert st(client, ks[1])["me"]["auto"] and not st(client, ks[0])["me"]["auto"]
    pub = next(p for p in st(client, ks[0])["tournament"]["players"] if p["id"] == arena._ident(ks[1])[0])
    assert "auto" not in pub and not pub.get("bot")  # người khác không biết là máy đánh hộ
    arena._data["current"]["players"][pub["id"]]["seen"] -= arena.STALE + 5  # đóng trang từ lâu
    tick()
    pub = next(p for p in st(client, ks[0])["tournament"]["players"] if p["id"] == arena._ident(ks[1])[0])
    assert pub["online"]  # vẫn giữ ghế, vẫn "online"
    assert arena.autopilot(ks[1], False)["ok"] and not st(client, ks[1])["me"]["auto"]


def test_autopilot_joins_from_profile_and_plays_whole_match(client, monkeypatch):
    monkeypatch.setattr(arena, "BOTS", tuple(b for b in arena.BOTS if b[3] == "easy"))
    ks = register(client, 1)
    client.post("/api/games/arena/leave", json={"key": ks[0]})
    assert arena.autopilot(ks[0], True)["ok"]  # đã có hồ sơ: trợ lý tự giữ ghế
    assert [p["id"] for p in st(client)["tournament"]["players"]] == [arena._ident(ks[0])[0]]
    assert st(client)["tournament"]["host"] == arena._ident(ks[0])[0]  # chỉ còn mình: vẫn là chủ phòng
    other = key(3)
    assert client.post("/api/games/arena/join", json={"key": other, "name": "Người mới"}).get_json()["ok"]  # người thật đang mở trang vào sau → làm chủ phòng (người đánh hộ đã đóng trang)
    assert st(client)["tournament"]["host"] == arena._ident(other)[0]
    client.post("/api/games/arena/leave", json={"key": other})
    st(client, ks[0])  # mở lại trang Đấu trường: lấy lại quyền chủ phòng
    assert battle(client, ks[0]).get_json()["ok"]
    me = st(client, ks[0])["me"]["match"]
    assert me["status"] == "playing"  # không cần mở phòng: trợ lý có mặt thay
    deadline = time.time() + 30
    while time.time() < deadline:
        r = room(client, me["room"])
        if r["status"] == "finished":
            break
        time.sleep(0.1)
    assert r["status"] == "finished" and r["winner"] == me["color"] and r["reason"] == "five"
    assert not r["players"][me["color"]].get("bot") and "auto" not in r["players"][me["color"]]


def test_autopilot_takes_over_running_match(client):
    ks = start(client, 4)
    k = next(k for k in ks if st(client, k)["me"].get("match"))
    m = st(client, k)["me"]["match"]
    res = arena.autopilot(k, True)
    assert res["ok"] and "Đang đánh hộ" in res["text"]
    r = api._rooms[m["room"]]
    assert r["players"][m["color"]]["auto"] == arena.AUTO_LEVEL
    assert arena._ident(k)[0] in next(x for x in arena._matches(arena._data["current"]) if x["id"] == m["id"])["in"]
    assert arena.autopilot(k, False)["ok"] and "auto" not in r["players"][m["color"]]


def test_chat_autoplay_intent_and_tool():
    from core import agent_orchestrator as ao
    from core import tool_registry as tr
    assert ao._arena_autoplay_intent("đánh cờ hộ tôi với") is True
    assert ao._arena_autoplay_intent("vào đấu trường chơi caro giùm mình") is True
    assert ao._arena_autoplay_intent("thôi đánh hộ, để tôi tự đánh") is False
    assert ao._arena_autoplay_intent("giúp tôi đánh giá hợp đồng này") is None
    assert ao._arena_autoplay_intent("viết bài giúp tôi") is None
    assert "games.arena_autoplay" in {t["name"] for t in tr.catalog_for_llm({"role": "user"})}
    res = tr.TOOLS["games.arena_autoplay"]["handler"]({"on": True}, {"arena_key": None})
    assert not res["ok"] and "/games?g=arena" in res["error"]


def test_max_ai_beats_hard():
    import random

    from modules.games import caro, caro_ai
    wins = 0
    for i in range(6):
        rng, board, turn = random.Random(i), {(7, 7): "X", (7 + i % 3 - 1, 8): "O"}, "X"
        max_side = "X" if i % 2 == 0 else "O"
        while len(board) < 225:
            q = caro_ai.choose_move(board, 15, "blocked", "free", turn, "max" if turn == max_side else "hard", rng)
            board[q] = turn
            if caro.winning_line(board, 15, "blocked", *q):
                wins += turn == max_side
                break
            turn = caro.other(turn)
    assert wins >= 4


def test_autopilot_think_time_varies_like_a_human():
    import random

    rng = random.Random(7)
    xs = [api.human_think(10, rng) for _ in range(2000)]
    assert max(xs) <= 16 and min(xs) >= 1.0  # luôn kịp trong đồng hồ 30 giây
    buckets = [sum(lo <= x < hi for x in xs) / len(xs) for lo, hi in ((1, 2.5), (2.5, 6), (6, 11), (11, 16.01))]
    assert all(b > 0.03 for b in buckets) and buckets[1] > 0.4  # lúc nhanh, lúc thường, lúc lâu — không đều
    assert len({round(x, 1) for x in xs}) > 100
    assert all(1.2 <= api.human_think(0, rng) <= 3.5 for _ in range(50))
