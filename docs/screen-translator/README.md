# Screen Translator — tài liệu kỹ thuật

Trạng thái hiện tại: xem mục "Kiểm chứng" và "Giới hạn". Tài liệu này mô tả đúng mã đã có, không phải kế hoạch.
(Bản yêu cầu gốc đòi 11 tệp tài liệu riêng; gộp thành một tệp để khỏi lặp nội dung.)

## 1. Nền tảng có sẵn (baseline)
- Backend Flask (`app.py`), module tự nạp qua `modules/<tên>/module.json` (`core/module_manifest.py`).
- Frontend JS thuần, không framework, bundle bằng esbuild (`scripts/build_frontend.py`).
- OCR cục bộ: EasyOCR vi+en (đã dùng cho Kế toán, Pháp luật). LLM cục bộ: Ollama `qwen4:35b-a3b` ở 127.0.0.1:11434.
- Không có .NET SDK trên máy, không có hạ tầng desktop/extension trước đó → ứng dụng Windows viết bằng Python/tkinter
  (chạy bằng Python sẵn có của ZEROXAI), tiện ích MV3 viết JS thuần.
- Máy chủ bị Cloudflare Tunnel mở ra Internet (sonxit.io.vn → 127.0.0.1:5000), nên phải chặn truy cập qua tunnel.

## 2. Kiến trúc
```
Ứng dụng Windows (tkinter)  ─┐  HTTP loopback + token
Tiện ích Chrome/Edge (MV3)  ─┼─► /api/screen-translator/*  (modules/screen_translator/api.py)
Trang hub /screen-translator ┘        │ job thread, hàng đợi 1 lượt, timeout 180 s, huỷ
                                       ▼
                     engine.run_pipeline: kiểm ảnh → phóng ảnh nhỏ → EasyOCR (CPU) → thứ tự đọc
                     → gom đoạn → nhận diện ngôn ngữ → Ollama cục bộ (JSON theo id đoạn) → ánh xạ → kết quả
```
Chọn HTTP loopback thay Native Messaging: runtime đã là máy chủ HTTP cục bộ; Native Messaging cần đăng ký registry
và một tiến trình cầu nối riêng mà không tăng thêm bảo đảm so với các lớp chặn ở mục 4.

### Hợp đồng dữ liệu (kết quả job)
`{imageWidth, imageHeight, sourceLanguage, targetLanguage, originalBlocks[{id,text,confidence,boundingBox{x,y,width,height},readingOrder}],
paragraphs[{id, blockIds[], text, translatedText|null, status: ok|not_translated|same_language, missingTokens[], boundingBox}],
warnings[], processingMetrics{preprocessingMs, ocrMs, translationMs, totalMs}, translationModel, ocrEngine}`.
Toạ độ theo điểm ảnh của vùng đã chụp. `confidence` là điểm của EasyOCR, không phải xác suất đã hiệu chỉnh.
Dịch theo đoạn (giữ ngữ cảnh); lớp tại chỗ đặt bản dịch vào khung bao của cả đoạn, không giả vờ khớp từng block.

API: `GET health`, `POST pair`, `GET capabilities`, `POST settings`, `POST selftest`, `POST jobs`, `GET jobs/<id>`, `POST jobs/<id>/cancel`.
Trạng thái job: CREATED → PREPROCESSING → OCR_PROCESSING → LANGUAGE_DETECTION → TRANSLATING → RESULT_MAPPING → COMPLETED | FAILED | CANCELLED | TIMEOUT.

## 3. Model và giấy phép
| Thành phần | Model | Giấy phép | Ghi chú |
|---|---|---|---|
| OCR | EasyOCR 1.7.2, Reader(["vi","en"]) | Apache-2.0 (mã + model) | Chỉ chữ Latin; không đọc được Trung/Nhật/Hàn |
| Dịch | Ollama `qwen4:35b-a3b` (đã cài) | theo giấy phép model Qwen | Không cài thêm model nào |

Ngôn ngữ đích chỉ có dấu "đã kiểm chứng" sau khi `POST selftest` dịch thật câu mẫu, giữ đủ số/URL, và (với tiếng Việt)
kết quả được nhận là tiếng Việt. Kết quả lưu kèm tên model; đổi model thì phải kiểm lại.
Không có trình quản lý tải model: không tải gì cả, model do Ollama/EasyOCR đã có trên máy.

