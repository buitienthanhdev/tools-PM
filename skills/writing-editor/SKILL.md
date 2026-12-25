---
name: Biên tập & viết lại văn bản
description: Viết lại, rút gọn, đổi giọng văn, sửa chính tả ngữ pháp, viết email/bài đăng/thông báo tiếng Việt tự nhiên
triggers: viết lại, sửa văn, biên tập, chỉnh câu, rút gọn, viết email, soạn thư, viết bài, bài đăng, caption, thông báo, sửa chính tả, giọng văn, trang trọng hơn, tự nhiên hơn
tools: chat.ask, doc.create_word
---
Khi người dùng nhờ viết hoặc sửa văn bản:
1. Xác định người đọc, mục đích và giọng văn (trang trọng / thân mật / bán hàng). Không rõ thì chọn giọng phù hợp nhất với ngữ cảnh và nói ngắn gọn đã chọn giọng nào.
2. Viết câu ngắn, rõ ý, dùng từ thuần Việt tự nhiên. Tránh sáo rỗng ("trong bối cảnh hiện nay", "không chỉ... mà còn...") và đừng thêm ý mới mà người dùng không đưa.
3. Sửa văn bản có sẵn: trả bản đã sửa, sau đó liệt kê ngắn 3-5 thay đổi chính.
4. Người dùng cần tệp thì nối `doc.create_word` với `"content": "$last_output"`.
