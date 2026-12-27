"""Nâng cấp AI Assistant giai đoạn 8A: Bộ não tài liệu cá nhân (kho riêng, trích dẫn đúng trang)."""

import hashlib
import json
import os
import time

import numpy as np
import pytest

from core import knowledge, llm, tool_registry


def _fake_embed(model, texts, **kw):
    out = []
    for t in texts:
        v = np.zeros(64, dtype="float32")
        for w in knowledge._tok(t):
            v[int(hashlib.md5(w.encode()).hexdigest(), 16) % 64] += 1
        out.append(v / max(np.linalg.norm(v), 1e-9))
    return np.asarray(out)


@pytest.fixture
def kb(tmp_path, monkeypatch):
    """Không gian làm việc tạm + UPLOAD_DIR tạm; add(name, maker) tạo tệp và ghi vào files.json."""
    from core import jobs

    up, udir = tmp_path / "up", tmp_path / "ws"
    up.mkdir()
    udir.mkdir()
    monkeypatch.setattr(jobs, "UPLOAD_DIR", up)
    monkeypatch.setattr(knowledge, "_can_embed", lambda: False)
    knowledge._cache.clear()
    files = []

    def add(name, maker):
        stored = f"ws_{len(files)}_{name}"
        maker(str(up / stored))
        files.insert(0, {"id": f"f{len(files)}", "name": name, "stored_name": stored, "url": f"/uploads/{stored}", "kind": "document"})
        with open(udir / "files.json", "w", encoding="utf-8") as f:
            json.dump(files, f, ensure_ascii=False)
        return files[0]

    add.udir, add.files, add.up = str(udir), files, up
    return add


def make_pdf(pages):
    def mk(fp):
        try:
            import pymupdf as fitz
        except ImportError:
            import fitz
        doc = fitz.open()
        for text in pages:
            pg = doc.new_page()
            pg.insert_text((72, 72), text, fontname="helv")
        doc.save(fp)
    return mk


def make_docx(parts, page_break=True):
    def mk(fp):
        import docx

        d = docx.Document()
        for i, t in enumerate(parts):
            if i and page_break:
                d.add_page_break()
            d.add_paragraph(t)
        d.save(fp)
    return mk


def make_txt(text):
    def mk(fp):
        with open(fp, "w", encoding="utf-8") as f:
            f.write(text)
    return mk


# ── Tách chữ theo vị trí ─────────────────────────────────────
def test_pdf_docx_xlsx_txt_keep_location(kb):
    import openpyxl

    def xlsx(fp):
        wb = openpyxl.Workbook()
        wb.active.title = "Luong"
        wb.active.append(["Nguyen Van A", 15000000])
        wb.save(fp)

    pdf = kb("hop_dong.pdf", make_pdf(["Trang bia hop dong", "Gia thue nha 12 trieu moi thang", "Dieu khoan cham dut"]))
    doc = kb("bao_cao.docx", make_docx(["Phan mo dau", "Doanh thu quy 3 tang manh"]))
    flat = kb("ghichu.docx", make_docx(["Mot", "Hai"], page_break=False))
    kb("luong.xlsx", xlsx)
    kb("nhat_ky.txt", make_txt("dong 1\n" * 300 + "mat khau wifi o tang ba\n"))
    up = kb.up
    p = knowledge.chunk_file(str(up / pdf["stored_name"]))
    assert [c["loc"] for c in p] == ["trang 1", "trang 2", "trang 3"] and p[1]["p"] == 2 and "12 trieu" in p[1]["t"]
    d = knowledge.chunk_file(str(up / doc["stored_name"]))
    assert d[-1]["loc"] == "trang 2" and "Doanh thu" in d[-1]["t"]
    assert all(c["loc"] is None for c in knowledge.chunk_file(str(up / flat["stored_name"])))  # Word chưa lưu trang → không bịa số trang
    x = knowledge.chunk_file(str(up / "ws_3_luong.xlsx"))
    assert x[0]["loc"] == "sheet «Luong»" and "15000000" in x[0]["t"]
    t = knowledge.chunk_file(str(up / "ws_4_nhat_ky.txt"))
    assert t[0]["loc"] == "dòng 1" and t[-1]["loc"].startswith("dòng ") and int(t[-1]["loc"].split()[1]) > 150


