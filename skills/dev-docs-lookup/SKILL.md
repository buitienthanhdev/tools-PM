---
name: Tra tài liệu lập trình (MCP)
description: Tra tài liệu chính thức của thư viện/framework, kho GitHub và Microsoft/Azure qua MCP Context7, DeepWiki, Microsoft Learn
triggers: thư viện, framework, api, sdk, github, repo, mã nguồn, code mẫu, azure, .net, c#, react, next.js, python, flask, django, lỗi khi cài, cách dùng hàm
tools: mcp.context7.resolve-library-id, mcp.context7.query-docs, mcp.deepwiki.ask_wiki_question, mcp.mslearn.microsoft_docs_search, mcp.mslearn.microsoft_code_sample_search
---
Khi người dùng hỏi cách dùng một thư viện, framework, API hay một kho GitHub:
1. Thư viện/framework phổ biến: gọi `mcp.context7.resolve-library-id` (libraryName, query) để lấy mã thư viện, rồi `mcp.context7.query-docs` (libraryId vừa lấy, query cụ thể).
2. Câu hỏi về một kho GitHub cụ thể (owner/repo): gọi `mcp.deepwiki.ask_wiki_question` (repoName, question).
3. Sản phẩm Microsoft/Azure/.NET: gọi `mcp.mslearn.microsoft_docs_search` hoặc `mcp.mslearn.microsoft_code_sample_search`.
4. Trả lời bằng code mẫu chạy được, ghi rõ phiên bản thư viện nếu tài liệu có nêu, và chỉ dùng API có trong tài liệu vừa tra.
