/* ============================================================
   SONXIT — Unified Notification & Activity Center
   Shows real background jobs & workspace notifications.
   ============================================================ */

import { globalStore } from '../stores/globalStore.js';
import { eventBus } from '../stores/eventBus.js';
import { router } from '../js/router.js';
import { jobTracker } from '../services/jobTracker.js';
import { svgIcon } from './icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function relTime(ts) {
  const s = Math.max(1, Math.floor((Date.now() - (ts || Date.now())) / 1000));
  if (s < 60) return `${s}s trước`;
  if (s < 3600) return `${Math.floor(s / 60)}p trước`;
  if (s < 86400) return `${Math.floor(s / 3600)}g trước`;
  return new Date(ts).toLocaleDateString('vi-VN');
}

export function initNotificationCenter(containerEl) {
  let open = false;

  const render = () => {
    const notifs = globalStore.getState().notifications || [];
    const activeJobs = Array.from(jobTracker.jobs.values()).filter((j) => j.status === 'processing' || j.status === 'queued');

    containerEl.innerHTML = `
      <div class="mac-notif-panel ${open ? 'open' : ''}" id="macNotifPanel" role="dialog" aria-label="Trung tâm thông báo">
        <div class="mac-notif-head">
          <span>Thông báo & Hoạt động</span>
          <div style="display:flex;gap:6px;">
            ${notifs.some((n) => !n.read) ? '<button type="button" class="btn btn-secondary btn-sm" id="notifMarkAll" style="padding:3px 8px;font-size:11.5px;">Đã đọc hết</button>' : ''}
            ${notifs.some((n) => n.read) ? '<button type="button" class="btn btn-secondary btn-sm" id="notifClearRead" style="padding:3px 8px;font-size:11.5px;">Xóa đã đọc</button>' : ''}
          </div>
        </div>
        <div class="mac-notif-list">
          ${activeJobs.map((j) => `
            <div class="mac-notif-item unread" data-notif-route="${esc(j.route || '/')}">
              <div style="display:flex;justify-content:space-between;font-weight:600;font-size:12.5px;">
                <span>Đang chạy: ${esc(j.title || j.module)}</span>
                <span style="color:var(--accent-primary);">${j.progress || 0}%</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${esc(j.message || 'Đang xử lý…')}</div>
            </div>`).join('')}

          ${notifs.length ? notifs.map((n) => `
            <div class="mac-notif-item ${n.read ? '' : 'unread'}" data-notif-id="${esc(n.id)}" data-notif-route="${esc(n.route || '')}" data-notif-conv="${esc(n.conv || '')}">
              <div style="display:flex;justify-content:space-between;gap:8px;font-weight:600;font-size:12.5px;">
                <span>${esc(n.title)}</span>
                <small style="color:var(--text-muted);font-weight:400;">${relTime(n.created_at)}</small>
              </div>
              ${n.body ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${esc(n.body)}</div>` : ''}
            </div>`).join('') : (!activeJobs.length ? `
              <div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                <div style="margin-bottom:6px;opacity:0.6;">${svgIcon('bell', 22, 1.6)}</div>
                Chưa có thông báo nào.
              </div>` : '')}
        </div>
      </div>
    `;

    containerEl.querySelector('#notifMarkAll')?.addEventListener('click', (e) => {
      e.stopPropagation();
      globalStore.markAllNotificationsRead();
    });
    containerEl.querySelector('#notifClearRead')?.addEventListener('click', (e) => {
      e.stopPropagation();
      globalStore.clearReadNotifications();
    });
    containerEl.querySelectorAll('.mac-notif-item').forEach((el) => {
      el.addEventListener('click', () => {
        if (el.dataset.notifId) globalStore.markNotificationRead(el.dataset.notifId);
        if (el.dataset.notifConv) sessionStorage.setItem('sonxit_open_conv', el.dataset.notifConv); // chatModule mở đúng hội thoại
        if (el.dataset.notifRoute) router.navigate(el.dataset.notifRoute);
        open = false;
        render();
      });
    });
  };

  eventBus.on('notif:toggle', () => {
    open = !open;
    render();
  });
  eventBus.on('notifications:changed', render);
  jobTracker.subscribe(render);

  document.addEventListener('click', (e) => {
    if (open && !containerEl.contains(e.target) && !e.target.closest('#macNotifBtn')) {
      open = false;
      render();
    }
  });

  render();
}
