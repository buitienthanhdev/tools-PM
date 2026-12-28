"""Cờ caro (modules/games): luật thắng, nước cấm Renju, khai cuộc và luồng phòng online qua API."""

import time

import pytest
from flask import Flask

from modules.games import api, caro


def board_of(xs=(), os_=()):
    b = {tuple(c): "X" for c in xs}
    b.update({tuple(c): "O" for c in os_})
    return b


def row(x0, y, n):
    return [(x0 + i, y) for i in range(n)]


# ── Luật thắng ───────────────────────────────────────────────
@pytest.mark.parametrize("rule", caro.RULES)
def test_five_wins_everywhere(rule):
    b = board_of(row(3, 7, 5))
    assert caro.winning_line(b, 15, rule, 5, 7) == row(3, 7, 5)


def test_four_does_not_win():
    assert caro.winning_line(board_of(row(3, 7, 4)), 15, "freestyle", 4, 7) is None


def test_overline():
    b = board_of(row(3, 7, 6))
    assert caro.winning_line(b, 15, "freestyle", 5, 7)
    assert caro.winning_line(b, 15, "standard", 5, 7) is None
    assert caro.winning_line(b, 15, "renju", 5, 7) is None  # X dài không thắng
    bo = board_of(os_=row(3, 7, 6))
    assert caro.winning_line(bo, 15, "renju", 5, 7)  # O dài vẫn thắng


def test_blocked_both_ends():
    b = board_of(row(3, 7, 5), [(2, 7), (8, 7)])
    assert caro.winning_line(b, 15, "blocked", 5, 7) is None
    assert caro.winning_line(b, 15, "freestyle", 5, 7)
    one_end = board_of(row(3, 7, 5), [(2, 7)])
    assert caro.winning_line(one_end, 15, "blocked", 5, 7)
    # biên bàn cờ không tính là chặn
    edge = board_of(row(0, 7, 5), [(5, 7)])
    assert caro.winning_line(edge, 15, "blocked", 2, 7)


def test_diagonals():
    b = board_of([(i, i) for i in range(5)])
    assert caro.winning_line(b, 15, "freestyle", 2, 2)
    b = board_of([(i, 10 - i) for i in range(5)])
    assert caro.winning_line(b, 15, "freestyle", 2, 8)


# ── Renju ────────────────────────────────────────────────────
def test_renju_double_three():
    b = board_of([(6, 7), (5, 7), (7, 6), (7, 5)])
    assert caro.forbidden(b, 15, 7, 7) == "3-3"


def test_renju_blocked_three_is_not_a_three():
    b = board_of([(6, 7), (5, 7), (7, 6), (7, 5)], [(4, 7), (8, 7)])
    assert caro.forbidden(b, 15, 7, 7) is None


def test_renju_double_four():
    b = board_of([(4, 7), (5, 7), (6, 7), (7, 4), (7, 5), (7, 6)], [(3, 7), (7, 3)])
    assert caro.forbidden(b, 15, 7, 7) == "4-4"


def test_renju_overline_and_five_override():
    b = board_of([(2, 7), (3, 7), (4, 7), (6, 7), (7, 7)])
    assert caro.forbidden(b, 15, 5, 7) == "dài"
    b = board_of([(3, 7), (4, 7), (6, 7), (7, 7), (7, 6), (7, 5), (6, 6), (5, 5)])
    assert caro.forbidden(b, 15, 5, 7) is None  # tạo đúng 5 → được phép


def test_renju_four_four_in_one_line():
    b = board_of([(3, 7), (5, 7), (6, 7), (9, 7)])  # X _ X X [7] _ X → hai tứ trên một đường
    assert caro.forbidden(b, 15, 7, 7) == "4-4"


def test_forbidden_points_fast():
    b = board_of([(7, 7), (8, 8), (6, 8), (9, 6), (5, 5)], [(7, 8), (8, 7), (6, 6), (9, 9)])
    t = time.time()
    caro.forbidden_points(b, 15)
    assert time.time() - t < 1.0


def test_opening_rules():
    assert caro.opening_error("pro", 15, 0, 3, 3)
    assert caro.opening_error("pro", 15, 0, 7, 7) is None
    assert caro.opening_error("pro", 15, 2, 9, 9)
    assert caro.opening_error("pro", 15, 2, 10, 7) is None
    assert caro.opening_error("longpro", 15, 2, 10, 7)
    assert caro.opening_error("longpro", 15, 2, 11, 7) is None
    assert caro.opening_error("free", 15, 0, 0, 0) is None


# ── API ──────────────────────────────────────────────────────
@pytest.fixture
def client(tmp_path):
    api._rooms.clear()
    from modules.games import arena
    arena.reset(str(tmp_path / "arena.json"))  # phòng caro gọi tới dữ liệu đấu trường: không đụng tệp thật
    app = Flask(__name__)
    app.register_blueprint(api.bp)
    return app.test_client()


def make_room(c, **opt):
    r = c.post("/api/games/caro/rooms", json={"name": "An", "side": "X", **opt}).get_json()
    j = c.post(f"/api/games/caro/rooms/{r['code']}/join", json={"name": "Bình"}).get_json()
    return r["code"], {"X": r["token"], "O": j["token"]}


