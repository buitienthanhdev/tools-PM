# Photo Studio: kết quả audit P0 và Master Execution Prompt

Audit ngày 2026-12-28 trên commit `0cdc85d`. Phần 1 là dữ kiện đã kiểm tra. Phần 2 là prompt để giao cho Claude Code.

## 1. Kết quả audit

### 1.1. Sonxit hiện có gì

| Hạng mục | Thực tế trong mã nguồn |
| --- | --- |
| Backend | Flask. Module tự nạp qua `modules/<tên>/module.json`. Khoá GPU chung `core.gpu.task` |
| Frontend | JavaScript thuần, **không có React**. Gộp bằng esbuild, đích `chrome70, firefox68, safari13, edge79` |
| Trang ảnh hiện có | `/Image`: cắt, xoay, 5 thanh chỉnh (sáng, tương phản, bão hoà, sắc độ, mờ), cọ tô vùng, so sánh trước/sau, dự án lưu trong IndexedDB. Render bằng canvas 2D |
| AI ảnh hiện có | `/api/image/ai/<tool>`: tách nền (BiRefNet), xoá vật thể (LaMa), khử nhiễu (SCUNet), khử nhoè (NAFNet), tô màu (DDColor), tăng chi tiết (Real-ESRGAN), phục hồi mặt (GFPGAN) |
| Kho model | `modules/image_ai/model_store.py`: ghim phiên bản, kiểm tra SHA-256, có trường license |
| GPU | RTX 5090 nằm ngay trên máy chủ production, không cần worker từ xa hay VPN |

Vì vậy phần lớn P5 (AI Photo Studio) đã có. Phần còn thiếu là editor realtime, filter, beauty và makeup.

### 1.2. Vấn đề có sẵn

1. **AI ảnh đang chạy bằng CPU.** Venv production cài cả `onnxruntime` lẫn `onnxruntime-gpu` 1.31.0, và thực tế chỉ còn CPU provider. Tách nền một ảnh mất khoảng 4,6 giây (đo riêng bước suy luận, 1024×1024).
2. **GFPGAN đang được dùng nhưng license không sạch cho thương mại.** Repo ghi Apache-2.0, nhưng file LICENSE liệt kê thành phần StyleGAN2 (NVIDIA, chỉ phi thương mại) và DFDNet (CC BY-NC-SA 4.0). Dataset FFHQ là CC BY-NC-SA 4.0.

### 1.3. Điều chỉnh so với bản nghiên cứu

| Bản nghiên cứu | Kết quả kiểm tra | Quyết định |
| --- | --- | --- |
| OpenLight làm editor core | `roprgm/openlight` @ `f2a49ab`, MIT, 12 sao. Giao diện là React 19, chỉ chạy WebGPU, không có fallback. Lõi `src/core` khoảng 4.500 dòng, không dùng React nhưng phụ thuộc `vgpu`, `zustand`, `zod` | Không nhúng. Tham khảo thuật toán (LUT, HSL, curves, heal), giữ ghi công MIT nếu chép mã |
| WebGPU + fallback WebGL | Phải viết và kiểm thử hai bộ shader cho cùng một kết quả | Chỉ dùng **WebGL2**: có texture 3D cho LUT, đủ cho mọi hiệu ứng P1–P4 |
| Face parsing cần weights riêng | Model Selfie Multiclass của MediaPipe tách da mặt, da người, tóc, quần áo; model card ghi Apache-2.0. Face Landmarker cũng Apache-2.0 | Dùng cặp này. Môi, mắt, mày lấy từ đường viền landmark. Không dùng weights CelebAMask-HQ |
| GFPGAN benchmark | Xem 1.2 | Không đưa vào Photo Studio nếu dùng thương mại |
| OpenGPEX | GPL-3.0, 10 sao | Chỉ đọc tham khảo |
| MODEL_LICENSE_REGISTRY mới | `model_store.py` đã có trường license | Mở rộng kho sẵn có, không tạo hệ thống thứ hai |
| Lưu project trên database | `/Image` đang lưu tại trình duyệt, ảnh không rời máy khách | Giữ IndexedDB ở P1. Lưu trên máy chủ là quyết định riêng vì kéo theo quota và dữ liệu khuôn mặt |

Chưa kiểm tra: chất lượng mask và landmark trên ảnh thật, tốc độ trên điện thoại, FLUX-Makeup, nguồn dữ liệu huấn luyện của LaMa và các model còn lại.

