"""Excel AI khai báo (không chạy mã tuỳ ý): info / preview / stats / query (lọc, sắp xếp, nhóm-tổng hợp) trên .xlsx/.csv bằng openpyxl."""

import csv
import statistics
import uuid
from pathlib import Path

from core import jobs as _jobs
from core.doc_tools import _file

MAX_ROWS = 200_000
_OPS = {"==": lambda a, b: a == b, "!=": lambda a, b: a != b, ">": lambda a, b: a > b, ">=": lambda a, b: a >= b,
        "<": lambda a, b: a < b, "<=": lambda a, b: a <= b, "contains": lambda a, b: str(b).lower() in str(a).lower()}


class ExcelError(ValueError):
    pass


def load(path: str, sheet=None):
    """-> (sheet_names, sheet, headers, rows[list[dict]])"""
    p = Path(path)
    if p.suffix.lower() == ".csv":
        with open(p, encoding="utf-8-sig", errors="replace", newline="") as f:
            data = list(csv.reader(f))[: MAX_ROWS + 1]
        names, sh = ["csv"], "csv"
    else:
        import openpyxl

        wb = openpyxl.load_workbook(p, data_only=True, read_only=True)
        names = wb.sheetnames
        sh = sheet if sheet in names else names[0]
        data = []
        for i, r in enumerate(wb[sh].iter_rows(values_only=True)):
            if i > MAX_ROWS:
                break
            data.append(list(r))
        wb.close()
    data = [r for r in data if any(c not in (None, "") for c in r)]
    if not data:
        raise ExcelError("Bảng trống.")
    headers = [str(h).strip() if h not in (None, "") else f"cột_{i + 1}" for i, h in enumerate(data[0])]
    rows = [{h: (r[i] if i < len(r) else None) for i, h in enumerate(headers)} for r in data[1:]]
    return names, sh, headers, rows


def _num(v):
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).replace(",", "").strip())
    except (ValueError, AttributeError):
        return None


def _col(headers, name):
    if name not in headers:
        raise ExcelError(f"Không có cột `{name}`. Các cột: {', '.join(headers)}")
    return name


def stats(rows, headers):
    out = {}
    for h in headers:
        vals = [v for v in (r[h] for r in rows) if v not in (None, "")]
        nums = [n for n in (_num(v) for v in vals) if n is not None]
        d = {"count": len(vals), "missing": len(rows) - len(vals)}
        if vals and len(nums) >= 0.8 * len(vals):
            d.update(type="number", sum=sum(nums), mean=statistics.fmean(nums), min=min(nums), max=max(nums),
                     median=statistics.median(nums))
        else:
            d.update(type="text", unique=len({str(v) for v in vals}))
        out[h] = d
    return out


def query(rows, headers, where=None, sort=None, group_by=None, agg=None, limit=None):
    for c in where or []:
        col, op, val = _col(headers, c.get("col")), c.get("op", "=="), c.get("value")
        if op not in _OPS:
            raise ExcelError(f"Toán tử `{op}` không hợp lệ ({', '.join(_OPS)}).")

        def keep(r, col=col, op=op, val=val):
            a = r[col]
            n, m = _num(a), _num(val)
            if op == "contains":
                return _OPS[op](a, val)
            if n is not None and m is not None:
                return _OPS[op](n, m)
            return _OPS[op](str(a), str(val)) if op in ("==", "!=") else False

        rows = [r for r in rows if keep(r)]
    out_headers = headers
    if group_by:
        gcols = [_col(headers, g) for g in ([group_by] if isinstance(group_by, str) else group_by)]
        aggs = agg or [{"col": gcols[0], "fn": "count"}]
        groups = {}
        for r in rows:
            groups.setdefault(tuple(r[g] for g in gcols), []).append(r)
        fns = {"sum": sum, "mean": statistics.fmean, "min": min, "max": max, "count": len, "median": statistics.median}
        res = []
        for k, rs in groups.items():
            row = dict(zip(gcols, k))
            for a in aggs:
                fn = a.get("fn", "sum")
                if fn not in fns:
                    raise ExcelError(f"fn `{fn}` không hợp lệ ({', '.join(fns)}).")
                c = _col(headers, a.get("col"))
                nums = [n for n in (_num(r[c]) for r in rs) if n is not None]
                row[f"{fn}({c})"] = len(rs) if fn == "count" else (fns[fn](nums) if nums else None)
            res.append(row)
        rows, out_headers = res, list(res[0].keys()) if res else gcols
    if sort:
        key = _col(out_headers, sort.get("col") if isinstance(sort, dict) else sort)
        desc = bool(isinstance(sort, dict) and sort.get("desc"))
        rows = sorted(rows, key=lambda r: (_num(r[key]) is None, _num(r[key]) if _num(r[key]) is not None else str(r[key])), reverse=desc)
    if limit:
        rows = rows[: int(limit)]
    return out_headers, rows


