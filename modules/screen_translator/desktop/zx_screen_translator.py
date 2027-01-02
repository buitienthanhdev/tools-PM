"""ZEROXAI Screen Translator — ứng dụng Windows (tkinter; đóng gói .exe bằng scripts/build_screen_translator_exe.ps1).

Nút nổi → màn hình đóng băng + phủ tối (như Snipping Tool) → kéo chọn vùng → gửi tới ZEROXAI (127.0.0.1:5000
nếu đang chạy trên máy, không thì sonxit.io.vn) → popup hoặc lớp dịch tại chỗ; sao chép giữ định dạng (HTML).
Phím tắt toàn cục: Ctrl+Alt+T. Trang web mở app qua giao thức zeroxai-st://.

    python zx_screen_translator.py             # chạy ứng dụng
    python zx_screen_translator.py --selftest  # tự vẽ chữ tiếng Anh lên màn hình, chụp, dịch, in kết quả (kiểm thử)
"""

import ctypes
import io
import json
import os
import queue
import re
import sys
import threading
import time
import tkinter as tk
import webbrowser
from ctypes import wintypes
from http.cookiejar import DefaultCookiePolicy
from tkinter import ttk

import requests
from PIL import ImageGrab

PUBLIC_BASE = "https://sonxit.io.vn"


def _pick_base():
    """ZX_ST_API nếu có; không thì ZEROXAI trên máy này nếu đang chạy; không thì máy chủ công khai."""
    if os.environ.get("ZX_ST_API"):
        return os.environ["ZX_ST_API"].rstrip("/")
    try:
        r = requests.get("http://127.0.0.1:5000/api/screen-translator/health", timeout=1, proxies={"http": None, "https": None})
        if r.ok or r.status_code == 401:  # 401: đúng máy chủ ZEROXAI, chỉ là chưa đăng nhập
            return "http://127.0.0.1:5000"
    except requests.RequestException:
        pass
    return PUBLIC_BASE


BASE = _pick_base()
API = BASE + "/api/screen-translator"
HUB_PAGE = BASE + "/screen-translator"
STATE_PATH = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "ZEROXAI", "screen_translator_desktop.json")
LOGIN_PATH = os.path.join(os.path.dirname(STATE_PATH), "screen_translator.login")  # dùng chung với bản C#
LANGS = {"vi": "Tiếng Việt", "en": "English", "zh": "中文", "ja": "日本語", "ko": "한국어", "fr": "Français",
         "de": "Deutsch", "es": "Español", "th": "ไทย", "id": "Bahasa Indonesia", "pt": "Português",
         "it": "Italiano", "ru": "Русский", "ar": "العربية", "hi": "हिन्दी", "lo": "ລາວ", "km": "ខ្មែរ"}
STAGES = {"CREATED": "Đang chuẩn bị…", "PREPROCESSING": "Đang xử lý ảnh…", "OCR_PROCESSING": "Đang đọc chữ…",
          "LANGUAGE_DETECTION": "Đang nhận diện ngôn ngữ…", "TRANSLATING": "AI đang dịch…", "RESULT_MAPPING": "Đang ghép kết quả…",
          "RENDERING": "Đang dựng ảnh dịch…"}
MIN_SEL = 12
INK, MUTED, LINE, BG = "#111827", "#6b7280", "#e5e7eb", "#ffffff"
FONT = "Segoe UI"
TRANSPARENT = "#010203"  # màu khoá trong suốt cho lớp dịch tại chỗ


# ── Windows: DPI, màn hình ảo, phím tắt, một phiên bản ───────
def enable_dpi_awareness():
    """Per-monitor DPI aware: toạ độ chuột/cửa sổ = điểm ảnh vật lý trên mọi màn hình (kể cả khác tỉ lệ)."""
    try:
        ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))  # PER_MONITOR_AWARE_V2
    except (AttributeError, OSError):
        try:
            ctypes.windll.shcore.SetProcessDpiAwareness(2)
        except (AttributeError, OSError):
            ctypes.windll.user32.SetProcessDPIAware()


def virtual_screen():
    """(x, y, w, h) của toàn bộ màn hình ảo; x/y có thể âm khi màn hình phụ nằm bên trái/trên."""
    m = ctypes.windll.user32.GetSystemMetrics
    return m(76), m(77), m(78), m(79)


def normalize_rect(x0, y0, x1, y1, vs=None):
    """Hai góc kéo chuột (toạ độ màn hình ảo) → (left, top, right, bottom) đã sắp xếp và kẹp trong màn hình ảo."""
    vx, vy, vw, vh = vs or virtual_screen()
    left, right = sorted((x0, x1))
    top, bottom = sorted((y0, y1))
    left, top = max(left, vx), max(top, vy)
    right, bottom = min(right, vx + vw), min(bottom, vy + vh)
    return left, top, right, bottom


def single_instance():
    h = ctypes.windll.kernel32.CreateMutexW(None, False, "Local\\ZEROXAI-ScreenTranslator")
    return h and ctypes.windll.kernel32.GetLastError() != 183  # ERROR_ALREADY_EXISTS


def start_hotkey_thread(callback, on_clipboard=None):
    """Ctrl+Alt+T (chọn vùng) & Ctrl+Alt+C (dịch chữ đã copy) toàn cục (RegisterHotKey)."""

    def loop():
        user32 = ctypes.windll.user32
        mod = 0x0002 | 0x0001 | 0x4000  # CTRL|ALT|NOREPEAT
        ok_t = user32.RegisterHotKey(None, 1, mod, ord("T"))
        ok_c = user32.RegisterHotKey(None, 2, mod, ord("C")) if on_clipboard else False
        if not ok_t:
            print("[desktop] Ctrl+Alt+T đang bị ứng dụng khác dùng; vẫn dùng được nút nổi.")
        if on_clipboard and not ok_c:
            print("[desktop] Ctrl+Alt+C đang bị ứng dụng khác dùng.")
        if not ok_t and not ok_c:
            return
        msg = wintypes.MSG()
        while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
            if msg.message == 0x0312:  # WM_HOTKEY
                if msg.wParam == 2 and on_clipboard:
                    on_clipboard()
                else:
                    callback()

    threading.Thread(target=loop, daemon=True, name="hotkey").start()


