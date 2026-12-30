/* Trạng thái đăng nhập + tiện ích gọi API tài khoản. */

import { eventBus } from './eventBus.js';
import { setGpuState } from '../js/gpuSwitch.js';

async function api(path, body, method = 'POST') {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { code: data.code, status: res.status });
  return data;
}

class AuthStore {
  constructor() {
    this.user = null;
    this.loaded = false;
    this.modules = [];
    this.needsAdminSetup = false;
    this.features = {};
    this.loginRequired = true;
  }

  async refresh() {
    try {
      const res = await fetch('/api/auth/me');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      this.user = d.user;
      this.modules = d.modules || [];
      this.needsAdminSetup = !!d.needs_admin_setup;
      this.features = d.features || {};
      this.signedIn = !!d.signed_in;
      this.realAdmin = !!d.is_admin;
      this.loginRequired = d.login_required !== false;
      setGpuState(d.gpu);
    } catch {
      // Mất mạng hoặc máy chủ đang khởi động lại không phải là đăng xuất: giữ trạng thái đang có
    }
    this.loaded = true;
    eventBus.emit('auth:changed', this.user);
    return this.user;
  }

  /** Chưa đăng nhập admin → chỉ xem được trang đăng nhập và Screen Translator. */
  locked() { return this.loginRequired && !this.realAdmin; }
  isActive() { return true; }
  isAdmin() { return true; }
  can(_moduleId) { return true; }

  async login(email, password) {
    const d = await api('/api/auth/login', { email, password });
    this.user = d.user; eventBus.emit('auth:changed', this.user); return d.user;
  }

  async register(payload) {
    const d = await api('/api/auth/register', payload);
    this.user = d.user; eventBus.emit('auth:changed', this.user); return d.user;
  }

  async logout() {
    await api('/api/auth/logout', {});
    this.user = null; this.signedIn = false; this.realAdmin = false; eventBus.emit('auth:changed', null);
  }

  changePassword(old_password, new_password) { return api('/api/auth/password', { old_password, new_password }); }
  adminUsers() { return api('/api/admin/users', null, 'GET'); }
  adminUpdate(email, patch) { return api(`/api/admin/users/${encodeURIComponent(email)}`, patch); }
  adminDelete(email) { return api(`/api/admin/users/${encodeURIComponent(email)}`, null, 'DELETE'); }
}

export const authStore = new AuthStore();
window.authStore = authStore;

// Chưa đăng nhập thì không gửi API dịch vụ lên máy chủ; đang dùng mà bị 401 (hết phiên) → làm mới trạng thái và hiện trang đăng nhập.
// Đồng thời theo dõi các request POST đang chạy để hiện 3 chấm động tức thì trên thanh bên.
const _MODULE_API_PREFIXES = [
  ['/api/ai/', 'ai_hub'],
  ['/api/transcribe', 'whisper'],
  ['/api/voxcpm', 'voxcpm'],
  ['/api/image/', 'image'],
  ['/api/genreport', 'genreport'],
  ['/api/legal/', 'legal'],
  ['/api/cv/', 'reviewingcv'],
  ['/api/accounting/', 'accounting'],
  ['/api/video/', 'video'],
  ['/api/trading/', 'trading'],
  ['/api/worldview/', 'worldview'],
  ['/api/webdesigner/', 'webdesigner'],
  ['/api/workspace/conversations/', 'chat'],
];

function _detectModuleFromRequest(url, init) {
  const method = String((init && init.method) || 'GET').toUpperCase();
  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') return null;
  if (!url.startsWith('/api/')) return null;
  for (const [prefix, modId] of _MODULE_API_PREFIXES) {
    if (url.startsWith(prefix)) return modId;
  }
  return null;
}

// Đăng nhập ở một tab là đủ: tab khác đang bị khoá sẽ tự mở khi quay lại
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !authStore.loaded || !authStore.locked()) return;
  await authStore.refresh();
  if (!authStore.locked()) location.reload();
});

const _OPEN_API = /^\/api\/(auth\/|health|ping|track\/|screen-translator\/)/;
const _fetch = window.fetch.bind(window);
window.fetch = async (...args) => {
  const url = String(typeof args[0] === 'string' ? args[0] : args[0]?.url || '');
  const service = url.startsWith('/api/') && !_OPEN_API.test(url);
  if (service && authStore.loaded && authStore.locked()) {
    return new Response(JSON.stringify({ error: 'Cần đăng nhập tài khoản admin', code: 'login_required' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  }
  const modId = _detectModuleFromRequest(url, args[1]);
  if (modId && window.globalStore?.beginModuleWork) window.globalStore.beginModuleWork(modId);
  try {
    const res = await _fetch(...args);
    if (service && res.status === 401 && authStore.realAdmin) {
      authStore.refresh().then(() => { if (authStore.locked()) window.router?.handleRouteResolution(location.pathname); });
    }
    if (service && res.status === 503) {
      res.clone().json().then((d) => { if (d.code === 'gpu_off') authStore.refresh(); }, () => {});
    }
    return res;
  } finally {
    if (modId && window.globalStore?.endModuleWork) window.globalStore.endModuleWork(modId);
  }
};
