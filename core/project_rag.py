"""ZEROXAI Project Knowledge Base (RAG).

Indexes all files in a project (PDF, DOCX, XLSX, TXT, MD, CSV, JSON, code)
into overlapping chunks and retrieves the most relevant passages using
local Ollama embeddings (qwen3-embedding:0.6b) with an instant lexical
TF-IDF fallback when embeddings are unavailable or busy.
"""

import json
import math
import os
import re
import threading
from collections import Counter
from pathlib import Path

from core import config, llm
from core.jobs import UPLOAD_DIR

_lock = threading.RLock()
_TOKEN_RE = re.compile(r"[a-zA-Z0-9À-ỹ_]+")


def extract_full_text(filepath: str, max_chars: int = 80000) -> str:
    """Extract readable text from TXT/MD/JSON/CSV/DOCX/PDF/XLSX files."""
    ext = Path(filepath).suffix.lower()
    try:
        if ext in (".txt", ".md", ".csv", ".json", ".log", ".yaml", ".yml", ".xml", ".html", ".css", ".js", ".py", ".ts", ".sql"):
            with open(filepath, encoding="utf-8", errors="replace") as f:
                return f.read(max_chars).strip()
        if ext == ".docx":
            import docx

            doc = docx.Document(filepath)
            parts = [p.text for p in doc.paragraphs if p.text.strip()]
            for tbl in doc.tables:
                for row in tbl.rows:
                    cells = [c.text.strip() for c in row.cells if c.text.strip()]
                    if cells:
                        parts.append(" | ".join(cells))
            return "\n".join(parts)[:max_chars].strip()
        if ext == ".xlsx":
            import openpyxl

            wb = openpyxl.load_workbook(filepath, data_only=True, read_only=True)
            parts = []
            for sheet in wb.sheetnames[:10]:
                ws = wb[sheet]
                parts.append(f"[Sheet: {sheet}]")
                for idx, row in enumerate(ws.iter_rows(values_only=True)):
                    if idx >= 200:
                        break
                    vals = [str(v) for v in row if v is not None and str(v).strip()]
                    if vals:
                        parts.append(" | ".join(vals))
            wb.close()
            return "\n".join(parts)[:max_chars].strip()
        if ext == ".pdf":
            try:
                try:
                    import pymupdf as fitz
                except ImportError:
                    import fitz

                with fitz.open(filepath) as pdf:
                    parts = [page.get_text() for page in pdf]
                    return "\n".join(parts)[:max_chars].strip()
            except Exception:
                from pypdf import PdfReader

                reader = PdfReader(filepath)
                return "\n".join((p.extract_text() or "") for p in reader.pages)[:max_chars].strip()
    except Exception:
        return ""
    return ""


