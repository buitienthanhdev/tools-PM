"""Ollama dùng chung GPU với dịch vụ phối màu: keep_alive ngắn, nhường hàng đợi, nhả ngay sau mỗi đợt, không giữ ấm."""

import threading
import time
from types import SimpleNamespace

import pytest
import requests

from core import gateway, llm


class R:
    status_code = 200
    text = ""

    def __init__(self, data):
        self.data = data

    def json(self):
        return self.data

    def raise_for_status(self):
        pass

    def iter_lines(self, **k):
        return ['{"message":{"content":"ok"}}', '{"done":true}']

    def close(self):
        pass


@pytest.fixture
def net(monkeypatch):
    n = {"posts": [], "queue": [], "gets": [], "sleep": []}

    def get(url, **k):
        n["gets"].append(url)
        if url == llm.COLOR_QUEUE_URL:
            assert k["timeout"] <= 2
            q = n["queue"].pop(0) if n["queue"] else {}
            if isinstance(q, Exception):
                raise q
            return R(q)
        return R({"models": [{"name": "m"}, {"name": "e"}], "version": "1"})

    def post(url, json=None, timeout=None, **k):
        n["posts"].append((url.split("11434")[-1], json, timeout))
        return R({"message": {"content": "ok"}, "embeddings": [[1.0, 0.0]] * len(json.get("input", []))})

    # thay riêng trong llm/gateway, không đụng module dùng chung (luồng nhả GPU nền cũng gọi time/requests)
    fake = SimpleNamespace(get=get, post=post, **{k: getattr(requests, k) for k in ("RequestException", "ConnectionError", "Timeout", "ReadTimeout")})
    monkeypatch.setattr(llm, "requests", fake)
    monkeypatch.setattr(gateway, "requests", fake)
    monkeypatch.setattr(llm, "time", SimpleNamespace(monotonic=time.monotonic, sleep=lambda s: n["sleep"].append(s)))
    return n


def test_every_model_call_has_short_keep_alive_and_long_timeout(net):
    msg = [{"role": "user", "content": "x"}]
    llm._chat_one("m", msg, timeout=10)
    llm._chat_stream("m", msg, timeout=10)
    llm.embed("e", ["a"] * 20, timeout=15)
    assert [p for p, _, _ in net["posts"]] == ["/api/chat", "/api/chat", "/api/embed", "/api/embed"]
    for _, body, timeout in net["posts"]:
        assert body["keep_alive"] == "30s" and timeout[1] >= 240
    assert net["gets"].count(llm.COLOR_QUEUE_URL) == 4, "hỏi dịch vụ phối màu trước mỗi lệnh gọi"


def test_waits_for_colour_service_then_runs(net, monkeypatch):
    busy = {"queue_running": [[1]], "queue_pending": []}
    net["queue"] = [busy, {"queue_running": [], "queue_pending": [[2]]}, {"queue_running": [], "queue_pending": []}]
    llm.embed("e", ["a"])
    assert net["sleep"] == [3, 3] and len(net["posts"]) == 1
    # dịch vụ tắt → chạy ngay
    net["queue"] = [requests.ConnectionError()]
    net["sleep"].clear()
    llm.embed("e", ["a"])
    assert net["sleep"] == [] and len(net["posts"]) == 2
    # bận mãi → chỉ nhường tối đa 60 giây
    clock = [0.0]
    monkeypatch.setattr(llm.time, "monotonic", lambda: clock[0])
    monkeypatch.setattr(llm.time, "sleep", lambda s: clock.__setitem__(0, clock[0] + s))
    net["queue"] = [busy] * 100
    llm._wait_color()
    assert 50 <= clock[0] <= 60
    stop = threading.Event()
    stop.set()
    llm._wait_color(stop)
    assert clock[0] <= 60


def test_unload_after_batch_but_not_while_in_use(net):
    llm.unload("e")
    assert net["posts"][-1][:2] == ("/api/generate", {"model": "e", "keep_alive": 0})
    n = len(net["posts"])
    with llm._turn("e", "khác"):
        llm.unload("e")
    assert len(net["posts"]) == n
    llm.unload("e")
    assert len(net["posts"]) == n + 1


def test_paused_ollama_is_not_reported_as_down(net, monkeypatch):
    assert llm.status("m")["ok"]

    def slow(*a, **k):
        raise requests.ReadTimeout()

    monkeypatch.setattr(llm.requests, "get", slow)
    assert llm.status("m")["ok"]

    def down(*a, **k):
        raise requests.ConnectionError()

    monkeypatch.setattr(llm.requests, "get", down)
    assert not llm.status("m")["ok"]


def test_health_checks_and_warm_up_never_load_a_model(net, monkeypatch):
    from modules.screen_translator import engine, paddle_ocr

    monkeypatch.setattr(paddle_ocr, "warm", lambda: None)
    engine.warm_up()
    assert gateway.test("m")["ok"]
    llm.status("m")
    assert net["posts"] == []
