---
name: Legal & Contract Review
description: Tra cứu luật Việt Nam qua Legal RAG và rà soát điều khoản hợp đồng/tài liệu dự án
triggers: đúng luật, trái luật, pháp luật, bộ luật, nghị định, thông tư, lương ot, tăng ca, hợp đồng, thử việc, bảo hiểm, phạt nguội, mức phạt
tools: legal.ask, project.search_knowledge, doc.create_word
---
Khi người dùng hỏi về pháp luật Việt Nam hoặc yêu cầu rà soát hợp đồng:
1. Nếu có tài liệu trong dự án, gọi `project.search_knowledge` để đọc điều khoản liên quan.
2. Gọi `legal.ask` để tra cứu căn cứ điều luật chính xác từ kho Legal RAG.
3. Nếu người dùng muốn xuất biên bản tư vấn/rà soát, gọi thêm `doc.create_word` để xuất file `.docx`.
