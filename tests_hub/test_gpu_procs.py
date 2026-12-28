"""Bảng tiến trình chiếm GPU ở trang Tình trạng máy: chỉ admin, buộc tắt không hỏi lại."""

import subprocess
import sys

import psutil
import pytest

from core import auth, gpu, gpu_procs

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
    assert [(r["pid"], r["vram_mb"], r["critical"]) for r in rows] == [(victim.pid, 5.0, False)]
    assert client.post(f"{URL}/kill", json={"pid": victim.pid}).status_code == 400
    assert client.post(f"{URL}/kill", json={"pid": victim.pid, "created": created - 100}).status_code == 404  # PID bị cấp lại
    assert victim.poll() is None
    with gpu.task("test", "test"):
        assert client.post(f"{URL}/kill", json={"pid": victim.pid, "created": created}).status_code == 200
    assert victim.wait(5) is not None
    assert client.post(f"{URL}/kill", json={"pid": victim.pid, "created": created}).status_code == 404


def test_windows_core_process_is_refused(monkeypatch):
    class Fake:
        def __init__(self, pid):
            pass

        def create_time(self):
            return 1.0

        def name(self):
            return "csrss.exe"

        def kill(self):
            raise AssertionError("không được tắt")

    monkeypatch.setattr(gpu_procs.psutil, "Process", Fake)
    assert gpu_procs.kill(1860, 1.0)[2] == 403
