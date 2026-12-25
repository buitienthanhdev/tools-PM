"""Phân tích dữ liệu Excel/CSV bằng lời: đọc cấu trúc bảng → AI viết mã pandas → chạy trong hộp cát → số liệu đúng,
biểu đồ PNG và tệp Excel kết quả. Mỗi lần chạy thành công được lưu thành "bảng phân tích" để mở lại / chạy lại trên số liệu mới
(không cần AI: chạy lại đúng đoạn mã cũ trên phiên bản tệp mới nhất cùng tên).

Cách đọc bảng (dò dòng tiêu đề, bỏ dòng tổng cộng, đổi chuỗi số kiểu Việt Nam "1.234.567" thành số) nằm trong LOADER — cùng một
đoạn mã chạy ở máy chủ (để mô tả bảng cho AI) và trong hộp cát (để mã của AI thấy đúng cái bảng đã mô tả)."""

import json
import os
import re
import shutil
import tempfile
import threading
import time
import uuid
from pathlib import Path

from core import llm, py_sandbox
from core.jobs import UPLOAD_DIR

DATA_EXTS = (".xlsx", ".xlsm", ".xls", ".csv", ".tsv")
MAX_FILES = 3
MAX_SHEETS = 6
MAX_BYTES = 25 * 1024 * 1024
MAX_FIX = 2  # số lần AI tự sửa mã khi chạy lỗi
MAX_SAVED = 30
RUN_TIMEOUT = 60
_lock = threading.Lock()

