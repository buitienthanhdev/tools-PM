/* ============================================================
   SONXIT — Project Workspace (route "/projects")
   Persistent working environments linking conversations, files,
   tasks, and specialized AI modules.
   ============================================================ */

import { workspaceStore } from '../../stores/workspaceStore.js';
import { globalStore } from '../../stores/globalStore.js';
import { moduleRegistry } from '../../js/moduleRegistry.js';
import { router } from '../../js/router.js';
import { eventBus } from '../../stores/eventBus.js';
import { moduleIcon, svgIcon } from '../../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const projectsModule = {
  id: 'projects',
  name: 'Projects',
  route: '/projects',
  icon: '🗂️',
  category: 'Workspace',
  description: 'Quản lý không gian dự án: hội thoại, tệp, đầu việc và công cụ AI liên kết',
  status: 'active',

  _creating: false,
  _unsub: null,

  async render(containerEl) {
    this.unmount(containerEl);
    if (!workspaceStore.loaded) await workspaceStore.loadAll();
    const u1 = eventBus.on('workspace:updated', () => this._draw(containerEl));
    const u2 = eventBus.on('projects:open-new', () => { this._creating = true; this._draw(containerEl); });
    this._unsub = () => { u1?.(); u2?.(); };
    this._draw(containerEl);
  },

  _draw(containerEl) {
    const projects = workspaceStore.projects;
    let activeId = globalStore.getState().activeProjectId;
    if (!activeId || !projects.some((p) => p.id === activeId)) {
      activeId = projects[0]?.id || null;
    }
    const active = projects.find((p) => p.id === activeId) || null;
    const allTools = moduleRegistry.getAllModules().filter(
      (m) => !['catalog', 'chat', 'projects', 'files', 'apps', 'login', 'admin'].includes(m.id) && !m.hidden
    );
    const linkedConvs = active ? workspaceStore.conversations.filter((c) => c.project_id === active.id) : [];
    const linkedFiles = active ? workspaceStore.files.filter((f) => f.project_id === active.id) : [];
    const tasks = active?.tasks || [];
    const doneCount = tasks.filter((t) => t.done).length;
    const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

    containerEl.innerHTML = `
      <div class="sx-page-header">
        <div>
          <h1>Projects</h1>
          <p>Không gian làm việc bền vững kết nối hội thoại AI, tệp tin và các ứng dụng chuyên sâu.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btnNewProject">
          ${svgIcon('plus', 15, 2)} Tạo dự án mới
        </button>
      </div>

      ${this._creating ? `
        <form class="sx-card" id="newProjectForm" style="display:flex;flex-direction:column;gap:12px;">
          <div style="font-weight:600;font-size:15px;">Dự án mới</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div>
              <label class="form-label">Tên dự án</label>
              <input class="form-input" name="name" required placeholder="VD: Báo cáo tiến độ Q4" />
            </div>
            <div>
              <label class="form-label">Mô tả ngắn</label>
              <input class="form-input" name="description" placeholder="Mục tiêu hoặc phạm vi công việc…" />
            </div>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="btn btn-secondary btn-sm" id="cancelNewProj">Hủy</button>
            <button type="submit" class="btn btn-primary btn-sm">Tạo dự án</button>
          </div>
        </form>` : ''}

      <div style="display:grid;grid-template-columns:minmax(220px, 280px) 1fr;gap:16px;align-items:start;">
        <div class="sx-card" style="padding:10px;">
          <div class="mac-nav-group-label" style="margin-bottom:8px;">Danh sách dự án (${projects.length})</div>
          ${projects.length ? projects.map((p) => `
            <button type="button" class="mac-nav-btn ${p.id === active?.id ? 'active' : ''}" data-sel-proj="${esc(p.id)}">
              <span class="mac-nav-ic">${svgIcon('projects', 15, 1.9)}</span>
              <span class="mac-nav-label">${esc(p.name)}</span>
            </button>`).join('') : '<div style="padding:14px 10px;font-size:12.5px;color:var(--text-muted);">Chưa có dự án nào.</div>'}
        </div>

        <div style="display:flex;flex-direction:column;gap:14px;">
          ${active ? `
            <div class="sx-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
                <div>
                  <h2 style="font-size:19px;font-weight:700;">${esc(active.name)}</h2>
                  <p style="font-size:13.5px;color:var(--text-secondary);margin-top:4px;">${esc(active.description || 'Chưa có mô tả cho dự án này.')}</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" id="btnProjToGenReport">${svgIcon('file', 14, 2)} Gửi sang GenReport</button>
                  <button type="button" class="btn btn-primary btn-sm" id="btnProjNewChat">${svgIcon('chat', 14, 2)} Chat trong dự án</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="btnDelProj" title="Xóa dự án">${svgIcon('trash', 14, 2)}</button>
                </div>
              </div>
              <div style="margin-top:12px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-bottom:4px;">
                  <span>Tiến độ hoàn thành</span>
                  <strong>${doneCount}/${tasks.length} đầu việc (${pct}%)</strong>
                </div>
                <div style="height:7px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;">
                  <div style="height:100%;width:${pct}%;background:var(--primary, #6366f1);border-radius:999px;transition:width .25s ease;"></div>
                </div>
              </div>
            </div>

            <div class="sx-overview-grid">
              <div class="sx-card">
                <div class="sx-section-head">
                  <h2>Đầu việc (${tasks.length})</h2>
                  <button type="button" class="btn btn-secondary btn-sm" id="btnAiTasks">${svgIcon('spark', 13, 2)} AI Chia nhỏ đầu việc</button>
                </div>
                <form id="projTaskForm" style="display:flex;gap:6px;margin-bottom:10px;">
                  <input class="form-input" name="task" placeholder="Thêm đầu việc mới…" style="height:34px;font-size:13px;" />
                  <button type="submit" class="btn btn-secondary btn-sm">Thêm</button>
                </form>
                ${tasks.length ? tasks.map((t, i) => `
                  <div style="display:flex;align-items:center;gap:8px;padding:6px 4px;font-size:13px;">
                    <label style="display:flex;align-items:center;gap:8px;flex:1;cursor:pointer;">
                      <input type="checkbox" data-toggle-task="${i}" ${t.done ? 'checked' : ''} />
                      <span style="${t.done ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${esc(t.title)}</span>
                    </label>
                    <button type="button" class="mac-icon-btn" data-del-task="${i}" title="Xóa đầu việc" style="opacity:0.75;">×</button>
                  </div>`).join('') : '<div style="font-size:12.5px;color:var(--text-muted);">Chưa có đầu việc. Bấm "AI Chia nhỏ đầu việc" để gợi ý tự động!</div>'}
              </div>

              <div class="sx-card">
                <div class="sx-section-head">
                  <h2>Hội thoại liên kết (${linkedConvs.length})</h2>
                </div>
                ${linkedConvs.length ? linkedConvs.map((c) => `
                  <button type="button" class="sx-list-row" data-open-conv="${esc(c.id)}">
                    <span>${esc(c.title)}</span>
                    <small>${(c.messages || []).length} tin</small>
                  </button>`).join('') : '<div style="font-size:12.5px;color:var(--text-muted);">Chưa có hội thoại gắn với dự án này.</div>'}
              </div>
            </div>

            <div class="sx-card">
              <div class="sx-section-head">
                <h2>Tệp tin dự án (${linkedFiles.length})</h2>
                <div style="display:flex;gap:8px;align-items:center;">
                  <input type="file" id="projUploadInput" multiple hidden />
                  <button type="button" class="btn btn-secondary btn-sm" id="btnProjUpload">${svgIcon('upload', 13, 2)} Tải tệp vào dự án</button>
                  <button type="button" class="sx-link-btn" data-go="/files">Mở Files & Assets →</button>
                </div>
              </div>
              ${linkedFiles.length ? linkedFiles.map((f) => `
                <div class="sx-list-row">
                  <a href="${esc(f.url)}?download=1" download="${esc(f.name)}" style="color:inherit;text-decoration:none;">${esc(f.name)}</a>
                  <small>${esc(f.kind)}</small>
                </div>`).join('') : '<div style="font-size:12.5px;color:var(--text-muted);">Chưa có tệp gắn với dự án này.</div>'}
            </div>

            <div class="sx-card">
              <div class="sx-section-head">
                <h2>Mở nhanh công cụ AI trong ngữ cảnh dự án</h2>
              </div>
              <div class="sx-apps-mini">
                ${allTools.slice(0, 6).map((m) => `
                  <button type="button" class="sx-cap-card" data-go="${esc(m.route)}">
                    <span class="sx-cap-ic">${moduleIcon(m, 16, 1.9)}</span>
                    <div><b>${esc(m.name)}</b><small>${esc(m.category)}</small></div>
                  </button>`).join('')}
              </div>
            </div>
          ` : `
            <div class="sx-card" style="text-align:center;padding:48px 16px;color:var(--text-muted);">
              <div style="margin-bottom:8px;">${svgIcon('projects', 28, 1.6)}</div>
              <div style="font-size:15px;font-weight:600;color:var(--text-primary);margin-bottom:4px;">Tạo dự án đầu tiên của bạn</div>
              <div style="font-size:13px;">Dự án giúp gom nhóm hội thoại AI, tệp tin và công việc theo từng chủ đề.</div>
            </div>`}
        </div>
      </div>
    `;

    containerEl.querySelector('#btnNewProject')?.addEventListener('click', () => {
      this._creating = !this._creating;
      this._draw(containerEl);
    });
    containerEl.querySelector('#cancelNewProj')?.addEventListener('click', () => {
      this._creating = false;
      this._draw(containerEl);
    });
    containerEl.querySelector('#newProjectForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const proj = await workspaceStore.createProject({
        name: String(fd.get('name') || '').trim(),
        description: String(fd.get('description') || '').trim(),
      });
      globalStore.setActiveProject(proj.id);
      globalStore.addNotification({ title: `Đã tạo dự án "${proj.name}"`, route: '/projects' });
      this._creating = false;
      this._draw(containerEl);
    });

    containerEl.querySelectorAll('[data-sel-proj]').forEach((b) => {
      b.onclick = () => { globalStore.setActiveProject(b.dataset.selProj); this._draw(containerEl); };
    });

    containerEl.querySelector('#btnProjNewChat')?.addEventListener('click', async () => {
      if (!active) return;
      const c = await workspaceStore.createConversation({ title: `Chat · ${active.name}`, project_id: active.id });
      sessionStorage.setItem('sonxit_open_conv', c.id);
      router.navigate('/chat');
    });

    containerEl.querySelector('#btnDelProj')?.addEventListener('click', async () => {
      if (!active) return;
      await workspaceStore.deleteProject(active.id);
      if (globalStore.getState().activeProjectId === active.id) globalStore.setActiveProject(null);
      eventBus.emit('toast:show', { message: 'Đã xóa dự án', type: 'info' });
    });

    containerEl.querySelector('#projTaskForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!active) return;
      const val = String(new FormData(e.target).get('task') || '').trim();
      if (!val) return;
      const tasks = [...(active.tasks || []), { title: val, done: false }];
      await workspaceStore.updateProject(active.id, { tasks });
    });

    containerEl.querySelectorAll('[data-toggle-task]').forEach((cb) => {
      cb.onchange = async () => {
        if (!active) return;
        const idx = Number(cb.dataset.toggleTask);
        const tasks = (active.tasks || []).map((t, i) => (i === idx ? { ...t, done: cb.checked } : t));
        await workspaceStore.updateProject(active.id, { tasks });
      };
    });

    containerEl.querySelectorAll('[data-del-task]').forEach((btn) => {
      btn.onclick = async () => {
        if (!active) return;
        const idx = Number(btn.dataset.delTask);
        const tasks = (active.tasks || []).filter((_, i) => i !== idx);
        await workspaceStore.updateProject(active.id, { tasks });
      };
    });

    containerEl.querySelector('#btnAiTasks')?.addEventListener('click', async (e) => {
      if (!active) return;
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Đang chia nhỏ...';
      try {
        const res = await workspaceStore.aiBreakTasks(active.id);
        eventBus.emit('toast:show', { message: `Đã gợi ý thêm ${(res?.added || []).length} đầu việc!`, type: 'success' });
      } catch (err) {
        eventBus.emit('toast:show', { message: err.message, type: 'error' });
      } finally {
        btn.disabled = false;
      }
    });

    containerEl.querySelector('#btnProjToGenReport')?.addEventListener('click', () => {
      if (!active) return;
      const lines = (active.tasks || []).map((t) => `[${active.name}] ${t.title} (${t.done ? '100%' : '60%'})`);
      if (!lines.length) {
        eventBus.emit('toast:show', { message: 'Dự án chưa có đầu việc nào để gửi sang GenReport.', type: 'warning' });
        return;
      }
      sessionStorage.setItem('pm_genreport_notes', lines.join('\n'));
      router.navigate('/genreport');
    });

    const projUploadInput = containerEl.querySelector('#projUploadInput');
    containerEl.querySelector('#btnProjUpload')?.addEventListener('click', () => projUploadInput?.click());
    projUploadInput?.addEventListener('change', async () => {
      if (!active) return;
      for (const f of Array.from(projUploadInput.files || [])) {
        try {
          await workspaceStore.uploadFile(f, { project_id: active.id, source: `Project: ${active.name}` });
          eventBus.emit('toast:show', { message: `Đã tải ${f.name} vào dự án`, type: 'success' });
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
        }
      }
      projUploadInput.value = '';
    });

    containerEl.querySelectorAll('[data-open-conv]').forEach((b) => {
      b.onclick = () => { sessionStorage.setItem('sonxit_open_conv', b.dataset.openConv); router.navigate('/chat'); };
    });
    containerEl.querySelectorAll('[data-go]').forEach((b) => {
      b.onclick = () => router.navigate(b.dataset.go);
    });
  },

  unmount(containerEl) {
    if (this._unsub) this._unsub();
    this._unsub = null;
    if (containerEl) containerEl.innerHTML = '';
  },
};
