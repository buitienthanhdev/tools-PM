/* ============================================================
   MonaliMeow AI Platform — Client SPA Router
   ============================================================ */

import { moduleRegistry } from './moduleRegistry.js';
import { globalStore } from '../stores/globalStore.js';
import { tracker } from '../services/tracker.js';

const DEFAULT_TITLE = 'ZEROXAI — AI Workspace by buitienthanhdev';

// Shown for an address no module owns (the server answers the same address with HTTP 404 + noindex)
const NOT_FOUND = {
  id: 'notfound',
  name: 'Không tìm thấy trang',
  route: '/',
  render(el) {
    el.innerHTML = `
      <div class="panel-card" style="text-align:center; padding:3rem; max-width:560px; margin:3rem auto;">
        <h1 style="font-size:1.6rem;">Không tìm thấy trang</h1>
        <p style="color:var(--text-dim); margin-top:0.5rem;">Địa chỉ này không tồn tại hoặc đã được đổi.</p>
        <button type="button" class="btn btn-primary" style="margin-top:1.5rem;" data-nf-home>Về trang chủ</button>
      </div>`;
    el.querySelector('[data-nf-home]').onclick = () => window.router.navigate('/');
  },
};

class Router {
  constructor() {
    this.currentModule = null;
    this.workspaceEl = null;

    window.addEventListener('popstate', () => {
      this.handleRouteResolution(window.location.pathname);
    });
  }

  init(workspaceViewportEl) {
    this.workspaceEl = workspaceViewportEl;
    this.handleRouteResolution(window.location.pathname);
  }

  getCurrentRoute() {
    return window.location.pathname;
  }

  navigate(targetPath, pushHistory = true) {
    if (!targetPath) targetPath = '/';

    if (pushHistory && window.location.pathname !== targetPath) {
      history.pushState({ route: targetPath }, '', targetPath);
    }

    this.handleRouteResolution(targetPath);
  }

  handleRouteResolution(path) {
    let moduleObj = moduleRegistry.getModuleByRoute(path);

    if (!moduleObj && moduleRegistry.getModuleById('catalog')) {
      // audit 2026-12-03 E-2: an unknown address used to show the home page as if it existed (the server now
      // answers it with 404 too)
      console.warn(`[Router] No module found for route '${path}'.`);
      moduleObj = NOT_FOUND;
    } else if (!moduleObj) {
      moduleObj = moduleRegistry.getAllModules()[0];
    }

    if (!moduleObj) {
      console.error('[Router] Critical: No modules registered in registry.');
      if (this.workspaceEl) {
        this.workspaceEl.innerHTML = `
          <div class="panel-card" style="padding:3rem; text-align:center;">
            <h2>⚠️ Hệ thống đang khởi tạo</h2>
            <p style="color:var(--text-dim); margin-top:0.5rem;">Chưa tìm thấy module. Vui lòng tải lại trang.</p>
          </div>
        `;
      }
      return;
    }

    // 100% Open Access: mọi trang và công cụ đều mở thẳng không cần đăng nhập.
    // Đường dẫn /login cũ chuyển thẳng sang trang hướng dẫn kết nối AI & Bot (/ai-hub).
    if (String(path || '').toLowerCase() === '/login') {
      const aiHub = moduleRegistry.getModuleById('ai_hub');
      if (aiHub) {
        history.replaceState({ route: '/ai-hub' }, '', '/ai-hub');
        moduleObj = aiHub;
      }
    }

    // Unmount previous active module if any
    if (this.currentModule && this.currentModule.unmount && this.workspaceEl) {
      try {
        this.currentModule.unmount(this.workspaceEl);
      } catch (err) {
        console.error(`[Router] Error unmounting module '${this.currentModule.name}':`, err);
      }
    }

    // Mount new target module
    this.currentModule = moduleObj;
    globalStore.setActiveRoute(moduleObj.route, moduleObj);

    // audit 2026-12-03 E-4: one <title> for every page; each route now names itself, and the canonical URL follows
    document.title = moduleObj.id === 'catalog' ? DEFAULT_TITLE : `${moduleObj.name} — ZEROXAI`;
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', `${location.origin}${moduleObj.id === 'notfound' ? '/' : moduleObj.route}`);

    tracker.page(window.location.pathname);

    if (this.workspaceEl) {
      this.workspaceEl.scrollTop = 0;
      const fail = (err) => {
        if (this.currentModule !== moduleObj) return;
        console.error(`[Router] Error rendering module '${moduleObj.name}':`, err);
        this.workspaceEl.innerHTML = `
          <div class="panel-card" style="text-align:center; padding:3rem;">
            <h2>❌ Lỗi Tải Module</h2>
            <p style="color:var(--rose); margin-top:0.5rem;">${err.message}</p>
            <button class="btn btn-primary" style="margin-top:1.5rem;" onclick="window.router.navigate('/')">Về Trang Chủ</button>
          </div>
        `;
      };
      try {
        Promise.resolve(moduleObj.render(this.workspaceEl)).catch(fail);
      } catch (err) {
        fail(err);
      }
    }
  }
}

export const router = new Router();
window.router = router;
