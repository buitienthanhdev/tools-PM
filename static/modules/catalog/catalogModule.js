/* ============================================================
   SONXIT — Home: AI Command Center (route "/")
   Unified desktop-like entry with AI Composer, dynamic capabilities,
   recent projects, recent conversations, and favorite applications.
   ============================================================ */

import { moduleRegistry } from '../../js/moduleRegistry.js';
import { router } from '../../js/router.js';
import { authStore } from '../../stores/authStore.js';
import { globalStore } from '../../stores/globalStore.js';
import { workspaceStore } from '../../stores/workspaceStore.js';
import { gpuOffModule, GPU_OFF_TEXT } from '../../js/gpuSwitch.js';
import { eventBus } from '../../stores/eventBus.js';
import { moduleIcon, svgIcon } from '../../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export const catalogModule = {
  id: 'catalog',
  name: 'Home',
  route: '/',
  icon: '🏠',
  category: 'Workspace',
  description: 'SONXIT AI Command Center — trung tâm điều phối AI, dự án và công cụ',
  status: 'active',

  _unsub: null,
  _attachments: [],

  render(containerEl) {
    this.unmount(containerEl);
    this._attachments = [];

    const draw = () => {
      const user = authStore.user;
      const st = globalStore.getState();
      const nameSuffix = user && !user.open_access ? `, ${esc(user.name || user.email.split('@')[0])}` : '';
      const caps = workspaceStore.capabilities.length
        ? workspaceStore.capabilities.slice(0, 4)
        : [
            { id: 'image', title: 'Chỉnh sửa & nâng cấp ảnh', subtitle: 'Image Workspace', route: '/Image', icon: 'image' },
            { id: 'genreport', title: 'Tạo báo cáo tiến độ', subtitle: 'GenReport (.docx)', route: '/genreport', icon: 'genreport' },
            { id: 'whisper', title: 'Bóc băng âm thanh', subtitle: 'Whisper Speech AI', route: '/Whisper', icon: 'whisper' },
            { id: 'legal', title: 'Tra cứu pháp luật', subtitle: 'Legal RAG AI', route: '/legal', icon: 'legal' },
          ];

      const recentConvs = workspaceStore.conversations.slice(0, 4);
      const recentProjs = workspaceStore.projects.slice(0, 4);
      const favTools = st.favorites
        .map((id) => moduleRegistry.getModuleById(id))
        .filter((m) => m && !m.hidden)
        .slice(0, 6);

      containerEl.innerHTML = `
        <div class="sx-home">
          <header class="sx-home-hero">
            <span class="sx-home-eyebrow">AI &amp; BOT TOOL HUB</span>
            <h1 class="sx-home-title">${greeting()}${nameSuffix}.</h1>
            <p class="sx-home-sub">Toàn bộ công cụ AI mở miễn phí 100% — dùng trực tiếp trên Web hoặc cho AI Agent &amp; Bot mượn tự do qua MCP / OpenAPI.</p>
          </header>

          <form class="sx-composer" id="homeComposer">
            <textarea id="homePromptInput" placeholder="Hỏi ZEROXAI (của buitienthanhdev) bất cứ điều gì, hoặc mô tả tác vụ bạn cần thực hiện…" rows="2" aria-label="Nhập yêu cầu cho ZEROXAI"></textarea>
            <div class="sx-composer-attachments" id="homeAttachList"></div>
            <div class="sx-composer-bar">
              <div class="sx-composer-tools">
                <input type="file" id="homeFileInput" multiple hidden />
                <button type="button" class="mac-icon-btn" id="homeAttachBtn" title="Đính kèm tệp hoặc ảnh" aria-label="Đính kèm tệp">
                  ${svgIcon('paperclip', 16, 1.9)}
                </button>
                <select class="sx-composer-select" id="homeProjectSelect" aria-label="Ngữ cảnh dự án">
                  <option value="">Không gắn dự án</option>
                  ${workspaceStore.projects.map((p) => `<option value="${esc(p.id)}" ${p.id === st.activeProjectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
                </select>
              </div>
              <button type="submit" class="sx-send-btn" id="homeSendBtn" data-gpu="llm" title="Gửi cho SONXIT AI (Enter)" aria-label="Gửi">
                ${svgIcon('arrowUp', 16, 2.2)}
              </button>
            </div>
          </form>

          <section aria-label="Tác vụ gợi ý">
            <div class="sx-cap-grid">
              ${caps.map((c) => `
                <button type="button" class="sx-cap-card" data-cap-route="${esc(c.route)}" data-cap-prompt="${esc(c.prompt || '')}">
                  <span class="sx-cap-ic">${svgIcon(c.icon || c.id, 18, 1.85)}</span>
                  <div>
                    <b>${esc(c.title)}</b>
                    <small>${esc(c.subtitle || '')}</small>
                  </div>
                </button>`).join('')}
            </div>
          </section>

          <section class="sx-card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;" aria-label="Cổng kết nối cho AI và Bot">
            <div style="display:flex;align-items:center;gap:12px;min-width:0;">
              <span class="sx-cap-ic" style="flex-shrink:0;">${svgIcon('ai_hub', 20, 1.9)}</span>
              <div style="min-width:0;">
                <div style="font-weight:700;font-size:14px;">Cổng cho AI &amp; Bot mượn công cụ (MCP · OpenAPI 3.1 · llms.txt)</div>
                <div style="font-size:12.5px;color:var(--text-secondary);">Cần đăng nhập admin · MCP: <code>${esc(location.origin)}/mcp</code> · Invoke: <code>POST /api/ai/invoke</code></div>
              </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <a class="btn btn-secondary btn-sm" href="/llms.txt" target="_blank" rel="noopener">/llms.txt ↗</a>
              <a class="btn btn-secondary btn-sm" href="/openapi.json" target="_blank" rel="noopener">/openapi.json ↗</a>
              <button type="button" class="btn btn-primary btn-sm" data-go="/ai-hub">Mở hướng dẫn MCP &amp; API →</button>
            </div>
          </section>

          <section class="sx-overview-grid" aria-label="Tổng quan không gian làm việc">
            <div class="sx-card">
              <div class="sx-section-head">
                <h2>Hội thoại gần đây</h2>
                <button type="button" class="sx-link-btn" data-go="/chat">Mở AI Assistant →</button>
              </div>
              ${recentConvs.length ? recentConvs.map((c) => `
                <button type="button" class="sx-list-row" data-open-conv="${esc(c.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--text-muted);display:inline-flex;">${svgIcon('chat', 15, 1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(c.title)}</span>
                  </span>
                  <small>${(c.messages || []).length} tin</small>
                </button>`).join('') : `
                <div style="padding:12px 6px;font-size:13px;color:var(--text-muted);">
                  Chưa có hội thoại nào. Nhập câu hỏi ở khung trên để bắt đầu.
                </div>`}
            </div>

            <div class="sx-card">
              <div class="sx-section-head">
                <h2>Dự án đang mở</h2>
                <button type="button" class="sx-link-btn" data-go="/projects">Quản lý dự án →</button>
              </div>
              ${recentProjs.length ? recentProjs.map((p) => `
                <button type="button" class="sx-list-row" data-open-proj="${esc(p.id)}">
                  <span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
                    <span style="color:var(--accent-primary);display:inline-flex;">${svgIcon('projects', 15, 1.8)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name)}</span>
                  </span>
                  <small>${esc(p.status || 'active')}</small>
                </button>`).join('') : `
                <div style="padding:12px 6px;font-size:13px;color:var(--text-muted);">
                  Chưa có dự án nào. <button type="button" class="sx-link-btn" data-go="/projects">Tạo dự án đầu tiên</button>
                </div>`}
            </div>
          </section>

          <section aria-label="Ứng dụng yêu thích">
            <div class="sx-section-head">
              <h2>Ứng dụng yêu thích</h2>
              <button type="button" class="sx-link-btn" data-go="/apps">Xem tất cả công cụ →</button>
            </div>
            <div class="sx-apps-mini">
              ${favTools.map((m) => `
                <button type="button" class="sx-cap-card" data-go="${esc(m.route)}">
                  <span class="sx-cap-ic">${moduleIcon(m, 18, 1.85)}</span>
                  <div style="min-width:0;">
                    <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.name)}</b>
                    <small>${esc(m.category)}</small>
                  </div>
                </button>`).join('')}
            </div>
          </section>
        </div>
      `;

      const form = containerEl.querySelector('#homeComposer');
      const input = containerEl.querySelector('#homePromptInput');
      const fileInput = containerEl.querySelector('#homeFileInput');
      const attachList = containerEl.querySelector('#homeAttachList');
      const projSelect = containerEl.querySelector('#homeProjectSelect');

      const paintAttachments = () => {
        attachList.innerHTML = this._attachments.map((f, i) => `
          <span class="sx-attach-chip">
            ${svgIcon('file', 12, 2)} <span>${esc(f.name)}</span>
            <button type="button" data-rm-att="${i}" aria-label="Xóa tệp">${svgIcon('x', 12, 2)}</button>
          </span>`).join('');
        attachList.querySelectorAll('[data-rm-att]').forEach((b) => {
          b.onclick = () => {
            this._attachments.splice(Number(b.dataset.rmAtt), 1);
            paintAttachments();
          };
        });
      };

      const addFiles = (fileList) => {
        Array.from(fileList || []).forEach((f) => {
          if (this._attachments.length < 6) this._attachments.push(f);
        });
        paintAttachments();
      };

      containerEl.querySelector('#homeAttachBtn')?.addEventListener('click', () => fileInput?.click());
      fileInput?.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
      projSelect?.addEventListener('change', () => globalStore.setActiveProject(projSelect.value || null));

      form?.addEventListener('dragover', (e) => { e.preventDefault(); form.classList.add('drag-over'); });
      form?.addEventListener('dragleave', () => form.classList.remove('drag-over'));
      form?.addEventListener('drop', (e) => {
        e.preventDefault();
        form.classList.remove('drag-over');
        addFiles(e.dataTransfer?.files);
      });

      const submitPrompt = async () => {
        if (gpuOffModule('chat')) return eventBus.emit('toast:show', { message: GPU_OFF_TEXT, type: 'warning' });
        const content = (input?.value || '').trim();
        if (!content && !this._attachments.length) return;
        const uploaded = [];
        for (const f of this._attachments) {
          if (workspaceStore.isServerBacked()) {
            try {
              const item = await workspaceStore.uploadFile(f, { project_id: projSelect?.value || null, source: 'Home Composer' });
              uploaded.push({ id: item.id, name: item.name, url: item.url, kind: item.kind });
            } catch {
              uploaded.push({ name: f.name, kind: 'file' });
            }
          } else {
            uploaded.push({ name: f.name, kind: 'file' });
          }
        }
        workspaceStore.pendingPrompt = {
          content,
          attachments: uploaded,
          project_id: projSelect?.value || null,
        };
        router.navigate('/chat');
      };

      form?.addEventListener('submit', (e) => { e.preventDefault(); submitPrompt(); });
      input?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          submitPrompt();
        }
      });

      containerEl.querySelectorAll('[data-cap-route]').forEach((b) => {
        b.addEventListener('click', () => router.navigate(b.dataset.capRoute));
      });
      containerEl.querySelectorAll('[data-go]').forEach((b) => {
        b.addEventListener('click', () => router.navigate(b.dataset.go));
      });
      containerEl.querySelectorAll('[data-open-conv]').forEach((b) => {
        b.addEventListener('click', () => {
          sessionStorage.setItem('sonxit_open_conv', b.dataset.openConv);
          router.navigate('/chat');
        });
      });
      containerEl.querySelectorAll('[data-open-proj]').forEach((b) => {
        b.addEventListener('click', () => {
          globalStore.setActiveProject(b.dataset.openProj);
          router.navigate('/projects');
        });
      });
    };

    const u1 = eventBus.on('workspace:updated', draw);
    const u2 = eventBus.on('favorites:changed', draw);
    const u3 = eventBus.on('auth:changed', draw);
    this._unsub = () => { u1?.(); u2?.(); u3?.(); };
    draw();
  },

  unmount(containerEl) {
    if (this._unsub) this._unsub();
    this._unsub = null;
    if (containerEl) containerEl.innerHTML = '';
  },
};
