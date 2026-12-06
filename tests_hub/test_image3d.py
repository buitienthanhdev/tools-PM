"""Image 3D: phân tích 4 góc, preset, vòng đời job (phân tích → dựng → huỷ/lỗi/xong), xuất file, quyền truy cập.

Service Pixal3D được thay bằng bản giả (không GPU). Test GPU thật: IMAGE3D_GPU_TEST=1 (+ IMAGE3D_SERVICE_URL,
IMAGE3D_TEST_VIEWS=<thư mục có front/right/back/left.png>) — dựng preset preview và kiểm IoU silhouette.
"""

import contextlib
import io
import json
import os
import struct
import sys
import threading
import time
import zipfile

import pytest
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

VIEWS = ("front", "right", "back", "left")


def _figure(view, size=(400, 600), scale=1.0, color=(220, 180, 40), bg=None):
    """Hình người giản lược trên nền trong suốt (hoặc nền màu bg). Trước/sau rộng, hai bên hẹp; sau = lật trước."""
    im = Image.new("RGBA" if bg is None else "RGB", size, (0, 0, 0, 0) if bg is None else bg)
    d = ImageDraw.Draw(im)
    w, h = size
    half = (90 if view in ("front", "back") else 45) * scale
    cx, top, bottom = w / 2, h * 0.1, h * 0.1 + 480 * scale
    d.ellipse((cx - 40 * scale, top, cx + 40 * scale, top + 80 * scale), fill=(240, 200, 170))
    d.rectangle((cx - half, top + 80 * scale, cx + half, bottom), fill=color)
    if view == "front":  # chi tiết bất đối xứng để trước ≠ sau
        d.rectangle((cx - 60 * scale, top + 120 * scale, cx - 20 * scale, top + 160 * scale), fill=(30, 30, 200))
    if view == "back":
        d.rectangle((cx - half, top + 250 * scale, cx + half, top + 330 * scale), fill=(90, 60, 30))
    if view == "right":
        d.ellipse((cx - half - 12 * scale, top + 30 * scale, cx - half + 8 * scale, top + 50 * scale), fill=(200, 120, 100))
    if view == "left":
        d.ellipse((cx + half - 8 * scale, top + 30 * scale, cx + half + 12 * scale, top + 50 * scale), fill=(200, 120, 100))
    return im


def _png(im):
    b = io.BytesIO()
    im.save(b, "PNG")
    return b.getvalue()


def _views(**changes):
    out = {v: _png(_figure(v)) for v in VIEWS}
    out.update(changes)
    return out


def _glb():
    chunk = b"{}  "
    return struct.pack("<4sII", b"glTF", 2, 20 + len(chunk)) + struct.pack("<II", len(chunk), 0x4E4F534A) + chunk


def _result_zip():
    buf = io.BytesIO()
    report = {"config": {}, "warnings": [], "candidates": [{"seed": 42, "meanSilhouetteIoU": 0.9}], "timings": {"total": 1},
              "viewMetrics": {v: {"silhouetteIoU": 0.9, "colorDeltaE": 10} for v in VIEWS}, "mesh": {"faces": 1},
              "observed": {"faceShare": 0.8, "areaShare": 0.7}}
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("model.glb", _glb())
        z.writestr("report.json", json.dumps(report))
        z.writestr("observed.bin", b"\xff")
        for v in VIEWS:
            z.writestr(f"renders/{v}.png", _png(Image.new("RGBA", (8, 8))))
        z.writestr("../evil.txt", b"x")  # không được ghi ra ngoài thư mục job
    buf.seek(0)
    return zipfile.ZipFile(buf)


@contextlib.contextmanager
def _fake_gpu_task(*_args, **kwargs):
    if kwargs.get("should_abort") and kwargs["should_abort"]():
        from core import gpu

        raise gpu.Aborted("x")
    yield


