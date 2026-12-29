/* Admin tắt GPU → chức năng không chạy được bằng CPU bị mờ và không bấm được.
   - Cả công cụ: mọi nút dẫn tới trang của nó (thanh bên, dock, trang chủ, Applications…) theo địa chỉ, và router không mở trang.
   - Một nút trong trang: gắn data-gpu="voxcpm|video|esrgan|llm". */

import { moduleRegistry } from './moduleRegistry.js';
import { eventBus } from '../stores/eventBus.js';

export const GPU_OFF_TEXT = 'Quản trị viên đã tắt GPU nên chức năng này tạm ngưng.';
const ROUTE_ATTRS = ['data-route', 'data-dock-route', 'data-cap-route', 'data-go', 'data-open', 'data-open-tool', 'data-nav-go', 'data-tm-go', 'data-insp-nav', 'data-link'];
const LINKS = ROUTE_ATTRS.map((a) => `[${a}]`).join(',');

let state = { enabled: true, off: [], off_modules: [] };
const styleEl = document.head.appendChild(document.createElement('style'));

export const gpuOffModule = (id) => state.off_modules.includes(id);

/** Gọi lại khi vừa đăng ký thêm module: địa chỉ của module chỉ biết sau khi đăng ký. */
export function paintGpuState() {
  const routes = state.off_modules.map((id) => moduleRegistry.getModuleById(id)?.route).filter(Boolean);
  const sel = [...routes.flatMap((r) => ROUTE_ATTRS.map((a) => `[${a}="${r}"]`)), ...state.off.map((f) => `[data-gpu="${f}"]`)];
  styleEl.textContent = sel.length ? `${sel.join(',')}{opacity:.4!important;filter:grayscale(1);cursor:not-allowed!important}` : '';
}

export function setGpuState(next) {
  if (!next || JSON.stringify(next) === JSON.stringify(state)) return;
  state = next;
  paintGpuState();
  eventBus.emit('gpu:changed', state);
}

function blocked(target) {
  const part = target.closest?.('[data-gpu]');
  if (part && state.off.includes(part.dataset.gpu)) return true;
  const link = target.closest?.(LINKS);
  return !!link && ROUTE_ATTRS.some((a) => {
    const route = link.getAttribute(a);
    return route?.startsWith('/') && state.off_modules.some((id) => moduleRegistry.getModuleById(id)?.route === route);
  });
}

// Bắt ở pha capture nên chặn cả chuột, cảm ứng và phím Enter/Space, kể cả nút được vẽ lại sau đó.
for (const type of ['click', 'submit']) {
  document.addEventListener(type, (e) => {
    if (!state.off.length || !blocked(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    eventBus.emit('toast:show', { message: GPU_OFF_TEXT, type: 'warning' });
  }, true);
}
