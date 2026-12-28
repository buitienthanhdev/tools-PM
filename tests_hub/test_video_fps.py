"""
Nâng fps tối thiểu 120 (modules/video_workspace/fps). Lịch khung và kế hoạch: chạy ở mọi máy, không cần GPU/ffmpeg.
Chạy thật từ đầu tới cuối (ffmpeg + RIFE trên GPU, đo lại từng khung đầu ra): đặt VIDEO_GPU_TEST=1.
pytest tests_hub/test_video_fps.py -q
"""

import os
import subprocess
import sys
from fractions import Fraction

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from modules.video_workspace import pipeline, probe, settings
from modules.video_workspace.fps import timeline
from modules.video_workspace.fps.timeline import Scheduler, cadence, decide, is_cut

RATES = ["12", "15", "24000/1001", "24", "25", "30000/1001", "30", "50", "60000/1001", "60", "90", "100", "119"]


def _run(mode, pts, fps=120, grid=None, duration=None, nominal=None):
    s = Scheduler(mode, fps, nominal or pts[1] - pts[0], grid)
    out = [x for a, b in zip(pts, pts[1:]) for x in s.pair(a, b)]
    return out, s.tail(pts[-1], duration)


@pytest.mark.parametrize("rate", RATES)
def test_schedule_is_exact_120_for_any_rate(rate):
    f = Fraction(rate)
    n = int(f * 20)
    pts = [Fraction(i) / f for i in range(n)]
    out, tail = _run("cfr", pts, grid=rate, duration=n / f)
    times = [t for t, _ in out] + tail
    assert times == [Fraction(k, 120) for k in range(round(n / f * 120))]  # đúng tuyệt đối, không trôi
    for t, a in out:  # alpha đúng vị trí thời gian giữa hai khung gốc
        i = min(int(t * f), n - 2)
        assert abs((i + a) / f - t) <= Fraction(1, 1200)


def test_24_and_60_keep_every_source_frame():
    for f, step in ((24, 5), (60, 2)):
        out, _ = _run("cfr", [Fraction(i, f) for i in range(50)], duration=Fraction(50, f))
        assert all((a == 0) == (k % step == 0) for k, (_, a) in enumerate(out))


def test_mkv_rounding_removed():
    s = Scheduler("cfr", 120, Fraction(1, 24), "24")
    assert s.regular(Fraction(42, 1000)) == Fraction(1, 24) and s.regular(Fraction(60, 1000)) == Fraction(60, 1000)


def test_long_gap_is_held_not_morphed():
    out, _ = _run("cfr", [Fraction(0), Fraction(2)], duration=Fraction(3), nominal=Fraction(1, 30))
    assert {a for t, a in out if t < 2 - Fraction(1, 30)} == {0} and any(0 < a < 1 for _, a in out)


def test_fill_keeps_all_source_times_and_never_below_120():
    pts = [Fraction(i, 240) for i in range(24)] + [Fraction(1, 10) + Fraction(i, 30) for i in range(1, 10)]
    out, tail = _run("fill", pts, duration=pts[-1] + Fraction(1, 30))
    times = [t for t, _ in out] + tail
    assert set(pts) <= set(times) and times == sorted(set(times))
    assert max(b - a for a, b in zip(times, times[1:])) <= Fraction(11, 1200)


def test_cadence_and_policy():
    ms = [round(i / 23.976, 3) for i in range(500)]  # MKV: timestamp làm tròn 1 ms
    assert cadence(ms, (23.976,))["grid"] == Fraction(24000, 1001)
    assert cadence([i / 30 for i in range(300)], (120, 30))["grid"] == 30  # r_frame_rate sai không đánh lừa được
    vfr = [0.0]
    for i in range(200):
        vfr.append(vfr[-1] + (1 / 30 if i % 3 else 1 / 17))
    c = cadence(vfr, (30,))
    assert c["grid"] is None and decide(c["avg"], True, c["peak"], c["max_gap"]) == "cfr"
    burst = [i / 30 for i in range(60)] + [2 + i / 240 for i in range(240)]
    c = cadence(burst, (30, 240))
    assert c["avg"] < 120 and decide(c["avg"], True, c["peak"], c["max_gap"]) == "fill"  # fps trung bình thấp vẫn thấy đoạn 240
    assert [decide(f, False) for f in (12, 119, 120000 / 1001, 120, 144, 165, 240)] == ["cfr"] * 3 + ["copy"] * 4


