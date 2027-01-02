/**
 * ZEROXAI — QR Screen Snip (route /qr-scanner)
 * Đồng bộ hệ thống giao diện macOS Light & Dark (theme.css + module.css).
 */

import { pageHero, panelHead, svgIcon } from '../../components/pageHero.js';
import { eventBus } from '../../stores/eventBus.js';
import { workspaceStore } from '../../stores/workspaceStore.js';
import { router } from '../../js/router.js';
import { launchWindowsQrFab, showQrFloatingFab } from '../../components/qrFloatingFab.js';

const API = '/api/qr-scanner';
const AUTO_OPEN_KEY = 'pm_qr_auto_open';
const HIST_KEY = 'pm_qr_history_v1';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isHttpUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });

const CSS = `
.qr-launch{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.qr-fab-badge{width:46px;height:46px;border-radius:var(--radius-full);background:var(--accent-tint);color:var(--accent-primary);border:1px solid var(--border-accent);display:grid;place-items:center;flex:none}
.qr-launch-info{flex:1;min-width:240px}
.qr-launch-info strong{display:block;font-size:15px;font-weight:600;color:var(--text-primary)}
.qr-launch-info span{display:block;margin-top:3px;font-size:13px;color:var(--text-secondary);line-height:1.5}
.qr-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(320px,1fr);gap:16px;align-items:start}
@media(max-width:1100px){.qr-grid{grid-template-columns:1fr}}
.qr-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.qr-stage-wrap{display:flex;flex-direction:column;gap:8px;align-items:center}
.qr-stage{position:relative;display:inline-block;max-width:100%;user-select:none;touch-action:none;cursor:crosshair;line-height:0;border-radius:var(--radius-sm);overflow:hidden;border:1px solid var(--border-primary);background:var(--bg-surface-secondary)}
.qr-stage img{display:block;max-width:100%;max-height:62vh;pointer-events:none}
.qr-sel{position:absolute;border:2px solid var(--accent-primary);box-shadow:0 0 0 9999px rgba(0,0,0,.48);pointer-events:none;z-index:3}
.qr-sel-dim{position:absolute;top:-24px;left:0;background:var(--bg-surface);color:var(--accent-primary);border:1px solid var(--border-accent);font-size:11px;font-weight:600;padding:2px 7px;border-radius:var(--radius-xs);white-space:nowrap;line-height:1.3;box-shadow:var(--shadow-xs)}
.qr-bbox{position:absolute;border:2.5px solid var(--status-success);background:var(--status-success-tint);border-radius:4px;z-index:2;transition:transform var(--transition-fast);cursor:pointer}
.qr-bbox:hover{transform:scale(1.02)}
.qr-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border-radius:var(--radius-sm);border:1px solid var(--border-subtle);background:var(--bg-surface-secondary);font-size:13px;color:var(--text-primary);cursor:pointer;margin-bottom:14px}
.qr-toggle code{font-family:var(--font-mono);font-size:12px;color:var(--accent-primary)}
.qr-toggle input{width:16px;height:16px;accent-color:var(--accent-primary);cursor:pointer;flex:none}
.qr-cards{display:flex;flex-direction:column;gap:10px}
.qr-card{border:1px solid var(--border-primary);border-radius:var(--radius-md);padding:13px 14px;background:var(--bg-surface-secondary);display:flex;flex-direction:column;gap:8px}
.qr-card.primary{border-color:var(--border-accent);background:var(--bg-surface);box-shadow:var(--shadow-xs)}
.qr-badges{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.qr-pill{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:var(--radius-full);background:var(--accent-tint);color:var(--accent-primary)}
.qr-pill.ok{background:var(--status-success-tint);color:var(--status-success)}
.qr-pill.warn{background:var(--status-warning-tint);color:var(--status-warning)}
.qr-pill.bad{background:var(--status-error-tint);color:var(--status-error)}
.qr-url{font-family:var(--font-mono);font-size:12.5px;line-height:1.5;word-break:break-all;color:var(--text-primary);background:var(--bg-input);padding:8px 10px;border-radius:var(--radius-sm);border:1px solid var(--border-primary)}
.qr-warn-box{font-size:12px;line-height:1.45;padding:7px 10px;border-radius:var(--radius-sm);background:var(--status-warning-tint);color:var(--status-warning)}
.qr-warn-box.bad{background:var(--status-error-tint);color:var(--status-error)}
.qr-auto-banner{font-size:12.5px;font-weight:500;padding:8px 12px;border-radius:var(--radius-sm);background:var(--status-success-tint);color:var(--status-success);margin-bottom:10px}
.qr-actions{display:flex;gap:7px;flex-wrap:wrap}
.qr-hist-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:18px;padding-top:14px;border-top:1px solid var(--border-subtle)}
.qr-hist{display:flex;flex-direction:column;gap:6px;max-height:240px;overflow:auto;margin-top:10px}
.qr-hist-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:var(--radius-sm);border:1px solid var(--border-subtle);background:var(--bg-surface-secondary);font-size:12.5px}
.qr-hist-txt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-primary)}
.qr-hist-item small{color:var(--text-muted);display:block;font-size:11px;margin-top:1px}
.qr-muted{font-size:12.5px;color:var(--text-secondary)}
`;