def test_sync_is_incremental_and_drops_deleted(kb, monkeypatch):
    a = kb("a.txt", make_txt("ngan sach marketing quy mot"))
    kb("b.txt", make_txt("ke hoach tuyen dung"))
    assert knowledge.sync(kb.udir) == {"indexed": 2, "pending": 0, "total": 2}
    calls = []
    real = knowledge.chunk_file
    monkeypatch.setattr(knowledge, "chunk_file", lambda fp: calls.append(fp) or real(fp))
    knowledge.sync(kb.udir)
    assert calls == []  # không đổi thì không đọc lại
    fp = kb.up / a["stored_name"]
    fp.write_text("ngan sach marketing quy hai", encoding="utf-8")
    os.utime(fp, (time.time() + 5, time.time() + 5))
    knowledge.sync(kb.udir)
    assert len(calls) == 1
    files = [f for f in kb.files if f["id"] != a["id"]]
    knowledge.sync(kb.udir, files)
    assert list(knowledge.load_index(kb.udir)["files"]) == [files[0]["id"]]


def test_budget_defers_rest_to_background(kb, monkeypatch):
    for i in range(3):
        kb(f"t{i}.txt", make_txt(f"noi dung so {i}"))
    kicked = []
    monkeypatch.setattr(knowledge, "kick", lambda d: kicked.append(d))
    st = knowledge.sync(kb.udir, budget=-1)
    assert st["indexed"] == 0 and st["pending"] == 3
    knowledge.search(kb.udir, "noi dung", budget=-1)
    assert kicked == [kb.udir]


# ── Tìm kiếm & trích dẫn ─────────────────────────────────────
def test_search_cites_pdf_page_and_limits_per_file(kb):
    kb("hop_dong.pdf", make_pdf(["Trang bia", "Gia thue nha 12 trieu moi thang, dat coc hai thang", "Dieu khoan khac"]))
    kb("spam.txt", make_txt("\n\n".join(["thue nha gia re " * 40] * 8)))
    hits = knowledge.search(kb.udir, "giá thuê nhà bao nhiêu một tháng thue nha")
    pdf = next(h for h in hits if h["name"] == "hop_dong.pdf")
    assert pdf["loc"] == "trang 2" and pdf["url"].endswith(".pdf#page=2")
    assert sum(1 for h in hits if h["name"] == "spam.txt") <= knowledge.PER_FILE_HITS


def test_semantic_vectors_are_built_and_used(kb, monkeypatch):
    monkeypatch.setattr(knowledge, "_can_embed", lambda: True)
    seen = []
    monkeypatch.setattr(llm, "embed", lambda m, t, **k: seen.append(len(t)) or _fake_embed(m, t))
    kb("a.txt", make_txt("lich bao duong may lanh van phong"))
    kb("b.txt", make_txt("thuc don tiec cuoi nam"))
    st = knowledge.sync(kb.udir)
    assert st["pending"] == 0 and all(m["vec"] for m in knowledge.load_index(kb.udir)["files"].values())
    assert os.path.isfile(knowledge._vec_path(kb.udir, "f0"))
    hits = knowledge.search(kb.udir, "bao duong may lanh")
    assert hits[0]["name"] == "a.txt" and hits[0]["vec"] > 0.5


def test_kb_ask_answers_with_sources_and_falls_back(kb, monkeypatch):
    kb("hop_dong.pdf", make_pdf(["Trang bia", "Gia thue nha 12 trieu moi thang", "Het"]))
    monkeypatch.setattr(llm, "chat", lambda model, msgs, **k: "Giá thuê là 12 triệu/tháng [1].")
    ctx = {"user": None, "user_dir": kb.udir, "all_files": kb.files, "model": "fake"}
    r = tool_registry.execute_tool("kb.ask", {"question": "trong tài liệu của tôi giá thuê nhà bao nhiêu"}, ctx)
    assert r["ok"] and "12 triệu/tháng [1]" in r["output_text"]
    assert "**Nguồn:**" in r["output_text"] and "[hop_dong.pdf · trang 2](/uploads/" in r["output_text"] and "#page=2)" in r["output_text"]
    assert r["citations"][0]["loc"] == "trang 2" and "trang 1" not in r["output_text"]  # nguồn không được trích thì không liệt kê
    monkeypatch.setattr(llm, "chat", lambda *a, **k: (_ for _ in ()).throw(llm.LLMError("GPU bận")))
    r2 = tool_registry.execute_tool("kb.ask", {"question": "giá thuê nhà"}, ctx)
    assert r2["ok"] and "Gia thue nha 12 trieu" in r2["output_text"] and "Nguồn" in r2["output_text"]


