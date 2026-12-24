import io
import os

import pytest
from flask import Flask
from PIL import Image

from modules.screen_translator import api, engine


def _png(w=200, h=80):
    buf = io.BytesIO()
    Image.new("RGB", (w, h), "white").save(buf, "PNG")
    return buf.getvalue()


def _bb(x, y, w, h):
    return {"x": x, "y": y, "width": w, "height": h}


# ── engine ───────────────────────────────────────────────────
def test_reading_order_rows_then_left_to_right():
    blocks = engine.order_blocks([{"text": "B", "boundingBox": _bb(120, 10, 50, 20)},
                                  {"text": "C", "boundingBox": _bb(10, 60, 50, 20)},
                                  {"text": "A", "boundingBox": _bb(10, 12, 50, 20)}])
    assert [b["text"] for b in blocks] == ["A", "B", "C"]
    assert [b["id"] for b in blocks] == ["b1", "b2", "b3"] and [b["readingOrder"] for b in blocks] == [0, 1, 2]


def test_paragraph_grouping_keeps_block_ids_and_union_box():
    blocks = engine.order_blocks([{"text": "Save your", "boundingBox": _bb(10, 10, 80, 20)},
                                  {"text": "changes", "boundingBox": _bb(95, 10, 60, 20)},
                                  {"text": "before closing.", "boundingBox": _bb(10, 30, 120, 20)},
                                  {"text": "Cancel", "boundingBox": _bb(400, 200, 60, 20)}])
    paras = engine.group_paragraphs(blocks)
    assert len(paras) == 2
    assert paras[0]["text"] == "Save your changes before closing."
    assert paras[0]["blockIds"] == ["b1", "b2", "b3"]
    assert paras[0]["boundingBox"] == _bb(10, 10, 145, 40)
    assert paras[1]["blockIds"] == ["b4"]


@pytest.mark.parametrize("text,lang", [("Save your changes", "en"), ("Lưu các thay đổi của bạn", "vi"),
                                       ("保存您的更改", "zh"), ("変更を保存しますか", "ja"), ("변경 사항 저장", "ko"), ("42", None)])
def test_detect_language(text, lang):
    assert engine.detect_language(text) == lang


def test_protected_tokens_and_missing():
    src = "Version 2.4 costs $19.99 at https://example.com, call init() or SKU AB-1234."
    toks = engine.protected_tokens(src)
    assert {"2.4", "19.99", "https://example.com", "init()", "AB-1234"} <= set(toks)
    assert engine.missing_tokens(src, "Phiên bản 2.4 giá $19.99 tại https://example.com, gọi init() hoặc mã AB-1234.") == []
    assert "AB-1234" in engine.missing_tokens(src, "Phiên bản 2.4 giá 19.99 https://example.com init()")


def test_load_image_validation():
    assert engine.load_image(_png()).size == (200, 80)
    for bad, code in ((b"", "bad_image"), (b"not an image", "bad_image"), (_png(4, 4), "bad_size")):
        with pytest.raises(engine.TranslatorError) as e:
            engine.load_image(bad)
        assert e.value.code == code


def test_preprocess_upscales_small_and_maps_back():
    arr, scale = engine.preprocess(Image.new("RGB", (300, 100)))
    assert scale == 2.0 and arr.shape[:2] == (200, 600)
    assert engine.preprocess(Image.new("RGB", (1200, 400)))[1] == 1.0


def test_llm_must_be_local(monkeypatch):
    from core import config

    monkeypatch.setattr(config, "get", lambda: {"ollama_url": "https://api.example.com"})
    with pytest.raises(engine.TranslatorError) as e:
        engine.ensure_local_llm("qwen4:35b-a3b")
    assert e.value.code == "not_local"
    monkeypatch.setattr(config, "get", lambda: {"ollama_url": "http://127.0.0.1:11434"})
    with pytest.raises(engine.TranslatorError) as e:
        engine.ensure_local_llm("gpt-oss:120b-cloud")
    assert e.value.code == "not_local"

    class R:
        def json(self):
            return {"models": [{"name": "remote:1b", "remote_host": "https://ollama.com"}]}

    import requests

    monkeypatch.setattr(requests, "get", lambda *a, **k: R())
    with pytest.raises(engine.TranslatorError) as e:
        engine.ensure_local_llm("remote:1b")
    assert e.value.code == "not_local"


