---
name: Multimedia Research & Executive Briefing
description: Kết hợp tìm kiếm web, đọc tài liệu, tra cứu luật để lập báo cáo tiến độ chuyên sâu (.docx) và tạo bản tin giọng nói AI (.wav)
triggers: báo cáo tiến độ, genreport, tổng hợp tin tức, nghiên cứu sâu, đọc thành giọng nói, bản tin âm thanh, tóm tắt đa nguồn
tools: web.search, web.fetch_page, legal.ask, genreport.generate, doc.create_word, voxcpm.speak
---
Khi người dùng yêu cầu nghiên cứu tổng hợp, viết báo cáo tiến độ kỹ thuật hoặc chuyển kết quả phân tích thành giọng đọc:
1. Thu thập dữ liệu thực tế bằng `web.search`, `web.fetch_page`, `doc.read` hoặc `legal.ask`.
2. Nếu người dùng yêu cầu báo cáo tiến độ công việc chuẩn doanh nghiệp, gọi `genreport.generate`; nếu yêu cầu tài liệu tổng hợp chung, gọi `doc.create_word`.
3. Nếu người dùng muốn nghe bản tóm tắt âm thanh, nối tiếp `voxcpm.speak` với `"text": "$last_output"` để xuất tệp `.wav`.
