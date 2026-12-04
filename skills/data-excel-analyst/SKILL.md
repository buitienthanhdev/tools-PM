---
name: Data & Excel Analyst
description: Phân tích số liệu, chạy Python Sandbox tính toán/xử lý CSV và xuất bảng tính Excel (.xlsx) có công thức
triggers: excel, xlsx, bảng tính, phân tích dữ liệu, thống kê, tính toán, biểu đồ, csv, python
tools: project.search_knowledge, python.run_analysis, doc.create_excel
---
Khi người dùng yêu cầu phân tích số liệu, tính toán hoặc tạo file Excel:
1. Nếu cuộc trò chuyện thuộc dự án, gọi `project.search_knowledge` để lấy số liệu chính xác từ tệp dự án.
2. Khi cần tính toán phức tạp hoặc tổng hợp bảng, gọi `python.run_analysis` để chạy Python tính toán chính xác 100% (không nhẩm tay).
3. Khi người dùng cần xuất bảng tính, gọi `doc.create_excel` với tiêu đề cột và dữ liệu chuẩn để xuất file `.xlsx` thật.