@pytest.fixture()
def env(tmp_path, monkeypatch):
    from flask import Flask

    from core import auth
    from core import config as hubcfg
    from modules.image3d import api

    cfg = hubcfg.get()
    cfg["auto_approve"] = True
    cfg.pop("admin_password", None)
    cfg["image3d"] = {"enabled": True, "service_url": "http://127.0.0.1:1", "max_image_mb": 25, "data_dir": str(tmp_path / "i3")}
    auth.USERS_PATH = str(tmp_path / "users.json")
    auth.SECRET_PATH = str(tmp_path / "secret.key")
    auth.SETUP_CODE_PATH = str(tmp_path / "code.txt")
    monkeypatch.setattr(api.pixal3d, "check_ready", lambda _cfg: None)
    monkeypatch.setattr(api.pixal3d, "health", lambda _cfg: {"ready": True, "busy": False})
    monkeypatch.setattr(api.gpu, "task", _fake_gpu_task)
    calls = {"generate": [], "convert": [], "paths": []}

    def fake_generate(_cfg, paths, run_cfg, token, on_progress, should_cancel):
        calls["generate"].append(run_cfg)
        calls["paths"].append(sorted(paths))
        assert all(os.path.isfile(paths[v]) for v in VIEWS)  # cả 4 ảnh chuẩn hoá đều được gửi
        on_progress({"stage": "sparse", "stepsDone": 1, "stepsTotal": 4})
        if run_cfg.get("seed") == 7:  # seed 7 = kịch bản huỷ: chờ người dùng bấm huỷ
            for _ in range(200):
                if should_cancel():
                    raise api.pixal3d.Cancelled()
                time.sleep(0.02)
        if run_cfg.get("seed") == 8:
            raise api.pixal3d.Pixal3DError(api.pixal3d.HTTP_MESSAGES[507])
        return _result_zip()

    def fake_convert(_cfg, _glb_path, fmt):
        calls["convert"].append(fmt)
        return b"converted-" + fmt.encode(), f"model.{fmt}"

    monkeypatch.setattr(api.pixal3d, "generate", fake_generate)
    monkeypatch.setattr(api.pixal3d, "convert", fake_convert)
    monkeypatch.setattr(api.pixal3d, "segment", lambda _cfg, ims: {n: (im.convert("RGBA"), True) for n, im in ims.items()})
    app = Flask("image3d_test")
    app.config["TESTING"] = True
    auth.init_app(app)
    api._jobs.clear()
    api.init_app(app)
    yield {"app": app, "api": api, "calls": calls, "tmp": tmp_path}
    cfg.pop("image3d", None)


def _user(app, email, modules=("image3d",)):
    from core import auth

    c = app.test_client()
    assert c.post("/api/auth/register", json={"email": email, "password": "matkhau123", "name": email}).status_code == 200
    db = auth._read()
    db["users"][email]["modules"] = list(modules)
    auth._write(db)
    return c


def _post(c, views):
    data = {v: (io.BytesIO(b), f"{v}.png") for v, b in views.items()}
    return c.post("/api/image3d/jobs", data=data, content_type="multipart/form-data")


def _wait(c, jid, until=("analyzed", "done", "error", "cancelled")):
    for _ in range(400):
        j = c.get(f"/api/image3d/jobs/{jid}").json
        if j["status"] in until:
            return j
        time.sleep(0.025)
    raise AssertionError(f"job kẹt ở {j['status']}")


# ───────────────────────── Phân tích (thuần CPU) ─────────────────────────

def test_normalize_equalizes_height_and_keeps_aspect():
    from modules.image3d import analysis

    cut = {v: _figure(v, scale=1.0 if v != "right" else 0.6) for v in VIEWS}  # ảnh "right" chụp xa hơn
    out, meta = analysis.normalize_views(cut)
    heights = {}
    for v, im in out.items():
        assert im.size == (analysis.OUT_SIZE, analysis.OUT_SIZE)
        x0, y0, x1, y1 = im.getchannel("A").getbbox()
        heights[v] = y1 - y0
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        assert abs(cx - analysis.OUT_SIZE / 2) <= 2 and abs(cy - analysis.OUT_SIZE / 2) <= 2
    assert max(heights.values()) - min(heights.values()) <= 2
    src = cut["front"].getchannel("A").getbbox()
    dst = out["front"].getchannel("A").getbbox()
    assert abs((src[2] - src[0]) / (src[3] - src[1]) - (dst[2] - dst[0]) / (dst[3] - dst[1])) < 0.02
    assert meta["views"]["right"]["zoomFactor"] < 0.7


def test_cross_view_consistent_set_has_no_warnings():
    from modules.image3d import analysis

    norm, meta = analysis.normalize_views({v: _figure(v) for v in VIEWS})
    metrics, issues = analysis.cross_view_checks(norm, {v: {"sha256": v} for v in VIEWS}, meta)
    assert [i for i in issues if i["level"] != "info"] == []
    assert metrics["front_back"]["mirrorIoU"] > 0.95 and metrics["right_left"]["widthRelDiff"] < 0.05


