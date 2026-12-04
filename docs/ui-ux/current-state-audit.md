# SONXIT (PM Tools Hub) — Current State Audit

## 1. Architecture Summary
- **Backend**: Python Flask (`app.py`, `server.py`) with Waitress/threaded dev server on port 5000, proxied publicly via Cloudflare Tunnel (`https://sonxit.io.vn`).
- **Frontend**: Vanilla ES Modules SPA (`static/index.html`, `static/js/main.js`, `static/js/router.js`, `static/js/moduleRegistry.js`) bundled with `esbuild` via `scripts/build_frontend.py` into `static/dist/` with content-hashed `STAMP` cache-busting (`/v/<hash>/...`).
- **Authentication & Authorization**: Cookie-based Flask session (`core/auth.py`, `static/stores/authStore.js`). `_guard()` protects all `/api/*` and `/uploads/*` routes except `/api/auth/*`, `/api/health`, `/api/ping`, `/api/track/*`. Per-module permissions (`authStore.can(moduleId)`) and admin approval flow.
- **Background Jobs**: In-memory job store (`core/jobs.py`, `routes/jobs.py`) with SSE streaming (`/api/job/<id>/stream`) and client persistence (`static/services/jobTracker.js`).
- **Local AI Engine**: Ollama integration (`core/llm.py`) coordinated via `core/gpu.py` VRAM scheduler, plus PyTorch/Whisper, VoxCPM, Real-ESRGAN, ONNX, and Playwright.

## 2. Existing UI & CSS Audit
- **Visual Theme**: Currently locked to dark Webfolio aesthetic (`data-theme="dark"`, `#0f0f0f` canvas, `#fd5b38` coral-orange accent, `Plus Jakarta Sans` + `JetBrains Mono`).
- **Navigation Shell**:
  - `static/layouts/sidebar.js` exists in DOM (`#sidebarMount`) but is force-hidden via `#sidebarMount { display: none !important; }` in `static/styles/module.css`.
  - `static/layouts/topNav.js` renders a floating transparent 72px header over `.mp-hero` banners, hidden completely on `/`.
  - No persistent application shell, no Dock, no Command Palette, no Right Inspector, no Notifications Center.
- **Homepage (`/`)**: `static/modules/catalog/catalogModule.js` renders a marketing landing page (hero + tool grid + feature collage + responsive showcase + marquee + CTA) rather than an AI workspace command center.
- **Missing Workspace Capabilities**:
  - No central AI Assistant / conversation persistence.
  - No unified Project workspace across tools.
  - No Finder-inspired File & Artifact browser.
  - No Spotlight / `Cmd/Ctrl + K` command palette.
  - No contextual inspector or activity/notification center.

## 3. Strengths to Preserve
- Fast lazy-loaded ES module architecture (`lazyModule` + hover preloading + `esbuild` splitting).
- Zero external runtime CDN dependencies (self-hosted fonts & icons).
- Rich specialized modules (Image Workspace with project store, Accounting AI with inspector, Video Workspace with GPU worker, Legal RAG, GenReport, Whisper, VoxCPM, SpaceT, Reviewing CV, Trading AI, Worldview, Web Designer).
- Solid auth, CSRF origin check, security headers, analytics tracking, and SSE job tracking.