# Chạy được cả ở máy chủ lẫn trong hộp cát: chỉ pandas/numpy/re, không đọc gì ngoài tệp được trao.
LOADER = r'''
import re as _re
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker
plt.rcParams.update({"figure.figsize": (8, 4.5), "figure.dpi": 110, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.grid": True, "grid.alpha": 0.3, "font.family": "DejaVu Sans"})
pd.set_option("display.width", 160)
pd.set_option("display.max_columns", 30)
pd.set_option("display.max_rows", 80)


def fmt(v, nd=2):
    """Số kiểu Việt Nam: 1.234.567 · 12,5 (dùng khi print kết quả)."""
    try:
        v = float(v)
    except (TypeError, ValueError):
        return str(v)
    if v != v:
        return "—"
    s = f"{v:,.{nd}f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return s.rstrip("0").rstrip(",") if "," in s else s


pd.set_option("display.float_format", fmt)
VN_FMT = matplotlib.ticker.FuncFormatter(lambda v, _p: fmt(v, 1))  # trục số kiểu VN: ax.yaxis.set_major_formatter(VN_FMT)

_ZX_NUM_VN = _re.compile(r"-?\d{1,3}(?:\.\d{3})+(?:,\d+)?")
_ZX_NUM_EN = _re.compile(r"-?\d{1,3}(?:,\d{3})+(?:\.\d+)?")
_ZX_NUM_DEC = _re.compile(r"-?\d+(?:[.,]\d+)?")
_ZX_TOTAL = _re.compile(r"^\s*(tổng|cộng|tong cong|total|grand total)", _re.I)


def _zx_num(v):
    """Ô số hoặc chuỗi số kiểu VN ("1.234.567", "1,5", "12%", "(1.000)", "5.000 đ") → float; không phải số → NaN."""
    if v is None or isinstance(v, bool):
        return np.nan
    if isinstance(v, (int, float, np.integer, np.floating)):
        return float(v)
    s = str(v).strip().lower()
    if not s:
        return np.nan
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()").replace("\u00a0", "").replace(" ", "")
    s = _re.sub(r"(vnđ|vnd|đồng|đ|₫|usd|\$)$", "", s)
    pct = s.endswith("%")
    s = s.rstrip("%")
    if _ZX_NUM_VN.fullmatch(s):
        s = s.replace(".", "").replace(",", ".")
    elif _ZX_NUM_EN.fullmatch(s):
        s = s.replace(",", "")
    elif _ZX_NUM_DEC.fullmatch(s):
        s = s.replace(",", ".")
    else:
        return np.nan
    x = float(s)
    x = -x if neg else x
    return x / 100 if pct else x


def _zx_table(raw):
    raw = raw.dropna(how="all").dropna(axis=1, how="all")
    if raw.empty:
        return raw.reset_index(drop=True)
    lim = min(len(raw), 15)
    widest = int(raw.head(lim).notna().sum(axis=1).max())
    hdr_i = 0
    for i in range(lim):  # dòng tiêu đề: dòng đầu tiên đủ rộng và phần lớn là chữ (bỏ qua tên bảng, ngày lập… ở trên)
        vals = raw.iloc[i].dropna()
        if len(vals) >= max(2, 0.6 * widest) and sum(isinstance(v, str) for v in vals) >= 0.6 * len(vals):
            hdr_i = i
            break
    cols, seen = [], {}
    for j, v in enumerate(raw.iloc[hdr_i]):
        name = " ".join(str(v).split()) if v is not None and str(v).strip() and str(v) != "nan" else f"Cột {j + 1}"
        seen[name] = seen.get(name, 0) + 1
        cols.append(name if seen[name] == 1 else f"{name} ({seen[name]})")
    df = raw.iloc[hdr_i + 1:].copy()
    df.columns = cols
    df = df.dropna(how="all").reset_index(drop=True)
    dropped = 0
    while len(df):  # dòng "Tổng cộng" ở cuối bảng: bỏ, kẻo cộng hai lần
        first = next((x for x in df.iloc[-1] if isinstance(x, str) and x.strip()), "")
        if not _ZX_TOTAL.match(first):
            break
        df = df.iloc[:-1]
        dropped += 1
    for c in df.columns:
        col = df[c]
        if col.dtype != object:
            continue
        nn = int(col.notna().sum())
        if not nn:
            continue
        num = col.map(_zx_num)
        if int(num.notna().sum()) >= 0.85 * nn:
            df[c] = num
            continue
        if col.map(lambda x: hasattr(x, "year")).sum() >= 0.85 * nn:
            df[c] = pd.to_datetime(col, errors="coerce")
            continue
        if col.map(lambda x: isinstance(x, str) and bool(_re.fullmatch(r"\d{1,2}[/-]\d{1,2}[/-]\d{2,4}", x.strip()))).sum() >= 0.85 * nn:
            df[c] = pd.to_datetime(col, errors="coerce", dayfirst=True)
    df.attrs["header_row"] = int(raw.index[hdr_i]) if isinstance(raw.index[hdr_i], (int, np.integer)) else hdr_i
    df.attrs["dropped_totals"] = dropped
    return df.reset_index(drop=True)


def _zx_load(path, sheet=0):
    if path.lower().endswith((".csv", ".tsv", ".txt")):
        raw = None
        for enc in ("utf-8-sig", "cp1258", "latin-1"):
            try:
                raw = pd.read_csv(path, header=None, sep=None, engine="python", encoding=enc, dtype=object)
                break
            except UnicodeDecodeError:
                continue
    else:
        raw = pd.read_excel(path, sheet_name=sheet, header=None)
    return _zx_table(raw)
'''