def test_cross_view_detects_duplicates_and_inconsistency():
    from modules.image3d import analysis

    cut = {v: _figure(v) for v in VIEWS}
    cut["back"] = cut["front"]
    norm, meta = analysis.normalize_views(cut)
    _, issues = analysis.cross_view_checks(norm, {v: {"sha256": v} for v in VIEWS}, meta)
    assert "duplicate_view" in {i["code"] for i in issues}
    _, issues = analysis.cross_view_checks(norm, {"front": {"sha256": "a"}, "right": {"sha256": "b"}, "back": {"sha256": "a"}, "left": {"sha256": "c"}}, meta)
    assert "duplicate_file" in {i["code"] for i in issues}
    cut = {v: _figure(v) for v in VIEWS}
    cut["left"] = _figure("front", color=(30, 160, 60))  # vật khác hẳn ở góc trái
    norm, meta = analysis.normalize_views(cut)
    _, issues = analysis.cross_view_checks(norm, {v: {"sha256": v} for v in VIEWS}, meta)
    codes = {i["code"] for i in issues}
    assert {"width_mismatch", "silhouette_mismatch", "color_mismatch"} <= codes


def test_inspect_original_and_cutout():
    from modules.image3d import analysis

    with pytest.raises(ValueError, match="GIF"):
        b = io.BytesIO(); Image.new("RGB", (300, 300)).save(b, "GIF"); analysis.inspect_original("front", b.getvalue())
    with pytest.raises(ValueError, match="không đọc được"):
        analysis.inspect_original("front", b"\x89PNG\r\n\x1a\nbroken")
    _, info, issues = analysis.inspect_original("front", _png(_figure("front")))
    assert info["hasAlpha"] and info["width"] == 400 and not [i for i in issues if i["level"] == "error"]
    _, _, issues = analysis.inspect_original("front", _png(Image.new("RGB", (100, 100), "white")))
    assert "too_small" in {i["code"] for i in issues}
    _, issues = analysis.inspect_cutout("front", Image.new("RGBA", (300, 300)))
    assert [i["code"] for i in issues] == ["no_object"]
    edge = _figure("front"); ImageDraw.Draw(edge).rectangle((0, 0, 399, 20), fill=(1, 2, 3, 255))
    _, issues = analysis.inspect_cutout("front", edge)
    assert "cropped" in {i["code"] for i in issues}


def test_presets_differ_in_real_parameters_and_validate_overrides():
    from modules.image3d import profiles

    p = {k: profiles.resolve(k) for k in profiles.RENDER_PRESETS}
    keys = ("pipeline", "steps", "texture_size", "decimation_target", "candidates")
    assert len({tuple(p[k][x] for x in keys) for k in p}) == 4  # không có hai preset giống hệt nhau
    assert p["preview"]["steps"] < p["balanced"]["steps"] < p["high"]["steps"] < p["max"]["steps"]
    assert p["max"]["pipeline"] == "1536_cascade" and p["max"]["candidates"] > 1
    assert profiles.resolve("quality")["preset"] == "high"  # tên preset cũ
    o = profiles.resolve("balanced", {"textureSize": "4096", "faceTarget": 300000, "geometry": "1536_cascade", "remesh": True, "candidates": 3, "seed": "5"})
    assert (o["texture_size"], o["decimation_target"], o["pipeline"], o["remesh"], o["candidates"], o["seed"]) == (4096, 300000, "1536_cascade", True, 3, 5)
    for bad in ({"textureSize": 999}, {"faceTarget": 7}, {"geometry": "2048"}, {"candidates": 9}, {"seed": -1}):
        with pytest.raises(ValueError):
            profiles.resolve("high", bad)
    with pytest.raises(ValueError):
        profiles.resolve("ultra")


# ───────────────────────── API & vòng đời job ─────────────────────────