## 4. Bảo mật và quyền riêng tư
- Chỉ loopback: `remote_addr` phải là 127.0.0.1/::1, Host phải là localhost/127.0.0.1, và yêu cầu có `CF-Connecting-IP`,
  `CF-Ray`, `X-Forwarded-For`… (dấu hiệu đi qua tunnel) bị 403. Chặn luôn DNS rebinding nhờ kiểm Host.
- Nguồn gọi: không Origin (ứng dụng desktop), cùng origin (trang hub ở 127.0.0.1), hoặc `chrome-extension://lnacgemoahmgcjnfamcbaiopapnlgeen`
  (ID cố định nhờ khoá công khai trong manifest). Trang web khác bị 403.
- Token ngẫu nhiên 256 bit (`%LOCALAPPDATA%\ZEROXAI\screen_translator.token`), bắt buộc ở header `X-ST-Token`.
- Dịch chỉ gọi Ollama khi `ollama_url` là loopback và model không phải bản cloud (`-cloud`, `remote_host`); gọi thẳng model
  đã kiểm, không đi qua danh sách model dự phòng. Không có đường dịch nào ra ngoài.
- Ảnh chỉ nằm trong RAM; không lưu ảnh, không lưu lịch sử dịch; log chỉ ghi id job, số block, thời gian, mã lỗi.
  (Chế độ OCR GPU tuỳ chọn dùng tệp .npy tạm của worker và xoá ngay; mặc định là CPU, không ghi tệp.)
- Giới hạn: ảnh ≤ 12 MB, 8–4096 px mỗi cạnh, PNG/JPEG/WebP/BMP; tối đa 3 job đang chạy, 50 job trong bộ nhớ, tự dọn sau 15 phút.
- Còn lại: mọi tiến trình chạy trên máy (cùng người dùng) đều gọi được API — coi máy cục bộ là tin cậy.

### Đăng nhập (đổi 2026-12-30)
Dịch, tải ứng dụng và trang `/screen-translator` không cần đăng nhập, trên mọi thiết bị (tối đa 20 lượt dịch/phút mỗi IP, 3 lượt chạy cùng lúc).
Cài đặt chung, khoá API và tự kiểm vẫn cần admin. Đăng nhập trong ứng dụng là tuỳ chọn; các máy khách vẫn xử lý được `login_required`
nếu sau này đóng lại:
- Ứng dụng Windows: tự hiện hộp đăng nhập khi máy chủ trả `login_required`, xong thì dịch tiếp vùng vừa chọn. Chỉ lưu cookie phiên,
  mã hoá DPAPI ở `%LOCALAPPDATA%\ZEROXAI\screen_translator.login`; không lưu mật khẩu. Đăng xuất ở menu chuột phải.
- Tiện ích: dùng chung phiên web của trình duyệt (`credentials: include` + `host_permissions`).
- Bản Python/tkinter cũ: như ứng dụng Windows, dùng chung tệp phiên nên đăng nhập ở một bản là đủ.

### Model dịch trên máy chủ (2026-12-30)
Thứ tự (`engine.MODELS`): `gemma4:12b` → Hy-MT3-1.8B → `qwen3:4b-instruct`; model chưa cài hoặc lỗi thì sang model kế tiếp.
- `gemma4:12b` (`ollama pull gemma4:12b`, 8 GB, Apache 2.0, ~10 GB VRAM) dịch cả màn hình một lượt và xem kèm ảnh vùng chụp nên tự sửa được chữ
  OCR đọc sai. Ảnh chỉ đưa cho Ollama trên máy chủ, không gửi API ngoài. Đo: ~0,5 giây khi đã nạp, ~6 giây khi phải nạp lại.

Hy-MT3-1.8B (dự phòng):
Cài: `ollama pull hf.co/tencent/Hy-MT3-1.8B-GGUF:Q4_K_M` (1,35 GB, Apache 2.0, ~2 GB VRAM). Chưa cài thì tự dùng `qwen3:4b-instruct`.
- Khuôn hội thoại Ollama tự suy ra từ GGUF này bị hỏng (câu cần dịch không tới model), nên gọi `/api/generate` với `raw` và khuôn gốc của
  Tencent (`llm.complete_raw`), mỗi đoạn một lệnh, 4 lệnh song song trong một lượt GPU.