## 2. Master Execution Prompt

```text
Bạn làm việc trong worktree D:\tools PM\aaap-dev (nhánh feature/accounting). Hãy xây module Photo Studio cho Sonxit.
Đọc docs/photo-studio/master-prompt.md phần 1 trước; kiểm tra lại dữ kiện nào có thể đã đổi.

MỤC TIÊU
Trình chỉnh ảnh không phá huỷ tại /photo-studio: filter, chỉnh màu, làm đẹp, trang điểm chạy realtime trong trình duyệt;
tác vụ AI nặng gọi API ảnh sẵn có.

RÀNG BUỘC
- JavaScript thuần theo quy ước module hiện có; không thêm React hay framework UI.
- Một engine WebGL2 duy nhất. Không có WebGL2 thì báo rõ, không giả vờ chạy.
- Kéo thanh trượt không được gửi ảnh lên máy chủ.
- Ảnh gốc bất biến. Trạng thái chỉnh sửa là danh sách layer có phiên bản; preview và xuất file dùng chung một đường render.
- Ảnh, landmark và mask khuôn mặt chỉ ở trình duyệt; chỉ gửi ảnh lên khi người dùng bấm công cụ AI máy chủ.
- Dùng lại /api/image/*, model_store, core.gpu, hệ thống quyền (quyền "image"). Không nhân bản chúng.
- /Image giữ nguyên hành vi.
- Chỉ dùng model có license code, weights và dữ liệu huấn luyện đã ghi trong MODEL-LICENSES.md. Loại CodeFormer, SHMT,
  weights CelebAMask-HQ, GFPGAN khỏi Photo Studio.
- Không sao chép LUT, tên hay tài sản của SODA, B612, Xingtu. Preset tự thiết kế bằng tham số.
- Làm thon mặt, mắt, mũi bằng biến dạng lưới theo landmark; son, má, mắt bằng mask và hoà màu. Không dùng diffusion.
- File runtime MediaPipe và model phục vụ từ chính máy chủ, ghim phiên bản và SHA-256; không gọi CDN.

CÁC MỐC (xong, test đạt và báo cáo từng mốc rồi mới sang mốc sau)
P1 Editor core: mở ảnh (đúng hướng EXIF), exposure, contrast, highlights, shadows, nhiệt độ màu, tint, vibrance, saturation,
   HSL, curves, crop/xoay, layer bật/tắt và opacity, undo/redo, before/after, zoom/pan, lưu và mở lại project, xuất JPEG/PNG/WebP.
   Đạt khi: ảnh gốc giữ nguyên hash; tham số 0 cho ảnh ra trùng ảnh vào (sai số tối đa 1/255);
   preview khớp file xuất; mở lại project cho kết quả giống hệt.
P2 Filter: preset = LUT + tham số + grain/vignette/glow, cường độ 0–100%, thumbnail từ chính ảnh đang mở, preset cá nhân, có phiên bản.
   Bắt đầu 24 preset chất lượng (Hàn, Nhật, chân dung, phim), rồi mới mở rộng.
   Đạt khi: cường độ 0 trùng ảnh gốc; không preset nào giống nhau; da không ngả màu lạ trên bộ ảnh da sáng và da tối.
P3 Beauty: landmark nhiều khuôn mặt, làm mịn giữ kết cấu, sáng da, xoá mụn, chỉnh mặt/hàm/cằm/mắt/mũi.
   Đạt khi: pixel ngoài mask không đổi; nền sát mặt không cong thấy được ở mức tối đa; không có mặt thì báo rõ.
P4 Makeup: son, má, mày, kẻ mắt, phấn mắt, nền; preset trang điểm.
   Đạt khi: màu không lem quá đường viền trên ảnh chính diện; ghi rõ kết quả với mặt nghiêng, bị che, tóc che mặt.
P5 AI máy chủ: nối tách nền, xoá vật thể, khử nhiễu, khử nhoè, tăng chi tiết; kết quả thành layer mới; có tiến độ, huỷ, thử lại.
P6 Hoàn thiện: hiệu năng, bộ nhớ, dọn dữ liệu, tài liệu, rollback, test hồi quy toàn Hub.

KIỂM THỬ
- Bộ ảnh có quyền sử dụng: chính diện, nghiêng, nhiều mặt, da sáng/tối, thiếu sáng, có makeup sẵn, bị che, tóc che, 24 MP, phong cảnh, sản phẩm.
- Đo rồi mới đặt mục tiêu tốc độ. Đo trên desktop và mức giả lập điện thoại yếu; ghi rõ cái nào là giả lập.
- Test trình duyệt thật ở 390, 820, 1440 px, không lỗi JS.
- Không bịa số liệu. Phân biệt: Đạt / Lỗi / Chưa chạy / Bị chặn.

QUYỀN HẠN
- Hỏi trước khi: đổi schema hay dữ liệu production, lưu ảnh khuôn mặt trên máy chủ, đổi chính sách quyền,
  thêm model license chưa rõ, gỡ chức năng đang có.
- Commit sau mỗi mốc đạt; build lại static/dist; deploy bằng scripts/deploy_accounting.ps1.
- Trả lời bằng tiếng Việt, ngắn gọn.
```

