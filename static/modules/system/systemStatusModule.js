/* ============================================================
   SONXIT — Tình trạng máy / System Monitor (route "/system-status")
   Task Manager view: CPU, RAM, GPU, VRAM, ordered active AI module queue
   (1, 2, 3, 4...), loaded models occupying VRAM/RAM, and recent calls.
   ============================================================ */

import { globalStore } from '../../stores/globalStore.js';
import { authStore } from '../../stores/authStore.js';
import { moduleRegistry } from '../../js/moduleRegistry.js';
import { router } from '../../js/router.js';
import { eventBus } from '../../stores/eventBus.js';
import { svgIcon } from '../../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtMB(mb) {
  if (mb == null) return '—';
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${Math.round(mb)} MB`;
}

function fmtUptime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}g ${m}p` : `${m}p ${s % 60}s`;
}

function barClass(pct) {
  if (pct >= 88) return 'crit';
  if (pct >= 70) return 'warn';
  return '';
}

export const systemStatusModule = {
  id: 'system',
  name: 'Tình trạng máy',
  route: '/system-status',
  icon: '📊',
  category: 'System',
  description: 'Theo dõi CPU, RAM, GPU, thứ tự module AI đang chạy (1, 2, 3, 4) và model đang chiếm tài nguyên',
  status: 'active',

  _timer: null,
  _data: null,

  async render(containerEl) {
    this.unmount(containerEl);
    this._data = globalStore.getState().systemMonitor;
    this._draw(containerEl);

    const poll = async () => {
      try {
        const r = await fetch('/api/system/monitor');
        if (r.status === 401 || r.status === 403) {
          // audit 2026-12-03 S-1: machine details are no longer public
          this._denied = r.status === 401 ? 'login' : 'admin';
          this._stop();
          this._draw(containerEl);
          return;
        }
        if (r.ok) {
          this._data = await r.json();
          globalStore.setSystemMonitor(this._data);
          if (this._data.restricted) {
            this._denied = 'admin';
            this._stop();
          }
          this._draw(containerEl);
        }
      } catch { /* ignore transient network error */ }
    };

    this._denied = null;
    await poll();
    if (!this._denied) this._timer = setInterval(() => { if (!document.hidden) poll(); }, 2500);
  },

  _stop() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  },

  _draw(containerEl) {
    if (this._denied) {
      const login = this._denied === 'login';
      containerEl.innerHTML = `
        <div class="sx-page-header"><div><h1>Tình trạng máy</h1>
          <p>Thông số máy chủ, model đang chạy và hàng đợi AI chỉ dành cho quản trị viên.</p></div></div>
        <div class="sx-card" style="padding:32px;text-align:center;color:var(--text-secondary);">
          ${login ? 'Đăng nhập bằng tài khoản quản trị để xem trang này.' : 'Tài khoản của bạn không có quyền xem trang này.'}
          ${login ? '<div style="margin-top:16px;"><button type="button" class="btn btn-primary" data-tm-go="/login">Đăng nhập</button></div>' : ''}
        </div>`;
      containerEl.querySelectorAll('[data-tm-go]').forEach((b) => { b.onclick = () => router.navigate(b.dataset.tmGo); });
      return;
    }
    const d = this._data;
    if (!d) {
      containerEl.innerHTML = `<div class="sx-card" style="padding:40px;text-align:center;color:var(--text-muted);">Đang đọc thông số hệ thống…</div>`;
      return;
    }

    const cpu = d.cpu || {};
    const ram = d.ram || {};
    const gpu = d.gpu || {};
    const active = d.active_modules || [];
    const models = d.models || [];
    const recent = d.recent_calls || [];

    const modName = (id) => moduleRegistry.getModuleById(id)?.name || id || 'Hệ thống';
    const modRoute = (id) => moduleRegistry.getModuleById(id)?.route || null;

    containerEl.innerHTML = `
      <div class="sx-page-header">
        <div>
          <h1>Tình trạng máy</h1>
          <p>Giám sát tài nguyên thời gian thực · Uptime ${fmtUptime(d.uptime_seconds)} · Tự làm mới mỗi 2.5 giây</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${authStore.isAdmin() ? `
            <button type="button" class="btn btn-secondary btn-sm" id="btnReleaseVram">
              ${svgIcon('refresh', 14, 2)} Giải phóng VRAM
            </button>` : ''}
        </div>
      </div>

      <section class="tm-grid" aria-label="Thông số phần cứng">
        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">CPU</span>
            <span class="tm-metric-val">${cpu.percent ?? 0}%</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${barClass(cpu.percent)}" style="width:${Math.min(100, cpu.percent || 0)}%"></div></div>
          <div class="tm-metric-sub">${cpu.cores_physical || '?'} nhân vật lý · ${cpu.cores_logical || '?'} luồng${cpu.freq_mhz ? ` · ${cpu.freq_mhz} MHz` : ''}</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">RAM</span>
            <span class="tm-metric-val">${ram.percent ?? 0}%</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${barClass(ram.percent)}" style="width:${Math.min(100, ram.percent || 0)}%"></div></div>
          <div class="tm-metric-sub">${fmtMB(ram.used_mb)} / ${fmtMB(ram.total_mb)} (trống ${fmtMB(ram.available_mb)})</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">GPU Compute</span>
            <span class="tm-metric-val">${gpu.available ? `${gpu.utilization_percent ?? 0}%` : 'N/A'}</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${barClass(gpu.utilization_percent)}" style="width:${Math.min(100, gpu.utilization_percent || 0)}%"></div></div>
          <div class="tm-metric-sub">${esc(gpu.name || 'Không có GPU')}${gpu.temperature_c != null ? ` · ${gpu.temperature_c}°C` : ''}${gpu.power_w != null ? ` · ${gpu.power_w}W` : ''}</div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">GPU VRAM</span>
            <span class="tm-metric-val">${gpu.available ? `${gpu.vram_percent ?? 0}%` : 'N/A'}</span>
          </div>
          <div class="tm-bar"><div class="tm-bar-fill ${barClass(gpu.vram_percent)}" style="width:${Math.min(100, gpu.vram_percent || 0)}%"></div></div>
          <div class="tm-metric-sub">${gpu.available ? `${fmtMB(gpu.vram_used_mb)} / ${fmtMB(gpu.vram_total_mb)}` : 'Chạy CPU'}</div>
        </div>
      </section>

      <section class="sx-card">
        <div class="sx-section-head">
          <h2>Thứ tự Module AI đang được gọi (${active.length})</h2>
          <span style="font-size:12px;color:var(--text-muted);">Hàng đợi điều phối GPU & tác vụ nền</span>
        </div>
        ${active.length ? `
          <div style="overflow-x:auto;">
            <table class="sx-files-table" style="border:none;">
              <thead>
                <tr>
                  <th style="width:64px;">Thứ tự</th>
                  <th>Module AI</th>
                  <th>Tác vụ</th>
                  <th>Trạng thái</th>
                  <th>Thời gian</th>
                  <th style="text-align:right;">Mở</th>
                </tr>
              </thead>
              <tbody>
                ${active.map((a) => {
                  const r = modRoute(a.module_id);
                  return `
                    <tr>
                      <td><span class="tm-order-pill">${a.order}</span></td>
                      <td style="font-weight:600;">${esc(modName(a.module_id))}</td>
                      <td style="color:var(--text-secondary);">${esc(a.task)}</td>
                      <td>
                        ${a.status === 'running'
                          ? `<span style="display:inline-flex;align-items:center;gap:6px;color:var(--accent-primary);font-weight:600;">Đang chạy <span class="mac-working-dots"><i></i><i></i><i></i></span></span>`
                          : `<span class="mac-nav-badge">Đang chờ</span>`}
                      </td>
                      <td style="color:var(--text-secondary);">${a.elapsed_s ? `${a.elapsed_s}s` : '—'}</td>
                      <td style="text-align:right;">
                        ${r ? `<button type="button" class="btn btn-secondary btn-sm" data-tm-go="${esc(r)}">Mở</button>` : '—'}
                      </td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>` : `
          <div style="padding:18px 8px;font-size:13px;color:var(--text-muted);">
            Hiện chưa có module AI nào đang chạy hoặc xếp hàng. Khi AI chủ hoặc người dùng gọi công cụ, thứ tự 1, 2, 3, 4 sẽ hiển thị trực tiếp tại đây.
          </div>`}
      </section>

      <section class="sx-card">
        <div class="sx-section-head">
          <h2>Model đang chiếm dụng tài nguyên (${models.length})</h2>
          <span style="font-size:12px;color:var(--text-muted);">Ollama VRAM · Whisper · GPU Families</span>
        </div>
        ${models.length ? `
          <div style="overflow-x:auto;">
            <table class="sx-files-table" style="border:none;">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Nhóm</th>
                  <th>Chiếm VRAM</th>
                  <th>Chiếm RAM</th>
                  <th>Tổng dung lượng</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                ${models.map((m) => `
                  <tr>
                    <td style="font-weight:600;font-family:var(--font-mono);font-size:12.5px;">${esc(m.name)}</td>
                    <td><span class="mac-nav-badge">${esc(m.family)}</span></td>
                    <td style="font-weight:600;color:var(--accent-primary);">${fmtMB(m.vram_mb)}</td>
                    <td style="color:var(--text-secondary);">${fmtMB(m.ram_mb)}</td>
                    <td style="color:var(--text-secondary);">${fmtMB(m.size_mb)}</td>
                    <td>${esc(m.status)}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>` : `
          <div style="padding:18px 8px;font-size:13px;color:var(--text-muted);">
            Chưa có model AI nào đang chiếm VRAM. VRAM đang ở trạng thái nhàn rỗi.
          </div>`}
      </section>

      ${recent.length ? `
        <section class="sx-card">
          <div class="sx-section-head">
            <h2>Lịch sử gọi gần đây</h2>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${recent.map((h, i) => `
              <div class="sx-list-row" style="cursor:default;">
                <span><span class="tm-order-pill" style="margin-right:8px;">${i + 1}</span><b>${esc(h.owner)}</b> <span class="mac-nav-badge" style="margin-left:6px;">${esc(h.family)}</span></span>
                <small>${h.duration_s}s</small>
              </div>`).join('')}
          </div>
        </section>` : ''}
    `;

    containerEl.querySelectorAll('[data-tm-go]').forEach((b) => {
      b.onclick = () => router.navigate(b.dataset.tmGo);
    });

    containerEl.querySelector('#btnReleaseVram')?.addEventListener('click', async () => {
      try {
        const r = await fetch('/api/gpu/release', { method: 'POST' });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'Không thể giải phóng VRAM');
        eventBus.emit('toast:show', { message: 'Đã giải phóng VRAM thành công', type: 'success' });
      } catch (e) {
        eventBus.emit('toast:show', { message: e.message, type: 'error' });
      }
    });
  },

  unmount(containerEl) {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    if (containerEl) containerEl.innerHTML = '';
  },
};
