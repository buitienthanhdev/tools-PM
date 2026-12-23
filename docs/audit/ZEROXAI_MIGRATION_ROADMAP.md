# ZEROXAI — Migration Roadmap

Nguyên tắc: không viết lại; giữ Flask modular monolith, tách dần. Mỗi giai đoạn có tiêu chí xong kiểm chứng được. Thời gian là ước lượng cho 1 người, chưa cam kết.

## Giai đoạn 0 — Khoá rủi ro (1 tuần)
| Việc | Xong khi |
|---|---|
| Sandbox hoặc tắt `python.run_analysis` | thử bypass `open/importlib/ctypes` đều thất bại; test tự động |
| Rate limit, quota, giới hạn hàng đợi | 100 request liên tiếp từ 1 IP bị 429; hàng đợi GPU có trần |
| Chuyển bí mật, rotate `secret.key` | `data/` không còn khoá; cookie cũ vô hiệu |
| Bật `_guard` + allowlist công khai | route admin trả 401/403 cho khách |
| Commit phần code prod chưa commit (ai_hub, Brain) vào repo | `git diff` prod vs dev rỗng |

## Giai đoạn 1 — Nền chung (3–4 tuần) — ĐÃ LÀM PHẦN LỚN 2026-12-23 (aaap-dev, chưa deploy)
Xong: job store SQLite (`core/jobstore.py`, chỉ ghi job đổi, nhập `jobs.json` cũ một lần) · artifact registry + link ký (`core/artifacts.py`, `uploads.require_signature` mặc định TẮT) · nhật ký gọi LLM (`core/llm_usage.py`, `/api/admin/llm/usage`) · `core/netguard.py` dùng chung (sửa lỗi SSRF của `file_url`) · tách sandbox khỏi `tool_registry.py`.
Chưa làm: retry/cancel/idempotency cho job, fallback model, tách tiếp `tool_registry.py` theo nhóm, cost theo user.

(Kế hoạch gốc:)
1. **Job store bền**: SQLite (hoặc Postgres) thay `jobs.json`; trạng thái, retry, cancel, idempotency key. Video/accounting dùng chung.
2. **Artifact Registry**: bảng tệp (id, owner, sha256, mime, size, TTL, nguồn job); signed URL thay `/uploads/`.
3. **Model Gateway nội bộ**: bọc `core/llm.py` thành một cửa: log token/độ trễ/lỗi theo tool+user, chọn model, fallback. LiteLLM chỉ khi cần cloud.
4. **Netguard dùng chung** cho mọi lần tải URL.
5. Tách `tool_registry.py` theo nhóm (doc, media, web, agent) — chỉ di chuyển code, không đổi hành vi, chạy 21 file test trước/sau.

## Giai đoạn 2 — Worker tách (3–4 tuần)
- Chuyển Whisper/VoxCPM/ESRGAN/EasyOCR ra tiến trình worker riêng (hàng đợi SQLite/Redis), Flask chỉ nhận và theo dõi job. Giữ `gpu.py` làm bộ điều phối trong worker.
- Tiêu chí: worker crash không làm web 5xx; job đang chạy hiện đúng trạng thái sau restart.

## Giai đoạn 3 — Capability mới theo Top 12 (mỗi cái 1–2 tuần)
Thứ tự: PDF Toolkit (merge/split/compress/OCR) → Subtitle (SRT/VTT) → Document Chat theo tài liệu → Excel AI (sandbox mới) → Workflow Runtime đơn giản (JSON versioned, bước tuần tự + retry) → Multi-Agent task graph.

## Giai đoạn 4 — Quan sát & vận hành (2 tuần)
Trace LLM (Langfuse tự host hoặc mở rộng `analytics`), dashboard chi phí/độ trễ, backup định kỳ data, load test để chốt SLO, quy trình deploy một nguồn (bỏ sửa trực tiếp prod).

## KEEP / REFACTOR / REPLACE / BUILD
| Thành phần | Quyết định |
|---|---|
| Flask monolith, SPA module thuần, Tool Registry, GPU coordinator, MCP/OpenAPI/`/v1` | **KEEP** |
| Accounting (tenancy, audit, backup), Legal RAG, Video Workspace | **KEEP** |
| `tool_registry.py`, `ai_hub.py`, `agent_runtime.py` (quá lớn) | **REFACTOR** |
| Job in-RAM + JSON, `users.json`, upload TTL | **REPLACE** (SQLite/Postgres, artifact registry) |
| `python.run_analysis` | **REPLACE** (sandbox thật) |
| Auth "open" toàn phần | **REPLACE** (3 vùng: công khai/khách/đăng nhập) |
| Model Gateway, Job queue chung, Artifact Registry, PDF Toolkit, Subtitle, Workflow Runtime | **BUILD** |
| Temporal, n8n, Kubernetes | **DEFER** (chưa cần ở 1 máy 1 GPU) |

## Rủi ro của chính lộ trình
- Bật auth sẽ làm hỏng bot/agent đang dùng "open" → thông báo, giữ allowlist tool công khai, cấp token cho bot hiện có.
- Prod lệch dev: làm bước "commit code prod" trước mọi refactor.
- Không test trên GPU thật trong CI: giữ cờ `*_GPU_TEST=1` và chạy thủ công trước deploy.

---

## Trạng thái cuối (2026-12-23)

| Mục | Trạng thái |
|---|---|
| Giai đoạn 0 (bảo mật) | Xong: sandbox AST + audit hook + container Docker, rate limit, admin gate thật, CORS hẹp, netguard (redirect + DNS rebinding), khoá ký ngoài `data/` (đã xoay) |
| Giai đoạn 1 | Xong: job SQLite, artifact registry + link ký, llm_usage (theo tool/model/owner), idempotency key, huỷ job, model fallback, tách `office_create.py`/`doc_tools.py`/`excel_tools.py` |
| Giai đoạn 2 | Xong: Whisper (mỗi lượt 1 tiến trình), EasyOCR + VoxCPM (worker sống lâu), tự nhả VRAM sau 30 giây rảnh, hàng đợi GPU tối đa 20, hạn mức kho tải lên 50 GB. Real-ESRGAN vốn là tiến trình ngoài |
| Giai đoạn 3 | Xong: `pdf.toolkit`, `subtitle.convert` + SRT/VTT từ Whisper, `doc.ask`, `excel.analyze`. Workflow/Multi-Agent: dùng `/api/ai/pipeline` + `agent_orchestrator` có sẵn |
| Giai đoạn 4 | Xong: `/api/admin/metrics`, sao lưu `.db` bằng SQLite backup, `scripts/loadtest.py` |
| Không làm | `uploads.require_signature` (22 chỗ frontend/backend tự ghép `/uploads/...`; cần đợt sửa frontend riêng) |
| Còn có thể làm | Tiếp tục tách `tool_registry.py` (còn ~1450 dòng); retry tự động theo từng loại job; pandas trong image sandbox nếu cần |
