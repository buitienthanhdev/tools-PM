# 5 phút chuyển thế giới — /5-phut-chuyen-the-gioi

Người dùng đưa một vấn đề mà họ chưa có suy nghĩ, chính kiến → Hub đọc thế giới 30 ngày qua đang bàn gì về nó →
AI local viết một bài đọc ~5 phút: thế giới đang nói gì (có dẫn nguồn), các góc nhìn đang va chạm, một góc nhìn
nhân sinh quan mới, tiến bộ, 3 câu hỏi tự vấn và một việc nhỏ trong 24 giờ. Có thể hỏi tiếp trên cùng bằng chứng.

Bộ máy nghiên cứu: [mvanhorn/last30days-skill](https://github.com/mvanhorn/last30days-skill) (MIT, commit `28fc8d4`,
v4.8.1), vendor nguyên trạng trong `vendor/last30days/` (SKILL.md, references/, scripts/; bỏ `assets/` ảnh/nhạc demo).
Giấy phép: `../../THIRD_PARTY_LICENSES/last30days-skill-MIT.txt`.

| Thành phần | Vị trí |
| --- | --- |
| Lập truy vấn, thu thập, tổng hợp | `engine.py` |
| API `/api/worldview/status`, `/ask`, `/jobs/<id>` | `api.py` |
| Cấu hình (`worldview.enabled`, `PM_WORLDVIEW=1`, `PM_MODEL_WORLDVIEW`) | `settings.py` |
| Giao diện | `../../static/modules/worldview/worldviewModule.js` |
| Test | `../../tests_hub/test_worldview.py` (`WORLDVIEW_LIVE=1` để gọi Internet thật) |

## Luồng

1. **Lập truy vấn** — AI chuyển vấn đề tiếng Việt thành chủ đề tiếng Anh (Reddit/HN) + truy vấn báo chí Anh/Việt.
2. **Thu thập song song** (~10-25 giây):
   - engine last30days chạy subprocess bằng Python của Hub (chỉ dùng thư viện chuẩn), `--emit=compact --auto-resolve`,
     nguồn không cần khoá API: `reddit,hackernews,polymarket` (đổi bằng `worldview.sources`). Engine tự xếp hạng,
     gom cụm, lọc liên quan, kéo bình luận nổi bật. HOME riêng ở `<PM_DATA_DIR>/worldview/home`; khoá API của Hub
     không được chuyển sang engine; không đọc cookie trình duyệt, không lưu file báo cáo.
   - Google News RSS 30 ngày (tiếng Anh + tiếng Việt), Lemmy (thảo luận Fediverse kiểu Reddit).
3. **Tổng hợp** — AI viết theo phương pháp synthesis của last30days (bám bằng chứng, trích bình luận, nói thẳng khi
   dữ liệu mỏng) + khung "góc nhìn mới". Link nào không có trong bằng chứng sẽ bị gỡ (chống bịa nguồn).

## Lưu ý vận hành

- Máy chủ hiện bị Reddit chặn IP (HTTP 403) → engine tự bỏ qua Reddit sau lần đầu (6 giờ). Hacker News, Polymarket,
  Google News, Lemmy vẫn chạy. Muốn có Reddit/X/YouTube: cấu hình khoá cho engine (xem `vendor/last30days/SKILL.md`,
  `CONFIGURATION` của repo gốc) — đặt trong `<PM_DATA_DIR>/worldview/home/.config/last30days/.env`.
- Cập nhật engine: clone lại repo, copy `skills/last30days/` (trừ `assets/`) vào `vendor/last30days/`, đổi
  `SOURCE_COMMIT` trong `engine.py`, chạy test.
- Quyền: admin tick "5 phút chuyển thế giới" cho tài khoản ở /admin (hoặc tự cấp khi `auto_approve`).
