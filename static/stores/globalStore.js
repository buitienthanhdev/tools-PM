/* ============================================================
   SONXIT — Global Application Store
   Persists macOS shell preferences: theme (default light),
   sidebar, inspector, dock, favorites, recent routes, notifications.
   ============================================================ */

import { eventBus } from './eventBus.js';

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

class GlobalStore {
  constructor() {
    const savedTheme = localStorage.getItem('sonxit_theme');
    const theme = savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : 'light';

    this.state = {
      theme,
      activeRoute: '/',
      activeModule: null,
      systemHealth: {
        status: 'connecting',
        device: 'CPU',
        cuda: false,
      },
      sidebarCollapsed: localStorage.getItem('sonxit_sidebar_collapsed') === 'true',
      sidebarMobileOpen: false,
      inspectorOpen: localStorage.getItem('sonxit_inspector_open') === 'true',
      dockVisible: localStorage.getItem('sonxit_dock_visible') !== 'false',
      favorites: loadJSON('sonxit_favorites', ['image', 'genreport', 'legal', 'whisper']),
      recentRoutes: loadJSON('sonxit_recent_routes', []),
      activeProjectId: localStorage.getItem('sonxit_active_project') || null,
      inspectorContext: null,
      notifications: loadJSON('sonxit_notifications', []),
      activeWorkingModules: [],
      inFlightModules: {},
      systemMonitor: null,
    };

    document.documentElement.setAttribute('data-theme', this.state.theme);
  }

  getState() {
    return this.state;
  }

