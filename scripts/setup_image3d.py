"""Chuẩn bị Image 3D (/image-3D): kiểm tra venv GPU (dùng chung venvs/video: torch CUDA, einops, Pillow)
và tải trọng số facebook/VGGT-1B (~5 GB, CHỈ phi thương mại) vào venvs/image3d-models/VGGT-1B.pt.

    python scripts/setup_image3d.py [--check]
Bản thương mại facebook/VGGT-1B-Commercial cần xin quyền trên Hugging Face; tải bằng token rồi đặt "image3d.weights".
"""

import os
import subprocess
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from modules.image3d import settings  # noqa: E402

URL = "https://huggingface.co/facebook/VGGT-1B/resolve/main/model.pt"
SIZE = 5026874952


def main():
    cfg = settings.get()
    py = cfg["python"]
    if not os.path.isfile(py):
        sys.exit(f"Thiếu Python GPU: {py} (chạy scripts/setup_video_workspace.py trước)")
    r = subprocess.run([py, "-I", "-c", "import torch, einops, PIL, numpy; print(torch.__version__, torch.cuda.is_available())"],
                       capture_output=True, text=True)
    print("venv:", r.stdout.strip() or r.stderr.strip()[-300:])
    if r.returncode != 0 or "True" not in r.stdout:
        sys.exit("venv GPU chưa dùng được (cần torch có CUDA + einops)")
    w = cfg["weights"]
    if os.path.isfile(w) and os.path.getsize(w) == SIZE:
        print("Trọng số:", w, "OK")
        return
    if "--check" in sys.argv:
        sys.exit("Chưa có trọng số: " + w)
    os.makedirs(os.path.dirname(w), exist_ok=True)
    part = w + ".part"
    have = os.path.getsize(part) if os.path.isfile(part) else 0
    req = urllib.request.Request(URL, headers={"Range": f"bytes={have}-"} if have else {})
    with urllib.request.urlopen(req) as resp, open(part, "ab" if have else "wb") as f:
        while True:
            b = resp.read(8 << 20)
            if not b:
                break
            f.write(b)
            have += len(b)
            print(f"\r{have / 2**30:.2f}/{SIZE / 2**30:.2f} GB", end="", flush=True)
    print()
    if os.path.getsize(part) != SIZE:
        sys.exit("Tải thiếu — chạy lại để tải tiếp")
    os.replace(part, w)
    print("Trọng số:", w, "OK")


if __name__ == "__main__":
    main()
