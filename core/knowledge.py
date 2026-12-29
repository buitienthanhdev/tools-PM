"""Bộ não tài liệu cá nhân: tự đánh chỉ mục MỌI tệp của một không gian làm việc (không chỉ tệp dự án) + ghi chú.

- Nguồn: <user_dir>/files.json (tệp đã tải lên / ZEROXAI tạo ra) và <user_dir>/kb/notes.json (ghi chú "ghi chú: …").
- Tách chữ theo vị trí để trích dẫn đúng chỗ: PDF theo trang, DOCX theo trang (dấu ngắt trang Word lưu lại),
  XLSX theo sheet, tệp chữ theo dòng.
- Chỉ mục: <user_dir>/kb/index.json (đoạn chữ) + kb/vec_<id>.npy (vector qwen3-embedding, tách riêng cho nhẹ JSON).
  Đánh chỉ mục tăng dần (chỉ tệp mới/đổi), có hạn thời gian khi người dùng đang chờ; phần còn lại chạy nền.
- Tìm kiếm lai: TF-IDF + vector; mỗi tệp tối đa 3 đoạn để nguồn đa dạng.
- Công cụ kb.ask: trả lời CHỈ từ kho, trích dẫn [n] kèm link mở đúng trang (/uploads/x.pdf#page=3).
Kho là riêng của từng không gian làm việc (khách / tài khoản), không trộn giữa người dùng.
"""

import json
import math
import os
import re
import threading
import time
import unicodedata
import uuid
from collections import Counter
from datetime import datetime
from pathlib import Path

TEXT_EXTS = {".txt", ".md", ".csv", ".json", ".log", ".yaml", ".yml", ".xml", ".html", ".htm", ".srt", ".vtt"}
DOC_EXTS = {".pdf", ".docx", ".xlsx"} | TEXT_EXTS
IMG_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}
# Ảnh chỉ lấy khi do người dùng tải lên (ảnh ZEROXAI tự vẽ không có chữ cần tra, OCR tốn GPU)
IMG_SOURCES = {"Upload", "AI Chat"}
MIN_PAGE_CHARS = 40  # trang PDF ít chữ hơn → coi là trang scan, cần OCR
MAX_OCR_PAGES = 60
MAX_FILE_BYTES = 40 * 1024 * 1024
MAX_CHARS_PER_FILE = 400_000
MAX_CHUNKS_PER_FILE = 600
MAX_PDF_PAGES = 600
CHUNK = 800
OVERLAP = 120
PER_FILE_HITS = 3
_TOKEN_RE = re.compile(r"[a-zA-Z0-9À-ỹ_]+")
STOPWORDS = set(
    "của và là có không cho với trong này đó được các những một tôi bạn gì nào như thế về theo từ khi thì đã sẽ đang hãy "
    "giúp mình ra lại nói hỏi tài liệu file tệp kho em anh chị ở bao nhiêu nhé ạ vậy xem tìm tra cứu đâu cái ai mấy "
    "the of and to in is for on what which".split()
)

_locks: dict = {}
_locks_guard = threading.Lock()
_running: set = set()
_cache: dict = {}


def _ulock(user_dir):
    with _locks_guard:
        return _locks.setdefault(os.path.abspath(user_dir), threading.RLock())


def _kb_dir(user_dir):
    return os.path.join(user_dir, "kb")


def _fold(text):
    """Bỏ dấu tiếng Việt: người dùng gõ "gia thue nha" vẫn khớp "giá thuê nhà" (vector ngữ nghĩa lo phần nghĩa)."""
    t = unicodedata.normalize("NFD", (text or "").lower().replace("đ", "d"))
    return "".join(ch for ch in t if unicodedata.category(ch) != "Mn")


def _tok(text):
    return [t for t in _TOKEN_RE.findall(_fold(text)) if len(t) > 1]


_STOP = {_fold(w) for w in STOPWORDS}


def _embed_model():
    from core import config

    return config.get().get("models", {}).get("embed", "qwen3-embedding:0.6b")


def _can_embed():
    from core import llm

    try:
        return bool(llm.status(_embed_model()).get("ok"))
    except Exception:
        return False