CODE_PROMPT = """Bạn là chuyên viên phân tích dữ liệu của ZEROXAI. Viết mã Python (pandas) trả lời đúng yêu cầu của người dùng.
DỮ LIỆU ĐÃ NẠP SẴN (không đọc tệp nào khác):
{profile}
Đã import sẵn: pd, np, plt (matplotlib); hàm fmt(v) viết số kiểu Việt Nam (1.234.567), VN_FMT để định dạng trục số. KHÔNG import os/sys/subprocess, KHÔNG đọc/ghi tệp ngoài các tệp kết quả bên dưới.
QUY TẮC:
1. print() MỌI con số trả lời yêu cầu, kèm nhãn tiếng Việt rõ ràng (vd: print(f"Tổng doanh thu: {{fmt(v)}}")); bảng thì print(bang.to_string()).
2. Dùng đúng tên cột như mô tả (có dấu, phân biệt hoa thường). Lọc bỏ ô trống trước khi tính nếu cần.
3. Nên có 1–2 biểu đồ minh hoạ phù hợp (tối đa 3): mỗi biểu đồ plt.figure() riêng, tiêu đề + nhãn trục tiếng Việt,
   trục tiền dùng plt.gca().yaxis.set_major_formatter(VN_FMT); plt.savefig("bieu_do_1.png", bbox_inches="tight"); plt.close().
   Nhiều nhóm thì chỉ vẽ top 15.
4. Luôn ghi các bảng kết quả chính ra Excel: with pd.ExcelWriter("ket_qua.xlsx") as w: bang.to_excel(w, sheet_name="Ket qua")
   (tên sheet ≤ 31 ký tự, không dấu / \\ ? * [ ]).
5. Không bịa số; câu hỏi không làm được với dữ liệu này thì print("Không làm được: <lý do>").
Chỉ trả JSON: {{"tieu_de": "tiêu đề ngắn của phân tích", "code": "mã python"}}"""

FIX_PROMPT = """Mã phân tích của bạn chạy LỖI. Sửa lại cho chạy được, giữ đúng mục tiêu và các quy tắc ban đầu.
Lỗi (traceback rút gọn):
{err}
Chỉ trả JSON: {{"tieu_de": "...", "code": "mã python đã sửa (toàn bộ)"}}"""

_ns_cache = {}


def _loader_ns():
    """Nạp LOADER một lần ở máy chủ (để mô tả bảng bằng chính hàm đọc mà hộp cát dùng)."""
    if "ns" not in _ns_cache:
        ns = {}
        exec(compile(LOADER, "zx_loader", "exec"), ns)  # noqa: S102 — mã của chính chúng ta, không phải mã người dùng
        _ns_cache["ns"] = ns
    return _ns_cache["ns"]


def is_data_file(f) -> bool:
    return bool(f) and str(f.get("name") or "").lower().endswith(DATA_EXTS)


def find_files(ctx, file_id=None) -> list:
    """Tệp dữ liệu cần phân tích: tệp chỉ định → tệp đính kèm → tệp trong kho được nhắc tên trong câu."""
    from core import tool_registry

    out = []
    if file_id:
        f = tool_registry._resolve_file_from_ctx(ctx, file_id, kind=None)
        if is_data_file(f):
            out.append(f)
    for a in ctx.get("attachments") or []:
        f = tool_registry._resolve_file_from_ctx(ctx, a.get("id"), kind=None)
        if is_data_file(f) and f not in out:
            out.append(f)
    if not out:
        out = mentioned_files(ctx.get("prompt") or "", ctx.get("all_files") or [])
    return out[:MAX_FILES]


def mentioned_files(prompt: str, all_files: list) -> list:
    p = (prompt or "").lower()
    hits = []
    for f in all_files:
        if not is_data_file(f):
            continue
        name = str(f.get("name") or "").lower()
        stem = name.rsplit(".", 1)[0]
        if name in p or (len(stem) >= 5 and stem in p):
            if all(h.get("name") != f.get("name") for h in hits):  # cùng tên: lấy bản mới nhất (files.json mới trước)
                hits.append(f)
    return hits


def _path(f) -> Path:
    return Path(UPLOAD_DIR) / str(f.get("stored_name") or "")


def _safe_name(name: str, used: set) -> str:
    base = re.sub(r"[^\w.\-]+", "_", os.path.basename(name), flags=re.U).strip("_") or "du_lieu"
    out, i = base, 2
    while out.lower() in used:
        stem, ext = os.path.splitext(base)
        out, i = f"{stem}_{i}{ext}", i + 1
    used.add(out.lower())
    return out


def _fmt(v) -> str:
    try:
        if float(v).is_integer():
            return f"{float(v):,.0f}".replace(",", ".")
        return f"{float(v):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    except (TypeError, ValueError):
        return str(v)


