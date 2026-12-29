"""Công tắc GPU ở trang quản trị: tắt thì không gì chạy GPU, API cần GPU bị chặn; bật lại không nạp model nào."""

import importlib
import json
import time

import pytest

import app as hub
from core import auth, config, gateway, gpu, gpu_switch, gpu_worker, llm

BLOCKED = ["/api/voxcpm/generate", "/api/voice/speak", "/api/image/process", "/api/video/jobs", "/api/video/uploads",
           "/api/legal/chat", "/api/cv/review", "/api/trading/ask", "/api/worldview/ask", "/api/webdesigner/jobs",
           "/api/speech/summarize", "/api/workspace/conversations/c1/stream", "/v1/chat/completions"]


@pytest.fixture
def cfg(tmp_path, monkeypatch):
    path = tmp_path / "config.json"
    path.write_text(json.dumps({"admin_password": "giu-nguyen", "models": {"cv": "m"}}), encoding="utf-8")
    monkeypatch.setattr(config, "CONFIG_PATH", str(path))
    config.reload()
    evicted = []
    monkeypatch.setattr(gpu, "_evictors", {f: (lambda f=f: evicted.append(f)) for f in ("whisper", "ollama", "voxcpm")})
    monkeypatch.setitem(gpu._state, "on", None)
    yield {"path": path, "evicted": evicted}
    _settle()
    monkeypatch.undo()
    config.reload()
    gpu._state["on"] = None


def _settle():
    for _ in range(100):
        if gpu._state["on"] in (None, gpu.enabled()) and not gpu._lock.locked():
            return
        time.sleep(0.05)
    raise AssertionError("công tắc GPU chưa xong")


@pytest.fixture
def admin(cfg, monkeypatch):
    monkeypatch.setattr(auth, "real_admin", lambda: True)
    c = hub.app.test_client()
    with c.session_transaction() as s:
        s["email"] = "ad"
    return c


def test_default_on_and_other_settings_kept(cfg):
    assert gpu.enabled() and gpu_switch.public() == {"enabled": True, "off": [], "off_modules": []}
    gpu.set_enabled(False)
    _settle()
    saved = json.loads(cfg["path"].read_text(encoding="utf-8"))
    assert saved == {"admin_password": "giu-nguyen", "models": {"cv": "m"}, "gpu_enabled": False}


def test_off_releases_everything_and_refuses_gpu_only_work(cfg):
    gpu.set_enabled(False)
    _settle()
    assert set(cfg["evicted"]) == {"whisper", "ollama", "voxcpm"}
    for fam in ("voxcpm", "ollama", "esrgan", "video"):
        with pytest.raises(gpu.GpuOff):
            with gpu.task("t", fam):
                raise AssertionError("không được chạy")
    ran = []
    for fam in ("whisper", "easyocr", "imageai"):
        with gpu.task("t", fam):
            ran.append(fam)
    assert len(ran) == 3 and gpu.status()["waiting"] == 0 and not gpu.status()["busy"]


def test_cpu_paths_do_not_see_the_card(cfg):
    from modules.image_ai import paths

    assert gpu_worker._env() is None
    gpu.set_enabled(False)
    assert gpu_worker._env()["CUDA_VISIBLE_DEVICES"] == "-1"
    assert paths.ort_providers() == ["CPUExecutionProvider"]


def test_switching_on_loads_nothing(cfg, monkeypatch):
    gpu.set_enabled(False)
    _settle()
    cfg["evicted"].clear()
    monkeypatch.setattr(llm.requests, "post", lambda *a, **k: pytest.fail("bật GPU không được gọi model"))
    monkeypatch.setattr(gpu_worker.subprocess, "Popen", lambda *a, **k: pytest.fail("bật GPU không được mở worker"))
    gpu.set_enabled(True)
    _settle()
    assert gpu.enabled() and "ollama" not in cfg["evicted"]  # chỉ bỏ model đã nạp trên CPU


def test_waiting_task_is_refused_when_switched_off(cfg):
    import threading

    out = []

    def wait():
        try:
            with gpu.task("sau", "voxcpm"):
                out.append("chạy")
        except gpu.GpuOff:
            out.append("từ chối")

    with gpu.task("trước", "whisper"):
        t = threading.Thread(target=wait)
        t.start()
        time.sleep(0.2)
        gpu.set_enabled(False)
        t.join(5)
    assert out == ["từ chối"]


def test_local_llm_off_but_cloud_backup_works(cfg, monkeypatch):
    gpu.set_enabled(False)
    with pytest.raises(llm.LLMError, match="tắt GPU"):
        llm.chat("m", [{"role": "user", "content": "x"}])
    monkeypatch.setattr(gateway, "backup", lambda m: None if gateway.is_cloud(m) else "cloud:p/x")
    monkeypatch.setattr(gateway, "status", lambda m: {"ok": True, "model": m})
    monkeypatch.setattr(gateway, "chat", lambda m, *a, **k: "từ cloud")
    assert llm.chat("m", [{"role": "user", "content": "x"}]) == "từ cloud"
    assert "chat" not in gpu_switch.public()["off_modules"] and "voxcpm" in gpu_switch.public()["off_modules"]


def test_api_blocks_gpu_features_only(admin):
    r = admin.post("/api/admin/gpu", json={"enabled": False})
    assert r.status_code == 200 and r.get_json()["enabled"] is False
    for url in BLOCKED:
        r = admin.post(url, json={})
        assert (r.status_code, r.get_json()["code"]) == (503, "gpu_off"), url
    assert admin.post("/api/transcribe").status_code == 400  # Whisper chạy CPU: không bị chặn
    me = admin.get("/api/auth/me").get_json()
    assert me["gpu"]["enabled"] is False and "video" in me["gpu"]["off_modules"]
    assert admin.post("/api/admin/gpu", json={"enabled": True}).get_json()["off"] == []
    assert admin.post("/api/voxcpm/generate", json={}).status_code == 400


def test_blocked_urls_are_real_routes():
    """Đổi tên API mà quên sửa danh sách chặn thì test này báo."""
    from flask import Flask
    from werkzeug.exceptions import MethodNotAllowed

    optional = Flask("v")  # module tuỳ chọn, app của test không bật
    for m in ("video_workspace", "trading", "worldview", "webdesigner"):
        optional.register_blueprint(importlib.import_module(f"modules.{m}.api").bp)
    urls = BLOCKED + ["/api/video/uploads/x", "/api/video/uploads/x/complete", "/api/legal/review-doc", "/api/legal/admin/laws",
                      "/api/legal/admin/reindex", "/api/cv/evaluate", "/api/webdesigner/jobs/x/sections/1",
                      "/api/workspace/conversations/x/messages", "/api/ai/agent"]
    for url in urls:
        assert any(rx.fullmatch(url) for rx, _ in gpu_switch._RULES), url
        ad = (optional if url.split("/")[2] in optional.blueprints else hub.app).url_map.bind("localhost")
        try:
            ad.match(url, method="POST")
        except MethodNotAllowed:
            ad.match(url, method="PUT")


def test_only_signed_in_admin_can_switch(cfg, monkeypatch):
    c = hub.app.test_client()
    assert c.post("/api/admin/gpu", json={"enabled": False}).status_code in (401, 403)
    monkeypatch.setattr(auth, "real_admin", lambda: True)  # bot dùng Basic/Bearer: là admin nhưng không có phiên web
    assert c.post("/api/admin/gpu", json={"enabled": False}).status_code == 403
    with c.session_transaction() as s:
        s["email"] = "ad"
    assert c.post("/api/admin/gpu", json={"enabled": "false"}).status_code == 400
    assert gpu.enabled()
