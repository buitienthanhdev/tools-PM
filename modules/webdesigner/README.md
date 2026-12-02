# Web Designer — /web-designer

Dán link một trang web → Hub chạy quy trình `clone-website` của
[JCodesMore/ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template) (MIT, commit `14085f8`)
ngay trên máy chủ, bằng Chrome (Playwright) + AI local có thị giác (Ollama, mặc định model của Pháp luật, `gemma4:31b`):

1. **Map** — kiểm tra địa chỉ (chặn localhost/LAN), đặt tên site, tuyến `/`.
2. **Observe** — mở trang ở desktop 1440px + mobile 390px, cuộn hết trang (nạp ảnh lazy / reveal; web app cuộn trong
   khung được "trải" ra), tách phần trang, đo chữ thật, font đã nạp, bảng màu, bố cục; tải ảnh/nền/poster/favicon thật,
   lưu SVG inline (đã ghi màu currentColor) → `page-brief.md`, `extract.json`, ảnh chụp từng phần.
3. **Build** — mỗi phần: ảnh chụp + số đo → AI viết đoạn HTML Tailwind (khớp nguồn trước, chữ thật, tài sản nội bộ).
   Đầu ra được làm sạch: bỏ script/iframe/sự kiện, `javascript:`, vô hiệu gửi form và ô mật khẩu, nối tên file ảnh AI
   tự đặt về file thật (không khớp → để trống, ghi vào "Còn khác biệt").
4. **Compare** — chụp bản dựng desktop/mobile, so song song với nguồn; báo ảnh hỏng, lỗi JS, tràn ngang mobile,
   phần lệch chiều cao, font riêng, hoạt ảnh chưa dựng.

Sau đó: sửa từng phần bằng lời ("chữ to hơn, ba thẻ nằm ngang"), xem thử trực tiếp, tải HTML (.zip) hoặc
**gói Next.js cho Claude Code**: template gốc + `docs/research/<site>/` (brief, extract, ảnh chụp, `draft.html`) +
`public/sites/<site>/` (tài sản) + `HUONG-DAN.md` → mở bằng Claude Code, chạy `/clone-website <url>` để làm bản đầy đủ
(hover, menu, slider, hoạt ảnh).

| Thành phần | Vị trí |
| --- | --- |
| Chặn SSRF (mọi request/redirect/WebSocket của Chrome và tải file) | `netguard.py` |
| Map + Observe (Playwright), page brief | `observe.py` |
| Build + Compare (Ollama vision), làm sạch HTML | `build.py` |
| API `/api/webdesigner/*`, xem thử `/wd-preview/<token>/` | `api.py` |
| Cấu hình (`webdesigner.enabled`, `PM_WEBDESIGNER=1`, `PM_MODEL_WEBDESIGNER`) | `settings.py` |
| Template gốc (bỏ banner nhà tài trợ) | `vendor/ai-website-cloner-template/` |
| Giao diện | `../../static/modules/webdesigner/webdesignerModule.js` |
| Test | `../../tests_hub/test_webdesigner.py` |

## Vận hành

- Dữ liệu: `<PM_DATA_DIR>/webdesigner/jobs/<id>/` (job.json, extract.json, page-brief.md, shots/, sections/, site/);
  tự xoá sau `retention_days` (14). Tối đa 1 bản dựng chạy cùng lúc mỗi người, 2 trình duyệt cùng lúc toàn máy chủ.
- Thời gian: quan sát ~15-30 s; AI ~15-45 s mỗi phần (tối đa `max_sections` = 12) khi GPU rảnh.
- Model phải có khả năng `vision` (`ollama show <model>`); `/status` báo lỗi nếu không.
- Xem thử phục vụ ngoài `/api` bằng token khó đoán, header `Content-Security-Policy: sandbox allow-scripts ...`
  (không same-origin, không gửi form, không gọi mạng ngoài Tailwind CDN/Google Fonts), `noindex`.
- Quyền: module nhạy cảm (mở URL bất kỳ bằng trình duyệt máy chủ, tốn GPU) → không tự cấp khi đăng ký; admin tick
  "Web Designer" ở /admin. Người dùng phải xác nhận sở hữu/được phép dựng lại trang (không mạo danh, lừa đảo).
- Cập nhật template: clone lại repo, copy (trừ `.git`, `docs/assets/sponsors`) vào `vendor/ai-website-cloner-template/`,
  đổi `SOURCE_COMMIT` trong `api.py`, chạy test.