def _describe_col(name, s) -> str:
    import pandas as pd

    nn = int(s.notna().sum())
    miss = len(s) - nn
    tail = f", trống {miss}" if miss else ""
    if pd.api.types.is_numeric_dtype(s) and nn:
        return f'- "{name}" (số: nhỏ nhất {_fmt(s.min())} · lớn nhất {_fmt(s.max())} · tổng {_fmt(s.sum())}{tail})'
    if pd.api.types.is_datetime64_any_dtype(s) and nn:
        return f'- "{name}" (ngày: {s.min():%d/%m/%Y} → {s.max():%d/%m/%Y}{tail})'
    vals = s.dropna().astype(str)
    uniq = vals.unique()
    if len(uniq) <= 12:
        return f'- "{name}" (chữ, {len(uniq)} giá trị: {", ".join(u[:30] for u in uniq[:12])}{tail})'
    return f'- "{name}" (chữ, {len(uniq)} giá trị khác nhau, vd: {", ".join(u[:30] for u in uniq[:4])}{tail})'


def profile(files: list, workdir: str):
    """Chép tệp vào workdir, đọc từng sheet bằng LOADER. -> (mô tả cho AI, mã nạp dữ liệu, tóm tắt ngắn, danh sách bảng)."""
    import pandas as pd

    ns = _loader_ns()
    used, tables, loads, lines = set(), [], [], []
    for f in files:
        src = _path(f)
        if not src.is_file():
            continue
        if src.stat().st_size > MAX_BYTES:
            raise ValueError(f"Tệp {f.get('name')} lớn quá 25 MB.")
        local = _safe_name(f.get("name") or src.name, used)
        shutil.copy2(src, Path(workdir) / local)
        sheets = [None]
        if not local.lower().endswith((".csv", ".tsv")):
            with pd.ExcelFile(Path(workdir) / local) as xf:  # đóng tệp ngay (Windows không xoá được thư mục tạm khi còn mở)
                sheets = xf.sheet_names[:MAX_SHEETS]
        for sh in sheets:
            df = ns["_zx_load"](str(Path(workdir) / local), sh if sh is not None else 0)
            if df.empty or len(df.columns) < 1:
                continue
            tables.append({"file": local, "orig": f.get("name"), "sheet": sh, "df": df})
    if not tables:
        raise ValueError("Không đọc được bảng dữ liệu nào (tệp trống hoặc không phải bảng).")
    main = max(tables, key=lambda t: len(t["df"]) * max(1, len(t["df"].columns)))
    for i, t in enumerate(tables):
        var = "df" if t is main else f"df{i + 1}"
        t["var"] = var
        sheet_arg = repr(t["sheet"]) if t["sheet"] is not None else "0"
        loads.append(f"{var} = _zx_load({t['file']!r}, {sheet_arg})")
        df = t["df"]
        where = f'tệp "{t["orig"]}"' + (f', sheet "{t["sheet"]}"' if t["sheet"] is not None else "")
        notes = []
        if df.attrs.get("header_row"):
            notes.append(f"tiêu đề cột ở dòng {df.attrs['header_row'] + 1}")
        if df.attrs.get("dropped_totals"):
            notes.append(f"đã bỏ {df.attrs['dropped_totals']} dòng tổng cộng ở cuối")
        lines.append(f"Biến `{var}` = {where}: {_fmt(len(df))} dòng × {len(df.columns)} cột" + (f" ({'; '.join(notes)})" if notes else ""))
        lines.extend(_describe_col(c, df[c]) for c in list(df.columns)[:40])
        if len(df.columns) > 40:
            lines.append(f"- … và {len(df.columns) - 40} cột nữa")
        lines.append("5 dòng đầu:\n" + df.head(5).to_string(max_colwidth=28)[:2500])
    others = [t for t in tables if t is not main]
    short = f'{main["orig"]}' + (f' · sheet {main["sheet"]}' if main["sheet"] is not None else "") \
        + f': {_fmt(len(main["df"]))} dòng × {len(main["df"].columns)} cột' \
        + (f" (+{len(others)} bảng khác)" if others else "")
    return "\n".join(lines), "\n".join(loads), short, tables


