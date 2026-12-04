"""Image 3D: phân quyền, kiểm tra ảnh tải lên, job nền, file kết quả, zip, xoá. Runner VGGT được giả lập;
chạy thật trên GPU: IMAGE3D_GPU_TEST=1 pytest tests_hub/test_image3d.py -q
"""

import io
import json
import os
import struct
import subprocess
import sys
import time
import zipfile

import pytest
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

FAKE_RUNNER = r'''
import json, os, sys
job = sys.argv[1]
print("@@ load Nạp", flush=True)
if open(os.path.join(job, "fail.flag") if os.path.exists(os.path.join(job, "fail.flag")) else os.devnull).read():
    print("torch.OutOfMemoryError: CUDA out of memory"); sys.exit(1)
print("@@ infer Dựng", flush=True)
n = len(os.listdir(os.path.join(job, "images")))
open(os.path.join(job, "scene.ply"), "wb").write(b"ply\n")
open(os.path.join(job, "preview.bin"), "wb").write(b"\0" * 15 * 2)
open(os.path.join(job, "cameras.json"), "w").write("{}")
os.makedirs(os.path.join(job, "depth"), exist_ok=True)
for i in range(n):
    open(os.path.join(job, "depth", f"{i + 1:02d}.jpg"), "wb").write(b"x")
json.dump({"images": n, "points": 2, "size": [518, 392], "totalSec": 1, "camCenters": [[0, 0, 0]] * n}, open(os.path.join(job, "result.json"), "w"))
print("@@ done ok", flush=True)
'''


def _png(color=(200, 30, 30)):
    b = io.BytesIO()
    Image.new("RGB", (64, 48), color).save(b, "PNG")
    return b.getvalue()


@pytest.fixture()
def env(tmp_path, monkeypatch):
    from flask import Flask

    from core import auth
    from core import config as hubcfg
    from modules.image3d import api

    runner = tmp_path / "fake_runner.py"
    runner.write_text(FAKE_RUNNER, encoding="utf-8")
    weights = tmp_path / "w.pt"
    weights.write_bytes(b"0")
    cfg = hubcfg.get()
    cfg["auto_approve"] = True
    cfg.pop("admin_password", None)
    cfg["image3d"] = {"enabled": True, "python": sys.executable, "weights": str(weights), "data_dir": str(tmp_path / "i3")}
    auth.USERS_PATH = str(tmp_path / "users.json")
    auth.SECRET_PATH = str(tmp_path / "secret.key")
    auth.SETUP_CODE_PATH = str(tmp_path / "code.txt")
    monkeypatch.setattr(api, "RUNNER", str(runner))
    app = Flask("image3d_test")
    app.config["TESTING"] = True
    auth.init_app(app)
    api._jobs.clear()
    api.init_app(app)
    yield {"app": app, "api": api}
    cfg.pop("image3d", None)


def _user(app, email, modules=("image3d",)):
    from core import auth

    c = app.test_client()
    assert c.post("/api/auth/register", json={"email": email, "password": "matkhau123", "name": email}).status_code == 200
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


def test_vendor_present():
    from modules.image3d import api

    assert os.path.isfile(os.path.join(api.VENDOR, "vggt", "models", "vggt.py"))
    assert os.path.isfile(os.path.join(api.VENDOR, "LICENSE.txt"))
    assert os.path.isfile(os.path.join(ROOT, "THIRD_PARTY_LICENSES", "vggt-LICENSE.txt"))


