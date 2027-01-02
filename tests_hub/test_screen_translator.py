import io
import json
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
    assert engine.preprocess(Image.new("RGB", (1800, 400)))[1] == 1.0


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


def test_indent_only_for_nested_list_items():
    """Nút bấm / chữ cột bên cạnh lệch trái nhưng không thụt lề; mục danh sách lồng nhau mới thụt."""
    def para(x, y, marker="", indent=30):
        return {"boundingBox": _bb(x, y, 200, 20), "style": {"size": 16, "marker": marker, "indent": indent}}
    ps = [para(10, 0, indent=0), para(10, 30, "•", 0), para(50, 60, "•"), para(50, 90, "•"), para(10, 120, "•", 0),
          para(40, 160), para(400, 160)]
    engine._column_indents(ps)
    assert [p["style"]["indent"] for p in ps] == [0, 0, 40, 40, 0, 0, 0]


def test_translate_retries_missing_and_truncated(monkeypatch):
    """Model nhỏ viết sai khoá ("": "...") vẫn nhận; lô bị cắt / đoạn bỏ sót được dịch lại một lần."""
    from core import llm
    monkeypatch.setattr(engine, "translation_model", lambda: "m")
    monkeypatch.setattr(engine, "ensure_local_llm", lambda m: None)
    monkeypatch.setattr(engine, "_resident_ctx", lambda m: 4096)
    paras = [{"id": f"p{i}", "text": f"Line {i}"} for i in (1, 2, 3)]
    calls = []
    def fake(model, msgs, **k):
        ids = [p["id"] for p in json.loads(msgs[1]["content"])["paragraphs"]]
        calls.append(ids)
        if len(calls) == 1:
            raise llm.LLMError("Câu trả lời bị cắt giữa chừng (quá dài)")
        if len(calls) == 2:
            return json.dumps({"translations": [{"id": "p1", "text": "Dòng 1"}, {"id": "p2", "": "Dòng 2"}]})
        raise AssertionError("chỉ thử lại một lần")
    monkeypatch.setattr(llm, "_chat_one", fake)
    out, _ = engine.translate_paragraphs(paras, "vi")
    assert out == {"p1": "Dòng 1", "p2": "Dòng 2"} and calls == [["p1", "p2", "p3"]] * 2

    calls.clear()
    def fake2(model, msgs, **k):
        ids = [p["id"] for p in json.loads(msgs[1]["content"])["paragraphs"]]
        calls.append(ids)
        return json.dumps({"translations": [{"id": i, "text": "x " + i} for i in ids if i != "p3" or len(calls) > 1]})
    monkeypatch.setattr(llm, "_chat_one", fake2)
    out, _ = engine.translate_paragraphs(paras, "vi")
    assert len(out) == 3 and calls == [["p1", "p2", "p3"], ["p3"]]


def test_hy_mt3_prompt_retry_and_fallback(monkeypatch):
    """Hy-MT3: đúng khuôn gốc, đoạn mất số/hỏng thẻ dịch lại một lần và giữ bản tốt hơn, đoạn không dịch được thì model dự phòng."""
    from core import llm

    monkeypatch.setattr(engine, "translation_model", lambda: engine.HY_MODEL)
    monkeypatch.setattr(engine, "ensure_local_llm", lambda m: None)
    monkeypatch.setattr(engine, "_resident_ctx", lambda m: 4096)
    paras = [{"id": "p1", "text": "It costs 19.99"}, {"id": "p2", "text": "Press Delete now", "tagged": "Press <b>Delete</b> now"},
             {"id": "p3", "text": "Apply the primer"}, {"id": "p4", "text": "Lost"}]
    calls = []

    def raw(model, prompts, **k):
        calls.append(prompts)
        assert model == engine.HY_MODEL and len(prompts) == len(k["max_tokens"])
        return [["Giá 19,99", "Nhấn Xoá <b", "Thoa sơn lót", None], ["Nhấn <b>Xoá</b> ngay", None]][len(calls) - 1]

    monkeypatch.setattr(llm, "complete_raw", raw)
    monkeypatch.setattr(llm, "_chat_one", lambda model, msgs, **k: json.dumps({"translations": [{"id": "p4", "text": "Mất"}]}))
    out, used = engine.translate_paragraphs(paras, "vi", glossary={"primer": "sơn lót"})
    assert out == {"p1": "Giá 19,99", "p2": "Nhấn <b>Xoá</b> ngay", "p3": "Thoa sơn lót", "p4": "Mất"}
    assert used == f"Hy-MT3-1.8B + {engine.GEMMA_MODEL}" and [len(c) for c in calls] == [4, 2]
    assert calls[0][0].startswith("<｜hy_begin▁of▁sentence｜><｜hy_User｜>Translate the following text into Vietnamese")
    assert calls[0][0].endswith("It costs 19.99<｜hy_Assistant｜>") and "primer translates to sơn lót" in calls[0][2]

    def dead(*a, **k):
        raise llm.LLMError("hỏng")

    monkeypatch.setattr(llm, "complete_raw", dead)
    assert engine.translate_paragraphs(paras[3:], "vi") == ({"p4": "Mất"}, engine.GEMMA_MODEL)


