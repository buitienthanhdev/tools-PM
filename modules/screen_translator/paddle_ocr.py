"""Gọi tiến trình PaddleOCR (ocr_worker.py) chạy trong venv riêng, giữ sống giữa các lượt dịch.

Không có venv / tiến trình chết / quá giờ → available() = False hoặc ném PaddleUnavailable; engine quay về EasyOCR.
"""

import base64
import io
import json
import os
import queue
import subprocess
import sys
import threading
from pathlib import Path

from core import config


def _log(msg):
    """print an toàn với console cp1252 (log tiếng Việt không được làm hỏng lượt dịch)."""
    import sys

    enc = getattr(sys.stdout, "encoding", None) or "utf-8"
    print(msg.encode(enc, "replace").decode(enc, "replace"))

WORKER = Path(__file__).with_name("ocr_worker.py")
READY_TIMEOUT = 180  # lần đầu nạp 4 model trên CPU
REQ_TIMEOUT = 30


class PaddleUnavailable(Exception):
    pass


def python_path():
    p = (config.get().get("screen_translator") or {}).get("paddle_python")
    if p:
        return Path(p)
    return Path(os.environ.get("LOCALAPPDATA", "")) / "ZEROXAI" / "st-ocr" / "venv" / "Scripts" / "python.exe"


def available():
    return (config.get().get("screen_translator") or {}).get("ocr_engine", "hybrid") == "hybrid" and python_path().is_file()


class _Worker:
    def __init__(self):
        self.lock = threading.Lock()
        self.proc = None
        self.out = None
        self.seq = 0
        self.dead = False  # đã hỏng khi khởi động → không thử lại liên tục trong tiến trình này

    def _start(self):
        env = {**os.environ, "PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK": "True", "PYTHONIOENCODING": "utf-8"}
        flags = subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
        self.proc = subprocess.Popen([str(python_path()), "-I", str(WORKER)], stdin=subprocess.PIPE,
                                     stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env,
                                     creationflags=flags, text=True, encoding="utf-8", bufsize=1)
        self.out = queue.Queue()
        proc, q = self.proc, self.out

        def pump():
            for line in proc.stdout:
                q.put(line)
            q.put(None)

        threading.Thread(target=pump, daemon=True, name="st-paddle-out").start()
        first = self._read(READY_TIMEOUT)
        if not first.get("ready"):
            raise PaddleUnavailable("worker không báo sẵn sàng")

    def _read(self, timeout):
        try:
            line = self.out.get(timeout=timeout)
        except queue.Empty:
            self._kill()
            raise PaddleUnavailable("PaddleOCR quá thời gian") from None
        if line is None:
            self._kill()
            raise PaddleUnavailable("PaddleOCR đã dừng")
        return json.loads(line)

    def _kill(self):
        if self.proc and self.proc.poll() is None:
            self.proc.kill()
        self.proc = None

    def run(self, img, boxes_only=False):
        """img: PIL RGB → danh sách dòng {box, ch, lat, ko?} theo toạ độ của img."""
        with self.lock:
            if self.dead:
                raise PaddleUnavailable("PaddleOCR không khởi động được")
            if self.proc is None or self.proc.poll() is not None:
                try:
                    self._start()
                except (OSError, PaddleUnavailable, ValueError) as e:
                    self.dead = True
                    self._kill()
                    raise PaddleUnavailable(str(e)) from None
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            self.seq += 1
            req = {"id": self.seq, "png_b64": base64.b64encode(buf.getvalue()).decode(), "boxes_only": boxes_only}
            try:
                self.proc.stdin.write(json.dumps(req) + "\n")
                self.proc.stdin.flush()
            except OSError:
                self._kill()
                raise PaddleUnavailable("không gửi được ảnh cho PaddleOCR") from None
            res = self._read(REQ_TIMEOUT)
            if res.get("error"):
                raise PaddleUnavailable(res["error"])
            return res.get("lines") or []


_worker = _Worker()


def recognize(img):
    from . import onnx_rec

    if not onnx_rec.available():
        return _worker.run(img)
    return onnx_rec.read_lines(img, [ln["box"] for ln in _worker.run(img, boxes_only=True)])


def warm():
    """Nạp sẵn model Paddle (gọi kèm warm_up của engine)."""
    from PIL import Image

    if available():
        try:
            recognize(Image.new("RGB", (32, 32), "white"))
        except PaddleUnavailable as e:
            _log(f"[screen-translator] PaddleOCR chưa dùng được: {e}")
