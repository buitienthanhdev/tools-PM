# Image 3D (`/image-3D`, quyền `image3d`)

Image 3D nhận **một ảnh bảng gồm bốn góc của cùng một nhân vật**, chia thành bốn cột
đều nhau theo thứ tự từ trái sang phải: **Front, Left, Back, Right**. Backend tự tách,
khử nền, căn giữa và đệm trong suốt để giữ đúng tỉ lệ; không cần prompt hay thông số
camera. Các ảnh được ánh xạ sang camera rig chính thức Front, Right, Back, Left trước
khi chạy inference multi-view.

Có hai preset dựng: **Chất lượng cao** (mặc định) dùng cascade Pixal3D 1024 với 12
bước, texture 4096, mục tiêu tối đa 1 triệu mặt và lọc cụm mesh rời; **Nhanh** dùng
8 bước, texture 2048 và mục tiêu 500 nghìn mặt để rút ngắn thời gian. Cascade 1536
đã được thử nhưng không ổn định trên GPU 32 GB đang dùng chung, nên workflow chọn
mức 1024 ổn định thay vì làm job lỗi.

- **Engine**: [Pixal3D Multi-View](https://github.com/TencentARC/Pixal3D) + TRELLIS.2,
  chạy trong container GPU độc lập. Không cần cài, mở hoặc gọi ComfyUI.
- **Service**: FastAPI trên `http://127.0.0.1:8191`; pipeline được nạp một lần và giữ
  trong service. Checkpoint tải từ Hugging Face và lưu trong Docker volume
  `pixal3d-model-cache`. Bộ tách nền dùng checkpoint BiRefNet công khai để không cần
  quyền truy cập model RMBG-2.0 bị giới hạn.
- **Cài/khởi chạy**: `python scripts/setup_image3d.py --build`. Lệnh này build service
  Linux/CUDA và khởi động container; lần đầu tải checkpoint có thể mất thời gian.
  `python scripts/setup_image3d.py --check` kiểm tra trạng thái service/model.
- **Cấu hình**: `image3d.service_url` hoặc biến `PM_IMAGE3D_SERVICE_URL`;
  mặc định `http://127.0.0.1:8191`. Container dùng NVIDIA GPU passthrough và PyTorch
  CUDA 12.8; preset Nhanh và Chất lượng cao chọn cấu hình riêng cho từng lượt chạy.
- **Tài nguyên**: service xử lý một tác vụ GPU tại một thời điểm; mỗi người tối đa
  một job, timeout 3600 giây; job lưu 14 ngày tại `<data>/image3d/jobs`.
- **Xem kết quả**: mô hình GLB có thể xoay và xem trực tiếp trong trang Image 3D;
  thư viện `@google/model-viewer` được tự lưu trữ tại `static/modules/image3d/vendor`
  (Apache-2.0, xem `THIRD_PARTY_LICENSES/model-viewer-Apache-2.0.txt`).
- **Bật**: `image3d.enabled` / `PM_IMAGE3D=1`. Module nhạy cảm; admin phải cấp quyền
  `image3d` riêng cho tài khoản.
- **Kiểm thử**: `.venv/Scripts/python -m pytest tests_hub/test_image3d.py -q`. Kiểm thử integration cần
  Docker Desktop GPU và có thể tải các checkpoint Pixal3D/TRELLIS.2 từ Hugging Face.
