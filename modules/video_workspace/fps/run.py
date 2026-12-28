"""
Tiến trình nâng fps: ffmpeg giải mã → lịch khung theo timestamp → nội suy trên GPU → ffmpeg mã hoá (NVENC nếu dùng được).
Chạy trong venvs/video:  python run.py job.json     (job do pipeline.Runner._fps ghi)

- Khung gốc trùng mốc đầu ra được đưa thẳng tới bộ mã hoá, không đi qua model.
- Đọc/ghi theo luồng với hàng đợi có giới hạn: RAM không phụ thuộc độ dài video.
- stdout: mỗi dòng một JSON ({"stage"…}, {"done","total"}, {"report"…}). Lỗi: traceback ở stderr, mã thoát khác 0.
"""

import collections
import json
import queue
import re
import subprocess
import sys
import threading
import time
from fractions import Fraction

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from timeline import Scheduler, is_cut

NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
MATRIX = {"bt709": (0.2126, 0.0722), "bt2020nc": (0.2627, 0.0593), "bt2020c": (0.2627, 0.0593)}  # còn lại: BT.601


LUMA = np.array([0.6, 0.2, 0.2], np.float32)  # trọng số Y, U, V khi so ảnh thu nhỏ


def local_diff(a, b, r=4):
    """Khác nhau giữa hai ảnh thu nhỏ khi mỗi điểm được khớp với điểm giống nhất trong ô ±r (chịu được chuyển động)."""
    def one(x, y):
        p = np.pad(y, ((r, r), (r, r), (0, 0)), mode="edge")
        h, w = x.shape[:2]
        return np.min([np.abs(x - p[i:i + h, j:j + w]) @ LUMA for i in range(2 * r + 1) for j in range(2 * r + 1)], axis=0).mean()
    return float(max(one(a, b), one(b, a)))


def say(**kw):
    print(json.dumps(kw), flush=True)


