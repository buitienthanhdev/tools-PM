# Image 3D (`/image-3D`, quyền `image3d`)

Ảnh (1–32 tấm của cùng một cảnh) → đám mây điểm 3D màu + độ sâu + vị trí máy ảnh, bằng
[facebookresearch/vggt](https://github.com/facebookresearch/vggt) (vendor tại `vendor/vggt`, commit `a288dd0`,
bỏ thư mục `examples/` 63 MB). Giấy phép: VGGT License (`THIRD_PARTY_LICENSES/vggt-LICENSE.txt`).

- **Trọng số**: `facebook/VGGT-1B` (5 GB) — **chỉ phi thương mại**. Dùng thương mại → xin quyền
  `facebook/VGGT-1B-Commercial` trên Hugging Face, tải về rồi đặt `"image3d": {"weights": "<đường dẫn>"}` trong `data/config.json`.
- **Runtime**: `runner.py` chạy trong `D:\tools PM\venvs\video` (torch 2.14 cu130 — chạy được RTX 5090/sm_120, có einops/Pillow),
  bằng subprocess `-I -X utf8`; `huggingface_hub` được thay bằng lớp rỗng vì trọng số nạp trực tiếp.
  Một lượt GPU một lúc (semaphore), mỗi người 1 job, timeout 900 s, lưu 14 ngày tại `<data>/image3d/jobs`.
- **Cài**: `python scripts/setup_image3d.py` (kiểm tra venv + tải trọng số vào `venvs/image3d-models/VGGT-1B.pt`).
- **Bật**: `image3d.enabled` / `PM_IMAGE3D=1` (deploy script tự bật khi có trọng số). Module nhạy cảm: admin phải tick.
- **Test**: `pytest tests_hub/test_image3d.py` (runner giả lập); GPU thật: `IMAGE3D_GPU_TEST=1`.
