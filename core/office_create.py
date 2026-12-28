"""Tạo tài liệu Word (.docx) và bảng tính Excel (.xlsx) từ nội dung/bảng markdown (tách khỏi tool_registry.py)."""

import csv
import io
import re
import uuid
from pathlib import Path


def _upload_dir():
    from core import (
        tool_registry,  # nạp muộn (tránh import vòng); giữ một nguồn UPLOAD_DIR duy nhất với registry
    )

    return tool_registry.UPLOAD_DIR


def _resolve_text_from_ctx(ctx, explicit_val=None):
    from core.tool_registry import _resolve_text_from_ctx as impl  # nạp muộn: tránh import vòng

    return impl(ctx, explicit_val)


def _add_formatted_runs(paragraph, text: str):
    """Render **bold** spans cleanly inside a Word paragraph."""
    parts = re.split(r"(\*\*[^*]+\*\*)", text)
    for part in parts:
        if part.startswith("**") and part.endswith("**") and len(part) > 4:
            run = paragraph.add_run(part[2:-2])
            run.bold = True
        elif part:
            paragraph.add_run(part)


def _parse_markdown_tables(text: str) -> list[tuple[list[str], list[list[str]]]]:
    """Extract all Markdown pipe tables `(headers, rows)` from `text`."""
    tables = []
    lines = (text or "").replace("\r\n", "\n").split("\n")
    buf = []
    for ln in lines + [""]:
        s = ln.strip()
        if s.startswith("|") and s.endswith("|") and s.count("|") >= 2:
            buf.append(s)
        else:
            if len(buf) >= 2:
                parsed_rows = []
                for idx, row_line in enumerate(buf):
                    cells = [c.strip().replace("**", "") for c in row_line.strip("|").split("|")]
                    if idx == 1 and all(re.match(r"^:?-{2,}:?$", c or "---") for c in cells):
                        continue
                    parsed_rows.append(cells)
                if len(parsed_rows) >= 2:
                    tables.append((parsed_rows[0], parsed_rows[1:]))
            buf = []
    return tables


# ── Tool 5: Create Formatted Word Document (.docx) ────────────
def _tool_create_word(args: dict, ctx: dict):
    import docx

    title = str(args.get("title") or "Báo cáo ZEROXAI").strip()[:120]
    body = _resolve_text_from_ctx(ctx, args.get("content"))
    if not body:
        return {"ok": False, "error": "Không có nội dung để xuất file Word."}

    doc = docx.Document()
    doc.add_heading(title, level=0)
    raw_lines = body.replace("\r\n", "\n").split("\n")
    idx = 0
    while idx < len(raw_lines):
        line = raw_lines[idx].strip()
        if not line:
            idx += 1
            continue
        # Render Markdown table block into a real Word table
        if line.startswith("|") and line.endswith("|") and line.count("|") >= 2:
            tbl_block = []
            while idx < len(raw_lines):
                cur = raw_lines[idx].strip()
                if cur.startswith("|") and cur.endswith("|") and cur.count("|") >= 2:
                    tbl_block.append(cur)
                    idx += 1
                else:
                    break
            parsed = _parse_markdown_tables("\n".join(tbl_block))
            if parsed:
                hdr, trows = parsed[0]
                ncols = max(len(hdr), max((len(r) for r in trows), default=0))
                if ncols > 0:
                    wt = doc.add_table(rows=1, cols=ncols)
                    for ci, htxt in enumerate(hdr[:ncols]):
                        run = wt.rows[0].cells[ci].paragraphs[0].add_run(htxt)
                        run.bold = True
                    for rvals in trows:
                        row_cells = wt.add_row().cells
                        for ci, val in enumerate(rvals[:ncols]):
                            row_cells[ci].text = str(val)
                    continue
            for fallback_ln in tbl_block:
                _add_formatted_runs(doc.add_paragraph(), fallback_ln)
            continue

        if line.startswith("### "):
            doc.add_heading(line[4:].strip().replace("**", ""), level=3)
        elif line.startswith("## "):
            doc.add_heading(line[3:].strip().replace("**", ""), level=2)
        elif line.startswith("# "):
            doc.add_heading(line[2:].strip().replace("**", ""), level=1)
        elif line.startswith(("- ", "* ", "• ")):
            p = doc.add_paragraph(style="List Bullet")
            _add_formatted_runs(p, line[2:].strip())
        else:
            p = doc.add_paragraph()
            _add_formatted_runs(p, line)
        idx += 1

    fid = uuid.uuid4().hex[:10]
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", title)[:40].strip("_") or "report"
    out_stored = f"ws_out_{fid}.docx"
    out_name = f"{slug}.docx"
    doc.save(str(Path(_upload_dir()) / out_stored))
    art = ctx["register_artifact"](out_name, out_stored, source="Document Studio (ZEROXAI)")
    return {
        "ok": True,
        "summary": f"Đã tạo tài liệu Word: {out_name}",
        "output_text": f"Đã xuất tệp Word **{out_name}** thành công.",
        "artifacts": [art],
        "suggested_tool": {"id": "genreport", "name": "Báo Cáo Tiến Độ (GenReport)", "route": "/genreport"},
    }