def _clean_code(code: str) -> str:
    code = str(code or "").strip()
    m = re.search(r"```(?:python|py)?\s*(.*?)```", code, flags=re.S | re.I)
    if m:
        code = m.group(1).strip()
    # mô hình hay tự đọc lại tệp / import lại: bỏ dòng đọc tệp đầu vào (dữ liệu đã có trong biến)
    return "\n".join(ln for ln in code.splitlines() if not re.match(r"\s*(df\d*)\s*=\s*pd\.read_(excel|csv)\(", ln))


def _err_tail(stderr: str) -> str:
    lines = [ln for ln in (stderr or "").strip().splitlines() if "py_sandbox_runner" not in ln and "/runner.py" not in ln]
    return "\n".join(lines[-14:])[-1500:]


def _write_code(model, question, profile_txt, history_msgs=None, err=None):
    msgs = [{"role": "system", "content": CODE_PROMPT.format(profile=profile_txt)},
            {"role": "user", "content": question}]
    if history_msgs:
        msgs += history_msgs
    if err:
        msgs.append({"role": "user", "content": FIX_PROMPT.format(err=err)})
    out = llm.chat_json(model, msgs, temperature=0.1, num_predict=2400, timeout=150, name="zeroxai-data-code", retries=1)
    if not isinstance(out, dict):
        return "", ""
    return _clean_code(out.get("code")), str(out.get("tieu_de") or "").strip()[:80]


def _execute(workdir: str, loads: str, code: str):
    script = Path(workdir) / "run.py"
    script.write_text(LOADER + "\n" + loads + "\n# ---- mã phân tích ----\n" + code + "\n", encoding="utf-8")
    for f in Path(workdir).glob("*.png"):
        f.unlink()
    for name in ("ket_qua.xlsx",):
        (Path(workdir) / name).unlink(missing_ok=True)
    return py_sandbox.run_script(str(script), workdir, timeout=RUN_TIMEOUT)


def _collect(workdir: str, inputs: set, prefix: str, register):
    arts = []
    files = sorted(p for p in Path(workdir).iterdir() if p.is_file() and p.name not in inputs and p.name != "run.py"
                   and p.suffix.lower() in (".png", ".xlsx", ".csv"))
    for p in files[:6]:
        stored = f"ws_out_{uuid.uuid4().hex[:10]}{p.suffix.lower()}"
        shutil.copy2(p, Path(UPLOAD_DIR) / stored)
        arts.append(register(f"{prefix}_{p.name}", stored, source="Phân tích dữ liệu (ZEROXAI)"))
    return [a for a in arts if a]


