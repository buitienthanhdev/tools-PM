"""Tool đăng ký thêm vào tool_registry.TOOLS: pdf.toolkit, subtitle.convert (nằm riêng để tool_registry không phình thêm)."""

import uuid
from pathlib import Path

from core import pdf_toolkit, subtitles
from core import jobs as _jobs


def _file(ctx, fid, kind=None):
    from core.tool_registry import _resolve_file_from_ctx

    f = _resolve_file_from_ctx(ctx, fid, kind=kind)
    if not f:
        return None, None
    p = Path(_jobs.UPLOAD_DIR) / f["stored_name"]
    return (f, p) if p.is_file() else (f, None)


def _out(ctx, name, suffix, source):
    stored = f"ws_out_{uuid.uuid4().hex[:10]}{suffix}"
    return stored, str(Path(_jobs.UPLOAD_DIR) / stored), name, source


def _tool_pdf(args: dict, ctx: dict):
    op = str(args.get("operation") or "info").strip().lower()
    ids = args.get("file_ids")
    ids = [str(i) for i in ids] if isinstance(ids, list) and ids else [args.get("file_id")]
    files = []
    for fid in ids:
        f, p = _file(ctx, fid)
        if not f:
            return {"ok": False, "error": "Không tìm thấy tệp PDF. Tải lên qua /api/ai/upload rồi truyền file_id (ghép nhiều tệp: file_ids)."}
        if not p:
            return {"ok": False, "error": f"Tệp `{f['name']}` không còn trên máy chủ."}
        if not f["name"].lower().endswith(".pdf"):
            return {"ok": False, "error": f"`{f['name']}` không phải PDF."}
        files.append((f, p))
    f0, p0 = files[0]
    stem = Path(f0["name"]).stem
    src = "PDF Toolkit (ZEROXAI)"
    try:
        if op == "info":
            i = pdf_toolkit.info(str(p0))
            return {"ok": True, "summary": f"{f0['name']}: {i['pages']} trang", "output_text": str(i), "info": i}
        if op == "text":
            t = pdf_toolkit.text(str(p0), args.get("pages"))
            return {"ok": True, "summary": f"Đã đọc chữ từ {f0['name']}", "output_text": t}
        if op == "merge":
            stored, path, name, _ = _out(ctx, f"{stem}_merged.pdf", ".pdf", src)
            n = pdf_toolkit.merge([str(p) for _, p in files], path)
            return {"ok": True, "summary": f"Đã ghép {len(files)} tệp ({n} trang)", "output_text": f"Đã ghép {len(files)} tệp thành {n} trang.",
                    "artifacts": [ctx["register_artifact"](name, stored, source=src)]}
        if op in ("extract", "split"):
            if not args.get("pages"):
                return {"ok": False, "error": "Thiếu `pages` (vd: \"1-3,5\")."}
            stored, path, name, _ = _out(ctx, f"{stem}_pages.pdf", ".pdf", src)
            n = pdf_toolkit.extract(str(p0), args["pages"], path)
            return {"ok": True, "summary": f"Đã tách {n} trang", "output_text": f"Đã tách {n} trang ({args['pages']}).",
                    "artifacts": [ctx["register_artifact"](name, stored, source=src)]}
        if op == "rotate":
            stored, path, name, _ = _out(ctx, f"{stem}_rotated.pdf", ".pdf", src)
            n = pdf_toolkit.rotate(str(p0), args.get("degrees", 90), path, args.get("pages"))
            return {"ok": True, "summary": f"Đã xoay {n} trang", "output_text": f"Đã xoay {n} trang.",
                    "artifacts": [ctx["register_artifact"](name, stored, source=src)]}
        if op == "compress":
            stored, path, name, _ = _out(ctx, f"{stem}_compressed.pdf", ".pdf", src)
            before, after = pdf_toolkit.compress(str(p0), path)
            return {"ok": True, "summary": f"Nén {before // 1024} KB → {after // 1024} KB",
                    "output_text": f"Dung lượng {before} → {after} byte.", "artifacts": [ctx["register_artifact"](name, stored, source=src)]}
        if op in ("to_images", "images"):
            prefix = str(Path(_jobs.UPLOAD_DIR) / f"ws_out_{uuid.uuid4().hex[:10]}")
            out_files = pdf_toolkit.to_images(str(p0), prefix, args.get("pages"), args.get("dpi", 120))
            arts = [ctx["register_artifact"](f"{stem}_p{i + 1}.png", Path(f).name, source=src) for i, f in enumerate(out_files)]
            return {"ok": True, "summary": f"Đã xuất {len(arts)} ảnh", "output_text": f"Đã xuất {len(arts)} trang thành ảnh PNG.", "artifacts": arts}
    except pdf_toolkit.PdfError as e:
        return {"ok": False, "error": str(e)}
    return {"ok": False, "error": f"operation `{op}` không hợp lệ (info, text, merge, extract, rotate, compress, to_images)."}