## 3. Trạng thái

- **P1 xong (2026-12-28):** `static/modules/photo_studio/` (`model.js` dữ liệu và hình học, `engine.js` WebGL2, `store.js` IndexedDB, `photoStudioModule.js` giao diện). Test: `tests_hub/test_photo_studio.py`, chạy trong Chrome thật.
- Đo trên RTX 5090, ảnh 24 MP: mở 0,35 giây; kéo thanh đến khi GPU vẽ xong khoảng 10 ms (gồm cả chờ khung hình); xuất JPEG đầy đủ 0,8 giây. Chưa đo trên điện thoại thật.
- Chưa có trong P1: mask theo vùng cho từng lớp (làm cùng P3), đọc RAW, giữ EXIF và không gian màu rộng khi xuất (ảnh xuất là sRGB, không EXIF).
- `onnxruntime-gpu`: DDColor (tô màu) trên CUDA cho màu sai nên ghim ở CPU. Cài lại `requirements.txt` sẽ kéo bản CPU về, xem ghi chú trong file đó.
- **P2 xong (2026-12-29):** `filters.js` có 24 bộ lọc trong 4 nhóm, dựng hoàn toàn bằng tham số (không dùng file LUT 3D); thêm hiệu ứng toả sáng, tối góc, hạt phim cho mọi lớp.
  Dự án lưu bản sao tham số của bộ lọc nên sửa bộ lọc sau này không đổi ảnh cũ. Bộ lọc cá nhân nằm ở localStorage theo tài khoản.
  Kiểm tra da: 6 màu da từ rất sáng tới rất tối (góc sắc Lab 25–85°, độ đậm 0,4–1,6 lần, độ sáng lệch dưới 16) và xem bằng mắt trên 2 ảnh chân dung NASA. Chưa thử ảnh thiếu sáng, nhiều người.
- **P3 xong (2026-12-29):** `face.js` tìm mặt, dựng mask và lưới biến dạng; `engine.js` thêm một bước vẽ cho khuôn mặt và bản ảnh đã xoá đốm. Bản quyền: `MODEL-LICENSES.md`.
  Landmark và mask chỉ ở trong bộ nhớ, dự án chỉ lưu giá trị thanh trượt và toạ độ đốm đã xoá.
  Ngoài mask và lưới, ảnh đúng từng pixel. Ở mức tối đa cả 5 mục, đường thẳng nằm ngay cạnh mặt vẫn cong nhẹ khi soi bằng lưới kẻ; không bị gấp khúc.
  Xoá mụn là chấm tay từng nốt, không tự tìm nốt.
