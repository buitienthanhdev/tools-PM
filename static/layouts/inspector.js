/* ============================================================
   SONXIT — Contextual Right Inspector Panel
   Adapts dynamically to Home, Chat, Projects, Files, and active AI tools.
   ============================================================ */

import { globalStore } from '../stores/globalStore.js';
import { workspaceStore } from '../stores/workspaceStore.js';
import { moduleRegistry } from '../js/moduleRegistry.js';
import { router } from '../js/router.js';
import { eventBus } from '../stores/eventBus.js';
import { jobTracker } from '../services/jobTracker.js';
import { svgIcon } from '../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtSize(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function renderInspector(containerEl) {
  let contextEntries = [];
  let lastCtxFetch = 0;

  const refreshContextBus = async () => {
    const now = Date.now();
    if (now - lastCtxFetch < 3000) return;
    lastCtxFetch = now;
    try {
      const r = await fetch('/api/ai/context');
      if (r.ok) {
        const d = await r.json();
        contextEntries = (d.context_entries || []).slice(0, 5);
        build();
      }
    } catch { /* ignore */ }
  };

  const build = () => {
    const st = globalStore.getState();
    // Skip expensive DOM rebuild when Inspector is closed
    if (!st.inspectorOpen) {
      const existing = containerEl.querySelector('#macInspector');
      if (existing) existing.classList.add('closed');
      else containerEl.innerHTML = `<aside class="mac-inspector closed" id="macInspector" aria-label="Inspector ngữ cảnh"></aside>`;
      return;
    }
    const mod = moduleRegistry.getModuleByRoute(router.getCurrentRoute());
    const health = st.systemHealth || {};
    const jobs = Array.from(jobTracker.jobs.values()).slice(-5).reverse();
    const activeProj = workspaceStore.projects.find((p) => p.id === st.activeProjectId);
    const ctx = st.inspectorContext;

    let bodyHTML = '';

    if (ctx && ctx.type === 'file' && ctx.file) {
      const f = ctx.file;
      bodyHTML = `
        <div class="mac-insp-section">
          <div class="mac-insp-title">Thuộc tính tệp</div>
          <div class="mac-insp-card">
            ${f.kind === 'image' ? `<img src="${esc(f.url)}" alt="${esc(f.name)}" style="width:100%;border-radius:8px;margin-bottom:10px;max-height:180px;object-fit:contain;background:var(--bg-app);" />` : ''}
            <div style="font-weight:600;word-break:break-word;margin-bottom:8px;">${esc(f.name)}</div>
            <div class="mac-insp-kv"><span>Loại</span><b>${esc(f.kind)}</b></div>
            <div class="mac-insp-kv"><span>Kích thước</span><b>${fmtSize(f.size)}</b></div>
            <div class="mac-insp-kv"><span>Nguồn</span><b>${esc(f.source || 'Upload')}</b></div>
            <div class="mac-insp-kv"><span>Chủ sở hữu</span><b>${esc(f.owner || '—')}</b></div>
          </div>
          <div style="display:flex;gap:8px;">
            <a class="btn btn-primary btn-sm" style="flex:1;justify-content:center;" href="${esc(f.url)}?download=1" download="${esc(f.name)}">${svgIcon('download', 14, 2)} Tải xuống</a>
            <a class="btn btn-secondary btn-sm" href="${esc(f.url)}" target="_blank" rel="noopener">${svgIcon('eye', 14, 2)} Mở</a>
          </div>
        </div>
      `;
    } else if (mod && !['catalog', 'chat', 'projects', 'files', 'apps', 'login', 'admin'].includes(mod.id)) {
      const isFav = globalStore.isFavorite(mod.id);
      bodyHTML = `
        <div class="mac-insp-section">
          <div class="mac-insp-title">Thông tin ứng dụng</div>
          <div class="mac-insp-card">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${esc(mod.name)}</div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">${esc(mod.description || '')}</div>
            <div class="mac-insp-kv"><span>Danh mục</span><b>${esc(mod.category || 'AI Tool')}</b></div>
            <div class="mac-insp-kv"><span>Đường dẫn</span><code>${esc(mod.route)}</code></div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="inspFavBtn" style="width:100%;justify-content:center;">
            ${svgIcon('star', 14, 2)} ${isFav ? 'Bỏ ghim khỏi Favorites' : 'Ghim vào Favorites'}
          </button>
        </div>
      `;
    }

    // Active project context block
    bodyHTML += `
      <div class="mac-insp-section">
        <div class="mac-insp-title">Ngữ cảnh dự án</div>
        <div class="mac-insp-card">
          ${activeProj ? `
            <div style="font-weight:600;margin-bottom:4px;">${esc(activeProj.name)}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">${esc(activeProj.description || 'Chưa có mô tả')}</div>
            <button type="button" class="btn btn-secondary btn-sm" data-insp-nav="/projects" style="width:100%;justify-content:center;">Mở không gian dự án</button>
          ` : `
            <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:8px;">Chưa chọn dự án làm việc.</div>
            <button type="button" class="btn btn-secondary btn-sm" data-insp-nav="/projects" style="width:100%;justify-content:center;">Chọn hoặc tạo dự án</button>
          `}
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Trạng thái hệ thống</div>
        <div class="mac-insp-card">
          <div class="mac-insp-kv"><span>AI Engine</span><b>${health.status === 'ok' ? 'Sẵn sàng' : 'Đang kết nối'}</b></div>
          <div class="mac-insp-kv"><span>Thiết bị</span><b>${esc((health.device || 'CPU').toUpperCase())}</b></div>
          <div class="mac-insp-kv"><span>Ollama Models</span><b>${workspaceStore.ollamaModels.length}</b></div>
        </div>
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Ngữ cảnh AI liên kết (Context Bus)</div>
        ${contextEntries.length ? contextEntries.map((ce, idx) => `
          <div class="mac-insp-card" style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12px;">
              <span>${esc(ce.tool)}</span>
              <span class="mac-nav-badge">${esc(ce.module || 'ai')}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${esc(ce.summary || '')}</div>
            <button type="button" class="btn btn-secondary btn-sm" data-handoff-idx="${idx}" style="margin-top:6px;width:100%;justify-content:center;font-size:11.5px;">
              Tiếp tục với ZEROXAI →
            </button>
          </div>`).join('') : '<div class="mac-insp-card" style="color:var(--text-muted);font-size:12px;">Kết quả từ Whisper, Legal, Image, GenReport… sẽ tự động liên kết tại đây.</div>'}
      </div>

      <div class="mac-insp-section">
        <div class="mac-insp-title">Tác vụ gần đây</div>
        ${jobs.length ? jobs.map((j) => `
          <div class="mac-insp-card" style="cursor:pointer;" data-insp-nav="${esc(j.route || '/')}">
            <div style="display:flex;justify-content:space-between;gap:6px;font-weight:600;font-size:12.5px;">
              <span>${esc(j.title || j.module)}</span>
              <span style="color:${j.status === 'completed' ? 'var(--status-success)' : j.status === 'failed' ? 'var(--status-error)' : 'var(--accent-primary)'};">${esc(j.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${esc(j.message || '')}</div>
          </div>`).join('') : '<div class="mac-insp-card" style="color:var(--text-muted);">Chưa có tác vụ chạy nền.</div>'}
      </div>
    `;

    containerEl.innerHTML = `
      <aside class="mac-inspector ${st.inspectorOpen ? '' : 'closed'}" id="macInspector" aria-label="Inspector ngữ cảnh">
        <div class="mac-insp-head">
          <span>Inspector</span>
          <button type="button" class="mac-icon-btn" id="inspCloseBtn" title="Đóng Inspector" aria-label="Đóng Inspector">
            ${svgIcon('x', 15, 2)}
          </button>
        </div>
        <div class="mac-insp-body">
          ${bodyHTML}
        </div>
      </aside>
    `;

    containerEl.querySelector('#inspCloseBtn')?.addEventListener('click', () => globalStore.toggleInspector(false));
    containerEl.querySelector('#inspFavBtn')?.addEventListener('click', () => {
      if (mod) globalStore.toggleFavorite(mod.id);
    });
    containerEl.querySelectorAll('[data-insp-nav]').forEach((el) => {
      el.addEventListener('click', () => router.navigate(el.dataset.inspNav));
    });
    containerEl.querySelectorAll('[data-handoff-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ce = contextEntries[Number(btn.dataset.handoffIdx)];
        if (!ce) return;
        const arts = (ce.artifacts || []).filter((a) => a && a.url);
        workspaceStore.pendingPrompt = {
          content: `Dựa vào kết quả vừa thực hiện từ công cụ \`${ce.tool}\` (${ce.summary || ''}), hãy phân tích tiếp và đề xuất bước tiếp theo.`,
          attachments: arts,
          project_id: globalStore.getState().activeProjectId || null,
        };
        router.navigate('/chat');
      });
    });
  };

  eventBus.on('inspector:toggle', (open) => {
    build();
    if (open) refreshContextBus();
  });
  eventBus.on('inspector:context', build);
  eventBus.on('route:changed', () => {
    globalStore.state.inspectorContext = null;
    build();
  });
  eventBus.on('health:updated', build);
  eventBus.on('favorites:changed', build);
  eventBus.on('project:active', build);
  eventBus.on('workspace:updated', build);
  jobTracker.subscribe(build);

  build();
}