def analyze(ctx: dict, question: str, file_id=None) -> dict:
    """Chạy trọn một lượt phân tích, báo tiến độ qua ctx["emit"]. Trả kết quả dạng tool."""
    emit = ctx.get("emit") or (lambda *_a: None)
    files = find_files(ctx, file_id)
    if not files:
        return {"ok": False, "error": "Chưa có tệp Excel/CSV để phân tích. Hãy đính kèm tệp (.xlsx, .xls, .csv) rồi hỏi lại."}
    model = llm.resolve_model(ctx.get("model"))
    if not model:
        return {"ok": False, "error": "Chưa có model AI nào để viết mã phân tích."}
    with tempfile.TemporaryDirectory(prefix="zx_data_") as wd:
        emit("step", {"phase": "data", "label": f"Đọc dữ liệu {', '.join(f['name'] for f in files)}"})
        try:
            prof, loads, short, tables = profile(files, wd)
        except Exception as e:
            return {"ok": False, "error": f"Không đọc được dữ liệu: {str(e)[:200]}"}
        inputs = {t["file"] for t in tables}
        emit("step_done", {"label": f"Đã đọc {short}"})
        emit("step", {"phase": "data", "label": "Viết mã phân tích (pandas)"})
        code, title = _write_code(model, question, prof)
        if not code:
            return {"ok": False, "error": "AI chưa viết được mã phân tích, hãy hỏi cụ thể hơn (cột nào, tính gì)."}
        convo = []
        proc, fixes = None, 0
        while True:
            emit("step_detail", {"kind": "code", "text": code[:4000]})
            if not py_sandbox._is_python_code_safe(code):
                err = "Mã dùng lệnh bị cấm trong hộp cát (import os/sys/subprocess, eval, exec, đọc tệp ngoài)."
            else:
                emit("step", {"phase": "data", "label": "Chạy mã trong hộp cát an toàn" + (f" (lần {fixes + 1})" if fixes else "")})
                try:
                    proc = _execute(wd, loads, code)
                    err = None if proc.returncode == 0 else _err_tail(proc.stderr or proc.stdout)
                except TimeoutError:
                    proc, err = None, f"Chạy quá {RUN_TIMEOUT} giây (vòng lặp quá nặng?). Hãy dùng phép tính vector của pandas."
                if not err and not (proc.stdout or "").strip():
                    err = "Mã chạy xong nhưng không print() kết quả nào. Hãy print các con số trả lời yêu cầu."
            if not err:
                break
            if fixes >= MAX_FIX:
                return {"ok": False, "error": f"Mã phân tích vẫn lỗi sau {MAX_FIX} lần tự sửa:\n{err[-600:]}",
                        "output_text": f"Mã cuối cùng:\n```python\n{code}\n```"}
            fixes += 1
            emit("step", {"phase": "data", "label": f"Mã lỗi: {err.splitlines()[-1][:110]} — AI đang tự sửa ({fixes}/{MAX_FIX})"})
            convo += [{"role": "assistant", "content": json.dumps({"tieu_de": title, "code": code}, ensure_ascii=False)}]
            new_code, new_title = _write_code(model, question, prof, convo, err)
            if not new_code:
                return {"ok": False, "error": f"Mã phân tích lỗi và AI không sửa được:\n{err[-600:]}"}
            convo.append({"role": "user", "content": FIX_PROMPT.format(err=err)})
            code, title = new_code, new_title or title

        stdout = (proc.stdout or "").strip()
        emit("step_detail", {"kind": "output", "text": stdout[:2000]})
        prefix = re.sub(r"\W+", "_", Path(tables[0]["orig"] or "du_lieu").stem, flags=re.U).strip("_")[:30] or "du_lieu"
        arts = _collect(wd, inputs, prefix, ctx["register_artifact"])
    n_img = sum(1 for a in arts if str(a.get("name", "")).lower().endswith(".png"))
    n_xl = len(arts) - n_img
    title = title or question[:60]
    emit("step_done", {"label": f"Chạy xong: {n_img} biểu đồ, {n_xl} tệp kết quả" + (f" (đã tự sửa mã {fixes} lần)" if fixes else "")})
    saved = save(ctx.get("user_dir"), {
        "title": title, "question": question[:500], "code": code, "loads": loads,
        "files": [{"id": f.get("id"), "name": f.get("name")} for f in files],
        "run": {"ts": time.time(), "stdout": stdout[:6000], "artifacts": _slim(arts), "short": short},
    })
    out = (f"[Phân tích dữ liệu: {title} — {short}. Số liệu dưới đây do Python tính trực tiếp trên tệp, chính xác]\n"
           f"{stdout[:6000]}\n"
           + (f"[Tệp kết quả đã tạo: {', '.join(a['name'] for a in arts)}]" if arts else ""))
    return {"ok": True, "summary": f"Phân tích {short}: {n_img} biểu đồ, {n_xl} tệp" + (f", tự sửa mã {fixes} lần" if fixes else ""),
            "output_text": out, "artifacts": arts, "analysis": {"id": saved.get("id") if saved else None, "title": title, "code": code}}


def _slim(arts):
    return [{k: a.get(k) for k in ("id", "name", "url", "kind", "stored_name")} for a in arts]


# ── Bảng phân tích đã lưu ("dashboard" xem lại / chạy lại) ──
def _store(user_dir) -> Path:
    return Path(user_dir) / "analyses.json"


