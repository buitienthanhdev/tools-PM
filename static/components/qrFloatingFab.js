/**
 * ZEROXAI — Global Floating QR Snip Button (FAB)
 * Đồng bộ hoàn toàn hệ thống giao diện macOS Light & Dark (theme.css).
 *   - Kéo thả tự do (nhớ vị trí trong localStorage.pm_qr_fab_pos)
 *   - Bấm 1 cái → chụp màn hình & mở khung cắt vùng (Snipping overlay) ngay trên trang hiện tại
 *   - Chuột phải → Quét vùng màn hình / Bật nút nổi Windows / Mở /qr-scanner / Ẩn nút
 */

import { eventBus } from '../stores/eventBus.js';
import { router } from '../js/router.js';
import { svgIcon } from './icons.js';

const API = '/api/qr-scanner';
const POS_KEY = 'pm_qr_fab_pos';
const HIDE_KEY = 'pm_qr_fab_hidden';
const AUTO_OPEN_KEY = 'pm_qr_auto_open';
const HIST_KEY = 'pm_qr_history_v1';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isHttpUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });

const CSS = `
.qrf-fab{position:fixed;z-index:9200;width:50px;height:50px;border-radius:var(--radius-full);border:1px solid var(--border-primary);background:var(--bg-dock);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);color:var(--accent-primary);box-shadow:var(--shadow-dock);display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;touch-action:none;transition:transform var(--transition-fast),background var(--transition-fast),border-color var(--transition-fast),box-shadow var(--transition-fast)}
.qrf-fab:hover{background:var(--bg-surface);border-color:var(--border-accent);transform:translateY(-1px) scale(1.04);box-shadow:var(--shadow-md),0 0 0 5px var(--accent-tint)}
.qrf-fab:active{transform:scale(.96)}
.qrf-fab.hidden{display:none!important}
.qrf-fab-tip{position:fixed;z-index:9201;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-sm);padding:6px 10px;font-size:12px;font-weight:500;white-space:nowrap;pointer-events:none;box-shadow:var(--shadow-md)}
.qrf-menu{position:fixed;z-index:9400;min-width:236px;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-md);padding:6px;box-shadow:var(--shadow-lg);display:flex;flex-direction:column;gap:2px}
.qrf-menu button{border:0;background:transparent;color:var(--text-primary);text-align:left;padding:8px 10px;border-radius:var(--radius-xs);font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;display:flex;align-items:center;gap:8px;transition:background var(--transition-fast),color var(--transition-fast)}
.qrf-menu button:hover{background:var(--bg-hover);color:var(--accent-primary)}
.qrf-menu button svg{flex:none;color:var(--text-secondary)}
.qrf-menu button:hover svg{color:var(--accent-primary)}
.qrf-menu hr{border:0;border-top:1px solid var(--border-subtle);margin:4px 6px}
.qrf-overlay{position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;cursor:crosshair;user-select:none;touch-action:none}
.qrf-overlay img{max-width:100vw;max-height:100vh;display:block;pointer-events:none}
.qrf-img-wrap{position:relative;line-height:0;overflow:hidden;border-radius:var(--radius-xs);box-shadow:var(--shadow-lg)}
.qrf-top-bar{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:9505;display:flex;align-items:center;gap:10px;background:var(--bg-glass);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-full);padding:6px 10px 6px 14px;font-size:12.5px;font-weight:500;box-shadow:var(--shadow-lg);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.qrf-top-bar button{border:1px solid var(--border-primary);background:var(--bg-surface);color:var(--text-primary);border-radius:var(--radius-full);padding:4px 11px;font:inherit;font-size:12px;font-weight:500;cursor:pointer;transition:all var(--transition-fast)}
.qrf-top-bar button:hover{border-color:var(--accent-primary);color:var(--accent-primary)}
.qrf-sel{position:absolute;border:2px solid var(--accent-primary);box-shadow:0 0 0 9999px rgba(0,0,0,.55);pointer-events:none;z-index:2}
.qrf-sel-dim{position:absolute;top:-24px;left:0;background:var(--bg-surface);color:var(--accent-primary);border:1px solid var(--border-accent);font-size:11px;font-weight:600;padding:2px 7px;border-radius:var(--radius-xs);white-space:nowrap;line-height:1.3;box-shadow:var(--shadow-xs)}
.qrf-modal-bg{position:fixed;inset:0;z-index:9600;background:rgba(0,0,0,.42);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
.qrf-modal{width:min(520px,100%);background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-lg);padding:20px;box-shadow:var(--shadow-lg);display:flex;flex-direction:column;gap:12px}
.qrf-mhead{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--border-subtle)}
.qrf-mhead strong{font-size:15px;font-weight:600}
.qrf-badge{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:var(--radius-full);background:var(--accent-tint);color:var(--accent-primary)}
.qrf-badge.ok{background:var(--status-success-tint);color:var(--status-success)}
.qrf-badge.warn{background:var(--status-warning-tint);color:var(--status-warning)}
.qrf-badge.bad{background:var(--status-error-tint);color:var(--status-error)}
.qrf-card{background:var(--bg-surface-secondary);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.qrf-url{font-family:var(--font-mono);font-size:12.5px;line-height:1.5;word-break:break-all;color:var(--text-primary);background:var(--bg-input);padding:8px 10px;border-radius:var(--radius-sm);border:1px solid var(--border-primary)}
.qrf-note{font-size:12px;line-height:1.45;padding:7px 10px;border-radius:var(--radius-sm);background:var(--status-warning-tint);color:var(--status-warning)}
.qrf-note.bad{background:var(--status-error-tint);color:var(--status-error)}
.qrf-note.ok{background:var(--status-success-tint);color:var(--status-success);font-weight:500}
.qrf-btns{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.qrf-auto{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-secondary);cursor:pointer}
.qrf-auto input{accent-color:var(--accent-primary);cursor:pointer}
`;

