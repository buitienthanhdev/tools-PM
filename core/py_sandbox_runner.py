"""Trình chạy mã Python cho tool python.run_analysis (chạy trong tiến trình con: python -I runner.py <code.py> <tmpdir>).

Cài audit hook (không gỡ được) trước khi chạy mã người dùng: chỉ cho ghi trong thư mục tạm, chỉ cho đọc trong
thư mục tạm và thư mục Python, cấm tạo tiến trình, socket, ctypes (nạp DLL), registry. Đây là lớp phòng thủ nhiều
tầng trên bộ lọc AST ở tool_registry, KHÔNG thay thế cô lập hệ điều hành (container/user thấp quyền).
"""

import os
import sys


def _install(tmpdir):
    realpath, normcase, fsdecode, sep = os.path.realpath, os.path.normcase, os.fsdecode, os.sep
    _any, _isinstance, _int, _str, _bytes, _tuple = any, isinstance, int, str, bytes, tuple
    tmp = (normcase(realpath(tmpdir)) + sep,)
    read_ok = tmp + _tuple(normcase(realpath(p)) + sep for p in {sys.prefix, sys.base_prefix, sys.exec_prefix})
    write_flags = os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_APPEND | os.O_TRUNC
    deny_exact = {"os.system", "os.posix_spawn", "os.startfile", "os.fork", "os.forkpty", "os.kill", "os.killpg",
                  "ctypes.dlopen", "ctypes.dlsym", "ctypes.call_function", "ctypes.set_errno", "_winapi.CreateProcess",
                  "subprocess.Popen", "webbrowser.open", "sys.setprofile", "sys.settrace", "mmap.__new__"}
    if os.environ.get("ZX_CONTAINER") == "1":  # trong container (không mạng, read-only, bỏ capability) numpy/scipy trên Linux cần dlopen
        deny_exact -= {"ctypes.dlopen", "ctypes.dlsym", "ctypes.call_function", "ctypes.set_errno"}
    deny_prefix = ("socket.", "os.exec", "os.spawn", "winreg.", "msvcrt.", "urllib.Request", "http.client.")
    path_events = {"os.remove", "os.rmdir", "os.rename", "os.mkdir", "os.chmod", "os.symlink", "os.link", "os.truncate",
                   "os.utime", "os.chdir", "os.chown", "shutil.rmtree", "shutil.move", "shutil.copyfile",
                   "shutil.copytree", "shutil.make_archive", "shutil.unpack_archive", "os.putenv", "os.unsetenv"}
    list_events = {"os.listdir", "os.scandir", "glob.glob", "glob.glob/2"}

    def inside(p, roots):
        if p is None:
            return True
        if _isinstance(p, _int):
            return True
        try:
            p = normcase(realpath(fsdecode(p))) + sep
        except Exception:
            return False
        return _any(p.startswith(r) for r in roots)

    def hook(event, args):
        if event == "open":
            flags = args[2] if len(args) > 2 and _isinstance(args[2], _int) else 0
            if not inside(args[0], tmp if flags & write_flags else read_ok):
                raise PermissionError("Sandbox: không được truy cập tệp ngoài thư mục làm việc")
        elif event in deny_exact or event.startswith(deny_prefix):
            raise PermissionError(f"Sandbox: thao tác bị cấm ({event})")
        elif event in path_events:
            for a in args:
                if _isinstance(a, (_str, _bytes)) and not inside(a, tmp):
                    raise PermissionError(f"Sandbox: không được thay đổi tệp ngoài thư mục làm việc ({event})")
        elif event in list_events:
            if args and not inside(args[0], read_ok):
                raise PermissionError("Sandbox: không được liệt kê thư mục ngoài thư mục làm việc")

    sys.addaudithook(hook)


MEM_LIMIT = 1024 * 1024 * 1024  # 1 GB bộ nhớ, 64 MB tệp ghi (Linux)
FILE_LIMIT = 64 * 1024 * 1024


