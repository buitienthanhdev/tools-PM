# Screen Translator — trạng thái triển khai (2026-12-24)

Trạng thái: **DONE_WITH_LIMITATIONS**

## Kiến trúc thực tế
- Máy chủ ZEROXAI (Flask, `modules/screen_translator/`): API jobs bất đồng bộ (`api.py`), pipeline (`engine.py`).
- OCR cục bộ: PaddleOCR 3.8 (PP-OCRv5 mobile: det, ch, latin, korean) chạy trong venv riêng
  `%LOCALAPPDATA%\ZEROXAI\st-ocr\venv` qua tiến trình `ocr_worker.py`; EasyOCR (vi+en) cho dòng tiếng Việt và làm dự phòng.
- Phân tích định dạng: `style.py` (OpenCV) — cỡ, màu chữ/nền, đậm, nghiêng, gạch chân, có chân/không chân, ký hiệu đầu dòng, canh lề, thụt lề.
- Dịch: API ngoài miễn phí nếu đã nhập key (xem README mục 4), hết hạn mức thì về Ollama.
- Dịch cục bộ: Ollama loopback, mặc định `Hy-MT3-1.8B` (từ 2026-12-30), dự phòng `qwen3:4b-instruct`; chặn model cloud/host từ xa (`ensure_local_llm`).
- Dựng ảnh dịch: `render.py` — mặt nạ nét chữ, nền phẳng tô màu / nền phức tạp `cv2.inpaint` (Telea), vẽ bản dịch bằng
  Arial/Times (đậm/nghiêng), Microsoft YaHei/MS Gothic/Malgun cho đích Trung/Nhật/Hàn; ngắt dòng, nới khung, co chữ tới 9px.
- Hiển thị: app Windows C# (WinForms .NET 10, `desktop-cs/`, bản tải về; bản tkinter cũ `desktop/` giữ để đối chiếu)
  phủ ảnh dịch đúng vùng chọn (Gốc/Bản dịch, đổi ngôn ngữ đích, độ rõ, kéo dời, chép, ghim; tự đóng khi đổi tab/ứng dụng/bị che);
  trang ZEROXAI (Bản dịch/Gốc/So sánh có thanh trượt, chép ảnh, lưu ảnh); tiện ích Chrome/Edge MV3 phủ ảnh dịch trong trang.
- Clipboard (app Windows): một lần chép đặt CF_UNICODETEXT + "HTML Format" (offset byte UTF-8) + CF_DIB + "PNG".
  Trang web: ClipboardItem image/png + text/html + text/plain.

## Đã kiểm chứng
- `pytest tests_hub/test_screen_translator.py`: 32 passed, 1 skipped (OCR/định dạng/đa ngôn ngữ/dựng ảnh/không sửa ảnh gốc).
- Khoanh vùng thật bằng app Windows (cửa sổ chữ Arial/Times, đậm/nghiêng/gạch chân, tiếng Trung): ảnh dịch tiếng Việt
  phủ đúng vị trí, giữ phông có chân, đậm/nghiêng/gạch chân, ký hiệu đầu dòng.
- Đọc đúng Trung/Nhật/Hàn/Anh/Việt trên ảnh mẫu.
- App C#: kéo chọn thật → ảnh dịch tiếng Việt phủ tại chỗ + thanh công cụ; đổi sang English bằng menu → dịch lại, hiện ghi chú
  "Chữ đã ở English"; mở Notepad → lớp dịch tự đóng; clipboard có Unicode text + HTML Format + Bitmap + PNG.

## Chưa kiểm chứng / giới hạn
- Chưa dán thử thật vào Word/Paint/Notepad (dữ liệu clipboard được tạo theo chuẩn, chưa kiểm ở ứng dụng đích).
- Không đo hiệu năng hệ thống; số đo lẻ: OCR ấm 0.4–2.5 giây, dịch 0.4–3.5 giây, dựng ảnh ~20 ms; lần đầu sau khởi động 10–20 giây.
- Chữ nghiêng nhận họ phông bằng cách vẽ lại dòng OCR và so hình (Times Italic → serif, Arial/Segoe Italic → sans).
- Nhận tên phông (`style.fontName`, danh mục 87 phông trong `fonts.py`: 18 phông Windows + 69 Google Fonts phổ biến như Roboto,
  Open Sans, Inter, Montserrat, Lato, Poppins, Be Vietnam Pro…; cài bằng `python scripts/install_google_fonts.py` vào thư mục phông
  của người dùng Windows chạy server). Vẽ lại dòng OCR bằng từng phông, vòng loại 15 phông rồi so cả dòng và từng từ.
  Đúng tên: 12px 54%, 16px 85%, 24px 90%, 32px 96% (chỉ 18 phông Windows: 92.6%); hay nhầm các phông gần giống nhau
  (Open Sans↔Noto Sans, Consolas↔JetBrains Mono/Source Code Pro, Inter↔Arial). Phông thương mại (Helvetica, SF Pro…) ra phông
  giống nhất. Ảnh dịch, ô bản dịch (nếu máy người dùng có phông đó), HTML chép sang Word dùng đúng phông; ảnh dịch lùi về họ
  phông nếu phông thiếu chữ Việt. ~250 ms/dòng.
- Chữ nhỏ < 15px dễ sai đậm/nghiêng; Times Bold cỡ lớn đôi khi thành thường.
- Nền ảnh chụp/hoa văn chỉ phục hồi gần đúng; màu chữ trên nền hoa văn có thể sai.
- Chưa có: chọn vùng nhiều màn hình/DPI hỗn hợp đã kiểm, thu phóng/kéo trong canvas web, trình quản lý model có SHA-256,
  ngắt mạng để kiểm chứng (đường dịch chỉ gọi loopback theo mã nguồn), WPF/Native Messaging (giữ kiến trúc tkinter + HTTP loopback có token sẵn có).
