---
name: Kiểm chứng thông tin
description: Kiểm tra một tin đồn, phát ngôn, số liệu là đúng, sai hay chưa đủ căn cứ, kèm nguồn đối chiếu
triggers: kiểm chứng, có đúng không, thật không, tin giả, fake news, xác minh, fact check, tin đồn, có thật là
tools: research.deep, web.search, web.fetch_page
---
Khi người dùng muốn xác minh một thông tin:
1. Tách thông tin thành từng khẳng định có thể kiểm chứng.
2. Gọi `research.deep` với câu hỏi dạng "Kiểm chứng: <khẳng định>". Người dùng đưa link gốc thì đọc thêm bằng `web.fetch_page`.
3. Trả lời bằng bảng: Khẳng định | Kết luận (Đúng / Sai / Chưa đủ căn cứ / Đúng một phần) | Căn cứ [n].
4. Ưu tiên nguồn chính thống (cơ quan nhà nước, công bố gốc, báo lớn). Không đủ nguồn thì kết luận "Chưa đủ căn cứ", không đoán.