def load_state():
    try:
        with open(STATE_PATH, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save_state(st):
    os.makedirs(os.path.dirname(STATE_PATH), exist_ok=True)
    with open(STATE_PATH, "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False)


# ── Phiên đăng nhập (chỉ cookie phiên, mã hoá theo tài khoản Windows; không lưu mật khẩu) ──
def _dpapi(name, data):
    """name = CryptProtectData | CryptUnprotectData (crypt32)."""
    class Blob(ctypes.Structure):
        _fields_ = [("n", wintypes.DWORD), ("p", ctypes.POINTER(ctypes.c_char))]

    src, out = Blob(len(data), ctypes.cast(ctypes.create_string_buffer(data, len(data)), ctypes.POINTER(ctypes.c_char))), Blob()
    if not getattr(ctypes.windll.crypt32, name)(ctypes.byref(src), None, None, None, None, 1, ctypes.byref(out)):  # 1 = không hiện hộp thoại
        raise OSError(f"{name} lỗi")
    try:
        return ctypes.string_at(out.p, out.n)
    finally:
        free = ctypes.windll.kernel32.LocalFree
        free.argtypes = [ctypes.c_void_p]
        free(out.p)


def load_login():
    """Cookie phiên đã lưu cho đúng máy chủ BASE, hoặc None."""
    try:
        with open(LOGIN_PATH, "rb") as f:
            server, cookie = _dpapi("CryptUnprotectData", f.read()).decode("utf-8").split("\n")
        return cookie if server == BASE else None
    except (OSError, ValueError):
        return None


def save_login(cookie):
    os.makedirs(os.path.dirname(LOGIN_PATH), exist_ok=True)
    with open(LOGIN_PATH, "wb") as f:
        f.write(_dpapi("CryptProtectData", f"{BASE}\n{cookie}".encode()))


# ── Runtime cục bộ ───────────────────────────────────────────
class Runtime:
    def __init__(self):
        self.token = None
        self.cookie = load_login()
        self.saved = 0.0
        self.s = requests.Session()
        self.s.trust_env = False  # không đi qua proxy hệ thống: chỉ nói chuyện với 127.0.0.1
        # Cookie tự gắn tay: phiên có cờ Secure nên requests không gửi qua http://127.0.0.1
        self.s.cookies.set_policy(DefaultCookiePolicy(allowed_domains=[]))

    def _send(self, method, url, headers=None, **kw):
        try:
            r = self.s.request(method, url, headers={**(headers or {}), **({"Cookie": self.cookie} if self.cookie else {})}, **kw)
        except requests.RequestException:
            raise RuntimeError(f"Không kết nối được ZEROXAI ({BASE}). Kiểm tra mạng rồi thử lại.") from None
        if self.cookie and r.ok:
            self._take(r)
        return r

    def _take(self, r, force=False):
        """Máy chủ gia hạn phiên ở mỗi phản hồi: dùng ngay, ghi xuống đĩa tối đa mỗi giờ một lần."""
        c = r.cookies.get("session")
        if not c:
            return
        self.cookie = f"session={c}"
        if force or time.time() - self.saved > 3600:
            self.saved = time.time()
            save_login(self.cookie)

    def sign_in(self, name, password):
        r = self._send("POST", f"{BASE}/api/auth/login", json={"email": name, "password": password}, timeout=30)
        d = _json(r)
        if not r.ok:
            raise RuntimeError(d.get("error") or f"HTTP {r.status_code}")
        if (d.get("user") or {}).get("role") != "admin":
            raise RuntimeError("Tài khoản này không phải admin nên không dùng được dịch vụ.")
        self.token = None
        self._take(r, force=True)

    def sign_out(self):
        self.token = self.cookie = None
        if os.path.exists(LOGIN_PATH):
            os.remove(LOGIN_PATH)

    def _pair(self):
        r = self._send("POST", f"{API}/pair", timeout=10)
        d = _json(r)
        if not d.get("token"):
            err = RuntimeError(d.get("error") or f"Không ghép nối được (HTTP {r.status_code})")
            err.code = d.get("code")
            raise err
        self.token = d["token"]

    def call(self, method, path, retry=True, **kw):
        if not self.token:
            self._pair()
        r = self._send(method, f"{API}{path}", headers={"X-ST-Token": self.token}, timeout=30, **kw)
        if r.status_code == 401 and retry:
            self.token = None
            return self.call(method, path, retry=False, **kw)
        d = _json(r)
        if not r.ok or d.get("ok") is False:
            err = RuntimeError(d.get("error") or f"HTTP {r.status_code}")
            err.code = d.get("code")
            raise err
        return d

    def translate(self, png_bytes, target, on_state, cancelled):
        job = self.call("POST", "/jobs", files={"image": ("region.png", png_bytes, "image/png")}, data={"target": target})["job"]
        start = time.monotonic()
        sent_cancel = False
        while time.monotonic() - start < 200:
            time.sleep(0.6)
            if cancelled() and not sent_cancel:
                self.call("POST", f"/jobs/{job['id']}/cancel")
                sent_cancel = True
            j = self.call("GET", f"/jobs/{job['id']}")["job"]
            on_state(j["state"])
            if j["state"] == "COMPLETED":
                return j["result"]
            if j["state"] in ("FAILED", "CANCELLED", "TIMEOUT"):
                err = RuntimeError(j.get("error") or j["state"])
                err.code = j.get("code") or j["state"].lower()
                raise err
        raise RuntimeError("Quá thời gian chờ kết quả.")


def _json(r):
    try:
        return r.json()
    except ValueError:  # trang lỗi HTML của tunnel
        return {}


def capture_png(rect):
    img = ImageGrab.grab(bbox=rect, all_screens=True)
    return to_png(img), img.size


def to_png(img):
    import io

    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


# ── Clipboard có định dạng (HTML + chữ thường) ───────────────
_TAG = re.compile(r"<(/?)([biu])>")
FAMILY = {"serif": "Times New Roman", "sans": "Arial"}
CSS_FAMILY = {"serif": "'Times New Roman',Times,serif", "sans": "Arial,'Segoe UI',Helvetica,sans-serif"}


def para_runs(p, original=False):
    """Đoạn → [(chữ, {"b","i","u"} đang bật)] theo định dạng gốc (thẻ trong bản dịch hoặc trong chữ gốc)."""
    from html import unescape

    st = p.get("style") or {}
    if original or not p.get("translatedText"):
        src = p.get("tagged") or ""
        if "<" not in src:
            return [(p["text"], set())]
        if st.get("marker"):
            src = f"{st['marker']} {src}"
    else:
        src = p.get("html")
        if not src:
            return [(p["translatedText"], set())]
    runs, on, pos = [], set(), 0
    for m in _TAG.finditer(src):
        if m.start() > pos:
            runs.append((unescape(src[pos:m.start()]), set(on)))
        (on.discard if m.group(1) else on.add)(m.group(2))
        pos = m.end()
    if pos < len(src):
        runs.append((unescape(src[pos:]), set(on)))
    return runs or [("", set())]


def _ctx_of(hwnd):
    u32 = ctypes.windll.user32
    buf = ctypes.create_unicode_buffer(512)
    u32.GetWindowTextW(hwnd, buf, 512)
    return (int(hwnd), buf.value)


def window_at(x, y):
    """Cửa sổ cấp cao nhất (không phải của app này) đang hiện tại điểm (x, y), theo thứ tự chồng lớp. → (hwnd, tiêu đề)."""
    u32 = ctypes.windll.user32
    u32.GetTopWindow.restype = u32.GetWindow.restype = wintypes.HWND
    h = u32.GetTopWindow(None)
    me = os.getpid()
    while h:
        pid = wintypes.DWORD()
        u32.GetWindowThreadProcessId(h, ctypes.byref(pid))
        r = wintypes.RECT()
        if pid.value != me and u32.IsWindowVisible(h) and not u32.IsIconic(h) and u32.GetWindowRect(h, ctypes.byref(r)) \
                and r.left <= x < r.right and r.top <= y < r.bottom and r.right - r.left > 1:
            ex = u32.GetWindowLongW(h, -20)  # bỏ cửa sổ trong suốt/xuyên chuột (lớp phủ của app khác)
            if not ex & 0x20:
                return _ctx_of(h)
        h = u32.GetWindow(h, 2)  # GW_HWNDNEXT
    return None


def foreground_context():
    """(hwnd, tiêu đề) của cửa sổ đang dùng, bỏ qua cửa sổ của chính app này. None nếu là cửa sổ của app."""
    u32 = ctypes.windll.user32
    hwnd = u32.GetForegroundWindow()
    if not hwnd:
        return None
    pid = wintypes.DWORD()
    u32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    if pid.value == os.getpid():
        return None
    return _ctx_of(hwnd)


def translated_png(res):
    """Ảnh dịch server dựng (data URL PNG) → bytes, hoặc None."""
    import base64

    u = (res or {}).get("translatedImage") or ""
    return base64.b64decode(u.split(",", 1)[1]) if u.startswith("data:image/png;base64,") else None


def para_size(p):
    st = p.get("style") or {}
    if st.get("size"):
        return int(st["size"])
    lines = max(1, len(p.get("blockIds") or [1]))
    return max(10, round(p["boundingBox"]["height"] / lines * 0.72))


def result_html(paragraphs, original=False):
    """HTML giữ định dạng gốc: phông (có chân/không chân), cỡ, đậm, nghiêng, gạch chân, màu, canh lề, thụt lề,
    ký hiệu đầu dòng; đậm/nghiêng riêng từng phần trong đoạn giữ bằng <b><i><u>."""
    from html import escape

    parts = []
    for p in paragraphs:
        st = p.get("style") or {}
        css = [f"font-size:{max(9, min(48, para_size(p)))}px", "margin:0 0 0.6em"]
        if st.get("font"):
            css.append(f"font-family:{CSS_FAMILY.get(st['font'], CSS_FAMILY['sans'])}")
        if st.get("bold"):
            css.append("font-weight:700")
        if st.get("italic"):
            css.append("font-style:italic")
        if st.get("underline"):
            css.append("text-decoration:underline")
        if st.get("color") and st.get("bg") and st["color"] != st["bg"]:
            css.append(f"color:{st['color']}")
            if st["bg"].lower() not in ("#ffffff", "#fefefe", "#fdfdfd"):
                css.append(f"background:{st['bg']}")
        if st.get("align") in ("center", "right"):
            css.append(f"text-align:{st['align']}")
        if st.get("indent"):
            css.append(f"margin-left:{int(st['indent'])}px")
        inner = ""
        for text, on in para_runs(p, original):
            t = escape(text).replace(chr(10), "<br>")
            for tag in ("b", "i", "u"):
                if tag in on:
                    t = f"<{tag}>{t}</{tag}>"
            inner += t
        parts.append(f'<p style="{";".join(css)}">{inner}</p>')
    return "".join(parts)


def set_clipboard(text, html=None, png=None):
    """Một lần chép, nhiều định dạng: CF_UNICODETEXT, "HTML Format" (Word/Docs/Gmail giữ định dạng) và ảnh
    (CF_DIB + "PNG" cho Paint/Photoshop/Word). Ứng dụng đích tự chọn định dạng nó hiểu."""
    k32, u32 = ctypes.windll.kernel32, ctypes.windll.user32
    k32.GlobalAlloc.restype = ctypes.c_void_p
    k32.GlobalLock.restype = ctypes.c_void_p
    k32.GlobalLock.argtypes = [ctypes.c_void_p]
    k32.GlobalUnlock.argtypes = [ctypes.c_void_p]
    u32.SetClipboardData.argtypes = [ctypes.c_uint, ctypes.c_void_p]

    def put(fmt, data):
        h = k32.GlobalAlloc(0x0002, len(data))  # GMEM_MOVEABLE
        ctypes.memmove(k32.GlobalLock(h), data, len(data))
        k32.GlobalUnlock(h)
        u32.SetClipboardData(fmt, h)

    for _ in range(10):  # clipboard có thể đang bị ứng dụng khác giữ
        if u32.OpenClipboard(None):
            break
        time.sleep(0.05)
    else:
        raise RuntimeError("Clipboard đang bận, thử lại.")
    try:
        u32.EmptyClipboard()
        put(13, (text + "\0").encode("utf-16-le"))  # CF_UNICODETEXT
        if html:
            frag = f"<html><body><!--StartFragment-->{html}<!--EndFragment--></body></html>"
            head = "Version:0.9\r\nStartHTML:{:010d}\r\nEndHTML:{:010d}\r\nStartFragment:{:010d}\r\nEndFragment:{:010d}\r\n"
            n = len(head.format(0, 0, 0, 0).encode())
            body = frag.encode("utf-8")
            sf = n + body.index(b"<!--StartFragment-->") + len(b"<!--StartFragment-->")
            ef = n + body.index(b"<!--EndFragment-->")
            put(u32.RegisterClipboardFormatW("HTML Format"), head.format(n, n + len(body), sf, ef).encode() + body + b"\0")
        if png:
            from PIL import Image

            im = Image.open(io.BytesIO(png)).convert("RGB")
            bmp = io.BytesIO()
            im.save(bmp, format="BMP")
            put(8, bmp.getvalue()[14:])  # CF_DIB = BMP bỏ BITMAPFILEHEADER
            put(u32.RegisterClipboardFormatW("PNG"), png)
    finally:
        u32.CloseClipboard()


# ── Mở từ trang web: giao thức zeroxai-st:// ─────────────────
def register_protocol():
    """Đăng ký zeroxai-st:// cho người dùng hiện tại (HKCU, không cần quyền admin) để nút trên web mở được app."""
    import winreg

    if getattr(sys, "frozen", False):
        cmd = f'"{sys.executable}" "%1"'
    else:
        pyw = os.path.join(os.path.dirname(sys.executable), "pythonw.exe")
        cmd = f'"{pyw if os.path.exists(pyw) else sys.executable}" "{os.path.abspath(__file__)}" "%1"'
    try:
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\Classes\zeroxai-st") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, "URL:ZEROXAI Screen Translator")
            winreg.SetValueEx(k, "URL Protocol", 0, winreg.REG_SZ, "")
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\Classes\zeroxai-st\shell\open\command") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, cmd)
    except OSError as e:
        print(f"[desktop] không đăng ký được zeroxai-st:// ({e})")


# ── Ứng dụng ─────────────────────────────────────────────────
class App:
    def __init__(self):
        self.root = tk.Tk()
        self.root.withdraw()
        self.scale = self.root.winfo_fpixels("1i") / 96.0
        self.state = load_state()
        self.target = self.state.get("target", "vi")
        if not self.state.get("lens"):  # bản có ảnh dịch: mặc định phủ ảnh tại chỗ (một lần, sau đó theo lựa chọn)
            self.state.update(mode="overlay", lens=True)
        self.mode = self.state.get("mode", "overlay")  # kết quả chính là ảnh dịch phủ tại chỗ
        self.rt = Runtime()
        self.ui_q = queue.Queue()
        self.sel = self.popup = self.overlay = self.login = None
        self.pinned = False
        self.last = None  # {"rect": (l,t,r,b), "result": {...}}
        self.cancel_flag = False
        self.busy = False
        self.seq = 0  # mã lượt dịch: kết quả của lượt đã bị thay thế thì bỏ qua
        self.started = 0.0
        self._build_fab()
        self.root.after(50, self._drain)

    @staticmethod
    def _safe(fn):
        try:
            fn()
        except Exception:  # noqa: BLE001
            pass

    def px(self, v):
        return int(round(v * self.scale))

    def _drain(self):
        while True:
            try:
                fn = self.ui_q.get_nowait()
            except queue.Empty:
                break
            fn()
        self.root.after(50, self._drain)

    def later(self, fn):
        self.ui_q.put(fn)

    # Nút nổi
    def _build_fab(self):
        s = self.px(46)
        self.fab = tk.Toplevel(self.root)
        self.fab.overrideredirect(True)
        self.fab.attributes("-topmost", True)
        self.fab.configure(bg=TRANSPARENT)
        self.fab.attributes("-transparentcolor", TRANSPARENT)
        c = tk.Canvas(self.fab, width=s, height=s, bg=TRANSPARENT, highlightthickness=0, cursor="hand2")
        c.pack()
        self.fab_bg = c.create_oval(1, 1, s - 1, s - 1, fill=INK, outline="")
        c.create_text(s / 2, s / 2, text="文", fill="white", font=(FONT, -self.px(20), "bold"))
        vx, vy, vw, vh = virtual_screen()
        x, y = self.state.get("fab", (vx + vw - s - self.px(24), vy + int(vh * 0.55)))
        x, y = self._clamp_fab(x, y, s)
        self.fab.geometry(f"{s}x{s}+{x}+{y}")
        drag = {}

        def down(e):
            drag.update(sx=e.x_root, sy=e.y_root, ox=self.fab.winfo_x(), oy=self.fab.winfo_y(), moved=False)

        def move(e):
            dx, dy = e.x_root - drag["sx"], e.y_root - drag["sy"]
            if abs(dx) + abs(dy) > 4:
                drag["moved"] = True
            if drag["moved"]:
                nx, ny = self._clamp_fab(drag["ox"] + dx, drag["oy"] + dy, s)
                self.fab.geometry(f"+{nx}+{ny}")

        def up(_e):
            if drag.get("moved"):
                self.state["fab"] = (self.fab.winfo_x(), self.fab.winfo_y())
                save_state(self.state)
            else:
                self.start_select()

        c.bind("<ButtonPress-1>", down)
        c.bind("<B1-Motion>", move)
        c.bind("<ButtonRelease-1>", up)
        c.bind("<Enter>", lambda _e: c.itemconfig(self.fab_bg, fill="#1f2937"))
        c.bind("<Leave>", lambda _e: c.itemconfig(self.fab_bg, fill=INK))
        menu = tk.Menu(self.fab, tearoff=0)
        menu.add_command(label="Dịch vùng màn hình (Ctrl+Alt+T)", command=self.start_select)
        menu.add_command(label="Dịch chữ đã sao chép (Ctrl+Alt+C)", command=self.translate_clipboard)
        menu.add_command(label="Cài đặt & model…", command=lambda: webbrowser.open(HUB_PAGE))
        menu.add_command(label="Đăng nhập…", command=lambda: self.rt.sign_out() if self.rt.cookie else self.ask_login())
        menu.configure(postcommand=lambda: menu.entryconfigure(3, label="Đăng xuất" if self.rt.cookie else "Đăng nhập…"))
        menu.add_separator()
        menu.add_command(label="Thoát", command=self.root.destroy)
        c.bind("<Button-3>", lambda e: menu.tk_popup(e.x_root, e.y_root))
        self._tooltip(c, "Dịch vùng màn hình · chuột phải: menu")

    def _clamp_fab(self, x, y, s):
        vx, vy, vw, vh = virtual_screen()
        return min(max(int(x), vx), vx + vw - s), min(max(int(y), vy), vy + vh - s)

    def _tooltip(self, widget, text):
        tip = {}

        def show(_e):
            if tip.get("w"):
                return
            w = tk.Toplevel(widget)
            w.overrideredirect(True)
            w.attributes("-topmost", True)
            tk.Label(w, text=text, bg=INK, fg="white", font=(FONT, 9), padx=8, pady=4).pack()
            w.update_idletasks()
            x = widget.winfo_rootx() - w.winfo_width() - self.px(8)
            w.geometry(f"+{max(virtual_screen()[0], x)}+{widget.winfo_rooty() + self.px(10)}")
            tip["w"] = w

        def hide(_e):
            if tip.get("w"):
                tip.pop("w").destroy()

        widget.bind("<Enter>", show, add="+")
        widget.bind("<Leave>", hide, add="+")
        widget.bind("<ButtonPress-1>", hide, add="+")

    # Chọn vùng
    def start_select(self):
        if self.sel:
            return
        if self.busy:  # đang dịch vùng trước → huỷ để chọn vùng mới ngay, không bắt người dùng chờ
            if getattr(self, "_job_flag", None):
                self._job_flag["cancel"] = True
            self.busy = False
            self.seq += 1
        self.close_popup()
        self.close_overlay()
        # Trong lúc người dùng kéo chọn, nhờ máy chủ khởi động bộ đọc chữ (bỏ qua lỗi: chỉ để nhanh hơn)
        threading.Thread(target=lambda: self._safe(lambda: self.rt.call("POST", "/warm")), daemon=True).start()
        from PIL import ImageEnhance, ImageTk

        # Như Snipping Tool: đóng băng màn hình, phủ tối, vùng đang chọn hiện sáng rõ
        self.fab.withdraw()
        self.root.update()
        time.sleep(0.12)
        vx, vy, vw, vh = virtual_screen()
        try:
            shot = ImageGrab.grab(all_screens=True)
        finally:
            self.fab.deiconify()
        if shot.size != (vw, vh):
            shot = shot.resize((vw, vh))
        dark = ImageTk.PhotoImage(ImageEnhance.Brightness(shot).enhance(0.45))
        self.sel = tk.Toplevel(self.root)
        self.sel.overrideredirect(True)
        self.sel.attributes("-topmost", True)
        self.sel.geometry(f"{vw}x{vh}+{vx}+{vy}")
        cv = tk.Canvas(self.sel, width=vw, height=vh, highlightthickness=0, cursor="crosshair", bd=0)
        cv.pack(fill="both", expand=True)
        cv.create_image(0, 0, anchor="nw", image=dark)
        cv.create_text(vw / 2, self.px(30), text="Kéo chuột để chọn vùng cần dịch · Esc để huỷ", fill="white",
                       font=(FONT, -self.px(15)))
        st = {"a": None, "items": [], "imgs": [dark]}

        def down(e):
            st["a"] = (e.x_root, e.y_root)

        def move(e):
            if not st["a"]:
                return
            l, t, r, b = normalize_rect(*st["a"], e.x_root, e.y_root)
            for it in st["items"]:
                cv.delete(it)
            st["imgs"] = [dark]
            st["items"] = []
            if r - l > 1 and b - t > 1:
                bright = ImageTk.PhotoImage(shot.crop((l - vx, t - vy, r - vx, b - vy)))
                st["imgs"].append(bright)
                st["items"].append(cv.create_image(l - vx, t - vy, anchor="nw", image=bright))
            st["items"].append(cv.create_rectangle(l - vx, t - vy, r - vx, b - vy, outline="#60a5fa", width=2))
            hs = self.px(4)
            for hx, hy in ((l, t), (r, t), (l, b), (r, b), ((l + r) // 2, t), ((l + r) // 2, b), (l, (t + b) // 2), (r, (t + b) // 2)):
                st["items"].append(cv.create_rectangle(hx - vx - hs, hy - vy - hs, hx - vx + hs, hy - vy + hs,
                                                       fill="white", outline="#60a5fa"))
            st["items"].append(cv.create_text(l - vx, t - vy - self.px(12), anchor="w", text=f"{r - l} × {b - t}",
                                              fill="white", font=(FONT, -self.px(12))))

        def up(e):
            if not st["a"]:
                return
            rect = normalize_rect(*st["a"], e.x_root, e.y_root)
            self.end_select()
            if rect[2] - rect[0] >= MIN_SEL and rect[3] - rect[1] >= MIN_SEL:
                l, t, r, b = rect
                self.translate(rect, png=to_png(shot.crop((l - vx, t - vy, r - vx, b - vy))))

        cv.bind("<ButtonPress-1>", down)
        cv.bind("<B1-Motion>", move)
        cv.bind("<ButtonRelease-1>", up)
        self.sel.bind("<Escape>", lambda _e: self.end_select())
        self.sel.focus_force()

    def end_select(self):
        if self.sel:
            self.sel.destroy()
            self.sel = None
            self.root.update()

    # Chụp + dịch
    def translate(self, rect, png=None):
        if png is None:  # "Dịch lại": chụp lại vùng cũ
            png = self.last["png"] if self.last and self.last.get("rect") == rect and self.last.get("png") else None
        if png is None:
            self.fab.withdraw()  # không để nút nổi lọt vào ảnh
            self.root.update()
            time.sleep(0.15)
            try:
                png, _size = capture_png(rect)
            finally:
                self.fab.deiconify()
        self.last = {"rect": rect, "result": None, "png": png}
        # Ngữ cảnh = cửa sổ nằm dưới vùng chọn (+ tiêu đề): đổi sang tab/ứng dụng khác → đóng kết quả
        self.ctx = window_at((rect[0] + rect[2]) // 2, (rect[1] + rect[3]) // 2)
        self.cancel_flag = False
        self.busy = True
        self.seq += 1
        seq = self.seq
        self.started = time.monotonic()
        self.stage = "CREATED"
        self.show_popup(loading="CREATED")
        self._tick(seq)
        target = self.target
        flag = {"cancel": False}
        self._job_flag = flag

        def on_state(s):
            self.later(lambda: self._set_stage(seq, s))

        def work():
            try:
                res = self.rt.translate(png, target, on_state, lambda: flag["cancel"] or (self.seq != seq))
                self.later(lambda: self._done(res) if self.seq == seq else None)
            except Exception as e:  # noqa: BLE001 — mọi lỗi đều hiện cho người dùng
                code, msg = getattr(e, "code", None), str(e)
                self.later(lambda: self._fail(msg, code) if self.seq == seq else None)

        threading.Thread(target=work, daemon=True).start()

    def _set_stage(self, seq, s):
        if self.seq == seq and self.busy and s != getattr(self, "stage", None):
            self.stage = s
            self.show_popup(loading=s)

    def _tick(self, seq):
        """Cập nhật số giây đang chờ trên popup mỗi giây (người dùng biết app không bị treo)."""
        if self.seq != seq or not self.busy or not self.popup:
            return
        lab = getattr(self, "elapsed_lab", None)
        if lab is not None and lab.winfo_exists():
            lab.configure(text=f"{time.monotonic() - self.started:.0f} giây")
        self.root.after(1000, lambda: self._tick(seq))

    def _done(self, res):
        self.busy = False
        self.last["result"] = res
        if self.mode == "overlay" and (res.get("translatedImage") or any(p.get("translatedText") for p in res["paragraphs"])):
            self.close_popup()
            self.show_overlay()
        else:
            self.show_popup(result=res)

    def ask_login(self, done=None):
        """Hộp đăng nhập admin; xong thì gọi done(). Mật khẩu chỉ gửi đi một lần, không lưu."""
        if self.login and self.login.winfo_exists():
            self.login.destroy()
        w = self.login = tk.Toplevel(self.root)
        w.title(f"Đăng nhập {BASE.split('//')[-1]}")
        w.configure(bg=BG, padx=self.px(20), pady=self.px(14))
        w.resizable(False, False)
        w.attributes("-topmost", True)
        w.bind("<Escape>", lambda _e: w.destroy())

        def label(text, fg=INK):
            lab = tk.Label(w, text=text, bg=BG, fg=fg, font=(FONT, 10), anchor="w", justify="left", wraplength=self.px(300))
            lab.pack(fill="x", pady=(self.px(6), 0))
            return lab

        def entry(**kw):
            e = tk.Entry(w, font=(FONT, 11), width=34, relief="solid", bd=1, **kw)
            e.pack(fill="x", ipady=self.px(3))
            return e

        label("Tài khoản admin, chỉ cần nhập một lần.", MUTED)
        label("Tên đăng nhập")
        name = entry()
        label("Mật khẩu")
        pw = entry(show="●")
        err = label("", "#b91c1c")

        def finish(e):
            if not w.winfo_exists():
                return
            if e is None:
                w.destroy()
                if done:
                    done()
                return
            err.configure(text=str(e))
            ok.configure(state="normal")
            pw.focus_set()
            pw.selection_range(0, "end")

        def submit(_e=None):
            if str(ok["state"]) == "disabled":
                return
            ok.configure(state="disabled")
            err.configure(text="")
            who, secret = name.get().strip(), pw.get()

            def work():
                e = None
                try:
                    self.rt.sign_in(who, secret)
                except Exception as ex:  # noqa: BLE001 — mọi lỗi đều hiện trong hộp
                    e = ex
                self.later(lambda: finish(e))

            threading.Thread(target=work, daemon=True).start()

        ok = tk.Button(w, text="Đăng nhập", command=submit, relief="flat", bg=INK, fg="white", activebackground="#1f2937",
                       activeforeground="white", font=(FONT, 10), cursor="hand2")
        ok.pack(fill="x", pady=(self.px(8), 0), ipady=self.px(4))
        w.bind("<Return>", submit)
        w.update_idletasks()
        w.geometry(f"+{(w.winfo_screenwidth() - w.winfo_reqwidth()) // 2}+{(w.winfo_screenheight() - w.winfo_reqheight()) // 2}")
        w.after(30, lambda: (w.focus_force(), name.focus_set()))

    def _fail(self, msg, code):
        self.busy = False
        if code == "login_required":
            seq = self.seq
            msg = "Cần đăng nhập tài khoản admin ZEROXAI để dịch."
            self.ask_login(lambda: self.translate(self.last["rect"]) if self.seq == seq else None)  # dịch tiếp đúng ảnh vùng vừa chọn
        self.show_popup(error=msg, code=code)

    # Popup
    def close_popup(self):
        if self.popup:
            self.popup.destroy()
            self.popup = None

    def show_popup(self, loading=None, result=None, error=None, code=None, original=False):
        if not self.popup:
            # Thẻ không viền như ảnh mẫu (không thanh tiêu đề Windows); kéo bằng phần đầu thẻ
            outer = tk.Toplevel(self.root)
            outer.overrideredirect(True)
            outer.configure(bg="#d1d5db")
            outer.attributes("-topmost", True)
            outer.bind("<Escape>", lambda _e: self.close_popup())
            outer.bind("<FocusOut>", lambda _e: self.root.after(150, self._maybe_autoclose))
            w, h = self.px(440), self.px(320)
            x, y = self._place_card(w, h)
            outer.geometry(f"{w}x{h}+{x}+{y}")
            self.popup = outer
            self.card = tk.Frame(outer, bg=BG)
            self.card.pack(fill="both", expand=True, padx=1, pady=1)
            outer.after(30, outer.focus_force)
        for ch in self.card.winfo_children():
            ch.destroy()
        p = self.card
        hd = tk.Frame(p, bg=BG, cursor="fleur")
        hd.pack(fill="x", padx=self.px(12), pady=(self.px(10), self.px(6)))
        drag = {}
        hd.bind("<ButtonPress-1>", lambda e: drag.update(x=e.x_root - self.popup.winfo_x(), y=e.y_root - self.popup.winfo_y()))
        hd.bind("<B1-Motion>", lambda e: self.popup.geometry(f"+{e.x_root - drag['x']}+{e.y_root - drag['y']}"))
        src = (result or {}).get("sourceLanguage")
        tk.Label(hd, text=f"{LANGS.get(src, src) if src else 'Tự nhận diện'} →", bg=BG, fg="#374151",
                 font=(FONT, 10, "bold")).pack(side="left")
        cb = ttk.Combobox(hd, values=list(LANGS.values()), state="readonly", width=12)
        cb.set(LANGS.get(self.target, self.target))
        cb.pack(side="left", padx=self.px(6))
        cb.bind("<<ComboboxSelected>>", lambda _e: self._set_target(list(LANGS)[cb.current()]))
        tk.Button(hd, text="✕", relief="flat", bg=BG, command=self.close_popup, cursor="hand2").pack(side="right")
        tk.Button(hd, text="📌" if not self.pinned else "📍", relief="flat", bg="#e0ebff" if self.pinned else BG,
                  command=lambda: self._toggle_pin(result, original), cursor="hand2").pack(side="right")
        tk.Frame(p, bg=LINE, height=1).pack(fill="x")
        ft = tk.Frame(p, bg=BG)
        ft.pack(side="bottom", fill="x", padx=self.px(12), pady=self.px(10))
        tk.Frame(p, bg=LINE, height=1).pack(side="bottom", fill="x")

        def btn(text, cmd, primary=False, state="normal"):
            tk.Button(ft, text=text, command=cmd, relief="flat", bg=INK if primary else "#f3f4f6",
                      fg="white" if primary else INK, activebackground="#1f2937" if primary else "#e5e7eb",
                      padx=self.px(8), pady=self.px(3), font=(FONT, 9), cursor="hand2", state=state).pack(side="left", padx=(0, self.px(6)))

        body = tk.Text(p, wrap="word", relief="flat", bg=BG, fg=INK, font=(FONT, 11), padx=self.px(12),
                       pady=self.px(10), height=6, spacing3=self.px(6))
        sb = ttk.Scrollbar(p, command=body.yview)
        body.configure(yscrollcommand=sb.set)
        sb.pack(side="right", fill="y")
        body.pack(fill="both", expand=True)
        if loading:
            body.insert("end", STAGES.get(loading, "Đang xử lý…") + "\n\n")
            body.insert("end", f"Đọc chữ trên ZEROXAI ({BASE.split('//')[-1]}); phần chữ có thể gửi tới dịch vụ dịch ngoài.", "muted")
            btn("Huỷ", self._cancel)
            self.elapsed_lab = tk.Label(ft, text=f"{time.monotonic() - self.started:.0f} giây", bg=BG, fg=MUTED,
                                        font=(FONT, 9))
            self.elapsed_lab.pack(side="right")
        elif error:
            body.insert("end", error, "err")
            if code in ("model_unavailable", "not_local"):
                body.insert("end", "\n\nMở ZEROXAI → Screen Translator → Cài đặt để kiểm tra model dịch cục bộ.", "muted")
            btn("Thử lại", lambda: self.translate(self.last["rect"]), primary=True)
            btn("Đóng", self.close_popup)
        else:
            paras = result["paragraphs"]
            if not paras:
                body.insert("end", "Không tìm thấy chữ trong vùng đã chọn. Thử kéo rộng hơn hoặc phóng to chữ.", "muted")
            for i, para in enumerate(paras):
                st = para.get("style") or {}
                size = max(9, min(18, round(para_size(para) * 0.75)))  # pt, thu nhỏ cho vừa thẻ
                fam = FAMILY.get(st.get("font"), FONT)
                for j, (text, on) in enumerate(para_runs(para, original)):
                    b, it, u = st.get("bold") or "b" in on, st.get("italic") or "i" in on, st.get("underline") or "u" in on
                    tag = f"p{i}_{j}"
                    body.tag_configure(tag, font=(fam, size, ("bold" if b else "normal"), ("italic" if it else "roman"))
                                       + (("underline",) if u else ()), justify=st.get("align") or "left",
                                       lmargin1=self.px(int(st.get("indent") or 0) // 2),
                                       lmargin2=self.px(int(st.get("indent") or 0) // 2))
                    body.insert("end", text, tag)
                body.insert("end", "\n")
            warns = [w for w in result.get("warnings") or [] if paras]  # không lặp lại "không thấy chữ"
            if warns:
                body.insert("end", "\n" + "\n".join(warns), "warn")
            has_tr = any(x.get("translatedText") for x in paras)
            btn("Chép bản dịch", lambda: self._copy(False), primary=True, state="normal" if has_tr else "disabled")
            btn("Chép gốc", lambda: self._copy(True), state="normal" if paras else "disabled")
            btn("Xem bản dịch" if original else "Xem gốc", lambda: self.show_popup(result=result, original=not original),
                state="normal" if paras else "disabled")
            btn("Dịch lại", lambda: self.translate(self.last["rect"]))
            btn("Tại chỗ", self._to_overlay, state="normal" if has_tr else "disabled")
            qr_url = next((q.get("safe_url") for q in (result.get("qrCodes") or []) if q.get("safe_url")), None)
            if qr_url:
                qr_dom = next((q.get("domain") for q in (result.get("qrCodes") or []) if q.get("safe_url") == qr_url), "link QR")
                btn(f"QR: {qr_dom} ↗", lambda u=qr_url: webbrowser.open(u))
            self.copied_lab = tk.Label(ft, text="", bg=BG, fg="#047857", font=(FONT, 9))
            self.copied_lab.pack(side="right")
        body.tag_configure("muted", foreground=MUTED, font=(FONT, 9))
        body.tag_configure("err", foreground="#b91c1c")
        body.tag_configure("warn", foreground="#9a3412", font=(FONT, 9))
        body.configure(state="disabled")  # chỉ đọc nhưng vẫn bôi đen/sao chép được
        if result is not None:
            self._start_watch()

    def _place_card(self, w, h):
        """Đặt thẻ cạnh vùng chọn mà không che vùng đó: phải → trái → dưới → trên; cuối cùng kẹp trong màn hình."""
        l, t, r, b = self.last["rect"]
        vx, vy, vw, vh = virtual_screen()
        g = self.px(12)
        def clamp_y(y):
            return min(max(vy, y), vy + vh - h - self.px(48))  # chừa thanh taskbar
        def clamp_x(x):
            return min(max(vx, x), vx + vw - w)
        if r + g + w <= vx + vw:
            return r + g, clamp_y(t)
        if l - g - w >= vx:
            return l - g - w, clamp_y(t)
        if b + g + h <= vy + vh - self.px(48):
            return clamp_x(l), b + g
        if t - g - h >= vy:
            return clamp_x(l), t - g - h
        return clamp_x(r - w), clamp_y(b - h)

    def _maybe_autoclose(self):
        if self.popup and not self.pinned and not self.busy:
            try:
                focused = self.root.focus_get()
            except KeyError:  # đang mở danh sách thả xuống của Combobox (popdown) → vẫn thuộc thẻ
                return
            if focused is None or not str(focused).startswith(str(self.popup)):
                self.close_popup()

    def _toggle_pin(self, result, original):
        self.pinned = not self.pinned
        if result:
            self.show_popup(result=result, original=original)

    def _set_target(self, t):
        self.target = self.state["target"] = t
        save_state(self.state)
        if self.last and self.last.get("result"):
            self.translate(self.last["rect"])

    def _cancel(self):
        if getattr(self, "_job_flag", None):
            self._job_flag["cancel"] = True
        self.seq += 1
        self.busy = False
        self.close_popup()

    def _copy(self, original):
        res = self.last["result"]
        text = "\n\n".join(p["text"] if original or not p.get("translatedText") else p["translatedText"] for p in res["paragraphs"])
        img = self.last.get("png") if original else translated_png(res)
        try:
            set_clipboard(text, result_html(res["paragraphs"], original), img)
        except Exception:  # noqa: BLE001 — clipboard Windows lỗi thì vẫn chép chữ thường
            self.root.clipboard_clear()
            self.root.clipboard_append(text)
            self.root.update()
        lab = getattr(self, "copied_lab", None)
        if lab is not None and lab.winfo_exists():
            lab.configure(text="✓ Đã chép")
            self.root.after(1800, lambda: lab.winfo_exists() and lab.configure(text=""))

    def _to_overlay(self):
        self.mode = self.state["mode"] = "overlay"
        save_state(self.state)
        self.close_popup()
        self.show_overlay()

    # Lớp dịch tại chỗ
    def _watch_context(self):
        """Mỗi 400 ms: cửa sổ đang dùng (không tính cửa sổ của app này) đổi hẳn hoặc đổi tiêu đề — ví dụ từ tab
        YouTube sang tab GitHub — thì bản dịch không còn khớp nội dung bên dưới → tự đóng."""
        if not (self.overlay or (self.popup and not self.busy)):
            return
        u32 = ctypes.windll.user32
        ctx = getattr(self, "ctx", None)
        lost = False
        if ctx:  # cửa sổ dưới vùng dịch bị đóng/thu nhỏ hoặc đổi tiêu đề (chuyển tab) → hết ngữ cảnh
            lost = not u32.IsWindow(ctx[0]) or not u32.IsWindowVisible(ctx[0]) or u32.IsIconic(ctx[0]) \
                or _ctx_of(ctx[0])[1] != ctx[1]
        fg = foreground_context()
        if fg and self.fg0 is None:
            self.fg0 = fg
        if fg and self.fg0 and fg[0] != self.fg0[0]:  # chuyển sang ứng dụng/cửa sổ khác
            lost = True
        if lost and not self.pinned:
            self.close_overlay()
            if self.popup and not self.busy:
                self.close_popup()
            return
        self._wid = self.root.after(400, self._watch_context)

    def _start_watch(self):
        self.fg0 = None
        if getattr(self, "_wid", None):
            self.root.after_cancel(self._wid)
        self._wid = self.root.after(400, self._watch_context)

    def close_overlay(self):
        if self.overlay:
            for w in self.overlay:
                w.destroy()
            self.overlay = None

    def show_overlay(self, original=False, alpha=None):
        """Ảnh dịch (cùng ảnh với trang ZEROXAI) phủ đúng vị trí vùng đã chọn: lớp hiển thị riêng, không sửa ứng
        dụng bên dưới. Thanh công cụ nhỏ bên dưới: Gốc/Bản dịch, độ mờ, chép, kéo để dời, đóng."""
        res = self.last["result"]
        tr = translated_png(res)
        png = self.last.get("png") if original or not tr else tr
        if png:  # chưa có ảnh dịch (chữ đã ở ngôn ngữ đích, hoặc không thấy chữ) → hiện ảnh gốc kèm ghi chú
            return self._image_overlay(png, original or not tr, alpha, note=None if tr else self._no_image_note(res))
        self.close_overlay()
        l, t, r, b = self.last["rect"]
        win = tk.Toplevel(self.root)
        win.overrideredirect(True)
        win.attributes("-topmost", True)
        win.configure(bg=TRANSPARENT)
        win.attributes("-transparentcolor", TRANSPARENT)
        win.geometry(f"{r - l}x{b - t}+{l}+{t}")
        for p in res["paragraphs"]:
            bb = p["boundingBox"]
            text = "".join(t for t, _ in para_runs(p, original))
            st = p.get("style") or {}
            size = max(10, min(40, para_size(p)))
            fam = FAMILY.get(st.get("font"), FONT)
            def font(sz, fam=fam, st=st):
                return (fam, -sz, "bold" if st.get("bold") else "normal",
                        "italic" if st.get("italic") else "roman") + (("underline",) if st.get("underline") else ())
            bg = st.get("bg") or "#fbfbfd"
            fg = st.get("color") if st.get("color") and st.get("color") != bg else INK
            lab = tk.Label(win, text=text, bg=bg if bg != TRANSPARENT else "#fbfbfd", fg=fg, font=font(size),
                           justify={"center": "center", "right": "right"}.get(st.get("align"), "left"), anchor="nw",
                           wraplength=max(40, bb["width"]), padx=2, pady=0, bd=0)
            lab.place(x=bb["x"], y=bb["y"])
            win.update_idletasks()
            while size > 10 and lab.winfo_reqheight() > bb["height"] * 1.15:  # co chữ cho vừa khung gốc, tối thiểu 10px
                size -= 1
                lab.configure(font=font(size))
                win.update_idletasks()
        bar = tk.Toplevel(self.root)
        bar.overrideredirect(True)
        bar.attributes("-topmost", True)
        bar.configure(bg=INK)
        for text, cmd in (("Xem bản dịch" if original else "Xem gốc", lambda: self.show_overlay(not original)),
                          ("Xem dạng popup", self._to_popup), ("Đóng ✕", self.close_overlay)):
            tk.Button(bar, text=text, command=cmd, relief="flat", bg=INK, fg="white", activebackground="#374151",
                      activeforeground="white", font=(FONT, 9), padx=self.px(8), cursor="hand2").pack(side="left", padx=2, pady=2)
        vx, vy, vw, vh = virtual_screen()
        by = b + self.px(6) if b + self.px(40) < vy + vh else max(vy, t - self.px(36))
        bar.geometry(f"+{l}+{by}")
        for w in (win, bar):
            w.bind("<Escape>", lambda _e: self.close_overlay())
        bar.focus_force()
        self.overlay = [win, bar]

    def _no_image_note(self, res):
        if any(p.get("status") == "same_language" for p in res.get("paragraphs") or []):
            return f"Chữ đã ở {LANGS.get(self.target, self.target)}"
        if not res.get("paragraphs"):
            return "Không thấy chữ trong vùng này"
        return "Chưa dựng được ảnh dịch"

    def _image_overlay(self, png, original, alpha, note=None):
        from PIL import Image, ImageTk

        self.close_overlay()
        l, t, r, b = self.last["rect"]
        alpha = self.state.get("overlay_alpha", 1.0) if alpha is None else alpha
        im = Image.open(io.BytesIO(png)).convert("RGB")
        if im.size != (r - l, b - t):  # ảnh gửi đi là đúng vùng chọn theo điểm ảnh vật lý
            im = im.resize((r - l, b - t), Image.LANCZOS)
        win = tk.Toplevel(self.root)
        win.overrideredirect(True)
        win.attributes("-topmost", True)
        win.attributes("-alpha", alpha)
        win.geometry(f"{r - l}x{b - t}+{l}+{t}")
        photo = ImageTk.PhotoImage(im)
        lab = tk.Label(win, image=photo, bd=0, cursor="fleur")
        lab.image = photo
        lab.pack()

        def start(e):
            win._drag = (e.x_root - win.winfo_x(), e.y_root - win.winfo_y())

        def move(e):
            dx, dy = win._drag
            win.geometry(f"+{e.x_root - dx}+{e.y_root - dy}")
            place_bar()

        lab.bind("<ButtonPress-1>", start)
        lab.bind("<B1-Motion>", move)
        bar = tk.Toplevel(self.root)
        bar.overrideredirect(True)
        bar.attributes("-topmost", True)
        bar.configure(bg=LINE)  # viền 1px quanh thẻ trắng
        card = tk.Frame(bar, bg=BG, padx=self.px(6), pady=self.px(5))
        card.pack(padx=1, pady=1)
        pad = self.px(9)

        def hover(w, normal, over):
            w.bind("<Enter>", lambda _e: w.configure(bg=over))
            w.bind("<Leave>", lambda _e: w.configure(bg=normal))

        def btn(parent, text, cmd, primary=False, on=False, tip=None):
            bg = INK if primary or on else BG
            w = tk.Label(parent, text=text, bg=bg, fg="white" if primary or on else INK, font=(FONT, 9, "bold" if on else "normal"),
                         padx=pad, pady=self.px(4), cursor="hand2")
            w.bind("<Button-1>", lambda _e: cmd())
            hover(w, bg, "#1f2937" if primary or on else "#f3f4f6")
            w.pack(side="left", padx=(0, self.px(2)))
            return w

        def sep():
            tk.Frame(card, bg=LINE, width=1, height=self.px(20)).pack(side="left", padx=self.px(6))

        # Bản dịch / Gốc: nút nhóm
        seg = tk.Frame(card, bg="#f3f4f6", padx=2, pady=2)
        seg.pack(side="left")
        alpha_now = lambda: win.attributes("-alpha")  # noqa: E731
        btn(seg, "Bản dịch", lambda: original and self.show_overlay(False, alpha_now()), on=not original)
        btn(seg, "Gốc", lambda: (not original) and self.show_overlay(True, alpha_now()), on=original)
        if note:
            tk.Label(card, text=note, bg="#fef3c7", fg="#92400e", font=(FONT, 8), padx=self.px(7),
                     pady=self.px(3)).pack(side="left", padx=(self.px(6), 0))
        sep()
        # Ngôn ngữ đích: đổi là dịch lại ngay vùng này
        tk.Label(card, text="Dịch sang", bg=BG, fg=MUTED, font=(FONT, 8)).pack(side="left", padx=(0, self.px(4)))
        cb = ttk.Combobox(card, values=list(LANGS.values()), state="readonly", width=11, font=(FONT, 9))
        cb.set(LANGS.get(self.target, self.target))
        cb.pack(side="left")
        cb.bind("<<ComboboxSelected>>", lambda _e: (self.close_overlay(), self._set_target(list(LANGS)[cb.current()])))
        sep()
        # Độ rõ: 3 mức thay cho thanh trượt
        tk.Label(card, text="Độ rõ", bg=BG, fg=MUTED, font=(FONT, 8)).pack(side="left", padx=(0, self.px(4)))
        lv = tk.Frame(card, bg="#f3f4f6", padx=2, pady=2)
        lv.pack(side="left")

        def set_alpha(v):
            win.attributes("-alpha", v)
            self.state["overlay_alpha"] = v
            save_state(self.state)
            for w, val in levels:
                on = abs(val - v) < 0.01
                w.configure(bg=INK if on else "#f3f4f6", fg="white" if on else INK)
                hover(w, INK if on else "#f3f4f6", "#1f2937" if on else "#e5e7eb")

        levels = []
        for val in (1.0, 0.75, 0.5):
            on = abs(val - alpha) < 0.01
            w = tk.Label(lv, text=f"{int(val * 100)}%", bg=INK if on else "#f3f4f6", fg="white" if on else INK,
                         font=(FONT, 8), padx=self.px(6), pady=self.px(3), cursor="hand2")
            w.bind("<Button-1>", lambda _e, v=val: set_alpha(v))
            hover(w, INK if on else "#f3f4f6", "#1f2937" if on else "#e5e7eb")
            w.pack(side="left")
            levels.append((w, val))
        sep()
        btn(card, "⧉  Chép", lambda: (self._copy(original), self._flash_bar(card)), primary=True)
        btn(card, "Dạng chữ", self._to_popup)
        btn(card, "Chụp tiếp", lambda: (self.close_overlay(), self.start_select()))
        x = btn(card, "✕", self.close_overlay)
        x.configure(fg=MUTED)

        def place_bar():
            vx, vy, vw, vh = virtual_screen()
            if hasattr(win, "_drag"):
                wx, wy, wh = win.winfo_x(), win.winfo_y(), win.winfo_height()
            else:  # chưa dời: dùng đúng toạ độ vùng chọn (winfo_* có thể chưa cập nhật lúc vừa tạo cửa sổ)
                wx, wy, wh = l, t, b - t
            by = wy + wh + self.px(6) if wy + wh + self.px(40) < vy + vh else max(vy, wy - self.px(36))
            bar.geometry(f"+{max(vx, wx)}+{by}")

        win.update_idletasks()
        place_bar()
        self.root.after(60, place_bar)  # Windows có thể đặt lại vị trí cửa sổ không viền lúc hiện lần đầu
        for w in (win, bar):
            w.bind("<Escape>", lambda _e: self.close_overlay())
        self.overlay = [win, bar]
        self._start_watch()

    def _flash_bar(self, bar):
        lab = tk.Label(bar, text="✓ Đã chép", bg=BG, fg="#047857", font=(FONT, 9))
        lab.pack(side="left", padx=4)
        self.root.after(1500, lambda: lab.winfo_exists() and lab.destroy())

    def _to_popup(self):
        self.mode = self.state["mode"] = "popup"
        save_state(self.state)
        self.close_overlay()
        self.show_popup(result=self.last["result"])

    def translate_clipboard(self):
        try:
            clip_txt = (self.root.clipboard_get() or "").strip()
        except tk.TclError:
            clip_txt = ""
        if not clip_txt:
            return
        self.close_overlay()
        self.close_popup()
        vx, vy, vw, vh = virtual_screen()
        cx, cy = vx + vw // 2, vy + vh // 2
        self.last = {"rect": (cx - 10, cy - 10, cx + 10, cy + 10), "png": None, "result": None}
        seq = self.seq + 1
        self.seq = seq
        self.busy = True
        self.show_popup(loading="Đang dịch văn bản từ clipboard…")

        def work():
            try:
                d = self.rt.call("POST", "/translate-text", json={"text": clip_txt[:9500], "target": self.target})
                res = {
                    "sourceLanguage": d.get("sourceLanguage"),
                    "targetLanguage": d.get("targetLanguage"),
                    "paragraphs": d.get("paragraphs") or [],
                    "warnings": [],
                    "qrCodes": [],
                    "processingMetrics": {"totalMs": d.get("ms") or 0},
                }
                if self.seq == seq:
                    self.last["result"] = res
                    self.busy = False
                    self.later(lambda: self.show_popup(result=res))
            except Exception as ex:  # noqa: BLE001
                if self.seq == seq:
                    self.busy = False
                    self.later(lambda m=str(ex), c=getattr(ex, "code", None): self._fail(m, c))

        threading.Thread(target=work, daemon=True).start()

    def run(self):
        start_hotkey_thread(
            lambda: self.later(self.start_select),
            on_clipboard=lambda: self.later(self.translate_clipboard),
        )
        self.root.mainloop()


# ── Tự kiểm thử end-to-end ───────────────────────────────────
def selftest():
    """Vẽ một cửa sổ có chữ tiếng Anh ở vị trí biết trước, chụp đúng vùng đó bằng đường chụp của ứng dụng,
    gửi runtime thật và in kết quả. Thoát mã 0 khi có bản dịch tiếng Việt."""
    enable_dpi_awareness()
    root = tk.Tk()
    root.overrideredirect(True)
    root.attributes("-topmost", True)
    x, y, w, h = 200, 200, 760, 180
    root.geometry(f"{w}x{h}+{x}+{y}")
    root.configure(bg="white")
    tk.Label(root, text="Save your changes before closing the window.\nThe update costs $19.99 and requires version 2.4.",
             bg="white", fg="black", font=("Segoe UI", -26), justify="left").place(x=20, y=30)
    root.update()
    time.sleep(0.5)
    png, size = capture_png((x, y, x + w, y + h))
    root.destroy()
    print(f"captured {size[0]}x{size[1]} px")
    rt = Runtime()
    t0 = time.perf_counter()
    res = rt.translate(png, "vi", lambda s: print("state", s), lambda: False)
    print(f"end-to-end {time.perf_counter() - t0:.1f}s metrics={res['processingMetrics']}")
    print(json.dumps({"source": res["sourceLanguage"], "paragraphs": [{k: p.get(k) for k in ("text", "translatedText", "boundingBox")}
                                                                       for p in res["paragraphs"]], "warnings": res["warnings"]},
                     ensure_ascii=False, indent=1))
    ok = any(p.get("translatedText") for p in res["paragraphs"]) and res["sourceLanguage"] == "en"
    sys.exit(0 if ok else 1)


def main():
    if sys.stdout is None:  # bản .exe --windowed không có console
        sys.stdout = sys.stderr = open(os.devnull, "w", encoding="utf-8")
    else:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if "--selftest" in sys.argv:
        selftest()
        return
    # ZX_ST_MULTI=1: cho chạy song song bản thứ hai (kiểm thử khi người dùng đang mở một bản)
    if os.environ.get("ZX_ST_MULTI") != "1" and not single_instance():
        print("Screen Translator đang chạy.")
        return
    enable_dpi_awareness()
    register_protocol()
    app = App()
    if "--select" in sys.argv:  # mở thẳng chế độ chọn vùng (dùng cho kiểm thử tự động)
        app.root.after(800, app.start_select)
    app.run()


if __name__ == "__main__":
    main()