def test_flow(env):
    from core import auth

    app = env["app"]
    assert "image3d" in auth.SENSITIVE_MODULES
    assert app.test_client().get("/api/image3d/status").status_code == 401
    assert _post(_user(app, "no@x.vn", modules=()), [("a.png", _png())]).status_code == 403

    c = _user(app, "a@x.vn")
    assert c.get("/api/image3d/status").json["ready"] is True
    assert _post(c, []).status_code == 400
    assert _post(c, [("a.txt", b"hello")]).status_code == 400
    assert _post(c, [("a.png", b"not an image")]).status_code == 400
    assert _post(c, [("a.png", _png())] * 33).status_code == 400
    jid = _post(c, [("phong.png", _png()), ("b.jpg", _png((0, 90, 200)))], conf="70", mode="pad").json["job"]
    j = _wait(c, jid)
    assert j["status"] == "done", j
    assert j["title"] == "phong (+1 ảnh)" and j["conf"] == 70 and j["mode"] == "pad" and j["files"] == ["01.png", "02.jpg"]
    assert j["result"]["points"] == 2 and "owner" not in j

    assert c.get(f"/api/image3d/jobs/{jid}/file/preview.bin").status_code == 200
    assert c.get(f"/api/image3d/jobs/{jid}/file/depth/02.jpg").status_code == 200
    assert c.get(f"/api/image3d/jobs/{jid}/file/images/01.png").status_code == 200
    r = c.get(f"/api/image3d/jobs/{jid}/file/scene.ply")
    assert r.status_code == 200 and "attachment" in r.headers["Content-Disposition"]
    for bad in ("job.json", "run.log", "../job.json", "images/../job.json"):
        assert c.get(f"/api/image3d/jobs/{jid}/file/{bad}").status_code == 404
    names = zipfile.ZipFile(io.BytesIO(c.get(f"/api/image3d/jobs/{jid}/download").data)).namelist()
    assert {"scene.ply", "cameras.json", "depth/01.jpg", "images/02.jpg", "DOC-TRUOC.txt"} <= set(names)

    other = _user(app, "b@x.vn")
    assert other.get(f"/api/image3d/jobs/{jid}").status_code == 404
    assert other.delete(f"/api/image3d/jobs/{jid}").status_code == 404
    assert [x["id"] for x in c.get("/api/image3d/jobs").json] == [jid] and other.get("/api/image3d/jobs").json == []
    assert c.delete(f"/api/image3d/jobs/{jid}").json["ok"]
    assert c.get(f"/api/image3d/jobs/{jid}").status_code == 404


def test_error_and_restart(env, monkeypatch):
    app, api = env["app"], env["api"]
    c = _user(app, "a@x.vn")
    real = api._run

    def fail_run(job):
        open(os.path.join(api._dir(job["id"]), "fail.flag"), "w").write("1")
        real(job)

    monkeypatch.setattr(api, "_run", fail_run)
    j = _wait(c, _post(c, [("a.png", _png())]).json["job"])
    assert j["status"] == "error" and "GPU hết bộ nhớ" in j["error"]
    # job đang chạy khi máy chủ tắt → lỗi sau khi khởi động lại
    job = dict(j, id="abcdef123456", status="running")
    api._save(job)
    api._jobs.clear()
    api._load_all()
    assert api._jobs["abcdef123456"]["status"] == "error"


def test_not_ready(env):
    from core import config as hubcfg

    hubcfg.get()["image3d"]["weights"] = "Z:/khong-co.pt"
    c = _user(env["app"], "a@x.vn")
    st = c.get("/api/image3d/status").json
    assert st["ready"] is False and "trọng số" in st["error"]
    assert _post(c, [("a.png", _png())]).status_code == 503


@pytest.mark.skipif(os.environ.get("IMAGE3D_GPU_TEST") != "1", reason="cần GPU + trọng số VGGT-1B: IMAGE3D_GPU_TEST=1")
def test_real_vggt_gpu(tmp_path):
    from modules.image3d import api, settings

    cfg = settings.get()
    job = tmp_path / "job"
    (job / "images").mkdir(parents=True)
    # cảnh tổng hợp: bàn cờ + khối màu, chụp từ 3 góc lệch nhau (dịch khung)
    base = Image.new("RGB", (900, 700), (235, 235, 225))
    px = base.load()
    for y in range(700):
        for x in range(900):
            if (x // 60 + y // 60) % 2 == 0 and y > 350:
                px[x, y] = (40, 40, 40)
    for (x0, y0, col) in ((150, 120, (200, 40, 40)), (420, 180, (40, 140, 60)), (650, 90, (40, 70, 200))):
        for y in range(y0, y0 + 200):
            for x in range(x0, x0 + 150):
                px[x, y] = col
    for i, dx in enumerate((0, 60, 120)):
        base.crop((dx, 0, dx + 700, 600)).save(job / "images" / f"{i + 1:02d}.jpg", quality=92)
    r = subprocess.run([cfg["python"], "-I", "-X", "utf8", api.RUNNER, str(job), cfg["weights"], api.VENDOR, "50", "crop"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=900,
                       env=dict(os.environ, PYTHONIOENCODING="utf-8"))
    assert r.returncode == 0, r.stdout[-3000:] + r.stderr[-3000:]
    res = json.loads((job / "result.json").read_text(encoding="utf-8"))
    assert res["images"] == 3 and res["points"] > 10000 and len(res["camCenters"]) == 3
    raw = (job / "preview.bin").read_bytes()
    assert len(raw) == res["preview"] * 15
    head = (job / "scene.ply").read_bytes()[:400]
    assert b"element vertex %d" % res["points"] in head
    assert struct.unpack("<3f", raw[:12]) is not None
    assert sorted(os.listdir(job / "depth")) == ["01.jpg", "02.jpg", "03.jpg"]
    print(res)
