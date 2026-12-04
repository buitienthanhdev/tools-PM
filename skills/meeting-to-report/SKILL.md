---
name: Meeting to Word Report
description: Bóc băng ghi âm cuộc họp bằng Whisper rồi tổng hợp biên bản / báo cáo tiến độ xuất file Word (.docx)
triggers: bóc băng, biên bản họp, cuộc họp, xuất word, báo cáo word, docx, tóm tắt ghi âm
tools: whisper.transcribe, doc.create_word
---
Khi người dùng gửi file ghi âm cuộc họp và yêu cầu tóm tắt hoặc xuất báo cáo Word:
1. Gọi `whisper.transcribe` để chép lại toàn bộ nội dung âm thanh thành văn bản.
2. Phân tích nội dung đã bóc băng thành các mục rõ ràng: Tóm tắt điều hành, Nội dung chính, Quyết định đã thống nhất, Danh sách đầu việc (Action Items).
3. Gọi `doc.create_word` để xuất tệp `.docx` chuyên nghiệp và trả thẻ tải xuống ngay trong khung chat.