def test_cut_rule():
    assert is_cut(2, 40, 2, 20) and is_cut(28, 55, 5, 25)  # cắt cảnh, kể cả ngay sau chuyển động mạnh
    assert not is_cut(18, 19, 18, 5) and not is_cut(1, 5, 1, 5)  # máy lia nhanh / chuyển động nhỏ


def _info(fps, **kw):
    v = {"codec": "h264", "width": 1920, "height": 1080, "sar": "1:1", "rotation": 0, "fps": fps, "grid": str(timeline.std_fps(fps)), "vfr": False,
         "peak_fps": fps, "gap": 1 / fps, "max_gap": 1 / fps, "frames": int(10 * fps), "pix_fmt": "yuv420p", "bit_depth": 8, "hdr": False}
    return {"duration": 10.0, "video": v | kw, "audio": None, "subtitles": 0, "subtitle_codecs": []}


def test_plan_applies_minimum_policy(monkeypatch):
    cfg = dict(settings.DEFAULTS)

    def plan(info, **c):
        return pipeline.plan(info, {"interpolate": "rife-4.26", **c}, cfg)

    p = plan(_info(23.976))  # không chọn gì thêm → mặc định tối thiểu 120
    assert p["output"]["fps"] == 120 and p["output"]["frames"] == 1200 and p["fps"]["mode"] == "cfr" and not p["needs_rve"] and "rife-4.26" in p["models"]
    for f in (120, 144, 165, 240, 300):
        p = plan(_info(f), target_fps=120)
        assert p["output"]["fps"] == f and p["fps"]["mode"] == "copy" and p["interpolate"] is None and not p["models"]
    assert plan(_info(144), preview={"start": 1})["fps"]["mode"] == "encode"
    assert plan(_info(144, codec="prores"))["fps"]["mode"] == "encode"
    p = plan(_info(24), upscale="openproteus-2x", target_fps=120)
    assert p["needs_rve"] and p["fps"]["mode"] == "cfr" and p["output"]["width"] == 3840
    p = plan(_info(144), upscale="openproteus-2x", target_fps=120)
    assert p["fps"] is None and p["output"]["fps"] == 144
    assert plan(_info(24), factor=2)["output"]["fps"] == 48 and plan(_info(24), target_fps=60)["output"]["fps"] == 60
    with pytest.raises(pipeline.JobError):
        plan(_info(90), target_fps=60)  # không bao giờ hạ fps
    assert plan(_info(24, bit_depth=10, pix_fmt="yuv420p10le"))["output"]["codec"] == "hevc"


# ── Chạy thật ────────────────────────────────────────────────────
gpu = pytest.mark.skipif(os.environ.get("VIDEO_GPU_TEST") != "1", reason="Đặt VIDEO_GPU_TEST=1 để chạy trên GPU")


