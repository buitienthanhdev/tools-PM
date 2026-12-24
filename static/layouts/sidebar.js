/* ============================================================
   SONXIT — Collapsible macOS Left Sidebar (3 Exact Sections)
   1. WORKSPACE: Home, AI Assistant, Projects, Files & Assets
   2. APPLICATIONS: công cụ nhóm theo hạng mục (thu gọn được) + chấm 3 điểm khi đang chạy
   3. SYSTEM: Tài khoản, Quản trị, Tình trạng máy
   ============================================================ */

import { moduleRegistry } from '../js/moduleRegistry.js';
import { router } from '../js/router.js';
import { globalStore } from '../stores/globalStore.js';
import { workspaceStore } from '../stores/workspaceStore.js';
import { eventBus } from '../stores/eventBus.js';
import { jobTracker } from '../services/jobTracker.js';
import { moduleIcon, svgIcon } from '../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Module đã có chỗ riêng ở mục Workspace/System nên không lặp lại trong các nhóm hạng mục
const NOT_APPS = new Set(['catalog', 'chat', 'studio', 'projects', 'files', 'apps', 'system', 'ai_hub', 'admin', 'login']);
const COLLAPSED_KEY = 'sx.sidebar.collapsedCats';
const readCollapsed = () => { try { return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) || '[]')); } catch { return new Set(); } };
const writeCollapsed = (set) => { try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...set])); } catch { /* bỏ qua */ } };

/** Nhóm ứng dụng theo hạng mục (thứ tự theo modules/categories.json); công cụ mới thả vào modules/ tự có mặt. */
function appGroups(match) {
  const cats = moduleRegistry.categories || [];
  const mods = moduleRegistry.getAllModules().filter((m) => !m.hidden && !NOT_APPS.has(m.id) && match(m));
  const groups = new Map(cats.map((c) => [c.id, { id: c.id, name: c.name, items: [] }]));
  for (const m of mods) {
    const g = groups.get(m.categoryId) || groups.get('other') || groups.set('other', { id: 'other', name: 'Khác', items: [] }).get('other');
    g.items.push(m);
  }
  return [...groups.values()].filter((g) => g.items.length);
}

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

    // Section 2: APPLICATIONS — nhóm theo hạng mục

    // Section 3: SYSTEM
    const systemNav = [
      { id: 'ai_hub', name: 'AI & Bot (MCP/API)', route: '/ai-hub', icon: 'ai_hub' },
      { id: 'system', name: 'Tình trạng máy', route: '/system-status', icon: 'activity' },
      { id: 'admin', name: 'Thống kê & Quản trị', route: '/admin', icon: 'admin' },
      { id: 'login', name: window.authStore?.signedIn ? 'Tài khoản' : 'Đăng nhập admin', route: '/login', icon: 'admin' },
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
    const groups = appGroups(match);
    const appCount = groups.reduce((n, g) => n + g.items.length, 0);
    const collapsed = readCollapsed();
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

          ${groups.length ? `
            <div class="mac-nav-group">
              <div class="mac-nav-group-label">
                <span>Applications</span>
                <span class="mac-nav-badge">${appCount}</span>
              </div>
              ${groups.map((g) => {
                const isOpen = !!q || !collapsed.has(g.id) || g.items.some((m) => m.route.toLowerCase() === activeRoute);
                return `
              <button type="button" class="mac-nav-cat" data-cat="${esc(g.id)}" aria-expanded="${isOpen}">
                <span class="mac-nav-cat-chev">${isOpen ? '▾' : '▸'}</span>
                <span>${esc(g.name)}</span>
                <span class="mac-nav-badge">${g.items.length}</span>
              </button>
              ${isOpen ? `<ul class="mac-nav-list mac-nav-cat-list">
                ${g.items.map((m) => navItem(m, moduleIcon(m, 16, 1.85), workingSet.has(m.id))).join('')}
              </ul>` : ''}`;
              }).join('')}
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

    containerEl.querySelectorAll('.mac-nav-cat').forEach((btn) => {
      btn.addEventListener('click', () => {
        const set = readCollapsed();
        const id = btn.dataset.cat;
        if (set.has(id)) set.delete(id); else set.add(id);
        writeCollapsed(set);
        build();
      });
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
