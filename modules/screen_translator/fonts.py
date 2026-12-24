"""Danh mục phông dùng để nhận tên phông từ ảnh (style.py) và để vẽ bản dịch bằng đúng phông đó (render.py).

Chỉ nhận được phông có trong danh mục VÀ đã cài trên máy chủ (Fonts của Windows hoặc của người dùng): 18 phông Windows
và 69 Google Fonts phổ biến. Phông thương mại (Helvetica, SF Pro, Futura…) ra phông đã cài trông giống nhất.
"""

import os

FONT_DIR = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")
USER_FONT_DIR = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Microsoft", "Windows", "Fonts")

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
# Google Fonts phổ biến (giấy phép OFL/Apache; bỏ bản gần như trùng hình: Heebo=Roboto, Lexend Deca, Noto Sans Display), cài cho người dùng Windows bằng scripts/install_google_fonts.py
CATALOG += [
    ("Roboto", "sans", ("Roboto-Regular.ttf", "Roboto-Bold.ttf", "Roboto-Italic.ttf", "Roboto-BoldItalic.ttf")),
    ("Open Sans", "sans", ("OpenSans-Regular.ttf", "OpenSans-Bold.ttf", "OpenSans-Italic.ttf", "OpenSans-BoldItalic.ttf")),
    ("Noto Sans", "sans", ("NotoSans-Regular.ttf", "NotoSans-Bold.ttf", "NotoSans-Italic.ttf", "NotoSans-BoldItalic.ttf")),
    ("Montserrat", "sans", ("Montserrat-Regular.ttf", "Montserrat-Bold.ttf", "Montserrat-Italic.ttf", "Montserrat-BoldItalic.ttf")),
    ("Lato", "sans", ("Lato-Regular.ttf", "Lato-Bold.ttf", "Lato-Italic.ttf", "Lato-BoldItalic.ttf")),
    ("Poppins", "sans", ("Poppins-Regular.ttf", "Poppins-Bold.ttf", "Poppins-Italic.ttf", "Poppins-BoldItalic.ttf")),
    ("Inter", "sans", ("Inter-Regular.ttf", "Inter-Bold.ttf", "Inter-Italic.ttf", "Inter-BoldItalic.ttf")),
    ("Roboto Condensed", "sans", ("RobotoCondensed-Regular.ttf", "RobotoCondensed-Bold.ttf", "RobotoCondensed-Italic.ttf", "RobotoCondensed-BoldItalic.ttf")),
    ("Oswald", "sans", ("Oswald-Regular.ttf", "Oswald-Bold.ttf", None, None)),
    ("Raleway", "sans", ("Raleway-Regular.ttf", "Raleway-Bold.ttf", "Raleway-Italic.ttf", "Raleway-BoldItalic.ttf")),
    ("Nunito", "sans", ("Nunito-Regular.ttf", "Nunito-Bold.ttf", "Nunito-Italic.ttf", "Nunito-BoldItalic.ttf")),
    ("Roboto Mono", "mono", ("RobotoMono-Regular.ttf", "RobotoMono-Bold.ttf", "RobotoMono-Italic.ttf", "RobotoMono-BoldItalic.ttf")),
    ("Ubuntu", "sans", ("Ubuntu-Regular.ttf", "Ubuntu-Bold.ttf", "Ubuntu-Italic.ttf", "Ubuntu-BoldItalic.ttf")),
    ("Rubik", "sans", ("Rubik-Regular.ttf", "Rubik-Bold.ttf", "Rubik-Italic.ttf", "Rubik-BoldItalic.ttf")),
    ("Playfair Display", "serif", ("PlayfairDisplay-Regular.ttf", "PlayfairDisplay-Bold.ttf", "PlayfairDisplay-Italic.ttf", "PlayfairDisplay-BoldItalic.ttf")),
    ("Merriweather", "serif", ("Merriweather-Regular.ttf", "Merriweather-Bold.ttf", "Merriweather-Italic.ttf", "Merriweather-BoldItalic.ttf")),
    ("Noto Serif", "serif", ("NotoSerif-Regular.ttf", "NotoSerif-Bold.ttf", "NotoSerif-Italic.ttf", "NotoSerif-BoldItalic.ttf")),
    ("PT Sans", "sans", ("PTSans-Regular.ttf", "PTSans-Bold.ttf", "PTSans-Italic.ttf", "PTSans-BoldItalic.ttf")),
    ("Roboto Slab", "serif", ("RobotoSlab-Regular.ttf", "RobotoSlab-Bold.ttf", None, None)),
    ("Work Sans", "sans", ("WorkSans-Regular.ttf", "WorkSans-Bold.ttf", "WorkSans-Italic.ttf", "WorkSans-BoldItalic.ttf")),
    ("Kanit", "sans", ("Kanit-Regular.ttf", "Kanit-Bold.ttf", "Kanit-Italic.ttf", "Kanit-BoldItalic.ttf")),
    ("Lora", "serif", ("Lora-Regular.ttf", "Lora-Bold.ttf", "Lora-Italic.ttf", "Lora-BoldItalic.ttf")),
    ("Fira Sans", "sans", ("FiraSans-Regular.ttf", "FiraSans-Bold.ttf", "FiraSans-Italic.ttf", "FiraSans-BoldItalic.ttf")),
    ("Quicksand", "sans", ("Quicksand-Regular.ttf", "Quicksand-Bold.ttf", None, None)),
    ("Mulish", "sans", ("Mulish-Regular.ttf", "Mulish-Bold.ttf", "Mulish-Italic.ttf", "Mulish-BoldItalic.ttf")),
    ("Barlow", "sans", ("Barlow-Regular.ttf", "Barlow-Bold.ttf", "Barlow-Italic.ttf", "Barlow-BoldItalic.ttf")),
    ("DM Sans", "sans", ("DMSans-Regular.ttf", "DMSans-Bold.ttf", "DMSans-Italic.ttf", "DMSans-BoldItalic.ttf")),
    ("Manrope", "sans", ("Manrope-Regular.ttf", "Manrope-Bold.ttf", None, None)),
    ("Source Sans 3", "sans", ("SourceSans3-Regular.ttf", "SourceSans3-Bold.ttf", "SourceSans3-Italic.ttf", "SourceSans3-BoldItalic.ttf")),
    ("Source Serif 4", "serif", ("SourceSerif4-Regular.ttf", "SourceSerif4-Bold.ttf", "SourceSerif4-Italic.ttf", "SourceSerif4-BoldItalic.ttf")),
    ("Libre Baskerville", "serif", ("LibreBaskerville-Regular.ttf", "LibreBaskerville-Bold.ttf", "LibreBaskerville-Italic.ttf", "LibreBaskerville-BoldItalic.ttf")),
    ("Josefin Sans", "sans", ("JosefinSans-Regular.ttf", "JosefinSans-Bold.ttf", "JosefinSans-Italic.ttf", "JosefinSans-BoldItalic.ttf")),
    ("Inconsolata", "mono", ("Inconsolata-Regular.ttf", "Inconsolata-Bold.ttf", None, None)),
    ("IBM Plex Sans", "sans", ("IBMPlexSans-Regular.ttf", "IBMPlexSans-Bold.ttf", "IBMPlexSans-Italic.ttf", "IBMPlexSans-BoldItalic.ttf")),
    ("IBM Plex Serif", "serif", ("IBMPlexSerif-Regular.ttf", "IBMPlexSerif-Bold.ttf", "IBMPlexSerif-Italic.ttf", "IBMPlexSerif-BoldItalic.ttf")),
    ("IBM Plex Mono", "mono", ("IBMPlexMono-Regular.ttf", "IBMPlexMono-Bold.ttf", "IBMPlexMono-Italic.ttf", "IBMPlexMono-BoldItalic.ttf")),
    ("Karla", "sans", ("Karla-Regular.ttf", "Karla-Bold.ttf", "Karla-Italic.ttf", "Karla-BoldItalic.ttf")),
    ("EB Garamond", "serif", ("EBGaramond-Regular.ttf", "EBGaramond-Bold.ttf", "EBGaramond-Italic.ttf", "EBGaramond-BoldItalic.ttf")),
    ("Crimson Text", "serif", ("CrimsonText-Regular.ttf", "CrimsonText-Bold.ttf", "CrimsonText-Italic.ttf", "CrimsonText-BoldItalic.ttf")),
    ("Libre Franklin", "sans", ("LibreFranklin-Regular.ttf", "LibreFranklin-Bold.ttf", "LibreFranklin-Italic.ttf", "LibreFranklin-BoldItalic.ttf")),
    ("Bitter", "serif", ("Bitter-Regular.ttf", "Bitter-Bold.ttf", "Bitter-Italic.ttf", "Bitter-BoldItalic.ttf")),
    ("Cabin", "sans", ("Cabin-Regular.ttf", "Cabin-Bold.ttf", "Cabin-Italic.ttf", "Cabin-BoldItalic.ttf")),
    ("Archivo", "sans", ("Archivo-Regular.ttf", "Archivo-Bold.ttf", "Archivo-Italic.ttf", "Archivo-BoldItalic.ttf")),
    ("Titillium Web", "sans", ("TitilliumWeb-Regular.ttf", "TitilliumWeb-Bold.ttf", "TitilliumWeb-Italic.ttf", "TitilliumWeb-BoldItalic.ttf")),
    ("PT Serif", "serif", ("PTSerif-Regular.ttf", "PTSerif-Bold.ttf", "PTSerif-Italic.ttf", "PTSerif-BoldItalic.ttf")),
    ("Dosis", "sans", ("Dosis-Regular.ttf", "Dosis-Bold.ttf", None, None)),
    ("Space Grotesk", "sans", ("SpaceGrotesk-Regular.ttf", "SpaceGrotesk-Bold.ttf", None, None)),
    ("Outfit", "sans", ("Outfit-Regular.ttf", "Outfit-Bold.ttf", None, None)),
    ("Plus Jakarta Sans", "sans", ("PlusJakartaSans-Regular.ttf", "PlusJakartaSans-Bold.ttf", "PlusJakartaSans-Italic.ttf", "PlusJakartaSans-BoldItalic.ttf")),
    ("Lexend", "sans", ("Lexend-Regular.ttf", "Lexend-Bold.ttf", None, None)),
    ("Be Vietnam Pro", "sans", ("BeVietnamPro-Regular.ttf", "BeVietnamPro-Bold.ttf", "BeVietnamPro-Italic.ttf", "BeVietnamPro-BoldItalic.ttf")),
    ("Exo 2", "sans", ("Exo2-Regular.ttf", "Exo2-Bold.ttf", "Exo2-Italic.ttf", "Exo2-BoldItalic.ttf")),
    ("Fira Code", "mono", ("FiraCode-Regular.ttf", "FiraCode-Bold.ttf", None, None)),
    ("JetBrains Mono", "mono", ("JetBrainsMono-Regular.ttf", "JetBrainsMono-Bold.ttf", "JetBrainsMono-Italic.ttf", "JetBrainsMono-BoldItalic.ttf")),
    ("Source Code Pro", "mono", ("SourceCodePro-Regular.ttf", "SourceCodePro-Bold.ttf", "SourceCodePro-Italic.ttf", "SourceCodePro-BoldItalic.ttf")),
    ("Cormorant Garamond", "serif", ("CormorantGaramond-Regular.ttf", "CormorantGaramond-Bold.ttf", "CormorantGaramond-Italic.ttf", "CormorantGaramond-BoldItalic.ttf")),
    ("Oxygen", "sans", ("Oxygen-Regular.ttf", "Oxygen-Bold.ttf", None, None)),
    ("Arvo", "serif", ("Arvo-Regular.ttf", "Arvo-Bold.ttf", "Arvo-Italic.ttf", "Arvo-BoldItalic.ttf")),
    ("Prompt", "sans", ("Prompt-Regular.ttf", "Prompt-Bold.ttf", "Prompt-Italic.ttf", "Prompt-BoldItalic.ttf")),
    ("Mukta", "sans", ("Mukta-Regular.ttf", "Mukta-Bold.ttf", None, None)),
    ("Barlow Condensed", "sans", ("BarlowCondensed-Regular.ttf", "BarlowCondensed-Bold.ttf", "BarlowCondensed-Italic.ttf", "BarlowCondensed-BoldItalic.ttf")),
    ("Signika", "sans", ("Signika-Regular.ttf", "Signika-Bold.ttf", None, None)),
    ("Asap", "sans", ("Asap-Regular.ttf", "Asap-Bold.ttf", "Asap-Italic.ttf", "Asap-BoldItalic.ttf")),
    ("Overpass", "sans", ("Overpass-Regular.ttf", "Overpass-Bold.ttf", "Overpass-Italic.ttf", "Overpass-BoldItalic.ttf")),
    ("Varela Round", "sans", ("VarelaRound-Regular.ttf", None, None, None)),
    ("Questrial", "sans", ("Questrial-Regular.ttf", None, None, None)),
    ("Alegreya", "serif", ("Alegreya-Regular.ttf", "Alegreya-Bold.ttf", "Alegreya-Italic.ttf", "Alegreya-BoldItalic.ttf")),
    ("Domine", "serif", ("Domine-Regular.ttf", "Domine-Bold.ttf", None, None)),
    ("Spectral", "serif", ("Spectral-Regular.ttf", "Spectral-Bold.ttf", "Spectral-Italic.ttf", "Spectral-BoldItalic.ttf")),
]
BY_NAME = {n: (fam, files) for n, fam, files in CATALOG}


def path(fname):
    for d in (FONT_DIR, USER_FONT_DIR):
        p = os.path.join(d, fname) if fname else None
        if p and os.path.exists(p):
            return p
    return None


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
