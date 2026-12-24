"""Danh mục phông dùng để nhận tên phông từ ảnh (style.py) và để vẽ bản dịch bằng đúng phông đó (render.py).

Chỉ nhận được phông có trong danh mục VÀ đã cài trên máy chủ (thư mục Fonts của Windows); phông web không cài
(Roboto, Inter, Helvetica…) sẽ ra phông cài sẵn trông giống nhất.
"""

import os

FONT_DIR = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")

# tên, họ (serif/sans/mono), tệp (thường, đậm, nghiêng, đậm nghiêng); None = phông không có kiểu đó
CATALOG = [
    ("Arial", "sans", ("arial.ttf", "arialbd.ttf", "ariali.ttf", "arialbi.ttf")),
    ("Times New Roman", "serif", ("times.ttf", "timesbd.ttf", "timesi.ttf", "timesbi.ttf")),
    ("Segoe UI", "sans", ("segoeui.ttf", "segoeuib.ttf", "segoeuii.ttf", "segoeuiz.ttf")),
    ("Calibri", "sans", ("calibri.ttf", "calibrib.ttf", "calibrii.ttf", "calibriz.ttf")),
    ("Cambria", "serif", ("cambria.ttc", "cambriab.ttf", "cambriai.ttf", "cambriaz.ttf")),
    ("Georgia", "serif", ("georgia.ttf", "georgiab.ttf", "georgiai.ttf", "georgiaz.ttf")),
    ("Verdana", "sans", ("verdana.ttf", "verdanab.ttf", "verdanai.ttf", "verdanaz.ttf")),
    ("Tahoma", "sans", ("tahoma.ttf", "tahomabd.ttf", None, None)),
    ("Trebuchet MS", "sans", ("trebuc.ttf", "trebucbd.ttf", "trebucit.ttf", "trebucbi.ttf")),
    ("Consolas", "mono", ("consola.ttf", "consolab.ttf", "consolai.ttf", "consolaz.ttf")),
    ("Courier New", "mono", ("cour.ttf", "courbd.ttf", "couri.ttf", "courbi.ttf")),
    ("Candara", "sans", ("Candara.ttf", "Candarab.ttf", "Candarai.ttf", "Candaraz.ttf")),
    ("Constantia", "serif", ("constan.ttf", "constanb.ttf", "constani.ttf", "constanz.ttf")),
    ("Corbel", "sans", ("corbel.ttf", "corbelb.ttf", "corbeli.ttf", "corbelz.ttf")),
    ("Palatino Linotype", "serif", ("pala.ttf", "palab.ttf", "palai.ttf", "palabi.ttf")),
    ("Century Gothic", "sans", ("GOTHIC.TTF", "GOTHICB.TTF", "GOTHICI.TTF", "GOTHICBI.TTF")),
    ("Comic Sans MS", "sans", ("comic.ttf", "comicbd.ttf", "comici.ttf", "comicz.ttf")),
    ("Microsoft Sans Serif", "sans", ("micross.ttf", None, None, None)),
]
BY_NAME = {n: (fam, files) for n, fam, files in CATALOG}


def path(fname):
    p = os.path.join(FONT_DIR, fname) if fname else None
    return p if p and os.path.exists(p) else None


def file_for(name, bold, italic):
    """Tệp phông đúng kiểu của phông name; thiếu kiểu đó thì lùi dần về kiểu gần nhất. None nếu không có phông."""
    if name not in BY_NAME:
        return None
    files = BY_NAME[name][1]
    want = (1 if bold else 0) + (2 if italic else 0)
    for i in (want, want & 2, want & 1, 0):  # đúng kiểu → bỏ đậm → bỏ nghiêng → thường
        p = path(files[i])
        if p:
            return p
    return None


_glyph = {}


def covers(name, bold, italic, text):
    """Phông name có đủ nét cho mọi ký tự của text không (Georgia, Trebuchet… thiếu chữ Việt như ạ ơ ư)."""
    from PIL import ImageFont

    p = file_for(name, bold, italic)
    if not p:
        return False
    if p not in _glyph:
        f = ImageFont.truetype(p, 24)
        _glyph[p] = (f, bytes(f.getmask("\U0010FFFF")), {})  # ký tự không có trong phông nào → ô .notdef
    f, notdef, seen = _glyph[p]
    for c in set(text):
        if c.isspace():
            continue
        if c not in seen:
            seen[c] = bytes(f.getmask(c)) != notdef
        if not seen[c]:
            return False
    return True


def installed():
    """[(tên, họ)] các phông trong danh mục đã cài bản thường."""
    return [(n, fam) for n, fam, files in CATALOG if path(files[0])]
