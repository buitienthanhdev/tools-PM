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
        import os; os.remove(gpu_worker._MAIN)


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="cần ffmpeg")
def test_whisper_worker_roundtrip(tmp_path):
    wav = str(tmp_path / "t.wav")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", wav], check=True)
    r = gpu_worker.run("whisper", {"path": wav, "model": "tiny", "decode": {"language": "vi"}}, timeout=300)
    assert set(r) == {"text", "language", "segments"} and isinstance(r["segments"], list)
