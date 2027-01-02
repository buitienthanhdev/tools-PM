"""ZEROXAI — QR Screen Snip (Windows Desktop Floating Button & Snipping Tool).

Nút nổi tròn luôn nằm trên mọi ứng dụng Windows → bấm 1 cái (hoặc nhấn Ctrl+Alt+Q)
→ đóng băng màn hình & phủ tối (như Snipping Tool) → kéo chọn vùng chứa mã QR
→ xem trước tên miền/link an toàn, sao chép hoặc mở link ngay.

Chế độ chạy:
  pythonw zx_qr_snip.py            # Chế độ thường trú: nút nổi tròn + phím tắt toàn cục Ctrl+Alt+Q
  pythonw zx_qr_snip.py --snip     # Mở ngay vùng cắt (nếu nút nổi đang chạy thì đánh thức nó)
  pythonw zx_qr_snip.py --once     # Chụp & quét QR 1 lần rồi tự thoát
  python  zx_qr_snip.py --selftest # Tự kiểm tra bộ giải mã QR
"""

from __future__ import annotations

import ctypes
import json
import os
import queue
import sys
import threading
import time
import tkinter as tk
import webbrowser
from ctypes import wintypes

from PIL import Image, ImageEnhance, ImageGrab, ImageTk

# Import shared decoder whether running from repo or standalone ZIP
_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)
try:
    import decoder
except ImportError:
    _PARENT = os.path.dirname(_HERE)
    if _PARENT not in sys.path:
        sys.path.insert(0, _PARENT)
    import decoder

STATE_PATH = os.path.join(
    os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"),
    "ZEROXAI",
    "qr_snip_state.json",
)
HUB_PAGE = "http://127.0.0.1:5000/qr-scanner"
MUTEX_NAME = "Local\\ZEROXAI-QRSnip"
TRIGGER_EVENT_NAME = "Local\\ZEROXAI-QRSnip-Trigger"
RUN_KEY_PATH = r"Software\Microsoft\Windows\CurrentVersion\Run"
RUN_VALUE_NAME = "ZEROXAI_QRSnip"
PROTOCOL_NAME = "zeroxai-qr"

MIN_SEL = 12
FONT = "Segoe UI"
TRANSPARENT = "#010203"
BG = "#0f172a"
CARD = "#1e293b"
BORDER = "#334155"
FG = "#f8fafc"
MUTED = "#94a3b8"
ACCENT = "#38bdf8"
ACCENT_HOVER = "#7dd3fc"
ACCENT_DARK = "#0284c7"
GREEN = "#22c55e"
AMBER = "#f59e0b"
RED = "#ef4444"


def enable_dpi_awareness() -> None:
    try:
        ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    except (AttributeError, OSError):
        try:
            ctypes.windll.shcore.SetProcessDpiAwareness(2)
        except (AttributeError, OSError):
            try:
                ctypes.windll.user32.SetProcessDPIAware()
            except (AttributeError, OSError):
                pass


def dpi_scale() -> float:
    try:
        dpi = ctypes.windll.user32.GetDpiForSystem()
        if dpi and dpi > 0:
            return max(1.0, min(2.5, dpi / 96.0))
    except (AttributeError, OSError):
        pass
    return 1.0


def virtual_screen() -> tuple[int, int, int, int]:
    m = ctypes.windll.user32.GetSystemMetrics
    return int(m(76)), int(m(77)), int(m(78)), int(m(79))


def single_instance():
    h = ctypes.windll.kernel32.CreateMutexW(None, False, MUTEX_NAME)
    if not h or ctypes.windll.kernel32.GetLastError() == 183:
        return None
    return h


def signal_existing_instance() -> bool:
    """Wake up an already-running QR FAB instance via Win32 named event."""
    k32 = ctypes.windll.kernel32
    ev = k32.OpenEventW(0x0002, False, TRIGGER_EVENT_NAME)  # EVENT_MODIFY_STATE
    if not ev:
        return False
    try:
        return bool(k32.SetEvent(ev))
    finally:
        k32.CloseHandle(ev)


