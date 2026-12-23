# ZEROXAI — Dependency Map

## 1. Phụ thuộc giữa các lớp
```
static/modules/* ──HTTP──▶ routes/* , modules/*/api.py
routes/ai_hub.py ─▶ core/tool_registry.py ─▶ core/{llm,gpu,jobs,brain,context_bus,project_rag,memory_store}
routes/agent_os.py ─▶ core/agent_runtime.py ─▶ core/agent_orchestrator.py ─▶ tool_registry
core/auth.py ◀── app.before_request (hiện không chặn gì)
core/analytics.py ◀── after_request
modules/accounting ─▶ SQLite riêng + venvs/docai (subprocess)
modules/video_workspace ─▶ SQLite riêng + worker + venvs/video (subprocess)
modules/webdesigner ─▶ Playwright (Chrome) + Ollama vision + netguard
modules/worldview ─▶ last30days (subprocess) + Ollama
modules/legal_rag, reviewingcv, trading ─▶ core/llm
```
`core/tool_registry.py` là điểm tụ: import gần như mọi thứ → rủi ro khi sửa (1718 dòng).

## 2. Hạ tầng ngoài tiến trình
| Dịch vụ | Địa chỉ | Dùng bởi | Nếu chết |
|---|---|---|---|
| Ollama | 127.0.0.1:11434 | chat, RAG, vision, trading, worldview, CV, report | mọi tính năng LLM lỗi, có thông báo tiếng Việt |
| Cloudflare Tunnel | → :5000 | toàn bộ truy cập công khai | site không vào được |
| Docker `pm-image3d-pixal3d` | :8192 | Image 3D | chỉ /image-3D lỗi |
| GPU 16 GB (1 card) | — | tất cả tác vụ nặng | xếp hàng toàn cục |
| DuckDuckGo / Brave / Tavily | internet | web.search | DDG đang chặn IP server |

## 3. Python venv (tách để tránh xung đột)
| Venv | Chứa | Lý do tách |
|---|---|---|
| `tools PM/.venv` (Hub) | flask, torch, whisper, voxcpm, esrgan, openpyxl, pdfplumber… | chính |
| `venvs/docai` | docling, PaddleOCR | kéo hạ huggingface-hub/numpy, làm hỏng Whisper |
| `venvs/video` | torch cu130, REAL-Video-Enhancer | cần sm_120 |
| `venvs/image3d-models` | trọng số VGGT | dữ liệu |

Quy tắc: không cài docling/paddle vào venv Hub.

## 4. Giấy phép cần chú ý
| Thành phần | License | Rủi ro |
|---|---|---|
| REAL-Video-Enhancer | AGPL-3.0 | gọi qua CLI không sửa, vẫn cần tuân thủ nếu phân phối/SaaS |
| VGGT-1B weights | non-commercial | không dùng thương mại |
| n8n Community | Sustainable Use | không nhúng vào SaaS cho khách |
| ai-website-cloner-template, last30days, trading skills | vendored (xem VENDOR.md/README từng module) | kiểm tra lại trước khi thương mại hoá |

## 5. Phụ thuộc dữ liệu (nơi lưu)
| Dữ liệu | Vị trí | Dạng |
|---|---|---|
| user, secret, config | `data/*.json`, `secret.key` | JSON |
| job | `data/jobs.json` + RAM | JSON |
| tệp tải lên | `uploads/` | đĩa, TTL |
| accounting | `data/accounting/<tenant>/` | SQLite |
| video | `data/video/` | SQLite |
| analytics | `data/analytics/analytics.db` | SQLite |
| brain | SQLite + embedding | SQLite |
| workspace/agent runs | `data/workspace/<sha256(email)>/` | file |
Vì mọi người dùng chung danh tính `open@…` hoặc `agent-<tên>@…`, "chủ sở hữu" dữ liệu hiện chỉ là nhãn do client tự chọn (header `X-Agent-Id`).
