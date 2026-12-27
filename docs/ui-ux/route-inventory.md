# SONXIT — Route Inventory

## Client SPA Routes (Existing)
| Route | Module ID | Auth Required | Current Behavior |
|---|---|---|---|
| `/` | `catalog` | Public | Marketing landing page & tool grid |
| `/login` | `login` | Public | Login, register, account & password management |
| `/admin` | `admin` | Admin | User management, permissions & analytics dashboard |
| `/Whisper` | `whisper` | Active + Perm | Audio/video speech-to-text & subtitle export |
| `/VoxCPM` | `voxcpm` | Active + Perm | 30-language TTS, Voice Design & Cloning |
| `/Image` | `image` | Active + Perm | Project-based AI image upscale, restore & bg remove |
| `/genreport` | `genreport` | Active + Perm | Technical progress report generator (.docx) |
| `/legal` | `legal` | Active + Perm | Vietnamese legal RAG assistant |
| `/SpaceT` | `spacet` | Active + Perm | Real-time 3D globe (God's Eye View iframe/gateway) |
| `/reviewingCV` | `reviewingcv` | Active + Perm | CV/JD matching & ATS line-by-line review |
| `/accounting` | `accounting` | Active + Perm + Flag | Vietnamese AI accounting & document reconciliation |
| `/video` | `video` | Active + Perm + Flag | GPU video enhancement & FPS interpolation |
| `/trading` | `trading` | Active + Perm + Flag | Trading AI with 74 skills |
| `/5-phut-chuyen-the-gioi` | `worldview` | Active + Perm + Flag | 30-day multi-source worldview synthesis |
| `/web-designer` | `webdesigner` | Active + Perm + Flag | Website observation & HTML/Next.js cloning |

## New Workspace SPA Routes (Added in Transformation)
| Route | Module ID | Auth Required | Purpose |
|---|---|---|---|
| `/` | `catalog` | Public | Home — AI Command Center (composer, suggested actions, overview) |
| `/chat` | `chat` | Public/Auth | AI Conversation Workspace (persistent chats, project context, artifacts) |
| `/projects` | `projects` | Public/Auth | Project Workspace (overview, conversations, files, tasks, connected tools) |
| `/files` | `files` | Public/Auth | Finder-inspired File & Asset Management (list/grid/preview, uploads, artifacts) |
| `/apps` | `apps` | Public | Application Launcher (all tools, categories, favorites, recent, search) |

## Backend API Endpoints (Existing + New)
- **System**: `/api/ping`, `/api/health`, `/api/health/tools`, `/api/gpu/status`, `/api/gpu/release`
- **Auth**: `/api/auth/me`, `/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `/api/auth/password`, `/api/admin/users`
- **Jobs**: `/api/job/<id>`, `/api/job/<id>/stream`, `/api/export/<fmt>`
- **Uploads**: `/uploads/<filename>`
- **Module APIs**: `/api/transcribe*`, `/api/voxcpm*`, `/api/image*`, `/api/genreport*`, `/api/legal*`, `/api/cv*`, `/api/accounting*`, `/api/video*`, `/api/trading*`, `/api/worldview*`, `/api/webdesigner*`
- **New Workspace APIs (`routes/workspace.py`)**:
  - `GET/POST /api/workspace/conversations`, `GET/PATCH/DELETE /api/workspace/conversations/<id>`, `POST /api/workspace/conversations/<id>/messages`
  - `GET/POST /api/workspace/projects`, `GET/PATCH/DELETE /api/workspace/projects/<id>`
  - `GET/POST /api/workspace/files`, `DELETE /api/workspace/files/<id>`
  - `GET /api/workspace/capabilities`, `GET /api/workspace/activity`
