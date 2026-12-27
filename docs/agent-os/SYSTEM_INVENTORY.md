# ZEROXAI — System Inventory (Phase 0)

- **Repository**: `d:\tools PM\tools PM` (branch `copilot/image-workspace`)
- **Public URL**: `https://sonxit.io.vn/` (Cloudflare Tunnel → `127.0.0.1:5000`)
- **Runtime**: Python 3.12 (`.venv`), Flask WSGI (`app.py`, `server.py`), Waitress/WSGI, Windows PowerShell + `watchdog.py` + `PM Tools Hub KeepAlive`
- **GPU & AI**: NVIDIA GeForce RTX 5090 + Ollama local (`http://127.0.0.1:11434`), locked primary/vision model `gemma4:31b`, embeddings `qwen3-embedding:0.6b`
- **Frontend**: Vanilla ES Modules SPA (`static/`), bundled with `esbuild@0.24.2` (`scripts/build_frontend.py` → `static/dist/` with content-hashed `STAMP`)
- **Core Services (`core/`)**: `auth.py`, `config.py`, `gpu.py`, `jobs.py`, `llm.py`, `assets.py`, `analytics.py`, `voxengine.py`, `project_rag.py`, `skills_loader.py`, `memory_store.py`, `automation_runner.py`, `tool_registry.py`, `agent_orchestrator.py`
- **Blueprints (`routes/` + `modules/*/api.py`)**: `workspace`, `system`, `jobs`, `image`, `speech`, `genreport`, `admin_analytics`, `legal_rag`, `reviewingcv`, `accounting`, `video_workspace`, `trading`, `worldview`, `webdesigner`, `spacet` (proxy)
- **Persistence**: File-based JSON stores (`data/users.json`, `data/config.json`, `data/workspace/<user_hash>/{conversations,projects,files,memory,automations}.json`), `data/legal/{kb.json,vectors.npy}`, SQLite in `modules/video_workspace/db.py`, `uploads/`
- **Browser Automation**: `playwright` + Chrome channel already installed in `.venv`
- **Tests**: `pytest` suite under `tests_hub/` (`test_workspace_api.py`: 16 passing tests; `test_legal_rag.py`, `test_hub.py`)
