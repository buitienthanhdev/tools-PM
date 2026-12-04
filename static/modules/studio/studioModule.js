/**
 * ZEROXAI Agent Studio — Full-Screen Multi-Agent Operating Environment (/agent-studio)
 */
import { SwarmWorkspace } from '../../components/swarmWorkspace.js';
import { workspaceStore } from '../../stores/workspaceStore.js';
import { svgIcon } from '../../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

export const studioModule = {
  id: 'studio',
  name: 'Agent Studio',
  route: '/agent-studio',
  icon: '⚡',
  category: 'Workspace',
  description: 'Môi trường Multi-Agent Hybrid (Visual Canvas · Playwright Browser · Code · Replay)',
  status: 'active',
  _swarm: null,

  async render(containerEl) {
    document.body.classList.add('route-studio');
    if (!workspaceStore.loaded) await workspaceStore.loadAll().catch(() => {});
    const projects = workspaceStore.projects || [];
    const savedRun = sessionStorage.getItem('zeroxai_studio_run') || null;
    if (savedRun) sessionStorage.removeItem('zeroxai_studio_run');

    containerEl.innerHTML = `
      <div class="sw-studio-page">
        <form class="sw-launch-bar" id="swStudioLaunchForm">
          <div style="display:flex;align-items:center;gap:8px;">
            <strong style="font-size:14px;white-space:nowrap;">${svgIcon('sparkle', 15, 2)} Agent Studio</strong>
            <select id="swStudioProj" class="sx-composer-select" style="max-width:190px;">
              <option value="">Không gắn dự án</option>
              ${projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
            </select>
          </div>
          <input id="swStudioGoal" class="zs-input" placeholder="Giao mục tiêu cho đội Agent (vd: Xây dựng website quản lý tiến độ dự án với đầy đủ giao diện, API & kiểm thử)…" required />
          <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--text-secondary);white-space:nowrap;">
            <input type="checkbox" id="swStudioApprove" /> Duyệt trước khi nghiệm thu
          </label>
          <button type="submit" class="mac-btn mac-btn-primary" style="white-space:nowrap;">Khởi chạy Đội Agent</button>
        </form>
        <div id="swStudioMount" style="flex:1;min-height:0;display:flex;"></div>
      </div>
    `;

    this._swarm = new SwarmWorkspace({ compact: false });
    this._swarm.mount(containerEl.querySelector('#swStudioMount'), { runId: savedRun });

    containerEl.querySelector('#swStudioLaunchForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const goalInput = containerEl.querySelector('#swStudioGoal');
      const goal = (goalInput?.value || '').trim();
      if (!goal) return;
      const projectId = containerEl.querySelector('#swStudioProj')?.value || null;
      const requireApproval = !!containerEl.querySelector('#swStudioApprove')?.checked;
      goalInput.value = '';
      await this._swarm.startRun({ goal, projectId, requireApproval });
    });
  },

  unmount(containerEl) {
    document.body.classList.remove('route-studio');
    if (this._swarm) {
      this._swarm.unmount();
      this._swarm = null;
    }
    if (containerEl) containerEl.innerHTML = '';
  },
};
