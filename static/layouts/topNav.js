/* ============================================================
   SONXIT — macOS-Inspired Top Menu Bar
   Menus (SONXIT, File, Edit, View, Window, Help) + Breadcrumbs
   + Spotlight Search + Status + Notifications + Theme + Inspector + User
   ============================================================ */

import { renderStatusBadge } from '../components/statusBadge.js';
import { router } from '../js/router.js';
import { moduleRegistry } from '../js/moduleRegistry.js';
import { eventBus } from '../stores/eventBus.js';
import { globalStore } from '../stores/globalStore.js';
import { workspaceStore } from '../stores/workspaceStore.js';
import { authStore } from '../stores/authStore.js';
import { svgIcon } from '../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderTopNav(containerEl) {
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
  const modKey = isMac ? '⌘' : 'Ctrl+';

  containerEl.innerHTML = `
    <header class="mac-menubar" id="macMenubar" role="banner">
      <div class="mac-menu-left">
        <button type="button" class="mac-mobile-menu-btn" id="macMobMenuBtn" aria-label="Mở thanh điều hướng">
          ${svgIcon('menu', 18, 1.9)}
        </button>

        <div class="mac-menu-item" data-menu="sonxit">
          <button type="button" class="mac-brand-btn" aria-haspopup="true" aria-expanded="false">
            <span class="mac-brand-mark">${svgIcon('command', 15, 2.2)}</span>
            <span>ZEROXAI</span>
          </button>
          <div class="mac-dropdown" role="menu">
            <button type="button" class="mac-dd-btn" data-act="about"><span>Về ZEROXAI · buitienthanhdev</span></button>
            <div class="mac-dd-sep"></div>
            <button type="button" class="mac-dd-btn" data-act="toggle-theme"><span>Chuyển giao diện Sáng / Tối</span></button>
            <button type="button" class="mac-dd-btn" data-act="shortcuts"><span>Phím tắt bàn phím</span><span class="mac-dd-kbd">?</span></button>
            <div class="mac-dd-sep"></div>
            <button type="button" class="mac-dd-btn" data-act="account"><span>Tài khoản & Quyền truy cập</span></button>
            <button type="button" class="mac-dd-btn" data-act="signout" id="menuSignoutBtn"><span>Đăng xuất</span></button>
          </div>
        </div>

        <nav class="mac-menu-list" aria-label="Menu ứng dụng">
          <div class="mac-menu-item" data-menu="file">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">File</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="new-chat"><span>Cuộc trò chuyện mới</span><span class="mac-dd-kbd">${modKey}N</span></button>
              <button type="button" class="mac-dd-btn" data-act="new-project"><span>Tạo dự án mới</span></button>
              <button type="button" class="mac-dd-btn" data-act="open-files"><span>Mở Tệp & Tài nguyên</span></button>
              <div class="mac-dd-sep"></div>
              <button type="button" class="mac-dd-btn" data-act="open-apps"><span>Tất cả ứng dụng AI</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="edit">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">Edit</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="spotlight"><span>Tìm kiếm nhanh (Spotlight)</span><span class="mac-dd-kbd">${modKey}K</span></button>
              <button type="button" class="mac-dd-btn" data-act="copy-url"><span>Sao chép liên kết trang hiện tại</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="view">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">View</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="toggle-sidebar"><span>Ẩn / Hiện Thanh bên</span><span class="mac-dd-kbd">${modKey}\\</span></button>
              <button type="button" class="mac-dd-btn" data-act="toggle-inspector"><span>Ẩn / Hiện Inspector</span><span class="mac-dd-kbd">${modKey}I</span></button>
              <div class="mac-dd-sep"></div>
              <button type="button" class="mac-dd-btn" data-act="theme-light"><span>Giao diện Sáng (Light)</span></button>
              <button type="button" class="mac-dd-btn" data-act="theme-dark"><span>Giao diện Tối (Dark)</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="window">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">Window</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-nav-go="/"><span>Home — AI Command Center</span></button>
              <button type="button" class="mac-dd-btn" data-nav-go="/chat"><span>AI Assistant</span></button>
              <button type="button" class="mac-dd-btn" data-nav-go="/projects"><span>Projects</span></button>
              <button type="button" class="mac-dd-btn" data-nav-go="/files"><span>Files & Assets</span></button>
              <button type="button" class="mac-dd-btn" data-nav-go="/apps"><span>Applications</span></button>
            </div>
          </div>

          <div class="mac-menu-item" data-menu="help">
            <button type="button" class="mac-menu-trigger" aria-haspopup="true" aria-expanded="false">Help</button>
            <div class="mac-dropdown" role="menu">
              <button type="button" class="mac-dd-btn" data-act="shortcuts"><span>Phím tắt bàn phím</span><span class="mac-dd-kbd">?</span></button>
              <button type="button" class="mac-dd-btn" data-act="about"><span>Trạng thái hệ thống</span></button>
            </div>
          </div>
        </nav>
      </div>

      <div class="mac-menu-center">
        <div class="mac-breadcrumb" id="macBreadcrumb">
          <span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>
        </div>
        <button type="button" class="mac-project-pill" id="macActiveProjPill" style="display:none;" title="Chuyển dự án đang làm việc"></button>
      </div>

      <div class="mac-menu-right">
        <button type="button" class="mac-search-pill" id="macSpotlightBtn" title="Tìm kiếm nhanh (${modKey}K)">
          ${svgIcon('search', 14, 2)}
          <span>Tìm kiếm…</span>
          <kbd>${modKey}K</kbd>
        </button>

        <div id="statusBadgeMount"></div>

        <button type="button" class="mac-icon-btn" id="macNotifBtn" title="Thông báo & Hoạt động" aria-label="Thông báo">
          ${svgIcon('bell', 16, 1.85)}
          <span class="mac-notif-dot" id="macNotifDot" style="display:none;"></span>
        </button>

        <button type="button" class="mac-icon-btn" id="macThemeBtn" title="Chuyển chế độ Sáng / Tối" aria-label="Đổi giao diện">
          ${svgIcon(globalStore.getState().theme === 'dark' ? 'sun' : 'moon', 16, 1.85)}
        </button>

        <button type="button" class="mac-icon-btn" id="macInspectorBtn" title="Ẩn / Hiện Inspector (${modKey}I)" aria-label="Inspector">
          ${svgIcon('inspector', 16, 1.85)}
        </button>

        <button type="button" class="mac-user-chip" id="macUserBtn" title="Tài khoản">
          <span class="mac-user-ava" id="macUserAva">?</span>
          <span class="mac-user-name" id="macUserName">Đăng nhập</span>
        </button>
      </div>
    </header>
  `;

  renderStatusBadge(containerEl.querySelector('#statusBadgeMount'));

  const closeMenus = () => {
    containerEl.querySelectorAll('.mac-menu-item.open').forEach((el) => {
      el.classList.remove('open');
      el.querySelector('button')?.setAttribute('aria-expanded', 'false');
    });
  };

  containerEl.querySelectorAll('.mac-menu-item').forEach((item) => {
    const trigger = item.querySelector(':scope > button');
    trigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasOpen = item.classList.contains('open');
      closeMenus();
      if (!wasOpen) {
        item.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });

  document.addEventListener('click', closeMenus);

  const runAction = async (act) => {
    closeMenus();
    if (act === 'spotlight') eventBus.emit('spotlight:open');
    else if (act === 'toggle-theme') globalStore.toggleTheme();
    else if (act === 'theme-light') globalStore.setTheme('light');
    else if (act === 'theme-dark') globalStore.setTheme('dark');
    else if (act === 'toggle-sidebar') globalStore.toggleSidebar();
    else if (act === 'toggle-inspector') globalStore.toggleInspector();
    else if (act === 'toggle-dock') globalStore.toggleDock();
    else if (act === 'account') router.navigate('/login');
    else if (act === 'open-files') router.navigate('/files');
    else if (act === 'open-apps') router.navigate('/apps');
    else if (act === 'new-chat') {
      await workspaceStore.createConversation({ project_id: globalStore.getState().activeProjectId });
      router.navigate('/chat');
    } else if (act === 'new-project') {
      router.navigate('/projects');
      setTimeout(() => eventBus.emit('projects:open-new'), 60);
    } else if (act === 'copy-url') {
      navigator.clipboard?.writeText(window.location.href).then(() => {
        eventBus.emit('toast:show', { message: 'Đã sao chép liên kết hiện tại', type: 'success' });
      }).catch(() => {});
    } else if (act === 'shortcuts') {
      eventBus.emit('shortcuts:open');
    } else if (act === 'about') {
      const h = globalStore.getState().systemHealth;
      eventBus.emit('toast:show', {
        message: `ZEROXAI by buitienthanhdev · Engine: ${h.status === 'ok' ? 'Sẵn sàng' : 'Đang kết nối'} (${(h.device || 'CPU').toUpperCase()})`,
        type: 'info',
        duration: 5000,
      });
    } else if (act === 'signout') {
      if (!authStore.user) return;
      await authStore.logout();
      await workspaceStore.loadAll();
      eventBus.emit('toast:show', { message: 'Đã đăng xuất', type: 'info' });
      router.navigate('/');
    }
  };

  containerEl.querySelectorAll('[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => runAction(btn.dataset.act));
  });
  containerEl.querySelectorAll('[data-nav-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenus();
      router.navigate(btn.dataset.navGo);
    });
  });

  containerEl.querySelector('#macMobMenuBtn')?.addEventListener('click', () => {
    globalStore.setMobileSidebar(!globalStore.getState().sidebarMobileOpen);
  });
  containerEl.querySelector('#macSpotlightBtn')?.addEventListener('click', () => eventBus.emit('spotlight:open'));
  containerEl.querySelector('#macNotifBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    eventBus.emit('notif:toggle');
  });
  containerEl.querySelector('#macThemeBtn')?.addEventListener('click', () => globalStore.toggleTheme());
  containerEl.querySelector('#macInspectorBtn')?.addEventListener('click', () => globalStore.toggleInspector());
  containerEl.querySelector('#macUserBtn')?.addEventListener('click', () => router.navigate('/login'));
  containerEl.querySelector('#macActiveProjPill')?.addEventListener('click', () => router.navigate('/projects'));

  const paintUser = (u) => {
    const ava = containerEl.querySelector('#macUserAva');
    const name = containerEl.querySelector('#macUserName');
    const signout = containerEl.querySelector('#menuSignoutBtn');
    if (u) {
      const label = u.name || u.email || 'User';
      ava.textContent = label.slice(0, 1).toUpperCase();
      name.textContent = u.status === 'active' ? label : 'Chờ duyệt';
      if (signout) signout.disabled = false;
    } else {
      ava.textContent = '?';
      name.textContent = 'Đăng nhập';
      if (signout) signout.disabled = true;
    }
  };

  const paintBreadcrumb = (route) => {
    const mod = moduleRegistry.getModuleByRoute(route);
    const bc = containerEl.querySelector('#macBreadcrumb');
    if (!bc) return;
    if (!mod || mod.id === 'catalog') {
      bc.innerHTML = '<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>HOME</b>';
    } else if (['chat', 'projects', 'files', 'apps'].includes(mod.id)) {
      bc.innerHTML = `<span>WORKSPACE</span><span class="mac-breadcrumb-sep">/</span><b>${esc(mod.name.toUpperCase())}</b>`;
    } else if (['login', 'admin'].includes(mod.id)) {
      bc.innerHTML = `<span>SYSTEM</span><span class="mac-breadcrumb-sep">/</span><b>${esc(mod.name)}</b>`;
    } else {
      bc.innerHTML = `<span>${esc((mod.category || 'APPLICATIONS').toUpperCase())}</span><span class="mac-breadcrumb-sep">/</span><b>${esc(mod.name)}</b>`;
    }
  };

  const paintProjectPill = () => {
    const pill = containerEl.querySelector('#macActiveProjPill');
    if (!pill) return;
    const pid = globalStore.getState().activeProjectId;
    const proj = workspaceStore.projects.find((p) => p.id === pid);
    if (proj) {
      pill.style.display = 'inline-flex';
      pill.innerHTML = `${svgIcon('projects', 12, 2)} <span>${esc(proj.name)}</span>`;
    } else {
      pill.style.display = 'none';
    }
  };

  const paintThemeBtn = (theme) => {
    const btn = containerEl.querySelector('#macThemeBtn');
    if (btn) btn.innerHTML = svgIcon(theme === 'dark' ? 'sun' : 'moon', 16, 1.85);
  };

  const paintInspectorBtn = (open) => {
    containerEl.querySelector('#macInspectorBtn')?.classList.toggle('active', !!open);
  };

  const paintNotifDot = () => {
    const unread = (globalStore.getState().notifications || []).some((n) => !n.read);
    const dot = containerEl.querySelector('#macNotifDot');
    if (dot) dot.style.display = unread ? '' : 'none';
  };

  eventBus.on('auth:changed', paintUser);
  eventBus.on('route:changed', paintBreadcrumb);
  eventBus.on('theme:changed', paintThemeBtn);
  eventBus.on('inspector:toggle', paintInspectorBtn);
  eventBus.on('notifications:changed', paintNotifDot);
  eventBus.on('project:active', paintProjectPill);
  eventBus.on('workspace:updated', paintProjectPill);

  paintUser(authStore.user);
  paintBreadcrumb(router.getCurrentRoute());
  paintInspectorBtn(globalStore.getState().inspectorOpen);
  paintNotifDot();
  paintProjectPill();
}

// Intercept internal <a data-link> clicks for SPA routing
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  router.navigate(a.dataset.link || a.getAttribute('href'));
});