function loadPos() {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
    if (p && typeof p.left === 'number' && typeof p.top === 'number') return p;
  } catch { /* ignore */ }
  return null;
}
function savePos(left, top) {
  try { localStorage.setItem(POS_KEY, JSON.stringify({ left, top })); } catch { /* ignore */ }
}
function loadAutoOpen() {
  try { return localStorage.getItem(AUTO_OPEN_KEY) === '1'; } catch { return false; }
}
function saveAutoOpen(v) {
  try { localStorage.setItem(AUTO_OPEN_KEY, v ? '1' : '0'); } catch { /* ignore */ }
}
function pushHistory(items) {
  try {
    const cur = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    let hist = Array.isArray(cur) ? [...cur] : [];
    const now = new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    for (const item of items) {
      hist = hist.filter((h) => h.text !== item.text);
      hist.unshift({
        text: item.text,
        kind: item.kind,
        domain: item.domain || null,
        safe_url: isHttpUrl(item.safe_url) ? item.safe_url : null,
        at: now,
      });
    }
    localStorage.setItem(HIST_KEY, JSON.stringify(hist.slice(0, 20)));
  } catch { /* ignore */ }
}

function clamp(left, top, size = 50) {
  return {
    left: Math.max(8, Math.min(window.innerWidth - size - 8, left)),
    top: Math.max(8, Math.min(window.innerHeight - size - 8, top)),
  };
}

let fabEl = null;
let initialized = false;