def test_pipeline_maps_paragraphs_and_flags_untranslated(monkeypatch):
    blocks = engine.order_blocks([{"text": "Open file", "confidence": 0.9, "boundingBox": _bb(10, 10, 80, 20)},
                                  {"text": "Cancel", "confidence": 0.8, "boundingBox": _bb(300, 100, 60, 20)}])
    monkeypatch.setattr(engine, "ocr", lambda arr, scale=1.0, should_abort=None: blocks)
    monkeypatch.setattr(engine, "translate_paragraphs", lambda paras, target, **k: ({"p1": "Mở tệp"}, "m"))
    res = engine.run_pipeline(_png(), "vi")
    assert res["sourceLanguage"] == "en"
    assert res["paragraphs"][0]["translatedText"] == "Mở tệp" and res["paragraphs"][0]["status"] == "ok"
    assert res["paragraphs"][1]["translatedText"] is None and res["paragraphs"][1]["status"] == "not_translated"
    assert any("p2" in w for w in res["warnings"])
    assert set(res["processingMetrics"]) >= {"preprocessingMs", "ocrMs", "translationMs", "totalMs"}


def test_pipeline_cancel_between_stages(monkeypatch):
    with pytest.raises(engine.TranslatorError) as e:
        engine.run_pipeline(_png(), "vi", should_abort=lambda: True)
    assert e.value.code == "cancelled"


# ── api ──────────────────────────────────────────────────────
@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "TOKEN_PATH", str(tmp_path / "t.token"))
    monkeypatch.setattr(api, "SETTINGS_PATH", str(tmp_path / "s.json"))
    app = Flask(__name__)
    api.init_app(app)
    return app.test_client()


LOCAL = {"REMOTE_ADDR": "127.0.0.1"}


def test_short_heading_line_is_its_own_paragraph():
    blocks = engine.order_blocks([{"text": "Settings", "boundingBox": _bb(10, 10, 110, 30)},
                                  {"text": "Save your changes before closing.", "boundingBox": _bb(10, 48, 420, 30)}])
    assert [p["text"] for p in engine.group_paragraphs(blocks)] == ["Settings", "Save your changes before closing."]


def _tok(c):
    return c.post("/api/screen-translator/pair", base_url="http://127.0.0.1:5000", environ_base=LOCAL).get_json()["token"]


def test_public_can_use_but_not_change_shared_settings(client):
    pub = dict(base_url="https://sonxit.io.vn", environ_base=LOCAL, headers={"CF-Connecting-IP": "1.2.3.4"})
    assert client.get("/api/screen-translator/health", **pub).status_code == 200
    tok = client.post("/api/screen-translator/pair", **pub).get_json()["token"]
    h = {**pub["headers"], "X-ST-Token": tok}
    assert client.get("/api/screen-translator/capabilities", base_url=pub["base_url"], environ_base=LOCAL, headers=h).status_code == 200
    for path in ("/api/screen-translator/settings", "/api/screen-translator/selftest"):
        r = client.post(path, base_url=pub["base_url"], environ_base=LOCAL, headers=h, json={"target_lang": "en"})
        assert r.status_code == 403 and r.get_json()["code"] == "admin_only"


def test_download_packages(client):
    import io
    import zipfile

    for kind, must in (("extension", "extension/manifest.json"), ("desktop", "desktop/zx_screen_translator.py")):
        r = client.get(f"/api/screen-translator/download/{kind}", base_url="https://sonxit.io.vn")
        assert r.status_code == 200
        assert must in zipfile.ZipFile(io.BytesIO(r.data)).namelist()
    assert client.get("/api/screen-translator/download/x", base_url="https://sonxit.io.vn").status_code == 404


def test_origin_allowlist(client):
    url, base = "/api/screen-translator/pair", "http://127.0.0.1:5000"
    assert client.post(url, base_url=base, environ_base=LOCAL, headers={"Origin": "https://evil.example"}).status_code == 403
    assert client.post(url, base_url=base, environ_base=LOCAL, headers={"Origin": "chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh"}).status_code == 403
    ext = next(iter(api.EXTENSION_IDS))
    r = client.post(url, base_url=base, environ_base=LOCAL, headers={"Origin": f"chrome-extension://{ext}"})
    assert r.status_code == 200 and r.headers["Access-Control-Allow-Origin"] == f"chrome-extension://{ext}"
    assert client.post(url, base_url=base, environ_base=LOCAL, headers={"Origin": base}).status_code == 200