def _chunk_text(text: str, chunk_size: int = 750, overlap: int = 120):
    text = (text or "").strip()
    if not text:
        return []
    chunks = []
    start = 0
    n = len(text)
    while start < n and len(chunks) < 120:
        end = min(n, start + chunk_size)
        if end < n:
            nl = text.rfind("\n", start + chunk_size // 2, end)
            sp = text.rfind(" ", start + chunk_size // 2, end)
            cut = nl if nl > start else (sp if sp > start else end)
            end = cut
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= n:
            break
        start = max(end - overlap, start + 1)
    return chunks


def _tokenize(text: str):
    return [t.lower() for t in _TOKEN_RE.findall(text or "") if len(t) > 1]


def _index_path(user_dir: str, project_id: str) -> str:
    safe = re.sub(r"[^a-zA-Z0-9_-]", "", project_id or "")
    return os.path.join(user_dir, f"rag_{safe}.json")


def sync_project_index(user_dir: str, project_id: str, project_files: list, use_embeddings: bool = True) -> dict:
    """Incrementally index all project files; re-chunks only newly added or modified files."""
    if not user_dir or not project_id:
        return {"files": {}, "chunks": []}

    idx_fp = _index_path(user_dir, project_id)
    with _lock:
        try:
            with open(idx_fp, encoding="utf-8") as f:
                index = json.load(f)
        except (FileNotFoundError, json.JSONDecodeError):
            index = {"files": {}, "chunks": []}

    current_ids = {f["id"] for f in project_files}
    # Remove deleted files
    changed = False
    for fid in list(index["files"].keys()):
        if fid not in current_ids:
            index["files"].pop(fid, None)
            index["chunks"] = [c for c in index["chunks"] if c.get("file_id") != fid]
            changed = True

    embed_model = config.get().get("models", {}).get("embed", "qwen3-embedding:0.6b")
    can_embed = bool(use_embeddings and llm.status(embed_model).get("ok"))
    embedded = False

    for f in project_files:
        fid = f["id"]
        fp = os.path.join(UPLOAD_DIR, f.get("stored_name", ""))
        if not os.path.isfile(fp):
            continue
        mtime = int(os.stat(fp).st_mtime)
        prev = index["files"].get(fid)
        if prev and prev.get("mtime") == mtime:
            continue

        # Re-index this file
        index["chunks"] = [c for c in index["chunks"] if c.get("file_id") != fid]
        full_text = extract_full_text(fp)
        pieces = _chunk_text(full_text)
        vectors = None
        if can_embed and pieces:
            try:
                embedded = True
                vecs = llm.embed(embed_model, pieces[:40], name="project-rag-embed", batch=16, timeout=60)
                vectors = [v.tolist() for v in vecs]
            except Exception:
                vectors = None

        for i, piece in enumerate(pieces):
            index["chunks"].append(
                {
                    "file_id": fid,
                    "file_name": f["name"],
                    "chunk_idx": i,
                    "text": piece,
                    "vec": vectors[i] if (vectors and i < len(vectors)) else None,
                }
            )
        index["files"][fid] = {"name": f["name"], "mtime": mtime, "chunks": len(pieces)}
        changed = True
    if embedded:
        llm.unload(embed_model)

    if changed:
        with _lock:
            tmp = idx_fp + ".tmp"
            with open(tmp, "w", encoding="utf-8") as out:
                json.dump(index, out, ensure_ascii=False)
            os.replace(tmp, idx_fp)
    return index


def search_project(user_dir: str, project_id: str, project_files: list, query: str, top_k: int = 6) -> list:
    """Hybrid Vector + Lexical search across all chunks of a project's knowledge base."""
    index = sync_project_index(user_dir, project_id, project_files, use_embeddings=True)
    chunks = index.get("chunks") or []
    if not chunks:
        return []

    q_tokens = _tokenize(query)
    q_counts = Counter(q_tokens)

    # Optional vector similarity if chunks have embeddings
    q_vec = None
    has_vecs = any(c.get("vec") for c in chunks)
    if has_vecs and query.strip():
        embed_model = config.get().get("models", {}).get("embed", "qwen3-embedding:0.6b")
        try:
            if llm.status(embed_model).get("ok"):
                q_vec = llm.embed(embed_model, [query], name="project-rag-query", timeout=30)[0]
        except Exception:
            q_vec = None

    # Compute IDF for lexical scoring
    df = Counter()
    doc_tokens = []
    for c in chunks:
        toks = _tokenize(c["text"])
        doc_tokens.append(toks)
        for t in set(toks):
            df[t] += 1
    n_docs = max(len(chunks), 1)

    scored = []
    for c, toks in zip(chunks, doc_tokens):
        lex = 0.0
        if q_counts and toks:
            tf = Counter(toks)
            norm = math.sqrt(len(toks))
            for t, qf in q_counts.items():
                if t in tf:
                    idf = math.log((n_docs + 1) / (df[t] + 1)) + 1.0
                    lex += (tf[t] / norm) * idf * qf
        vec_score = 0.0
        if q_vec is not None and c.get("vec"):
            try:
                import numpy as np

                vec_score = float(np.dot(q_vec, np.asarray(c["vec"], dtype="float32")))
            except Exception:
                vec_score = 0.0
        score = (vec_score * 2.0) + (lex * 0.35)
        scored.append((score, c))

    scored.sort(key=lambda x: -x[0])
    # If query has no match (e.g. generic "tóm tắt dự án"), still return first chunks
    top = [
        {"file_name": c["file_name"], "chunk_idx": c["chunk_idx"], "score": round(s, 3), "text": c["text"]}
        for s, c in scored[:top_k]
    ]
    return top