def test_gemma_sees_screenshot_then_falls_back(monkeypatch):
    from core import llm

    monkeypatch.setattr(engine, "translation_model", lambda: engine.GEMMA_MODEL)
    monkeypatch.setattr(engine, "ensure_local_llm", lambda m: None)
    monkeypatch.setattr(engine, "_resident_ctx", lambda m: 4096)
    monkeypatch.setattr("modules.screen_translator.providers.ready", lambda: [])
    seen = []

    def chat(model, msgs, **k):
        seen.append((model, "images" in msgs[1]))
        return json.dumps({"translations": [{"id": "p1", "text": "<b style='x'>Lion</b>\nwins \U0001f602"}]})

    monkeypatch.setattr(llm, "_chat_one", chat)
    paras = [{"id": "p1", "text": "sư tử hơn", "tagged": "<b>sư tử</b> hơn"}]
    img = Image.new("RGB", (300, 60), "white")
    assert engine.translate_paragraphs(paras, "en", image=img) == ({"p1": "<b>Lion</b> wins"}, engine.GEMMA_MODEL)
    assert seen == [(engine.GEMMA_MODEL, True)]

    def dead(*a, **k):
        raise llm.LLMError("hết VRAM")

    monkeypatch.setattr(llm, "_chat_one", dead)
    monkeypatch.setattr(llm, "complete_raw", lambda model, prompts, **k: ["Lion wins"])
    assert engine.translate_paragraphs([{"id": "p1", "text": "sư tử hơn"}], "en", image=img) == ({"p1": "Lion wins"}, "Hy-MT3-1.8B")


def test_missing_tokens_accepts_native_number_style():
    assert engine.missing_tokens("up 12.5% in 2026", "tăng 12,5% năm 2026") == []
    assert engine.missing_tokens("30 days, 2.4", "٣٠ يومًا، ٢٫٤") == [] and engine.missing_tokens("30 days", "vài ngày") == ["30"]


def test_all_clients_offer_the_same_languages():
    import re
    from pathlib import Path

    root = Path(engine.__file__).parents[2]
    assert set(engine.LANG_NAMES) == set(engine.LANG_EN)
    for f in ("static/modules/screen_translator/screenTranslatorModule.js", "modules/screen_translator/extension/content.js",
              "modules/screen_translator/extension/options.js", "modules/screen_translator/desktop/zx_screen_translator.py",
              "modules/screen_translator/desktop-cs/Core.cs"):
        text = (root / f).read_text(encoding="utf-8")
        for name in engine.LANG_NAMES.values():
            assert re.search(rf"""['"]{name}['"]""", text), (f, name)


def test_model_added_tags_stripped_when_source_untagged():
    p = {"text": "Account settings", "tagged": "Account settings", "style": {"bold": True}}
    out = engine.render_translation(p, "<b>Cài đặt tài khoản</b>")
    assert out == {"translatedText": "Cài đặt tài khoản", "html": "Cài đặt tài khoản"}
    tagged = {"text": "Click Save now", "tagged": "Click <b>Save</b> now", "style": {}}
    assert engine.render_translation(tagged, "Bấm <b>Lưu</b> ngay")["html"] == "Bấm <b>Lưu</b> ngay"


def test_pipeline_maps_paragraphs_and_flags_untranslated(monkeypatch):
    blocks = engine.order_blocks([{"text": "Open file", "confidence": 0.9, "boundingBox": _bb(10, 10, 80, 20)},
                                  {"text": "Cancel", "confidence": 0.8, "boundingBox": _bb(300, 100, 60, 20)}])
    monkeypatch.setattr(engine, "ocr", lambda arr, scale=1.0, should_abort=None: blocks)
    monkeypatch.setattr(engine, "translate_paragraphs", lambda paras, target, **k: ({"p1": "Mở tệp"}, "m"))
    res = engine.run_pipeline(_png(), "vi")
    assert res["sourceLanguage"] == "en"
    assert res["paragraphs"][0]["translatedText"] == "Mở tệp" and res["paragraphs"][0]["status"] == "ok"
    assert res["paragraphs"][1]["translatedText"] is None and res["paragraphs"][1]["status"] == "not_translated"
    assert any("Đoạn 2 " in w for w in res["warnings"])
    assert set(res["processingMetrics"]) >= {"preprocessingMs", "ocrMs", "translationMs", "totalMs"}


def test_pipeline_cancel_between_stages(monkeypatch):
    with pytest.raises(engine.TranslatorError) as e:
        engine.run_pipeline(_png(), "vi", should_abort=lambda: True)
    assert e.value.code == "cancelled"


