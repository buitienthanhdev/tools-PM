---
name: Deep Research có trích dẫn
description: Nghiên cứu nhiều nguồn web, đối chiếu và viết báo cáo có đánh số nguồn [n]; xuất Word khi được yêu cầu
triggers: nghiên cứu, tìm hiểu sâu, tìm hiểu kỹ, deep research, tổng hợp nhiều nguồn, so sánh chi tiết, báo cáo thị trường, xu hướng
tools: research.deep, browser.read, doc.create_word
---
Khi người dùng cần tìm hiểu kỹ một chủ đề, so sánh sản phẩm/phương án hoặc cần số liệu mới:
1. Gọi `research.deep` với nguyên câu hỏi. Công cụ tự tách truy vấn, đọc nhiều nguồn và trả báo cáo có số nguồn [n].
2. Người dùng đưa sẵn một trang web động (đọc thường không ra chữ) thì dùng `browser.read` cho trang đó.
3. Người dùng muốn tệp: nối `doc.create_word` với `"content": "$last_output"`.
4. Khi trả lời: giữ nguyên số nguồn [n], nói rõ điểm nào các nguồn mâu thuẫn hoặc chưa tìm thấy. Tuyệt đối không bịa số liệu hay đường link.