def _coerce_excel_cell(val):
    if isinstance(val, (int, float)):
        return val
    s = str(val if val is not None else "").strip()
    if re.fullmatch(r"-?\d{1,3}(?:,\d{3})+(?:\.\d+)?", s):
        try:
            num = float(s.replace(",", ""))
            return int(num) if num.is_integer() else num
        except ValueError:
            return s
    if re.fullmatch(r"-?\d+(?:\.\d+)?", s) and not (len(s) > 1 and s.startswith("0") and "." not in s):
        try:
            num = float(s)
            return int(num) if num.is_integer() else num
        except ValueError:
            return s
    return s


def _auto_extract_table_for_excel(source_text: str, model: str | None) -> tuple[list, list]:
    """Automatically extract `(headers, rows)` from Markdown tables, JSON, CSV, or unstructured text via LLM."""
    txt = (source_text or "").strip()
    if not txt:
        return [], []

    # 1. Markdown pipe table
    md_tables = _parse_markdown_tables(txt)
    if md_tables:
        # Pick table with most rows
        best_hdr, best_rows = max(md_tables, key=lambda t: len(t[1]))
        return best_hdr, best_rows

    # 2. JSON list of dicts or {"headers": ..., "rows": ...}
    try:
        from core import llm

        parsed = llm.parse_json_loose(txt)
        if isinstance(parsed, dict) and (parsed.get("headers") or parsed.get("rows")):
            return list(parsed.get("headers") or []), list(parsed.get("rows") or [])
        if isinstance(parsed, list) and parsed and isinstance(parsed[0], dict):
            hdr = list(parsed[0].keys())
            return hdr, [[row.get(h, "") for h in hdr] for row in parsed if isinstance(row, dict)]
    except Exception:
        pass

    # 3. Multi-line CSV
    non_empty = [ln for ln in txt.splitlines() if ln.strip()]
    if len(non_empty) >= 2 and all("," in ln for ln in non_empty[:3]):
        try:
            reader = list(csv.reader(io.StringIO("\n".join(non_empty))))
            if len(reader) >= 2 and len(reader[0]) >= 2:
                return reader[0], reader[1:]
        except Exception:
            pass

    # 4. LLM structured table extraction from unstructured invoice / document / research text
    if model:
        try:
            from core import llm

            use_m = llm.resolve_model(model)
            extracted = llm.chat_json(
                use_m,
                [
                    {
                        "role": "system",
                        "content": (
                            "Trích xuất dữ liệu quan trọng nhất từ văn bản sau thành bảng Excel chuẩn. "
                            'Trả về DUY NHẤT JSON dạng: {"headers": ["Cột 1", "Cột 2", ...], "rows": [["gt1", "gt2", ...]]}.'
                        ),
                    },
                    {"role": "user", "content": txt[:8000]},
                ],
                temperature=0.1,
                timeout=90,
                name="zeroxai-excel-extract",
            )
            if isinstance(extracted, dict):
                return list(extracted.get("headers") or []), list(extracted.get("rows") or [])
        except Exception:
            pass

    # 5. Clean key-value fallback ("Key: Value" lines)
    kv_rows = []
    for ln in non_empty:
        clean_ln = ln.lstrip("-*•0123456789. ").strip()
        if ":" in clean_ln:
            k, v = clean_ln.split(":", 1)
            if k.strip() and v.strip():
                kv_rows.append([k.strip().replace("**", ""), v.strip().replace("**", "")])
    if kv_rows:
        return ["Hạng mục", "Giá trị / Nội dung"], kv_rows
    return [], []


# ── Tool 6: Create Formatted Excel Workbook (.xlsx) ───────────
def _tool_create_excel(args: dict, ctx: dict):
    import openpyxl
    from openpyxl.styles import Font, PatternFill

    title = str(args.get("title") or "Bang_du_lieu").strip()[:80]
    headers = args.get("headers") or []
    rows = args.get("rows") or []
    if not headers and not rows:
        src_txt = _resolve_text_from_ctx(ctx, args.get("content") or args.get("source_text"))
        headers, rows = _auto_extract_table_for_excel(src_txt, ctx.get("model"))
    if not headers and not rows:
        return {"ok": False, "error": "Thiếu dữ liệu cột/dòng để tạo bảng tính Excel."}

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = re.sub(r"[\[\]:*?/\\]", "", title)[:30] or "Sheet1"

    header_fill = PatternFill(start_color="2463EB", end_color="2463EB", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")

    if headers:
        ws.append([str(h) for h in headers])
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font

    for r in rows:
        if isinstance(r, list):
            ws.append([_coerce_excel_cell(c) for c in r])
        elif isinstance(r, dict) and headers:
            ws.append([_coerce_excel_cell(r.get(h, "")) for h in headers])

    for col in ws.columns:
        max_len = max((len(str(c.value or "")) for c in col), default=10)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 12), 48)

    fid = uuid.uuid4().hex[:10]
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", title)[:40].strip("_") or "spreadsheet"
    out_stored = f"ws_out_{fid}.xlsx"
    out_name = f"{slug}.xlsx"
    wb.save(str(Path(_upload_dir()) / out_stored))
    art = ctx["register_artifact"](out_name, out_stored, source="Excel Studio (ZEROXAI)")
    return {
        "ok": True,
        "summary": f"Đã xuất bảng tính Excel: {out_name} ({len(rows)} dòng)",
        "output_text": f"Đã tạo bảng tính Excel **{out_name}** ({len(rows)} dòng).",
        "artifacts": [art],
    }
