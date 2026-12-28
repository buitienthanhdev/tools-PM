"""Worker GPU tách tiến trình: lỗi worker không sập cha, cờ tắt/bật, kết quả đúng định dạng."""

import shutil
import subprocess

import pytest

from core import gpu_worker


def test_enabled_flag(monkeypatch):
    monkeypatch.delenv("PM_GPU_ISOLATION", raising=False)
    assert gpu_worker.enabled("whisper") is True
    monkeypatch.setenv("PM_GPU_ISOLATION", "0")
    assert gpu_worker.enabled("whisper") is False


def test_worker_error_is_contained(tmp_path):
    with pytest.raises(gpu_worker.WorkerError):
        gpu_worker.run("whisper", {"path": str(tmp_path / "khong_co.wav"), "model": "tiny"}, timeout=300)
    with pytest.raises(gpu_worker.WorkerError):
        gpu_worker.run("khong_co_kind", {}, timeout=60)


def test_worker_timeout(monkeypatch):
    monkeypatch.setattr(gpu_worker, "_MAIN", __file__.replace("test_gpu_worker.py", "_sleeper.py"))
    open(gpu_worker._MAIN, "w").write("import time; time.sleep(30)")
    try:
        with pytest.raises(gpu_worker.WorkerError, match="quá"):
            gpu_worker.run("whisper", {}, timeout=1)
    finally:
        import os
        os.remove(gpu_worker._MAIN)


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="cần ffmpeg")
def test_whisper_worker_roundtrip(tmp_path):
    wav = str(tmp_path / "t.wav")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", wav], check=True)
    r = gpu_worker.run("whisper", {"path": wav, "model": "tiny", "decode": {"language": "vi"}}, timeout=300)
    assert set(r) == {"text", "language", "segments"} and isinstance(r["segments"], list)


def test_service_recovers_after_kill():
    pytest.importorskip("easyocr")
    import numpy as np

    from modules.accounting.extract import ocr

    img = np.full((60, 200, 3), 255, np.uint8)
    assert ocr.read_image(img) == [] or isinstance(ocr.read_image(img), list)
    ocr.ocr_worker.svc.stop()  # giả lập worker chết: lượt sau phải tự khởi động lại
    assert isinstance(ocr.read_image(img), list)
    ocr.ocr_worker.svc.stop()


def test_idle_release_default_30s():
    from core import gpu
    assert gpu._idle_seconds() == 30


def test_gpu_queue_cap(monkeypatch):
    import threading

    from core import config, gpu
    monkeypatch.setattr(config, "get", lambda: {**config.DEFAULTS, "gpu_max_waiting": 1} if hasattr(config, "DEFAULTS") else {"gpu_max_waiting": 1})
    started, stop = threading.Event(), threading.Event()

    def hold():
        with gpu.task("holder", "x"):
            started.set()
            stop.wait(10)

    t = threading.Thread(target=hold)
    t.start()
    started.wait(5)
    try:
        # một tác vụ đang chờ → tác vụ thứ hai bị từ chối
        with gpu._meta:
            gpu._state["waiting"].append("w1")
        with pytest.raises(gpu.QueueFull):
            with gpu.task("w2", "x"):
                pass
    finally:
        with gpu._meta:
            gpu._state["waiting"].remove("w1")
        stop.set()
        t.join()


def test_upload_quota(monkeypatch):
    import app as hub
    from core import quota
    monkeypatch.setattr(quota, "limit_bytes", lambda: 1)
    monkeypatch.setitem(quota._cache, "t", 1e18)
    monkeypatch.setitem(quota._cache, "size", 10)
    r = hub.app.test_client().post("/api/ai/upload", json={"file_base64": "QQ==", "filename": "a.txt"})
    assert r.status_code == 507
