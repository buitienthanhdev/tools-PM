# SONXIT — Module Inventory

| Module | ID | Route | Category | Backend Dependency | Specialized UI | UX Improvements Needed |
|---|---|---|---|---|---|---|
| Whisper Speech AI | `whisper` | `/Whisper` | Speech AI | `routes/speech.py`, Whisper GPU, `jobTracker` | 2-col config + transcript/segments | Light surface tokens, compact header inside macOS shell |
| VoxCPM Voice AI | `voxcpm` | `/VoxCPM` | Speech AI | `routes/speech.py`, VoxCPM2 | Voice design/clone studio + audio player | Unified surface/input tokens, inspector metadata |
| Image Workspace | `image` | `/Image` | Vision AI | `routes/image.py`, Real-ESRGAN, ONNX | Split source/result canvas + project store | Adapt `image.css` variables to light/dark semantic tokens |
| GenReport | `genreport` | `/genreport` | Automation AI | `routes/genreport.py`, Ollama, python-docx | Report form + preview + .docx download | Compact workspace header, consistent card borders |
| AI Tư vấn pháp luật | `legal` | `/legal` | Legal AI | `modules/legal_rag/api.py`, Ollama + vecstore | Q&A chat + citations + admin law manager | Cohesive light message bubbles & citation cards |
| SpaceT | `spacet` | `/SpaceT` | Geospatial | `modules/spacet/gateway.mjs` (port 4174) | Full-viewport 3D globe | Fill workspace height cleanly inside shell |
| Reviewing CV | `reviewingcv` | `/reviewingCV` | Career AI | `modules/reviewingcv/api.py`, Ollama | CV/JD upload + ATS score + line feedback | Consistent panels, readable contrast in light mode |
| Kế toán AI | `accounting` | `/accounting` | Finance AI | `modules/accounting/api.py` | Document drop, ledger table, inspector | Adapt `accounting.css` tokens for light/dark |
| Video Workspace | `video` | `/video` | Video AI | `modules/video_workspace/api.py`, RVE GPU | Video queue, compare slider, presets | Adapt `video.css` tokens for light/dark |
| Trading AI | `trading` | `/trading` | Finance AI | `modules/trading/api.py`, Ollama | Skill selector + analysis stream | Unified macOS panel styling |
| 5 phút chuyện thế giới | `worldview` | `/5-phut-chuyen-the-gioi` | Thinking AI | `modules/worldview/api.py`, Ollama | Topic brief + 30-day synthesis | Clean editorial typography on light surface |
| Web Designer | `webdesigner` | `/web-designer` | Design AI | `modules/webdesigner/api.py`, Playwright + Ollama | URL capture + side-by-side HTML preview | Preserve full-width preview inside workspace |
| Tài khoản | `login` | `/login` | System | `core/auth.py` | Auth tabs, profile, password form | macOS-style centered account card |
| Quản trị | `admin` | `/admin` | System | `core/auth.py`, `routes/admin_analytics.py` | User table, module toggles, analytics | Clean light admin tables & badges |
