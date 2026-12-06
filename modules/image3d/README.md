# Image 3D (`/image-3D`, quyền `image3d`)

Workspace tái dựng 3D đa góc: **4 ảnh Trước (0°) · Phải (90°) · Sau (180°) · Trái (270°)** của cùng một vật →
**một** mô hình 3D có texture PBR, xem/kiểm tra trong trình duyệt, xuất GLB/OBJ/PLY/STL.

## Phương pháp (nói rõ giới hạn)

Engine: [Pixal3D](https://github.com/TencentARC/Pixal3D) (MIT, Tencent ARC, commit `f7cf384`) trên
[TRELLIS.2](https://github.com/microsoft/TRELLIS.2) (MIT, commit `75fbf01`). Đây là **tái dựng sinh có điều kiện đa góc**
(multi-view-conditioned generative reconstruction): cả 4 ảnh đi vào **một** lượt lấy mẫu flow-matching, mỗi ảnh được chiếu
vào lưới voxel theo camera của rig cố định (`camera_rig.json`, fov 20°, khoảng cách 3.119). Không phải photogrammetry/MVS:
không ước lượng pose từ ảnh — pose lấy từ nhãn ô (Trước/Phải/Sau/Trái). Mặt trên, mặt dưới và khe khuất **do mô hình suy ra**;
báo cáo ghi tỉ lệ bề mặt thấy trực tiếp trong 4 ảnh (`observed.areaShare`) và trình xem có chế độ “Thấy / suy ra”.

Quy ước góc theo PHÍA CỦA VẬT (như bản vẽ nhân vật, 右側面 = bên phải nhân vật): **Phải** = thấy bên phải vật → vật quay mặt sang **phải** ảnh (khoá nội bộ `left`);
**Trái** = vật quay mặt sang **trái** ảnh (khoá `right`). Mặt nạ BiRefNet được làm sạch: bỏ mảnh vụn (chữ, đường kẻ), lấp lỗ kín < 3% diện tích.

**Tự kiểm tra hướng Trái/Phải** (`analysis.lr_orientation_score`, CPU, bật mặc định, tắt bằng ô "Tự kiểm tra hướng"): ở ảnh cạnh,
phần vật gần mặt trước phải giống màu ảnh Trước hơn ảnh Sau (histogram Lab, khoảng cách Hellinger). Điểm < −0.05 → tự đổi
Trái↔Phải (kể cả góc chéo) và ghi rõ trong Phân tích; |điểm| < 0.05 → không kết luận (vật trước/sau cùng màu — khi đó đặt
ngược cũng ít ảnh hưởng màu). Đã thử cách "dựng thử 2 lần, so IoU silhouette": **không phân biệt được** (ảnh nhân vật:
0.95 vs 0.94, vì đường viền hai bên gần như đối xứng gương) nên không dùng.

**Góc chéo (đã thử, đang tắt)**: service nhận được ảnh 45° (`service.rig_for`, có test khớp rig 4 góc), nhưng đo trên ghế có
ground truth: 4 góc Chamfer 0.0045 / F@2% 0.99 / IoU ~0.89; thêm 4 góc chéo thật → 0.041 / 0.55 / IoU ~0.6 (đổi chiều góc chéo
còn tệ hơn: IoU ~0.44, nên không phải lỗi đặt camera). Pixal3D được huấn luyện với rig 4 góc; Hub vì vậy không nhận góc chéo.
Không sinh góc chéo bằng AI: ảnh sinh không thêm thông tin thật. GLB đầu ra theo chuẩn glTF: Y lên, mặt trước +Z, phải +X.

## Pipeline

| Bước | Ở đâu | Việc thật |
|---|---|---|
| Kiểm tra ảnh | Hub `analysis.py` | định dạng (PNG/JPG/WEBP), cỡ, độ nét (phương sai Laplacian), nền phức tạp, file trùng |
| Tách nền | service `/segment` (BiRefNet) | chỉ ảnh không có alpha; lưu `cutouts/`, `masks/` |
| Kiểm tra mặt nạ | Hub | không có vật, vật quá nhỏ, chạm mép, mặt nạ rời rạc, cháy sáng trên vùng vật |
| Chuẩn hoá | Hub | cùng chiều cao vật ở 4 góc (khử chênh zoom), căn tâm, cạnh lớn nhất = 90% khung 1024, giữ tỉ lệ |
| Hướng Trái/Phải | Hub | so màu mép ảnh cạnh với ảnh Trước/Sau → tự đổi nếu nghi đặt ngược |
| Đối chiếu các góc | Hub | Trước↔Sau, Phải↔Trái, chéo đối diện (lật ngang): IoU mặt nạ + lệch bề rộng; ΔE màu; 2 góc trùng nhau |
| Dựng | service `/generate` | Pixal3D `run_mv` (cấu trúc thưa → hình học 512 → hình học 1024/1536 → texture), tiến độ thật theo bước lấy mẫu, huỷ được giữa chừng |
| Chọn bản | service | preset nhiều bản thử: giữ seed có silhouette IoU trung bình 4 góc cao nhất |
| Hậu xử lý | service | bỏ mảnh rời nhỏ (CuMesh), remesh topology (mặc định bật), giản lược, UV, bake texture PBR (o_voxel), GLB kèm pháp tuyến |
| Đánh giá | service `quality.py` | render lại 4 camera bằng nvdiffrast → IoU silhouette, lệch tỉ lệ bbox, ΔE; thống kê lưới, phủ UV, seam |
| Xuất | service `/convert` | OBJ+MTL+PNG, PLY (màu đỉnh), STL — tạo khi bấm, lưu `exports/`. FBX: không hỗ trợ (máy chủ không có Blender/FBX SDK) |

Preset (khác nhau ở tham số chạy thật — `profiles.py`):

| Preset | Hình học | Bước | Texture | Mặt tối đa | Bản thử |
|---|---|---|---|---|---|
| Xem nhanh | 1024 cascade | 6 | 1024 | 150k | 1 |
| Cân bằng | 1024 cascade | 8 | 2048 | 500k | 1 |
| Chất lượng cao | 1024 cascade | 12 | 4096 | 1M | 1 |
| Tối đa | 1536 cascade (hết VRAM → tự lùi 1024, ghi vào báo cáo) | 16 | 4096 | 1M | 2 |

## Vận hành

- **Service**: container `pm-image3d-pixal3d` (FastAPI, `127.0.0.1:8191`, 1 job GPU một lúc, API v2).
  Build/khởi động: `python scripts/setup_image3d.py --build`; kiểm tra: `--check`. Checkpoint trong volume `pixal3d-model-cache`.
- **Hub**: `modules/image3d/api.py`, job nền + `core.gpu.task` (xếp hàng với các module GPU khác), trạng thái lưu
  `<data>/image3d/jobs/<id>/job.json` (sống qua F5; máy chủ khởi động lại khi job đang chạy → job báo lỗi rõ ràng).
  Mỗi người 1 job đang chạy, timeout 3600 s, lưu 14 ngày.
- **Trình xem**: Three.js r134 tự lưu trữ (`static/modules/image3d/vendor/three`, MIT — `THIRD_PARTY_LICENSES/three.js-MIT.txt`).
- **Cấu hình**: `image3d.service_url` / `PM_IMAGE3D_SERVICE_URL`; bật `image3d.enabled` / `PM_IMAGE3D=1`. Module nhạy cảm: admin tick quyền.
- **Tài nguyên đo được** (RTX 5090 32 GB): xem `docs/image3d/test-report.md`.
- **Test**: `pytest tests_hub/test_image3d.py` (service giả). GPU thật: `IMAGE3D_GPU_TEST=1 IMAGE3D_SERVICE_URL=… IMAGE3D_TEST_VIEWS=<thư mục 4 ảnh>`.