def test_full_job_lifecycle_and_exports(env):
    c = _user(env["app"], "a@x.vn")
    assert _post(c, {k: v for k, v in _views().items() if k != "back"}).status_code == 400
    r = _post(c, _views())
    assert r.status_code == 200, r.json
    jid = r.json["job"]
    j = _wait(c, jid)
    assert j["status"] == "analyzed" and not j["analysis"]["blocking"]
    for v in VIEWS:  # ảnh gốc, mặt nạ, ảnh đã chuẩn hoá đều được lưu
        for sub in ("cutouts", "masks", "views"):
            assert c.get(f"/api/image3d/jobs/{jid}/file/{sub}/{v}.png").status_code == 200
    assert c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "nope"}).status_code == 400
    assert c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "balanced", "overrides": {"textureSize": 4096}}).status_code == 200
    j = _wait(c, jid, ("done", "error", "cancelled"))
    assert j["status"] == "done", j.get("error")
    assert env["calls"]["generate"][-1]["texture_size"] == 4096 and env["calls"]["generate"][-1]["preset"] == "balanced"
    assert j["report"]["viewMetrics"]["front"]["silhouetteIoU"] == 0.9 and j["report"]["storageBytes"] > 0
    assert not (env["tmp"] / "i3" / "jobs" / "evil.txt").exists() and not (env["tmp"] / "i3" / "evil.txt").exists()
    assert c.get(f"/api/image3d/jobs/{jid}/file/model.glb").data[:4] == b"glTF"
    assert c.get(f"/api/image3d/jobs/{jid}/file/observed.bin").status_code == 200
    assert c.get(f"/api/image3d/jobs/{jid}/file/../../users.json").status_code == 404
    assert c.get(f"/api/image3d/jobs/{jid}/export/glb").data[:4] == b"glTF"
    assert c.get(f"/api/image3d/jobs/{jid}/export/stl").data == b"converted-stl"
    assert c.get(f"/api/image3d/jobs/{jid}/export/stl").status_code == 200 and env["calls"]["convert"] == ["stl"]  # lần 2 dùng file đã lưu
    assert c.get(f"/api/image3d/jobs/{jid}/export/fbx").status_code == 501
    assert c.get(f"/api/image3d/jobs/{jid}/export/dae").status_code == 400
    z = zipfile.ZipFile(io.BytesIO(c.get(f"/api/image3d/jobs/{jid}/download").data))
    names = set(z.namelist())
    assert {"model.glb", "report.json", "analysis.json", "run.log", "DOC-TRUOC.txt", "originals/front.png", "masks/left.png", "views/back.png", "exports/model.stl"} <= names
    hist = c.get("/api/image3d/jobs").json
    assert hist[0]["id"] == jid and hist[0]["meanIoU"] == 0.9 and hist[0]["thumb"] == "renders/front.png"


def test_warnings_need_confirmation_and_blocking_errors_stop(env):
    c = _user(env["app"], "b@x.vn")
    jid = _post(c, _views(left=_png(_figure("front", color=(30, 160, 60))))).json["job"]
    j = _wait(c, jid)
    assert any(i["level"] == "warn" for i in j["analysis"]["issues"])
    r = c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "preview"})
    assert r.status_code == 409 and r.json["needConfirm"]
    c.delete(f"/api/image3d/jobs/{jid}")
    jid = _post(c, _views(back=_png(Image.new("RGBA", (400, 600))))).json["job"]  # ảnh trống, không có vật
    j = _wait(c, jid)
    assert j["analysis"]["blocking"]
    assert c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "preview", "acceptWarnings": True}).status_code == 400


def test_cancel_and_errors_are_isolated(env):
    c = _user(env["app"], "c@x.vn")
    jid = _post(c, _views()).json["job"]
    _wait(c, jid)
    assert c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "preview", "overrides": {"seed": 7}}).status_code == 200
    time.sleep(0.1)
    assert c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "preview"}).status_code == 409  # đang chạy
    assert c.delete(f"/api/image3d/jobs/{jid}").status_code == 409
    assert c.post(f"/api/image3d/jobs/{jid}/cancel").status_code == 200
    assert _wait(c, jid, ("done", "error", "cancelled"))["status"] == "cancelled"
    assert c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "preview", "overrides": {"seed": 8}}).status_code == 200
    j = _wait(c, jid, ("done", "error", "cancelled"))
    assert j["status"] == "error" and "hết bộ nhớ" in j["error"]
    assert c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "preview"}).status_code == 200  # chạy lại được sau lỗi
    assert _wait(c, jid, ("done", "error", "cancelled"))["status"] == "done"


def test_restart_marks_active_jobs_failed(env):
    api = env["api"]
    c = _user(env["app"], "d@x.vn")
    jid = _post(c, _views()).json["job"]
    _wait(c, jid)
    job = api._jobs[jid]
    job["status"] = "running"
    api._save(job)
    api._jobs.clear()
    api._load_all()
    assert api._jobs[jid]["status"] == "error" and "khởi động lại" in api._jobs[jid]["error"]


