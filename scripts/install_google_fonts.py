"""Tải và cài (cho người dùng Windows hiện tại, không cần quyền admin) các Google Fonts trong danh mục
modules/screen_translator/fonts.py, để Screen Translator nhận được tên phông và vẽ bản dịch bằng đúng phông đó.

Chạy: python scripts/install_google_fonts.py   (phông đã có thì bỏ qua). Giấy phép: OFL / Apache 2.0 (Google Fonts).
"""
import ctypes
import json
import os
import re
import sys
import urllib.request
import winreg

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from modules.screen_translator import fonts  # noqa: E402

STYLES = ("Regular", "Bold", "Italic", "BoldItalic")
REG_STYLE = {"Regular": "", "Bold": " Bold", "Italic": " Italic", "BoldItalic": " Bold Italic"}
# họ có bản tĩnh mang tên theo cỡ quang học
SRC = {"Inter": "Inter_18pt", "Merriweather": "Merriweather_24pt"}
UA = {"User-Agent": "Mozilla/5.0"}


def main():
    dest = fonts.USER_FONT_DIR
    os.makedirs(dest, exist_ok=True)
    key = winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows NT\CurrentVersion\Fonts")
    for name, _fam, files in fonts.CATALOG:
        if fonts.path(files[0]) and all(fonts.path(f) for f in files if f):
            continue  # đã cài (gồm 18 phông có sẵn của Windows)
        try:
            req = urllib.request.Request("https://fonts.google.com/download/list?family=" + name.replace(" ", "+"), headers=UA)
            refs = json.loads(urllib.request.urlopen(req, timeout=60).read().decode()[5:])["manifest"]["fileRefs"]
        except Exception as e:  # không phải Google Font hoặc mất mạng
            print("bỏ qua", name, e)
            continue
        src = SRC.get(name, name.replace(" ", ""))
        for st, fn in zip(STYLES, files):
            if not fn or fonts.path(fn):
                continue
            ref = next((r for r in refs if re.search(r"(?:^|/)" + re.escape(src) + "-" + st + r"\.ttf$", r["filename"])), None)
            if not ref:
                continue
            path = os.path.join(dest, fn)
            with open(path, "wb") as f:
                f.write(urllib.request.urlopen(urllib.request.Request(ref["url"], headers=UA), timeout=120).read())
            winreg.SetValueEx(key, f"{name}{REG_STYLE[st]} (TrueType)", 0, winreg.REG_SZ, path)
            ctypes.windll.gdi32.AddFontResourceW(path)
        print("đã cài", name)
    ctypes.windll.user32.SendMessageTimeoutW(0xFFFF, 0x1D, 0, 0, 2, 1000, None)  # WM_FONTCHANGE
    print("xong:", len(fonts.installed()), "/", len(fonts.CATALOG), "phông dùng được")


if __name__ == "__main__":
    main()
