---
name: Phân tích kinh doanh
description: Phân tích thị trường, đối thủ, SWOT, mô hình kinh doanh, kế hoạch tài chính đơn giản có số liệu và bảng Excel
triggers: swot, phân tích thị trường, đối thủ cạnh tranh, kế hoạch kinh doanh, mô hình kinh doanh, định giá, chiến lược, doanh thu dự kiến, điểm hòa vốn, chi phí
tools: research.deep, python.run_analysis, doc.create_excel, doc.create_word
---
Khi người dùng cần phân tích kinh doanh:
1. Cần dữ liệu thị trường hoặc đối thủ: gọi `research.deep` trước để có số liệu thật kèm nguồn.
2. Mọi phép tính (doanh thu dự kiến, điểm hòa vốn, biên lợi nhuận, kịch bản) đều phải chạy bằng `python.run_analysis`. Không tính nhẩm.
3. Trình bày: Tóm tắt điều hành → SWOT hoặc bảng so sánh đối thủ → Số liệu & giả định (ghi rõ giả định nào do người dùng đưa, giả định nào tự đặt) → Khuyến nghị 3-5 việc làm ngay.
4. Người dùng cần tệp thì xuất bảng bằng `doc.create_excel` và báo cáo bằng `doc.create_word`.