def play(c, code, tok, x, y):
    return c.post(f"/api/games/caro/rooms/{code}/move", json={"token": tok, "x": x, "y": y})


def state(c, code, tok=""):
    return c.get(f"/api/games/caro/rooms/{code}?v=-1", headers={"X-Caro-Token": tok}).get_json()


def test_full_game_and_rematch(client):
    code, t = make_room(client)
    s = state(client, code, t["X"])
    assert s["status"] == "playing" and s["you"] == "X"
    assert play(client, code, t["O"], 0, 0).status_code == 400  # chưa tới lượt
    for i in range(4):
        assert play(client, code, t["X"], 5 + i, 5).status_code == 200
        assert play(client, code, t["O"], 5 + i, 9).status_code == 200
    assert play(client, code, t["X"], 5, 5).get_json()["error"]  # ô đã có quân
    assert play(client, code, t["X"], 9, 5).status_code == 200
    s = state(client, code)
    assert s["status"] == "finished" and s["winner"] == "X" and len(s["line"]) == 5
    assert s["players"]["X"]["score"] == 1
    # tái đấu: cần cả hai đồng ý, rồi hai bên đổi màu
    client.post(f"/api/games/caro/rooms/{code}/action", json={"token": t["X"], "action": "rematch"})
    assert state(client, code)["status"] == "finished"
    client.post(f"/api/games/caro/rooms/{code}/action", json={"token": t["O"], "action": "rematch"})
    s = state(client, code, t["X"])
    assert s["status"] == "playing" and s["you"] == "O" and s["moves"] == [] and s["players"]["O"]["score"] == 1


def test_spectator_cannot_move(client):
    code, _ = make_room(client)
    j = client.post(f"/api/games/caro/rooms/{code}/join", json={"name": "Xem"}).get_json()
    assert j["you"] is None and j["token"] is None
    assert play(client, code, "bogus", 7, 7).status_code == 403


def test_undo_and_draw(client):
    code, t = make_room(client)
    play(client, code, t["X"], 7, 7)
    play(client, code, t["O"], 8, 8)
    def act(who, **k):
        return client.post(f"/api/games/caro/rooms/{code}/action", json={"token": t[who], **k})
    act("X", action="undo")
    assert state(client, code)["pending"] == {"undo": "X"}
    act("O", action="undo_reply", accept=True)
    s = state(client, code)
    assert s["moves"] == [] and s["turn"] == "X"
    play(client, code, t["X"], 7, 7)
    act("X", action="draw")
    act("O", action="draw_reply", accept=True)
    s = state(client, code)
    assert s["status"] == "finished" and s["winner"] is None and s["reason"] == "draw"


def test_swap_opening(client):
    code, t = make_room(client, opening="swap")
    for x, y in ((7, 7), (8, 7), (7, 8)):  # X đặt cả 3 quân đầu
        assert play(client, code, t["X"], x, y).status_code == 200
    assert state(client, code)["status"] == "choose"
    client.post(f"/api/games/caro/rooms/{code}/action", json={"token": t["O"], "action": "swap_choice", "pick": "X"})
    s = state(client, code, t["X"])
    assert s["status"] == "playing" and s["you"] == "O" and s["actor"] == "O"
    assert play(client, code, t["X"], 9, 9).status_code == 200  # người đặt 3 quân đầu giờ cầm O, đi nước 4


def test_renju_rejects_forbidden_move(client):
    code, t = make_room(client, rule="renju", size=25)
    assert state(client, code)["size"] == 15
    seq = [((6, 7), (0, 0)), ((5, 7), (0, 2)), ((7, 6), (0, 4)), ((7, 5), (0, 6))]
    for xm, om in seq:
        play(client, code, t["X"], *xm)
        play(client, code, t["O"], *om)
    s = state(client, code)
    assert [7, 7, "3-3"] in s["forbidden"]
    r = play(client, code, t["X"], 7, 7)
    assert r.status_code == 400 and "3-3" in r.get_json()["error"]


def test_timeout_loses(client):
    code, t = make_room(client, timer=15)
    play(client, code, t["X"], 7, 7)
    api._rooms[code]["last_at"] -= 16
    s = state(client, code)
    assert s["status"] == "finished" and s["winner"] == "X" and s["reason"] == "timeout"


def test_long_poll_returns_on_change(client):
    code, t = make_room(client)
    v = state(client, code)["version"]
    import threading
    threading.Timer(0.3, lambda: api._rooms[code] and play(client, code, t["X"], 7, 7)).start()
    t0 = time.time()
    s = client.get(f"/api/games/caro/rooms/{code}?v={v}").get_json()
    assert s["version"] > v and time.time() - t0 < 5


# ── Máy chơi ─────────────────────────────────────────────────
from modules.games import caro_ai  # noqa: E402


class Sharp:
    """rng luôn 'nhìn thấy' (random() = 0): kiểm tra máy biết làm gì khi không lơ đãng."""
    def random(self):
        return 0.0

    def choice(self, seq):
        return seq[0]