def test_kb_empty_and_not_found_messages(kb):
    ctx = {"user": None, "user_dir": kb.udir, "all_files": []}
    assert "đang trống" in tool_registry.execute_tool("kb.ask", {"question": "trong tài liệu của tôi có gì về thuế"}, ctx)["output_text"]
    kb("a.txt", make_txt("thuc don tiec cuoi nam"))
    ctx["all_files"] = kb.files
    r = tool_registry.execute_tool("kb.ask", {"question": "xyzabc qwerty"}, ctx)
    assert "Không tìm thấy" in r["output_text"]


def test_notes_are_searchable_and_status_reports(kb, monkeypatch):
    monkeypatch.setattr(llm, "chat", lambda *a, **k: "Họp dời sang thứ Sáu [1].")
    kb("a.txt", make_txt("bao cao tai chinh"))
    ctx = {"user": None, "user_dir": kb.udir, "all_files": kb.files, "model": "fake"}
    r = tool_registry.execute_tool("kb.ask", {"question": "ghi chú: họp khách hàng ABC dời sang thứ Sáu", "operation": "note"}, ctx)
    assert r["ok"] and knowledge.list_notes(kb.udir)[0]["text"] == "họp khách hàng ABC dời sang thứ Sáu"
    r = tool_registry.execute_tool("kb.ask", {"question": "trong ghi chú của tôi họp khách hàng ABC khi nào"}, ctx)
    assert "Ghi chú " in r["output_text"] and r["citations"][0]["file"].startswith("Ghi chú")
    s = tool_registry.execute_tool("kb.ask", {"question": "kho tài liệu của tôi có gì", "operation": "status"}, ctx)["output_text"]
    assert "2/2 nguồn" in s and "1 ghi chú" in s and "- a.txt" in s


@pytest.mark.parametrize("text,want", [
    ("trong tài liệu của tôi có nói gì về hợp đồng thuê nhà không", "ask"),
    ("file nào nói về bảo hiểm xã hội", "ask"),
    ("tìm trong kho hợp đồng với công ty ABC", "ask"),
    ("theo tài liệu tôi đã tải lên thì hạn nộp là ngày nào", "ask"),
    ("trong ghi chú của tôi có mật khẩu wifi không", "ask"),
    ("ghi chú: họp khách hàng ABC dời sang thứ 6", "note"),
    ("kho tài liệu của tôi có gì", "status"),
    ("ghi chú lại cuộc họp sáng nay giúp tôi", None),
    ("viết tài liệu hướng dẫn sử dụng phần mềm", None),
    ("tài liệu là gì", None),
    ("xin chào", None),
])
def test_intent(text, want):
    assert knowledge.intent(text) == want


def test_ground_block_only_for_strong_matches(kb, monkeypatch):
    monkeypatch.setattr(knowledge, "kick", lambda d: None)
    kb("noi_quy.pdf", make_pdf(["Noi quy cong ty", "Nhan vien duoc nghi phep 14 ngay moi nam, nghi om huong bao hiem"]))
    knowledge.sync(kb.udir)
    block, hits = knowledge.ground_block(kb.udir, "nhan vien duoc nghi phep bao nhieu ngay moi nam", kb.files)
    assert hits and "noi_quy.pdf · trang 2" in block and "#page=2" in block
    assert knowledge.ground_block(kb.udir, "cách nấu phở bò ngon tại nhà", kb.files) == ("", [])
    assert knowledge.ground_block(kb.udir, "chào", kb.files) == ("", [])


