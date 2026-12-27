# ZEROXAI — Architecture Audit

Ngày: 2026-12-23 · Phạm vi: `aaap-dev` (nhánh `feature/accounting`, 26d04cb) · Chỉ đọc code, không đổi hành vi.
Lưu ý: prod (`D:\tools PM\tools PM`) có code chưa commit (ai_hub, Brain) nên có thể lệch bản này.

## 1. Trả lời 10 câu hỏi của kế hoạch
| # | Câu hỏi | Trả lời |
|---|---|---|
| 1 | Frontend framework? | Không framework. SPA ES-module thuần (`static/js/main.js`, `router.js`, `moduleRegistry.js`), mỗi công cụ là một thư mục `static/modules/<tên>`. Bundle bằng `scripts/build_frontend.py` → `static/dist/`. |
| 2 | Backend & API? | Một ứng dụng Flask (`app.py`) chạy bằng waitress, ~12 blueprint trong `routes/` + `modules/*/api.py`. Monolith. Cloudflare tunnel → :5000. |
| 3 | Database, auth, user? | Không có DB trung tâm. `users.json`, `jobs.json`, `config.json` là file JSON. SQLite riêng cho accounting, video, analytics, brain. **Auth đang tắt** (xem Security Audit). |
| 4 | Upload/storage/pipeline? | Đĩa cục bộ `uploads/` (TTL xoá theo giờ), `/api/ai/upload` nhận multipart/base64/URL, giới hạn 600 MB (app) / 200 MB (file_url). Không có object storage, không có registry artifact. |
| 5 | Whisper/VoxCPM/Image/Video chạy bằng gì? | Whisper, VoxCPM, Real-ESRGAN, EasyOCR chạy **trong tiến trình Flask** (torch). Video chạy tiến trình con trong `venvs/video`. Docling/PaddleOCR trong `venvs/docai`. |
| 6 | Model local hay cloud? | Chủ yếu local: Ollama (`127.0.0.1:11434`, qwen/gemma) + model torch. Chỉ web.search dùng API ngoài (Brave/Tavily, tuỳ chọn). Chưa có model gateway. |
| 7 | GPU quản lý ra sao? | `core/gpu.py`: một khoá toàn cục, mỗi lúc **một** tác vụ nặng, đổi "họ" model thì evict VRAM, nhả sau 5 phút rảnh. Hợp 1 GPU 16 GB; không scale ngang được. |
| 8 | Các tool có chung API/queue/storage? | Một phần. Có `tool_registry` (22 tool) + `/api/ai/invoke` + `core/jobs.py` + `gpu.py` dùng chung. Nhưng accounting, video, webdesigner có DB/worker/job riêng. |
| 9 | Module nào production-ready? | Xem `ZEROXAI_CAPABILITY_INVENTORY.md`. |
| 10 | Phần nào chỉ là UI/demo? | `modules/spacet` (gateway.mjs + gods-eye-view, README riêng) và `modules/image_enhancer` (chỉ `bin/`) cần xác nhận lại; `modules/image3d` trong git chỉ còn `__pycache__` (code nằm ở prod/ngoài nhánh). |

## 2. Kiến trúc hiện tại
```
Browser (SPA) ─ Cloudflare Tunnel ─ Flask/waitress :5000
   │                                   ├─ core/ (auth, jobs, gpu, llm, tool_registry, agent_*, brain, rag, analytics)
   │                                   ├─ routes/ (ai_hub, workspace, system, image, speech, ...)
   │                                   └─ modules/ (accounting, legal_rag, trading, worldview, webdesigner, video, ...)
   ├─ Ollama :11434 (LLM, embed, vision)
   ├─ torch in-process (Whisper, VoxCPM, ESRGAN, EasyOCR)
   └─ subprocess: venvs/video, venvs/docai, Playwright
Lưu trữ: data/*.json, SQLite theo module, uploads/ trên đĩa
```
Điểm giống kế hoạch ZEROXAI: đã là **Modular Monolith**, đã có Tool Registry, GPU scheduler, Brain/RAG, MCP/OpenAPI/OpenAI-compatible.

## 3. Điểm mạnh (giữ lại)
1. Tool Registry + `/api/ai/invoke` + MCP + OpenAPI: nền Toolbox đã có sẵn (`core/tool_registry.py`).
2. GPU coordinator rõ ràng, có hàng đợi và nhả VRAM.
3. Module bật/tắt bằng cờ (`*.enabled`), rollback đơn giản.
4. Accounting có tenancy, audit, backup, migration, golden test.
5. Đã có SSRF guard (webdesigner `netguard.py`, `file_url`), CSP, HSTS, nosniff.
6. Cleanup upload/job theo TTL; job lưu lại qua restart.