- **P4 xong (2026-12-29):** son, má hồng, phấn mắt, kẻ mắt, lông mày, kem nền và tông nền; 8 kiểu có sẵn trong `looks.js`; màu tự chọn; chỉnh chung hoặc riêng từng mặt.
- **Kết quả theo loại ảnh (P3 + P4), xem bằng mắt ở độ đậm tối đa trên ảnh NASA:**

  | Ca | Kết quả |
  | --- | --- |
  | Chính diện, da sáng và da tối | Đạt: son không ra quá 2 pixel ngoài viền môi (test tự động), răng không dính màu |
  | Đeo kính, tóc mái, tóc che một bên | Đạt: không tô lên gọng kính và tóc |
  | Vật che một phần miệng (ảnh tự ghép) | Đạt: không tô lên vật che |
  | Thiếu sáng (ảnh tự làm tối còn 22%) | Đạt sau khi sửa: màu trang điểm tối theo ảnh |
  | Mặt nằm ngang trong ảnh nhóm | Đạt |
  | Nghiêng hẳn, ngửa mạnh | Một phần: bỏ qua mắt và lông mày, có báo cho người dùng; son có thể lệch nhẹ ở môi dưới |
  | Mặt rất nhỏ trong ảnh đông người | Lỗi: ảnh khoảng 44 người chỉ nhận ra 1 mặt; ảnh nhóm trên ISS nhận 4 trong 6 |
  | Ảnh không có người | Đạt: báo rõ |
  | Mặt đã trang điểm đậm sẵn, ảnh sản phẩm | Chưa chạy |

- **Tốc độ đo được (RTX 5090):** ảnh 24 MP tìm mặt lần đầu 1,4 giây, kéo thanh 1,5 ms mỗi khung (chậm nhất 8 ms), xuất 0,6 giây. Ảnh 6 mặt: tìm 2,2 giây, kéo thanh 6 ms.
  **Giả lập** CPU chậm 6 lần (GPU vẫn là GPU máy bàn): tìm mặt 5,6 giây, trong đó trang đứng tối đa 2 giây; kéo thanh 11 ms. Chưa đo trên điện thoại thật.
- **P5 xong (2026-12-29):** thẻ AI (`ai.js`, `aiPanel.js`) dùng lại `/api/image/*`: tách nền, xoá vật thể, khử nhiễu, khử nhoè, tăng chi tiết. Mỗi kết quả là một lớp AI nằm dưới các chỉnh sửa khác: bật/tắt, độ mạnh, xoá, hoàn tác. Có tiến độ, huỷ, thử lại.
  - Tách nền chỉ lưu đường cắt nên đổi được màu nền. Xoá vật thể chỉ gửi vùng quanh nét tô và chỉ lưu phần được vẽ lại.
  - Khử nhiễu, khử nhoè và tăng chi tiết vẽ lại cả ảnh, nên che các lớp AI chạy trước đó (trừ tách nền). Muốn sửa lớp trước thì chạy lại.
  - Ảnh gửi từ đây có cờ `temporary=1`: máy chủ xoá ảnh vào khi xử lý xong, xoá kết quả khi trình duyệt nhận xong (`POST /api/image/discard`) hoặc sau 10 phút, và không ghi vào thư viện. `/Image` giữ nguyên hành vi.
  - Đo bằng model thật (RTX 5090, ảnh 1,3 MP, gồm cả nạp model): tách nền 4,7 giây, tăng chi tiết 2,4 giây, khử nhiễu 3–10 giây, xoá vật thể 10–11 giây, khử nhoè 24–27 giây (model này chỉ chạy bằng CPU). Tách nền ảnh 24 MP 1,6 giây khi model đã nạp. Huỷ khử nhiễu 24 MP: dừng sau 0,2 giây.
  - Giới hạn: tăng chi tiết tối đa 8 MP; khử nhiễu, khử nhoè tối đa 32 MP; vật cần xoá quá lớn thì phần vẽ bù mềm hơn xung quanh vì model làm việc ở 512 px.
- **P6 xong (2026-12-29):** tìm khuôn mặt chuyển sang luồng riêng (`faceWorker.js`, tự lùi về chạy trên trang nếu trình duyệt không hỗ trợ): khi giả lập CPU chậm 6 lần, trang đứng lâu nhất giảm từ 1978 ms xuống 52 ms. Màn hình đầu hiện dung lượng dự án đang chiếm; file của lớp AI đã xoá được dọn khi mở lại dự án; xoá dự án thì xoá cả lớp AI.
- **Chưa làm:** đo trên điện thoại thật; mask theo vùng cho lớp chỉnh màu; đọc RAW; giữ EXIF.

## 4. Quay lại bản trước

- Dữ liệu dự án nằm ở trình duyệt người dùng, không có migration trên máy chủ. Bản cũ mở dự án mới thì bỏ qua phần nó không biết (khuôn mặt, lớp AI) và không xoá file.
- Trả code: `git -C "D:\tools PM\tools PM" reset --keep <HEAD ghi trong backups\pre-accounting-*\HEAD.txt>` rồi khởi động lại máy chủ.