# ── định dạng ────────────────────────────────────────────────
def _line(text, font, size=24, underline=False, fg="black", bg="white"):
    import numpy as np
    from PIL import ImageDraw, ImageFont

    try:
        f = ImageFont.truetype(os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", font), size)
    except OSError:
        pytest.skip(f"thiếu phông {font}")
    im = Image.new("RGB", (700, size * 2 + 20), bg)
    d = ImageDraw.Draw(im)
    d.text((10, 10), text, font=f, fill=fg)
    x0, y0, x1, y1 = d.textbbox((10, 10), text, font=f)
    if underline:
        d.line([(x0, y1 + 2), (x1, y1 + 2)], fill=fg, width=2)
    return np.asarray(im), [x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 8]


@pytest.mark.parametrize("font,want", [
    ("arial.ttf", {"bold": False, "italic": False, "underline": False, "font": "sans"}),
    ("arialbd.ttf", {"bold": True, "italic": False, "font": "sans"}),
    ("ariali.ttf", {"bold": False, "italic": True}),
    ("times.ttf", {"bold": False, "italic": False, "font": "serif"}),
])
def test_style_detection(font, want):
    from modules.screen_translator import style

    arr, box = _line("Install the package quickly", font)
    st = style.analyze_line(arr, box)
    assert {k: st[k] for k in want} == want
    assert 21 <= st["size"] <= 27


@pytest.mark.parametrize("font,want", [
    ("timesi.ttf", "serif"), ("timesbi.ttf", "serif"), ("ariali.ttf", "sans"), ("arialbi.ttf", "sans"),
    ("segoeuii.ttf", "sans"),
])
def test_italic_font_family_by_render(font, want):
    """Chữ nghiêng: họ phông nhận bằng cách vẽ lại dòng OCR và so hình (kể cả khi OCR sai một ký tự)."""
    from modules.screen_translator import style

    text = "The update requires version 2.4 and a restart."
    arr, box = _line(text, font)
    for ocr in (text, text.replace("e", "c", 1)):
        st = style.analyze_line(arr, box, 1.0, ocr)
        assert st["italic"] and st["font"] == want, (ocr, st)
    assert style.analyze_line(arr, box)["font"] == "sans"  # không có chữ OCR: giữ mặc định cũ


@pytest.mark.parametrize("font,name,fam", [
    ("arial.ttf", "Arial", "sans"), ("times.ttf", "Times New Roman", "serif"), ("segoeui.ttf", "Segoe UI", "sans"),
    ("cour.ttf", "Courier New", "mono"), ("georgia.ttf", "Georgia", "serif"), ("verdanab.ttf", "Verdana", "sans"), ("consola.ttf", "Consolas", "mono"),
    ("timesi.ttf", "Times New Roman", "serif"),
])
def test_font_name_by_render(font, name, fam):
    """Tên phông: vẽ lại dòng OCR bằng từng phông trong danh mục, chọn phông giống nhất; đoạn bỏ phiếu theo dòng."""
    from modules.screen_translator import style

    text = "The update requires version 2.4 and a restart."
    arr, box = _line(text, font)
    st = style.analyze_line(arr, box, 1.0, text)
    assert st.get("fontName") == name, st
    ln = {"text": text, "box": box, "style": st}
    para = style.paragraph_style([ln, dict(ln)], box[0], 700)
    assert para["fontName"] == name and para["font"] == ("sans" if fam == "mono" else fam)
    assert "fontName" not in style.analyze_line(arr, box)  # không có chữ OCR thì không đoán tên


@pytest.mark.parametrize("name", ["Roboto", "Montserrat", "Playfair Display", "Be Vietnam Pro"])
def test_google_font_name(name):
    """Google Fonts cài bằng scripts/install_google_fonts.py (thư mục phông người dùng) cũng nhận được tên."""
    import numpy as np
    from PIL import ImageDraw, ImageFont

    from modules.screen_translator import fonts, style

    p = fonts.file_for(name, False, False)
    if not p:
        pytest.skip(f"chưa cài {name}")
    text = "The update requires version 2.4 and a restart."
    f = ImageFont.truetype(p, 24)
    im = Image.new("RGB", (760, 70), "white")
    d = ImageDraw.Draw(im)
    d.text((10, 10), text, font=f, fill="black")
    x0, y0, x1, y1 = d.textbbox((10, 10), text, font=f)
    st = style.analyze_line(np.asarray(im), [x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 8], 1.0, text)
    assert st.get("fontName") == name, st


@pytest.mark.skipif(os.name != "nt", reason="cần phông Segoe UI/Georgia/Times của Windows")
def test_render_uses_font_name_only_when_glyphs_exist():
    from modules.screen_translator import fonts, render

    assert fonts.covers("Segoe UI", False, False, "Cập nhật phiên bản")
    assert not fonts.covers("Georgia", False, False, "Cập nhật phiên bản")  # Georgia thiếu chữ Việt
    assert fonts.covers("Georgia", False, False, "Update the version")
    f = render._font("Georgia", False, True, 20)
    assert os.path.basename(f.path).lower() == "georgiai.ttf"
    assert os.path.basename(render._font("serif", False, False, 20).path).lower() == "times.ttf"


def test_style_underline_and_dark_background():
    from modules.screen_translator import style

    arr, box = _line("Read the terms carefully", "arial.ttf", underline=True, fg="white", bg="#1f2937")
    st = style.analyze_line(arr, box)
    assert st["underline"] and not st["bold"]
    assert st["color"] == "#ffffff" and st["bg"] == "#1f2937"


def test_list_items_split_and_marker_kept(monkeypatch):
    sty = {"size": 16, "bold": False}
    blocks = engine.order_blocks([
        {"text": "• Install the package.", "confidence": 0.9, "boundingBox": _bb(10, 10, 200, 20), "style": sty},
        {"text": "- Then import it.", "confidence": 0.9, "boundingBox": _bb(10, 32, 180, 20), "style": sty},
        {"text": "Restart the server", "confidence": 0.9, "boundingBox": _bb(10, 54, 190, 20),
         "style": {**sty, "bold": True}}])
    paras = engine.group_paragraphs(blocks, 300)
    assert [p["style"]["marker"] for p in paras] == ["•", "-", ""]
    wrap = engine.order_blocks([
        {"text": "• Install the package", "boundingBox": _bb(10, 10, 200, 20), "style": sty},
        {"text": "with npm.", "boundingBox": _bb(24, 32, 90, 20), "style": sty},
        {"text": "Next paragraph", "boundingBox": _bb(10, 54, 150, 20), "style": sty},
        {"text": "请保存更改。", "boundingBox": _bb(10, 76, 150, 20), "style": sty}])
    assert [p["text"] for p in engine.group_paragraphs(wrap, 300)] == [
        "• Install the package with npm.", "Next paragraph", "请保存更改。"]
    assert paras[0]["tagged"] == "Install the package." and paras[2]["style"]["bold"]
    monkeypatch.setattr(engine, "ocr", lambda arr, scale=1.0, should_abort=None: blocks)
    monkeypatch.setattr(engine, "translate_paragraphs",
                        lambda paras, target, **k: ({"p1": "Cài gói.", "p2": "Rồi nhập.", "p3": "Khởi động lại"}, "m"))
    res = engine.run_pipeline(_png(), "vi")
    assert [p["translatedText"] for p in res["paragraphs"]] == ["• Cài gói.", "- Rồi nhập.", "Khởi động lại"]


def test_inline_tags_for_mixed_lines_and_sanitizing():
    blocks = engine.order_blocks([
        {"text": "Save your work", "boundingBox": _bb(10, 10, 200, 20), "style": {"size": 16, "bold": False}},
        {"text": "before closing", "boundingBox": _bb(10, 32, 200, 20), "style": {"size": 16, "bold": False,
                                                                               "italic": True}}])
    p = engine.group_paragraphs(blocks, 300)[0]
    assert p["tagged"] == "Save your work <i>before closing</i>"
    out = engine.render_translation(p, 'Lưu lại <i>trước khi đóng</i> <script>x</script><b>a & b')
    assert out["html"] == "Lưu lại <i>trước khi đóng</i> x<b>a &amp; b</b>"
    assert out["translatedText"] == "Lưu lại trước khi đóng xa & b"


def test_pick_line_text_by_script():
    zh = {"ch": ["学英文", 0.99], "lat": ["xx", 0.2]}
    assert engine.pick_line_text(zh)[0] == "学英文"
    ko = {"ch": ["?", 0.9], "lat": ["?", 0.5], "ko": ["파일을 저장", 0.98]}
    assert engine.pick_line_text(ko)[0] == "파일을 저장"
    vi = {"ch": ["Huong dan", 0.9], "lat": ["• Hưóng dn s dng.", 0.85]}
    assert engine.pick_line_text(vi, ("Hướng dẫn sử dụng", 0.95))[0] == "• Hướng dẫn sử dụng."
    en = {"ch": ["Install", 0.9], "lat": ["• Install npm.", 0.97]}
    assert engine.pick_line_text(en, ("Install npm", 0.9))[0] == "• Install npm."


def test_paddle_failure_falls_back_to_easyocr(monkeypatch):
    import numpy as np

    from modules.screen_translator import paddle_ocr

    monkeypatch.setattr(paddle_ocr, "available", lambda: True)

    def boom(img):
        raise paddle_ocr.PaddleUnavailable("chết")

    monkeypatch.setattr(paddle_ocr, "recognize", boom)
    monkeypatch.setattr(engine, "_ocr_easy", lambda arr, should_abort=None: [([[0, 0], [40, 0], [40, 20], [0, 20]], "Hi", 0.9)])
    blocks = engine.ocr(np.full((40, 80, 3), 255, np.uint8))
    assert [b["text"] for b in blocks] == ["Hi"] and "style" in blocks[0]


def test_render_translation_replaces_text_and_keeps_original():
    import numpy as np
    from PIL import ImageDraw, ImageFont

    from modules.screen_translator import render

    try:
        f = ImageFont.truetype(os.path.join(render.FONT_DIR, "arial.ttf"), 24)
    except OSError:
        pytest.skip("thiếu arial.ttf")
    img = Image.new("RGB", (400, 120), "#f0f4ff")
    d = ImageDraw.Draw(img)
    d.rectangle([300, 80, 390, 110], fill="#dc2626")  # vật thể không phải chữ, phải giữ nguyên
    d.text((10, 10), "Save changes", font=f, fill="#111111")
    x0, y0, x1, y1 = d.textbbox((10, 10), "Save changes", font=f)
    before = np.asarray(img).copy()
    para = {"status": "ok", "translatedText": "Lưu", "html": "<b>Lưu</b>", "blockIds": ["b1"],
            "boundingBox": _bb(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4), "lineBoxes": [_bb(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4)],
            "style": {"size": 24, "color": "#111111", "bg": "#f0f4ff", "font": "sans"}}
    out, info = render.render_translation(img, [para], "vi")
    a = np.asarray(out)
    assert out.size == img.size and (np.asarray(img) == before).all()  # ảnh gốc không đổi
    assert (a[80:111, 300:391] == before[80:111, 300:391]).all()      # vật thể ngoài vùng chữ giữ nguyên
    tail = a[y0:y1, x0 + 70:x1]  # phần đuôi chữ cũ ("changes") đã bị xoá về màu nền
    assert np.abs(tail.astype(int) - [240, 244, 255]).max() < 12
    assert (a[y0:y1, x0:x0 + 40].sum(2) < 200).any()                   # chữ mới "Lưu" đã được vẽ
    assert info["overflowParagraphs"] == 0


def test_onnx_rec_reads_like_paddle_and_is_optional(monkeypatch, tmp_path):
    from PIL import ImageDraw, ImageFont

    from modules.screen_translator import onnx_rec, paddle_ocr, render

    calls = []
    monkeypatch.setattr(paddle_ocr._worker, "run", lambda img, boxes_only=False: calls.append(boxes_only) or [{"box": [10, 5, 330, 40]}])
    with monkeypatch.context() as m:
        m.setattr(onnx_rec, "_dir", lambda: tmp_path)
        assert not onnx_rec.available() and paddle_ocr.recognize(None) == [{"box": [10, 5, 330, 40]}] and calls == [False]
    if not onnx_rec.available() or not os.path.isfile(os.path.join(render.FONT_DIR, "arial.ttf")):
        pytest.skip("chưa tải model ONNX")
    img = Image.new("RGB", (360, 50), "white")
    ImageDraw.Draw(img).text((16, 8), "Save changes 2027", font=ImageFont.truetype(os.path.join(render.FONT_DIR, "arial.ttf"), 30), fill="black")
    ln = paddle_ocr.recognize(img)[0]
    assert calls[-1] is True and ln["lat"][0] == ln["ch"][0] == "Save changes 2027" and ln["lat"][1] > 0.9 and "ko" in ln


def test_caps_vietnamese_is_translated_in_lowercase(monkeypatch):
    seen = []

    def fake(paras, target, **kw):
        seen.extend(p["text"] for p in paras)
        return {"p1": "Male tiger, see https://x.vn/a", "p2": "API key"}, "m"

    monkeypatch.setattr(engine, "_translate_local", fake)
    monkeypatch.setattr("modules.screen_translator.providers.ready", lambda: [])
    out, _ = engine.translate_paragraphs([{"id": "p1", "text": "HỔ ĐỰC", "tagged": "<b>HỔ</b> ĐỰC"}, {"id": "p2", "text": "API KEY"}], "en")
    assert seen == ["Hổ đực", "API KEY"]
    assert out == {"p1": "MALE TIGER, SEE https://x.vn/a", "p2": "API key"}


def test_ocr_caps_i_and_mend_from_two_readers():
    assert [engine.fix_ocr_text(t) for t in ("HỔ CÁl", "APl key", "QUA Ảl", "Al model", "email all")] == \
        ["HỔ CÁI", "API key", "QUA ẢI", "Al model", "email all"]
    line = {"ch": ("HO DUC", 0.95), "lat": ("H ĐC", 0.8)}
    assert engine._mend("HẨ ĐỰC", line) == "HỔ ĐỰC"
    assert engine._agreement("HỔ ĐỰC", line) == 1 and engine._agreement("HỔĐyeK", line) < engine.REREAD_BELOW


def test_outlined_text_style_and_colored_box_split():
    from PIL import ImageDraw, ImageFont

    from modules.screen_translator import render, style

    try:
        f = ImageFont.truetype(os.path.join(render.FONT_DIR, "arialbd.ttf"), 48)
    except OSError:
        pytest.skip("thiếu arialbd.ttf")
    import numpy as np

    for stroke in ("black", None):
        img = Image.new("RGB", (420, 90), "#fcbb3e")
        ImageDraw.Draw(img).text((20, 15), "MALE TIGER", font=f, fill="white", stroke_width=4 if stroke else 0, stroke_fill=stroke)
        st = style.outlined(np.asarray(img), [10, 10, 400, 65], 1.0, "MALE TIGER")
        if stroke:
            assert st["color"] == "#ffffff" and st["stroke"] == "#000000" and not st["underline"]
        else:
            assert st is None
    blocks = [{"id": f"b{i}", "text": t, "boundingBox": _bb(10, y, 200, 30), "style": {"size": 24, "bg": bg}}
              for i, (t, y, bg) in enumerate([("Dòng một", 0, "#fcbb3e"), ("dòng hai", 34, "#0a3076")])]
    assert len(engine.group_paragraphs(blocks, 400)) == 2


def test_arabic_shaping_and_visual_order():
    from modules.screen_translator.arabic import shape, visual_order

    def vis(s):
        return "".join(c for _i, c in visual_order(s))

    assert shape("فشل") == "\ufed3\ufeb8\ufede"          # đầu – giữa – cuối
    assert shape("الدفع") == "\ufe8d\ufedf\ufeaa\ufed3\ufeca"  # alef và dal không nối sang chữ sau
    assert shape("سلام") == "\ufeb3\ufefc\ufee1"          # lam-alef một nét
    assert shape("شكرًا") == shape("شكرا")
    assert shape("Save 30%") == "Save 30%"
    assert vis("ابج.") == ".جبا"
    assert vis("ا support@example.com ب.") == ".ب support@example.com ا"
    assert vis("ا iPhone 15 (ب) 12.5 ج 50%") == "50% ج 12.5 (ب) iPhone 15 ا"
    assert vis("ا iPhone 15 (Pro) ب (OK)") == "(OK) ب iPhone 15 (Pro) ا"


def test_render_arabic_is_right_aligned_in_place():
    import numpy as np

    from modules.screen_translator import render

    if not os.path.isfile(os.path.join(render.FONT_DIR, "arial.ttf")):
        pytest.skip("thiếu arial.ttf")
    para = {"status": "ok", "translatedText": "فشل", "html": "<i>فشل</i>", "blockIds": ["b1"], "boundingBox": _bb(20, 20, 300, 30),
            "lineBoxes": [_bb(20, 20, 300, 30)], "style": {"size": 24, "color": "#000000", "font": "sans", "italic": True}}
    out, info = render.render_translation(Image.new("RGB", (400, 80), "white"), [para], "ar")
    xs = np.where((np.asarray(out).sum(2) < 300).any(0))[0]
    assert 250 < xs.min() and 310 < xs.max() <= 321 and info["overflowParagraphs"] == 0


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

    def fake(data, target, *, settings, on_state, should_abort, deadline, **_kw):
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
    def post(body):
        return client.post("/api/screen-translator/settings", base_url=base, environ_base=LOCAL, headers=h, json=body)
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


@pytest.mark.skipif(os.name != "nt", reason="ứng dụng Windows")
def test_desktop_python_signs_in_once(tmp_path, monkeypatch):
    """Chưa đăng nhập → login_required; đăng nhập một lần → mở lại app vẫn dùng được; tệp lưu không lộ cookie/mật khẩu."""
    import threading

    from werkzeug.security import generate_password_hash
    from werkzeug.serving import make_server

    from app import app
    from core import auth
    from modules.screen_translator.desktop import zx_screen_translator as zx

    users = tmp_path / "users.json"
    users.write_text(json.dumps({"users": {u: {"pw_hash": generate_password_hash("mat-khau-1"), "role": r, "status": "active"}
                                           for u, r in (("sep", "admin"), ("khach", "user"))}}), encoding="utf-8")
    monkeypatch.setattr(auth, "USERS_PATH", str(users))
    monkeypatch.setenv("PM_REQUIRE_LOGIN", "1")
    monkeypatch.setattr(auth, "_PUBLIC_ENDPOINTS", set())  # máy chủ đóng Screen Translator: máy khách vẫn đăng nhập được
    auth._fails.clear()
    srv = make_server("127.0.0.1", 0, app, threaded=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}"
    monkeypatch.setattr(zx, "BASE", base)
    monkeypatch.setattr(zx, "API", base + "/api/screen-translator")
    monkeypatch.setattr(zx, "LOGIN_PATH", str(tmp_path / "st.login"))
    try:
        rt = zx.Runtime()
        with pytest.raises(RuntimeError) as e:
            rt.call("GET", "/jobs/khong-co")
        assert e.value.code == "login_required"
        for who, pw in (("sep", "sai"), ("khach", "mat-khau-1")):
            with pytest.raises(RuntimeError):
                rt.sign_in(who, pw)
            assert rt.cookie is None and not os.path.exists(zx.LOGIN_PATH)
        rt.sign_in("sep", "mat-khau-1")
        raw = open(zx.LOGIN_PATH, "rb").read()
        assert b"session=" not in raw and b"mat-khau-1" not in raw

        again = zx.Runtime()
        with pytest.raises(RuntimeError) as e:
            again.call("GET", "/jobs/khong-co")
        assert e.value.code != "login_required", "đã qua được bước đăng nhập"
        again.sign_out()
        assert zx.Runtime().cookie is None
        with pytest.raises(RuntimeError) as e:
            again.call("GET", "/jobs/khong-co")
        assert e.value.code == "login_required"
    finally:
        srv.shutdown()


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


# ── API dịch ngoài: hạn mức & chuyển dịch vụ ─────────────────
class _Resp:
    def __init__(self, status=200, data=None, headers=None):
        self.status_code, self._d, self.headers, self.text = status, data, headers or {}, json.dumps(data)

    def json(self):
        return self._d


@pytest.fixture
def prov(tmp_path, monkeypatch):
    from core import config
    from modules.screen_translator import providers
    monkeypatch.setattr(config, "CONFIG_PATH", str(tmp_path / "config.json"))
    monkeypatch.setattr(providers, "USAGE_PATH", str(tmp_path / "usage.json"))
    config.reload()
    calls = []
    providers.replies = {}

    def request(method, url, **kw):
        assert kw["timeout"] and "KEY" not in url
        pid = next(k for k, h in {"gemini": "generativelanguage", "groq": "groq.com", "azure": "microsofttranslator",
                                  "deepl": "deepl", "google": "translation.googleapis", "mymemory": "mymemory",
                                  "cloudflare": "cloudflare", "openrouter": "openrouter"}.items() if h in url)
        calls.append(pid)
        r = providers.replies[pid]
        return r(kw) if callable(r) else r

    monkeypatch.setattr(providers.requests, "request", request)
    monkeypatch.setattr(engine, "_translate_local", lambda paras, *a, **k: ({p["id"]: "local" for p in paras}, "ollama"))
    yield providers, calls
    monkeypatch.undo()
    config.reload()


def _llm(items):
    return _Resp(data={"choices": [{"message": {"content": json.dumps({"translations": items})}}]})


PARAS = [{"id": "p1", "text": "Open & close"}, {"id": "p2", "text": "Save"}]


def test_providers_unused_without_keys(prov):
    providers, calls = prov
    assert providers.ready() == [] and engine.translate_paragraphs(PARAS, "vi")[1] == "ollama" and calls == []


def test_quota_exhausted_falls_back_and_skips_next_time(prov):
    providers, calls = prov
    providers.save({p: {"api_key": "KEY-12345"} for p in ("gemini", "groq", "azure")})
    providers.replies = {"gemini": _Resp(429, {"error": "GenerateRequestsPerDayPerProject"}),
                         "groq": _llm([{"id": "p1", "text": "Mở & đóng"}, {"id": "zz", "text": "lạc"}]),
                         "azure": lambda kw: _Resp(data=[{"translations": [{"text": "Lưu &amp; giữ"}]} for _ in kw["json"]])}
    out, used = engine.translate_paragraphs(PARAS, "vi")
    assert out == {"p1": "Mở & đóng", "p2": "Lưu & giữ"} and calls == ["gemini", "groq", "azure"]
    assert "Groq" in used and "Azure" in used
    assert "gemini" not in providers.ready()
    providers.save({"gemini": {"limit": 500}})  # lưu lại cấu hình → thử lại, key cũ còn nguyên
    assert "gemini" in providers.ready()


def test_all_external_fail_then_local_then_mymemory(prov, monkeypatch):
    providers, calls = prov
    providers.save({"deepl": {"api_key": "KEY-12345"}, "google": {"api_key": "KEY-12345"}})
    providers.replies = {"deepl": _Resp(456, {}), "google": _Resp(400, {"error": "API key not valid"}),
                         "mymemory": _Resp(data={"responseStatus": 200, "responseData": {"translatedText": "Lưu"}})}
    assert engine.translate_paragraphs(PARAS, "vi")[1] == "ollama" and calls == ["deepl", "google"]
    assert providers.ready() == []

    def dead(*a, **k):
        raise engine.TranslatorError("model_unavailable", "x")
    monkeypatch.setattr(engine, "_translate_local", dead)
    assert engine.translate_paragraphs(PARAS, "vi")[0] == {"p1": "Lưu", "p2": "Lưu"}
    providers.replies["mymemory"] = _Resp(data={"responseStatus": 200, "quotaFinished": True, "responseData": {"translatedText": "MYMEMORY WARNING"}})
    with pytest.raises(engine.TranslatorError):
        engine.translate_paragraphs(PARAS, "vi")


def test_local_limit_blocks_before_call_and_resets_next_period(prov, monkeypatch):
    providers, calls = prov
    providers.save({"google": {"api_key": "KEY-12345", "limit": 5}})
    assert engine.translate_paragraphs(PARAS, "vi")[1] == "ollama" and calls == []
    for bad in ({"google": {"limit": 0}}, {"google": {"limit": 600000}}, {"openrouter": {"model": "openai/paid"}}, {"x": {}}):
        with pytest.raises(ValueError):
            providers.save(bad)
    providers._reserve("google", 5)
    assert not providers.state("google")[0]
    monkeypatch.setattr(providers, "_period", lambda pid: "2099-01")
    assert providers.state("google") == (True, "", 0)


def test_mt_html_keeps_tags_glossary_and_preserve(prov):
    providers, _ = prov
    p = {"id": "p1", "text": "Bold Invoice ZX", "tagged": "<b>Bold</b> Invoice ZX"}
    h = providers._to_html(p, {"invoice": "Hoá đơn", "b": "x"}, ["ZX"])
    assert h.startswith("<b>Bold</b> <span") and ">Hoá đơn</span>" in h and ">ZX</span>" in h
    assert providers._from_html(p, h) == "<b>Bold</b> Hoá đơn ZX"


def test_provider_api_admin_only_and_key_never_returned(client, prov):
    base, h = "http://127.0.0.1:5000", {"X-ST-Token": _tok(client)}
    url = "/api/screen-translator/providers"
    pub = {**h, "CF-Connecting-IP": "1.2.3.4"}
    for r in (client.get(url, base_url="https://sonxit.io.vn", environ_base=LOCAL, headers=pub),
              client.post(url, base_url="https://sonxit.io.vn", environ_base=LOCAL, headers=pub, json={"groq": {}}),
              client.post(url + "/test", base_url="https://sonxit.io.vn", environ_base=LOCAL, headers=pub, json={"id": "groq"})):
        assert r.status_code == 403
    r = client.post(url, base_url=base, environ_base=LOCAL, headers=h, json={"groq": {"api_key": "SECRET-KEY-9876"}})
    assert r.status_code == 200 and "SECRET" not in r.get_data(as_text=True) and "9876" in r.get_data(as_text=True)
    c = client.get("/api/screen-translator/capabilities", base_url="https://sonxit.io.vn", environ_base=LOCAL, headers=pub).get_json()
    assert c["translation"]["ok"] and "Groq" in c["translation"]["model"] and "Groq" in c["external"]


def test_launch_desktop_and_capabilities_flags(client, monkeypatch):
    import subprocess

    base, h = "http://127.0.0.1:5000", {"X-ST-Token": _tok(client)}
    pub = {**h, "CF-Connecting-IP": "1.2.3.4"}

    c_local = client.get("/api/screen-translator/capabilities", base_url=base, environ_base=LOCAL, headers=h).get_json()
    assert c_local["local"] is True
    assert isinstance(c_local["exe_available"], bool)

    c_pub = client.get("/api/screen-translator/capabilities", base_url="https://sonxit.io.vn", environ_base=LOCAL, headers=pub).get_json()
    assert c_pub["local"] is False

    # Remote request blocked with 403
    r_pub = client.post("/api/screen-translator/launch-desktop", base_url="https://sonxit.io.vn", environ_base=LOCAL, headers=pub)
    assert r_pub.status_code == 403

    # Local loopback launches detached process
    launched = []
    monkeypatch.setattr(subprocess, "Popen", lambda args, **kw: launched.append(args) or object())
    r_loc = client.post("/api/screen-translator/launch-desktop", base_url=base, environ_base=LOCAL, headers=h)
    assert r_loc.status_code == 200 and r_loc.get_json() == {"ok": True, "launched": True}
    assert len(launched) == 1


def test_presets_vertical_cjk_and_qr_in_pipeline(monkeypatch):
    # 1. Presets injected into _rules
    r_ui = engine._rules("vi", "en", None, None, preset="ui")
    assert "UI/UX" in r_ui
    r_manga = engine._rules("vi", "ja", None, None, preset="manga")
    assert "truyện tranh" in r_manga

    # 2. Vertical CJK ordering: right-to-left columns, top-to-bottom within column
    blocks = [
        {"text": "お", "boundingBox": {"x": 200, "y": 10, "width": 30, "height": 120}},
        {"text": "は", "boundingBox": {"x": 200, "y": 140, "width": 30, "height": 120}},
        {"text": "よ", "boundingBox": {"x": 100, "y": 10, "width": 30, "height": 120}},
    ]
    ordered = engine.order_blocks(blocks)
    assert [b["text"] for b in ordered] == ["お", "は", "よ"]

    # 3. QR auto-detection inside run_pipeline
    from modules.qr_scanner import decoder as qr_decoder

    qr_img = qr_decoder.make_sample_qr_image("https://sonxit.io.vn/from-st", scale=6, quiet=24)
    buf = io.BytesIO()
    qr_img.save(buf, format="PNG")
    monkeypatch.setattr(engine, "ocr", lambda arr, scale=1.0, should_abort=None: [])
    res = engine.run_pipeline(buf.getvalue(), "vi")
    assert len(res["qrCodes"]) == 1
    assert res["qrCodes"][0]["safe_url"] == "https://sonxit.io.vn/from-st"


def test_translate_text_retranslate_sse_and_provider_order(client, prov, monkeypatch):
    import time

    providers, _ = prov
    base, h = "http://127.0.0.1:5000", {"X-ST-Token": _tok(client)}
    pub = {**h, "CF-Connecting-IP": "1.2.3.4"}

    # Mock translation so tests run deterministically offline
    monkeypatch.setattr(
        engine,
        "translate_paragraphs",
        lambda paras, target, **kw: ({p["id"]: f"[{target}:{kw.get('preset', 'default')}] {p['text']}" for p in paras}, "mock-llm"),
    )

    # 1. /translate-text (Ctrl+Alt+C clipboard fast translate)
    r_txt = client.post(
        "/api/screen-translator/translate-text",
        base_url=base,
        environ_base=LOCAL,
        headers=h,
        json={"text": "Hello world\nSave changes", "target": "vi", "preset": "ui"},
    )
    assert r_txt.status_code == 200
    jt = r_txt.get_json()
    assert jt["ok"] is True and "[vi:ui] Hello world" in jt["translatedText"]

    # 2. Create job -> SSE /events -> fast /retranslate with OCR edit override (no re-OCR)
    ocr_calls = {"n": 0}

    def fake_ocr(arr, scale=1.0, should_abort=None):
        ocr_calls["n"] += 1
        return [{"id": "b1", "text": "Helo world", "boundingBox": {"x": 10, "y": 10, "width": 180, "height": 28}, "confidence": 0.9, "readingOrder": 0}]

    monkeypatch.setattr(engine, "ocr", fake_ocr)
    png = _png(300, 120)
    r_job = client.post(
        "/api/screen-translator/jobs",
        base_url=base,
        environ_base=LOCAL,
        headers=h,
        data={"image": (io.BytesIO(png), "a.png"), "target": "vi", "preset": "technical"},
    )
    assert r_job.status_code == 202
    jid = r_job.get_json()["job"]["id"]

    # SSE stream terminates with done event
    r_sse = client.get(f"/api/screen-translator/jobs/{jid}/events", base_url=base, environ_base=LOCAL, headers=h)
    assert r_sse.status_code == 200
    assert b"event: done" in r_sse.data
    assert ocr_calls["n"] == 1

    # Retranslate with OCR override does NOT invoke OCR again
    r_re = client.post(
        f"/api/screen-translator/jobs/{jid}/retranslate",
        base_url=base,
        environ_base=LOCAL,
        headers=h,
        json={"target": "ja", "preset": "business", "overrides": {"p1": "Hello fixed world"}},
    )
    assert r_re.status_code == 202
    re_id = r_re.get_json()["job"]["id"]
    for _ in range(40):
        st = client.get(f"/api/screen-translator/jobs/{re_id}", base_url=base, environ_base=LOCAL, headers=h).get_json()["job"]
        if st["state"] == "COMPLETED":
            break
        time.sleep(0.05)
    assert st["state"] == "COMPLETED"
    assert ocr_calls["n"] == 1
    assert "[ja:business] Hello fixed world" in st["result"]["paragraphs"][0]["translatedText"]

    # 3. Provider priority reordering (admin/local only)
    assert client.post("/api/screen-translator/providers/order", base_url="https://sonxit.io.vn", environ_base=LOCAL, headers=pub, json={"order": ["groq", "gemini"]}).status_code == 403
    r_ord = client.post("/api/screen-translator/providers/order", base_url=base, environ_base=LOCAL, headers=h, json={"order": ["deepl", "groq", "gemini"]})
    assert r_ord.status_code == 200
    plist = r_ord.get_json()["providers"]
    assert [p["id"] for p in plist[:3]] == ["deepl", "groq", "gemini"]
    assert "avg_ms" in plist[0]
