"""Chạy mã của tool python.run_analysis trong container Docker bị khoá chặt (không mạng, chỉ đọc, giới hạn RAM/CPU/tiến trình).

Tự dùng khi Docker chạy được và đã build image `zeroxai-pysandbox` (docker/pysandbox/Dockerfile); không thì tool rơi về
hộp cát tiến trình (core/py_sandbox_runner.py). Tắt hẳn: config `python_sandbox.container=false`."""

import subprocess
import time
from pathlib import Path

from core import config

IMAGE = "zeroxai-pysandbox"
_RUNNER = str(Path(__file__).with_name("py_sandbox_runner.py"))
_cache = {"t": 0.0, "ok": False}


def _flag():
    return (config.get().get("python_sandbox") or {}).get("container", True)


def available() -> bool:
    if not _flag():
        return False
    if time.time() - _cache["t"] > 60:
        try:
            ok = subprocess.run(["docker", "image", "inspect", IMAGE], capture_output=True, timeout=8,
                                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).returncode == 0
        except (OSError, subprocess.SubprocessError):
            ok = False
        _cache.update(t=time.time(), ok=ok)
    return _cache["ok"]


def run(script_path: str, tmpdir: str, timeout: int = 20):
    """-> CompletedProcess (stdout/stderr text). Ném subprocess.TimeoutExpired khi quá hạn (container bị dừng)."""
    name = f"zxpy_{int(time.time() * 1000)}"
    cmd = ["docker", "run", "--rm", "--name", name, "--network", "none", "--memory", "512m", "--memory-swap", "512m",
           "--cpus", "1", "--pids-limit", "64", "--read-only", "--tmpfs", "/tmp:size=32m", "--cap-drop", "ALL",
           "--security-opt", "no-new-privileges", "-e", "ZX_CONTAINER=1", "-v", f"{tmpdir}:/work", "-v", f"{_RUNNER}:/runner.py:ro",
           "-w", "/work", IMAGE, "python", "-I", "/runner.py", f"/work/{Path(script_path).name}", "/work"]
    try:
        return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
                              creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired:
        subprocess.run(["docker", "kill", name], capture_output=True, timeout=10)
        raise
