"""
Xử lý một job: lập kế hoạch → (chuẩn hoá) → chạy CLI backend của REAL-Video-Enhancer → nâng fps → kiểm tra đầu ra.

Nâng fps (fps_engine = "native", mặc định) do fps/run.py làm: theo timestamp, tối thiểu 120 fps, không hạ fps nguồn. RVE chỉ
còn lo tăng độ phân giải và phục hồi, chạy TRƯỚC (ít khung hơn nên nhanh hơn). fps_engine = "rve" → nội suy cũ của RVE.

Vì sao có bước chuẩn hoá (đã đọc mã upstream, commit ghi trong VENDOR.md):
- RVE nhận --start_time/--end_time nhưng lệnh đọc khung hình KHÔNG dùng chúng → tự cắt đoạn thử ra file trung gian.
- RVE đọc khung hình thô với kích thước cố định → video xoay / SAR ≠ 1 / kích thước lẻ phải được đưa về dạng chuẩn.
- RVE ghi fps cố định = fps × hệ số → video fps biến thiên phải đổi sang fps cố định trước, nếu không thời lượng sai.
- RVE luôn ghép phụ đề bằng "-c:s copy" vào MP4 → phụ đề dạng văn bản/ảnh làm ffmpeg lỗi → bỏ phụ đề (báo rõ).
File trung gian dùng FFV1 (không mất dữ liệu), âm thanh giữ nguyên (copy).

Theo dõi tiến trình: RVE in "Total Output Frames: N" (stderr) và "FPS: x Current Frame: n ETA: …" (stdout, '\\r').
Khi một luồng render của RVE lỗi, tiến trình KHÔNG tự thoát (đã gặp khi thử) → phát hiện "Exception in thread" / không
có khung hình mới quá stall_timeout_s → diệt cả cây tiến trình.
"""

import json
import os
import re
import shutil
import subprocess
import threading
import time
from fractions import Fraction

import psutil

from . import catalog, db, models, probe, settings
from .fps import timeline
from .fps.timeline import std_fps

NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
FPS_RUN = os.path.join(settings.MODULE_DIR, "fps", "run.py")
MP4_VIDEO = {"h264", "hevc", "av1", "vp9"}  # chép nguyên luồng hình vào MP4 được


class JobError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


class Cancelled(Exception):
    pass


# ── Kế hoạch ─────────────────────────────────────────────────────
def normalized_size(v):
    """Kích thước khung sau bước chuẩn hoá — PHẢI khớp đúng bộ lọc ffmpeg trong Runner._normalize:
    ffmpeg xoay khung trước (SAR đảo khi xoay 90/270), rồi scale=trunc(iw*sar/2)*2:ih, rồi làm chẵn trunc(x/2)*2."""
    w, h = v["width"], v["height"]
    try:
        sar = Fraction(str(v.get("sar") or "1:1").replace(":", "/"))
    except (ValueError, ZeroDivisionError):
        sar = Fraction(1)
    if sar <= 0:
        sar = Fraction(1)
    if v.get("rotation") in (90, 270):
        w, h, sar = h, w, 1 / sar
    if sar != 1:
        w = int(float(w) * float(sar) / 2) * 2  # cùng phép tính dấu phẩy động với biểu thức của ffmpeg
    return w // 2 * 2, h // 2 * 2


