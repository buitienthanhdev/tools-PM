# SONXIT — Transformation Plan

## Phase 1: Design System & Tokens
- Rewrite `static/styles/theme.css` with macOS Light (default) & Dark semantic tokens, typography scale, spacing, radii, shadows, motion, and backward-compatible legacy variable aliases.
- Update `static/index.html` to default `data-theme="light"` and mount the unified macOS shell slots (`#menuBarMount`, `#sidebarMount`, `#workspaceMount`, `#inspectorMount`, `#dockMount`, `#commandPaletteMount`, `#notifCenterMount`).
- Update `static/stores/globalStore.js` to persist theme (default `light`), sidebar collapsed, inspector collapsed, dock visible, favorites, recent routes, active project, and notifications.

## Phase 2: Global macOS Application Shell
- **Top Menu Bar (`static/layouts/topNav.js`)**: SONXIT menu, File, Edit, View, Window, Help dropdowns with real working actions + breadcrumb/title + global search trigger (`Cmd/Ctrl+K`) + live task status + notifications bell + theme toggle + user profile menu.
- **Left Sidebar (`static/layouts/sidebar.js`)**: Collapsible, persistent, searchable groups: WORKSPACE (Home, AI Assistant, Projects, Files & Assets, Applications), FAVORITES (pin/unpin any module), RECENTLY USED, SYSTEM (Admin for admins, Account/Settings).
- **Right Contextual Inspector (`static/layouts/inspector.js`)**: Adapts dynamically to Home, Chat, Projects, Files, and each active AI module (showing properties, quick actions, system/GPU status, project context, active jobs).
- **Floating Dock (`static/layouts/dock.js`)**: Translucent floating macOS Dock on desktop with subtle hover lift, active dot indicator, running job indicator, tooltips, plus mobile bottom navigation bar on `<768px`.
- **Spotlight Command Palette (`static/components/commandPalette.js`)**: `Cmd/Ctrl + K`, searches apps, projects, conversations, files, and real commands with keyboard arrow/Enter/Esc navigation.
- **Notification & Activity Center (`static/components/notificationCenter.js`)**: Unified popover showing real background jobs, completions, failures, and workspace events.

## Phase 3: Backend Workspace API + Home & AI Chat
- Add `routes/workspace.py` blueprint (registered in `app.py`) with per-user JSON storage in `data/workspace/`:
  - Conversations CRUD + real Ollama chat endpoint (`/api/workspace/conversations/<id>/messages`) with honest status/error handling & capability recommendations.
  - Projects CRUD (`/api/workspace/projects`).
  - Files & Artifacts listing/upload/delete (`/api/workspace/files`) reading real workspace files and `uploads/`.
  - Live capabilities manifest (`/api/workspace/capabilities`).
- Transform `static/modules/catalog/catalogModule.js` into **Home — AI Command Center** (greeting, prominent AI composer with file attach & project context, dynamic capability cards, recent projects, recent chats, active jobs, favorite tools).
- Add `static/modules/chat/chatModule.js` (**AI Conversation Workspace** with conversation sidebar, message stream, honest execution status, artifact cards, rename/pin/delete/search, project linking).

## Phase 4: Files, Projects & Application Launcher
- Add `static/modules/files/filesModule.js` (**Finder-inspired File & Asset Browser** with List/Grid/Preview modes, search, category filters, upload, real metadata, preview modal, download/delete).
- Add `static/modules/projects/projectsModule.js` (**Project Workspace** with Overview, Conversations, Files, Tasks, Connected Tools, switching & creation).
- Add `static/modules/apps/appsModule.js` (**Application Launcher** with Grid/List view, category filters, search, favorites toggle, recent usage, permission status).

## Phase 5–7: Module Integration, Responsive, Accessibility & QA
- Refine `static/styles/module.css`, `static/styles/components.css`, `static/components/pageHero.js`, and module-specific CSS (`image.css`, `accounting.css`, `video.css`, `admin.css`) so all 12 existing modules look native in macOS Light & Dark modes.
- Rebuild `static/dist/` via `scripts/build_frontend.py`.
- Run `pytest` regression suite + add workspace API tests.
- Boot local dev server and inspect real browser screenshots at 1920x1080, 1440x900, 1280x800, 1024x768, 768x1024, and 390x844 using browser QA, fixing every visual or functional issue found.