function loadAutoOpen() {
  try { return localStorage.getItem(AUTO_OPEN_KEY) === '1'; } catch { return false; }
}
function saveAutoOpen(v) {
  try { localStorage.setItem(AUTO_OPEN_KEY, v ? '1' : '0'); } catch { /* ignore */ }
}
function loadHistory() {
  try {
    const arr = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function saveHistory(arr) {
  try { localStorage.setItem(HIST_KEY, JSON.stringify(arr.slice(0, 20))); } catch { /* ignore */ }
}

export const qrScannerModule = {
  id: 'qr_scanner',
  name: 'QR Screen Snip',
  route: '/qr-scanner',
  icon: '📷',
  category: 'Ảnh',
  description: 'Chụp hoặc kéo chọn một vùng màn hình như Snipping Tool để quét mã QR, xem trước link an toàn và mở ngay (kèm app Windows Ctrl+Alt+Q).',
  status: 'active',

  _s: null,

  render(el) {
    this.unmount(el);
    if (!document.getElementById('qr-snip-css')) {
      const st = document.createElement('style');
      st.id = 'qr-snip-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    const s = (this._s = {
      el,
      imgDataUrl: null,
      imgW: 0,
      imgH: 0,
      selRect: null,
      lastScanRect: null,
      results: [],
      elapsedMs: null,
      busy: false,
      autoOpenedUrl: null,
      autoOpen: loadAutoOpen(),
      history: loadHistory(),
      statusMsg: '',
    });

    el.innerHTML = `
      ${pageHero(this, {
        title: 'QR Screen <span class="thin">Snip</span>',
        sub: 'Chụp trực tiếp màn hình hoặc dán ảnh (Ctrl+V từ Win+Shift+S), kéo khoanh vùng như Snipping Tool để quét mã QR và mở link an toàn ngay lập tức.',
        word: 'QR Snip',
        meta: ['Snipping trực tiếp', 'Đa lớp OpenCV', 'Chặn link độc hại'],
      })}
      <div class="mp-body">
        <div class="mp-panel qr-launch">
          <div class="qr-fab-badge">${svgIcon('qr_scanner', 22, 1.9)}</div>
          <div class="qr-launch-info">
            <strong>Nút nổi quét QR mọi nơi</strong>
            <span>Bấm nút tròn nổi (hoặc <b>Ctrl+Alt+Q</b> trên Windows) → màn hình phủ tối → kéo chọn vùng chứa QR → xem trước tên miền & mở link an toàn.</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" id="qr-launch-win">${svgIcon('pin', 14, 2)} Bật nút nổi Windows</button>
            <button type="button" class="btn btn-secondary btn-sm" id="qr-show-web-fab">${svgIcon('eye', 14, 2)} Hiện nút nổi Web</button>
            <a href="${API}/download/desktop" class="btn btn-secondary btn-sm" download="QRScreenSnip_Windows.zip">${svgIcon('download', 14, 2)} Tải .zip</a>
          </div>
        </div>

        <div class="qr-grid">
          <div class="mp-panel">
            ${panelHead('01', 'Chụp &', 'khoanh vùng QR')}
            <div class="qr-toolbar">
              <button type="button" class="btn btn-primary btn-sm" id="qr-capture">${svgIcon('eye', 14, 2)} Chụp màn hình</button>
              <input type="file" id="qr-file" accept="image/*" hidden />
              <button type="button" class="btn btn-secondary btn-sm" id="qr-pick">${svgIcon('upload', 14, 2)} Chọn ảnh</button>
              <button type="button" class="btn btn-secondary btn-sm" id="qr-scan-full" disabled>${svgIcon('search', 14, 2)} Quét toàn ảnh</button>
              <button type="button" class="btn btn-secondary btn-sm" id="qr-clear" disabled>${svgIcon('trash', 14, 2)} Xóa ảnh</button>
            </div>
            <div id="qr-stage-host"></div>
            <div id="qr-status-line" class="qr-muted" style="margin-top:10px;"></div>
          </div>

          <div class="mp-panel">
            ${panelHead('02', 'Kết quả &', 'mở link')}
            <label class="qr-toggle">
              <span><strong>Tự động mở link</strong> (chỉ áp dụng <code>http/https</code> khi ra 1 URL)</span>
              <input type="checkbox" id="qr-auto-open" ${s.autoOpen ? 'checked' : ''} />
            </label>
            <div id="qr-auto-banner"></div>
            <div id="qr-results"></div>

            <div class="qr-hist-head">
              <strong style="font-size:13px;color:var(--text-primary);">Lịch sử quét gần đây (<span id="qr-hist-count">0</span>)</strong>
              <button type="button" class="btn btn-secondary btn-sm" id="qr-hist-clear">Xóa lịch sử</button>
            </div>
            <div class="qr-hist" id="qr-hist"></div>
          </div>
        </div>
      </div>`;

    this._bindGlobalPaste();
    this._bindControls();
    this._renderStage();
    this._renderResults();
    this._renderHistory();
  },

  unmount(el) {
    if (this._onPaste) {
      document.removeEventListener('paste', this._onPaste);
      this._onPaste = null;
    }
    this._s = null;
    if (el) el.innerHTML = '';
  },

  _bindGlobalPaste() {
    if (this._onPaste) document.removeEventListener('paste', this._onPaste);
    this._onPaste = (e) => {
      if (!this._s) return;
      const items = Array.from(e.clipboardData?.files || []);
      const img = items.find((f) => f.type.startsWith('image/'));
      if (img) {
        e.preventDefault();
        this._loadFile(img, true);
      }
    };
    document.addEventListener('paste', this._onPaste);
  },

  _bindControls() {
    const s = this._s;
    const $ = (id) => s.el.querySelector('#' + id);

    $('qr-capture')?.addEventListener('click', () => this._captureScreen());
    $('qr-pick')?.addEventListener('click', () => $('qr-file')?.click());
    $('qr-file')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) this._loadFile(f, true);
      e.target.value = '';
    });
    $('qr-scan-full')?.addEventListener('click', () => this._scan(null));
    $('qr-clear')?.addEventListener('click', () => {
      s.imgDataUrl = null;
      s.imgW = 0;
      s.imgH = 0;
      s.selRect = null;
      s.lastScanRect = null;
      s.results = [];
      s.autoOpenedUrl = null;
      s.statusMsg = '';
      this._syncButtons();
      this._renderStage();
      this._renderResults();
    });
    $('qr-auto-open')?.addEventListener('change', (e) => {
      s.autoOpen = !!e.target.checked;
      saveAutoOpen(s.autoOpen);
      toast(s.autoOpen ? 'Đã bật tự động mở link (http/https).' : 'Đã tắt tự động mở link.', 'info');
    });
    $('qr-hist-clear')?.addEventListener('click', () => {
      s.history = [];
      saveHistory([]);
      this._renderHistory();
    });
    $('qr-launch-win')?.addEventListener('click', () => launchWindowsQrFab({ snip: false }));
    $('qr-show-web-fab')?.addEventListener('click', () => {
      showQrFloatingFab();
      toast('Đã hiển thị lại nút nổi QR góc phải dưới màn hình Web!', 'success');
    });
  },

  _syncButtons() {
    const s = this._s;
    if (!s) return;
    const fullBtn = s.el.querySelector('#qr-scan-full');
    const clrBtn = s.el.querySelector('#qr-clear');
    const statusLine = s.el.querySelector('#qr-status-line');
    if (fullBtn) fullBtn.disabled = !s.imgDataUrl || s.busy;
    if (clrBtn) clrBtn.disabled = !s.imgDataUrl || s.busy;
    if (statusLine) statusLine.textContent = s.statusMsg || (s.imgDataUrl ? `Ảnh ${s.imgW}×${s.imgH} px — Kéo chuột trên ảnh để khoanh vùng mã QR.` : '');
  },

  async _captureScreen() {
    const s = this._s;
    if (!s) return;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast('Trình duyệt không hỗ trợ chụp màn hình trực tiếp — hãy dùng Win+Shift+S rồi dán Ctrl+V!', 'warning');
      return;
    }
    let stream = null;
    try {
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
      s.imgDataUrl = canvas.toDataURL('image/png');
      s.imgW = w;
      s.imgH = h;
      s.selRect = null;
      s.lastScanRect = null;
      s.results = [];
      s.autoOpenedUrl = null;
      s.statusMsg = `Đã chụp màn hình (${w}×${h} px). Kéo chuột khoanh vùng mã QR để quét nhanh.`;
      this._syncButtons();
      this._renderStage();
      this._renderResults();
      this._scan(null, { silentEmpty: true });
    } catch (err) {
      if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') {
        toast('Không chụp được màn hình: ' + (err.message || err), 'error');
      }
    } finally {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    }
  },

  _loadFile(file, autoScan = true) {
    const s = this._s;
    if (!s) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        if (this._s !== s) return;
        s.imgDataUrl = dataUrl;
        s.imgW = img.naturalWidth;
        s.imgH = img.naturalHeight;
        s.selRect = null;
        s.lastScanRect = null;
        s.results = [];
        s.autoOpenedUrl = null;
        s.statusMsg = `Đã nạp ${file.name || 'ảnh dán'} (${s.imgW}×${s.imgH} px).`;
        this._syncButtons();
        this._renderStage();
        this._renderResults();
        if (autoScan) this._scan(null);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  },

  _renderStage() {
    const s = this._s;
    if (!s) return;
    const host = s.el.querySelector('#qr-stage-host');
    if (!host) return;

    if (!s.imgDataUrl) {
      host.innerHTML = `
        <div class="mp-drop" id="qr-drop">
          <div class="mp-drop-ic">${svgIcon('qr_scanner', 24, 1.8)}</div>
          <div class="mp-drop-title">Dán ảnh chụp màn hình (<u>Ctrl+V</u>) hoặc <u>bấm chọn ảnh</u></div>
          <div class="mp-drop-sub">Mẹo nhanh trên Windows: nhấn Win + Shift + S rồi dán thẳng vào trang này — hệ thống tự quét ngay.</div>
        </div>`;
      const drop = host.querySelector('#qr-drop');
      drop?.addEventListener('click', () => s.el.querySelector('#qr-file')?.click());
      drop?.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag-over'); });
      drop?.addEventListener('dragleave', () => drop.classList.remove('drag-over'));
      drop?.addEventListener('drop', (e) => {
        e.preventDefault();
        drop.classList.remove('drag-over');
        const f = Array.from(e.dataTransfer?.files || []).find((x) => x.type.startsWith('image/'));
        if (f) this._loadFile(f, true);
      });
      return;
    }

    const boxesHtml = s.results
      .map((item) => {
        if (!Array.isArray(item.bbox) || item.bbox.length !== 4) return '';
        const [bx, by, bw, bh] = item.bbox;
        const base = s.lastScanRect || { x: 0, y: 0, w: 1, h: 1 };
        const left = (base.x + bx * base.w) * 100;
        const top = (base.y + by * base.h) * 100;
        const width = bw * base.w * 100;
        const height = bh * base.h * 100;
        const title = item.domain || item.text || 'QR';
        const urlAttr = isHttpUrl(item.safe_url) ? `data-open-url="${esc(item.safe_url)}"` : '';
        return `<div class="qr-bbox" ${urlAttr} title="${esc(title)}" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%;"></div>`;
      })
      .join('');

    host.innerHTML = `
      <div class="qr-stage-wrap">
        <div class="qr-stage" id="qr-stage">
          <img id="qr-img" src="${s.imgDataUrl}" alt="Vùng màn hình quét QR" draggable="false" />
          ${boxesHtml}
          <div class="qr-sel" id="qr-sel" style="display:none;"><span class="qr-sel-dim" id="qr-sel-dim"></span></div>
        </div>
        <div class="qr-muted">Kéo chuột trực tiếp lên ảnh để khoanh vùng (Snipping) và quét chính xác hơn.</div>
      </div>`;

    const stage = host.querySelector('#qr-stage');
    const selEl = host.querySelector('#qr-sel');
    const dimEl = host.querySelector('#qr-sel-dim');

    stage.querySelectorAll('[data-open-url]').forEach((box) => {
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        const u = box.getAttribute('data-open-url');
        if (isHttpUrl(u)) window.open(u, '_blank', 'noopener,noreferrer');
      });
    });

    let start = null;
    const relPos = (ev) => {
      const r = stage.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(r.width, ev.clientX - r.left)),
        y: Math.max(0, Math.min(r.height, ev.clientY - r.top)),
        rw: r.width,
        rh: r.height,
      };
    };

    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.qr-bbox')) return;
      e.preventDefault();
      stage.setPointerCapture(e.pointerId);
      start = relPos(e);
      selEl.style.display = 'block';
      selEl.style.left = `${start.x}px`;
      selEl.style.top = `${start.y}px`;
      selEl.style.width = '0px';
      selEl.style.height = '0px';
    });
    stage.addEventListener('pointermove', (e) => {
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
      dimEl.textContent = `${Math.round((w / Math.max(1, cur.rw)) * s.imgW)} × ${Math.round((h / Math.max(1, cur.rh)) * s.imgH)} px`;
      dimEl.style.top = ty > 28 ? '-24px' : `${h + 4}px`;
    });
    stage.addEventListener('pointerup', (e) => {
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
      s.selRect = normRect;
      this._scan(normRect);
    });
    stage.addEventListener('pointercancel', () => {
      start = null;
      selEl.style.display = 'none';
    });
  },

  async _scan(rect = null, { silentEmpty = false } = {}) {
    const s = this._s;
    if (!s || !s.imgDataUrl || s.busy) return;
    s.busy = true;
    s.autoOpenedUrl = null;
    s.statusMsg = rect ? 'Đang quét mã QR trong vùng đã chọn…' : 'Đang quét mã QR trên toàn ảnh…';
    this._syncButtons();

    try {
      const res = await fetch(`${API}/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: s.imgDataUrl, rect }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);

      s.results = Array.isArray(data.items) ? data.items : [];
      s.lastScanRect = rect;
      s.elapsedMs = data.elapsed_ms;
      s.statusMsg = s.results.length
        ? `Tìm thấy ${s.results.length} mã QR (${data.elapsed_ms} ms).`
        : (silentEmpty ? `Ảnh ${s.imgW}×${s.imgH} px — Kéo chuột khoanh vùng mã QR để quét chi tiết hơn.` : 'Chưa tìm thấy mã QR trong vùng vừa quét — thử khoanh rộng thêm viền trắng.');

      if (s.results.length) {
        this._pushHistory(s.results);
        const safeUrls = s.results.map((x) => x.safe_url).filter(isHttpUrl);
        if (s.autoOpen && safeUrls.length === 1) {
          window.open(safeUrls[0], '_blank', 'noopener,noreferrer');
          s.autoOpenedUrl = safeUrls[0];
          toast('Đã tự động mở liên kết QR!', 'success');
        } else if (!silentEmpty) {
          toast(`Quét thành công ${s.results.length} mã QR!`, 'success');
        }
      } else if (!silentEmpty) {
        toast('Không thấy mã QR trong vùng này.', 'warning');
      }
    } catch (err) {
      s.statusMsg = `Lỗi quét QR: ${err.message}`;
      toast(err.message, 'error');
    } finally {
      s.busy = false;
      this._syncButtons();
      this._renderStage();
      this._renderResults();
    }
  },

  _pushHistory(items) {
    const s = this._s;
    if (!s) return;
    const now = new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    let hist = [...s.history];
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
    s.history = hist.slice(0, 20);
    saveHistory(s.history);
    this._renderHistory();
  },

  _renderResults() {
    const s = this._s;
    if (!s) return;
    const banner = s.el.querySelector('#qr-auto-banner');
    const host = s.el.querySelector('#qr-results');
    if (banner) {
      banner.innerHTML = s.autoOpenedUrl
        ? `<div class="qr-auto-banner">Đã tự động mở liên kết: ${esc(s.autoOpenedUrl)}</div>`
        : '';
    }
    if (!host) return;

    if (!s.results.length) {
      host.innerHTML = `<div class="qr-muted" style="line-height:1.6;padding:6px 0;">
        Chưa có kết quả quét. Hãy chụp màn hình, dán ảnh (<b>Ctrl+V</b>) hoặc kéo chọn vùng chứa mã QR ở khung bên trái.
      </div>`;
      return;
    }

    host.innerHTML = `<div class="qr-cards">${s.results.map((item, idx) => {
      const safeUrl = isHttpUrl(item.safe_url) ? item.safe_url : null;
      const sch = String(item.scheme || '').toUpperCase();
      let badges = '';
      if (item.domain) {
        badges += `<span class="qr-pill">${svgIcon('worldview', 12, 2)} ${esc(item.domain)}</span>`;
        badges += `<span class="qr-pill ${sch === 'HTTPS' ? 'ok' : 'warn'}">${esc(sch)}</span>`;
      } else if (item.kind === 'wifi') {
        badges += `<span class="qr-pill">${svgIcon('activity', 12, 2)} Wi-Fi</span>`;
      } else if (item.kind === 'unsafe') {
        badges += `<span class="qr-pill bad">${svgIcon('alert', 12, 2)} Giao thức bị chặn</span>`;
      } else {
        badges += `<span class="qr-pill">${esc((item.kind || 'text').toUpperCase())}</span>`;
      }
      if (item.pass) badges += `<span style="font-size:11px;color:var(--text-muted);margin-left:auto;">${esc(item.pass)}</span>`;

      const bodyHtml = item.kind === 'wifi' && item.parsed
        ? `<div class="qr-url"><b>Tên Wi-Fi:</b> ${esc(item.parsed.ssid)}<br><b>Bảo mật:</b> ${esc(item.parsed.security)}<br><b>Mật khẩu:</b> ${esc(item.parsed.password || '(không)')}</div>`
        : `<div class="qr-url">${esc(item.text)}</div>`;

      const warnHtml = item.warning
        ? `<div class="qr-warn-box ${item.kind === 'unsafe' ? 'bad' : ''}">${esc(item.warning)}</div>`
        : '';

      return `
        <div class="qr-card ${idx === 0 ? 'primary' : ''}">
          <div class="qr-badges">${badges}</div>
          ${bodyHtml}
          ${warnHtml}
          <div class="qr-actions">
            ${safeUrl ? `<a class="btn btn-primary btn-sm" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${svgIcon('arrow', 13, 2)} Mở link ngay</a>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" data-copy-idx="${idx}">${svgIcon('copy', 13, 2)} Sao chép</button>
            ${item.kind === 'wifi' && item.parsed?.password ? `<button type="button" class="btn btn-secondary btn-sm" data-copy-pw="${idx}">Chép mật khẩu</button>` : ''}
            ${safeUrl ? `<button type="button" class="btn btn-secondary btn-sm" data-ask-ai="${idx}">${svgIcon('spark', 13, 2)} Hỏi AI về link này</button>` : ''}
          </div>
        </div>`;
    }).join('')}</div>`;

    host.querySelectorAll('[data-copy-idx]').forEach((b) => {
      b.onclick = async () => {
        const it = s.results[Number(b.dataset.copyIdx)];
        if (!it) return;
        await navigator.clipboard.writeText(it.text).catch(() => {});
        toast('Đã sao chép nội dung mã QR!', 'success');
      };
    });
    host.querySelectorAll('[data-copy-pw]').forEach((b) => {
      b.onclick = async () => {
        const pw = s.results[Number(b.dataset.copyPw)]?.parsed?.password;
        if (!pw) return;
        await navigator.clipboard.writeText(pw).catch(() => {});
        toast('Đã sao chép mật khẩu Wi-Fi!', 'success');
      };
    });
    host.querySelectorAll('[data-ask-ai]').forEach((b) => {
      b.onclick = () => {
        const it = s.results[Number(b.dataset.askAi)];
        if (!it?.safe_url) return;
        workspaceStore.pendingPrompt = {
          content: `Hãy truy cập và tóm tắt nội dung từ đường link mã QR này (kiểm tra cả mức độ uy tín/an toàn nếu có thể): ${it.safe_url}`,
          attachments: [],
        };
        router.navigate('/chat');
      };
    });
  },

  _renderHistory() {
    const s = this._s;
    if (!s) return;
    const cnt = s.el.querySelector('#qr-hist-count');
    const host = s.el.querySelector('#qr-hist');
    if (cnt) cnt.textContent = String(s.history.length);
    if (!host) return;
    if (!s.history.length) {
      host.innerHTML = '<div class="qr-muted" style="padding:4px 0;">Chưa có lịch sử quét.</div>';
      return;
    }
    host.innerHTML = s.history.map((h, i) => `
      <div class="qr-hist-item">
        <div class="qr-hist-txt" title="${esc(h.text)}">
          ${esc(h.domain || h.text)}
          <small>${esc(h.at)} · ${esc(h.kind || 'text')}</small>
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0;">
          ${isHttpUrl(h.safe_url) ? `<a class="mac-icon-btn" href="${esc(h.safe_url)}" target="_blank" rel="noopener noreferrer" title="Mở link">${svgIcon('arrow', 13, 2)}</a>` : ''}
          <button type="button" class="mac-icon-btn" data-hist-copy="${i}" title="Sao chép">${svgIcon('copy', 13, 2)}</button>
        </div>
      </div>`).join('');

    host.querySelectorAll('[data-hist-copy]').forEach((b) => {
      b.onclick = async () => {
        const h = s.history[Number(b.dataset.histCopy)];
        if (!h) return;
        await navigator.clipboard.writeText(h.text).catch(() => {});
        toast('Đã sao chép!', 'success');
      };
    });
  },
};
