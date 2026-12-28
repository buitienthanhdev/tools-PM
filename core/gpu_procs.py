"""Tiến trình Windows đang giữ VRAM + buộc tắt (trang Tình trạng máy, chỉ admin).

nvidia-smi trên Windows (WDDM) không cho biết VRAM từng tiến trình, nên đọc bộ đếm "GPU Process Memory" của Windows
(cùng nguồn với Task Manager) qua pdh.dll.
"""

import ctypes
import os
import re
import threading

import psutil

# Tắt các tiến trình này là Windows màn hình xanh hoặc đăng xuất ngay
CRITICAL = {"system", "registry", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe", "services.exe", "lsass.exe"}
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
    rows = []
    for pid, used in _vram_by_pid().items():
        try:
            p = psutil.Process(pid)
            name = p.name()
            vram = None if name.lower() == "dwm.exe" else round(used / 1048576, 1)  # Windows cộng cả bề mặt của app khác vào dwm (ra 52 GB)
            rows.append({"pid": pid, "name": name, "detail": _describe(p), "vram_mb": vram,
                         "created": p.create_time(), "critical": pid <= 4 or name.lower() in CRITICAL,
                         "is_server": pid == os.getpid()})
        except psutil.Error:
            continue  # vừa thoát
    return sorted(rows, key=lambda r: -(r["vram_mb"] or 0))


def kill(pid, created):
    """Buộc tắt ngay, kể cả khi đang chạy tác vụ. -> (ok, lỗi, mã HTTP)"""
    try:
        p = psutil.Process(pid)
        if abs(p.create_time() - created) > 1:  # Windows đã cấp lại PID cho chương trình khác
            return False, "Tiến trình này đã thoát", 404
        name = p.name()
        if pid <= 4 or name.lower() in CRITICAL:
            return False, f"{name} là tiến trình lõi, tắt sẽ làm sập Windows", 403
        print(f"[gpu] admin buộc tắt {name} (PID {pid})")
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
