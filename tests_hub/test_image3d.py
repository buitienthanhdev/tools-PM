"""Image 3D: standalone Pixal3D service, four-view inputs, jobs and access control."""

import contextlib
import io
import json
import math
import os
import struct
import sys
import time
import zipfile
from pathlib import Path

import pytest
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)


def _png(size=(64, 48), color=(200, 30, 30)):
    b = io.BytesIO()
    Image.new("RGB", size, color).save(b, "PNG")
    return b.getvalue()


def _sheet_png():
    image = Image.new("RGB", (1408, 768))
    draw = ImageDraw.Draw(image)
    colors = [(240, 10, 10), (10, 240, 10), (10, 10, 240), (240, 240, 10)]
    for column, color in enumerate(colors):
        draw.rectangle((column * 352, 0, (column + 1) * 352 - 1, 767), fill=color)
    output = io.BytesIO()
    image.save(output, "PNG")
    return output.getvalue(), colors


def _glb():
    chunk = b"{}  "
    return (
        struct.pack("<4sII", b"glTF", 2, 20 + len(chunk))
        + struct.pack("<II", len(chunk), 0x4E4F534A)
        + chunk
    )


def _fake_reconstruct(job_dir, _cfg, _logs, progress, preset="quality"):
    progress(2, "Pixal3D/TRELLIS.2 đang dựng mô hình")
    with open(os.path.join(job_dir, "model.glb"), "wb") as stream:
        stream.write(_glb())
    view_dir = os.path.join(job_dir, "views")
    os.makedirs(view_dir, exist_ok=True)
    for view in ("front", "right", "back", "left"):
        with open(os.path.join(view_dir, f"{view}.png"), "wb") as stream:
            stream.write(_png())
    return {
        "engine": "Pixal3D Multi-View + TRELLIS.2",
        "workflow": "Pixal3D standalone inference_mv.py",
        "preset": preset,
        "presetLabel": f"test {preset}",
        "format": "GLB",
        "model": "model.glb",
        "modelBytes": len(_glb()),
        "views": ["front.png", "right.png", "back.png", "left.png"],
        "totalSec": 1,
    }


@contextlib.contextmanager
def _fake_gpu_task(*_args, **_kwargs):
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
    cfg["image3d"] = {
        "enabled": True,
        "service_url": "http://127.0.0.1:8191",
        "max_image_mb": 25,
        "data_dir": str(tmp_path / "i3"),
    }
    auth.USERS_PATH = str(tmp_path / "users.json")
    auth.SECRET_PATH = str(tmp_path / "secret.key")
    auth.SETUP_CODE_PATH = str(tmp_path / "code.txt")
    monkeypatch.setattr(api.pixal3d, "check_ready", lambda _cfg: None)
    monkeypatch.setattr(api.gpu, "task", _fake_gpu_task)
    app = Flask("image3d_test")
    app.config["TESTING"] = True
    auth.init_app(app)
    api._jobs.clear()
    api.init_app(app)
    yield {"app": app, "api": api, "cfg": api.settings.get()}
    cfg.pop("image3d", None)


def _user(app, email, modules=("image3d",)):
    from core import auth

    c = app.test_client()
    assert c.post(
        "/api/auth/register",
        json={"email": email, "password": "matkhau123", "name": email},
    ).status_code == 200
    db = auth._read()
    db["users"][email]["modules"] = list(modules)
    auth._write(db)
    return c


def _wait(c, jid):
    for _ in range(300):
        j = c.get(f"/api/image3d/jobs/{jid}").json
        if j["status"] != "running":
            return j
        time.sleep(0.05)
    raise AssertionError("job không xong")


def _post(c, files, **form):
    data = {"images": [(io.BytesIO(b), name) for name, b in files], **form}
    return c.post("/api/image3d/jobs", data=data, content_type="multipart/form-data")


@pytest.mark.parametrize("preset", ["fast", "quality"])
def test_pixal3d_client_splits_sheet_and_downloads_glb(
    env, tmp_path, monkeypatch, preset
):
    from modules.image3d import pixal3d

    job_id = "0123456789ab"
    job_dir = tmp_path / job_id
    image_dir = job_dir / "images"
    image_dir.mkdir(parents=True)
    sheet, colors = _sheet_png()
    (image_dir / "01.png").write_bytes(sheet)

    class Response:
        status_code = 200
        content = _glb()
        headers = {}

    def fake_post(url, files, data, timeout):
        assert url == "http://127.0.0.1:8191/generate"
        assert list(files) == ["front", "right", "back", "left"]
        assert data == {"seed": "42", "preset": preset}
        assert timeout == (10, env["cfg"]["timeout"])
        expected_colors = dict(zip(("front", "left", "back", "right"), colors))
        for name, expected_color in expected_colors.items():
            filename, content, mime = files[name]
            assert filename == f"{name}.png" and mime == "image/png"
            with Image.open(io.BytesIO(content)) as image:
                assert image.size == (352, 768)
                assert image.getpixel((176, 384)) == expected_color
        return Response()

    monkeypatch.setattr(pixal3d.requests, "post", fake_post)
    result = pixal3d.reconstruct(
        str(job_dir), env["cfg"], [], lambda *_progress: None, preset
    )

    assert result["model"] == "model.glb"
    assert result["engine"] == "Pixal3D Multi-View + TRELLIS.2"
    assert result["preset"] == preset
    assert result["views"] == ["front.png", "right.png", "back.png", "left.png"]
    assert (job_dir / "model.glb").read_bytes() == _glb()
    assert all((job_dir / "views" / f"{view}.png").is_file()
               for view in ("front", "right", "back", "left"))