  setTheme(theme) {
    if (theme !== 'light' && theme !== 'dark') return;
    this.state.theme = theme;
    localStorage.setItem('sonxit_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    eventBus.emit('theme:changed', theme);
  }

  toggleTheme() {
    this.setTheme(this.state.theme === 'dark' ? 'light' : 'dark');
  }

  toggleSidebar(force) {
    this.state.sidebarCollapsed = typeof force === 'boolean' ? force : !this.state.sidebarCollapsed;
    localStorage.setItem('sonxit_sidebar_collapsed', String(this.state.sidebarCollapsed));
    eventBus.emit('sidebar:toggle', this.state.sidebarCollapsed);
  }

  setMobileSidebar(open) {
    this.state.sidebarMobileOpen = !!open;
    eventBus.emit('sidebar:mobile', this.state.sidebarMobileOpen);
  }

  toggleInspector(force) {
    this.state.inspectorOpen = typeof force === 'boolean' ? force : !this.state.inspectorOpen;
    localStorage.setItem('sonxit_inspector_open', String(this.state.inspectorOpen));
    eventBus.emit('inspector:toggle', this.state.inspectorOpen);
  }

  toggleDock(force) {
    this.state.dockVisible = typeof force === 'boolean' ? force : !this.state.dockVisible;
    localStorage.setItem('sonxit_dock_visible', String(this.state.dockVisible));
    eventBus.emit('dock:toggle', this.state.dockVisible);
  }

  setInspectorContext(ctx) {
    this.state.inspectorContext = ctx;
    eventBus.emit('inspector:context', ctx);
  }

  setActiveProject(projectId) {
    this.state.activeProjectId = projectId || null;
    if (projectId) localStorage.setItem('sonxit_active_project', projectId);
    else localStorage.removeItem('sonxit_active_project');
    eventBus.emit('project:active', this.state.activeProjectId);
  }

  toggleFavorite(moduleId) {
    const idx = this.state.favorites.indexOf(moduleId);
    if (idx >= 0) this.state.favorites.splice(idx, 1);
    else this.state.favorites.unshift(moduleId);
    localStorage.setItem('sonxit_favorites', JSON.stringify(this.state.favorites.slice(0, 10)));
    eventBus.emit('favorites:changed', this.state.favorites);
  }

  isFavorite(moduleId) {
    return this.state.favorites.includes(moduleId);
  }

  recordRecentRoute(route, moduleId) {
    if (!moduleId || ['catalog', 'login', 'admin', 'chat', 'projects', 'files', 'apps'].includes(moduleId)) return;
    const list = this.state.recentRoutes.filter((r) => r.id !== moduleId);
    list.unshift({ id: moduleId, route, at: Date.now() });
    this.state.recentRoutes = list.slice(0, 6);
    localStorage.setItem('sonxit_recent_routes', JSON.stringify(this.state.recentRoutes));
    eventBus.emit('recent:changed', this.state.recentRoutes);
  }

  addNotification({ title, body = '', type = 'info', route = null, conv = null }) {
    const item = {
      id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title,
      body,
      type,
      route,
      conv, // id cuộc trò chuyện để mở thẳng khi bấm (thông báo từ máy chủ)
      read: false,
      created_at: Date.now(),
    };
    this.state.notifications = [item, ...this.state.notifications].slice(0, 40);
    localStorage.setItem('sonxit_notifications', JSON.stringify(this.state.notifications));
    eventBus.emit('notifications:changed', this.state.notifications);
    return item;
  }

  markNotificationRead(id) {
    this.state.notifications = this.state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    localStorage.setItem('sonxit_notifications', JSON.stringify(this.state.notifications));
    eventBus.emit('notifications:changed', this.state.notifications);
  }

  markAllNotificationsRead() {
    this.state.notifications = this.state.notifications.map((n) => ({ ...n, read: true }));
    localStorage.setItem('sonxit_notifications', JSON.stringify(this.state.notifications));
    eventBus.emit('notifications:changed', this.state.notifications);
  }

  clearReadNotifications() {
    this.state.notifications = this.state.notifications.filter((n) => !n.read);
    localStorage.setItem('sonxit_notifications', JSON.stringify(this.state.notifications));
    eventBus.emit('notifications:changed', this.state.notifications);
  }

  setSystemHealth(health) {
    this.state.systemHealth = { ...this.state.systemHealth, ...health };
    eventBus.emit('health:updated', this.state.systemHealth);
  }

  setSystemMonitor(data) {
    this.state.systemMonitor = data;
    const prev = JSON.stringify(this.getWorkingModuleIds());
    const nextIds = Array.isArray(data?.active_module_ids) ? data.active_module_ids : [];
    this.state.activeWorkingModules = nextIds;
    eventBus.emit('monitor:updated', data);
    if (prev !== JSON.stringify(this.getWorkingModuleIds())) {
      eventBus.emit('working:changed', this.getWorkingModuleIds());
    }
  }

  beginModuleWork(moduleId) {
    if (!moduleId) return;
    const cur = this.state.inFlightModules[moduleId] || 0;
    this.state.inFlightModules[moduleId] = cur + 1;
    if (cur === 0) eventBus.emit('working:changed', this.getWorkingModuleIds());
  }

  endModuleWork(moduleId) {
    if (!moduleId) return;
    const cur = this.state.inFlightModules[moduleId] || 0;
    if (cur <= 1) delete this.state.inFlightModules[moduleId];
    else this.state.inFlightModules[moduleId] = cur - 1;
    if (cur <= 1) eventBus.emit('working:changed', this.getWorkingModuleIds());
  }

  getWorkingModuleIds() {
    const set = new Set(this.state.activeWorkingModules || []);
    for (const [id, cnt] of Object.entries(this.state.inFlightModules || {})) {
      if (cnt > 0) set.add(id);
    }
    return Array.from(set);
  }

  setActiveRoute(routePath, moduleObj = null) {
    this.state.activeRoute = routePath;
    if (moduleObj) {
      this.state.activeModule = moduleObj;
      this.recordRecentRoute(routePath, moduleObj.id);
    }
    this.state.sidebarMobileOpen = false;
    eventBus.emit('sidebar:mobile', false);
    eventBus.emit('route:changed', routePath);
  }
}

export const globalStore = new GlobalStore();
window.globalStore = globalStore;