def test_access_control(env):
    owner = _user(env["app"], "e@x.vn")
    other = _user(env["app"], "f@x.vn")
    nope = _user(env["app"], "g@x.vn", modules=())
    jid = _post(owner, _views()).json["job"]
    _wait(owner, jid)
    assert other.get(f"/api/image3d/jobs/{jid}").status_code == 404
    assert other.get(f"/api/image3d/jobs/{jid}/export/glb").status_code == 404
    assert other.post(f"/api/image3d/jobs/{jid}/cancel").status_code == 404
    assert nope.get("/api/image3d/status").status_code in (401, 403)


def test_client_maps_service_errors(monkeypatch, tmp_path):
    from modules.image3d import pixal3d

    class R:
        def __init__(self, code, body=b"", js=None):
            self.status_code, self.content, self._js, self.text, self.headers = code, body, js, "", {}

        def json(self):
            if self._js is None:
                raise ValueError
            return self._js

    paths = {}
    for v in VIEWS:
        paths[v] = tmp_path / f"{v}.png"
        paths[v].write_bytes(_png(_figure(v)))
    cfg = {"service_url": "http://svc", "timeout": 5}
    for code, exc, text in ((499, pixal3d.Cancelled, None), (507, pixal3d.Pixal3DError, "hết bộ nhớ"), (429, pixal3d.Pixal3DError, "bận")):
        monkeypatch.setattr(pixal3d.requests, "post", lambda *a, _c=code, **k: R(_c, js={"detail": "x"}))
        monkeypatch.setattr(pixal3d.requests, "get", lambda *a, **k: R(200, js={}))
        with pytest.raises(exc, match=text):
            pixal3d.generate(cfg, paths, {"steps": 1}, "tok", lambda p: None, lambda: False)
    monkeypatch.setattr(pixal3d.requests, "post", lambda *a, **k: R(200, body=b"not a zip"))
    with pytest.raises(pixal3d.Pixal3DError, match="không hợp lệ"):
        pixal3d.generate(cfg, paths, {"steps": 1}, "tok", lambda p: None, lambda: False)
    monkeypatch.setattr(pixal3d, "health", lambda _c: {"ready": True, "api": 1})
    assert "bản cũ" in pixal3d.check_ready(cfg)


def _two_tone(view, size=(300, 500)):
    """Vật có mặt trước đỏ, mặt sau xanh. Ảnh cạnh: nửa gần mặt trước đỏ, nửa kia xanh (theo quy ước camera)."""
    red, blue = (200, 40, 40), (40, 60, 200)
    im = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if view in ("front", "back"):
        d.rectangle((60, 50, 240, 450), fill=red if view == "front" else blue)
        return im
    # camera "right" (bên trái vật): mặt trước ở mép TRÁI ảnh; "left": mép PHẢI
    first, second = (red, blue) if view == "right" else (blue, red)
    d.rectangle((100, 50, 150, 450), fill=first)
    d.rectangle((150, 50, 200, 450), fill=second)
    return im


def test_lr_orientation_score_detects_swapped_sides():
    from modules.image3d import analysis

    views = {v: _two_tone(v) for v in VIEWS}
    assert analysis.lr_orientation_score(views) > 0.5
    swapped = dict(views, right=views["left"], left=views["right"])
    assert analysis.lr_orientation_score(swapped) < -0.5
    sym = {v: _figure("front" if v in ("front", "back") else "right") for v in VIEWS}  # trước = sau → không kết luận
    sym["left"] = sym["right"].transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    assert abs(analysis.lr_orientation_score(sym)) < analysis.THRESHOLDS["lr_swap_score"]