export async function launchWindowsQrFab({ snip = false } = {}) {
  try {
    const res = await fetch(`${API}/launch-desktop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snip }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok && d.ok) {
      toast('Đã bật nút nổi QR trên màn hình Windows! (Phím tắt: Ctrl+Alt+Q)', 'success');
      return true;
    }
    if (res.status === 403) {
      toast(d.error || 'Đang thử mở ứng dụng desktop qua zeroxai-qr://…', 'warning');
      window.location.href = snip ? 'zeroxai-qr://snip' : 'zeroxai-qr://open';
      return false;
    }
    toast(d.error || `Lỗi mở app Windows (${res.status})`, 'error');
    return false;
  } catch (err) {
    toast('Không mở được nút nổi Windows: ' + err.message, 'error');
    return false;
  }
}

export function showQrFloatingFab() {
  try { localStorage.removeItem(HIDE_KEY); } catch { /* ignore */ }
  if (fabEl) fabEl.classList.remove('hidden');
}

function openResultModal(items, elapsedMs, onRescan) {
  document.querySelector('.qrf-modal-bg')?.remove();
  const safeUrls = items.map((x) => x.safe_url).filter(isHttpUrl);
  let autoOpenedUrl = null;
  if (loadAutoOpen() && safeUrls.length === 1) {
    window.open(safeUrls[0], '_blank', 'noopener,noreferrer');
    autoOpenedUrl = safeUrls[0];
  }
  if (items.length) pushHistory(items);

  const bg = document.createElement('div');
  bg.className = 'qrf-modal-bg';

  const cardsHtml = items.length
    ? items.slice(0, 4).map((it) => {
        const safeUrl = isHttpUrl(it.safe_url) ? it.safe_url : null;
        const sch = String(it.scheme || '').toUpperCase();
        let badges = '';
        if (it.domain) {
          badges += `<span class="qrf-badge">${svgIcon('worldview', 12, 2)} ${esc(it.domain)}</span>`;
          badges += `<span class="qrf-badge ${sch === 'HTTPS' ? 'ok' : 'warn'}">${esc(sch)}</span>`;
        } else if (it.kind === 'wifi') {
          badges += `<span class="qrf-badge">${svgIcon('activity', 12, 2)} Wi-Fi</span>`;
        } else if (it.kind === 'unsafe') {
          badges += `<span class="qrf-badge bad">${svgIcon('alert', 12, 2)} Giao thức bị chặn</span>`;
        } else {
          badges += `<span class="qrf-badge">${esc((it.kind || 'text').toUpperCase())}</span>`;
        }
        const body = it.kind === 'wifi' && it.parsed
          ? `<div class="qrf-url"><b>Wi-Fi:</b> ${esc(it.parsed.ssid)}<br><b>Bảo mật:</b> ${esc(it.parsed.security)}<br><b>Mật khẩu:</b> ${esc(it.parsed.password || '(không)')}</div>`
          : `<div class="qrf-url">${esc(it.text)}</div>`;
        const warn = it.warning
          ? `<div class="qrf-note ${it.kind === 'unsafe' ? 'bad' : ''}">${esc(it.warning)}</div>`
          : '';
        return `
          <div class="qrf-card">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">${badges}</div>
            ${body}
            ${warn}
            <div class="qrf-btns">
              ${safeUrl ? `<a class="btn btn-primary btn-sm" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${svgIcon('arrow', 13, 2)} Mở link ngay</a>` : ''}
              <button type="button" class="btn btn-secondary btn-sm" data-qrf-copy="${esc(it.text)}">${svgIcon('copy', 13, 2)} Sao chép</button>
            </div>
          </div>`;
      }).join('')
    : `<div class="qrf-card"><div style="font-size:13px;color:var(--text-secondary);line-height:1.55;">Không tìm thấy mã QR trong vùng vừa chọn. Hãy thử kéo rộng thêm viền trắng quanh mã QR rồi quét lại.</div></div>`;

  bg.innerHTML = `
    <div class="qrf-modal" role="dialog" aria-modal="true" aria-label="Kết quả quét mã QR">
      <div class="qrf-mhead">
        <strong>Kết quả quét QR</strong>
        <span class="qrf-badge ${items.length ? 'ok' : 'warn'}">${items.length ? `${items.length} mã · ${elapsedMs ?? 0}ms` : 'Chưa thấy QR'}</span>
      </div>
      ${autoOpenedUrl ? `<div class="qrf-note ok">Đã tự động mở liên kết: ${esc(autoOpenedUrl)}</div>` : ''}
      ${cardsHtml}
      <label class="qrf-auto">
        <input type="checkbox" id="qrf-auto-chk" ${loadAutoOpen() ? 'checked' : ''} />
        <span>Tự động mở link (<code>http/https</code>) ngay khi quét ra 1 URL</span>
      </label>
      <div class="qrf-btns" style="justify-content:space-between;padding-top:4px;border-top:1px solid var(--border-subtle);">
        <div class="qrf-btns">
          <button type="button" class="btn btn-secondary btn-sm" id="qrf-rescan">${svgIcon('refresh', 13, 2)} Quét vùng khác</button>
          <button type="button" class="btn btn-secondary btn-sm" id="qrf-open-page">Mở trang QR</button>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="qrf-close">Đóng (Esc)</button>
      </div>
    </div>`;

  document.body.appendChild(bg);
  const close = () => {
    document.removeEventListener('keydown', onKey);
    bg.remove();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
  bg.querySelector('#qrf-close')?.addEventListener('click', close);
  bg.querySelector('#qrf-rescan')?.addEventListener('click', () => { close(); onRescan?.(); });
  bg.querySelector('#qrf-open-page')?.addEventListener('click', () => { close(); router.navigate('/qr-scanner'); });
  bg.querySelector('#qrf-auto-chk')?.addEventListener('change', (e) => saveAutoOpen(!!e.target.checked));
  bg.querySelectorAll('[data-qrf-copy]').forEach((b) => {
    b.addEventListener('click', async () => {
      await navigator.clipboard.writeText(b.getAttribute('data-qrf-copy') || '').catch(() => {});
      toast('Đã sao chép nội dung QR!', 'success');
    });
  });
}

async function scanCrop(dataUrl, rect, onRescan) {
  try {
    const res = await fetch(`${API}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_base64: dataUrl, rect }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || !d.ok) throw new Error(d.error || `HTTP ${res.status}`);
    openResultModal(Array.isArray(d.items) ? d.items : [], d.elapsed_ms, onRescan);
  } catch (err) {
    toast('Lỗi quét QR: ' + err.message, 'error');
  }
}