def _tool_subtitle(args: dict, ctx: dict):
    target = str(args.get("format") or "srt").lower()
    if target not in ("srt", "vtt"):
        return {"ok": False, "error": "format phải là `srt` hoặc `vtt`."}
    text = str(args.get("text") or "")
    name = "subtitle"
    if not text:
        f, p = _file(ctx, args.get("file_id"))
        if not p:
            return {"ok": False, "error": "Cần `text` (nội dung SRT/VTT) hoặc `file_id` của tệp phụ đề."}
        text, name = p.read_text(encoding="utf-8-sig", errors="replace"), Path(f["name"]).stem
    try:
        out = subtitles.convert(text, target)
        if args.get("shift_seconds"):
            out = (subtitles.to_vtt if target == "vtt" else subtitles.to_srt)(
                subtitles.shift(subtitles.parse(out), float(args["shift_seconds"])))
    except (ValueError, TypeError) as e:
        return {"ok": False, "error": str(e)}
    stored, path, oname, _ = _out(ctx, f"{name}.{target}", f".{target}", "Subtitle (ZEROXAI)")
    Path(path).write_text(out, encoding="utf-8")
    return {"ok": True, "summary": f"Đã chuyển phụ đề sang {target.upper()}", "output_text": out[:4000],
            "artifacts": [ctx["register_artifact"](oname, stored, source="Subtitle (ZEROXAI)")]}


_RAG_DIR = Path(__file__).resolve().parent.parent / "data" / "doc_rag"


def _tool_doc_ask(args: dict, ctx: dict):
    """Hỏi đáp theo tài liệu: truy xuất đoạn liên quan (RAG) rồi nhờ LLM trả lời có trích dẫn; LLM lỗi thì trả các đoạn tìm được."""
    import hashlib

    from core import project_rag

    q = str(args.get("question") or ctx.get("prompt") or "").strip()
    if not q:
        return {"ok": False, "error": "Thiếu `question`."}
    ids = args.get("file_ids")
    ids = [str(i) for i in ids] if isinstance(ids, list) and ids else [args.get("file_id")]
    files = []
    for fid in ids[:10]:
        f, p = _file(ctx, fid)
        if not f or not p:
            return {"ok": False, "error": "Không tìm thấy tệp tài liệu. Tải lên qua /api/ai/upload rồi truyền file_id (nhiều tệp: file_ids)."}
        files.append({"id": f["id"], "name": f["name"], "stored_name": str(p)})  # đường dẫn tuyệt đối: os.path.join bỏ qua UPLOAD_DIR của project_rag
    pid = "d" + hashlib.sha1("|".join(sorted(f["id"] for f in files)).encode()).hexdigest()[:16]
    _RAG_DIR.mkdir(parents=True, exist_ok=True)
    hits = project_rag.search_project(str(_RAG_DIR), pid, files, q, top_k=int(args.get("top_k") or 5))
    if not hits or not any(h["text"].strip() for h in hits):
        return {"ok": False, "error": "Không trích được chữ từ tài liệu (tệp ảnh scan? hãy OCR trước)."}
    cites = [{"file": h["file_name"], "chunk": h["chunk_idx"] + 1, "score": h["score"]} for h in hits]
    ctx_txt = "\n\n".join(f"[{i + 1}] ({h['file_name']} · đoạn {h['chunk_idx'] + 1})\n{h['text']}" for i, h in enumerate(hits))
    if not args.get("retrieve_only"):
        try:
            from core import llm

            from core import config

            model = ctx.get("model") or config.get().get("models", {}).get("genreport")
            if model:
                ans = llm.chat(model, [
                    {"role": "system", "content": "Trả lời CHỈ dựa trên các đoạn tài liệu. Trích dẫn bằng [số]. Không có thông tin thì nói không tìm thấy trong tài liệu."},
                    {"role": "user", "content": f"Tài liệu:\n{ctx_txt}\n\nCâu hỏi: {q}"}], temperature=0.1, timeout=300, name="doc-ask")
                return {"ok": True, "summary": f"Trả lời từ {len(files)} tài liệu", "output_text": ans, "citations": cites}
        except Exception:
            pass
    return {"ok": True, "summary": f"Tìm thấy {len(hits)} đoạn liên quan (chưa có LLM trả lời)", "output_text": ctx_txt, "citations": cites}


TOOLS = {
    "doc.ask": {
        "module_id": "chat", "permission": None,
        "description": "Hỏi đáp theo tài liệu (PDF/DOCX/XLSX/TXT...): truy xuất đoạn liên quan và trả lời có trích dẫn.",
        "params": {"question": "câu hỏi", "file_id": "tệp", "file_ids": ["id1"], "top_k": "số đoạn (mặc định 5)", "retrieve_only": "true để chỉ lấy đoạn"},
        "handler": _tool_doc_ask,
    },
    "pdf.toolkit": {
        "module_id": "chat", "permission": None,
        "description": "Công cụ PDF: info, text, merge (ghép), extract/split (tách trang), rotate, compress (nén), to_images (xuất PNG).",
        "params": {"operation": "info|text|merge|extract|rotate|compress|to_images", "file_id": "tệp PDF", "file_ids": ["id1", "id2"],
                   "pages": "vd 1-3,5", "degrees": "90|180|270", "dpi": "50..200"},
        "handler": _tool_pdf,
    },
    "subtitle.convert": {
        "module_id": "whisper", "permission": None,
        "description": "Chuyển phụ đề SRT ⇄ VTT, có thể dịch mốc thời gian (shift_seconds).",
        "params": {"format": "srt|vtt", "text": "nội dung phụ đề", "file_id": "tệp .srt/.vtt", "shift_seconds": "số giây (âm/dương)"},
        "handler": _tool_subtitle,
    },
}