def test_rig_for_matches_fixed_camera_rig():
    import ast
    import math

    src = open(os.path.join(ROOT, "modules", "image3d", "service.py"), encoding="utf-8").read()
    tree = ast.parse(src)
    ns = {"json": json}
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "AZIMUTH" for t in node.targets):
            exec(compile(ast.Module([node], []), "service", "exec"), ns)
        if isinstance(node, ast.FunctionDef) and node.name == "rig_for":
            exec(compile(ast.Module([node], []), "service", "exec"), ns)
    from pathlib import Path

    rig_path = Path(ROOT) / "modules" / "image3d" / "camera_rig.json"
    ns["CAMERA_RIG"] = rig_path
    fixed = json.loads(rig_path.read_text(encoding="utf-8"))
    built = ns["rig_for"](["front", "right", "back", "left"])
    for a, b in zip(fixed["frames"], built["frames"]):
        assert a["name"] == b["name"]
        for ra, rb in zip(a["transform_matrix"], b["transform_matrix"]):
            assert all(abs(x - y) < 1e-6 for x, y in zip(ra, rb)), (a["name"], ra, rb)
    diag = ns["rig_for"](["front", "front_right"])["frames"][1]["transform_matrix"]
    pos = [diag[0][3], diag[1][3], diag[2][3]]  # giữa camera front (−Y) và right (+X), cùng khoảng cách
    d = abs(fixed["frames"][0]["transform_matrix"][1][3])
    assert abs(math.hypot(*pos) - d) < 1e-6 and pos[0] > 0 and pos[1] < 0 and abs(pos[0] + pos[1]) < 1e-6


def test_swapped_sides_are_corrected_and_diagonals_are_sent(env):
    c = _user(env["app"], "lr@x.vn")
    views = {v: _png(_two_tone(v)) for v in VIEWS}
    views["right"], views["left"] = views["left"], views["right"]
    views["front_right"] = _png(_two_tone("right", size=(320, 500)))  # góc chéo: Hub bỏ qua (đang tắt)
    r = _post(c, views)
    assert r.status_code == 200, r.json
    jid = r.json["job"]
    j = _wait(c, jid)
    lr = j["analysis"]["lrOrientation"]
    assert lr["swapped"] and lr["score"] < 0, lr
    assert any(i["code"] == "lr_swapped" for i in j["analysis"]["issues"])
    # góc chéo "front_right" được đổi sang "front_left" cùng 2 ảnh cạnh; file gốc đổi tên theo
    assert set(j["originals"]) == {"front", "right", "back", "left"}
    for v in j["originals"]:
        assert c.get(f"/api/image3d/jobs/{jid}/file/originals/{j['originals'][v]}").status_code == 200
        assert c.get(f"/api/image3d/jobs/{jid}/file/views/{v}.png").status_code == 200
    assert c.post(f"/api/image3d/jobs/{jid}/start", json={"preset": "preview", "acceptWarnings": True}).status_code == 200
    assert _wait(c, jid, ("done", "error", "cancelled"))["status"] == "done"
    assert env["calls"]["paths"][-1] == sorted(["front", "right", "back", "left"])
    # tắt tự kiểm tra → giữ nguyên cách đặt của người dùng
    data = {v: (io.BytesIO(b), f"{v}.png") for v, b in views.items()}
    data["lrAuto"] = "0"
    j2 = _wait(c, c.post("/api/image3d/jobs", data=data, content_type="multipart/form-data").json["job"])
    assert not j2["analysis"]["lrOrientation"]["swapped"] and j2["originals"]["right"] == "right.png"


# ───────────────────────── GPU thật (tuỳ chọn) ─────────────────────────

@pytest.mark.skipif(os.environ.get("IMAGE3D_GPU_TEST") != "1", reason="IMAGE3D_GPU_TEST=1 để chạy với Pixal3D service thật")
def test_real_service_reconstruction():
    from modules.image3d import analysis, pixal3d, profiles

    cfg = {"service_url": os.environ.get("IMAGE3D_SERVICE_URL", "http://127.0.0.1:8191"), "timeout": 1800}
    assert pixal3d.check_ready(cfg) is None
    src = os.environ["IMAGE3D_TEST_VIEWS"]
    cut = {v: Image.open(os.path.join(src, f"{v}.png")).convert("RGBA") for v in VIEWS}
    norm, _ = analysis.normalize_views(cut)
    tmp = os.path.join(src, "_norm")
    os.makedirs(tmp, exist_ok=True)
    paths = {}
    for v, im in norm.items():
        paths[v] = os.path.join(tmp, f"{v}.png")
        im.save(paths[v])
    stages = []
    z = pixal3d.generate(cfg, paths, profiles.resolve("preview"), "pytest" + str(int(time.time())), lambda p: stages.append(p.get("stage")), lambda: False)
    rep = json.loads(z.read("report.json"))
    assert z.read("model.glb")[:4] == b"glTF"
    assert {"sparse", "shape_hr", "texture"} <= set(stages)
    assert min(m["silhouetteIoU"] for m in rep["viewMetrics"].values()) > 0.8, rep["viewMetrics"]
