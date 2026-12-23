"""Chạy tác vụ GPU nặng trong tiến trình con riêng (Giai đoạn 2 của lộ trình).

Lợi ích: OOM/crash của model không sập web server; thoát tiến trình trả sạch VRAM.
Đánh đổi: nạp lại model ở mỗi lượt (vài giây). Gọi bên trong `gpu.task(...)` để vẫn xếp hàng độc quyền.
Tắt: config `gpu_isolation.<kind>=false` hoặc biến môi trường PM_GPU_ISOLATION=0."""

import json
import os
import subprocess
import sys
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


def run(kind: str, payload: dict, timeout: int | None = None) -> dict:
    """Chạy worker và trả `result`. Ném WorkerError nếu worker báo lỗi/quá hạn/chết."""
    timeout = timeout or int(config.get().get("gpu_worker_timeout", 3600))
    try:
        p = subprocess.Popen([sys.executable, _MAIN, kind], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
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
