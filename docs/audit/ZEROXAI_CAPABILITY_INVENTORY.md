# ZEROXAI — Capability Inventory

Trạng thái: **P** = production (đã deploy, có test), **B** = beta (chạy được, thiếu test/độ bền), **D** = demo/chưa rõ. Dựa trên code + test + ghi chú deploy; chưa chạy lại toàn bộ test trong đợt audit này.

| Capability | Tool id / route | Engine | Backend thật? | Test | Trạng thái | Ghi chú |
|---|---|---|---|---|---|---|
| Chat + Agent | `chat.ask`, `/api/ai/agent`, `core/agent_*` | Ollama | Có | test_workspace_api, test_agent_os | B | Orchestrator chỉ 1–3 bước phẳng |
| Model Gateway | `/v1` (zeroxai-agent/fast) | Ollama | Có (mỏng) | test_open_ai_hub | B | Chưa có fallback cloud, đo chi phí |
| File/Artifact | `/api/ai/upload`, `/uploads/` | Đĩa cục bộ | Có | test_open_ai_hub | B | TTL xoá, không registry, không version |
| OCR + Doc Parser | `doc.read`, accounting extract | EasyOCR, Docling, PaddleOCR | Có | test_accounting_extract | P | Docling/Paddle ở venv riêng |
| PDF Toolkit | (rời rạc: pypdf, pymupdf) | — | **Chưa có tool riêng** | — | D | Merge/split/compress chưa có |
| Document Chat / RAG | `project.search_knowledge`, `core/project_rag.py` | Embedding Ollama | Có | một phần | B | |
| Legal RAG | `legal.ask`, `modules/legal_rag` | vecstore tự viết | Có | test_legal_rag, test_vecstore | P | |
| Speech-to-Text | `whisper.transcribe` | Whisper (in-process) | Có | test_hub | P | Chưa diarization/phụ đề SRT chuẩn hoá |
| TTS | `voxcpm.speak` | VoxCPM | Có | test_hub | P | |
| Image enhance | `image.process` | Real-ESRGAN, ONNX | Có | test_image_processing | P | |
| Image inspect (vision) | `image.inspect` | Ollama vision | Có | — | B | |
| Video enhance | `video.enhance`, `/video` | REAL-Video-Enhancer | Có | test_video_workspace | P | AGPL, GPU test cần cờ |
| Excel/Word tạo file | `doc.create_word`, `doc.create_excel` | python-docx, openpyxl | Có | test_hub | P | |
| Report generator | `genreport.generate` | Ollama + docx | Có | test_hub | P | |
| CV review | `cv.review` | Ollama | Có | — | B | Không có test riêng |
| Accounting AI | `accounting.extract`, `/accounting` | OCR + engine kế toán | Có | 83 test + golden | P | Tenancy, audit, backup |
| Trading AI | `trading.analyze` | 74 skill + Ollama | Có | test_trading | B | |
| Worldview | `worldview.briefing` | last30days + Ollama | Có | test_worldview | B | IP bị Reddit chặn |
| Web Designer | `webdesigner.inspect_url` | Playwright + Ollama vision | Có | test_webdesigner | B | SSRF guard có |
| Image 3D | `/image-3D` | VGGT/Pixal3D (container) | Có (prod) | — | B | Code không có trong nhánh dev |
| Python analysis | `python.run_analysis` | subprocess | Có | — | **Không an toàn** | Xem Security Audit |
| Web search/fetch | `web.search`, `web.fetch_page` | DDG/Brave/Tavily | Có | — | B | DDG chặn IP server |
| Workflow Runtime | `core/automation_runner.py` | thread | Một phần | — | D | Chưa versioned/durable |
| Multi-Agent Workspace | `routes/agent_os.py`, `core/agent_runtime.py` | thread + SSE | Một phần | test_agent_os | B | |
| Brain (tự học) | `routes/brain.py`, `core/brain.py` | SQLite + embeddings | Có | — | B | Prod có bản chưa commit |
| Admin analytics | `/api/admin/...` | SQLite | Có | test_hub_analytics | P | |

## Top 12 của kế hoạch — khoảng trống
| Kế hoạch | Hiện có | Còn thiếu |
|---|---|---|
| 01 AI Chat + Gateway | Có | cost/fallback, rate limit |
| 02 File & Artifact Manager | Upload + TTL | registry, version, quyền sở hữu thật |
| 03 OCR + Parser | Có | API chung cho mọi tool |
| 04 PDF Toolkit | **Có (2026-12-23)**: `pdf.toolkit` info/text/merge/extract/rotate/compress/to_images | OCR trang scan, mật khẩu PDF, điền form |
| 05 Document Chat/RAG | Có | UI theo tài liệu |
| 06 STT + Subtitle | STT + **SRT/VTT** (Whisper xuất .srt/.vtt, `subtitle.convert`) | diarization, dịch phụ đề |
| 07 Image Enhancement | Có | — |
| 08 Video Enhancement | Có | — |
| 09 Excel AI | Tạo file + python analysis | phân tích có sandbox thật |
| 10 Word/Report | Có | — |
| 11 Workflow Runtime | Sơ khai | durable, retry, versioned |
| 12 Multi-Agent Workspace | Sơ khai | task graph, replay |
