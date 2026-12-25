"""Bộ lọc AST + môi trường cho tool python.run_analysis (tách khỏi tool_registry; runner: core/py_sandbox_runner.py)."""

import os
from pathlib import Path

_PY_BANNED_NAMES = {"__builtins__", "__import__", "__subclasses__", "__globals__", "__code__", "__closure__", "__loader__",
                    "__bases__", "__mro__", "__dict__", "f_globals", "f_builtins", "f_back", "gi_frame", "tb_frame",
                    "getattr", "setattr", "delattr", "globals", "locals", "vars", "eval", "exec", "compile", "breakpoint",
                    "input", "memoryview"}
_PY_BANNED_MODULES = {"ctypes", "_ctypes", "importlib", "subprocess", "socket", "multiprocessing", "pty", "winreg", "msvcrt",
                      "_winapi", "builtins", "sys", "gc", "inspect", "types", "marshal", "pickle", "shelve", "webbrowser",
                      "ftplib", "smtplib", "telnetlib", "http", "urllib", "requests", "pip", "runpy", "code", "codeop",
                      "_thread", "signal", "atexit", "nt", "posix", "ntpath", "posixpath", "asyncio", "shutil", "pathlib",
                      "glob", "tempfile", "platform", "site"}
_PY_BANNED_OS_ATTRS = {"system", "popen", "startfile", "kill", "fork", "execv", "execl", "spawnl", "environ", "putenv",
                       "remove", "unlink", "rmdir", "removedirs", "rename", "replace", "chmod", "symlink", "link"}
_PY_BANNED_TOKENS = ("subprocess", "shutil.rmtree", "os.system", "os.remove", "socket", "urllib", "requests", "eval(",
                     "exec(", "__import__")


def _is_python_code_safe(code: str) -> bool:
    """Lớp 1: bộ lọc AST (tên/thuộc tính nguy hiểm). Lớp 2 là audit hook trong core/py_sandbox_runner.py."""
    import ast

    low = code.lower()
    if any(tok in low for tok in _PY_BANNED_TOKENS):
        return False
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return True  # lỗi cú pháp: để interpreter báo lỗi (và tự sửa), không có gì để chạy
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and node.id in _PY_BANNED_NAMES:
            return False
        if isinstance(node, ast.Attribute):
            if node.attr in _PY_BANNED_NAMES or (node.attr.startswith("__") and node.attr.endswith("__") and node.attr not in ("__name__", "__doc__", "__len__", "__init__", "__str__", "__repr__")):
                return False
            if isinstance(node.value, ast.Name) and node.value.id == "os" and node.attr in _PY_BANNED_OS_ATTRS:
                return False
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            mods = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
            if any(m.split(".")[0] in _PY_BANNED_MODULES for m in mods):
                return False
    return True


def _sandbox_env(tmpdir: str) -> dict:
    keep = {k: os.environ[k] for k in ("SYSTEMROOT", "SYSTEMDRIVE", "PATH", "PATHEXT", "COMSPEC", "WINDIR") if k in os.environ}
    keep.update(TEMP=tmpdir, TMP=tmpdir, TMPDIR=tmpdir, HOME=tmpdir, USERPROFILE=tmpdir, PYTHONIOENCODING="utf-8",
                MPLBACKEND="Agg", MPLCONFIGDIR=os.path.join(tmpdir, ".mpl"))
    return keep


_PY_RUNNER = str(Path(__file__).with_name("py_sandbox_runner.py"))


def run_script(script_path: str, tmpdir: str, timeout: int = 15):
    """Chạy script trong container Docker (nếu có) hoặc tiến trình con đã khoá. -> CompletedProcess (text utf-8).
    Quá giờ: ném TimeoutError."""
    import subprocess
    import sys

    from core import py_container

    if py_container.available():  # cô lập cấp hệ điều hành; lỗi hạ tầng Docker thì rơi về hộp cát tiến trình
        try:
            cp = py_container.run(script_path, tmpdir, timeout=timeout + 5)
            if cp.returncode != 125:  # 125 = docker không chạy được container
                return cp
        except subprocess.TimeoutExpired:
            raise TimeoutError(timeout) from None
        except OSError:
            pass
    try:
        return subprocess.run(
            [sys.executable, "-I", _PY_RUNNER, script_path, tmpdir], cwd=tmpdir, env=_sandbox_env(tmpdir),
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired:
        raise TimeoutError(timeout) from None