def load(user_dir) -> list:
    try:
        return json.loads(_store(user_dir).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []


def _write(user_dir, items):
    p = _store(user_dir)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(items[:MAX_SAVED], ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, p)


def save(user_dir, rec):
    if not user_dir:
        return None
    rec = {"id": uuid.uuid4().hex[:10], "created": time.time(), **{k: v for k, v in rec.items() if k != "run"},
           "runs": [rec["run"]]}
    with _lock:
        items = load(user_dir)
        items.insert(0, rec)
        _write(user_dir, items)
    return rec


def delete(user_dir, aid) -> bool:
    with _lock:
        items = load(user_dir)
        keep = [a for a in items if a.get("id") != aid]
        if len(keep) == len(items):
            return False
        _write(user_dir, keep)
    return True


def rerun(user_dir, aid, all_files, register) -> dict:
    """Chạy lại đúng mã đã lưu trên bản mới nhất của các tệp cùng tên (không gọi AI → nhanh, cùng cách tính)."""
    items = load(user_dir)
    rec = next((a for a in items if a.get("id") == aid), None)
    if not rec:
        return {"ok": False, "error": "Không tìm thấy bảng phân tích này."}
    files = []
    for want in rec.get("files") or []:
        f = next((x for x in all_files if x.get("name") == want.get("name") and is_data_file(x)), None)  # files.json: mới trước
        f = f or next((x for x in all_files if x.get("id") == want.get("id")), None)
        if not f or not _path(f).is_file():
            return {"ok": False, "error": f"Tệp {want.get('name')} không còn trong kho, hãy tải lên lại."}
        files.append(f)
    with tempfile.TemporaryDirectory(prefix="zx_data_") as wd:
        try:
            _prof, loads, short, tables = profile(files, wd)
        except Exception as e:
            return {"ok": False, "error": f"Không đọc được dữ liệu: {str(e)[:200]}"}
        if loads != rec.get("loads"):
            return {"ok": False, "error": "Cấu trúc tệp đã đổi (sheet/bảng khác trước) — hãy hỏi lại trong chat để AI phân tích mới."}
        try:
            proc = _execute(wd, loads, rec["code"])
        except TimeoutError:
            return {"ok": False, "error": f"Chạy quá {RUN_TIMEOUT} giây."}
        if proc.returncode != 0:
            return {"ok": False, "error": "Chạy lỗi trên số liệu mới (có thể cột đã đổi tên):\n" + _err_tail(proc.stderr)[-500:]}
        prefix = re.sub(r"\W+", "_", Path(tables[0]["orig"] or "du_lieu").stem, flags=re.U).strip("_")[:30] or "du_lieu"
        arts = _collect(wd, {t["file"] for t in tables}, prefix, register)
    run = {"ts": time.time(), "stdout": (proc.stdout or "").strip()[:6000], "artifacts": _slim(arts), "short": short}
    with _lock:
        items = load(user_dir)
        for a in items:
            if a.get("id") == aid:
                a["runs"] = ([run] + (a.get("runs") or []))[:3]
                rec = a
        _write(user_dir, items)
    return {"ok": True, "analysis": rec, "run": run}


def public(rec) -> dict:
    return {k: rec.get(k) for k in ("id", "title", "question", "created", "files", "code", "runs")}


def _tool_data_analyze(args: dict, ctx: dict):
    return analyze(ctx, str(args.get("question") or ctx.get("prompt") or "").strip(), args.get("file_id"))


TOOLS = {
    "data.analyze": {
        "module_id": "accounting",
        "permission": None,
        "description": ("Phân tích tệp Excel/CSV bằng lời: tự đọc cấu trúc bảng, viết & chạy mã pandas trong hộp cát, trả số liệu "
                        "chính xác + biểu đồ PNG + tệp Excel kết quả. Dùng cho mọi câu hỏi tính toán/thống kê/vẽ biểu đồ trên bảng tính."),
        "params": {"question": "câu hỏi phân tích", "file_id": "id tệp (tuỳ chọn, mặc định tệp đính kèm)"},
        "handler": _tool_data_analyze,
    },
}
