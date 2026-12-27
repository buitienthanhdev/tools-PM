/* ============================================================
   SONXIT — Floating macOS Dock (Desktop) + Bottom Tab Bar (Mobile)
   ============================================================ */

import { moduleRegistry } from '../js/moduleRegistry.js';
import { router } from '../js/router.js';
import { globalStore } from '../stores/globalStore.js';
import { eventBus } from '../stores/eventBus.js';
import { jobTracker } from '../services/jobTracker.js';
import { moduleIcon, svgIcon } from '../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderDock(containerEl) {
  const build = () => {
    const st = globalStore.getState();
    const activeRoute = String(router.getCurrentRoute() || '/').toLowerCase();
    document.getElementById('sonxitShell')?.classList.toggle('sonxit-dock-hidden', !st.dockVisible);

    const runningModules = new Set(
      Array.from(jobTracker.jobs.values())
        .filter((j) => j.status === 'processing' || j.status === 'queued')
        .map((j) => j.module)
    );

    const coreItems = [
      { id: 'catalog', name: 'Home', route: '/', icon: svgIcon('home', 20, 1.85) },
      { id: 'chat', name: 'AI Assistant', route: '/chat', icon: svgIcon('chat', 20, 1.85) },
      { id: 'projects', name: 'Projects', route: '/projects', icon: svgIcon('projects', 20, 1.85) },
      { id: 'files', name: 'Files', route: '/files', icon: svgIcon('files', 20, 1.85) },
    ];

    const favItems = st.favorites
      .slice(0, 4)
      .map((id) => moduleRegistry.getModuleById(id))
      .filter((m) => m && !m.hidden)
      .map((m) => ({ id: m.id, name: m.name, route: m.route, icon: moduleIcon(m, 20, 1.85) }));

    const tailItems = [
      { id: 'apps', name: 'Applications', route: '/apps', icon: svgIcon('apps', 20, 1.85) },
      { id: 'ai_hub', name: 'AI & Bot Access (MCP / API)', route: '/ai-hub', icon: svgIcon('ai_hub', 20, 1.85) },
    ];

    const renderBtn = (item) => {
      const active = item.route.toLowerCase() === activeRoute;
      const running = runningModules.has(item.id);
      return `
        <button type="button" class="mac-dock-item ${active ? 'active' : ''} ${running ? 'running' : ''}" data-dock-route="${esc(item.route)}" aria-label="${esc(item.name)}">
          ${item.icon}
          <span class="mac-dock-tip">${esc(item.name)}</span>
        </button>`;
    };

    const mobileTabs = [
      { name: 'Home', route: '/', icon: 'home' },
      { name: 'AI Chat', route: '/chat', icon: 'chat' },
      { name: 'Projects', route: '/projects', icon: 'projects' },
      { name: 'Files', route: '/files', icon: 'files' },
      { name: 'Apps', route: '/apps', icon: 'apps' },
    ];

    containerEl.innerHTML = `
      <nav class="mac-dock" aria-label="Application Dock">
        ${coreItems.map(renderBtn).join('')}
        ${favItems.length ? '<span class="mac-dock-sep" aria-hidden="true"></span>' + favItems.map(renderBtn).join('') : ''}
        <span class="mac-dock-sep" aria-hidden="true"></span>
        ${tailItems.map(renderBtn).join('')}
      </nav>

      <nav class="mac-mobile-tabs" aria-label="Điều hướng di động">
        ${mobileTabs.map((t) => `
          <button type="button" class="mac-mob-tab ${t.route.toLowerCase() === activeRoute ? 'active' : ''}" data-dock-route="${t.route}">
            ${svgIcon(t.icon, 19, 1.9)}
            <span>${t.name}</span>
          </button>`).join('')}
      </nav>
    `;

    containerEl.querySelectorAll('[data-dock-route]').forEach((btn) => {
      btn.addEventListener('click', () => router.navigate(btn.dataset.dockRoute));
    });
  };

  eventBus.on('route:changed', build);
  eventBus.on('dock:toggle', build);
  eventBus.on('favorites:changed', build);
  jobTracker.subscribe(build);

  build();
}