def ff(*a):
    r = subprocess.run([settings.ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", *map(str, a)], capture_output=True)
    assert r.returncode == 0, r.stderr.decode("utf-8", "replace")
    return r.stdout


def job(tmp, src, **conf):
    """Đi qua đúng đường của Hub: probe → plan → worker → file kết quả."""
    from core import config as hubcfg
    from modules.video_workspace import db, worker

    hubcfg.get()["video"] = {"enabled": True, "data_dir": str(tmp / "video")}
    db.reset_for_tests()
    info = probe.probe(str(src))
    conf = {"interpolate": "rife-4.26", **conf}
    p = pipeline.plan(info, conf)
    db.run("INSERT INTO videos (id, owner, name, size, path, info_json, created_at, expires_at) VALUES ('v','t','x',1,?,?,?,?)",
           (str(src), db.dumps(info), db.now(), db.now() + 3600))
    db.run("""INSERT INTO jobs (id, owner, video_id, config_json, models_json, status, stage, created_at, plan_json, attempts)
              VALUES ('j','t','v',?,'{}','running','queued',?,?,1)""", (db.dumps(conf), db.now(), db.dumps(p)))
    worker.run_job(db.one("SELECT * FROM jobs WHERE id='j'"))
    j = db.one("SELECT * FROM jobs WHERE id='j'")
    assert j["status"] == "completed", (j["error_message"], open(j["log_path"], encoding="utf-8").read()[-3000:])
    return info, p, db.loads(j["output_json"]), j["output_path"]


def frames(path, w=160, h=90):
    """Giải mã toàn bộ, trả (timestamp, ảnh xám nhỏ) — đo độc lập với engine."""
    import numpy as np

    r = subprocess.run([settings.ffprobe(), "-v", "error", "-select_streams", "v:0", "-show_entries", "frame=best_effort_timestamp_time", "-of",
                        "csv=p=0", path], capture_output=True, text=True)
    pts = [float(x.strip().strip(",")) for x in r.stdout.split()]
    raw = ff("-i", path, "-map", "0:v:0", "-fps_mode", "passthrough", "-vf", f"scale={w}:{h},format=gray", "-f", "rawvideo", "-")
    img = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype("float32")
    assert len(img) == len(pts)
    return pts, img


SRC = "testsrc2=s=640x360:r={}:d=2"
TONE = ["-f", "lavfi", "-i", "sine=f=440:d=2"]


@gpu
@pytest.mark.parametrize("rate", ["12", "24000/1001", "24", "25", "30000/1001", "30", "50", "60000/1001", "60", "90", "120", "144", "240"])
def test_e2e_rates(tmp_path, rate):
    src = tmp_path / "in.mp4"
    ff("-f", "lavfi", "-i", SRC.format(rate), *TONE, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src)
    info, p, o, out = job(tmp_path, src)
    want = max(120, Fraction(rate))
    pts, img = frames(out)
    assert abs(o["video"]["fps"] - float(want)) < 0.01 and o["audio"]["codec"] == "aac" and abs(o["av_offset_ms"]) < 5
    assert all(abs(b - a - float(1 / want)) < 1e-4 for a, b in zip(pts, pts[1:]))
    assert abs(len(pts) / float(want) - info["video"]["frames"] / Fraction(rate)) <= float(1 / want)
    if want > 120 or rate == "120":
        assert o["fps_report"] is None and len(pts) == info["video"]["frames"]
    else:
        d = abs(img[1:] - img[:-1]).mean(axis=(1, 2))
        tail = round(120 / Fraction(rate)) + 1  # sau khung gốc cuối chỉ còn cách giữ khung cuối
        assert (d[:-tail] < 0.01).mean() < 0.02, "khung bị nhân đôi thay vì nội suy"


def _make(tmp, kind):
    a, b = tmp / "a.mp4", tmp / "in.mkv"
    x264 = ["-c:v", "libx264", "-pix_fmt", "yuv420p"]
    if kind == "vfr":  # bỏ khung không đều từ nguồn 30 fps
        ff("-f", "lavfi", "-i", SRC.format(30), "-vf", "select='not(eq(mod(n,7),3)+eq(mod(n,7),4))'", "-fps_mode", "vfr", *x264, a)
        return a
    if kind == "vfr_fast":  # 1 giây 30 fps rồi 1 giây 240 fps
        ff("-f", "lavfi", "-i", SRC.format(240), "-vf", "select='gte(t,1)+not(mod(n,8))'", "-fps_mode", "vfr", *x264, a)
        return a
    if kind == "rotated":
        ff("-f", "lavfi", "-i", SRC.format(24), *x264, a)
        ff("-display_rotation", "90", "-i", a, "-c", "copy", tmp / "r.mp4")
        return tmp / "r.mp4"
    if kind == "ten_bit":
        ff("-f", "lavfi", "-i", SRC.format(25), "-vf", "format=yuv420p10le,setparams=color_primaries=bt2020:color_trc=smpte2084:colorspace=bt2020nc",
           "-c:v", "libx265", a)
        return a
    if kind == "full_range":
        ff("-f", "lavfi", "-i", SRC.format(30), "-vf", "scale=out_range=pc,format=yuv420p,setparams=range=pc", *x264, a)
        return a
    srt = tmp / "s.srt"
    srt.write_text("1\n00:00:00,200 --> 00:00:01,500\nXin chào\n\n", encoding="utf-8")
    ff("-f", "lavfi", "-i", SRC.format("24000/1001"), *TONE, "-i", srt, "-map", "0", "-map", "1", "-map", "1", "-map", "2", *x264, "-c:a", "libopus",
       "-c:s", "srt", "-metadata", "title=Tiêu đề", b)
    return b


@gpu
@pytest.mark.parametrize("kind", ["vfr", "vfr_fast", "rotated", "ten_bit", "full_range", "mkv_subs"])
def test_e2e_formats(tmp_path, kind):
    src = _make(tmp_path, kind)
    info, p, o, out = job(tmp_path, src)
    pts, img = frames(out)
    gaps = [b - a for a, b in zip(pts, pts[1:])]
    if kind == "vfr_fast":
        assert p["fps"]["mode"] == "fill" and max(gaps) < 1.11 / 120 and min(gaps) < 1.05 / 240
        src_pts, _ = frames(str(src))
        assert all(min(abs(t - x) for x in pts) < 1e-4 for t in src_pts)  # đủ mọi khung gốc đúng thời điểm
    else:
        assert max(abs(g - 1 / 120) for g in gaps) < 1e-4 and o["fps_report"]["interpolated"] > 100
    assert abs(o["duration"] - info["duration"]) < 0.02
    if kind == "rotated":
        assert (o["video"]["width"], o["video"]["height"]) == (360, 640)
    if kind == "ten_bit":
        assert (o["video"]["codec"], o["video"]["bit_depth"], o["video"]["color_transfer"]) == ("hevc", 10, "smpte2084")
    if kind == "full_range":
        assert o["video"]["color_range"] == "pc"
    if kind in ("full_range", "ten_bit"):  # màu không đổi so với gốc, và khung AI không lệch sáng so với khung gốc
        _, ref = frames(str(src))
        assert abs(img[0] - ref[0]).mean() < 1.5 and abs(img.mean(axis=(1, 2)) - ref[0].mean()).max() < 4
    if kind == "mkv_subs":
        assert o["subtitles"] == 1 and o["audio"]["count"] == 2 and abs(o["av_offset_ms"]) < 25
        r = subprocess.run([settings.ffprobe(), "-v", "error", "-show_entries", "format_tags=title", "-of", "csv=p=0", out], capture_output=True)
        assert r.stdout.decode("utf-8").strip() == "Tiêu đề"


@gpu
def test_e2e_scene_cut_preview_and_upscale(tmp_path):
    src = tmp_path / "in.mp4"
    ff("-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=1", "-f", "lavfi", "-i", "mandelbrot=s=640x360:r=24", "-filter_complex",
       "[1]trim=duration=2,setpts=PTS-STARTPTS[b];[0][b]concat", "-c:v", "libx264", "-pix_fmt", "yuv420p", src)
    _, _, o, out = job(tmp_path, src)
    _, img = frames(out)
    assert o["fps_report"]["cuts"] == 1
    assert abs(img[119] - img[115]).mean() < 1 < 20 < abs(img[120] - img[119]).mean()  # giữ cảnh cũ tới đúng giây 1, không trộn
    _, p, o, _ = job(tmp_path / "2", src, upscale="openproteus-2x", preview={"start": 0.51})
    assert o["video"]["width"] == 1280 and o["video"]["fps"] == 120 and abs(o["duration"] - p["duration"]) < 0.05
