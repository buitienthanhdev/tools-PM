> **Lưu ý (2026-12-23):** tài liệu này mô tả thiết kế mục tiêu. Thực tế Hub chạy chế độ Open Access cho công cụ của bot/khách; chỉ route quản trị cần admin thật. Xem `docs/audit/ZEROXAI_SECURITY_AUDIT.md`.

# ZEROXAI — Security & Governance Review (Phase 0)

## Boundaries Enforced
1. **Authentication & Tenant Isolation**: Every `/api/agent-os/*` endpoint resolves `auth.current_user()` and scopes runs, artifacts, canvas state, and code sandboxes strictly under `data/workspace/<sha256(email)>`. Cross-user / cross-project access returns `403`/`404`.
2. **Tool Permission Enforcement**: Every tool invocation passes through `core/tool_registry.execute_tool` checking `auth.can(user, perm)`. Prompt injection cannot escalate module permissions.
3. **Browser Isolation & SSRF Guard**: Playwright `BrowserContext` runs isolated with no shared user cookies; URLs are validated against private/loopback/metadata IP ranges (except explicit preview of the project's own generated sandbox HTML).
4. **Code Sandbox & Concurrency Leases**: File writes are strictly jailed inside `data/workspace/<user>/runs/<run_id>/sandbox/` (resolved path check preventing `../` traversal). Concurrent writes to the same relative path require acquiring a per-file lease (`FileLeaseConflictError` triggers Supervisor/Integration conflict resolution).
5. **Risk-Based Human Approvals**: High-risk actions (`destructive_delete`, `external_publish`, `deploy_production`) pause the task in `WAITING_APPROVAL`, emit `approval.requested`, and only proceed after authenticated `POST /api/agent-os/runs/<run_id>/approvals/<id>`.
6. **Zero Secret Leakage**: No API keys, internal system prompts, or host filesystem paths are returned to the browser.
