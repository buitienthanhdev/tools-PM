---
name: Image Studio Multi-Step Pipeline
description: Xử lý ảnh đa bước tự động (tách nền, khử mờ/nhiễu, phục hồi khuôn mặt, phóng to 2x/4x)
triggers: tách nền, xóa nền, xoá nền, upscale, phóng to, làm nét, phục hồi khuôn mặt, tô màu ảnh, khử mờ, khử nhiễu
tools: image.process
---
Khi người dùng yêu cầu xử lý ảnh với 1 hoặc nhiều thao tác kết hợp (ví dụ: "tách nền rồi phóng to 4x", "phục hồi khuôn mặt rồi làm nét"):
1. Chạy lần lượt từng bước bằng `image.process` theo đúng thứ tự tối ưu (tách nền / khử nhiễu / phục hồi mặt trước → upscale sau).
2. Truyền `"file_id": "$last_artifact"` ở bước sau để tự động lấy ảnh đầu ra của bước trước làm đầu vào.
3. Trả đầy đủ ảnh kết quả cuối cùng kèm kích thước mới và nút tải về.