def plan(info, conf, cfg=None):
    """Kiểm tra cấu hình theo danh mục + giới hạn, tính thông số đầu ra. Raise JobError nếu không hợp lệ."""
    cfg = cfg or settings.get()
    allowed = catalog.allowed(cfg)
    v = info["video"]
    warnings = []
    up = conf.get("upscale")
    it = conf.get("interpolate")
    rs = list(conf.get("restore") or [])
    if up and (up not in allowed or allowed[up]["kind"] != "upscale"):
        raise JobError("bad_model", "Model tăng độ phân giải không hợp lệ")
    if it and (it not in allowed or allowed[it]["kind"] != "interpolate"):
        raise JobError("bad_model", "Model nội suy không hợp lệ")
    if len(rs) > 2 or len(set(rs)) != len(rs) or any(r not in allowed or allowed[r]["kind"] != "restore" for r in rs):
        raise JobError("bad_model", "Model phục hồi không hợp lệ (tối đa 2, không trùng)")
    if len({allowed[r]["group"] for r in rs}) != len(rs):
        raise JobError("bad_model", "Chỉ chọn một model cho mỗi loại phục hồi")
    native = bool(it) and cfg["fps_engine"] == "native"
    target = conf.get("target_fps") if it else None
    if native and target is None and conf.get("factor") is None:
        target = timeline.MIN_FPS
    if target is not None:
        if not isinstance(target, int) or isinstance(target, bool) or target not in catalog.TARGET_FPS:
            raise JobError("bad_target", f"fps đích phải là {', '.join(map(str, catalog.TARGET_FPS))}")
        if conf.get("factor") is not None:
            raise JobError("bad_option", "Chọn hệ số nội suy HOẶC fps đích, không chọn cả hai")
        raw = None
    else:
        raw = conf.get("factor") if it else 1
    # Không làm tròn ngầm (2.5 → 2 là sai ý người dùng): chỉ nhận đúng số nguyên trong danh sách
    factor = raw if isinstance(raw, int) and not isinstance(raw, bool) else -1
    if it and target is None and factor not in catalog.INTERPOLATE_FACTORS:
        raise JobError("bad_factor", f"Hệ số nội suy phải là {', '.join(map(str, catalog.INTERPOLATE_FACTORS))}")
    if not (up or it or rs):
        raise JobError("nothing", "Chưa chọn thao tác nào")
    sd = conf.get("scene_detect") or "pyscenedetect"
    if sd not in catalog.SCENE_DETECT and sd not in catalog.SCENE_DETECT_NATIVE:
        raise JobError("bad_option", "Phương pháp phát hiện chuyển cảnh không hợp lệ")
    if native:
        sd = "none" if sd == "none" else "auto"
    elif sd == "auto":
        sd = "pyscenedetect"
    if it and rs and sd == "pyscenedetect":
        sd = "mean"
        warnings.append("Khi kết hợp phục hồi với nội suy, phát hiện chuyển cảnh dùng phương pháp 'độ sáng trung bình' "
                        "(PySceneDetect của backend lỗi với tổ hợp này)")
    duration = info["duration"]
    start = end = None
    if conf.get("preview"):
        try:
            start = max(0.0, float(conf["preview"].get("start") or 0))
        except (TypeError, ValueError, AttributeError) as e:
            raise JobError("bad_option", "Thời điểm bắt đầu xử lý thử không hợp lệ") from e
        start = min(start, max(0.0, duration - 1))
        end = min(duration, start + float(cfg["preview_seconds"]))
        duration = end - start
    if info["duration"] > cfg["max_duration_s"]:
        raise JobError("too_long", f"Video dài {info['duration']:.0f}s vượt giới hạn {cfg['max_duration_s']}s")
    w, h = normalized_size(v)
    if w * h > cfg["max_input_pixels"]:
        raise JobError("too_large", f"Độ phân giải đầu vào {w}×{h} vượt giới hạn")
    scale = catalog.MODELS[up]["scale"] if up else 1
    ow, oh = w * scale, h * scale
    if ow * oh > cfg["max_output_pixels"]:
        lim = cfg["max_output_pixels"]
        raise JobError("output_too_large", f"Đầu ra {ow}×{oh} vượt giới hạn {lim // 1_000_000} megapixel — chọn model hệ số nhỏ hơn "
                                            f"hoặc video độ phân giải thấp hơn")
    fps_in = std_fps(v["fps"] or 30)
    resample = False
    mode = None
    if native and target == timeline.MIN_FPS:
        if up or rs:  # RVE chạy trước và luôn xuất fps cố định
            mode = "keep" if float(fps_in) >= timeline.MIN_FPS - 0.001 else "cfr"
        else:
            src_fps = float(Fraction(v["grid"])) if v.get("grid") else v["fps"] or 30
            mode = timeline.decide(src_fps, v["vfr"], v.get("peak_fps"), v.get("max_gap"))
            if mode == "copy" and (start is not None or v["codec"] not in MP4_VIDEO):
                mode = "encode"  # phải mã hoá lại (cắt đoạn thử / MP4 không chứa được) nhưng vẫn giữ mọi khung và timestamp
        if mode == "cfr":
            fps_out = Fraction(target)
        elif mode == "fill":
            fps_out = Fraction(max(timeline.MIN_FPS, round(v["fps"])))
            warnings.append(f"Video fps biến thiên, có đoạn tới {v['peak_fps']:.0f} fps → giữ mọi khung gốc đúng thời điểm và chèn "
                            f"thêm khung ở đoạn dưới {target} fps (đầu ra cũng biến thiên, không đoạn nào dưới {target} fps)")
        else:
            fps_out = fps_in
            warnings.append(f"Video gốc đã có {round(float(fps_in), 3):g} fps (từ {target} trở lên) → giữ nguyên mọi khung hình, không nội suy")
    elif native:
        mode = "cfr"
        if target is not None and target <= float(fps_in) * 1.01:
            raise JobError("bad_target", f"fps đích {target} phải lớn hơn fps gốc {float(fps_in):.3f}")
        fps_out = Fraction(target) if target is not None else fps_in * factor
    elif target is not None:
        if target <= float(fps_in) * 1.01:
            raise JobError("bad_target", f"fps đích {target} phải lớn hơn fps gốc {float(fps_in):.3f}")
        factor = next((f for f in catalog.INTERPOLATE_FACTORS if float(fps_in) * f >= target - 0.01), None)
        if factor is None:
            raise JobError("bad_target", f"Từ {float(fps_in):.3f} fps không lên được {target} fps (tối đa ×{max(catalog.INTERPOLATE_FACTORS)})")
        resample = abs(float(fps_in) * factor - target) > 0.01
        fps_out = Fraction(target) if resample else fps_in * factor
        if resample:
            warnings.append(f"Nội suy ×{factor} ({float(fps_in) * factor:.3f} fps) rồi đổi về đúng {target} fps — "
                            "một số khung nội suy bị bỏ, chuyển động có thể không đều bằng hệ số nguyên")
    else:
        fps_out = fps_in * factor
    if mode in ("keep", "copy", "encode"):
        it = None  # không có gì để nội suy
    if float(fps_out) > cfg["max_output_fps"] and mode in (None, "cfr"):
        raise JobError("fps_too_high", f"fps đầu ra {float(fps_out):.2f} vượt giới hạn {cfg['max_output_fps']}")
    needs_rve = bool(up or rs or (it and not native))
    reasons = probe.needs_normalize(info, start, end) if needs_rve else []
    codecs = info.get("subtitle_codecs") or []
    subs_keep = [i for i, c in enumerate(codecs) if c in catalog.TEXT_SUBS]
    if info["subtitles"]:
        if needs_rve:
            reasons.append("tách phụ đề (ghép lại ở bước cuối)")
        dropped = [c for c in codecs if c not in catalog.TEXT_SUBS]
        if subs_keep:
            warnings.append(f"Giữ {len(subs_keep)} phụ đề dạng chữ (chuyển sang mov_text trong MP4)")
        if dropped:
            warnings.append(f"Bỏ {len(dropped)} phụ đề dạng ảnh ({', '.join(sorted(set(dropped)))}) — MP4 không chứa được loại này")
    a = info["audio"]
    audio = "none"
    if a:
        audio = "copy" if a["browser_ok"] else "aac"
        if audio == "aac":
            warnings.append(f"Âm thanh {a['codec']} không phát được trên trình duyệt trong MP4 → chuyển sang AAC 192 kbps")
        if a["count"] > 1:
            warnings.append(f"Video có {a['count']} luồng âm thanh — tất cả được giữ")
    hdr = bool(v["hdr"])
    fps_only = mode is not None and not needs_rve
    ten_bit = hdr or (fps_only and v["bit_depth"] > 8)
    codec = "hevc" if ten_bit or (fps_only and max(w, h) > 4096) else "h264"
    if mode == "copy":
        codec = v["codec"]
    elif fps_only:
        if ten_bit:
            warnings.append(f"Video {'HDR' if hdr else '10-bit'} → xuất H.265 10-bit để giữ độ sâu màu. Một số trình duyệt không phát "
                            "được, vẫn tải xuống xem bằng trình phát video"
                            + (". Thông tin HDR tĩnh/động (độ sáng tối đa, Dolby Vision, HDR10+) không giữ được" if hdr else ""))
        if not v["pix_fmt"].startswith(("yuv420", "yuvj420", "nv12", "p010")):
            warnings.append(f"Định dạng màu {v['pix_fmt']} được chuyển sang 4:2:0 để phát được rộng rãi")
    elif hdr:
        warnings.append("Video HDR: xử lý ở chế độ HDR của backend, xuất H.265 10-bit (HEVC). Một số trình duyệt không phát được "
                        "HEVC — vẫn tải xuống được để xem bằng trình phát video")
    elif v["bit_depth"] > 8:
        warnings.append(f"Video {v['bit_depth']}-bit SDR: backend xử lý ở 8-bit, đầu ra H.264 8-bit (mất độ sâu màu)")
    if v["vfr"] and (needs_rve or (mode == "cfr" and target != timeline.MIN_FPS)):
        warnings.append(f"Video có fps biến thiên → chuyển sang {float(fps_in):.3f} fps cố định trước khi xử lý")
    if v["rotation"] and mode != "copy":
        warnings.append(f"Video có metadata xoay {v['rotation']}° → xoay thật khung hình trước khi xử lý")
    if it and float(fps_out) > 60:
        warnings.append(f"fps đầu ra {float(fps_out):.0f} — nhiều màn hình/trình duyệt chỉ hiển thị tối đa 60–144 fps")
    frames = v["frames"] if mode == "copy" and v["frames"] else round(duration * float(fps_out))
    if target is not None and native:
        factor = None
    fps_plan = None if mode in (None, "keep") else {
        "mode": mode, "min_fps": timeline.MIN_FPS if target == timeline.MIN_FPS else None,
        "fps": f"{fps_out.numerator}/{fps_out.denominator}"}
    return {
        "fps": fps_plan, "needs_rve": needs_rve,
        "upscale": up, "interpolate": it, "factor": factor, "target_fps": target, "resample": resample, "subs_keep": subs_keep,
        "restore": rs, "scene_detect": sd if it else None, "engine": cfg["fps_engine"] if it else None,
        "start": start, "end": end, "duration": round(duration, 3),
        "input": {"width": w, "height": h, "fps": float(fps_in), "fps_fraction": f"{fps_in.numerator}/{fps_in.denominator}"},
        "output": {"width": ow, "height": oh, "fps": round(float(fps_out), 3), "frames": frames,
                   "codec": codec, "pix_fmt": "yuv420p10le" if ten_bit else "yuv420p", "container": "mp4",
                   "audio": audio},
        "hdr": hdr, "normalize": reasons, "warnings": warnings,
        "models": {k: {"id": k, "file": catalog.MODELS[k]["file"], "sha256": catalog.MODELS[k]["sha256"],
                       "license": catalog.MODELS[k]["license"]} for k in [x for x in (up, it, *rs) if x]},
    }


