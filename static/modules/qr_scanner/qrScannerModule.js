/**
 * ZEROXAI — QR Screen Snip (route /qr-scanner)
 * Giao diện tối giản chuẩn macOS Light & Dark đồng bộ toàn hệ thống (theme.css + module.css).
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
.qr-shell{display:flex;flex-direction:column;gap:16px}
.qr-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.qr-tabs{display:inline-flex;gap:3px;padding:3px;border-radius:var(--radius-sm);background:var(--bg-surface-secondary);border:1px solid var(--border-primary)}
.qr-tabs button{border:0;background:transparent;padding:6px 14px;border-radius:var(--radius-xs);font:inherit;font-size:13px;font-weight:500;color:var(--text-secondary);cursor:pointer;white-space:nowrap;transition:all var(--transition-fast)}
.qr-tabs button:hover{color:var(--text-primary)}
.qr-tabs button.on{background:var(--bg-surface);color:var(--text-primary);font-weight:600;box-shadow:var(--shadow-xs)}
.qr-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(320px,1fr);gap:16px;align-items:start}
@media(max-width:1100px){.qr-grid{grid-template-columns:1fr}}
.qr-stage-wrap{display:flex;flex-direction:column;gap:10px;align-items:center}
.qr-stage{position:relative;display:inline-block;max-width:100%;user-select:none;touch-action:none;cursor:crosshair;line-height:0;border-radius:var(--radius-sm);overflow:hidden;border:1px solid var(--border-primary);background:var(--bg-surface-secondary)}
.qr-stage img{display:block;max-width:100%;max-height:60vh;pointer-events:none}
.qr-sel{position:absolute;border:2px solid var(--accent-primary);box-shadow:0 0 0 9999px rgba(0,0,0,.48);pointer-events:none;z-index:3}
.qr-sel-dim{position:absolute;top:-24px;left:0;background:var(--bg-surface);color:var(--accent-primary);border:1px solid var(--border-accent);font-size:11px;font-weight:600;padding:2px 7px;border-radius:var(--radius-xs);white-space:nowrap;line-height:1.3;box-shadow:var(--shadow-xs)}
.qr-bbox{position:absolute;border:2.5px solid var(--status-success);background:var(--status-success-tint);border-radius:4px;z-index:2;transition:transform var(--transition-fast);cursor:pointer}
.qr-bbox:hover{transform:scale(1.02)}
.qr-switch{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-secondary);cursor:pointer;user-select:none}
.qr-switch input{position:absolute;opacity:0;width:0;height:0}
.qr-track{position:relative;width:34px;height:20px;border-radius:999px;background:var(--border-strong);transition:background var(--transition-fast);flex:none}
.qr-track::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform var(--transition-fast)}
.qr-switch input:checked + .qr-track{background:var(--accent-primary)}
.qr-switch input:checked + .qr-track::after{transform:translateX(14px)}
.qr-cards{display:flex;flex-direction:column;gap:10px}
.qr-card{border:1px solid var(--border-primary);border-radius:var(--radius-md);padding:14px 16px;background:var(--bg-surface-secondary);display:flex;flex-direction:column;gap:10px}
.qr-card.primary{border-color:var(--border-accent);background:var(--bg-surface);box-shadow:var(--shadow-xs)}
.qr-badges{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.qr-pill{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:var(--radius-full);background:var(--accent-tint);color:var(--accent-primary)}
.qr-pill.ok{background:var(--status-success-tint);color:var(--status-success)}
.qr-pill.warn{background:var(--status-warning-tint);color:var(--status-warning)}
.qr-pill.bad{background:var(--status-error-tint);color:var(--status-error)}
.qr-url{font-family:var(--font-mono);font-size:12.5px;line-height:1.55;word-break:break-all;color:var(--text-primary);background:var(--bg-input);padding:9px 11px;border-radius:var(--radius-sm);border:1px solid var(--border-primary)}
.qr-warn-box{font-size:12px;line-height:1.45;padding:7px 10px;border-radius:var(--radius-sm);background:var(--status-warning-tint);color:var(--status-warning)}
.qr-warn-box.bad{background:var(--status-error-tint);color:var(--status-error)}
.qr-auto-banner{font-size:12.5px;font-weight:500;padding:8px 12px;border-radius:var(--radius-sm);background:var(--status-success-tint);color:var(--status-success);margin-bottom:10px}
.qr-actions{display:flex;gap:8px;flex-wrap:wrap}
.qr-kbd{display:inline-block;padding:1px 6px;border-radius:5px;border:1px solid var(--border-strong);background:var(--bg-surface);font-family:var(--font-mono);font-size:11.5px;color:var(--text-primary)}
.qr-steps{margin:8px 0 0 18px;padding:0;font-size:13.5px;line-height:1.85;color:var(--text-secondary)}
.qr-steps b{color:var(--text-primary)}
.qr-muted{font-size:12.5px;color:var(--text-secondary)}
`;

function loadAutoOpen() { try { return localStorage.getItem(AUTO_OPEN_KEY) === '1'; } catch { return false; } }
function saveAutoOpen(v) { try { localStorage.setItem(AUTO_OPEN_KEY, v ? '1' : '0'); } catch { /* ignore */ } }
function loadHistory() {
  try {
    const arr = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function saveHistory(arr) { try { localStorage.setItem(HIST_KEY, JSON.stringify(arr.slice(0, 20))); } catch { /* ignore */ } }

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

    this._s = {
      el,
      tab: 'scan',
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
    };

    this._bindGlobalPaste();
    this._draw();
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
      const img = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'));
      if (img) {
        e.preventDefault();
        this._s.tab = 'scan';
        this._loadFile(img, true);
      }
    };
    document.addEventListener('paste', this._onPaste);
  },

  _draw() {
    const s = this._s;
    if (!s) return;

    const tabs = [
      ['scan', 'Quét QR'],
      ['history', `Lịch sử${s.history.length ? ` (${s.history.length})` : ''}`],
      ['desktop', 'Nút nổi & App Windows'],
    ];

    s.el.innerHTML = `
      <div class="qr-shell">
        ${pageHero(this, {
          title: 'QR Screen <span class="thin">Snip</span>',
          sub: 'Chụp màn hình hoặc dán ảnh (Ctrl+V), kéo chọn vùng như Snipping Tool để giải mã QR và mở liên kết an toàn.',
          word: 'QR',
          meta: ['Snipping trực tiếp', 'OpenCV đa lớp', 'Chặn link độc hại'],
        })}

        <div class="qr-bar">
          <div class="qr-tabs" role="tablist">
            ${tabs.map(([k, label]) => `<button type="button" role="tab" aria-selected="${s.tab === k}" data-qr-tab="${k}" class="${s.tab === k ? 'on' : ''}">${label}</button>`).join('')}
          </div>
          <div class="qr-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="qr-quick-win">${svgIcon('pin', 14, 2)} Bật nút nổi Windows</button>
          </div>
        </div>

        <div id="qr-tab-body"></div>
      </div>`;

    s.el.querySelectorAll('[data-qr-tab]').forEach((b) => {
      b.onclick = () => { s.tab = b.dataset.qrTab; this._draw(); };
    });
    s.el.querySelector('#qr-quick-win')?.addEventListener('click', () => launchWindowsQrFab({ snip: false }));

    const body = s.el.querySelector('#qr-tab-body');
    if (s.tab === 'scan') this._drawScanTab(body);
    else if (s.tab === 'history') this._drawHistoryTab(body);
    else this._drawDesktopTab(body);
  },

  _drawScanTab(body) {
    const s = this._s;
    const leftActions = s.imgDataUrl
      ? `<button type="button" class="btn btn-primary btn-sm" id="qr-capture" ${s.busy ? 'disabled' : ''}>${svgIcon('eye', 14, 2)} Chụp lại</button>
         <button type="button" class="btn btn-secondary btn-sm" id="qr-scan-full" ${s.busy ? 'disabled' : ''}>${svgIcon('search', 14, 2)} Quét toàn ảnh</button>
         <button type="button" class="btn btn-secondary btn-sm" id="qr-clear" ${s.busy ? 'disabled' : ''}>${svgIcon('trash', 14, 2)} Xóa</button>`
      : `<button type="button" class="btn btn-primary btn-sm" id="qr-capture">${svgIcon('eye', 14, 2)} Chụp màn hình</button>
         <button type="button" class="btn btn-secondary btn-sm" id="qr-pick">${svgIcon('upload', 14, 2)} Chọn ảnh</button>`;

    const autoSwitch = `
      <label class="qr-switch" title="Tự động mở trình duyệt khi quét ra 1 liên kết http/https">
        <span>Tự mở link</span>
        <input type="checkbox" id="qr-auto-open" ${s.autoOpen ? 'checked' : ''} />
        <span class="qr-track"></span>
      </label>`;

    body.innerHTML = `
      <div class="qr-grid">
        <div class="mp-panel">
          ${panelHead('01', 'Vùng quét', 'QR', leftActions)}
          <input type="file" id="qr-file" accept="image/*" hidden />
          <div id="qr-stage-host"></div>
          ${s.statusMsg ? `<div class="qr-muted" style="margin-top:10px;">${esc(s.statusMsg)}</div>` : ''}
        </div>

        <div class="mp-panel">
          ${panelHead('02', 'Kết quả', '', autoSwitch)}
          <div id="qr-auto-banner"></div>
          <div id="qr-results"></div>
        </div>
      </div>`;

    body.querySelector('#qr-capture')?.addEventListener('click', () => this._captureScreen());
    body.querySelector('#qr-pick')?.addEventListener('click', () => body.querySelector('#qr-file')?.click());
    body.querySelector('#qr-file')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) this._loadFile(f, true);
      e.target.value = '';
    });
    body.querySelector('#qr-scan-full')?.addEventListener('click', () => this._scan(null));
    body.querySelector('#qr-clear')?.addEventListener('click', () => {
      Object.assign(s, { imgDataUrl: null, imgW: 0, imgH: 0, selRect: null, lastScanRect: null, results: [], autoOpenedUrl: null, statusMsg: '' });
      this._draw();
    });
    body.querySelector('#qr-auto-open')?.addEventListener('change', (e) => {
      s.autoOpen = !!e.target.checked;
      saveAutoOpen(s.autoOpen);
      toast(s.autoOpen ? 'Đã bật tự động mở link (http/https).' : 'Đã tắt tự động mở link.', 'info');
    });

    this._renderStage(body.querySelector('#qr-stage-host'));
    this._renderResults(body.querySelector('#qr-results'), body.querySelector('#qr-auto-banner'));
  },

  _drawHistoryTab(body) {
    const s = this._s;
    const clearBtn = s.history.length
      ? '<button type="button" class="btn btn-secondary btn-sm" id="qr-hist-clear">Xóa lịch sử</button>'
      : '';
    body.innerHTML = `
      <div class="mp-panel">
        ${panelHead('01', 'Lịch sử', 'quét gần đây', clearBtn)}
        ${s.history.length ? `
          <div style="overflow-x:auto;">
            <table class="mp-table">
              <thead><tr><th>Nội dung / Tên miền</th><th>Loại</th><th>Thời gian</th><th style="text-align:right">Thao tác</th></tr></thead>
              <tbody>
                ${s.history.map((h, i) => `
                  <tr>
                    <td style="max-width:460px;word-break:break-all;">
                      ${h.domain ? `<b>${esc(h.domain)}</b><div class="qr-muted" style="font-size:12px;">${esc(h.text)}</div>` : esc(h.text)}
                    </td>
                    <td><span class="qr-pill">${esc((h.kind || 'text').toUpperCase())}</span></td>
                    <td class="qr-muted" style="white-space:nowrap;">${esc(h.at)}</td>
                    <td style="text-align:right;white-space:nowrap;">
                      ${isHttpUrl(h.safe_url) ? `<a class="btn btn-primary btn-sm" href="${esc(h.safe_url)}" target="_blank" rel="noopener noreferrer">${svgIcon('arrow', 12, 2)} Mở</a>` : ''}
                      <button type="button" class="btn btn-secondary btn-sm" data-hist-copy="${i}">${svgIcon('copy', 12, 2)} Chép</button>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>` : `
          <div class="mp-empty">
            <div class="mp-drop-ic">${svgIcon('clock', 22, 1.7)}</div>
            <div>Chưa có lịch sử quét nào trong phiên trình duyệt này.</div>
          </div>`}
      </div>`;

    body.querySelector('#qr-hist-clear')?.addEventListener('click', () => {
      s.history = [];
      saveHistory([]);
      this._draw();
    });
    body.querySelectorAll('[data-hist-copy]').forEach((b) => {
      b.onclick = async () => {
        const h = s.history[Number(b.dataset.histCopy)];
        if (!h) return;
        await navigator.clipboard.writeText(h.text).catch(() => {});
        toast('Đã sao chép!', 'success');
      };
    });
  },

  _drawDesktopTab(body) {
    body.innerHTML = `
      <div class="qr-grid">
        <div class="mp-panel">
          ${panelHead('01', 'Nút nổi Windows', 'quét trên mọi ứng dụng')}
          <p class="qr-muted" style="line-height:1.6;">
            Nút tròn nổi luôn nằm trên mọi cửa sổ Windows (Zalo, PDF, Word, trình duyệt khác…). Bấm 1 cái hoặc nhấn <span class="qr-kbd">Ctrl+Alt+Q</span> để kéo chọn vùng và mở link ngay.
          </p>
          <ol class="qr-steps">
            <li>Trên máy này: bấm <b>Bật nút nổi Windows</b> bên dưới để chạy ngay.</li>
            <li>Trên máy khác: tải gói <b>.zip</b>, giải nén và chạy <b>QRScannerSnip.vbs</b>.</li>
            <li>Chuột phải vào nút tròn để bật <b>Tự mở link</b> hoặc <b>Khởi động cùng Windows</b>.</li>
          </ol>
          <div class="qr-actions" style="margin-top:16px;">
            <button type="button" class="btn btn-primary btn-sm" id="qr-launch-win">${svgIcon('pin', 14, 2)} Bật nút nổi Windows</button>
            <a href="${API}/download/desktop" class="btn btn-secondary btn-sm" download="QRScreenSnip_Windows.zip">${svgIcon('download', 14, 2)} Tải gói Windows (.zip)</a>
          </div>
        </div>

        <div class="mp-panel">
          ${panelHead('02', 'Nút nổi Web', 'trên mọi trang Hub')}
          <p class="qr-muted" style="line-height:1.6;">
            Nút nổi tròn góc phải dưới màn hình cho phép chụp và quét QR từ bất kỳ trang nào trong PM Hub mà không cần chuyển sang trang này.
          </p>
          <ol class="qr-steps">
            <li>Bấm 1 cái vào nút tròn để mở khung cắt vùng trực tiếp.</li>
            <li>Kéo thả nút tròn tới bất kỳ vị trí nào bạn thích.</li>
            <li>Chuột phải vào nút tròn để ẩn nếu tạm chưa cần dùng.</li>
          </ol>
          <div class="qr-actions" style="margin-top:16px;">
            <button type="button" class="btn btn-secondary btn-sm" id="qr-show-web-fab">${svgIcon('eye', 14, 2)} Hiện lại nút nổi Web</button>
          </div>
        </div>
      </div>`;

    body.querySelector('#qr-launch-win')?.addEventListener('click', () => launchWindowsQrFab({ snip: false }));
    body.querySelector('#qr-show-web-fab')?.addEventListener('click', () => {
      showQrFloatingFab();
      toast('Đã hiển thị lại nút nổi QR góc phải dưới màn hình Web!', 'success');
    });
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
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: 'never' }, audio: false });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const w = video.videoWidth, h = video.videoHeight;
      if (!w || !h) throw new Error('Không lấy được khung hình màn hình.');
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(video, 0, 0, w, h);
      Object.assign(s, {
        imgDataUrl: canvas.toDataURL('image/png'),
        imgW: w,
        imgH: h,
        selRect: null,
        lastScanRect: null,
        results: [],
        autoOpenedUrl: null,
        statusMsg: `Đã chụp màn hình (${w}×${h} px). Kéo chuột khoanh vùng mã QR để quét nhanh.`,
      });
      this._draw();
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
        Object.assign(s, {
          imgDataUrl: dataUrl,
          imgW: img.naturalWidth,
          imgH: img.naturalHeight,
          selRect: null,
          lastScanRect: null,
          results: [],
          autoOpenedUrl: null,
          statusMsg: `Ảnh ${img.naturalWidth}×${img.naturalHeight} px — Kéo chuột khoanh vùng để quét lại nếu cần.`,
        });
        this._draw();
        if (autoScan) this._scan(null);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  },

  _renderStage(host) {
    const s = this._s;
    if (!s || !host) return;

    if (!s.imgDataUrl) {
      host.innerHTML = `
        <div class="mp-drop" id="qr-drop">
          <div class="mp-drop-ic">${svgIcon('qr_scanner', 24, 1.8)}</div>
          <div class="mp-drop-title">Dán ảnh chụp màn hình (<span class="qr-kbd">Ctrl+V</span>) hoặc <u>bấm chọn ảnh</u></div>
          <div class="mp-drop-sub">Mẹo Windows: nhấn <span class="qr-kbd">Win+Shift+S</span> cắt vùng QR rồi dán thẳng vào đây để quét ngay.</div>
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
        const urlAttr = isHttpUrl(item.safe_url) ? `data-open-url="${esc(item.safe_url)}"` : '';
        return `<div class="qr-bbox" ${urlAttr} title="${esc(item.domain || item.text || 'QR')}" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%;"></div>`;
      })
      .join('');

    host.innerHTML = `
      <div class="qr-stage-wrap">
        <div class="qr-stage" id="qr-stage">
          <img id="qr-img" src="${s.imgDataUrl}" alt="Vùng màn hình quét QR" draggable="false" />
          ${boxesHtml}
          <div class="qr-sel" id="qr-sel" style="display:none;"><span class="qr-sel-dim" id="qr-sel-dim"></span></div>
        </div>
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
      return { x: Math.max(0, Math.min(r.width, ev.clientX - r.left)), y: Math.max(0, Math.min(r.height, ev.clientY - r.top)), rw: r.width, rh: r.height };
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
      const lx = Math.min(start.x, cur.x), ty = Math.min(start.y, cur.y);
      const w = Math.abs(cur.x - start.x), h = Math.abs(cur.y - start.y);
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
      const lx = Math.min(start.x, end.x), ty = Math.min(start.y, end.y);
      const w = Math.abs(end.x - start.x), h = Math.abs(end.y - start.y);
      start = null;
      if (w < 12 || h < 12 || !end.rw || !end.rh) { selEl.style.display = 'none'; return; }
      const normRect = {
        x: Math.max(0, Math.min(1, lx / end.rw)),
        y: Math.max(0, Math.min(1, ty / end.rh)),
        w: Math.max(0.01, Math.min(1, w / end.rw)),
        h: Math.max(0.01, Math.min(1, h / end.rh)),
      };
      s.selRect = normRect;
      this._scan(normRect);
    });
    stage.addEventListener('pointercancel', () => { start = null; selEl.style.display = 'none'; });
  },

  async _scan(rect = null, { silentEmpty = false } = {}) {
    const s = this._s;
    if (!s || !s.imgDataUrl || s.busy) return;
    s.busy = true;
    s.autoOpenedUrl = null;
    s.statusMsg = rect ? 'Đang quét mã QR trong vùng đã chọn…' : 'Đang quét mã QR trên toàn ảnh…';
    this._draw();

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
        : (silentEmpty ? `Ảnh ${s.imgW}×${s.imgH} px — Kéo chuột khoanh vùng mã QR để quét chi tiết hơn.` : 'Chưa thấy mã QR trong vùng vừa quét — thử khoanh rộng thêm viền trắng.');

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
      this._draw();
    }
  },

  _pushHistory(items) {
    const s = this._s;
    if (!s) return;
    const now = new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    let hist = [...s.history];
    for (const item of items) {
      hist = hist.filter((h) => h.text !== item.text);
      hist.unshift({ text: item.text, kind: item.kind, domain: item.domain || null, safe_url: isHttpUrl(item.safe_url) ? item.safe_url : null, at: now });
    }
    s.history = hist.slice(0, 20);
    saveHistory(s.history);
  },

  _renderResults(host, banner) {
    const s = this._s;
    if (!s || !host) return;
    if (banner) {
      banner.innerHTML = s.autoOpenedUrl
        ? `<div class="qr-auto-banner">Đã tự động mở liên kết: ${esc(s.autoOpenedUrl)}</div>`
        : '';
    }

    if (!s.results.length) {
      host.innerHTML = `
        <div class="mp-empty">
          <div class="mp-drop-ic">${svgIcon('search', 22, 1.7)}</div>
          <div>Chụp màn hình, dán ảnh hoặc kéo chọn vùng QR bên trái để xem kết quả.</div>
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
            ${safeUrl ? `<button type="button" class="btn btn-secondary btn-sm" data-ask-ai="${idx}">${svgIcon('spark', 13, 2)} Hỏi AI</button>` : ''}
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
};