class Pixels:
    """YUV 4:2:0 thô ↔ RGB trên GPU. Màu phóng/thu theo khối 2×2 nên đi rồi về không lệch vị trí màu so với khung gốc giữ nguyên."""

    def __init__(self, w, h, ten_bit, matrix, full_range, device):
        self.w, self.h, self.device = w, h, device
        self.np_type, self.max = (np.uint16, 1023) if ten_bit else (np.uint8, 255)
        self.samples = w * h * 3 // 2
        s = 4 if ten_bit else 1
        self.y0, self.ys, self.cs, self.c0 = (0, self.max, self.max, 128 * s) if full_range else (16 * s, 219 * s, 224 * s, 128 * s)
        self.kr, self.kb = MATRIX.get(matrix, (0.299, 0.114))
        self.kg = 1 - self.kr - self.kb

    def to_rgb(self, raw):
        x = torch.from_numpy(raw).to(self.device).float()
        n = self.w * self.h
        y = (x[:n].view(1, 1, self.h, self.w) - self.y0) / self.ys
        c = (x[n:].view(1, 2, self.h // 2, self.w // 2) - self.c0) / self.cs
        u, v = F.interpolate(c, scale_factor=2, mode="nearest").chunk(2, 1)
        r = y + 2 * (1 - self.kr) * v
        b = y + 2 * (1 - self.kb) * u
        return torch.cat((r, (y - self.kr * r - self.kb * b) / self.kg, b), 1).clamp(0, 1)

    def from_rgb(self, rgb):
        r, g, b = rgb.float().clamp(0, 1).chunk(3, 1)
        y = self.kr * r + self.kg * g + self.kb * b
        c = F.avg_pool2d(torch.cat(((b - y) / (2 * (1 - self.kb)), (r - y) / (2 * (1 - self.kr))), 1), 2)
        x = torch.cat(((y * self.ys + self.y0).flatten(), (c * self.cs + self.c0).flatten())).round().clamp(0, self.max)
        return x.to(torch.uint16 if self.np_type is np.uint16 else torch.uint8)


class Decoder:
    """Khung thô + timestamp chính xác của từng khung (bộ lọc showinfo, cùng một lần giải mã nên luôn khớp 1–1)."""

    def __init__(self, job, px):
        cut = job.get("cut")
        args = [job["ffmpeg"], "-hide_banner", "-nostats", "-loglevel", "info", *(["-ss", str(cut["start"])] if cut else []), "-i", job["src"],
                *(["-t", str(cut["duration"])] if cut else []), "-map", "0:v:0", "-an", "-sn", "-dn",
                "-vf", ",".join([*job["filters"], f"format={job['pix_fmt']}", "showinfo=checksum=0"]),
                "-fps_mode", "passthrough", "-f", "rawvideo", "-"]
        self.px = px
        self.p = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                  creationflags=NO_WINDOW, bufsize=1 << 24)
        self.times, self.tail = queue.Queue(), collections.deque(maxlen=15)
        threading.Thread(target=self._stamps, daemon=True).start()
        self.q = queue.Queue(8)
        threading.Thread(target=self._read, daemon=True).start()

    def _stamps(self):
        tb = None
        for raw in iter(self.p.stderr.readline, b""):
            line = raw.decode("utf-8", "replace").rstrip()
            if "showinfo" not in line:
                self.tail.append(line)
            elif m := re.search(r"config in time_base: (\d+)/(\d+)", line):
                tb = Fraction(int(m[1]), int(m[2]))
            elif m := re.search(r"\bpts: *(-?\d+|NOPTS)", line):
                d = re.search(r"\bduration: *(\d+)", line)
                self.times.put((None if m[1] == "NOPTS" else int(m[1]) * tb, int(d[1]) * tb if d else Fraction(0)))
        self.times.put(None)

    def _read(self):
        try:
            while True:
                buf = np.empty(self.px.samples, self.px.np_type)
                view, got = memoryview(buf).cast("B"), 0
                while got < buf.nbytes and (n := self.p.stdout.readinto(view[got:])):
                    got += n
                if got < buf.nbytes:
                    break
                stamp = self.times.get(timeout=60)
                w, h = self.px.w, self.px.h
                small = [cv2.resize(buf[a:b].reshape(hh, ww), (64, 36), interpolation=cv2.INTER_AREA).astype(np.float32)
                         for a, b, hh, ww in ((0, w * h, h, w), (w * h, w * h * 5 // 4, h // 2, w // 2), (w * h * 5 // 4, None, h // 2, w // 2))]
                self.q.put((buf, *stamp, np.dstack(small) * (255 / self.px.max)))
            code = self.p.wait()
            self.q.put(None if code == 0 else RuntimeError("Error while decoding: " + " | ".join(self.tail)))
        except Exception as e:
            self.q.put(e)

    def __iter__(self):
        while (item := self.q.get()) is not None:
            if isinstance(item, Exception):
                raise item
            yield item


def _ebml(ident, data):
    return bytes.fromhex(ident) + (len(data) | 1 << 56).to_bytes(8, "big") + data


class Encoder:
    """Ghi khung vào ffmpeg. fps cố định: rawvideo -r. Timestamp tuỳ ý ("fill", "encode"): bọc khung thô trong Matroska để giữ đúng mốc."""

    def __init__(self, job, px):
        self.vfr = job["mode"] != "cfr"
        w, h = px.w, px.h
        fps = Fraction(job["fps"])
        ten = px.max == 1023
        nv = ["-preset", "p5", "-tune", "hq", "-rc", "vbr", "-cq", str(job["cq"]), "-b:v", "0", "-spatial-aq", "1", "-bf", "3"]
        gop = ["-g", str(round(fps * 2))]
        hevc = job["codec"] == "hevc"
        opts = [("hevc_nvenc", nv + (["-profile:v", "main10", "-pix_fmt", "p010le"] if ten else [])),
                ("libx265", ["-preset", "fast", "-crf", str(job["crf"])])] if hevc else \
               [("h264_nvenc", nv + ["-profile:v", "high"]), ("libx264", ["-preset", "fast", "-crf", str(job["crf"])])]
        self.name, enc = opts[0] if torch.cuda.is_available() and self._works(job, opts[0], w, h) else opts[1]
        if self.vfr:
            src = ["-f", "matroska", "-i", "-", "-fps_mode", "passthrough", "-enc_time_base", "1:90000", "-video_track_timescale", "90000"]
        else:
            src = ["-f", "rawvideo", "-pix_fmt", job["pix_fmt"], "-s", f"{w}x{h}", "-r", str(fps), "-i", "-"]
        # Gắn nhãn màu lên chính khung hình (setparams): -color_* ở đầu ra bị khung "không rõ màu" của rawvideo ghi đè
        tags = ":".join(f"{f}={job['color'][k]}" for k, f in (("space", "colorspace"), ("primaries", "color_primaries"), ("transfer", "color_trc"),
                                                             ("range", "range")) if job["color"].get(k))
        color = ["-vf", "setparams=" + tags] if tags else []
        self.p = subprocess.Popen([job["ffmpeg"], "-hide_banner", "-loglevel", "error", "-y", *src, "-c:v", self.name, *enc, *gop, *color,
                                   *(["-tag:v", "hvc1"] if hevc else []), job["out"]],
                                  stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, creationflags=NO_WINDOW)
        self.err = collections.deque(maxlen=15)
        self.reader = threading.Thread(target=lambda: self.err.extend(x.decode("utf-8", "replace").rstrip() for x in self.p.stderr), daemon=True)
        self.reader.start()
        if self.vfr:
            fourcc = b"Y3\x0b\x0a" if ten else b"I420"
            u = lambda i, n: _ebml(i, n.to_bytes(4, "big"))  # noqa: E731
            video = u("B0", w) + u("BA", h) + _ebml("2EB524", fourcc)
            track = u("D7", 1) + u("73C5", 1) + u("83", 1) + u("23E383", round(1e9 / fps)) + _ebml("86", b"V_UNCOMPRESSED") + _ebml("E0", video)
            self.p.stdin.write(_ebml("1A45DFA3", _ebml("4282", b"matroska") + u("4287", 4) + u("4285", 2))
                               + bytes.fromhex("18538067") + b"\x01" + b"\xff" * 7
                               + _ebml("1549A966", u("2AD7B1", 1000)) + _ebml("1654AE6B", _ebml("AE", track)))
        self.q, self.fail = queue.Queue(12), None
        self.th = threading.Thread(target=self._write, daemon=True)
        self.th.start()

    @staticmethod
    def _works(job, opt, w, h):
        """Thử mã hoá thật vài khung đúng kích thước: driver/GPU/giới hạn kích thước của NVENC không đoán được."""
        r = subprocess.run([job["ffmpeg"], "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", f"color=s={w}x{h}:r=30:d=0.2", "-c:v", opt[0],
                            *(opt[1] if "-pix_fmt" in opt[1] else [*opt[1], "-pix_fmt", "yuv420p"]), "-f", "null", "-"],
                           capture_output=True, timeout=60, creationflags=NO_WINDOW)
        return r.returncode == 0

    def _write(self):
        try:
            while (item := self.q.get()) is not None:
                t, data, ready = item
                if ready is not None:
                    ready.synchronize()
                    data = data.numpy()
                view = memoryview(data).cast("B")
                if self.vfr:
                    self.p.stdin.write(_ebml("1F43B675", _ebml("E7", round(t * 1_000_000).to_bytes(8, "big")) + _ebml("A3", b"\x81\0\0\x80" + bytes(view))))
                else:
                    self.p.stdin.write(view)
        except OSError as e:
            self.fail = e

    def put(self, *item):
        while True:
            if self.fail or not self.th.is_alive():
                self.reader.join(5)
                raise RuntimeError("Conversion failed! " + " | ".join(self.err))
            try:
                return self.q.put(item, timeout=1)
            except queue.Full:
                continue

    def close(self):
        self.q.put(None)
        self.th.join()
        try:
            self.p.stdin.close()
        except OSError as e:
            self.fail = self.fail or e
        code = self.p.wait()
        self.reader.join(5)
        if code or self.fail:
            raise RuntimeError("Conversion failed! " + " | ".join(self.err))


@torch.inference_mode()
def main(job):
    import engines

    t_start = time.time()
    say(stage="loading")
    device, dtype, device_name = engines.pick_device(job["gpu_id"])
    px = Pixels(job["width"], job["height"], job["pix_fmt"] == "yuv420p10le", job["color"].get("space"), job["color"].get("range") == "pc", device)
    engine = None
    if job.get("weights"):
        engine = engines.create(job["arch"], job["weights"], px.w, px.h, device, dtype)
        zero = engine.prepare(torch.zeros(1, 3, px.h, px.w, device=device))
        engine.interpolate(zero, zero, 0.5)  # làm nóng: lỗi thiếu VRAM hiện ra ngay, không phải giữa chừng
    enc = Encoder(job, px)
    sched = Scheduler(job["mode"], job["fps"], job["nominal_gap"], job.get("grid"))
    total = job["frames"]
    count = collections.Counter()
    say(stage="processing", device=device_name, encoder=enc.name)
    t_loop, last = time.time(), 0.0

    def emit(t, data, ready=None):
        nonlocal last
        enc.put(t, data, ready)
        count["out"] += 1
        if time.time() - last > 0.5:
            last = time.time()
            say(done=count["out"], total=max(total, count["out"]))

    def emit_gpu(t, rgb):
        x = px.from_rgb(rgb)
        if device.type == "cpu":
            return emit(t, x.numpy())
        host = torch.empty(x.shape, dtype=x.dtype, pin_memory=True)
        host.copy_(x, non_blocking=True)
        ev = torch.cuda.Event()
        ev.record()
        emit(t, host, ev)

    base, prev_t, dur = None, None, Fraction(0)

    def source():
        """Khung gốc với thời gian tính từ đầu, luôn tăng dần (bỏ khung trùng timestamp)."""
        nonlocal base, prev_t, dur
        for raw, t, d, small in Decoder(job, px):
            if t is None:
                t = prev_t + Fraction(job["nominal_gap"]) + base if prev_t is not None else Fraction(0)
            if base is None:
                base = Fraction(0) if job.get("cut") else t  # bản thử: mốc 0 là điểm cắt (khớp âm thanh), không phải khung đầu
            t = sched.regular(t - base) if not job.get("cut") else t
            if prev_t is not None and t <= prev_t:
                count["dropped"] += 1
                continue
            prev_t, dur = t, d
            count["source"] += 1
            yield {"raw": raw, "t": t, "small": small, "state": None}

    def diff(f, g):
        return float((np.abs(f["small"] - g["small"]) @ LUMA).mean()) if f and g else 0

    def state(f):
        if f["state"] is None:
            f["state"] = engine.prepare(px.to_rgb(f["raw"]))
        return f["state"]

    it = source()
    a, b, c = next(it, None), next(it, None), None
    if a is None:
        raise RuntimeError("Invalid data: không giải mã được khung hình nào")
    before = 0
    while b is not None:
        c = next(it, None)
        now = diff(a, b)
        cut = job["scene_detect"] and now >= 8 and is_cut(before, now, diff(b, c), local_diff(a["small"], b["small"]))
        steps = sched.pair(a["t"], b["t"])
        count["cuts"] += bool(cut)
        static = np.array_equal(a["raw"], b["raw"])  # hai khung gốc y hệt nhau: nội suy cũng ra đúng khung đó
        for t, alpha in steps:
            if alpha == 1:
                emit(t, b["raw"])
                b["used"] = True
            elif alpha == 0 or cut or static:
                emit(t, a["raw"])
                count["static" if static else "held"] += a.get("used", False)
                a["used"] = True
            else:
                emit_gpu(t, engine.interpolate(state(a), state(b), float(alpha)))
                count["interpolated"] += 1
        a["state"] = None
        a, b, before = b, c, now
    duration = Fraction(job["cut"]["duration"]) if job.get("cut") else a["t"] + (dur or Fraction(job["nominal_gap"]))
    for t in sched.tail(a["t"], duration):
        emit(t, a["raw"])
        count["held"] += a.get("used", False)
        a["used"] = True
    say(stage="encoding", done=count["out"], total=count["out"])
    enc.close()
    loop = time.time() - t_loop
    say(report={**{k: count[k] for k in ("source", "out", "interpolated", "held", "static", "cuts", "dropped")}, "duration": round(float(duration), 6),
                "device": device_name, "gpu": device.type == "cuda", "precision": "fp16" if dtype == torch.half else "fp32", "encoder": enc.name,
                "fps": round(count["out"] / loop, 1), "seconds": round(time.time() - t_start, 1),
                "vram_gb": round(torch.cuda.max_memory_reserved(device) / 2**30, 2) if device.type == "cuda" else None})


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    with open(sys.argv[1], encoding="utf-8") as fh:
        main(json.load(fh))