def start_trigger_listener(callback):
    """Listen on Win32 named event so web/CLI/protocol calls trigger instant snipping."""
    k32 = ctypes.windll.kernel32
    ev = k32.CreateEventW(None, False, False, TRIGGER_EVENT_NAME)
    if not ev:
        return None

    def loop():
        while True:
            rc = k32.WaitForSingleObject(ev, 0xFFFFFFFF)
            if rc == 0:
                callback()
            else:
                break

    threading.Thread(target=loop, daemon=True).start()
    return ev


def _launcher_command(extra: str = "") -> str:
    if getattr(sys, "frozen", False):
        return f'"{sys.executable}"{extra}'
    pyw = os.path.join(os.path.dirname(sys.executable), "pythonw.exe")
    exe = pyw if os.path.exists(pyw) else sys.executable
    return f'"{exe}" "{os.path.abspath(__file__)}"{extra}'


def register_protocol() -> None:
    """Register zeroxai-qr:// URL handler in HKCU (no admin required)."""
    try:
        import winreg

        cmd = _launcher_command(' "%1"')
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"Software\Classes\{PROTOCOL_NAME}") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, "URL:ZEROXAI QR Screen Snip")
            winreg.SetValueEx(k, "URL Protocol", 0, winreg.REG_SZ, "")
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"Software\Classes\{PROTOCOL_NAME}\shell\open\command") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, cmd)
    except OSError:
        pass


def is_autostart_enabled() -> bool:
    try:
        import winreg

        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY_PATH, 0, winreg.KEY_READ) as k:
            winreg.QueryValueEx(k, RUN_VALUE_NAME)
            return True
    except OSError:
        return False


def set_autostart(enabled: bool) -> bool:
    try:
        import winreg

        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, RUN_KEY_PATH) as k:
            if enabled:
                winreg.SetValueEx(k, RUN_VALUE_NAME, 0, winreg.REG_SZ, _launcher_command())
            else:
                try:
                    winreg.DeleteValue(k, RUN_VALUE_NAME)
                except FileNotFoundError:
                    pass
        return True
    except OSError:
        return False


def load_state() -> dict:
    try:
        with open(STATE_PATH, encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            return data
    except (OSError, ValueError):
        pass
    return {"auto_open": False, "fab_x": None, "fab_y": None}


def save_state(state: dict) -> None:
    try:
        os.makedirs(os.path.dirname(STATE_PATH), exist_ok=True)
        tmp = STATE_PATH + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(state, f, ensure_ascii=False, indent=2)
        os.replace(tmp, STATE_PATH)
    except OSError:
        pass


def start_hotkey_thread(callback) -> None:
    """Register global Windows hotkey Ctrl+Alt+Q."""

    def loop():
        user32 = ctypes.windll.user32
        mod_ctrl, mod_alt, mod_norepeat = 0x0002, 0x0001, 0x4000
        if not user32.RegisterHotKey(None, 1, mod_ctrl | mod_alt | mod_norepeat, ord("Q")):
            return
        msg = wintypes.MSG()
        while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) != 0:
            if msg.message == 0x0312:  # WM_HOTKEY
                callback()

    threading.Thread(target=loop, daemon=True).start()


def draw_qr_vector_icon(cv: tk.Canvas, cx: float, cy: float, size: float, color: str = FG) -> None:
    """Draw a crisp minimalist QR finder-pattern icon directly onto a Tk Canvas."""
    half = size / 2.0
    x0, y0 = cx - half, cy - half
    box = size * 0.36
    gap = size - box
    lw = max(1.6, size * 0.085)

    def finder(fx: float, fy: float):
        cv.create_rectangle(fx, fy, fx + box, fy + box, outline=color, width=lw)
        pad = box * 0.32
        cv.create_rectangle(fx + pad, fy + pad, fx + box - pad, fy + box - pad, fill=color, outline="")

    # 3 corner finder squares
    finder(x0, y0)
    finder(x0 + gap, y0)
    finder(x0, y0 + gap)

    # Bottom-right data modules (clean 2x2 QR motif)
    dx, dy = x0 + gap, y0 + gap
    m = box * 0.36
    cv.create_rectangle(dx, dy, dx + m, dy + m, fill=ACCENT, outline="")
    cv.create_rectangle(dx + box - m, dy, dx + box, dy + m, fill=color, outline="")
    cv.create_rectangle(dx, dy + box - m, dx + m, dy + box, fill=color, outline="")
    cv.create_rectangle(dx + box - m, dy + box - m, dx + box, dy + box, fill=ACCENT, outline="")