def test_camera_rig_matches_official_view_order():
    rig_path = Path(ROOT) / "modules" / "image3d" / "camera_rig.json"
    rig = json.loads(rig_path.read_text(encoding="utf-8"))
    assert [frame["name"] for frame in rig["frames"]] == [
        "front", "right", "back", "left"
    ]
    assert rig["frames"][0]["transform_matrix"][1][3] == pytest.approx(-3.119205)
    assert rig["frames"][1]["transform_matrix"][0][3] == pytest.approx(3.119205)
    assert rig["frames"][2]["transform_matrix"][1][3] == pytest.approx(3.119205)
    assert rig["frames"][3]["transform_matrix"][0][3] == pytest.approx(-3.119205)
    assert rig["camera_angle_x"] == pytest.approx(math.radians(20))


def test_square_view_preserves_aspect_and_centers_foreground():
    from modules.image3d.view_preprocess import square_view

    image = Image.new("RGBA", (4, 8), (0, 0, 0, 0))
    ImageDraw.Draw(image).rectangle((0, 1, 1, 6), fill=(255, 0, 0, 255))
    square = square_view(image)
    try:
        assert square.size == (8, 8)
        assert square.getchannel("A").getbbox() == (3, 1, 5, 7)
        assert square.getpixel((3, 1)) == (255, 0, 0, 255)
        assert square.getpixel((0, 0)) == (0, 0, 0, 0)
    finally:
        square.close()
        image.close()


def test_api_flow_and_access_control(env, monkeypatch):
    from core import auth

    app = env["app"]
    monkeypatch.setattr(env["api"].pixal3d, "reconstruct", _fake_reconstruct)
    assert "image3d" in auth.SENSITIVE_MODULES
    assert app.test_client().get("/api/image3d/status").status_code == 401
    assert _post(_user(app, "no@x.vn", modules=()), [("sheet.png", _png())]).status_code == 403

    c = _user(app, "a@x.vn")
    status = c.get("/api/image3d/status").json
    assert status["ready"] is True
    assert status["minImages"] == status["maxImages"] == 1
    assert status["workflow"] == "Pixal3D native multi-view inference"
    assert status["version"] == "Pixal3D Multi-View + TRELLIS.2 standalone"
    assert set(status["presets"]) == {"fast", "quality"}
    assert _post(c, []).status_code == 400
    assert _post(c, [("front.png", _png())] * 4).status_code == 400
    assert _post(c, [("sheet.png", _png())], preset="invalid").status_code == 400
    assert _post(c, [("sheet.txt", b"hello")]).status_code == 400
    assert _post(c, [("sheet.png", b"not an image")]).status_code == 400

    jid = _post(c, [("turnaround.png", _png())], preset="fast").json["job"]
    job = _wait(c, jid)
    assert job["status"] == "done", job
    assert job["title"] == "turnaround" and job["files"] == ["01.png"]
    assert job["result"]["engine"] == "Pixal3D Multi-View + TRELLIS.2"
    assert job["result"]["model"] == "model.glb"
    assert job["preset"] == job["result"]["preset"] == "fast"
    assert c.get(f"/api/image3d/jobs/{jid}/file/model.glb").status_code == 200
    assert c.get(f"/api/image3d/jobs/{jid}/file/views/front.png").status_code == 200
    assert c.get(f"/api/image3d/jobs/{jid}/file/images/01.png").status_code == 200
    for bad in ("job.json", "run.log", "../job.json", "views/other.png", "images/../job.json"):
        assert c.get(f"/api/image3d/jobs/{jid}/file/{bad}").status_code == 404
    names = zipfile.ZipFile(
        io.BytesIO(c.get(f"/api/image3d/jobs/{jid}/download").data)
    ).namelist()
    assert {
        "model.glb",
        "views/front.png",
        "images/01.png",
        "DOC-TRUOC.txt",
    } <= set(names)

    other = _user(app, "b@x.vn")
    assert other.get(f"/api/image3d/jobs/{jid}").status_code == 404
    assert other.delete(f"/api/image3d/jobs/{jid}").status_code == 404
    assert [item["id"] for item in c.get("/api/image3d/jobs").json] == [jid]
    assert other.get("/api/image3d/jobs").json == []
    assert c.delete(f"/api/image3d/jobs/{jid}").json["ok"]
    assert c.get(f"/api/image3d/jobs/{jid}").status_code == 404


def test_error_and_restart(env, monkeypatch):
    app, api = env["app"], env["api"]
    c = _user(app, "a@x.vn")

    def fail_reconstruct(*_args):
        raise api.pixal3d.Pixal3DError("Pixal3D inference error")

    monkeypatch.setattr(api.pixal3d, "reconstruct", fail_reconstruct)
    job = _wait(c, _post(c, [("sheet.png", _png())]).json["job"])
    assert job["status"] == "error" and "Pixal3D inference error" in job["error"]
    persisted = dict(job, id="abcdef123456", status="running")
    api._save(persisted)
    api._jobs.clear()
    api._load_all()
    assert api._jobs["abcdef123456"]["status"] == "error"


def test_not_ready(env, monkeypatch):
    api = env["api"]
    monkeypatch.setattr(
        api.pixal3d, "check_ready", lambda _cfg: "Pixal3D model is loading"
    )
    c = _user(env["app"], "a@x.vn")
    status = c.get("/api/image3d/status").json
    assert status["ready"] is False and "Pixal3D" in status["error"]
    assert _post(c, [("sheet.png", _png())]).status_code == 503


def test_glb_validation(tmp_path):
    from modules.image3d.pixal3d import Pixal3DError, _write_glb

    path = tmp_path / "model.glb"
    _write_glb(str(path), _glb())
    assert path.read_bytes() == _glb()
    with pytest.raises(Pixal3DError, match="không hợp lệ"):
        _write_glb(str(path), b"bad!" + _glb()[4:])