@pytest.mark.parametrize("level", caro_ai.LEVELS)
def test_ai_takes_the_win(level):
    b = board_of(row(3, 7, 4), [(3, 9), (4, 9), (5, 9)])
    assert caro_ai.choose_move(b, 15, "freestyle", "free", "X", level, Sharp()) in ((2, 7), (7, 7))


@pytest.mark.parametrize("level", caro_ai.LEVELS)
def test_ai_blocks_four(level):
    b = board_of([(0, 0), (14, 14), (0, 14)], row(3, 7, 4))
    assert caro_ai.choose_move(b, 15, "freestyle", "free", "X", level, Sharp()) in ((2, 7), (7, 7))


@pytest.mark.parametrize("level", ("normal", "hard"))
def test_ai_blocks_open_three(level):
    b = board_of([(0, 0), (14, 14)], row(5, 7, 3))  # O _OOO_ mở hai đầu: phải chặn ngay
    q = caro_ai.choose_move(b, 15, "freestyle", "free", "X", level, Sharp())
    assert q in ((4, 7), (8, 7), (3, 7), (9, 7))


def test_easy_ai_is_beatable():
    """Máy Dễ lơ đãng: hay quên chặn tứ của người chơi."""
    import random as _r
    b = board_of([(0, 0), (14, 14), (0, 14)], row(3, 7, 4))
    rng = _r.Random(1)
    missed = sum(caro_ai.choose_move(b, 15, "freestyle", "free", "X", "easy", rng) not in ((2, 7), (7, 7)) for _ in range(40))
    assert 10 <= missed <= 38


def test_ai_respects_renju_and_opening():
    b = board_of([(6, 7), (5, 7), (7, 6), (7, 5)], [(0, 0), (0, 2), (14, 0), (14, 14)])
    for _ in range(5):
        assert caro_ai.choose_move(b, 15, "renju", "free", "X", "hard") != (7, 7)
    assert caro_ai.choose_move({}, 15, "freestyle", "pro", "X", "hard") == (7, 7)
    q = caro_ai.choose_move(board_of([(7, 7)], [(8, 7)]), 15, "freestyle", "pro", "X", "hard")
    assert max(abs(q[0] - 7), abs(q[1] - 7)) >= 3


def _ai_game(n, rule, lx, lo, seed):
    import random as _r
    rng, b = _r.Random(seed), {}
    for i in range(n * n):
        p = "X" if i % 2 == 0 else "O"
        q = caro_ai.choose_move(b, n, rule, "free", p, lx if p == "X" else lo, rng)
        if q is None:
            return None
        b[q] = p
        if caro.winning_line(b, n, rule, *q):
            return p
    return None


def test_hard_beats_easy():
    wins = sum(_ai_game(15, "freestyle", "hard", "easy", s) == "X" for s in range(3))
    wins += sum(_ai_game(15, "freestyle", "easy", "hard", s) == "O" for s in range(3))
    assert wins >= 5


def wait_for(fn, timeout=8):
    t = time.time()
    while time.time() - t < timeout:
        v = fn()
        if v:
            return v
        time.sleep(0.05)
    raise AssertionError("hết giờ chờ")


def test_play_against_ai(client):
    r = client.post("/api/games/caro/rooms", json={"name": "An", "side": "O", "ai": "hard", "public": True}).get_json()
    code, tok = r["code"], r["token"]
    assert client.get("/api/games/caro/rooms").get_json()["rooms"] == []  # phòng chơi với máy không công khai
    s = wait_for(lambda: (st := state(client, code, tok))["moves"] and st)  # máy cầm X đi trước
    assert s["ai"] == "hard" and s["players"]["X"]["bot"] == "hard" and s["actor"] == "O"
    x, y = s["moves"][0]
    assert play(client, code, tok, x + 1, y).status_code == 200
    s = wait_for(lambda: len((st := state(client, code, tok))["moves"]) == 3 and st)
    def act(**k):
        return client.post(f"/api/games/caro/rooms/{code}/action", json={"token": tok, **k}).get_json()
    assert act(action="draw")["note"]  # máy từ chối hoà
    act(action="undo")  # máy cho đi lại ngay: bỏ nước của máy và của mình
    s = state(client, code, tok)
    assert len(s["moves"]) == 1 and s["actor"] == "O" and s["status"] == "playing"
    act(action="resign")
    act(action="rematch")  # máy đồng ý ngay, hai bên đổi màu
    s = state(client, code, tok)
    assert s["status"] == "playing" and s["you"] == "X" and s["game_no"] == 2


def test_ai_swap_choice(client):
    r = client.post("/api/games/caro/rooms", json={"side": "X", "ai": "normal", "opening": "swap"}).get_json()
    code, tok = r["code"], r["token"]
    for q in ((7, 7), (8, 8), (6, 8)):
        assert play(client, code, tok, *q).status_code == 200
    s = wait_for(lambda: (st := state(client, code, tok))["status"] == "playing" and st)
    assert s["actor"] == "O"
