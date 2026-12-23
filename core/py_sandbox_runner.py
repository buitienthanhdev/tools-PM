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


def main():
    code_path, tmpdir = sys.argv[1], sys.argv[2]
    with open(code_path, encoding="utf-8") as f:
        src = f.read()
    compiled = compile(src, "analysis.py", "exec")
    import builtins as _b  # noqa: F401  (nạp trước để hook không phải import muộn)
    _install(tmpdir)
    exec(compiled, {"__name__": "__main__", "__builtins__": __builtins__})


if __name__ == "__main__":
    main()
