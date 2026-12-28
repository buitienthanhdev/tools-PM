"""Tiến trình của PM Tools đang giữ VRAM + buộc tắt (trang Tình trạng máy, chỉ admin).

Chỉ tính: máy chủ Hub và tiến trình con, chương trình chạy từ thư mục Hub hoặc ../venvs, và Ollama (Hub dùng để chạy model).
Không đụng tới chương trình khác trên Windows (Chrome, ComfyUI, APS…).

nvidia-smi trên Windows (WDDM) không cho biết VRAM từng tiến trình, nên đọc bộ đếm "GPU Process Memory" của Windows
(cùng nguồn với Task Manager) qua pdh.dll.
"""

import ctypes
import os
import re
import threading

import psutil

from core import config

_HOMES = tuple(os.path.normcase(os.path.abspath(d)) + os.sep for d in (config.BASE_DIR, os.path.join(config.BASE_DIR, "..", "venvs")))
_COUNTER = r"\GPU Process Memory(*)\Dedicated Usage"
_PDH_MORE_DATA = 0x800007D2
_PDH_FMT_LARGE = 0x400


class _Value(ctypes.Structure):
    _fields_ = [("status", ctypes.c_uint32), ("large", ctypes.c_int64)]


class _Item(ctypes.Structure):
    _fields_ = [("name", ctypes.c_wchar_p), ("value", _Value)]


def _vram_by_pid():
    """{pid: byte VRAM riêng}. Rỗng nếu không phải Windows hoặc máy không có bộ đếm GPU."""
    if os.name != "nt":
        return {}
    pdh = ctypes.WinDLL("pdh")
    query, counter = ctypes.c_void_p(), ctypes.c_void_p()
    if pdh.PdhOpenQueryW(None, None, ctypes.byref(query)):
        return {}
    try:
        if pdh.PdhAddEnglishCounterW(query, _COUNTER, None, ctypes.byref(counter)) or pdh.PdhCollectQueryData(query):
            return {}
        size, count = ctypes.c_uint32(0), ctypes.c_uint32(0)
        rc = pdh.PdhGetFormattedCounterArrayW(counter, _PDH_FMT_LARGE, ctypes.byref(size), ctypes.byref(count), None)
        if rc & 0xFFFFFFFF != _PDH_MORE_DATA:
            return {}
        buf = ctypes.create_string_buffer(size.value)
        if pdh.PdhGetFormattedCounterArrayW(counter, _PDH_FMT_LARGE, ctypes.byref(size), ctypes.byref(count), buf):
            return {}
        out = {}
        for it in ctypes.cast(buf, ctypes.POINTER(_Item))[:count.value]:
            m = re.match(r"pid_(\d+)_", it.name or "")
            if m and it.value.large > 0:
                out[int(m[1])] = out.get(int(m[1]), 0) + it.value.large
        return out
    finally:
        pdh.PdhCloseQuery(query)


def _family():
    """PID máy chủ Hub và mọi tiến trình con cháu."""
    me = psutil.Process()
    return {me.pid, *(c.pid for c in me.children(recursive=True))}


def _managed(p, family):
    if p.pid in family:
        return True
    try:
        exe = os.path.normcase(p.exe())
        if f"{os.sep}ollama{os.sep}" in exe:
            return True
        # worker còn sót sau khi Hub khởi động lại: python gốc nằm ngoài thư mục Hub nên phải xét cả script
        return any(os.path.normcase(a).startswith(_HOMES) for a in (exe, *p.cmdline()[1:3]))
    except (psutil.Error, OSError):
        return False


def _describe(p):
    """Đường dẫn chương trình; với Python thêm tên script (không trả cả dòng lệnh vì có thể chứa khoá bí mật)."""
    try:
        exe = p.exe()
        if p.name().lower().startswith("python"):
            script = next((a for a in p.cmdline()[1:] if a.lower().endswith(".py")), "")
            return f"{exe} · {script}" if script else exe
        return exe
    except (psutil.Error, OSError):
        return ""


def list_processes():
    rows, family = [], _family()
    for pid, used in _vram_by_pid().items():
        try:
            p = psutil.Process(pid)
            if _managed(p, family):
                rows.append({"pid": pid, "name": p.name(), "detail": _describe(p), "vram_mb": round(used / 1048576, 1),
                             "created": p.create_time(), "is_server": pid == os.getpid()})
        except psutil.Error:
            continue  # vừa thoát
    return sorted(rows, key=lambda r: -r["vram_mb"])


def kill(pid, created):
    """Buộc tắt ngay, kể cả khi đang chạy tác vụ. -> (ok, lỗi, mã HTTP)"""
    try:
        p = psutil.Process(pid)
        if abs(p.create_time() - created) > 1:  # Windows đã cấp lại PID cho chương trình khác
            return False, "Tiến trình này đã thoát", 404
        if not _managed(p, _family()):
            return False, "Tiến trình này không thuộc PM Tools", 403
        print(f"[gpu] admin buộc tắt {p.name()} (PID {pid})")
        if pid == os.getpid():
            threading.Timer(0.5, p.kill).start()  # kịp trả lời trình duyệt; watchdog tự chạy lại máy chủ
            return True, "", 200
        p.kill()
        p.wait(3)
        return True, "", 200
    except psutil.NoSuchProcess:
        return False, "Tiến trình này đã thoát", 404
    except psutil.AccessDenied:
        return False, "Windows không cho phép tắt tiến trình này", 403
    except psutil.TimeoutExpired:
        return False, "Đã gửi lệnh tắt nhưng tiến trình chưa thoát", 500