- Đoạn mất số/link hoặc hỏng thẻ được dịch lại một lần, giữ bản ít lỗi hơn; đoạn không có kết quả thì qwen3 dịch.
- 17 ngôn ngữ đích. Hindi, Lào, Khmer chỉ hiện dạng chữ, không vẽ vào ảnh (Pillow không có libraqm). Ả Rập vẽ được nhờ `arabic.py`, nhưng trong ảnh bỏ dấu nguyên âm ngắn. Tiếng Lào còn lẫn từ Thái.
- Nhận dạng PP-OCRv5 chạy bằng ONNX Runtime (`onnx_rec.py`, model trong `%LOCALAPPDATA%\ZEROXAI\st-ocr\onnx`): giống hệt bản Paddle, nhanh hơn ~20 lần. Thiếu tệp thì tự dùng Paddle.
- Bộ đọc chữ không đọc được chữ Nga, Ả Rập, Hindi, Lào, Khmer: các ngôn ngữ này chỉ dùng làm đích.

### Dịch qua API ngoài (2026-12-26, `providers.py`)
Thay cho quy tắc "không có đường dịch nào ra ngoài" ở trên. Thứ tự: Gemini → Groq → Cloudflare → OpenRouter → Azure → DeepL →
Google (chỉ dịch vụ đã nhập key) → Ollama → MyMemory (không cần key, chỉ khi Ollama lỗi). Hết hạn mức/lỗi thì dịch vụ kế tiếp
dịch nốt các đoạn còn thiếu. Ảnh không gửi đi, chỉ gửi chữ. Key nhập ở trang Cài đặt (admin), lưu trong `data/config.json`;
số đã dùng ở `data/screen_translator/usage.json`. 429/hết hạn mức → nghỉ tới kỳ sau hoặc theo `Retry-After`; key sai → nghỉ 1 giờ.
Google Cloud tính tiền phần vượt nên có mức chặn cứng ≤ 500 nghìn ký tự/tháng (chỉ đếm lượt gọi từ công cụ này).

## 5. Hiệu năng (đo trên máy chủ, RTX 5090, ảnh 760×180, 2 dòng)
| Trường hợp | OCR | Dịch | Tổng phía máy chủ | Tổng kể cả chụp + gửi |
|---|---|---|---|---|
| Nguội (Ollama chưa nạp model) | 2.7 s | 16.7 s | 19.4 s | 19.7 s |
| Ấm (5 lần liên tiếp) | 0.27 s | 0.44–0.48 s | 0.71–0.76 s | 1.2–1.3 s |
| OCR ảnh 1920×1080 dày chữ (94 dòng), CPU | 4.9 s | – | – | – |

Model dịch tự nhả sau 30 s rảnh (chính sách chung của ZEROXAI), nên lần dịch sau một lúc nghỉ sẽ là "nguội".
OCR chạy CPU có chủ đích: chạy OCR trên GPU buộc ZEROXAI nhả model dịch khỏi VRAM, làm mỗi lượt mất ~21 s (đã đo).
Đổi sang GPU: `data/config.json` → `"screen_translator": {"ocr_device": "gpu"}`.

## 6. Cài đặt và chạy
- Trang trong hub: `http://127.0.0.1:5000/screen-translator` (chỉ mở được trên máy chủ).
- Ứng dụng Windows: nhấp đúp `modules/screen_translator/desktop/ScreenTranslator.vbs`. Nút nổi + `Ctrl+Alt+T`.
  Tự kiểm thử: `.venv\Scripts\python modules\screen_translator\desktop\zx_screen_translator.py --selftest`.
- Tiện ích: `chrome://extensions` hoặc `edge://extensions` → Chế độ nhà phát triển → Tải tiện ích đã giải nén →
  `modules/screen_translator/extension`. Bấm biểu tượng hoặc `Alt+Shift+T`.

Xử lý sự cố: "Không kết nối được" → ZEROXAI chưa chạy; "model_unavailable" → Ollama chưa chạy hoặc chưa có model;
"local_only" → đang mở qua sonxit.io.vn thay vì 127.0.0.1; tiện ích không chạy → trang nội bộ trình duyệt/PDF viewer.

## 7. Kiểm chứng và giới hạn
Xem phần báo cáo cuối của phiên triển khai; kết quả kiểm thử tự động: `tests_hub/test_screen_translator.py`
(chạy cả bài OCR + dịch thật bằng `ZX_ST_E2E=1`).