def test_token_required_and_job_validation(client):
    base = "http://127.0.0.1:5000"
    assert client.get("/api/screen-translator/capabilities", base_url=base, environ_base=LOCAL).status_code == 401
    h = {"X-ST-Token": _tok(client)}
    assert client.get("/api/screen-translator/jobs/../../etc", base_url=base, environ_base=LOCAL, headers=h).status_code == 404
    assert client.get("/api/screen-translator/jobs/zz", base_url=base, environ_base=LOCAL, headers=h).status_code == 404
    r = client.post("/api/screen-translator/jobs", base_url=base, environ_base=LOCAL, headers=h,
                    data={"image": (io.BytesIO(b"junk"), "x.png")})
    assert r.status_code == 400 and r.get_json()["code"] == "bad_image"
    r = client.post("/api/screen-translator/jobs", base_url=base, environ_base=LOCAL, headers=h,
                    data={"image": (io.BytesIO(_png()), "x.png"), "target": "xx"})
    assert r.status_code == 400
    big = b"\x89PNG" + b"0" * (engine.MAX_BYTES + 10)
    r = client.post("/api/screen-translator/jobs", base_url=base, environ_base=LOCAL, headers=h,
                    data={"image": (io.BytesIO(big), "x.png")})
    assert r.status_code == 413


def test_job_lifecycle_and_cancel(client, monkeypatch):
    import threading

    gate = threading.Event()

    def fake(data, target, *, settings, on_state, should_abort, deadline):
        on_state("OCR_PROCESSING")
        gate.wait(5)
        if should_abort():
            raise engine.TranslatorError("cancelled", "Đã huỷ.")
        return {"paragraphs": [], "originalBlocks": [], "processingMetrics": {}}

    monkeypatch.setattr(engine, "run_pipeline", fake)
    base, h = "http://127.0.0.1:5000", {"X-ST-Token": _tok(client)}
    r = client.post("/api/screen-translator/jobs", base_url=base, environ_base=LOCAL, headers=h,
                    data={"image": (io.BytesIO(_png()), "x.png")})
    assert r.status_code == 202
    jid = r.get_json()["job"]["id"]
    client.post(f"/api/screen-translator/jobs/{jid}/cancel", base_url=base, environ_base=LOCAL, headers=h)
    gate.set()
    import time

    for _ in range(50):
        st = client.get(f"/api/screen-translator/jobs/{jid}", base_url=base, environ_base=LOCAL, headers=h).get_json()["job"]["state"]
        if st not in ("CREATED", "OCR_PROCESSING"):
            break
        time.sleep(0.1)
    assert st == "CANCELLED"


def test_settings_validation(client):
    base, h = "http://127.0.0.1:5000", {"X-ST-Token": _tok(client)}
    post = lambda body: client.post("/api/screen-translator/settings", base_url=base, environ_base=LOCAL, headers=h, json=body)
    assert post({"target_lang": "xx"}).status_code == 400
    assert post({"display_mode": "fullscreen"}).status_code == 400
    assert post({"glossary": ["a"]}).status_code == 400
    assert post({"target_lang": "en", "display_mode": "overlay", "glossary": {"Invoice": "Hoá đơn"}}).status_code == 200
    s = api.load_settings()
    assert s["target_lang"] == "en" and s["glossary"] == {"Invoice": "Hoá đơn"}


def test_desktop_rect_normalization():
    from modules.screen_translator.desktop.zx_screen_translator import normalize_rect

    vs = (-1920, 0, 3840, 1080)  # màn hình phụ bên trái (toạ độ âm)
    assert normalize_rect(-100, 500, -1900, 20, vs) == (-1900, 20, -100, 500)
    assert normalize_rect(-2500, -50, 4000, 2000, vs) == (-1920, 0, 1920, 1080)


@pytest.mark.skipif(os.environ.get("ZX_ST_E2E") != "1", reason="cần GPU + Ollama thật: ZX_ST_E2E=1")
def test_real_ocr_and_local_translation():
    from PIL import ImageDraw, ImageFont

    img = Image.new("RGB", (760, 140), "white")
    ImageDraw.Draw(img).text((20, 30), "Save your changes before closing.\nVersion 2.4 costs $19.99.", fill="black",
                             font=ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 28))
    buf = io.BytesIO()
    img.save(buf, "PNG")
    res = engine.run_pipeline(buf.getvalue(), "vi")
    assert res["sourceLanguage"] == "en"
    tr = " ".join(p["translatedText"] or "" for p in res["paragraphs"])
    ocr_text = " ".join(b["text"] for b in res["originalBlocks"])
    assert "Save" in ocr_text and "19.99" in ocr_text
    assert engine.detect_language(tr) == "vi"
    # số/mã OCR đọc được phải còn nguyên trong bản dịch (OCR có thể đọc sai dấu chấm, nên so với chữ OCR chứ không so ảnh gốc)
    assert all(not p.get("missingTokens") for p in res["paragraphs"]), res["paragraphs"]