def test_kick_disabled_in_tests(kb):
    assert os.environ.get("PM_KB_AUTO") == "0" and knowledge.kick(kb.udir) is False


def test_upload_route_kicks_indexing(tmp_path, monkeypatch):
    import io

    import app as app_mod
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path / "ws"))
    kicked = []
    monkeypatch.setattr(knowledge, "kick", lambda d: kicked.append(d))
    c = app_mod.app.test_client()
    r = c.post("/api/workspace/files", data={"file": (io.BytesIO(b"bao cao"), "bao_cao.txt")}, content_type="multipart/form-data")
    assert r.status_code == 201 and len(kicked) == 1
    c.post("/api/workspace/files", data={"file": (io.BytesIO(b"\x89PNG"), "anh.png")}, content_type="multipart/form-data")
    assert len(kicked) == 2  # ảnh tải lên cũng vào kho (đọc chữ bằng OCR)
    c.post("/api/workspace/files", data={"file": (io.BytesIO(b"ID3"), "nhac.mp3")}, content_type="multipart/form-data")
    assert len(kicked) == 2


# ── 8B: Trợ lý giọng nói ─────────────────────────────────────
def test_speech_text_reads_like_a_person():
    from core import voice

    md = ("## Kết quả\n\nGiá thuê là **12 triệu/tháng** [1][2], đặt cọc 2 tháng 🏠.\n\n"
          "| Cột | Giá |\n|---|---|\n| a | 1 |\n\n```python\nprint(1)\n```\n"
          "- Xem [hợp đồng](/uploads/x.pdf#page=2)\n- Link https://vnexpress.net/a\n\n**Nguồn:**\n- [1] [x.pdf · trang 2](/uploads/x.pdf)")
    t = voice.speech_text(md)
    assert t == "Kết quả. Giá thuê là mười hai triệu một tháng, đặt cọc hai tháng. Xem hợp đồng. Link."
    long = voice.speech_text("Câu một khá dài để thử. " * 60)
    assert len(long) <= voice.SPEAK_LIMIT + len(voice.MORE) + 2 and long.endswith(voice.MORE)


def test_split_parts_plays_first_sentence_early():
    from core import voice

    assert voice.split_parts("Ngắn thôi.") == ["Ngắn thôi."]
    text = "Câu đầu tiên nói ý chính của câu trả lời cho người dùng nghe trước, đủ dài để tách. " + "Phần sau giải thích thêm chi tiết. " * 6
    parts = voice.split_parts(text)
    assert len(parts) == 2 and parts[0].endswith(".") and " ".join(parts) == text.strip()
    assert voice.split_parts("") == []


def test_voice_endpoints_start_quiet_jobs(monkeypatch):
    import io

    import app as app_mod
    from routes import speech

    started = []

    class T:
        def __init__(self, target, args=(), kwargs=None, daemon=None):
            started.append((target, args, kwargs or {}))

        def start(self):
            pass

    monkeypatch.setattr(speech.threading, "Thread", T)
    c = app_mod.app.test_client()
    assert c.post("/api/voice/listen", data={}, content_type="multipart/form-data").status_code == 400
    small = c.post("/api/voice/listen", data={"audio": (io.BytesIO(b"x" * 10), "a.webm")}, content_type="multipart/form-data")
    assert small.status_code == 400
    r = c.post("/api/voice/listen", data={"audio": (io.BytesIO(b"x" * 5000), "blob")}, content_type="multipart/form-data")
    assert r.status_code == 200 and r.get_json()["job_id"]
    target, args, _ = started[-1]
    assert target is speech.worker_voice_stt and args[1].endswith(".webm") and args[2] == "auto"
    os.remove(args[1])
    long_md = "Câu đầu tiên nói ý chính của câu trả lời cho người dùng nghe trước, đủ dài để tách. " + "Phần sau giải thích thêm. " * 8
    r = c.post("/api/voice/speak", json={"text": long_md + "\n\n**Nguồn:**\n- [1] x"}).get_json()
    assert r["parts"] == 2 and r["part"] == 0 and "Nguồn" not in r["text"]
    target, args, kw = started[-1]
    assert target is speech.worker_voxcpm and args[1] == r["text"] and kw == {"quiet": True}
    assert c.post("/api/voice/speak", json={"text": long_md, "part": 1}).get_json()["part"] == 1
    assert c.post("/api/voice/speak", json={"text": long_md, "part": 5}).status_code == 400
    assert c.post("/api/voice/speak", json={"text": "```x```"}).status_code == 400


