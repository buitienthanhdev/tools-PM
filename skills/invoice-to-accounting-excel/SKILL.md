---
name: Invoice & Financial Excel Pipeline
description: Bóc tách hóa đơn/chứng từ ảnh hoặc PDF bằng Kế toán AI, kiểm tra tính toán bằng Python Sandbox và xuất bảng kê Excel (.xlsx)
triggers: hóa đơn, hoá đơn, chứng từ, biên lai, sao kê, bảng kê, thuế vat, đối soát, kế toán
tools: accounting.extract, python.run_analysis, doc.create_excel
---
Khi người dùng đính kèm ảnh chụp hoặc PDF hóa đơn/chứng từ kế toán:
1. Gọi `accounting.extract` để bóc tách đầy đủ thông tin nhà cung cấp, MST, ngày, mặt hàng, thuế VAT và tổng tiền.
2. Nếu cần kiểm tra chênh lệch, tính tổng nhiều dòng hoặc kiểm chứng thuế VAT, gọi `python.run_analysis` để tính chính xác tuyệt đối.
3. Nếu người dùng cần bảng tính hoặc báo cáo kế toán, gọi `doc.create_excel` (tự động nhận bảng từ bước trước) để trả tệp `.xlsx` chuẩn.
