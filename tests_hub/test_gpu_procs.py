"""Bảng tiến trình chiếm GPU ở trang Tình trạng máy: chỉ admin, buộc tắt không hỏi lại."""

import os
import subprocess
import sys

import psutil
import pytest

from core import auth, config, gpu, gpu_procs

URL = "/api/gpu/processes"


@pytest.fixture()
def client():
    import app as hub

    return hub.app.test_client()


@pytest.fixture()
def victim():
    p = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
    yield p
    p.kill()
    p.wait()


def test_only_admin(client, victim):
    body = {"pid": victim.pid, "created": psutil.Process(victim.pid).create_time()}
    assert client.get(URL).status_code == 403
    assert client.post(f"{URL}/kill", json=body).status_code == 403
    assert client.post(f"{URL}/kill", json=body, headers={"X-Agent-Id": "bot"}).status_code == 403
    assert victim.poll() is None


def test_admin_kills_even_while_gpu_is_busy(client, victim, monkeypatch):
    monkeypatch.setattr(auth, "real_admin", lambda: True)
    created = psutil.Process(victim.pid).create_time()
    monkeypatch.setattr(gpu_procs, "_vram_by_pid", lambda: {victim.pid: 5 * 1048576, 99999999: 1})
    rows = client.get(URL).get_json()["processes"]
    assert [(r["pid"], r["vram_mb"]) for r in rows] == [(victim.pid, 5.0)]
    assert client.post(f"{URL}/kill", json={"pid": victim.pid}).status_code == 400
    assert client.post(f"{URL}/kill", json={"pid": victim.pid, "created": created - 100}).status_code == 404  # PID bị cấp lại
    assert victim.poll() is None
    with gpu.task("test", "test"):
        assert client.post(f"{URL}/kill", json={"pid": victim.pid, "created": created}).status_code == 200
    assert victim.wait(5) is not None
    assert client.post(f"{URL}/kill", json={"pid": victim.pid, "created": created}).status_code == 404


def test_only_pm_tools_processes(client, victim, monkeypatch):
    """Chương trình khác trên Windows không hiện trong bảng và không tắt được, dù gọi thẳng API."""
    monkeypatch.setattr(auth, "real_admin", lambda: True)
    monkeypatch.setattr(gpu_procs, "_family", lambda: set())  # coi như không phải tiến trình con của Hub
    monkeypatch.setattr(gpu_procs, "_HOMES", ("/khong-co/",))
    monkeypatch.setattr(gpu_procs, "_vram_by_pid", lambda: {victim.pid: 1048576})
    body = {"pid": victim.pid, "created": psutil.Process(victim.pid).create_time()}
    assert client.get(URL).get_json()["processes"] == []
    assert client.post(f"{URL}/kill", json=body).status_code == 403
    assert victim.poll() is None


@pytest.mark.parametrize("exe, args, expected", [
    ("{hub}/.venv/python", [], True),
    ("/usr/python", ["{hub}/core/gpu_worker_main.py", "ocr"], True),  # worker sót lại sau khi Hub khởi động lại
    ("{hub}/../venvs/video/python", ["rve.py"], True),
    ("/apps/Ollama/lib/ollama/llama-server", [], True),
    ("/apps/ComfyUI/python", ["ComfyUI/main.py"], False),
    ("{hub}-khac/python", [], False),
    ("/apps/chrome", [], False),
])
def test_managed_rule(exe, args, expected):
    fix = lambda s: os.path.normpath(s.replace("{hub}", config.BASE_DIR))  # noqa: E731

    class P:
        pid = -1

        def exe(self):
            return fix(exe)

        def cmdline(self):
            return [fix(exe), *map(fix, args)]

    assert gpu_procs._managed(P(), set()) is expected