def _table_text(headers, rows, n=50):
    lines = [" | ".join(headers)] + [" | ".join("" if r[h] is None else str(r[h]) for h in headers) for r in rows[:n]]
    if len(rows) > n:
        lines.append(f"... (+{len(rows) - n} dòng)")
    return "\n".join(lines)


def _tool_excel(args: dict, ctx: dict):
    f, p = _file(ctx, args.get("file_id"))
    if not f or not p:
        return {"ok": False, "error": "Không tìm thấy tệp bảng tính. Tải .xlsx/.csv lên qua /api/ai/upload rồi truyền file_id."}
    if Path(f["name"]).suffix.lower() not in (".xlsx", ".xlsm", ".csv"):
        return {"ok": False, "error": f"`{f['name']}` không phải .xlsx/.csv."}
    op = str(args.get("operation") or "info").lower()
    try:
        names, sh, headers, rows = load(str(p), args.get("sheet"))
        if op == "info":
            return {"ok": True, "summary": f"{len(rows)} dòng × {len(headers)} cột", "sheets": names, "columns": headers,
                    "output_text": f"Sheet: {', '.join(names)} (đang đọc `{sh}`)\nCột: {', '.join(headers)}\nSố dòng: {len(rows)}"}
        if op == "preview":
            return {"ok": True, "summary": f"Xem {min(len(rows), 20)} dòng đầu", "output_text": _table_text(headers, rows, int(args.get("limit") or 20))}
        if op == "stats":
            s = stats(rows, headers)
            return {"ok": True, "summary": f"Thống kê {len(headers)} cột", "stats": s, "output_text": "\n".join(f"{k}: {v}" for k, v in s.items())}
        if op == "query":
            oh, orows = query(rows, headers, args.get("where"), args.get("sort"), args.get("group_by"), args.get("agg"), args.get("limit"))
            res = {"ok": True, "summary": f"{len(orows)} dòng kết quả", "columns": oh, "rows": orows[:500], "output_text": _table_text(oh, orows)}
            if args.get("export"):
                import openpyxl

                wb = openpyxl.Workbook()
                ws = wb.active
                ws.append(oh)
                for r in orows:
                    ws.append([r[h] for h in oh])
                stored = f"ws_out_{uuid.uuid4().hex[:10]}.xlsx"
                wb.save(str(Path(_jobs.UPLOAD_DIR) / stored))
                res["artifacts"] = [ctx["register_artifact"](f"{Path(f['name']).stem}_query.xlsx", stored, source="Excel AI (ZEROXAI)")]
            return res
    except ExcelError as e:
        return {"ok": False, "error": str(e)}
    return {"ok": False, "error": f"operation `{op}` không hợp lệ (info, preview, stats, query)."}


TOOLS = {
    "excel.analyze": {
        "module_id": "chat", "permission": None,
        "description": "Phân tích bảng tính .xlsx/.csv không cần viết mã: info, preview, stats, query (where/sort/group_by/agg/limit, export ra .xlsx).",
        "params": {"operation": "info|preview|stats|query", "file_id": "tệp", "sheet": "tên sheet",
                   "where": [{"col": "Cột", "op": "== != > >= < <= contains", "value": "giá trị"}],
                   "group_by": "cột hoặc [cột]", "agg": [{"col": "Cột", "fn": "sum|mean|min|max|count|median"}],
                   "sort": {"col": "Cột", "desc": True}, "limit": "số dòng", "export": "true để xuất .xlsx"},
        "handler": _tool_excel,
    },
}