function openSnipOverlay(dataUrl, imgW, imgH, onRescan) {
  document.querySelector('.qrf-overlay')?.remove();
  if (fabEl) fabEl.classList.add('hidden');

  const overlay = document.createElement('div');
  overlay.className = 'qrf-overlay';
  overlay.innerHTML = `
    <div class="qrf-top-bar">
      <span>Kéo chọn vùng chứa mã QR · ESC hủy</span>
      <button type="button" id="qrf-scan-all">Quét toàn ảnh</button>
      <button type="button" id="qrf-cancel">Hủy</button>
    </div>
    <div class="qrf-img-wrap" id="qrf-wrap">
      <img src="${dataUrl}" alt="Snipping QR" draggable="false" />
      <div class="qrf-sel" id="qrf-sel" style="display:none;"><span class="qrf-sel-dim" id="qrf-dim"></span></div>
    </div>`;
  document.body.appendChild(overlay);

  const wrap = overlay.querySelector('#qrf-wrap');
  const selEl = overlay.querySelector('#qrf-sel');
  const dimEl = overlay.querySelector('#qrf-dim');

  const cleanup = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
    let hidden = false;
    try { hidden = localStorage.getItem(HIDE_KEY) === '1'; } catch { /* ignore */ }
    if (fabEl && !hidden) fabEl.classList.remove('hidden');
  };
  const onKey = (e) => { if (e.key === 'Escape') cleanup(); };
  document.addEventListener('keydown', onKey);

  overlay.querySelector('#qrf-cancel')?.addEventListener('click', (e) => { e.stopPropagation(); cleanup(); });
  overlay.querySelector('#qrf-scan-all')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cleanup();
    scanCrop(dataUrl, null, onRescan);
  });

  let start = null;
  const relPos = (ev) => {
    const r = wrap.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(r.width, ev.clientX - r.left)),
      y: Math.max(0, Math.min(r.height, ev.clientY - r.top)),
      rw: r.width,
      rh: r.height,
    };
  };

  wrap.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    wrap.setPointerCapture(e.pointerId);
    start = relPos(e);
    selEl.style.display = 'block';
    selEl.style.left = `${start.x}px`;
    selEl.style.top = `${start.y}px`;
    selEl.style.width = '0px';
    selEl.style.height = '0px';
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!start) return;
    const cur = relPos(e);
    const lx = Math.min(start.x, cur.x);
    const ty = Math.min(start.y, cur.y);
    const w = Math.abs(cur.x - start.x);
    const h = Math.abs(cur.y - start.y);
    selEl.style.left = `${lx}px`;
    selEl.style.top = `${ty}px`;
    selEl.style.width = `${w}px`;
    selEl.style.height = `${h}px`;
    dimEl.textContent = `${Math.round((w / Math.max(1, cur.rw)) * imgW)} × ${Math.round((h / Math.max(1, cur.rh)) * imgH)} px`;
    dimEl.style.top = ty > 28 ? '-24px' : `${h + 4}px`;
  });
  wrap.addEventListener('pointerup', (e) => {
    if (!start) return;
    const end = relPos(e);
    const lx = Math.min(start.x, end.x);
    const ty = Math.min(start.y, end.y);
    const w = Math.abs(end.x - start.x);
    const h = Math.abs(end.y - start.y);
    start = null;
    if (w < 12 || h < 12 || !end.rw || !end.rh) {
      selEl.style.display = 'none';
      return;
    }
    const normRect = {
      x: Math.max(0, Math.min(1, lx / end.rw)),
      y: Math.max(0, Math.min(1, ty / end.rh)),
      w: Math.max(0.01, Math.min(1, w / end.rw)),
      h: Math.max(0.01, Math.min(1, h / end.rh)),
    };
    cleanup();
    scanCrop(dataUrl, normRect, onRescan);
  });
}

async function startGlobalSnip() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    toast('Trình duyệt không hỗ trợ chụp màn hình — chuyển sang /qr-scanner để dán Ctrl+V!', 'warning');
    router.navigate('/qr-scanner');
    return;
  }
  let stream = null;
  try {
    if (fabEl) fabEl.classList.add('hidden');
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { cursor: 'never' },
      audio: false,
    });
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) throw new Error('Không lấy được khung hình màn hình.');
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/png');
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
    openSnipOverlay(dataUrl, w, h, startGlobalSnip);
  } catch (err) {
    let hidden = false;
    try { hidden = localStorage.getItem(HIDE_KEY) === '1'; } catch { /* ignore */ }
    if (fabEl && !hidden) fabEl.classList.remove('hidden');
    if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') {
      toast('Không chụp được màn hình: ' + (err.message || err), 'error');
    }
  } finally {
    if (stream) stream.getTracks().forEach((t) => t.stop());
  }
}

