"""PDF Toolkit + Subtitle: đơn vị và end-to-end qua /api/ai/upload + /api/ai/invoke."""

import base64
import os

import pytest

from core import pdf_toolkit, subtitles


def _pdf(path, pages):
    import fitz
    d = fitz.open()
    for i in range(pages):
        d.new_page().insert_text((72, 72), f"Trang so {i + 1}")
    d.save(path)
    d.close()


def test_parse_pages():
    assert pdf_toolkit.parse_pages("1-3,5,8-", 9) == [0, 1, 2, 4, 7, 8]
    assert pdf_toolkit.parse_pages("2,2,1", 3) == [1, 0]
    for bad in ("0", "4-2", "10", "a", ""):
        with pytest.raises(pdf_toolkit.PdfError):
            pdf_toolkit.parse_pages(bad, 5)


def test_pdf_ops(tmp_path):
    a, b = str(tmp_path / "a.pdf"), str(tmp_path / "b.pdf")
    _pdf(a, 3)
    _pdf(b, 2)
    assert pdf_toolkit.info(a)["pages"] == 3
    m = str(tmp_path / "m.pdf")
    assert pdf_toolkit.merge([a, b], m) == 5
    e = str(tmp_path / "e.pdf")
    assert pdf_toolkit.extract(m, "4-5", e) == 2
    assert "Trang so 1" in pdf_toolkit.text(e)
    r = str(tmp_path / "r.pdf")
    pdf_toolkit.rotate(a, 90, r, "1")
    import fitz
    assert fitz.open(r)[0].rotation == 90 and fitz.open(r)[1].rotation == 0
    c = str(tmp_path / "c.pdf")
    pdf_toolkit.compress(m, c)
    assert pdf_toolkit.info(c)["pages"] == 5
    imgs = pdf_toolkit.to_images(a, str(tmp_path / "img"), "1-2")
    assert len(imgs) == 2 and all(os.path.getsize(f) > 0 for f in imgs)
    with pytest.raises(pdf_toolkit.PdfError):
        pdf_toolkit.merge([a], str(tmp_path / "x.pdf"))
    (tmp_path / "bad.pdf").write_bytes(b"not a pdf")
    with pytest.raises(pdf_toolkit.PdfError):
        pdf_toolkit.info(str(tmp_path / "bad.pdf"))


def test_subtitles_roundtrip():
    segs = [{"start": 0.5, "end": 2.25, "text": "Xin chào"}, {"start": 3661.001, "end": 3662, "text": "Dòng 2\nhai dòng"}, {"start": 5, "end": 6, "text": "  "}]
    srt = subtitles.to_srt(segs)
    assert srt.startswith("1\n00:00:00,500 --> 00:00:02,250\nXin chào") and "01:01:01,001" in srt and srt.count("-->") == 2
    vtt = subtitles.convert(srt, "vtt")
    assert vtt.startswith("WEBVTT") and "00:00:00.500 --> 00:00:02.250" in vtt
    assert subtitles.convert(vtt, "srt") == srt
    assert subtitles.shift(subtitles.parse(srt), -1)[0]["start"] == 0
    with pytest.raises(ValueError):
        subtitles.convert("không phải phụ đề", "srt")


@pytest.fixture()
def client(monkeypatch):
    import app as hub
    from core import jobs
    from routes import workspace
    monkeypatch.setattr(workspace, "UPLOAD_DIR", jobs.UPLOAD_DIR)  # các test khác đổi jobs.UPLOAD_DIR sang thư mục tạm
    return hub.app.test_client()


def _upload(c, path, name):
    with open(path, "rb") as f:
        r = c.post("/api/ai/upload", json={"file_base64": base64.b64encode(f.read()).decode(), "filename": name})
    assert r.status_code == 200, r.get_json()
    return r.get_json()


def _id(up):
    j = up.get("file") or up
    return j.get("id") or j["file_id"]


