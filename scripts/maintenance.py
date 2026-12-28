r"""Bảo trì định kỳ: xoay vòng log lớn và sao lưu dữ liệu quan trọng.

Chạy:  .venv\Scripts\python.exe scripts\maintenance.py
Nên đặt vào Windows Task Scheduler (hàng ngày).
"""

import os
import shutil
import time
import zipfile

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGS = os.path.join(BASE, "logs")
DATA = os.path.join(BASE, "data")
BACKUPS = os.path.join(BASE, "backups")
LOG_MAX = 5 * 1024 * 1024
KEEP_BACKUPS = 14
CRITICAL = ("users.json", "secret.key", "config.json", "admin_setup_code.txt")


def rotate_logs():
    for name in os.listdir(LOGS) if os.path.isdir(LOGS) else []:
        p = os.path.join(LOGS, name)
        if name.endswith(".log") and os.path.getsize(p) > LOG_MAX:
            dst = f"{p}.{time.strftime('%Y%m%d')}.old"
            try:
                shutil.copyfile(p, dst)
                open(p, "w").close()  # cắt bớt tại chỗ, tiến trình đang ghi vẫn dùng được
                print(f"rotated {name}")
            except OSError as e:
                print(f"skip {name}: {e}")
    cutoff = time.time() - 14 * 86400
    for name in os.listdir(LOGS) if os.path.isdir(LOGS) else []:
        p = os.path.join(LOGS, name)
        if name.endswith(".old") and os.path.getmtime(p) < cutoff:
            os.remove(p)


def backup():
    os.makedirs(BACKUPS, exist_ok=True)
    out = os.path.join(BACKUPS, f"data_{time.strftime('%Y%m%d_%H%M%S')}.zip")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in CRITICAL:
            p = os.path.join(DATA, f)
            if os.path.exists(p):
                z.write(p, f)
        import sqlite3
        import tempfile

        for f in sorted(os.listdir(DATA)) if os.path.isdir(DATA) else []:
            if f.endswith(".db"):  # sao lưu nhất quán bằng SQLite backup API (WAL an toàn khi server đang chạy)
                tmp = os.path.join(tempfile.gettempdir(), f"bk_{f}")
                src, dst = sqlite3.connect(os.path.join(DATA, f)), sqlite3.connect(tmp)
                try:
                    src.backup(dst)
                finally:
                    dst.close()
                    src.close()
                z.write(tmp, f)
                os.remove(tmp)
        sec = os.environ.get("PM_SECRET_PATH") or os.path.join(os.environ.get("LOCALAPPDATA", ""), "ZEROXAI", "secret.key")
        if os.path.exists(sec):
            z.write(sec, "secret.key")
        kb = os.path.join(DATA, "legal", "kb.json")
        if os.path.exists(kb):
            z.write(kb, "legal/kb.json")
    print(f"backup -> {out}")
    old = sorted(f for f in os.listdir(BACKUPS) if f.startswith("data_"))
    for f in old[:-KEEP_BACKUPS]:
        os.remove(os.path.join(BACKUPS, f))


if __name__ == "__main__":
    rotate_logs()
    backup()