def test_voice_flag_makes_answer_short(tmp_path, monkeypatch):
    import app as app_mod
    from core import agent_orchestrator as ao
    from routes import workspace as ws

    monkeypatch.setattr(ws, "WORKSPACE_DIR", str(tmp_path / "ws"))
    monkeypatch.setattr(ws, "_pick_model", lambda m: "fake")
    monkeypatch.setattr(ao, "_detect_fast_plan", lambda p, a, c: [])
    monkeypatch.setattr(ao, "_llm_plan_tools", lambda *a, **k: [], raising=False)
    seen = []

    def fake_stream(model, msgs, **k):
        seen.append(msgs[0]["content"])
        return "Dạ, chào bạn."

    monkeypatch.setattr(llm, "chat_stream", fake_stream)
    monkeypatch.setattr(llm, "chat", lambda *a, **k: "Dạ, chào bạn.")
    c = app_mod.app.test_client()
    cid = c.post("/api/workspace/conversations", json={"title": "t"}).get_json()["conversation"]["id"]
    c.post(f"/api/workspace/conversations/{cid}/messages", json={"content": "kể chuyện vui đi", "voice": True})
    c.post(f"/api/workspace/conversations/{cid}/messages", json={"content": "kể chuyện vui đi"})
    assert len(seen) >= 2 and ao.VOICE_RULE in seen[0] and ao.VOICE_RULE not in seen[-1]


@pytest.mark.parametrize("n,want", [
    (0, "không"), (5, "năm"), (10, "mười"), (14, "mười bốn"), (15, "mười lăm"), (21, "hai mươi mốt"), (25, "hai mươi lăm"),
    (105, "một trăm lẻ năm"), (2026, "hai nghìn không trăm hai mươi sáu"), (12000000, "mười hai triệu"),
    (1500000, "một triệu năm trăm nghìn"),
])
def test_read_number_vietnamese(n, want):
    from core import voice

    assert voice.read_number(n) == want


def test_speech_numbers_times_percent():
    from core import voice

    assert voice.speech_text("Làm từ 8h00 đến 17h30, lương 12.000.000 đồng, tăng 7,5%.") == \
        "Làm từ tám giờ đến mười bảy giờ ba mươi, lương mười hai triệu đồng, tăng bảy phẩy năm phần trăm."


def test_voice_stt_uses_cpu_service_then_falls_back(monkeypatch, tmp_path):
    from routes import speech

    monkeypatch.setattr(speech, "STT_IDLE_SECONDS", 3600)
    fp = tmp_path / "a.webm"
    fp.write_bytes(b"x")
    speech.jobs["j1"] = {"id": "j1", "status": "queued"}
    monkeypatch.setattr(speech._stt_svc, "call", lambda p, timeout=0: {"text": " Xin chào ", "language": "vi"})
    speech.worker_voice_stt("j1", str(fp), "auto")
    assert speech.jobs["j1"]["status"] == "completed" and speech.jobs["j1"]["result"]["text"] == "Xin chào" and not fp.exists()
    fp.write_bytes(b"x")
    speech.jobs["j2"] = {"id": "j2", "status": "queued"}
    monkeypatch.setattr(speech._stt_svc, "call", lambda p, timeout=0: (_ for _ in ()).throw(RuntimeError("chết")))
    seen = []
    monkeypatch.setattr(speech, "worker_whisper", lambda j, path, opts: seen.append((j, opts)))
    speech.worker_voice_stt("j2", str(fp), "vi")
    assert seen == [("j2", {"model": "turbo", "language": "vi", "task": "transcribe", "quiet": True})]
    speech._stt_idle["timer"].cancel()
    speech.jobs.pop("j1"), speech.jobs.pop("j2")