def _limit_resources():
    """Giới hạn RAM (và dung lượng ghi trên Linux) trước khi cài audit hook (hook sẽ cấm ctypes)."""
    try:
        if os.name == "nt":
            import ctypes
            from ctypes import wintypes

            k32 = ctypes.WinDLL("kernel32", use_last_error=True)
            k32.CreateJobObjectW.restype = wintypes.HANDLE
            k32.GetCurrentProcess.restype = wintypes.HANDLE
            k32.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
            k32.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
            job = k32.CreateJobObjectW(None, None)

            class _Basic(ctypes.Structure):
                _fields_ = [("a", ctypes.c_int64), ("b", ctypes.c_int64), ("LimitFlags", wintypes.DWORD),
                            ("MinWS", ctypes.c_size_t), ("MaxWS", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD),
                            ("Affinity", ctypes.c_size_t), ("Prio", wintypes.DWORD), ("Sched", wintypes.DWORD)]

            class _IO(ctypes.Structure):
                _fields_ = [(n, ctypes.c_uint64) for n in ("r", "w", "o", "ro", "wo", "oo")]

            class _Ext(ctypes.Structure):
                _fields_ = [("Basic", _Basic), ("IO", _IO), ("ProcessMemoryLimit", ctypes.c_size_t),
                            ("JobMemoryLimit", ctypes.c_size_t), ("Peak", ctypes.c_size_t), ("Peak2", ctypes.c_size_t)]

            info = _Ext()
            # 0x100 PROCESS_MEMORY | 0x2000 KILL_ON_JOB_CLOSE | 0x8 ACTIVE_PROCESS (1 tiến trình, chặn sinh thêm)
            info.Basic.LimitFlags = 0x100 | 0x2000 | 0x8
            info.Basic.ActiveProcessLimit = 1
            info.ProcessMemoryLimit = MEM_LIMIT
            if k32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info)):
                k32.AssignProcessToJobObject(job, k32.GetCurrentProcess())
        else:
            import resource

            if os.environ.get("ZX_CONTAINER") != "1":  # container đã giới hạn RAM thật (--memory); RLIMIT_AS làm pandas/BLAS hỏng
                resource.setrlimit(resource.RLIMIT_AS, (MEM_LIMIT, MEM_LIMIT))
            resource.setrlimit(resource.RLIMIT_FSIZE, (FILE_LIMIT, FILE_LIMIT))
    except Exception as e:  # không có giới hạn vẫn chạy (còn timeout + audit hook), nhưng báo ra stderr
        print(f"[sandbox] không đặt được giới hạn tài nguyên: {e}", file=sys.stderr)


def _preload(src):
    """Nạp sẵn thư viện dữ liệu tin cậy TRƯỚC khi khoá: lúc khởi tạo chúng đọc registry (dateutil trên Windows), dò font,
    dành bộ nhớ ảo cho BLAS — những việc hook/giới hạn sẽ chặn. Mã người dùng vẫn chạy sau khi đã khoá."""
    os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
    os.environ.setdefault("MPLBACKEND", "Agg")
    if "pandas" in src or "matplotlib" in src:
        try:
            import mimetypes

            import numpy  # noqa: F401
            import pandas  # noqa: F401

            mimetypes.init()  # openpyxl cần; trên Linux nó đọc /etc/mime.types, sau khi khoá sẽ bị chặn
            if "matplotlib" in src:
                import matplotlib

                matplotlib.use("Agg")
                import matplotlib.pyplot  # noqa: F401
        except Exception as e:  # thiếu thư viện: để mã người dùng tự báo lỗi import
            print(f"[sandbox] không nạp sẵn được thư viện: {e}", file=sys.stderr)


def main():
    code_path, tmpdir = sys.argv[1], sys.argv[2]
    for stream in (sys.stdout, sys.stderr):  # -I bỏ qua PYTHONIOENCODING: in tiếng Việt trên Windows sẽ vỡ (cp1252)
        stream.reconfigure(encoding="utf-8", errors="replace")
    os.environ["MPLCONFIGDIR"] = os.path.join(tmpdir, ".mpl")  # bộ đệm font nằm trong thư mục con, không lẫn vào tệp kết quả
    with open(code_path, encoding="utf-8") as f:
        src = f.read()
    compiled = compile(src, "analysis.py", "exec")
    import builtins as _b  # noqa: F401  (nạp trước để hook không phải import muộn)
    _preload(src)
    _limit_resources()
    _install(tmpdir)
    exec(compiled, {"__name__": "__main__", "__builtins__": __builtins__})


if __name__ == "__main__":
    main()
