"""PDF Toolkit thuần (đường dẫn vào → đường dẫn ra): info, merge, extract/split, rotate, compress, to_images, text.

Dùng pymupdf (fitz). Không chạy mã/đường dẫn từ nội dung PDF; giới hạn số trang/độ phân giải để không treo máy chủ.
"""

import re

MAX_PAGES = 2000
MAX_IMAGE_PAGES = 30


class PdfError(ValueError):
    pass


def _open(path):
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz

    try:
        doc = fitz.open(path)
    except Exception as e:
        raise PdfError(f"Không mở được PDF: {e}") from None
    if doc.needs_pass:
        doc.close()
        raise PdfError("PDF có mật khẩu, chưa hỗ trợ.")
    if len(doc) > MAX_PAGES:
        doc.close()
        raise PdfError(f"PDF quá {MAX_PAGES} trang.")
    return doc


def parse_pages(spec, total):
    """'1-3,5,8-' → [0,1,2,4,7,...] (đánh số từ 1; giữ thứ tự, bỏ trùng)."""
    pages, seen = [], set()
    for part in str(spec or "").replace(" ", "").split(","):
        if not part:
            continue
        m = re.fullmatch(r"(\d*)-(\d*)|(\d+)", part)
        if not m:
            raise PdfError(f"Khoảng trang không hợp lệ: `{part}`")
        if m.group(3):
            a = b = int(m.group(3))
        else:
            a, b = int(m.group(1) or 1), int(m.group(2) or total)
        if a < 1 or b < a or b > total:
            raise PdfError(f"Trang `{part}` nằm ngoài 1–{total}")
        for p in range(a - 1, b):
            if p not in seen:
                seen.add(p)
                pages.append(p)
    if not pages:
        raise PdfError("Chưa chọn trang nào.")
    return pages


def info(path):
    doc = _open(path)
    try:
        return {"pages": len(doc), "metadata": {k: v for k, v in (doc.metadata or {}).items() if v},
                "text_pages": sum(1 for p in doc if p.get_text().strip()), "encrypted": False}
    finally:
        doc.close()


def merge(paths, out):
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz

    if len(paths) < 2:
        raise PdfError("Cần ít nhất 2 tệp PDF để ghép.")
    dst = fitz.open()
    try:
        for p in paths:
            src = _open(p)
            try:
                dst.insert_pdf(src)
            finally:
                src.close()
        if len(dst) > MAX_PAGES:
            raise PdfError(f"Kết quả quá {MAX_PAGES} trang.")
        dst.save(out, garbage=3, deflate=True)
        return len(dst)
    finally:
        dst.close()


def extract(path, pages, out):
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz

    src = _open(path)
    try:
        idx = parse_pages(pages, len(src))
        dst = fitz.open()
        try:
            for i in idx:
                dst.insert_pdf(src, from_page=i, to_page=i)
            dst.save(out, garbage=3, deflate=True)
        finally:
            dst.close()
        return len(idx)
    finally:
        src.close()


def rotate(path, degrees, out, pages=None):
    if int(degrees) % 90:
        raise PdfError("Góc xoay phải là bội số của 90.")
    doc = _open(path)
    try:
        idx = parse_pages(pages, len(doc)) if pages else range(len(doc))
        for i in idx:
            doc[i].set_rotation((doc[i].rotation + int(degrees)) % 360)
        doc.save(out, garbage=3, deflate=True)
        return len(list(idx))
    finally:
        doc.close()


def compress(path, out):
    import os

    doc = _open(path)
    try:
        doc.save(out, garbage=4, deflate=True, deflate_images=True, deflate_fonts=True, clean=True)
    finally:
        doc.close()
    return os.path.getsize(path), os.path.getsize(out)


def to_images(path, out_prefix, pages=None, dpi=120):
    doc = _open(path)
    try:
        idx = parse_pages(pages, len(doc)) if pages else list(range(min(len(doc), MAX_IMAGE_PAGES)))
        if len(idx) > MAX_IMAGE_PAGES:
            raise PdfError(f"Tối đa {MAX_IMAGE_PAGES} trang mỗi lần xuất ảnh.")
        dpi = max(50, min(int(dpi), 200))
        files = []
        for i in idx:
            f = f"{out_prefix}_{i + 1:03d}.png"
            doc[i].get_pixmap(dpi=dpi).save(f)
            files.append(f)
        return files
    finally:
        doc.close()


def text(path, pages=None, limit=200000):
    doc = _open(path)
    try:
        idx = parse_pages(pages, len(doc)) if pages else range(len(doc))
        return "\n\n".join(f"[Trang {i + 1}]\n{doc[i].get_text().strip()}" for i in idx)[:limit]
    finally:
        doc.close()