export function initQrFloatingFab() {
  if (initialized) return;
  initialized = true;

  if (!document.getElementById('qrf-css')) {
    const st = document.createElement('style');
    st.id = 'qrf-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'qrf-fab';
  fab.setAttribute('aria-label', 'Quét mã QR bất kỳ đâu');
  fab.innerHTML = svgIcon('qr_scanner', 22, 1.95);

  let hidden = false;
  try { hidden = localStorage.getItem(HIDE_KEY) === '1'; } catch { /* ignore */ }
  if (hidden) fab.classList.add('hidden');

  const saved = loadPos();
  const initPos = saved
    ? clamp(saved.left, saved.top)
    : { left: Math.max(12, window.innerWidth - 74), top: Math.max(12, window.innerHeight - 134) };
  fab.style.left = `${initPos.left}px`;
  fab.style.top = `${initPos.top}px`;

  document.body.appendChild(fab);
  fabEl = fab;

  let tip = null;
  const hideTip = () => { if (tip) { tip.remove(); tip = null; } };
  fab.addEventListener('pointerenter', () => {
    if (tip || document.querySelector('.qrf-menu')) return;
    tip = document.createElement('div');
    tip.className = 'qrf-fab-tip';
    tip.textContent = 'Quét QR (bấm để cắt vùng · chuột phải: menu)';
    document.body.appendChild(tip);
    const r = fab.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(8, r.left - tr.width - 10)}px`;
    tip.style.top = `${Math.max(8, r.top + (r.height - tr.height) / 2)}px`;
  });
  fab.addEventListener('pointerleave', hideTip);

  let drag = null;
  fab.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    hideTip();
    drag = { sx: e.clientX, sy: e.clientY, ox: fab.offsetLeft, oy: fab.offsetTop, moved: false };
    fab.setPointerCapture(e.pointerId);
  });
  fab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
    if (drag.moved) {
      const p = clamp(drag.ox + dx, drag.oy + dy);
      fab.style.left = `${p.left}px`;
      fab.style.top = `${p.top}px`;
    }
  });
  fab.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    if (moved) {
      savePos(fab.offsetLeft, fab.offsetTop);
    } else if (e.button === 0) {
      startGlobalSnip();
    }
  });

  fab.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    hideTip();
    document.querySelector('.qrf-menu')?.remove();
    const menu = document.createElement('div');
    menu.className = 'qrf-menu';
    menu.innerHTML = `
      <button type="button" data-act="snip">${svgIcon('qr_scanner', 15, 1.9)} Quét vùng màn hình</button>
      <button type="button" data-act="win">${svgIcon('pin', 15, 1.9)} Bật nút nổi Windows</button>
      <button type="button" data-act="page">${svgIcon('arrow', 15, 1.9)} Mở trang QR Screen Snip</button>
      <hr>
      <button type="button" data-act="hide">${svgIcon('x', 15, 1.9)} Ẩn nút nổi (bật lại ở /qr-scanner)</button>`;
    document.body.appendChild(menu);
    const mr = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(window.innerWidth - mr.width - 8, e.clientX - mr.width))}px`;
    menu.style.top = `${Math.max(8, Math.min(window.innerHeight - mr.height - 8, e.clientY - mr.height))}px`;

    const closeMenu = () => {
      document.removeEventListener('click', closeMenu);
      menu.remove();
    };
    setTimeout(() => document.addEventListener('click', closeMenu), 0);

    menu.addEventListener('click', (ev) => {
      const act = ev.target.closest('button')?.dataset?.act;
      closeMenu();
      if (act === 'snip') startGlobalSnip();
      else if (act === 'win') launchWindowsQrFab({ snip: false });
      else if (act === 'page') router.navigate('/qr-scanner');
      else if (act === 'hide') {
        try { localStorage.setItem(HIDE_KEY, '1'); } catch { /* ignore */ }
        fab.classList.add('hidden');
        toast('Đã ẩn nút nổi QR. Bạn có thể bật lại trong trang /qr-scanner.', 'info');
      }
    });
  });

  window.addEventListener('resize', () => {
    const p = clamp(fab.offsetLeft, fab.offsetTop);
    fab.style.left = `${p.left}px`;
    fab.style.top = `${p.top}px`;
  });

  eventBus.on('qr-fab:show', showQrFloatingFab);
  eventBus.on('qr-fab:snip', startGlobalSnip);
}