class SnipOverlay:
    """Fullscreen Snipping Tool overlay with dimmed backdrop & crisp live cutout."""

    def __init__(self, master: tk.Misc, on_done, on_cancel):
        self.master = master
        self.on_done = on_done
        self.on_cancel = on_cancel
        self.vx, self.vy, self.vw, self.vh = virtual_screen()

        try:
            self.raw_img = ImageGrab.grab(all_screens=True).convert("RGB")
        except TypeError:
            self.raw_img = ImageGrab.grab().convert("RGB")
        self.dim_img = ImageEnhance.Brightness(self.raw_img).enhance(0.42)
        self.dim_tk = ImageTk.PhotoImage(self.dim_img)
        self.crop_tk = None

        self.start_xy = None
        self.sel_rect = None
        self.cutout_id = None
        self.border_id = None
        self.dim_label_id = None

        win = tk.Toplevel(master)
        self.win = win
        win.overrideredirect(True)
        win.attributes("-topmost", True)
        win.geometry(f"{self.vw}x{self.vh}+{self.vx}+{self.vy}")
        win.configure(bg="#000000", cursor="crosshair")

        cv = tk.Canvas(win, width=self.vw, height=self.vh, highlightthickness=0, bg="#000000", cursor="crosshair")
        cv.pack(fill="both", expand=True)
        self.cv = cv
        cv.create_image(0, 0, anchor="nw", image=self.dim_tk)

        hint_x = max(260, self.vw // 2)
        cv.create_rectangle(hint_x - 260, 22, hint_x + 260, 60, fill="#0f172a", outline=ACCENT, width=1.5)
        cv.create_text(
            hint_x,
            41,
            text="Kéo chọn vùng chứa mã QR  ·  Chuột phải chọn lại  ·  ESC hủy",
            fill=FG,
            font=(FONT, 10, "bold"),
        )

        cv.bind("<ButtonPress-1>", self._on_press)
        cv.bind("<B1-Motion>", self._on_drag)
        cv.bind("<ButtonRelease-1>", self._on_release)
        cv.bind("<ButtonPress-3>", self._on_right_click)
        win.bind("<Escape>", lambda e: self._cancel())
        win.focus_force()
        win.grab_set()

    def _clear_selection(self):
        for attr in ("cutout_id", "border_id", "dim_label_id"):
            cid = getattr(self, attr, None)
            if cid is not None:
                self.cv.delete(cid)
                setattr(self, attr, None)
        self.sel_rect = None
        self.crop_tk = None

    def _on_right_click(self, _e):
        if self.start_xy or self.sel_rect:
            self.start_xy = None
            self._clear_selection()
        else:
            self._cancel()

    def _on_press(self, e):
        self._clear_selection()
        self.start_xy = (e.x, e.y)

    def _on_drag(self, e):
        if not self.start_xy:
            return
        x0, y0 = self.start_xy
        x1, y1 = max(0, min(self.vw, e.x)), max(0, min(self.vh, e.y))
        lx, rx = sorted((x0, x1))
        ty, by = sorted((y0, y1))
        w, h = rx - lx, by - ty
        if w < 2 or h < 2:
            return

        self._clear_selection()
        sx = self.raw_img.width / max(1, self.vw)
        sy = self.raw_img.height / max(1, self.vh)
        box = (int(lx * sx), int(ty * sy), max(int(lx * sx) + 1, int(rx * sx)), max(int(ty * sy) + 1, int(by * sy)))
        piece = self.raw_img.crop(box)
        if piece.size != (w, h):
            piece = piece.resize((w, h), Image.NEAREST)
        self.crop_tk = ImageTk.PhotoImage(piece)
        self.cutout_id = self.cv.create_image(lx, ty, anchor="nw", image=self.crop_tk)
        self.border_id = self.cv.create_rectangle(lx, ty, rx, by, outline=ACCENT, width=2)

        ly = ty - 16 if ty > 28 else by + 16
        self.dim_label_id = self.cv.create_text(
            lx + 42,
            ly,
            text=f"{w} × {h} px",
            fill=ACCENT,
            font=(FONT, 9, "bold"),
        )
        self.sel_rect = (lx, ty, rx, by)

    def _on_release(self, _e):
        if not self.start_xy or not self.sel_rect:
            self.start_xy = None
            return
        lx, ty, rx, by = self.sel_rect
        self.start_xy = None
        if rx - lx < MIN_SEL or by - ty < MIN_SEL:
            self._clear_selection()
            return

        sx = self.raw_img.width / max(1, self.vw)
        sy = self.raw_img.height / max(1, self.vh)
        box = (
            max(0, int(round(lx * sx))),
            max(0, int(round(ty * sy))),
            min(self.raw_img.width, int(round(rx * sx))),
            min(self.raw_img.height, int(round(by * sy))),
        )
        crop = self.raw_img.crop(box)
        try:
            self.win.grab_release()
        except tk.TclError:
            pass
        self.win.destroy()
        self.on_done(crop)

    def _cancel(self):
        try:
            self.win.grab_release()
        except tk.TclError:
            pass
        self.win.destroy()
        self.on_cancel()


class ResultPopup:
    """Clean result window showing cropped QR preview, safe URL badge, auto-open toggle & shortcuts."""

    def __init__(self, master: tk.Misc, crop_img: Image.Image, res: dict, state: dict, on_rescan, on_close):
        self.master = master
        self.state = state
        self.on_rescan = on_rescan
        self.on_close = on_close
        self.items = res.get("items") or []
        self.primary_url = next((x.get("safe_url") for x in self.items if x.get("safe_url")), None)
        self.primary_text = self.items[0]["text"] if self.items else ""
        self.auto_opened = False

        safe_urls = [x.get("safe_url") for x in self.items if x.get("safe_url")]
        if state.get("auto_open") and len(safe_urls) == 1:
            webbrowser.open(safe_urls[0])
            self.auto_opened = True

        win = tk.Toplevel(master)
        self.win = win
        win.title("ZEROXAI — QR Screen Snip")
        win.configure(bg=BG)
        win.attributes("-topmost", True)
        win.resizable(False, False)
        win.protocol("WM_DELETE_WINDOW", self._close)

        thumb = crop_img.copy()
        thumb.thumbnail((130, 130), Image.LANCZOS)
        self.thumb_tk = ImageTk.PhotoImage(thumb)

        outer = tk.Frame(win, bg=BG, padx=18, pady=16)
        outer.pack(fill="both", expand=True)

        head = tk.Frame(outer, bg=BG)
        head.pack(fill="x", pady=(0, 12))
        tk.Label(head, text="Kết quả quét QR", bg=BG, fg=FG, font=(FONT, 13, "bold")).pack(side="left")
        badge_txt = f"Tìm thấy {len(self.items)} mã" if self.items else "Chưa thấy QR"
        badge_bg = "#14532d" if self.items else "#451a03"
        badge_fg = GREEN if self.items else AMBER
        tk.Label(head, text=badge_txt, bg=badge_bg, fg=badge_fg, font=(FONT, 9, "bold"), padx=9, pady=2).pack(side="right")

        if self.auto_opened:
            tk.Label(
                outer,
                text="✓ Đã tự động mở liên kết trong trình duyệt",
                bg="#14532d",
                fg="#bbf7d0",
                font=(FONT, 9, "bold"),
                anchor="w",
                padx=10,
                pady=6,
            ).pack(fill="x", pady=(0, 10))

        body = tk.Frame(outer, bg=BG)
        body.pack(fill="x")

        img_box = tk.Frame(body, bg=CARD, highlightbackground=BORDER, highlightthickness=1, padx=4, pady=4)
        img_box.pack(side="left", anchor="n", padx=(0, 14))
        tk.Label(img_box, image=self.thumb_tk, bg=CARD).pack()

        right = tk.Frame(body, bg=BG, width=390)
        right.pack(side="left", fill="both", expand=True)

        if not self.items:
            card = tk.Frame(right, bg=CARD, highlightbackground=BORDER, highlightthickness=1, padx=12, pady=12)
            card.pack(fill="x")
            tk.Label(
                card,
                text="Không giải mã được mã QR trong vùng vừa chọn.",
                bg=CARD,
                fg=FG,
                font=(FONT, 10, "bold"),
                wraplength=360,
                justify="left",
            ).pack(anchor="w")
            tk.Label(
                card,
                text="Mẹo: Kéo rộng thêm viền trắng quanh mã QR hoặc zoom rõ hơn rồi bấm Space để quét lại.",
                bg=CARD,
                fg=MUTED,
                font=(FONT, 9),
                wraplength=360,
                justify="left",
                pady=6,
            ).pack(anchor="w")
        else:
            for idx, item in enumerate(self.items[:3]):
                card = tk.Frame(right, bg=CARD, highlightbackground=ACCENT if idx == 0 else BORDER, highlightthickness=1, padx=12, pady=10)
                card.pack(fill="x", pady=(0, 8))
                top_row = tk.Frame(card, bg=CARD)
                top_row.pack(fill="x")
                if item.get("domain"):
                    tk.Label(
                        top_row,
                        text=f"🌐 {item['domain']}",
                        bg="#0c4a6e",
                        fg=ACCENT,
                        font=(FONT, 9, "bold"),
                        padx=7,
                        pady=2,
                    ).pack(side="left")
                    sch = (item.get("scheme") or "").upper()
                    tk.Label(
                        top_row,
                        text=sch,
                        bg="#14532d" if sch == "HTTPS" else "#78350f",
                        fg=GREEN if sch == "HTTPS" else AMBER,
                        font=(FONT, 8, "bold"),
                        padx=6,
                        pady=2,
                    ).pack(side="left", padx=(6, 0))
                elif item.get("kind") == "wifi":
                    tk.Label(top_row, text="📶 Mạng Wi-Fi", bg="#312e81", fg="#c7d2fe", font=(FONT, 9, "bold"), padx=7, pady=2).pack(side="left")
                elif item.get("kind") == "unsafe":
                    tk.Label(top_row, text="⛔ Giao thức bị chặn", bg="#7f1d1d", fg="#fecaca", font=(FONT, 9, "bold"), padx=7, pady=2).pack(side="left")
                else:
                    tk.Label(top_row, text=f"📝 {item.get('kind', 'text').upper()}", bg="#334155", fg=FG, font=(FONT, 8, "bold"), padx=7, pady=2).pack(side="left")

                if item.get("kind") == "wifi" and item.get("parsed"):
                    pf = item["parsed"]
                    info = f"Tên Wi-Fi: {pf.get('ssid', '')}\nBảo mật: {pf.get('security', '')}\nMật khẩu: {pf.get('password', '(không)')}"
                    tk.Label(card, text=info, bg=CARD, fg=FG, font=(FONT, 9), justify="left", wraplength=360).pack(anchor="w", pady=(6, 0))
                else:
                    tk.Label(card, text=item["text"][:320], bg=CARD, fg=FG, font=(FONT, 9), wraplength=360, justify="left").pack(anchor="w", pady=(6, 0))

                if item.get("warning"):
                    tk.Label(
                        card,
                        text=f"⚠ {item['warning']}",
                        bg=CARD,
                        fg=RED if item.get("kind") == "unsafe" else AMBER,
                        font=(FONT, 8),
                        wraplength=360,
                        justify="left",
                    ).pack(anchor="w", pady=(4, 0))

                if idx > 0 and item.get("safe_url"):
                    tk.Button(
                        card,
                        text="Mở link này",
                        bg=ACCENT_DARK,
                        fg="#fff",
                        relief="flat",
                        font=(FONT, 8, "bold"),
                        cursor="hand2",
                        command=lambda u=item["safe_url"]: webbrowser.open(u),
                    ).pack(anchor="w", pady=(6, 0))

        self.auto_var = tk.BooleanVar(value=bool(state.get("auto_open", False)))
        tk.Checkbutton(
            outer,
            text="Tự động mở link (http/https) ngay khi quét ra 1 URL",
            variable=self.auto_var,
            command=self._toggle_auto,
            bg=BG,
            fg=MUTED,
            activebackground=BG,
            activeforeground=FG,
            selectcolor=CARD,
            font=(FONT, 9),
        ).pack(anchor="w", pady=(12, 8))

        btns = tk.Frame(outer, bg=BG)
        btns.pack(fill="x")

        if self.primary_url:
            tk.Button(
                btns,
                text="Mở link ngay (Enter)",
                command=self._open_primary,
                bg=ACCENT_DARK,
                fg="#ffffff",
                activebackground="#0369a1",
                activeforeground="#ffffff",
                relief="flat",
                font=(FONT, 9, "bold"),
                padx=14,
                pady=7,
                cursor="hand2",
            ).pack(side="left", padx=(0, 8))

        if self.primary_text:
            self.copy_btn = tk.Button(
                btns,
                text="Sao chép (Ctrl+C)",
                command=self._copy,
                bg=CARD,
                fg=FG,
                activebackground=BORDER,
                activeforeground=FG,
                relief="flat",
                highlightbackground=BORDER,
                highlightthickness=1,
                font=(FONT, 9),
                padx=12,
                pady=7,
                cursor="hand2",
            )
            self.copy_btn.pack(side="left", padx=(0, 8))

        tk.Button(
            btns,
            text="Quét lại (Space)",
            command=self._rescan,
            bg=CARD,
            fg=ACCENT,
            activebackground=BORDER,
            activeforeground=ACCENT,
            relief="flat",
            highlightbackground=BORDER,
            highlightthickness=1,
            font=(FONT, 9),
            padx=12,
            pady=7,
            cursor="hand2",
        ).pack(side="left", padx=(0, 8))

        tk.Button(
            btns,
            text="Đóng (Esc)",
            command=self._close,
            bg=BG,
            fg=MUTED,
            activebackground=CARD,
            activeforeground=FG,
            relief="flat",
            font=(FONT, 9),
            padx=10,
            pady=7,
            cursor="hand2",
        ).pack(side="right")

        win.bind("<Return>", lambda e: self._open_primary() if self.primary_url else None)
        win.bind("<Control-c>", lambda e: self._copy() if self.primary_text else None)
        win.bind("<space>", lambda e: self._rescan())
        win.bind("<Escape>", lambda e: self._close())

        win.update_idletasks()
        sw, sh = win.winfo_screenwidth(), win.winfo_screenheight()
        ww, wh = win.winfo_width(), win.winfo_height()
        win.geometry(f"+{max(12, (sw - ww) // 2)}+{max(12, (sh - wh) // 2)}")
        win.focus_force()

    def _toggle_auto(self):
        self.state["auto_open"] = bool(self.auto_var.get())
        save_state(self.state)

    def _open_primary(self):
        if self.primary_url:
            webbrowser.open(self.primary_url)

    def _copy(self):
        if not self.primary_text:
            return
        self.win.clipboard_clear()
        self.win.clipboard_append(self.primary_text)
        self.win.update()
        if hasattr(self, "copy_btn"):
            self.copy_btn.config(text="✓ Đã chép", fg=GREEN)

    def _rescan(self):
        self.win.destroy()
        self.on_rescan()

    def _close(self):
        self.win.destroy()
        self.on_close()


class QRSnipApp:
    def __init__(self, once: bool = False, start_immediately: bool = False):
        self.once = once
        self.scale = dpi_scale()
        self.state = load_state()
        self.events: queue.Queue = queue.Queue()
        self.busy = False

        self.root = tk.Tk()
        self.root.withdraw()
        self.fab = None
        self.fab_cv = None
        self.fab_ring = None
        self.fab_circle = None
        self._tip_win = None
        self._drag_origin = None
        self._drag_moved = False

        if once:
            self.root.after(120, self.start_snip)
        else:
            register_protocol()
            self._build_fab()
            start_hotkey_thread(lambda: self.events.put("snip"))
            self._trigger_ev = start_trigger_listener(lambda: self.events.put("snip"))
            if start_immediately:
                self.root.after(140, self.start_snip)
            self.root.after(120, self._poll_events)

    def px(self, val: float) -> int:
        return max(1, int(round(val * self.scale)))

    def _clamp_fab(self, x: int, y: int, s: int) -> tuple[int, int]:
        vx, vy, vw, vh = virtual_screen()
        return min(max(int(x), vx), vx + vw - s), min(max(int(y), vy), vy + vh - s)

    def _build_fab(self):
        s = self.px(54)
        self.fab_size = s
        fab = tk.Toplevel(self.root)
        self.fab = fab
        fab.overrideredirect(True)
        fab.attributes("-topmost", True)
        fab.configure(bg=TRANSPARENT)
        fab.attributes("-transparentcolor", TRANSPARENT)

        cv = tk.Canvas(fab, width=s, height=s, bg=TRANSPARENT, highlightthickness=0, cursor="hand2")
        cv.pack()
        self.fab_cv = cv

        pad = self.px(2)
        self.fab_ring = cv.create_oval(pad, pad, s - pad, s - pad, fill=ACCENT, outline="")
        inner_pad = self.px(4.2)
        self.fab_circle = cv.create_oval(inner_pad, inner_pad, s - inner_pad, s - inner_pad, fill=BG, outline="")
        draw_qr_vector_icon(cv, s / 2.0, s / 2.0, s * 0.44, FG)

        vx, vy, vw, vh = virtual_screen()
        fx = self.state.get("fab_x")
        fy = self.state.get("fab_y")
        if fx is None or fy is None:
            fx, fy = vx + vw - s - self.px(26), vy + int(vh * 0.65)
        fx, fy = self._clamp_fab(fx, fy, s)
        fab.geometry(f"{s}x{s}+{fx}+{fy}")

        cv.bind("<ButtonPress-1>", self._fab_press)
        cv.bind("<B1-Motion>", self._fab_drag)
        cv.bind("<ButtonRelease-1>", self._fab_release)
        cv.bind("<ButtonPress-3>", self._fab_menu)
        cv.bind("<Enter>", self._fab_hover_in)
        cv.bind("<Leave>", self._fab_hover_out)

    def _fab_hover_in(self, _e):
        if self.fab_cv:
            self.fab_cv.itemconfig(self.fab_circle, fill=CARD)
            self.fab_cv.itemconfig(self.fab_ring, fill=ACCENT_HOVER)
        if self._tip_win:
            return
        w = tk.Toplevel(self.fab)
        w.overrideredirect(True)
        w.attributes("-topmost", True)
        tk.Label(
            w,
            text="Quét QR bất kỳ đâu · Bấm 1 cái để cắt vùng · Ctrl+Alt+Q · Chuột phải: menu",
            bg=BG,
            fg=FG,
            font=(FONT, 9),
            padx=10,
            pady=5,
            highlightbackground=ACCENT,
            highlightthickness=1,
        ).pack()
        w.update_idletasks()
        vx = virtual_screen()[0]
        tx = max(vx + 6, self.fab.winfo_rootx() - w.winfo_width() - self.px(10))
        ty = self.fab.winfo_rooty() + (self.fab_size - w.winfo_height()) // 2
        w.geometry(f"+{tx}+{ty}")
        self._tip_win = w

    def _hide_tip(self):
        if self._tip_win:
            try:
                self._tip_win.destroy()
            except tk.TclError:
                pass
            self._tip_win = None

    def _fab_hover_out(self, _e):
        if self.fab_cv:
            self.fab_cv.itemconfig(self.fab_circle, fill=BG)
            self.fab_cv.itemconfig(self.fab_ring, fill=ACCENT)
        self._hide_tip()

    def _fab_press(self, e):
        self._hide_tip()
        self._drag_origin = (e.x_root, e.y_root, self.fab.winfo_x(), self.fab.winfo_y())
        self._drag_moved = False

    def _fab_drag(self, e):
        if not self._drag_origin:
            return
        ox, oy, wx, wy = self._drag_origin
        dx, dy = e.x_root - ox, e.y_root - oy
        if abs(dx) + abs(dy) > 5:
            self._drag_moved = True
        if self._drag_moved:
            nx, ny = self._clamp_fab(wx + dx, wy + dy, self.fab_size)
            self.fab.geometry(f"+{nx}+{ny}")

    def _fab_release(self, _e):
        if self._drag_moved:
            self.state["fab_x"] = self.fab.winfo_x()
            self.state["fab_y"] = self.fab.winfo_y()
            save_state(self.state)
        else:
            self.start_snip()
        self._drag_origin = None

    def _fab_menu(self, e):
        self._hide_tip()
        menu = tk.Menu(self.fab, tearoff=0, bg=CARD, fg=FG, activebackground=ACCENT_DARK, activeforeground="#fff")
        menu.add_command(label="Quét vùng QR ngay (Ctrl+Alt+Q)", command=self.start_snip)
        auto_lbl = "✓ Tự động mở link (http/https)" if self.state.get("auto_open") else "   Tự động mở link (http/https)"
        menu.add_command(label=auto_lbl, command=self._toggle_auto_from_menu)
        start_on = is_autostart_enabled()
        start_lbl = "✓ Khởi động nút nổi cùng Windows" if start_on else "   Khởi động nút nổi cùng Windows"
        menu.add_command(label=start_lbl, command=lambda: set_autostart(not start_on))
        menu.add_command(label="Mở trang QR Screen Snip (Web)", command=lambda: webbrowser.open(HUB_PAGE))
        menu.add_separator()
        menu.add_command(label="Thoát nút nổi", command=self.root.destroy)
        menu.tk_popup(e.x_root, e.y_root)

    def _toggle_auto_from_menu(self):
        self.state["auto_open"] = not bool(self.state.get("auto_open"))
        save_state(self.state)

    def _poll_events(self):
        try:
            while True:
                ev = self.events.get_nowait()
                if ev == "snip":
                    self.start_snip()
        except queue.Empty:
            pass
        self.root.after(120, self._poll_events)

    def start_snip(self):
        if self.busy:
            return
        self.busy = True
        self._hide_tip()
        if self.fab:
            self.fab.withdraw()
            self.root.update()
            time.sleep(0.08)
        SnipOverlay(self.root, on_done=self._handle_crop, on_cancel=self._handle_cancel)

    def _handle_cancel(self):
        self.busy = False
        if self.once:
            self.root.destroy()
        elif self.fab:
            self.fab.deiconify()

    def _handle_crop(self, crop_img: Image.Image):
        res = decoder.decode_pil(crop_img)
        ResultPopup(
            self.root,
            crop_img,
            res,
            self.state,
            on_rescan=self._rescan,
            on_close=self._finish_popup,
        )

    def _rescan(self):
        self.busy = False
        self.root.after(80, self.start_snip)

    def _finish_popup(self):
        self.busy = False
        if self.once:
            self.root.destroy()
        elif self.fab:
            self.fab.deiconify()

    def run(self):
        self.root.mainloop()


def run_selftest() -> int:
    img_ok = decoder.make_sample_qr_image("https://sonxit.io.vn/qr-scanner", scale=8, quiet=32)
    r_ok = decoder.decode_pil(img_ok)
    assert r_ok["items"] and r_ok["items"][0]["safe_url"] == "https://sonxit.io.vn/qr-scanner", r_ok
    assert r_ok["items"][0]["domain"] == "sonxit.io.vn", r_ok

    img_tight = decoder.make_sample_qr_image("https://example.com/tight", scale=6, quiet=0)
    r_tight = decoder.decode_pil(img_tight)
    assert r_tight["items"] and r_tight["items"][0]["safe_url"] == "https://example.com/tight", r_tight

    img_inv = decoder.make_sample_qr_image("https://example.org/dark", scale=6, quiet=20, invert=True)
    r_inv = decoder.decode_pil(img_inv)
    assert r_inv["items"] and r_inv["items"][0]["safe_url"] == "https://example.org/dark", r_inv

    wf = decoder.classify_payload("WIFI:T:WPA;S:ZEROXAI_Office;P:secret123;;")
    assert wf["kind"] == "wifi" and wf["parsed"]["ssid"] == "ZEROXAI_Office", wf
    bad = decoder.classify_payload("javascript:alert(1)")
    assert bad["kind"] == "unsafe" and bad["safe_url"] is None and bad["warning"], bad

    print("SELFTEST OK:", len(r_ok["items"]), len(r_tight["items"]), len(r_inv["items"]), wf["kind"], bad["kind"])
    return 0


def _wants_snip(argv: list[str]) -> bool:
    for a in argv[1:]:
        low = a.lower()
        if low in ("--snip", "-s") or low.startswith(f"{PROTOCOL_NAME}://snip"):
            return True
    return False


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(run_selftest())
    enable_dpi_awareness()
    once_mode = "--once" in sys.argv
    snip_now = _wants_snip(sys.argv)
    if not once_mode:
        _mtx = single_instance()
        if not _mtx:
            if snip_now:
                signal_existing_instance()
            sys.exit(0)
    QRSnipApp(once=once_mode, start_immediately=snip_now).run()
