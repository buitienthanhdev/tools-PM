/* ============================================================
   SONXIT — Collapsible macOS Left Sidebar (3 Exact Sections)
   1. WORKSPACE: Home, AI Assistant, Projects, Files & Assets
   2. APPLICATIONS: All 13 AI tools with live 3-dot working indicator
   3. SYSTEM: Tài khoản, Quản trị, Tình trạng máy
   ============================================================ */

import { moduleRegistry } from '../js/moduleRegistry.js';
import { router } from '../js/router.js';
import { globalStore } from '../stores/globalStore.js';
import { workspaceStore } from '../stores/workspaceStore.js';
import { authStore } from '../stores/authStore.js';
import { eventBus } from '../stores/eventBus.js';
import { jobTracker } from '../services/jobTracker.js';
import { moduleIcon, svgIcon } from '../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const APP_ORDER = [
  'whisper',
  'voxcpm',
  'image',
  'genreport',
  'legal',
  'spacet',
  'reviewingcv',
  'accounting',
  'video',
  'trading',
  'worldview',
  'webdesigner',
  'image3d',
];

export function renderSidebar(containerEl) {
  let filterText = '';

  const getWorkingSet = () => {
    const set = new Set(globalStore.getWorkingModuleIds ? globalStore.getWorkingModuleIds() : (globalStore.getState().activeWorkingModules || []));
    for (const j of jobTracker.jobs.values()) {
      if (j.status === 'processing' || j.status === 'queued') {
        if (j.module) set.add(j.module);
      }
    }
    return set;
  };

  const build = () => {
    const st = globalStore.getState();
    const activeRoute = String(router.getCurrentRoute() || '/').toLowerCase();
    const workingSet = getWorkingSet();

    // Section 1: WORKSPACE
    const workspaceNav = [
      { id: 'catalog', name: 'Home', route: '/', icon: 'home' },
      { id: 'chat', name: 'AI Assistant', route: '/chat', icon: 'chat', badge: workspaceStore.conversations.length || '' },
      { id: 'studio', name: 'Agent Studio', route: '/agent-studio', icon: 'grid' },
      { id: 'projects', name: 'Projects', route: '/projects', icon: 'projects', badge: workspaceStore.projects.length || '' },
      { id: 'files', name: 'Files & Assets', route: '/files', icon: 'files', badge: workspaceStore.files.length || '' },
    ];

    // Section 2: APPLICATIONS (exact order of all 13 AI tools)
    const appMods = APP_ORDER
      .map((id) => moduleRegistry.getModuleById(id))
      .filter((m) => m && !m.hidden);

    // Section 3: SYSTEM
    const systemNav = [
      { id: 'login', name: 'Tài khoản', route: '/login', icon: 'login' },
      ...(authStore.isAdmin() ? [{ id: 'admin', name: 'Quản trị', route: '/admin', icon: 'admin' }] : []),
      { id: 'system', name: 'Tình trạng máy', route: '/system-status', icon: 'activity' },
    ];

    const q = filterText.trim().toLowerCase();
    const match = (m) => !q || m.name.toLowerCase().includes(q) || (m.category || '').toLowerCase().includes(q);

    const workingDots = `<span class="mac-working-dots" title="AI đang làm việc" aria-label="Đang làm việc"><i></i><i></i><i></i></span>`;

    const navItem = (item, iconHtml, isWorking = false) => {
      const isActive = item.route.toLowerCase() === activeRoute;
      return `
        <li>
          <button type="button" class="mac-nav-btn ${isActive ? 'active' : ''}" data-route="${esc(item.route)}" title="${esc(item.name)}">
            <span class="mac-nav-ic">${iconHtml}</span>
            <span class="mac-nav-label">${esc(item.name)}</span>
            ${isWorking ? workingDots : (item.badge ? `<span class="mac-nav-badge">${item.badge}</span>` : '')}
          </button>
        </li>`;
    };

    const fWorkspace = workspaceNav.filter(match);
    const fApps = appMods.filter(match);
    const fSystem = systemNav.filter(match);

    containerEl.innerHTML = `
      <aside class="mac-sidebar ${st.sidebarCollapsed ? 'collapsed' : ''} ${st.sidebarMobileOpen ? 'mobile-open' : ''}" id="appSidebar" aria-label="Điều hướng chính">
        <div class="mac-sidebar-top">
          <div class="mac-sidebar-search-wrap">
            ${svgIcon('search', 13, 2)}
            <input type="search" class="mac-sidebar-search" id="sidebarFilterInput" placeholder="Lọc nhanh…" value="${esc(filterText)}" aria-label="Lọc điều hướng" />
          </div>
          <button type="button" class="mac-icon-btn" id="sidebarCollapseBtn" title="${st.sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}">
            ${svgIcon('sidebar', 16, 1.85)}
          </button>
        </div>

        <nav class="mac-sidebar-nav">
          ${fWorkspace.length ? `
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">Workspace</div>
              <ul class="mac-nav-list">
                ${fWorkspace.map((item) => navItem(item, svgIcon(item.icon, 16, 1.85), item.id === 'chat' && workingSet.has('chat'))).join('')}
              </ul>
            </div>` : ''}

          ${fApps.length ? `
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">
                <span>Applications</span>
                <span class="mac-nav-badge">${fApps.length}</span>
              </div>
              <ul class="mac-nav-list">
                ${fApps.map((m) => navItem(m, moduleIcon(m, 16, 1.85), workingSet.has(m.id))).join('')}
              </ul>
            </div>` : ''}

          ${fSystem.length ? `
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">System</div>
              <ul class="mac-nav-list">
                ${fSystem.map((item) => navItem(item, svgIcon(item.icon, 16, 1.85))).join('')}
              </ul>
            </div>` : ''}
        </nav>

        <div class="mac-sidebar-footer">
          <span class="mac-sidebar-footer-text">ZEROXAI · buitienthanhdev</span>
          <span class="mac-nav-badge">${(st.systemHealth?.device || 'CPU').toUpperCase()}</span>
        </div>
      </aside>
    `;

    containerEl.querySelectorAll('.mac-nav-btn[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => router.navigate(btn.dataset.route));
    });

    containerEl.querySelector('#sidebarCollapseBtn')?.addEventListener('click', () => {
      if (window.innerWidth <= 768) globalStore.setMobileSidebar(false);
      else globalStore.toggleSidebar();
    });

    const input = containerEl.querySelector('#sidebarFilterInput');
    if (input) {
      input.addEventListener('input', (e) => {
        filterText = e.target.value;
        const pos = input.selectionStart;
        build();
        const next = containerEl.querySelector('#sidebarFilterInput');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }
  };

  const backdrop = document.getElementById('sidebarBackdrop');
  backdrop?.addEventListener('click', () => globalStore.setMobileSidebar(false));

  const syncBackdrop = (open) => {
    backdrop?.classList.toggle('open', !!open);
    containerEl.querySelector('#appSidebar')?.classList.toggle('mobile-open', !!open);
  };

  eventBus.on('route:changed', build);
  eventBus.on('sidebar:toggle', build);
  eventBus.on('sidebar:mobile', syncBackdrop);
  eventBus.on('auth:changed', build);
  eventBus.on('workspace:updated', build);
  eventBus.on('health:updated', build);
  eventBus.on('working:changed', build);
  jobTracker.subscribe(build);

  build();
}
