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
            <strong style="font-size:14px;white-space:nowrap;">${svgIcon('spark', 15, 2)} Agent Studio</strong>
            <select id="swStudioProj" class="sx-composer-select" style="max-width:170px;">
              <option value="">Không gắn dự án</option>
              ${projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
            </select>
            <select id="swStudioMode" class="sx-composer-select" style="max-width:175px;" title="Chế độ điều phối Multi-Agent">
              <option value="auto">Tự động (Auto)</option>
              <option value="build_project">Xây dựng Ứng dụng</option>
              <option value="research_deliverable">Nghiên cứu & Tài liệu</option>
              <option value="pm_report">Báo cáo PM & Số liệu</option>
            </select>
          </div>
          <input id="swStudioGoal" class="zs-input" placeholder="Giao mục tiêu cho đội Agent (vd: Xây dựng website quản lý tiến độ dự án với đầy đủ giao diện, API & kiểm thử)…" required />
          <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--text-secondary);white-space:nowrap;">
            <input type="checkbox" id="swStudioApprove" /> Duyệt trước khi nghiệm thu
          </label>
          <button type="submit" class="mac-btn mac-btn-primary" style="white-space:nowrap;">Khởi chạy Đội Agent</button>
        </form>
        <div style="display:flex;gap:8px;flex-wrap:wrap;padding:6px 14px;border-bottom:1px solid var(--border-color);background:rgba(255,255,255,0.02);font-size:12px;align-items:center;">
          <span style="color:var(--text-dim);">Nhiệm vụ mẫu:</span>
          <button type="button" class="btn btn-secondary btn-sm" data-studio-preset="auto" data-goal="Xây dựng dashboard quản lý tiến độ dự án & chi phí hoàn chỉnh (HTML/JS/CSS) và kiểm thử trực quan bằng trình duyệt">🌐 Dựng Web Dashboard</button>
          <button type="button" class="btn btn-secondary btn-sm" data-studio-preset="research_deliverable" data-goal="Nghiên cứu xu hướng AI Agent 2026 từ nhiều nguồn, đối chiếu số liệu và xuất báo cáo Word + bảng tính Excel tổng hợp">📊 Nghiên cứu & Xuất Word/Excel</button>
          <button type="button" class="btn btn-secondary btn-sm" data-studio-preset="pm_report" data-goal="Tổng hợp ngữ cảnh Workspace & dữ liệu các công cụ hiện có, phân tích tiến độ và xuất báo cáo PM chuyên nghiệp">📑 Báo cáo PM Tổng hợp</button>
        </div>
        <div id="swStudioMount" style="flex:1;min-height:0;display:flex;"></div>
      </div>
    `;

    this._swarm = new SwarmWorkspace({ compact: false });
    this._swarm.mount(containerEl.querySelector('#swStudioMount'), { runId: savedRun });

    containerEl.querySelectorAll('[data-studio-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const goalInput = containerEl.querySelector('#swStudioGoal');
        const modeSel = containerEl.querySelector('#swStudioMode');
        if (goalInput) {
          goalInput.value = btn.dataset.goal || '';
          goalInput.focus();
        }
        if (modeSel && btn.dataset.studioPreset) modeSel.value = btn.dataset.studioPreset;
      });
    });

    containerEl.querySelector('#swStudioLaunchForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const goalInput = containerEl.querySelector('#swStudioGoal');
      const goal = (goalInput?.value || '').trim();
      if (!goal) return;
      const projectId = containerEl.querySelector('#swStudioProj')?.value || null;
      const mode = containerEl.querySelector('#swStudioMode')?.value || 'auto';
      const requireApproval = !!containerEl.querySelector('#swStudioApprove')?.checked;
      goalInput.value = '';
      await this._swarm.startRun({ goal, projectId, requireApproval, mode });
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