# ── Thực thi ─────────────────────────────────────────────────────
def kill_tree(pid):
    """Windows: python.exe của venv sinh thêm tiến trình con; ffmpeg là con của tiến trình đó → diệt cả cây."""
    try:
        p = psutil.Process(pid)
    except psutil.NoSuchProcess:
        return
    procs = p.children(recursive=True) + [p]
    for x in procs:
        try:
            x.kill()
        except psutil.NoSuchProcess:
            pass
    psutil.wait_procs(procs, timeout=10)


class Runner:
    """Chạy một job; job: dict từ DB. update(**fields) ghi tiến độ; cancelled() kiểm tra yêu cầu huỷ."""

    def __init__(self, job, video, update, cancelled, log):
        self.job, self.video = job, video
        self.update, self.cancelled, self.log = update, cancelled, log
        self.cfg = settings.get()
        self.work = settings.data_dir("work", job["id"])
        self.proc = None

    def _check(self):
        if self.cancelled():
            raise Cancelled()

    def _disk(self, need_bytes):
        free = shutil.disk_usage(self.work).free
        if free - need_bytes < self.cfg["min_free_disk_gb"] * 1024 ** 3:
            raise JobError("disk_full", f"Máy chủ không đủ dung lượng trống (còn {free / 1024 ** 3:.1f} GB) — job tạm dừng an toàn")

    def run(self):
        p = db.loads(self.job["plan_json"])
        info = db.loads(self.video["info_json"])
        src = self.video["path"]
        out_frames = p["output"]["frames"]
        # Ước tính dung lượng: trung gian FFV1 ~ 1,5 byte/điểm ảnh/khung; đầu ra H.264 ~ 0,1 byte/điểm ảnh/khung
        in_px = p["input"]["width"] * p["input"]["height"] * p["duration"] * p["input"]["fps"]
        out_px = p["output"]["width"] * p["output"]["height"] * out_frames
        self._disk((in_px * 1.5 if p["normalize"] else 0) + out_px * 0.1)
        # 1. Model
        self.update(stage="preparing", message="Chuẩn bị model", progress=None, eta_s=None)
        paths = {}
        for mid in p["models"]:
            self._check()
            paths[mid] = models.ensure(mid, log=self.log)
        # 2. Chuẩn hoá
        rve_in = src
        if p["normalize"]:
            self.update(stage="preparing", message="Chuẩn hoá video: " + ", ".join(p["normalize"]))
            rve_in = self._normalize(src, info, p)
        # 3. RVE (tăng độ phân giải / phục hồi), rồi nâng fps
        fp = p.get("fps")
        out = os.path.join(self.work, "output.mp4")
        if fp and fp["mode"] == "copy":
            self._copy(src, out, p, info)
            return self._finish(out, p, info, None)
        done, report = src, None
        if p.get("needs_rve", True):  # job tạo trước bản này không có khoá needs_rve/fps
            done = os.path.join(self.work, "rve.mp4")
            self._rve(rve_in, done, p, paths)
        if fp:
            src_fps, done = done, os.path.join(self.work, "fps.mp4")
            report = self._fps(src_fps, done, p, info, paths)
        # 4. Ghép âm thanh từ file gốc (RVE copy âm thanh qua container làm lệch ~1 khung AAC priming; bản thử cần cắt chính xác)
        self._mux(done, src, out, p, info)
        return self._finish(out, p, info, report)

    def _finish(self, out, p, info, report):
        self.update(stage="verifying", message="Kiểm tra file đầu ra", progress=100.0, eta_s=0)
        res = self._verify(out, p, info)
        if p.get("fps"):
            res["validation"] = self._verify_fps(out, p, info, report)
            res["fps_report"] = report
        final = os.path.join(settings.data_dir("results"), f"{self.job['id']}.mp4")
        os.replace(out, final)
        return final, res

    def _mux(self, video, src, out, p, info):
        self.update(stage="encoding", message="Ghép âm thanh gốc", progress=99.0, eta_s=None)
        subs = p.get("subs_keep") or []
        if p["output"]["audio"] == "none" and not subs and not p.get("resample") and not p.get("fps"):
            os.replace(video, out)
            return
        if p.get("resample"):
            self.update(message=f"Đổi về đúng {p['target_fps']} fps")
        # Căn theo thời điểm KHUNG GIẢI MÃ ĐẦU TIÊN (đã áp edit list), không theo start_time của luồng: khi RVE tự ghép
        # âm thanh AAC, -avoid_negative_ts đẩy luồng hình đi một khoảng bằng priming (~21 ms). Đích: hình − tiếng như file gốc
        # (bản thử: khung đầu ↔ mẫu âm thanh tại điểm cắt). Đã kiểm chứng bằng video chớp sáng + tiếng bíp.
        trim = p["start"] is not None
        v_out = (_first_pts(video, "v:0") or 0.0) - (_fmt_start(video) or 0.0)
        if trim:
            want = 0.0
        else:
            s_v, s_a, s_m = _first_pts(src, "v:0") or 0.0, _first_pts(src, "a:0") or 0.0, _fmt_start(src) or 0.0
            want = (s_v - s_m) - (s_a - s_m)
        shift = round(want - v_out, 6)
        self.log(f"MUX căn hình: khung đầu ra {v_out:.4f}s, đích {want:.4f}s → dịch {shift:+.4f}s")
        args = [settings.ffmpeg(), "-hide_banner", "-loglevel", "error", "-y"]
        if abs(shift) > 0.0005:
            args += ["-itsoffset", f"{shift:.6f}"]
        args += ["-i", video]
        if trim:
            args += ["-ss", f"{p['start']:.3f}", "-t", f"{p['duration']:.3f}"]
        args += ["-i", src, "-map", "0:v:0"]
        if p["output"]["audio"] != "none":
            args += ["-map", "1:a"]
        for i in subs:
            args += ["-map", f"1:s:{i}"]
        if p.get("resample"):  # đổi fps → phải mã lại hình
            args += ["-vf", f"fps={p['target_fps']}", "-crf", str(int(self.cfg["crf"]))]
            args += (["-c:v", "libx265", "-pix_fmt", "yuv420p10le", "-tag:v", "hvc1"] if p["hdr"]
                     else ["-c:v", "libx264", "-pix_fmt", "yuv420p"])
        else:
            args += ["-c:v", "copy"]
        if subs:
            args += ["-c:s", "mov_text"]
        if p.get("fps"):
            args += ["-map_metadata", "1"]  # tiêu đề, ngày quay… của file gốc
        if p["output"]["audio"] == "none":
            pass
        elif p["output"]["audio"] == "copy" and not trim:
            args += ["-c:a", "copy"]
        else:  # mã lại: âm thanh không phát được trên trình duyệt, hoặc bản thử (cắt chính xác tới mẫu)
            args += ["-c:a", "aac", "-b:a", "192k"]
        args += ["-movflags", "+faststart", "-shortest" if trim else "-dn", out]
        self.log("MUX: " + " ".join(args))
        r = subprocess.run(args, capture_output=True, timeout=3600, creationflags=NO_WINDOW)
        if r.returncode != 0 or not os.path.isfile(out):
            err = r.stderr.decode("utf-8", "replace")
            self.log("mux: " + err[-2000:])
            raise JobError(_classify(err)[0], "Không ghép được âm thanh: " + _last(err))

    def _copy(self, src, out, p, info):
        """Nguồn đã đủ fps: chép nguyên luồng hình (không giải mã/mã hoá lại), chỉ đổi âm thanh/phụ đề nếu MP4 cần."""
        self.update(stage="encoding", message="Video đã đủ fps — giữ nguyên hình, chỉ đóng gói MP4", progress=None, eta_s=None)
        args = [settings.ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-map", "0:v:0", "-map", "0:a?"]
        for i in p["subs_keep"]:
            args += ["-map", f"0:s:{i}"]
        args += ["-c:v", "copy", *(["-tag:v", "hvc1"] if info["video"]["codec"] == "hevc" else []),
                 *(["-c:a", "aac", "-b:a", "192k"] if p["output"]["audio"] == "aac" else ["-c:a", "copy"]),
                 "-c:s", "mov_text", "-dn", "-movflags", "+faststart", out]
        self.log("COPY: " + " ".join(args))
        r = subprocess.run(args, capture_output=True, timeout=3600, creationflags=NO_WINDOW)
        if r.returncode != 0 or not os.path.isfile(out):
            err = r.stderr.decode("utf-8", "replace")
            raise JobError(_classify(err)[0], "Không đóng gói được video: " + _last(err))

    def _fps(self, src, out, p, info, paths):
        """Chạy fps/run.py (tiến trình riêng trong venv video) và theo dõi tiến độ. Trả báo cáo của engine."""
        cfg, fp, direct = self.cfg, p["fps"], not p["needs_rve"]
        v = info["video"] if direct else probe.probe(src)["video"]
        it = p["interpolate"]
        job = {
            "ffmpeg": settings.ffmpeg(), "src": src, "out": out, "width": p["output"]["width"], "height": p["output"]["height"],
            "pix_fmt": p["output"]["pix_fmt"], "codec": p["output"]["codec"], "filters": _square_filters(v) if direct else [],
            "cut": {"start": f"{p['start']:.3f}", "duration": f"{p['duration']:.3f}"} if direct and p["start"] is not None else None,
            "mode": fp["mode"], "fps": fp["fps"], "frames": p["output"]["frames"],
            "nominal_gap": str(1 / Fraction(v["grid"])) if v.get("grid") else str(v.get("gap") or 1 / v["fps"]), "grid": v.get("grid"),
            # Nhãn màu chỉ đúng khi hình vốn là YUV (nguồn RGB được ffmpeg đổi theo mặc định của nó)
            "color": {k: v.get(f"color_{k}") for k in ("space", "primaries", "transfer", "range")} if v["pix_fmt"].startswith(("yuv", "nv", "p0")) else {},
            "cq": int(cfg["nvenc_cq"]), "crf": int(cfg["crf"]), "gpu_id": cfg["gpu_id"], "scene_detect": p["scene_detect"] != "none",
            "arch": catalog.MODELS[it]["arch"] if it else None, "weights": paths[it] if it else None}
        path = os.path.join(self.work, "fps.json")  # đường dẫn chứa mã job → worker.recover nhận ra tiến trình sót lại
        with open(path, "w", encoding="utf-8") as f:
            json.dump(job, f)
        self.log("FPS: " + json.dumps(job, ensure_ascii=False))
        self.update(stage="loading", message="Khởi tạo AI nội suy khung hình", progress=None, eta_s=None, frames_done=None, fps=None)
        t0 = time.time()
        self.proc = subprocess.Popen([cfg["python"], "-E", "-s", FPS_RUN, path], stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                     creationflags=NO_WINDOW)
        self.update(pid=self.proc.pid)
        st = {"total": None, "done": 0, "last_change": time.time(), "first": None, "err_tail": [], "report": None, "message": None}

        def read_out():
            for raw in self.proc.stdout:
                try:
                    m = json.loads(raw)
                except ValueError:
                    continue
                if "device" in m:
                    st["message"] = f"AI nội suy trên {m['device']} · mã hoá {m['encoder']}"
                if m.get("done"):
                    st["last_change"] = time.time()
                    st["done"], st["total"] = m["done"], m["total"]
                    st["first"] = st["first"] or (time.time(), m["done"])
                if "report" in m:
                    st["report"] = m["report"]

        def read_err():
            for raw in self.proc.stderr:
                line = raw.decode("utf-8", "replace").rstrip()
                self.log(line)
                st["err_tail"] = (st["err_tail"] + [line])[-40:]

        ts = [threading.Thread(target=f, daemon=True) for f in (read_out, read_err)]
        for t in ts:
            t.start()
        last_db = 0
        try:
            while self.proc.poll() is None:
                now = time.time()
                if self.cancelled():
                    raise Cancelled()
                if now - t0 > cfg["max_runtime_s"]:
                    raise JobError("timeout", f"Job chạy quá {cfg['max_runtime_s'] // 60} phút — đã dừng")
                if now - st["last_change"] > cfg["stall_timeout_s"]:
                    raise JobError("stalled", f"Không có khung hình mới nào trong {cfg['stall_timeout_s']} giây — đã dừng")
                if now - last_db >= 1:
                    last_db = now
                    self._progress(st, p, now)
                time.sleep(0.25)
        except BaseException:
            kill_tree(self.proc.pid)
            raise
        for t in ts:
            t.join(5)
        if self.proc.returncode != 0 or not st["report"] or not os.path.isfile(out):
            code, msg = _classify("\n".join(st["err_tail"]))
            raise JobError(code, msg)
        self.log("FPS báo cáo: " + json.dumps(st["report"], ensure_ascii=False))
        return st["report"]

    def _verify_fps(self, out, p, info, report):
        """Đo lại file đầu ra (không tin metadata lẫn báo cáo của engine): số khung, nhịp từng khung, khung cuối giải mã được."""
        fp = p["fps"]
        r = subprocess.run([settings.ffprobe(), "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", out],
                           capture_output=True, timeout=600, creationflags=NO_WINDOW)
        pts = sorted(float(x.strip().strip(",")) for x in r.stdout.decode().splitlines() if re.match(r"^-?\d", x))
        gaps = [b - a for a, b in zip(pts, pts[1:])] or [0]
        want = report["out"] if report else info["video"].get("frames")
        problems = []
        if want and len(pts) != want:
            problems.append(f"{len(pts)} khung ≠ {want}")
        if min(gaps) <= 0 and len(pts) > 1:
            problems.append("timestamp không tăng dần")
        fps = float(Fraction(fp["fps"]))
        if fp["mode"] == "cfr" and max(abs(g - 1 / fps) for g in gaps) > 0.0001 and len(pts) > 1:
            problems.append(f"nhịp khung không đều {fps:.3f} fps")
        if fp["mode"] == "fill" and max(gaps) * fp["min_fps"] > 1.11:
            problems.append(f"có chỗ dưới {fp['min_fps']} fps")
        if report and abs(len(pts) / fps - report["duration"]) > 1 / fps and fp["mode"] == "cfr":
            problems.append("sai thời lượng")
        dec = subprocess.run([settings.ffmpeg(), "-hide_banner", "-v", "error", "-sseof", "-1", "-i", out, "-map", "0:v:0", "-fps_mode", "passthrough", "-enc_time_base", "demux", "-f", "null", "-"],
                             capture_output=True, timeout=600, creationflags=NO_WINDOW)
        if dec.returncode != 0 or dec.stderr.strip():
            problems.append("đoạn cuối không giải mã được: " + _last(dec.stderr.decode("utf-8", "replace")))
        if problems:
            raise JobError("bad_output", "Đầu ra không đúng: " + "; ".join(problems))
        return {"frames": len(pts), "min_gap_ms": round(min(gaps) * 1000, 3), "max_gap_ms": round(max(gaps) * 1000, 3), "tail_ok": True}

    def _normalize(self, src, info, p):
        v = info["video"]
        dst = os.path.join(self.work, "input.mkv")
        args = [settings.ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-fflags", "+genpts"]
        if p["start"] is not None:
            args += ["-ss", f"{p['start']:.3f}"]
        args += ["-i", src]
        if p["end"] is not None:
            args += ["-t", f"{p['end'] - p['start']:.3f}"]
        args += ["-map", "0:v:0", "-an", "-sn", "-dn", "-vf", ",".join(_square_filters(v))]  # âm thanh ghép lại từ file gốc ở bước cuối
        if v["vfr"]:
            args += ["-fps_mode", "cfr", "-r", p["input"]["fps_fraction"]]
        args += ["-c:v", "ffv1", "-level", "3", "-slices", "16", "-g", "1", "-avoid_negative_ts", "make_zero", dst]
        self.log("NORMALIZE: " + " ".join(args))
        t0 = time.time()
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, creationflags=NO_WINDOW)
        self.update(pid=self.proc.pid)
        err = []
        th = threading.Thread(target=lambda: err.extend(self.proc.stderr.read().decode("utf-8", "replace").splitlines()), daemon=True)
        th.start()
        while self.proc.poll() is None:
            if self.cancelled():
                kill_tree(self.proc.pid)
                raise Cancelled()
            if time.time() - t0 > self.cfg["max_runtime_s"]:
                kill_tree(self.proc.pid)
                raise JobError("timeout", "Chuẩn hoá video quá thời gian cho phép")
            time.sleep(0.5)
        th.join(5)
        for line in err[-20:]:
            self.log("ffmpeg: " + line)
        if self.proc.returncode != 0 or not os.path.isfile(dst):
            raise JobError(_classify("\n".join(err))[0], "Không chuẩn hoá được video: " + (err[-1][:200] if err else "lỗi ffmpeg"))
        return dst

    def _rve(self, src, out, p, paths):
        cfg = self.cfg
        args = [cfg["python"], "-E", "-s", "rve-backend.py", "-i", src, "-o", out, "--backend", cfg["backend"],
                "--device", "cuda", "--pytorch_gpu_id", str(cfg["gpu_id"]), "--ffmpeg_path", settings.ffmpeg(),
                # Còn một lần mã hoá nữa ở bước nâng fps → file trung gian nén nhẹ hơn
                "--cwd", self.work, "--overwrite", "--crf", str(int(cfg["crf"]) - (6 if p.get("fps") else 0)),
                # Âm thanh của RVE bị thay ở bước ghép; chỉ cần ffmpeg của RVE ghi được (định dạng không vào được MP4 → AAC)
                "--audio_encoder_preset", "copy_audio" if p["output"]["audio"] != "aac" else "aac"]
        if p["hdr"]:
            args += ["--hdr_mode", "--video_encoder_preset", "libx265", "--video_pixel_format", "yuv420p10le"]
        else:
            args += ["--video_encoder_preset", "libx264", "--video_pixel_format", "yuv420p"]
        for r in p["restore"]:
            args += ["--extra_restoration_models", paths[r]]
        if p["upscale"]:
            args += ["--upscale_model", paths[p["upscale"]]]
        if p["interpolate"] and not p.get("fps"):
            args += ["--interpolate_model", paths[p["interpolate"]], "--interpolate_factor", str(p["factor"]),
                     "--scene_detect_method", p["scene_detect"]]
        self.log("RVE: " + " ".join(f'"{a}"' if " " in a else a for a in args))
        env = {**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUNBUFFERED": "1"}
        self.update(stage="loading", message="Nạp model lên GPU" + (" (bước 1/2: tăng nét, bước 2/2: nâng fps)" if p.get("fps") else ""),
                    progress=None, eta_s=None)
        t0 = time.time()
        self.proc = subprocess.Popen(args, cwd=cfg["rve_dir"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env,
                                     creationflags=NO_WINDOW)
        self.update(pid=self.proc.pid)
        st = {"total": None, "done": 0, "last_change": time.time(), "fatal": None, "first": None, "err_tail": []}

        def read_out():
            buf = b""
            while True:
                ch = self.proc.stdout.read(1)
                if not ch:
                    break
                if ch in (b"\r", b"\n"):
                    line = buf.decode("utf-8", "replace").strip()
                    buf = b""
                    m = re.search(r"Current Frame: (\d+)", line)
                    if m:
                        n = int(m.group(1))
                        if n != st["done"]:
                            st["done"], st["last_change"] = n, time.time()
                            st["first"] = st["first"] or (time.time(), n)
                else:
                    buf += ch

        def read_err():
            for raw in iter(self.proc.stderr.readline, b""):
                line = raw.decode("utf-8", "replace").rstrip()
                if not line:
                    continue
                self.log(line)
                st["err_tail"] = (st["err_tail"] + [line])[-40:]
                m = re.search(r"Total Output Frames: (\d+)", line)
                if m:
                    st["total"] = int(m.group(1))
                if line.startswith("Exception in thread") or "Traceback (most recent call last)" in line:
                    st["fatal"] = st["fatal"] or time.time()

        ts = [threading.Thread(target=read_out, daemon=True), threading.Thread(target=read_err, daemon=True)]
        for t in ts:
            t.start()
        last_db = 0
        try:
            while self.proc.poll() is None:
                now = time.time()
                if self.cancelled():
                    raise Cancelled()
                if st["fatal"] and now - st["fatal"] > 3:  # chờ traceback in xong rồi dừng (RVE không tự thoát)
                    code, msg = _classify("\n".join(st["err_tail"]) + self._ffmpeg_log())
                    raise JobError(code, msg)
                if now - t0 > cfg["max_runtime_s"]:
                    raise JobError("timeout", f"Job chạy quá {cfg['max_runtime_s'] // 60} phút — đã dừng")
                if now - st["last_change"] > cfg["stall_timeout_s"] and now - t0 > cfg["stall_timeout_s"]:
                    raise JobError("stalled", f"Backend không xử lý thêm khung hình nào trong {cfg['stall_timeout_s']} giây — đã dừng")
                if now - last_db >= 1:
                    last_db = now
                    self._progress(st, p, now)
                time.sleep(0.25)
        except BaseException:
            kill_tree(self.proc.pid)
            raise
        for t in ts:
            t.join(5)
        self._progress(st, p, time.time())
        flog = self._ffmpeg_log()
        if flog.strip():
            self.log("ffmpeg_log.txt:\n" + flog[-3000:])
        if self.proc.returncode != 0 or st["fatal"] or not os.path.isfile(out):
            code, msg = _classify("\n".join(st["err_tail"]) + flog)
            raise JobError(code, msg)

    def _progress(self, st, p, now):
        total = st["total"] or p["output"]["frames"]
        done = st["done"]
        if not done:
            return
        # Có cả RVE lẫn nâng fps: mỗi bước chiếm nửa thanh tiến độ; bước 1 chưa biết bước 2 nhanh chậm nên không đoán thời gian còn lại
        native = "report" in st
        two = bool(p.get("fps")) and p.get("needs_rve", True)
        if total and done >= total - max(2, p["factor"] or 2) and (native or not two):
            self.update(stage="encoding", message="Hoàn tất mã hoá và ghép âm thanh", frames_done=done, frames_total=total,
                        progress=99.0, eta_s=None)
            return
        eta = None
        fps = None
        if st["first"]:
            t1, n1 = st["first"]
            # Tốc độ theo cửa sổ 60 giây gần nhất (tốc độ giảm dần khi chạy lâu); thử tải video 30 phút: dùng trung bình
            # từ đầu làm ETA ngắn hơn thực tế 6–9%
            hist = st.setdefault("hist", [])
            if not hist or hist[-1][1] != done:
                hist.append((now, done))
            while len(hist) > 2 and now - hist[0][0] > 60:
                hist.pop(0)
            if now - t1 >= 5 and done - n1 > 0:
                fps = (done - n1) / (now - t1)
                if len(hist) >= 2 and hist[-1][0] - hist[0][0] >= 10:
                    fps = (hist[-1][1] - hist[0][1]) / (hist[-1][0] - hist[0][0]) or fps
                if done / total >= 0.02 and (native or not two):
                    # + bước cuối (đóng file, ghép âm thanh/phụ đề, đổi fps): đo được khoảng 6% thời gian xử lý khung
                    eta = (total - done) / fps * 1.06 + (5 if not p.get("resample") else (total - done) / fps * 0.3)
        pct = min(99.0, 100 * done / total) if total else None
        if two and pct is not None:
            pct = pct / 2 + (50 if native else 0)
        msg = st.get("message") or "Đang xử lý khung hình"
        self.update(stage="processing", message=f"Bước {2 if native else 1}/2: {msg}" if two else msg, frames_done=done, frames_total=total,
                    progress=round(pct, 1) if pct is not None else None,
                    eta_s=round(eta) if eta is not None else None, fps=round(fps, 2) if fps else None)

    def _ffmpeg_log(self):
        try:
            with open(os.path.join(self.work, "ffmpeg_log.txt"), encoding="utf-8", errors="replace") as f:
                return f.read()[-4000:]
        except OSError:
            return ""

    def _verify(self, out, p, info):
        try:
            o = probe.probe(out)
        except probe.ProbeError as e:
            raise JobError("bad_output", f"File đầu ra không hợp lệ: {e}") from e
        exp = p["output"]
        mode = (p.get("fps") or {}).get("mode")
        if mode == "copy":  # khung lưu trong file giữ nguyên, kể cả xoay / điểm ảnh không vuông
            exp = {**exp, "width": info["video"]["width"], "height": info["video"]["height"]}
        v = o["video"]
        problems = []
        if (v["width"], v["height"]) != (exp["width"], exp["height"]):
            problems.append(f"độ phân giải {v['width']}×{v['height']} ≠ {exp['width']}×{exp['height']}")
        if v["fps"] and abs(v["fps"] - exp["fps"]) / exp["fps"] > 0.01 and mode in (None, "cfr"):
            problems.append(f"fps {v['fps']} ≠ {exp['fps']}")
        tol = max(0.35, 3 / p["input"]["fps"])
        if abs(o["duration"] - p["duration"]) > tol:
            problems.append(f"thời lượng {o['duration']:.2f}s ≠ {p['duration']:.2f}s")
        if exp["audio"] != "none" and not o["audio"]:
            problems.append("mất âm thanh")
        if problems:
            raise JobError("bad_output", "Đầu ra không đúng: " + "; ".join(problems))
        sync = None
        if o["audio"]:  # (hình − tiếng) của đầu ra so với file gốc; bản thử: so với 0
            def rel(path):
                v0, a0 = _first_pts(path, "v:0"), _first_pts(path, "a:0")
                return None if v0 is None or a0 is None else v0 - a0
            r_out = rel(out)
            r_src = 0.0 if p["start"] is not None else rel(self.video["path"])
            if r_out is not None and r_src is not None:
                sync = round((r_out - r_src) * 1000, 1)
        o["av_offset_ms"] = sync
        if sync is not None and abs(sync) > 100:
            raise JobError("av_desync", f"Âm thanh lệch hình {sync:.0f} ms")
        return o


def _square_filters(v):
    """Điểm ảnh vuông, kích thước chẵn (xoay do ffmpeg tự làm khi giải mã). Phải khớp normalized_size()."""
    vf = ["scale=trunc(iw*sar/2)*2:ih"] if v["sar"] not in ("1:1", "0:1", "N/A") else []
    return [*vf, "scale=trunc(iw/2)*2:trunc(ih/2)*2", "setsar=1"]


def _first_pts(path, sel):
    """Thời điểm trình bày của khung/mẫu giải mã đầu tiên (đã áp edit list)."""
    # Đọc vài gói: gói AAC đầu là priming, bị bỏ khi giải mã nên 1 gói có thể không ra mẫu nào
    r = subprocess.run([settings.ffprobe(), "-v", "error", "-select_streams", sel, "-read_intervals", "%+#8",
                        "-show_entries", "frame=best_effort_timestamp_time", "-of", "csv=p=0", path],
                       capture_output=True, timeout=60, creationflags=NO_WINDOW)
    for line in r.stdout.decode().splitlines():
        try:
            return float(line.strip().strip(","))
        except ValueError:
            continue
    return None


def _fmt_start(path):
    r = subprocess.run([settings.ffprobe(), "-v", "error", "-show_entries", "format=start_time", "-of", "csv=p=0", path],
                       capture_output=True, timeout=30, creationflags=NO_WINDOW)
    try:
        return float(r.stdout.decode().strip())
    except ValueError:
        return None


def _classify(text):
    t = text or ""
    if re.search(r"CUDA out of memory|OutOfMemoryError|CUBLAS_STATUS_ALLOC_FAILED|cudaErrorMemoryAllocation", t):
        return "gpu_oom", "GPU hết bộ nhớ — thử model nhẹ hơn, hệ số nhỏ hơn hoặc video độ phân giải thấp hơn"
    if re.search(r"No space left|There is not enough space|Errno 28|disk full", t, re.I):
        return "disk_full", "Máy chủ hết dung lượng ổ đĩa khi xử lý"
    if re.search(r"CUDA error|cudaError|CUDA driver|no kernel image", t):
        return "gpu_error", "Lỗi GPU/CUDA khi chạy model"
    if re.search(r"Invalid data|could not find codec|Error while decoding|Error initializing output|Conversion failed|"
                 r"Encoder .* not found|Invalid argument", t, re.I):
        return "codec_error", "Lỗi giải mã/mã hoá video (ffmpeg): " + _last(t)
    return "render_error", "Backend xử lý video báo lỗi: " + _last(t)


def _last(t):
    lines = [x.strip() for x in t.splitlines() if x.strip() and not x.strip().startswith("File ")]
    return (lines[-1] if lines else "không rõ")[:240]