# ── Tách chữ theo vị trí ─────────────────────────────────────────
def _chunks(text, size=CHUNK, overlap=OVERLAP):
    """[(offset, đoạn)] — cắt ở xuống dòng/khoảng trắng gần nhất."""
    text = text or ""
    out, start, n = [], 0, len(text)
    while start < n:
        end = min(n, start + size)
        if end < n:
            nl = text.rfind("\n", start + size // 2, end)
            sp = text.rfind(" ", start + size // 2, end)
            end = nl if nl > start else (sp if sp > start else end)
        piece = text[start:end].strip()
        if piece:
            out.append((start, piece))
        if end >= n:
            break
        start = max(end - overlap, start + 1)
    return out


def _docx_units(fp):
    """Trang theo dấu ngắt trang Word đã lưu (lastRenderedPageBreak; không có thì ngắt trang thủ công)."""
    import docx
    from docx.oxml.ns import qn

    doc = docx.Document(fp)
    body = doc.element.body
    xml = body.xml
    rendered = "lastRenderedPageBreak" in xml
    pages, page, buf = [], 1, []

    def flush():
        if buf:
            pages.append((page, "\n".join(buf)))
            buf.clear()

    for el in body.iterchildren():
        if el.tag == qn("w:p"):
            breaks = 0
            for node in el.iter():
                if rendered and node.tag == qn("w:lastRenderedPageBreak"):
                    breaks += 1
                elif not rendered and node.tag == qn("w:br") and node.get(qn("w:type")) == "page":
                    breaks += 1
            if breaks:
                flush()
                page += breaks
            txt = "".join(t.text or "" for t in el.iter(qn("w:t"))).strip()
            if txt:
                buf.append(txt)
        elif el.tag == qn("w:tbl"):
            for tr in el.iter(qn("w:tr")):
                cells = ["".join(t.text or "" for t in tc.iter(qn("w:t"))).strip() for tc in tr.iter(qn("w:tc"))]
                cells = [c for c in cells if c]
                if cells:
                    buf.append(" | ".join(cells))
    flush()
    if page == 1:  # Word chưa lưu thông tin trang → không ghi số trang (tránh trích sai)
        return [(None, None, "\n".join(t for _, t in pages))]
    return [(p, f"trang {p}", t) for p, t in pages]


def extract_units(fp):
    """[(page|None, nhãn vị trí|None, chữ)] của một tệp; rỗng nếu không đọc được."""
    ext = Path(fp).suffix.lower()
    if ext == ".pdf":
        try:
            try:
                import pymupdf as fitz
            except ImportError:
                import fitz
            with fitz.open(fp) as pdf:
                return [(i + 1, f"trang {i + 1}", pg.get_text() or "") for i, pg in enumerate(pdf) if i < MAX_PDF_PAGES]
        except Exception:
            from pypdf import PdfReader

            reader = PdfReader(fp)
            return [(i + 1, f"trang {i + 1}", p.extract_text() or "") for i, p in enumerate(reader.pages[:MAX_PDF_PAGES])]
    if ext == ".docx":
        return _docx_units(fp)
    if ext == ".xlsx":
        import openpyxl

        wb = openpyxl.load_workbook(fp, data_only=True, read_only=True)
        units = []
        try:
            for sheet in wb.sheetnames[:20]:
                rows = []
                for idx, row in enumerate(wb[sheet].iter_rows(values_only=True)):
                    if idx >= 3000:
                        break
                    vals = [str(v) for v in row if v is not None and str(v).strip()]
                    if vals:
                        rows.append(" | ".join(vals))
                units.append((None, f"sheet «{sheet}»", "\n".join(rows)))
        finally:
            wb.close()
        return units
    if ext in TEXT_EXTS:
        with open(fp, encoding="utf-8", errors="replace") as f:
            return [(None, "line", f.read(MAX_CHARS_PER_FILE))]
    return []


# ── OCR tài liệu scan & ảnh (EasyOCR vi+en chạy local, qua hàng đợi GPU chung) ──
def _ocr_on():
    return os.environ.get("PM_KB_OCR", "1") != "0"


def scan_pages(fp):
    """Trang cần OCR: ảnh → [None]; PDF → các trang gần như không có chữ (bản scan)."""
    ext = Path(fp).suffix.lower()
    if ext in IMG_EXTS:
        return [None]
    if ext != ".pdf":
        return []
    return [p for p, _, t in extract_units(fp) if len((t or "").strip()) < MIN_PAGE_CHARS][:MAX_OCR_PAGES]


def _group_lines(results):
    """[(pts, text, conf)] của EasyOCR → các dòng chữ theo thứ tự đọc (trên→dưới, trái→phải)."""
    boxes = []
    for pts, text, _conf in results:
        ys = [q[1] for q in pts]
        boxes.append(((min(ys) + max(ys)) / 2, max(ys) - min(ys), min(q[0] for q in pts), str(text)))
    boxes.sort(key=lambda b: (b[0], b[2]))
    lines, cur = [], []
    for b in boxes:
        if cur and abs(b[0] - cur[-1][0]) > max(b[1], cur[-1][1]) * 0.5:
            lines.append(cur)
            cur = []
        cur.append(b)
    if cur:
        lines.append(cur)
    return "\n".join(" ".join(x[3] for x in sorted(ln, key=lambda x: x[2])) for ln in lines)


def _ocr_image(img):
    from core import ocr_worker

    return _group_lines(ocr_worker.readtext(img))


def ocr_file(fp, pages):
    """[(page|None, chữ)] đọc bằng OCR. Một lượt GPU cho cả tệp."""
    import numpy as np

    from core import gpu

    out = []
    with gpu.task("kb-ocr", "easyocr"):
        if pages == [None]:
            from PIL import Image

            with Image.open(fp) as im:
                im = im.convert("RGB")
                im.thumbnail((2200, 2200))
                out.append((None, _ocr_image(np.asarray(im))))
        else:
            try:
                import pymupdf as fitz
            except ImportError:
                import fitz
            with fitz.open(fp) as pdf:
                for p in pages:
                    pix = pdf[p - 1].get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
                    img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, :3]
                    out.append((p, _ocr_image(img)))
    return out


def chunk_file(fp):
    """[{p, loc, t}] — đoạn chữ kèm trang/vị trí để trích dẫn."""
    out, total = [], 0
    for page, loc, text in extract_units(fp):
        text = (text or "").strip()
        if not text:
            continue
        text = text[: max(0, MAX_CHARS_PER_FILE - total)]
        total += len(text)
        for off, piece in _chunks(text):
            label = f"dòng {text.count(chr(10), 0, off) + 1}" if loc == "line" else loc
            out.append({"p": page, "loc": label, "t": piece})
            if len(out) >= MAX_CHUNKS_PER_FILE:
                return out
        if total >= MAX_CHARS_PER_FILE:
            break
    return out


# ── Nguồn & ghi chú ──────────────────────────────────────────────
def _notes_path(user_dir):
    return os.path.join(_kb_dir(user_dir), "notes.json")


def list_notes(user_dir):
    try:
        with open(_notes_path(user_dir), encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def add_note(user_dir, text):
    text = str(text or "").strip()[:4000]
    if not text:
        raise ValueError("Ghi chú trống.")
    with _ulock(user_dir):
        notes = list_notes(user_dir)
        note = {"id": uuid.uuid4().hex[:10], "text": text, "created_at": int(time.time() * 1000)}
        notes.insert(0, note)
        os.makedirs(_kb_dir(user_dir), exist_ok=True)
        tmp = _notes_path(user_dir) + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(notes[:500], f, ensure_ascii=False)
        os.replace(tmp, _notes_path(user_dir))
    return note


def _workspace_files(user_dir):
    try:
        with open(os.path.join(user_dir, "files.json"), encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def sources(user_dir, files=None):
    """Mọi nguồn đánh chỉ mục được: {sid: {name, url, path|None, mtime, note_text?}}."""
    from core.jobs import UPLOAD_DIR

    out = {}
    for f in files if files is not None else _workspace_files(user_dir):
        stored = f.get("stored_name") or ""
        ext = Path(stored).suffix.lower()
        is_img = ext in IMG_EXTS and _ocr_on() and (f.get("source") or "Upload") in IMG_SOURCES
        if (ext not in DOC_EXTS and not is_img) or not f.get("id"):
            continue
        fp = os.path.join(UPLOAD_DIR, stored)
        try:
            st = os.stat(fp)
        except OSError:
            continue
        if st.st_size > MAX_FILE_BYTES:
            continue
        out[f["id"]] = {"name": f.get("name") or stored, "url": f.get("url") or f"/uploads/{stored}", "path": fp,
                        "mtime": int(st.st_mtime), "pdf": ext == ".pdf", "img": is_img}
    for n in list_notes(user_dir):
        d = datetime.fromtimestamp(n["created_at"] / 1000).strftime("%d/%m/%Y")
        out["note_" + n["id"]] = {"name": f"Ghi chú {d}", "url": "", "path": None, "mtime": n["created_at"], "note_text": n["text"]}
    return out


# ── Chỉ mục ──────────────────────────────────────────────────────
def _index_path(user_dir):
    return os.path.join(_kb_dir(user_dir), "index.json")


def _vec_path(user_dir, sid):
    return os.path.join(_kb_dir(user_dir), f"vec_{re.sub(r'[^a-zA-Z0-9_]', '', sid)}.npy")


def load_index(user_dir):
    try:
        with open(_index_path(user_dir), encoding="utf-8") as f:
            idx = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        idx = {}
    idx.setdefault("files", {})
    idx.setdefault("chunks", {})
    return idx


def _save_index(user_dir, idx):
    os.makedirs(_kb_dir(user_dir), exist_ok=True)
    tmp = _index_path(user_dir) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(idx, f, ensure_ascii=False)
    os.replace(tmp, _index_path(user_dir))


def sync(user_dir, files=None, budget=None, embed=True):
    """Đánh chỉ mục tăng dần. budget (giây) = dừng sớm khi người dùng đang chờ. Trả {indexed, pending, total}."""
    t0 = time.time()
    over = lambda: budget is not None and time.time() - t0 > budget  # noqa: E731
    with _ulock(user_dir):
        idx = load_index(user_dir)
        src = sources(user_dir, files)
        changed = False
        for sid in list(idx["files"]):
            if sid not in src:
                idx["files"].pop(sid, None)
                idx["chunks"].pop(sid, None)
                try:
                    os.remove(_vec_path(user_dir, sid))
                except OSError:
                    pass
                changed = True
        pending = 0
        # Lượt 1: tách chữ (nhanh, không cần GPU) → tìm theo từ khoá được ngay
        for sid, s in src.items():
            prev = idx["files"].get(sid)
            if prev and prev.get("mtime") == s["mtime"]:
                continue
            if over():
                pending += 1
                continue
            scans = []
            try:
                if s.get("note_text"):
                    chunks = [{"p": None, "loc": None, "t": p} for _, p in _chunks(s["note_text"])]
                else:
                    chunks = [] if s.get("img") else chunk_file(s["path"])
                    scans = scan_pages(s["path"]) if _ocr_on() else []
                status = "ok" if chunks else ("ocr_pending" if scans else "empty")
            except Exception:
                chunks, status = [], "error"
            idx["chunks"][sid] = chunks
            idx["files"][sid] = {"name": s["name"], "mtime": s["mtime"], "n": len(chunks), "status": status, "vec": False,
                                 "ocr": "pending" if scans else None, "ocr_pages": scans}
            try:
                os.remove(_vec_path(user_dir, sid))
            except OSError:
                pass
            changed = True
        if changed:
            _save_index(user_dir, idx)
        # Lượt 1b: OCR trang scan / ảnh — chậm (GPU) nên chỉ chạy nền, không bắt người dùng chờ
        ocr_todo = [sid for sid, m in idx["files"].items() if m.get("ocr") == "pending" and sid in src]
        if budget is None and ocr_todo and _ocr_on():
            for sid in ocr_todo:
                m, s = idx["files"][sid], src[sid]
                try:
                    got = ocr_file(s["path"], m.get("ocr_pages") or [None])
                except Exception as e:
                    print(f"[kb] OCR lỗi {s['name']}: {e}")
                    m["ocr"] = "error"
                    _save_index(user_dir, idx)
                    continue
                extra = []
                for page, text in got:
                    loc = f"trang {page} (scan)" if page else "ảnh (OCR)"
                    extra += [{"p": page, "loc": loc, "t": piece, "ocr": True} for _, piece in _chunks(text.strip()) if len(piece) >= 3]
                chunks = sorted(idx["chunks"].get(sid, []) + extra, key=lambda c: c.get("p") or 0)[:MAX_CHUNKS_PER_FILE]
                idx["chunks"][sid] = chunks
                m.update(ocr="done", n=len(chunks), status="ok" if chunks else "empty", vec=False)
                try:
                    os.remove(_vec_path(user_dir, sid))
                except OSError:
                    pass
                _save_index(user_dir, idx)
        else:
            pending += len(ocr_todo)
        # Lượt 2: vector ngữ nghĩa
        todo = [sid for sid, m in idx["files"].items() if m.get("n") and not m.get("vec")]
        can = bool(embed and todo and _can_embed())
        if can:
            import numpy as np

            from core import llm

            for sid in todo:
                if over():
                    break
                try:
                    texts = [c["t"] for c in idx["chunks"][sid]]
                    # từng lô 64 đoạn = từng lượt GPU ngắn, để chat của người dùng chen vào được
                    vecs = np.concatenate([llm.embed(_embed_model(), texts[i:i + 64], name="kb-embed", batch=32, timeout=120)
                                           for i in range(0, len(texts), 64)])
                    np.save(_vec_path(user_dir, sid), np.asarray(vecs, dtype="float32"))
                    idx["files"][sid]["vec"] = True
                    _save_index(user_dir, idx)
                except Exception:
                    break
            llm.unload(_embed_model())
        pending += sum(1 for m in idx["files"].values() if m.get("n") and not m.get("vec")) if can else 0
    _cache.pop(os.path.abspath(user_dir), None)
    return {"indexed": sum(1 for m in idx["files"].values() if m.get("status") == "ok"), "pending": pending, "total": len(src)}


def _auto_on():
    return os.environ.get("PM_KB_AUTO", "1") != "0"


def kick(user_dir):
    """Đánh chỉ mục nền (sau khi tải tệp lên / tạo tệp). Mỗi không gian làm việc chỉ một luồng cùng lúc."""
    if not user_dir or not _auto_on():
        return False
    key = os.path.abspath(user_dir)
    with _locks_guard:
        if key in _running:
            return False
        _running.add(key)

    def run():
        try:
            time.sleep(1.5)  # gom nhiều lần tải liên tiếp
            sync(user_dir)
        except Exception:
            pass
        finally:
            with _locks_guard:
                _running.discard(key)

    threading.Thread(target=run, daemon=True, name="kb-index").start()
    return True


# ── Tìm kiếm ─────────────────────────────────────────────────────
def _corpus(user_dir):
    """Đoạn + thống kê TF-IDF + ma trận vector, cache theo thời điểm sửa chỉ mục."""
    import numpy as np

    key = os.path.abspath(user_dir)
    try:
        mt = os.stat(_index_path(user_dir)).st_mtime_ns
    except OSError:
        return None
    hit = _cache.get(key)
    if hit and hit["mt"] == mt:
        return hit
    idx = load_index(user_dir)
    rows, toks, vecs = [], [], []
    df = Counter()
    for sid, meta in idx["files"].items():
        chunks = idx["chunks"].get(sid) or []
        mat = None
        if meta.get("vec"):
            try:
                mat = np.load(_vec_path(user_dir, sid))
                if len(mat) != len(chunks):
                    mat = None
            except Exception:
                mat = None
        for i, c in enumerate(chunks):
            rows.append({"sid": sid, "name": meta["name"], "p": c.get("p"), "loc": c.get("loc"), "t": c["t"]})
            tk = Counter(_tok(c["t"]))
            toks.append(tk)
            df.update(tk.keys())
            vecs.append(mat[i] if mat is not None else None)
    dim = next((len(v) for v in vecs if v is not None), 0)
    vm = np.zeros((len(rows), dim), dtype="float32") if dim else None
    has = np.zeros(len(rows), dtype=bool)
    if dim:
        for i, v in enumerate(vecs):
            if v is not None and len(v) == dim:
                vm[i] = v
                has[i] = True
    hit = {"mt": mt, "rows": rows, "toks": toks, "df": df, "vm": vm, "has": has}
    _cache[key] = hit
    return hit


def search(user_dir, query, files=None, top_k=6, budget=4.0, index=True, semantic=True):
    """Kết quả tìm lai trong kho riêng: [{sid, name, url, page, loc, text, score, vec, cover}]."""
    query = (query or "").strip()
    if not user_dir or not query:
        return []
    if index:
        st = sync(user_dir, files, budget=budget)
        if st["pending"]:
            kick(user_dir)
    corp = _corpus(user_dir)
    if not corp or not corp["rows"]:
        return []
    rows, n = corp["rows"], len(corp["rows"])
    q_info = [t for t in dict.fromkeys(_tok(query)) if t not in _STOP]
    q_counts = Counter(_tok(query))
    q_vec = None
    if semantic and corp["vm"] is not None and corp["has"].any() and _can_embed():
        try:
            from core import llm

            q_vec = llm.embed(_embed_model(), [query], name="kb-query", timeout=30)[0]
        except Exception:
            q_vec = None
    vs = (corp["vm"] @ q_vec) if q_vec is not None else None
    scored = []
    for i, (r, tf) in enumerate(zip(rows, corp["toks"])):
        lex = 0.0
        if tf:
            norm = math.sqrt(sum(tf.values()))
            for t, qf in q_counts.items():
                if t in tf:
                    lex += (tf[t] / norm) * (math.log((n + 1) / (corp["df"][t] + 1)) + 1.0) * qf
        cover = (sum(1 for t in q_info if t in tf) / len(q_info)) if q_info else 0.0
        v = float(vs[i]) if vs is not None and corp["has"][i] else 0.0
        scored.append((v * 2.0 + lex * 0.35 + cover * 0.5, v, cover, r))
    scored.sort(key=lambda x: -x[0])
    src = sources(user_dir, files)
    out, per = [], Counter()
    for s, v, cover, r in scored:
        if s <= 0:
            break
        if per[r["sid"]] >= PER_FILE_HITS:
            continue
        per[r["sid"]] += 1
        meta = src.get(r["sid"]) or {}
        url = meta.get("url") or ""
        if url and meta.get("pdf") and r["p"]:
            url += f"#page={r['p']}"
        out.append({"sid": r["sid"], "name": r["name"], "url": url, "page": r["p"], "loc": r["loc"], "text": r["t"],
                    "score": round(s, 3), "vec": round(v, 3), "cover": round(cover, 2)})
        if len(out) >= top_k:
            break
    return out


def is_strong(hit) -> bool:
    """Đủ chắc để tự chèn vào câu trả lời thường (không có lệnh tra kho)."""
    return (hit["vec"] >= 0.62 and hit["cover"] >= 0.3) or hit["cover"] >= 0.75


def cite_label(h):
    return f"{h['name']} · {h['loc']}" if h.get("loc") else h["name"]


def sources_md(hits):
    lines = []
    for i, h in enumerate(hits, 1):
        lab = cite_label(h)
        lines.append(f"- [{i}] [{lab}]({h['url']})" if h.get("url") else f"- [{i}] {lab}")
    return "\n".join(lines)


def ground_block(user_dir, prompt, files=None):
    """Khối ngữ cảnh cho câu trả lời thường: chỉ khi kho có đoạn khớp mạnh. Trả (block, hits)."""
    if not user_dir or len((prompt or "").strip()) < 12:
        return "", []
    kick(user_dir)  # tệp có từ trước khi bật tính năng / tệp mới: đánh chỉ mục nền cho lần sau
    if not os.path.isfile(_index_path(user_dir)):
        return "", []
    try:
        from core import gpu

        idle = not gpu.status()["busy"]  # GPU đang bận việc dài thì chỉ so từ khoá, không bắt người dùng chờ
        hits = [h for h in search(user_dir, prompt, files, top_k=4, index=False, semantic=idle) if is_strong(h)]
    except Exception:
        return "", []
    if not hits:
        return "", []
    body = "\n".join(f"[{i}] ({cite_label(h)})\n{h['text']}" for i, h in enumerate(hits, 1))
    block = ("\n\n=== KHO TÀI LIỆU RIÊNG CỦA NGƯỜI DÙNG (đoạn khớp nhất) ===\n" + body +
             "\nNếu câu hỏi liên quan tới các đoạn trên: chỉ nói đúng những gì đoạn ghi, KHÔNG thêm chi tiết đoạn không có "
             "(không có thì nói tài liệu không ghi). Ghi [số] ngay sau ý lấy từ đoạn đó và kết thúc bằng mục **Nguồn:** liệt kê đúng như sau:\n"
             + sources_md(hits) + "\nNếu các đoạn không liên quan tới câu hỏi thì bỏ qua, không nhắc tới kho.")
    return block, hits


def status(user_dir, files=None):
    idx = load_index(user_dir)
    src = sources(user_dir, files)
    ok = [m for sid, m in idx["files"].items() if sid in src and m.get("status") == "ok"]
    return {"sources": len(src), "indexed": len(ok), "chunks": sum(m.get("n", 0) for m in ok),
            "semantic": sum(1 for m in ok if m.get("vec")), "notes": sum(1 for s in src if s.startswith("note_")),
            "unreadable": [m["name"] for m in idx["files"].values() if m.get("status") in ("empty", "error")][:10],
            "ocr_pending": sum(1 for m in idx["files"].values() if m.get("ocr") == "pending"),
            "scanned": sum(1 for m in ok if m.get("ocr") == "done"),
            "names": [m["name"] for m in ok][:30]}


# ── Công cụ cho trợ lý ───────────────────────────────────────────
NOTE_RE = re.compile(r"^\s*(?:thêm |lưu |ghi )?ghi chú(?: (?:vào|trong) kho)?(?: rằng)?\s*[:：]\s*(.+)$", re.I | re.S)


def intent(text: str):
    """'note' | 'status' | 'ask' | None — câu nào là lệnh dùng kho tài liệu riêng."""
    p = (text or "").lower().strip()
    if NOTE_RE.match(p):
        return "note"
    pron = r"(?:tôi|mình|em|tui|tớ)"
    own = rf"(?:của |do )?{pron}"
    if re.search(rf"kho (?:tài liệu|tri thức|dữ liệu)(?: riêng)? {own}?\s*(?:có gì|có những gì|gồm|đang có|có bao nhiêu)", p) or \
            re.search(r"(?:đã|được) (?:đánh chỉ mục|index)", p):
        return "status"
    if re.search(rf"trong (?:kho|các |những |đống )?(?:tài liệu|tệp|file|hồ sơ|ghi chú)(?: đã (?:tải|up|gửi|lưu)(?: lên)?)? {own}", p) or \
            re.search(r"(?:tìm|tra|tra cứu|hỏi|xem) (?:trong|ở|từ) kho", p) or \
            re.search(rf"kho (?:tài liệu|tri thức)(?: riêng)? {own}", p) or \
            re.search(r"(?:file|tệp|tài liệu|văn bản|hồ sơ) nào (?:nói|có|đề cập|ghi|nhắc|chứa|viết)", p) or \
            re.search(rf"theo (?:các |những )?(?:tài liệu|tệp|file|ghi chú)(?: mà)? (?:{pron}|đã) (?:đã )?(?:tải|up|gửi|lưu|ghi)", p) or \
            re.search(rf"(?:ghi chú|đã ghi chú) {own}", p):
        return "ask"
    return None


def _strip_cmd(q):
    return re.sub(r"^(?:hãy |giúp (?:tôi|mình) )?(?:tìm|tra cứu|tra|xem)( giúp)?( (?:tôi|mình))?\s+", "", q.strip(), flags=re.I) or q


def _tool_kb(args: dict, ctx: dict):
    udir = ctx.get("user_dir")
    if not udir:
        return {"ok": False, "error": "Không xác định được không gian làm việc."}
    q = str(args.get("question") or args.get("request") or ctx.get("prompt") or "").strip()
    op = str(args.get("operation") or intent(q) or "ask").lower()
    files = ctx.get("all_files")
    if op == "note":
        m = NOTE_RE.match(q)
        note = add_note(udir, args.get("text") or (m.group(1) if m else q))
        kick(udir)
        return {"ok": True, "summary": "Đã lưu ghi chú", "output_text": f"Đã lưu ghi chú vào kho tài liệu riêng của bạn:\n\n- {note['text'][:300]}\n\n"
                "Sau này hỏi \"trong ghi chú của tôi …\" hoặc hỏi bình thường, ZEROXAI sẽ tự tra và trích nguồn."}
    if op in ("status", "reindex"):
        st_sync = sync(udir, files, budget=8.0)
        if st_sync["pending"]:
            kick(udir)
        s = status(udir, files)
        if not s["sources"]:
            return {"ok": True, "summary": "Kho tài liệu trống", "output_text": "Kho tài liệu riêng của bạn đang trống. Tải tệp PDF/Word/Excel/TXT lên mục **Tệp & Tài nguyên** "
                    "(hoặc đính kèm trong chat) — ZEROXAI tự đánh chỉ mục, sau đó hỏi \"trong tài liệu của tôi …\". Ghi chú nhanh: \"ghi chú: …\"."}
        txt = (f"**Kho tài liệu riêng:** {s['indexed']}/{s['sources']} nguồn đã đánh chỉ mục ({s['chunks']} đoạn, "
               f"{s['semantic']} nguồn có tìm theo ngữ nghĩa, {s['notes']} ghi chú).")
        if s["scanned"]:
            txt += f"\n{s['scanned']} nguồn là bản scan/ảnh đã đọc bằng OCR (chữ có thể sai vài chỗ — đối chiếu bản gốc khi cần)."
        if s["ocr_pending"]:
            txt += f"\nĐang đọc {s['ocr_pending']} tệp scan/ảnh bằng OCR chạy nền — vài phút nữa hỏi lại."
        elif st_sync["pending"]:
            txt += f"\nĐang đánh chỉ mục nền thêm {st_sync['pending']} nguồn."
        if s["names"]:
            txt += "\n\n" + "\n".join(f"- {n}" for n in s["names"])
        if s["unreadable"]:
            txt += "\n\nKhông đọc được chữ (tệp trống hoặc ảnh không có chữ): " + ", ".join(s["unreadable"])
        return {"ok": True, "summary": "Trạng thái kho tài liệu", "output_text": txt}

    hits = search(udir, _strip_cmd(q), files, top_k=int(args.get("top_k") or 6))
    if not hits:
        s = status(udir, files)
        msg = ("Kho tài liệu riêng của bạn đang trống — tải tệp lên mục **Tệp & Tài nguyên** rồi hỏi lại." if not s["sources"]
               else f"Không tìm thấy đoạn nào khớp trong {s['indexed']} tài liệu của bạn. Thử diễn đạt khác hoặc dùng từ khoá có trong tài liệu.")
        if s["ocr_pending"]:
            msg += f" ({s['ocr_pending']} tệp scan/ảnh đang được đọc bằng OCR chạy nền — vài phút nữa hỏi lại.)"
        return {"ok": True, "summary": "Không thấy trong kho", "output_text": msg}
    cites = [{"n": i, "file": h["name"], "loc": h["loc"], "url": h["url"], "score": h["score"]} for i, h in enumerate(hits, 1)]
    ctx_txt = "\n\n".join(f"[{i}] ({cite_label(h)})\n{h['text']}" for i, h in enumerate(hits, 1))
    src_md = "**Nguồn:**\n" + sources_md(hits)
    try:
        from core import config, llm

        model = ctx.get("model") or config.get().get("models", {}).get("genreport")
        if model:
            ans = llm.strip_think(llm.chat(model, [
                {"role": "system", "content": "Bạn là ZEROXAI. Trả lời bằng tiếng Việt, CHỈ dựa trên các đoạn trích từ kho tài liệu riêng của người dùng. "
                                              "Ghi [số] ngay sau mỗi ý lấy từ đoạn tương ứng. Không có thông tin thì nói rõ không tìm thấy trong tài liệu. "
                                              "Không tự viết mục nguồn ở cuối."},
                {"role": "user", "content": f"Các đoạn trích:\n{ctx_txt}\n\nCâu hỏi: {q}"}], temperature=0.1, timeout=300, name="kb-ask")).strip()
            if ans:
                used = {int(n) for n in re.findall(r"\[(\d{1,2})\]", ans) if 0 < int(n) <= len(hits)}
                if used:  # chỉ liệt kê nguồn thực sự được trích (giữ đúng số [n])
                    src_md = "**Nguồn:**\n" + "\n".join(ln for i, ln in enumerate(sources_md(hits).split("\n"), 1) if i in used)
                return {"ok": True, "summary": f"Trả lời từ kho tài liệu ({len({h['sid'] for h in hits})} nguồn)",
                        "output_text": f"{ans}\n\n{src_md}", "citations": cites}
    except Exception:
        pass
    return {"ok": True, "summary": f"Tìm thấy {len(hits)} đoạn trong kho (chưa có AI tóm lại)",
            "output_text": "\n\n".join(f"**[{i}] {cite_label(h)}**\n{h['text'][:600]}" for i, h in enumerate(hits, 1)) + f"\n\n{src_md}",
            "citations": cites}


TOOLS = {
    "kb.ask": {
        "module_id": "chat",
        "permission": None,
        "description": ("KHO TÀI LIỆU RIÊNG của người dùng (mọi tệp đã tải lên/đã tạo + ghi chú): hỏi đáp có trích dẫn đúng trang "
                        "('trong tài liệu của tôi … ', 'file nào nói về …'), xem kho có gì (status), lưu ghi chú (note)."),
        "params": {"question": "câu hỏi / câu yêu cầu nguyên văn", "operation": "ask|status|note (tuỳ chọn)", "text": "nội dung ghi chú (note)"},
        "risk": {"note": 1},
        "handler": _tool_kb,
    },
}