def test_pdf_tool_end_to_end(client, tmp_path):
    a, b = str(tmp_path / "a.pdf"), str(tmp_path / "b.pdf")
    _pdf(a, 3)
    _pdf(b, 2)
    ia, ib = _id(_upload(client, a, "a.pdf")), _id(_upload(client, b, "b.pdf"))
    r = client.post("/api/ai/invoke", json={"tool": "pdf.toolkit", "arguments": {"operation": "merge", "file_ids": [ia, ib]}}).get_json()
    assert r["ok"], r
    assert "5 trang" in r["output_text"] and r["artifacts"][0]["name"].endswith("_merged.pdf")
    r = client.post("/api/ai/invoke", json={"tool": "pdf.toolkit", "arguments": {"operation": "info", "file_id": ia}}).get_json()
    assert r["ok"] and r["info"]["pages"] == 3
    r = client.post("/api/ai/invoke", json={"tool": "pdf.toolkit", "arguments": {"operation": "extract", "file_id": ia, "pages": "9"}})
    assert r.status_code >= 400 and "ngoài" in r.get_json()["error"]


def test_subtitle_tool_inline_and_schema(client):
    r = client.post("/api/ai/invoke", json={"tool": "subtitle.convert", "arguments": {
        "format": "vtt", "text": "1\n00:00:01,000 --> 00:00:02,000\nHi\n", "shift_seconds": 1}}).get_json()
    assert r["ok"] and "00:00:02.000 --> 00:00:03.000" in r["output_text"] and r["artifacts"][0]["name"].endswith(".vtt")
    tools = client.get("/api/ai/tools").get_json()
    names = {t.get("name") for t in (tools.get("tools") if isinstance(tools, dict) else tools)}
    assert {"pdf.toolkit", "subtitle.convert"} <= names or {"pdf_toolkit", "subtitle_convert"} <= names


def test_doc_ask_retrieval(client, tmp_path):
    p = str(tmp_path / "bao_cao.txt")
    open(p, "w", encoding="utf-8").write("Chính sách bảo hành sơn epoxy là 24 tháng.\n\n" + "Giao hàng trong 3 ngày làm việc. " * 40)
    fid = _id(_upload(client, p, "bao_cao.txt"))
    r = client.post("/api/ai/invoke", json={"tool": "doc.ask", "arguments": {"file_id": fid, "question": "bảo hành epoxy bao lâu", "retrieve_only": True}}).get_json()
    assert r["ok"], r
    assert "24 tháng" in r["output_text"] and r["citations"][0]["file"] == "bao_cao.txt"
    r = client.post("/api/ai/invoke", json={"tool": "doc.ask", "arguments": {"file_id": fid}})
    assert r.status_code >= 400


def test_excel_analyze(client, tmp_path):
    import openpyxl
    p = str(tmp_path / "ban.xlsx")
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(["Khu vực", "Sản phẩm", "Doanh thu"])
    for r in [("Bắc", "A", 100), ("Bắc", "B", 50), ("Nam", "A", 300), ("Nam", "B", "20")]:
        ws.append(r)
    wb.save(p)
    fid = _id(_upload(client, p, "ban.xlsx"))

    def call(**a):
        return client.post("/api/ai/invoke", json={"tool": "excel.analyze", "arguments": {"file_id": fid, **a}}).get_json()

    assert call(operation="info")["columns"] == ["Khu vực", "Sản phẩm", "Doanh thu"]
    assert call(operation="stats")["stats"]["Doanh thu"]["sum"] == 470
    r = call(operation="query", group_by="Khu vực", agg=[{"col": "Doanh thu", "fn": "sum"}], sort={"col": "sum(Doanh thu)", "desc": True}, export=True)
    assert r["ok"] and r["rows"][0] == {"Khu vực": "Nam", "sum(Doanh thu)": 320.0}
    assert r["artifacts"][0]["name"].endswith("_query.xlsx")
    r = call(operation="query", where=[{"col": "Doanh thu", "op": ">", "value": 60}])
    assert len(r["rows"]) == 2
    assert call(operation="query", where=[{"col": "Khu vực", "op": "==", "value": "Bắc"}])["rows"].__len__() == 2
    assert call(operation="query", group_by="Không có").get("ok") is not True
