"""Chạy tác vụ GPU nặng trong tiến trình con riêng (Giai đoạn 2 của lộ trình).

Lợi ích: OOM/crash của model không sập web server; thoát tiến trình trả sạch VRAM.
Đánh đổi: nạp lại model ở mỗi lượt (vài giây). Gọi bên trong `gpu.task(...)` để vẫn xếp hàng độc quyền.
Tắt: config `gpu_isolation.<kind>=false` hoặc biến môi trường PM_GPU_ISOLATION=0."""

import json
import os
import subprocess
import sys
import threading
from pathlib import Path

from core import config

_MAIN = str(Path(__file__).with_name("gpu_worker_main.py"))
_TAG = "@@RESULT@@ "


class WorkerError(RuntimeError):
    pass


def enabled(kind: str) -> bool:
    if os.environ.get("PM_GPU_ISOLATION") == "0":
        return False
    return bool((config.get().get("gpu_isolation") or {}).get(kind, True))


def run(kind: str, payload: dict, timeout: int | None = None, retries: int = 1) -> dict:
    """Chạy worker và trả `result`. Tiến trình chết bất thường (crash/OOM, không có kết quả) thì thử lại `retries` lần;
    lỗi do chính tác vụ (tệp hỏng...) hoặc quá hạn thì không thử lại. Ném WorkerError khi thất bại."""
    for attempt in range(retries + 1):
        try:
            return _run_once(kind, payload, timeout)
        except WorkerError as e:
            if attempt >= retries or "thoát bất thường" not in str(e):
                raise
            print(f"[gpu_worker] {kind} chết bất thường, thử lại ({attempt + 1}/{retries})")


def _env():
    """GPU bị tắt: giấu card khỏi tiến trình con, torch tự chạy bằng CPU."""
    from core import gpu

    return None if gpu.enabled() else {**os.environ, "CUDA_VISIBLE_DEVICES": "-1"}


def _run_once(kind: str, payload: dict, timeout: int | None = None) -> dict:
    timeout = timeout or int(config.get().get("gpu_worker_timeout", 3600))
    try:
        p = subprocess.Popen([sys.executable, _MAIN, kind], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace", env=_env())
    except OSError as e:
        raise WorkerError(f"không khởi động được worker: {e}") from e
    try:
        out, err = p.communicate(json.dumps(payload, ensure_ascii=False), timeout=timeout)
    except subprocess.TimeoutExpired:
        p.kill()
        p.communicate()
        raise WorkerError(f"worker `{kind}` quá {timeout}s, đã dừng") from None
    line = next((ln for ln in reversed(out.splitlines()) if ln.startswith(_TAG)), None)
    if line is None:
        raise WorkerError(f"worker `{kind}` thoát bất thường (mã {p.returncode}): {(err or out)[-400:]}")
    res = json.loads(line[len(_TAG):])
    if not res.get("ok"):
        raise WorkerError(res.get("error", "lỗi không rõ"))
    return res["result"]


def transcribe(path: str, model_name: str = "turbo", **decode) -> dict:
    """Whisper: trả {text, language, segments}. Dùng worker nếu bật, ngược lại chạy trong tiến trình web."""
    if enabled("whisper"):
        return run("whisper", {"path": path, "model": model_name, "decode": decode})
    from routes import speech

    res = speech.get_whisper(model_name).transcribe(path, **decode)
    return {"text": res.get("text", ""), "language": res.get("language", "unknown"),
            "segments": [{"id": s.get("id", i), "start": s["start"], "end": s["end"], "text": s["text"]}
                         for i, s in enumerate(res.get("segments", []))]}


class Service:
    """Tiến trình con sống lâu (giữ model trong VRAM giữa các lượt). Gọi `stop()` để nhả VRAM (gpu.register evictor)."""

    def __init__(self, kind: str):
        self.kind, self._p = kind, None
        self._lock = threading.Lock()

    def _start(self):
        self._p = subprocess.Popen([sys.executable, _MAIN, self.kind, "--serve"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                   stderr=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace", bufsize=1, env=_env())

    def stop(self):
        with self._lock:
            self._kill()

    def _kill(self):
        p, self._p = self._p, None
        if p and p.poll() is None:
            p.kill()
            p.wait()

    def call(self, payload: dict, timeout: int = 600):
        with self._lock:
            if self._p is None or self._p.poll() is not None:
                self._start()
            p = self._p
            result = {}

            def _read():
                for ln in p.stdout:
                    if ln.startswith(_TAG):
                        result["r"] = json.loads(ln[len(_TAG):])
                        return

            try:
                p.stdin.write(json.dumps(payload, ensure_ascii=False) + "\n")
                p.stdin.flush()
            except OSError as e:
                self._kill()
                raise WorkerError(f"worker `{self.kind}` đã chết: {e}") from e
            t = threading.Thread(target=_read, daemon=True)
            t.start()
            t.join(timeout)
            if "r" not in result:
                self._kill()
                raise WorkerError(f"worker `{self.kind}` không trả lời trong {timeout}s hoặc đã chết")
            if not result["r"].get("ok"):
                raise WorkerError(result["r"].get("error", "lỗi không rõ"))
            return result["r"]["result"]


class VoxProxy:
    """Thay cho VoxEngine trong web process: cùng chữ ký generate_tts_audio nhưng chạy ở worker riêng."""

    def __init__(self, svc: "Service"):
        self._svc = svc

    def load(self):
        return self

    def generate_tts_audio(self, **kwargs):
        import tempfile

        import numpy as np

        fd, out = tempfile.mkstemp(suffix=".npy")
        os.close(fd)
        try:
            r = self._svc.call({"kwargs": kwargs, "out_npy": out}, timeout=int(config.get().get("gpu_worker_timeout", 3600)))
            return r["sr"], np.load(out), r.get("seed")
        finally:
            try:
                os.remove(out)
            except OSError:
                pass