## 4. Vấn đề kiến trúc (xếp theo mức độ)
| ID | Mức | Vấn đề | Hệ quả |
|---|---|---|---|
| A-1 | **Critical** | Auth bị vô hiệu: `_guard()` trả `None`, mọi người là admin (`core/auth.py:115-212`) | Mọi API, kể cả `python.run_analysis`, ai cũng gọi được. Xem Security Audit. |
| A-2 | **Critical** | Sandbox Python là blacklist chuỗi (`tool_registry.py:652`), chạy bằng Python của server | Thực thi mã tuỳ ý từ internet. |
| A-3 | High | Không rate limit / quota ("rate_limit: none") trên một GPU duy nhất | Một client chiếm hàng đợi GPU, DoS tốn kém. |
| A-4 | High | Job trong RAM + `jobs.json` ghi mỗi 3 giây; chạy dở bị đánh fail khi restart | Không retry/resume/cancel thống nhất, không idempotency. |
| A-5 | High | Model chạy trong tiến trình web | OOM/crash của torch làm sập cả site; không tách worker. |
| A-6 | Medium | Mỗi module có job/DB/worker riêng (video, accounting, webdesigner) | Trùng code, khó quan sát chi phí, khó thêm tool mới. |
| A-7 | Medium | Gọi Ollama trực tiếp ở nhiều nơi (`core/llm.py`, orchestrator, modules) | Chưa có Model Gateway: không đo chi phí, không fallback cloud. |
| A-8 | Medium | File JSON làm kho dữ liệu (`users.json`, `jobs.json`, `config.json`) | Ghi đồng thời không an toàn nhiều tiến trình, khó truy vấn. |
| A-9 | Medium | File lớn: `tool_registry.py` 1718 dòng, `ai_hub.py` 1670, `agent_runtime.py` 894 | Khó bảo trì, khó test. |
| A-10 | Medium | Prod lệch dev, có người sửa trực tiếp prod | Rủi ro mất code, deploy chỉ ship phần đã commit. |
| A-11 | Low | Không có workflow versioned; agent orchestrator chỉ chạy 1–3 bước phẳng | Chưa đạt "Workflow Runtime" của kế hoạch. |
| A-12 | Low | Tài liệu `docs/agent-os/SECURITY_REVIEW.md` nói có RBAC, code thì không | Tài liệu sai thực tế. |

## 5. So với kế hoạch ZEROXAI
| Hạng mục kế hoạch | Hiện trạng | Quyết định |
|---|---|---|
| Modular Monolith + Distributed Workers | Monolith, worker chỉ ở video | **REFACTOR**: tách worker GPU (Whisper/VoxCPM/ESRGAN) |
| LiteLLM (Model Gateway) | Chưa có, gọi Ollama trực tiếp | **BUILD** (hoặc dùng `core/llm.py` làm gateway nội bộ trước) |
| Temporal / Workflow | Chưa có; `automation_runner` + `agent_orchestrator` đơn giản | **DEFER**: đủ dùng đến khi có >5 workflow dài |
| Langfuse (quan sát) | `core/analytics.py` + telemetry JSONL | **KEEP** trước, thêm trace LLM sau |
| PostgreSQL + Redis + Object Storage | JSON + SQLite + đĩa | **BUILD** theo `MIGRATION_ROADMAP` |
| Docling + PaddleOCR | Đã có trong `venvs/docai` (accounting) | **KEEP**, dùng chung cho Document Parser |
| WhisperX/ComfyUI/FFmpeg | Whisper + ffmpeg có; ComfyUI chưa tích hợp | **KEEP** Whisper, **BUILD** diarization nếu cần |
| n8n | Chưa dùng | **REPLACE bằng không**: chỉ dùng nội bộ, không bán SaaS (license) |

## 6. Kết luận
Nền tảng tool đã khá đầy đủ, **vấn đề lớn nhất là an ninh, không phải thiếu tính năng**. Đừng thêm capability mới trên endpoint công khai trước khi xử lý A-1/A-2/A-3. Thứ tự đề xuất: (1) khoá mã chạy tuỳ ý và đặt giới hạn, (2) bật lại auth có chế độ khách bị giới hạn, (3) job store + worker tách, (4) Model Gateway, (5) mới đến capability mới.
