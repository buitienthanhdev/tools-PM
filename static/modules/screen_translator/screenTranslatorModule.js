/**
 * ZEROXAI — Screen Translator (route /screen-translator)
 * Phiên bản nâng cấp toàn diện:
 *   - Giao diện macOS Light & Dark đồng bộ theme.css + module.css
 *   - Chụp màn hình trực tiếp (Snipping), kéo cắt mượt không chớp, tự dịch khi kéo xong
 *   - Ngữ cảnh / Phong cách dịch (Mặc định, UI Phần mềm, Kỹ thuật/Code, Truyện tranh, Kinh doanh/Pháp lý)
 *   - SSE streaming hiển thị sớm chữ OCR trong lúc AI đang dịch (fallback polling)
 *   - Đổi ngôn ngữ / dịch lại không cần OCR lại + Sửa nhanh chữ OCR rồi dịch lại từng đoạn
 *   - Hàng đợi dịch hàng loạt tối đa 10 ảnh + Xuất tất cả ra 1 file Word (.docx)
 *   - Phóng to ảnh dịch (Lightbox Zoom 100%–200% + thanh so sánh Trước/Sau)
 *   - Tự phát hiện mã QR trong vùng chụp + nút Mở link QR ngay
 *   - Đọc thành tiếng (Web Speech TTS & chuyển sang VoxCPM)
 *   - Từ điển thuật ngữ cá nhân (localStorage) cho mọi người dùng
 *   - Đổi thứ tự ưu tiên Provider (↑/↓) + độ trễ trung bình cho quản trị viên
 */
import { pageHero, panelHead, svgIcon } from '../../components/pageHero.js';
import { eventBus } from '../../stores/eventBus.js';
import { workspaceStore } from '../../stores/workspaceStore.js';
import { router } from '../../js/router.js';

const API = '/api/screen-translator';
const AUTO_TR_KEY = 'pm_st_auto_translate';
const USER_GLOSS_KEY = 'pm_st_user_glossary_v1';
const MAX_BATCH = 10;
const LANGS = { vi: 'Tiếng Việt', en: 'English', zh: '中文', ja: '日本語', ko: '한국어', fr: 'Français', de: 'Deutsch', es: 'Español', th: 'ไทย', id: 'Bahasa Indonesia', pt: 'Português', it: 'Italiano', ru: 'Русский', ar: 'العربية', hi: 'हिन्दी', lo: 'ລາວ', km: 'ខ្មែរ' };
const SPEECH_LANG = { vi: 'vi-VN', en: 'en-US', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', th: 'th-TH', id: 'id-ID', pt: 'pt-BR', it: 'it-IT', ru: 'ru-RU', ar: 'ar-SA', hi: 'hi-IN', lo: 'lo-LA', km: 'km-KH' };
const QUICK_LANGS = ['vi', 'en', 'zh', 'ja', 'ko'];
const DEFAULT_PRESETS = [
  { id: 'default', label: 'Mặc định' },
  { id: 'ui', label: 'UI Phần mềm' },
  { id: 'technical', label: 'Kỹ thuật / Code' },
  { id: 'manga', label: 'Truyện tranh / Thoại' },
  { id: 'business', label: 'Kinh doanh / Pháp lý' },
];
const STAGES = { CREATED: 'Đang chuẩn bị…', PREPROCESSING: 'Đang xử lý ảnh…', OCR_PROCESSING: 'Đang đọc chữ…', LANGUAGE_DETECTION: 'Đang nhận diện ngôn ngữ…', TRANSLATING: 'AI đang dịch…', RESULT_MAPPING: 'Đang ghép kết quả…', RENDERING: 'Đang dựng ảnh dịch…' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isHttpUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });

const FAM = { serif: "'Times New Roman',Times,serif", sans: "Arial,'Segoe UI',Helvetica,sans-serif" };
const onlyBIU = (h) => String(h).replace(/<(?!\/?[biu]>)/g, '&lt;');
const paraHtml = (p, orig) => {
  if (!orig && p.translatedText) return p.html ? onlyBIU(p.html) : esc(p.translatedText);
  const m = p.style?.marker;
  return p.tagged && p.tagged.includes('<') ? onlyBIU((m ? `${esc(m)} ` : '') + p.tagged) : esc(p.text);
};
const paraCss = (p, min = 12, max = 22, k = 1) => {
  const st = p.style || {}, c = [];
  if (st.size) c.push(`font-size:${Math.max(min, Math.min(max, Math.round(st.size * k)))}px`);
  const fn = /^[A-Za-z0-9 ]{2,40}$/.test(st.fontName || '') ? `'${st.fontName}',` : '';
  if (st.font || fn) c.push(`font-family:${fn}${FAM[st.font] || FAM.sans}`);
  if (st.bold) c.push('font-weight:700');
  if (st.italic) c.push('font-style:italic');
  if (st.underline) c.push('text-decoration:underline');
  if (st.align === 'center' || st.align === 'right') c.push(`text-align:${st.align}`);
  if (st.indent) c.push(`margin-left:${Math.min(40, st.indent)}px`);
  return c.join(';');
};
const paraColors = (p) => {
  const st = p.style || {};
  return st.color && st.bg && st.color !== st.bg ? `;color:${st.color};background:${st.bg}` : '';
};
const copyRich = (plain, html) => {
  if (window.ClipboardItem && navigator.clipboard?.write) {
    return navigator.clipboard.write([new ClipboardItem({
      'text/plain': new Blob([plain], { type: 'text/plain' }),
      'text/html': new Blob([html], { type: 'text/html' }),
    })]).catch(() => navigator.clipboard.writeText(plain));
  }
  return navigator.clipboard.writeText(plain);
};
const richHtml = (paras, orig) => paras.map((p) => `<p style="margin:0 0 .6em;${paraCss(p, 9, 48)}${paraColors(p)}">${paraHtml(p, orig)}</p>`).join('');

function loadAutoTr() { try { return localStorage.getItem(AUTO_TR_KEY) === '1'; } catch { return false; } }
function saveAutoTr(v) { try { localStorage.setItem(AUTO_TR_KEY, v ? '1' : '0'); } catch { /* ignore */ } }
function loadUserGloss() {
  try {
    const o = JSON.parse(localStorage.getItem(USER_GLOSS_KEY) || '{}');
    return { glossary: o.glossary || {}, preserve_terms: Array.isArray(o.preserve_terms) ? o.preserve_terms : [] };
  } catch { return { glossary: {}, preserve_terms: [] }; }
}
function saveUserGloss(g) {
  try { localStorage.setItem(USER_GLOSS_KEY, JSON.stringify(g)); } catch { /* ignore */ }
}

const CSS = `
.st-launch{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.st-fab-demo{width:46px;height:46px;border-radius:var(--radius-full);background:var(--accent-tint);color:var(--accent-primary);border:1px solid var(--border-accent);display:grid;place-items:center;font-size:20px;font-weight:700;flex:none}
.st-launch-info{flex:1;min-width:240px}
.st-launch-info strong{display:block;font-size:15px;font-weight:600;color:var(--text-primary)}
.st-launch-info span{display:block;margin-top:3px;font-size:13px;color:var(--text-secondary);line-height:1.5}
.st-tabs{display:inline-flex;gap:4px;padding:4px;border-radius:var(--radius-sm);background:var(--bg-surface-secondary);border:1px solid var(--border-primary);overflow-x:auto;scrollbar-width:none;max-width:100%}
.st-tabs button{border:0;background:transparent;padding:7px 14px;border-radius:var(--radius-xs);font:inherit;font-size:13px;font-weight:500;color:var(--text-secondary);cursor:pointer;white-space:nowrap;transition:all var(--transition-fast)}
.st-tabs button:hover{color:var(--text-primary)}
.st-tabs button.on{background:var(--bg-surface);color:var(--text-primary);font-weight:600;box-shadow:var(--shadow-xs)}
.st-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(330px,1fr);gap:16px;align-items:start}
@media(max-width:1100px){.st-grid{grid-template-columns:1fr}}
.st-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.st-batch{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px 10px;border-radius:var(--radius-sm);background:var(--bg-surface-secondary);border:1px solid var(--border-subtle);margin-bottom:12px}
.st-bitem{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:var(--radius-full);border:1px solid var(--border-primary);background:var(--bg-surface);font-size:12px;color:var(--text-secondary);cursor:pointer;max-width:180px}
.st-bitem span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.st-bitem.on{border-color:var(--border-accent);background:var(--accent-tint);color:var(--accent-primary);font-weight:600}
.st-bitem.done{border-color:var(--status-success);color:var(--status-success)}
.st-bitem.err{border-color:var(--status-error);color:var(--status-error)}
.st-stage-wrap{display:flex;flex-direction:column;gap:8px;align-items:center}
.st-stage{position:relative;display:inline-block;max-width:100%;user-select:none;touch-action:none;cursor:crosshair;line-height:0;border:1px solid var(--border-primary);border-radius:var(--radius-sm);overflow:hidden;background:var(--bg-surface-secondary)}
.st-stage img{max-width:100%;max-height:62vh;display:block;pointer-events:none}
.st-rect{position:absolute;border:2px solid var(--accent-primary);box-shadow:0 0 0 9999px rgba(0,0,0,.48);pointer-events:none;z-index:3}
.st-rect-dim{position:absolute;top:-24px;left:0;background:var(--bg-surface);color:var(--accent-primary);border:1px solid var(--border-accent);font-size:11px;font-weight:600;padding:2px 7px;border-radius:var(--radius-xs);white-space:nowrap;line-height:1.3;box-shadow:var(--shadow-xs)}
.st-ovimg{position:absolute;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;pointer-events:none;z-index:2}
.st-cmp-line{position:absolute;top:0;bottom:0;width:2px;background:var(--accent-primary);pointer-events:none;z-index:4;box-shadow:0 0 6px rgba(0,0,0,.35)}
.st-ovb{position:absolute;background:rgba(255,255,255,.96);color:#111;border-radius:3px;padding:1px 3px;line-height:1.2;box-shadow:0 0 0 1px var(--border-accent);overflow:hidden;word-break:break-word;pointer-events:auto;cursor:default;z-index:2}
.st-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.st-row label{font-size:12.5px;color:var(--text-secondary)}
.st-select{font:inherit;font-size:13px;padding:6px 9px;border:1px solid var(--border-primary);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--text-primary)}
.st-select:focus{border-color:var(--border-focus);outline:none}
.st-seg{display:inline-flex;border:1px solid var(--border-primary);border-radius:var(--radius-sm);background:var(--bg-surface-secondary);padding:2px;gap:2px}
.st-seg button{border:0;background:transparent;padding:5px 10px;border-radius:var(--radius-xs);font:inherit;font-size:12.5px;cursor:pointer;color:var(--text-secondary);transition:all var(--transition-fast)}
.st-seg button.on{background:var(--bg-surface);color:var(--accent-primary);font-weight:600;box-shadow:var(--shadow-xs)}
.st-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.st-chip{border:1px solid var(--border-primary);background:var(--bg-surface-secondary);color:var(--text-secondary);border-radius:var(--radius-full);padding:3px 10px;font:inherit;font-size:12px;font-weight:500;cursor:pointer;transition:all var(--transition-fast)}
.st-chip:hover{color:var(--text-primary);border-color:var(--border-strong)}
.st-chip.on{background:var(--accent-tint);color:var(--accent-primary);border-color:var(--border-accent);font-weight:600}
.st-toggle{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-secondary);cursor:pointer}
.st-toggle input{width:15px;height:15px;accent-color:var(--accent-primary);cursor:pointer}
.st-out{font-size:14px;line-height:1.65;white-space:pre-wrap;word-break:break-word;max-height:48vh;overflow:auto;background:var(--bg-input);border:1px solid var(--border-primary);border-radius:var(--radius-sm);padding:12px 14px;color:var(--text-primary)}
.st-out p{margin:0 0 10px}
.st-out p:last-child{margin-bottom:0}
.st-ocr-edit{width:100%;font:inherit;font-size:13px;padding:7px 9px;border:1px solid var(--border-primary);border-radius:var(--radius-xs);background:var(--bg-surface);color:var(--text-primary);margin-bottom:6px;resize:vertical}
.st-ocr-preview{margin-top:10px;padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-surface-secondary);border:1px solid var(--border-subtle);font-size:12.5px;color:var(--text-secondary);max-height:150px;overflow:auto;white-space:pre-wrap}
.st-qr-banner{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 12px;border-radius:var(--radius-sm);background:var(--accent-tint);border:1px solid var(--border-accent);margin-bottom:10px;font-size:12.5px;color:var(--text-primary)}
.st-muted{color:var(--text-muted);font-size:12.5px}
.st-warn{background:var(--status-warning-tint);color:var(--status-warning);border-radius:var(--radius-sm);padding:8px 11px;font-size:12.5px;margin-top:10px;line-height:1.45}
.st-err{background:var(--status-error-tint);color:var(--status-error);border-radius:var(--radius-sm);padding:10px 12px;font-size:13px}
.st-badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:3px 9px;border-radius:var(--radius-full);background:var(--status-success-tint);color:var(--status-success);font-weight:600}
.st-badge.bad{background:var(--status-error-tint);color:var(--status-error)}
.st-spin{width:15px;height:15px;border:2px solid var(--border-strong);border-top-color:var(--accent-primary);border-radius:50%;animation:stspin .8s linear infinite;display:inline-block;vertical-align:-3px;margin-right:8px}
@keyframes stspin{to{transform:rotate(360deg)}}
.st-table{width:100%;border-collapse:collapse;font-size:13px}
.st-table td{padding:9px 6px;border-top:1px solid var(--border-subtle);vertical-align:middle}
.st-ta{width:100%;min-height:105px;font:inherit;font-size:13px;padding:9px 10px;border:1px solid var(--border-primary);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--text-primary);resize:vertical}
.st-code{font-family:var(--font-mono);font-size:12px;background:var(--bg-surface-secondary);border:1px solid var(--border-subtle);padding:2px 6px;border-radius:var(--radius-xs);word-break:break-all}
.st-steps{margin:8px 0 0 18px;padding:0;font-size:13.5px;line-height:1.8;color:var(--text-secondary)}
.st-steps b{color:var(--text-primary)}
.st-steps a{color:var(--accent-primary);font-weight:500}
.st-prov{padding:14px 0;border-top:1px solid var(--border-subtle)}
.st-lightbox{position:fixed;inset:0;z-index:9700;background:rgba(0,0,0,.78);backdrop-filter:blur(6px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;gap:12px}
.st-lightbox-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-primary);border-radius:var(--radius-full);padding:6px 14px;box-shadow:var(--shadow-lg)}
.st-lightbox-scroll{max-width:96vw;max-height:84vh;overflow:auto;border-radius:var(--radius-sm);border:1px solid var(--border-primary);background:var(--bg-surface)}
.st-lightbox-scroll img{display:block;max-width:none}
`;

export const screenTranslatorModule = {
  id: 'screen_translator',
  name: 'Screen Translator',
  route: '/screen-translator',
  icon: '🈯',
  category: 'Ngôn ngữ & Dịch',
  description: 'Chọn một vùng màn hình, đọc chữ và dịch ngay trên máy.',
  status: 'active',

  _s: null,

  render(el) {
    this.unmount(el);
    if (!document.getElementById('st-css')) {
      const st = document.createElement('style');
      st.id = 'st-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    this._s = {
      el,
      tab: 'translate',
      token: null,
      caps: null,
      img: null,
      rect: null,
      job: null,
      lastJobId: null,
      ocrPreview: [],
      editingOcr: false,
      result: null,
      showOriginal: false,
      mode: 'overlay',
      view: 'tr',
      cmp: 50,
      target: 'vi',
      preset: 'default',
      autoTranslate: loadAutoTr(),
      userGloss: loadUserGloss(),
      batch: [], // [{id, file, url, w, h, status, result, jobId, error}]
      batchIdx: -1,
      batchRunning: false,
      error: null,
      code: null,
      stage: null,
      poll: null,
      sseAbort: null,
      testing: {},
    };
    this._paste = (e) => {
      const files = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/'));
      if (files.length && this._s?.tab === 'translate') {
        e.preventDefault();
        this._ingestFiles(files);
      }
    };
    document.addEventListener('paste', this._paste);
    this._draw();
    this._init();
  },

  unmount() {
    if (this._paste) { document.removeEventListener('paste', this._paste); this._paste = null; }
    if (this._s?.poll) clearTimeout(this._s.poll);
    this._s?.sseAbort?.abort();
    if (this._s?.batch) {
      for (const b of this._s.batch) { if (b.url) URL.revokeObjectURL(b.url); }
    } else if (this._s?.img?.url) {
      URL.revokeObjectURL(this._s.img.url);
    }
    document.querySelector('.st-lightbox')?.remove();
    window.speechSynthesis?.cancel?.();
    this._s = null;
  },

  async _call(path, opts = {}) {
    const s = this._s;
    if (!s.token) {
      const p = await (await fetch(`${API}/pair`, { method: 'POST' })).json();
      if (!p.token) throw Object.assign(new Error(p.error || 'Không ghép nối được'), { code: p.code });
      s.token = p.token;
    }
    const r = await fetch(`${API}${path}`, { ...opts, headers: { ...(opts.headers || {}), 'X-ST-Token': s.token } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) throw Object.assign(new Error(d.error || `HTTP ${r.status}`), { code: d.code });
    return d;
  },

  async _init() {
    try {
      const c = await this._call('/capabilities');
      this._call('/warm', { method: 'POST' }).catch(() => {});
      if (!this._s) return;
      Object.assign(this._s, { caps: c, target: c.settings.target_lang, mode: c.settings.display_mode });
    } catch (e) {
      if (!this._s) return;
      this._s.error = e.message;
      this._s.code = e.code;
    }
    this._draw();
  },

  _presets() {
    return this._s?.caps?.presets?.length ? this._s.caps.presets : DEFAULT_PRESETS;
  },

  _draw() {
    const s = this._s;
    if (!s) return;
    const hero = pageHero(this, {
      title: 'Screen <span class="thin">Translator</span>',
      sub: 'Chụp trực tiếp hoặc dán nhiều ảnh vùng màn hình: OCR lai + SSE streaming, đổi ngôn ngữ không cần OCR lại, sửa chữ OCR, tự dò mã QR và đọc thành tiếng.',
      word: '譯',
      meta: ['Snipping + Batch', 'SSE Streaming', 'Auto-QR + TTS'],
    });
    const tabs = [['translate', 'Dịch ảnh'], ['settings', 'Cài đặt & từ điển'], ['apps', 'Ứng dụng & tiện ích']];
    const hasExe = s.caps?.exe_available !== false;
    const dlHref = hasExe ? `${API}/download/exe` : `${API}/download/desktop`;
    const dlLabel = hasExe ? 'Tải Windows (.exe)' : 'Tải Windows (.zip)';

    s.el.innerHTML = `${hero}
      <div class="mp-body">
        <div class="mp-panel st-launch">
          <div class="st-fab-demo">文</div>
          <div class="st-launch-info">
            <strong>Nút nổi dịch màn hình</strong>
            <span><b>Ctrl+Alt+T</b> chọn vùng cắt (tự bắt luôn mã QR nếu có) · <b>Ctrl+Alt+C</b> dịch nhanh chữ vừa copy trên mọi ứng dụng Windows.</span>
            <div id="stLaunchMsg" class="st-muted" style="margin-top:4px"></div>
          </div>
          <div class="st-row">
            <button type="button" class="btn btn-primary btn-sm" id="stLaunch">${svgIcon('pin', 14, 2)} Bật nút nổi</button>
            <a class="btn btn-secondary btn-sm" href="${dlHref}">${svgIcon('download', 14, 2)} ${dlLabel}</a>
          </div>
        </div>

        <div>
          <div class="st-tabs" role="tablist">${tabs.map(([k, v]) => `<button type="button" role="tab" aria-selected="${s.tab === k}" data-tab="${k}" class="${s.tab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
        </div>

        <div id="stBody"></div>
      </div>`;

    s.el.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { s.tab = b.dataset.tab; this._draw(); }; });
    s.el.querySelector('#stLaunch').onclick = () => this._launchDesktop();

    const body = s.el.querySelector('#stBody');
    if (s.tab === 'translate') this._drawTranslate(body);
    else if (s.tab === 'settings') this._drawSettings(body);
    else this._drawApps(body);
  },

  async _launchDesktop() {
    const s = this._s;
    const msg = s.el.querySelector('#stLaunchMsg');
    if (s.caps?.local) {
      try {
        await this._call('/launch-desktop', { method: 'POST' });
        if (msg) msg.textContent = 'Đã bật ứng dụng Windows. Nút tròn 文 nằm ở mép phải (Ctrl+Alt+T chọn vùng · Ctrl+Alt+C dịch clipboard).';
        toast('Đã bật nút nổi Screen Translator trên Windows!', 'success');
        return;
      } catch (e) {
        if (e.code !== 'local_only') {
          if (msg) msg.textContent = e.message;
          toast(e.message, 'error');
          return;
        }
      }
    }
    let left = false;
    const onBlur = () => { left = true; };
    window.addEventListener('blur', onBlur, { once: true });
    location.href = 'zeroxai-st://start';
    setTimeout(() => {
      window.removeEventListener('blur', onBlur);
      const m = s.el.querySelector('#stLaunchMsg');
      if (m) m.innerHTML = left
        ? 'Đã mở. Nút tròn <b>文</b> nằm ở mép phải màn hình.'
        : 'Máy này chưa cài ứng dụng: bấm <b>Tải Windows (.exe)</b>, chạy một lần để dùng nút <b>Bật nút nổi</b>.';
    }, 1500);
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
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) throw new Error('Không chuyển được khung hình sang PNG.');
      this._ingestFiles([new File([blob], 'screen-capture.png', { type: 'image/png' })]);
      toast(`Đã chụp màn hình (${w}×${h} px). Kéo chuột chọn vùng cần dịch!`, 'success');
    } catch (err) {
      if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') {
        toast('Không chụp được màn hình: ' + (err.message || err), 'error');
      }
    } finally {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    }
  },

  // ── Dịch ảnh ──────────────────────────────────────────────
  _drawTranslate(body) {
    const s = this._s;
    const tr = s.caps?.translation;
    const status = !s.caps
      ? (s.error ? `<span class="st-badge bad">${esc(s.error)}</span>` : '<span class="st-muted">Đang kiểm tra model…</span>')
      : tr.ok
        ? `<span class="st-badge">● ${tr.local ? 'Cục bộ · ' : ''}${esc(tr.model)}</span>`
        : `<span class="st-badge bad">Chưa dịch được: ${esc(tr.error)}</span>`;

    const batchHtml = s.batch.length > 1 ? `
      <div class="st-batch">
        <span class="st-muted" style="font-weight:600">Hàng đợi (${s.batch.length}/${MAX_BATCH}):</span>
        ${s.batch.map((b, i) => `
          <button type="button" class="st-bitem ${i === s.batchIdx ? 'on' : ''} ${b.status === 'done' ? 'done' : ''} ${b.status === 'error' ? 'err' : ''}" data-bidx="${i}" title="${esc(b.file.name)}">
            <span>${b.status === 'done' ? '✓ ' : b.status === 'running' ? '… ' : ''}${esc(b.file.name)}</span>
          </button>`).join('')}
        <div style="margin-left:auto;display:flex;gap:6px">
          <button type="button" class="btn btn-primary btn-sm" id="stBatchRun" ${s.batchRunning || !s.caps?.translation?.ok ? 'disabled' : ''}>${s.batchRunning ? 'Đang chạy…' : 'Dịch tất cả'}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="stBatchDocx" ${s.batch.some((x) => x.result) ? '' : 'disabled'}>Xuất tất cả (.docx)</button>
        </div>
      </div>` : '';

    body.innerHTML = `<div class="st-grid">
      <div class="mp-panel">
        ${panelHead('01', 'Ảnh &', 'khoanh vùng dịch')}
        <div class="st-toolbar">
          <button type="button" class="btn btn-primary btn-sm" id="stCapture">${svgIcon('eye', 14, 2)} Chụp màn hình</button>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/bmp" multiple hidden id="stPickFile" />
          <button type="button" class="btn btn-secondary btn-sm" id="stPickBtn">${svgIcon('upload', 14, 2)} Chọn ảnh (1–10)</button>
          <label class="st-toggle" style="margin-left:auto;">
            <input type="checkbox" id="stAutoTr" ${s.autoTranslate ? 'checked' : ''} />
            <span>Tự dịch khi kéo xong</span>
          </label>
        </div>
        ${batchHtml}
        <div id="stImgArea"></div>
      </div>

      <div class="mp-panel">
        ${panelHead('02', 'Bản dịch', '', status)}
        <div class="st-chips">
          ${QUICK_LANGS.map((code) => `<button type="button" class="st-chip ${code === s.target ? 'on' : ''}" data-qlang="${code}">${esc(LANGS[code])}</button>`).join('')}
        </div>
        <div class="st-row" style="margin-bottom:12px">
          <select id="stTarget" class="st-select" aria-label="Ngôn ngữ đích">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === s.target ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <select id="stPreset" class="st-select" aria-label="Phong cách dịch">${this._presets().map((p) => `<option value="${esc(p.id)}" ${p.id === s.preset ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select>
          <span class="st-seg" role="group" aria-label="Cách hiển thị">
            <button type="button" data-mode="overlay" class="${s.mode !== 'popup' ? 'on' : ''}">Ảnh dịch</button>
            <button type="button" data-mode="popup" class="${s.mode === 'popup' ? 'on' : ''}">Chỉ chữ</button>
          </span>
        </div>
        <div id="stOut"></div>
      </div></div>`;

    body.querySelector('#stCapture')?.addEventListener('click', () => this._captureScreen());
    body.querySelector('#stPickBtn')?.addEventListener('click', () => body.querySelector('#stPickFile')?.click());
    body.querySelector('#stPickFile')?.addEventListener('change', (e) => {
      if (e.target.files?.length) this._ingestFiles([...e.target.files]);
      e.target.value = '';
    });
    body.querySelector('#stAutoTr')?.addEventListener('change', (e) => {
      s.autoTranslate = !!e.target.checked;
      saveAutoTr(s.autoTranslate);
    });
    body.querySelector('#stTarget').onchange = (e) => this._changeTargetOrPreset(e.target.value, s.preset);
    body.querySelector('#stPreset').onchange = (e) => this._changeTargetOrPreset(s.target, e.target.value);
    body.querySelectorAll('[data-qlang]').forEach((b) => { b.onclick = () => this._changeTargetOrPreset(b.dataset.qlang, s.preset); });
    body.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { s.mode = b.dataset.mode; this._draw(); }; });
    body.querySelectorAll('[data-bidx]').forEach((b) => { b.onclick = () => this._selectBatchItem(Number(b.dataset.bidx)); });
    body.querySelector('#stBatchRun')?.addEventListener('click', () => this._runBatch());
    body.querySelector('#stBatchDocx')?.addEventListener('click', () => this._exportBatchDocx());

    this._drawImage(body.querySelector('#stImgArea'));
    this._drawOut(body.querySelector('#stOut'));
  },

  _changeTargetOrPreset(target, preset) {
    const s = this._s;
    const changed = target !== s.target || preset !== s.preset;
    s.target = target;
    s.preset = preset;
    if (changed && s.lastJobId && s.result && !s.job) {
      this._retranslate();
    } else {
      this._draw();
    }
  },

  _drawImage(area) {
    const s = this._s;
    if (!s.img) {
      area.innerHTML = `<label class="mp-drop" id="stDrop"><input type="file" accept="image/png,image/jpeg,image/webp,image/bmp" multiple hidden id="stFile">
        <div class="mp-drop-ic">${svgIcon('text', 24, 1.8)}</div>
        <div class="mp-drop-title">Dán ảnh chụp màn hình (<u>Ctrl+V</u>) hoặc <u>bấm chọn 1–10 ảnh</u></div>
        <div class="mp-drop-sub">Hỗ trợ PNG, JPG, WebP, BMP. Tự động nhận diện chữ dọc CJK, bảng nhiều cột & mã QR.</div></label>`;
      const drop = area.querySelector('#stDrop');
      area.querySelector('#stFile').onchange = (e) => e.target.files?.length && this._ingestFiles([...e.target.files]);
      drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('drag-over'); };
      drop.ondragleave = () => drop.classList.remove('drag-over');
      drop.ondrop = (e) => {
        e.preventDefault();
        drop.classList.remove('drag-over');
        const files = [...(e.dataTransfer?.files || [])].filter((x) => x.type.startsWith('image/'));
        if (files.length) this._ingestFiles(files);
      };
      return;
    }

    const busy = !!s.job;
    area.innerHTML = `<div class="st-stage-wrap">
      <div class="st-stage" id="stStage"><img src="${s.img.url}" alt="Ảnh cần dịch" draggable="false"></div>
      <div class="st-row" style="width:100%;margin-top:6px">
        <button type="button" class="btn btn-primary btn-sm" id="stGo" ${busy || !s.caps?.translation?.ok ? 'disabled' : ''}>${svgIcon('spark', 14, 2)} <span id="stGoLbl">${s.rect ? 'Dịch vùng đã chọn' : 'Dịch toàn bộ ảnh'}</span></button>
        <button type="button" class="btn btn-secondary btn-sm" id="stClear" style="display:${s.rect ? 'inline-flex' : 'none'}">Bỏ chọn vùng</button>
        ${s.result?.translatedImage ? `<button type="button" class="btn btn-secondary btn-sm" id="stZoom">${svgIcon('search', 13, 2)} Phóng to</button>` : ''}
        <button type="button" class="btn btn-secondary btn-sm" id="stNew" ${busy ? 'disabled' : ''}>Xóa ảnh</button>
        <span class="st-muted" id="stDimInfo" style="margin-left:auto">${s.img.w} × ${s.img.h} px${s.rect ? ` · Vùng: ${s.rect.w}×${s.rect.h}` : ''}</span>
      </div></div>`;

    const stage = area.querySelector('#stStage');
    const img = stage.querySelector('img');
    const goLbl = area.querySelector('#stGoLbl');
    const clearBtn = area.querySelector('#stClear');
    const dimInfo = area.querySelector('#stDimInfo');
    const k = () => img.clientWidth / s.img.w;

    const syncControls = () => {
      if (goLbl) goLbl.textContent = s.rect ? 'Dịch vùng đã chọn' : 'Dịch toàn bộ ảnh';
      if (clearBtn) clearBtn.style.display = s.rect ? 'inline-flex' : 'none';
      if (dimInfo) dimInfo.textContent = `${s.img.w} × ${s.img.h} px${s.rect ? ` · Vùng: ${s.rect.w}×${s.rect.h}` : ''}`;
    };

    const box = (r, cls = 'st-rect') => {
      const d = document.createElement('div');
      d.className = cls;
      Object.assign(d.style, { left: `${r.x * k()}px`, top: `${r.y * k()}px`, width: `${r.w * k()}px`, height: `${r.h * k()}px` });
      if (cls === 'st-rect') {
        const lbl = document.createElement('span');
        lbl.className = 'st-rect-dim';
        lbl.textContent = `${r.w} × ${r.h} px`;
        lbl.style.top = r.y * k() > 28 ? '-24px' : `${r.h * k() + 4}px`;
        d.appendChild(lbl);
      }
      return d;
    };

    const paint = () => {
      stage.querySelectorAll('.st-rect,.st-ovb,.st-ovimg,.st-cmp-line').forEach((n) => n.remove());
      if (s.rect && !(s.result?.translatedImage && s.mode !== 'popup' && s.view !== 'orig')) {
        stage.appendChild(box(s.rect));
      }
      if (s.result?.translatedImage && s.mode !== 'popup') {
        if (s.view === 'orig') return;
        const off = s.result._offset || { x: 0, y: 0 };
        const im2 = document.createElement('img');
        im2.className = 'st-ovimg';
        im2.src = s.result.translatedImage;
        im2.alt = 'Ảnh đã dịch';
        im2.draggable = false;
        Object.assign(im2.style, { left: `${off.x * k()}px`, top: `${off.y * k()}px`, width: `${s.result.imageWidth * k()}px`, height: `${s.result.imageHeight * k()}px` });
        if (s.view === 'cmp') {
          const pct = s.cmp ?? 50;
          im2.style.clipPath = `inset(0 0 0 ${pct}%)`;
          const line = document.createElement('div');
          line.className = 'st-cmp-line';
          line.style.left = `${(off.x + (s.result.imageWidth * pct) / 100) * k()}px`;
          stage.appendChild(line);
        }
        stage.appendChild(im2);
      } else if (s.result && s.mode === 'overlay') {
        const off = s.result._offset || { x: 0, y: 0 };
        for (const p of s.result.paragraphs) {
          const bb = p.boundingBox;
          const d = box({ x: bb.x + off.x, y: bb.y + off.y, w: Math.max(bb.width, 20), h: bb.height }, 'st-ovb');
          d.style.height = 'auto';
          d.style.minHeight = `${bb.height * k()}px`;
          d.dir = 'auto';
          d.innerHTML = paraHtml(p, s.showOriginal);
          d.title = s.showOriginal ? (p.translatedText || '') : p.text;
          d.style.cssText += `;${paraCss(p, 10, 40)}${paraColors(p)}`;
          stage.appendChild(d);
          let fs = Math.max(10, Math.min(40, (p.style?.size || ((bb.height / Math.max(1, p.blockIds.length)) * 0.8)) * k()));
          d.style.fontSize = `${fs}px`;
          while (d.scrollHeight > bb.height * k() + 2 && fs > 10) { fs -= 1; d.style.fontSize = `${fs}px`; }
        }
      }
    };

    img.onload = paint;
    if (img.complete) paint();

    let a = null;
    stage.onpointerdown = (e) => {
      if (busy || e.button !== 0) return;
      const b = img.getBoundingClientRect();
      a = { x: (e.clientX - b.left) / k(), y: (e.clientY - b.top) / k() };
      stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove = (e) => {
      if (!a) return;
      const b = img.getBoundingClientRect();
      const x = Math.min(Math.max(0, (e.clientX - b.left) / k()), s.img.w);
      const y = Math.min(Math.max(0, (e.clientY - b.top) / k()), s.img.h);
      s.rect = { x: Math.round(Math.min(a.x, x)), y: Math.round(Math.min(a.y, y)), w: Math.round(Math.abs(x - a.x)), h: Math.round(Math.abs(y - a.y)) };
      paint();
      syncControls();
    };
    stage.onpointerup = () => {
      if (!a) return;
      a = null;
      if (s.rect && (s.rect.w < 12 || s.rect.h < 12)) s.rect = null;
      paint();
      syncControls();
      if (s.rect && s.autoTranslate && s.caps?.translation?.ok && !s.job) this._translate();
    };
    stage.onpointercancel = () => { a = null; paint(); syncControls(); };

    area.querySelector('#stGo').onclick = () => this._translate();
    clearBtn?.addEventListener('click', () => { s.rect = null; paint(); syncControls(); });
    area.querySelector('#stZoom')?.addEventListener('click', () => this._openLightbox());
    area.querySelector('#stNew').onclick = () => {
      for (const b of s.batch) { if (b.url) URL.revokeObjectURL(b.url); }
      Object.assign(s, { img: null, rect: null, result: null, lastJobId: null, ocrPreview: [], editingOcr: false, error: null, batch: [], batchIdx: -1 });
      this._draw();
    };
  },

  _openLightbox() {
    const s = this._s;
    if (!s?.result?.translatedImage) return;
    document.querySelector('.st-lightbox')?.remove();
    let zoom = 100;
    const bg = document.createElement('div');
    bg.className = 'st-lightbox';
    bg.innerHTML = `
      <div class="st-lightbox-bar">
        <strong style="font-size:13px">Xem phóng to ảnh dịch</strong>
        <button type="button" class="btn btn-secondary btn-sm" data-z="100">100%</button>
        <button type="button" class="btn btn-secondary btn-sm" data-z="150">150%</button>
        <button type="button" class="btn btn-secondary btn-sm" data-z="200">200%</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stLbClose">Đóng (Esc)</button>
      </div>
      <div class="st-lightbox-scroll"><img id="stLbImg" src="${s.result.translatedImage}" alt="Ảnh dịch phóng to" style="width:${s.result.imageWidth}px" /></div>`;
    document.body.appendChild(bg);
    const im = bg.querySelector('#stLbImg');
    const close = () => { document.removeEventListener('keydown', onKey); bg.remove(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    bg.querySelector('#stLbClose').onclick = close;
    bg.querySelectorAll('[data-z]').forEach((b) => {
      b.onclick = () => { zoom = Number(b.dataset.z); im.style.width = `${Math.round((s.result.imageWidth * zoom) / 100)}px`; };
    });
  },

  _drawOut(out) {
    const s = this._s;
    if (s.job) {
      const preview = s.ocrPreview?.length
        ? `<div class="st-ocr-preview"><b>Chữ OCR vừa đọc được (AI đang dịch…):</b>\n${s.ocrPreview.map((p) => esc(p.text)).join('\n')}</div>`
        : '';
      out.innerHTML = `<div style="padding:10px 0;font-weight:500"><span class="st-spin"></span>${esc(STAGES[s.stage] || 'Đang xử lý…')}</div>
        <div class="st-muted">Tách khóa OCR & API ngoài giúp phản hồi nhanh hơn.</div>
        ${preview}
        <div class="st-row" style="margin-top:12px"><button type="button" class="btn btn-secondary btn-sm" id="stCancel">Huỷ</button></div>`;
      out.querySelector('#stCancel').onclick = () => { s.sseAbort?.abort(); this._call(`/jobs/${s.job}/cancel`, { method: 'POST' }).catch(() => {}); };
      return;
    }
    if (s.error && s.caps) {
      out.innerHTML = `<div class="st-err">${esc(s.error)}</div>`;
      return;
    }
    if (!s.result) {
      out.innerHTML = `<div class="st-muted" style="padding:10px 0;line-height:1.6">${s.img ? 'Kéo chọn vùng chữ rồi bấm <b>Dịch</b> (hoặc bật <b>Tự dịch khi kéo xong</b>).' : 'Chưa có ảnh. Bấm <b>Chụp màn hình</b>, chọn 1–10 ảnh hoặc dán <b>Ctrl+V</b>.'}</div>`;
      return;
    }

    const r = s.result;
    const paras = r.paragraphs || [];
    const text = (orig) => paras.map((p) => (orig || !p.translatedText ? p.text : p.translatedText)).join('\n\n');
    const src = r.sourceLanguage ? (LANGS[r.sourceLanguage] || r.sourceLanguage) : 'không rõ';
    const metaTags = [
      `<b>${esc(src)}</b> → <b>${esc(LANGS[r.targetLanguage])}</b>`,
      `${((r.processingMetrics?.totalMs || 0) / 1000).toFixed(1)}s`,
      r.cached ? 'Cache RAM' : (r.processingMetrics?.reusedOcr ? 'Không OCR lại' : ''),
    ].filter(Boolean).join(' · ');

    const qrBanner = (r.qrCodes || []).map((q) => {
      const safeUrl = isHttpUrl(q.safe_url) ? q.safe_url : null;
      return `<div class="st-qr-banner">
        <span>Phát hiện mã QR: <b>${esc(q.domain || q.text.slice(0, 60))}</b></span>
        <span style="display:flex;gap:6px">
          ${safeUrl ? `<a class="btn btn-primary btn-sm" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${svgIcon('arrow', 12, 2)} Mở link QR</a>` : ''}
          <button type="button" class="btn btn-secondary btn-sm" data-qr-copy="${esc(q.text)}">Chép QR</button>
        </span>
      </div>`;
    }).join('');

    const contentHtml = s.editingOcr
      ? `<div style="margin-bottom:10px">
          <div class="st-muted" style="margin-bottom:6px">Sửa nhanh đoạn chữ OCR nhận nhầm rồi bấm <b>Dịch lại sau khi sửa</b>:</div>
          ${paras.map((p) => `<textarea class="st-ocr-edit" rows="2" data-ocr-id="${esc(p.id)}">${esc(p.text)}</textarea>`).join('')}
          <div class="st-row">
            <button type="button" class="btn btn-primary btn-sm" id="stApplyOcr">Dịch lại sau khi sửa</button>
            <button type="button" class="btn btn-secondary btn-sm" id="stCancelOcr">Huỷ sửa</button>
          </div>
        </div>`
      : `<div class="st-out">${paras.length ? paras.map((p) => `<p dir="auto" style="${paraCss(p, 12, 20, 0.8)}">${paraHtml(p, s.showOriginal)}</p>`).join('') : '<span class="st-muted">Không tìm thấy chữ.</span>'}</div>`;

    out.innerHTML = `<div class="st-muted" style="margin-bottom:10px">${metaTags}</div>
      ${qrBanner}
      ${r.translatedImage && s.mode !== 'popup' ? `<div class="st-row" style="margin-bottom:10px">
        <span class="st-seg" role="group" aria-label="Xem ảnh">
          <button type="button" data-view="tr" class="${(s.view || 'tr') === 'tr' ? 'on' : ''}">Bản dịch</button>
          <button type="button" data-view="orig" class="${s.view === 'orig' ? 'on' : ''}">Gốc</button>
          <button type="button" data-view="cmp" class="${s.view === 'cmp' ? 'on' : ''}">So sánh</button>
        </span>
        ${s.view === 'cmp' ? `<input type="range" id="stCmp" min="0" max="100" value="${s.cmp ?? 50}" aria-label="Thanh so sánh trước/sau" style="width:125px;accent-color:var(--accent-primary)">` : ''}
        <button type="button" class="btn btn-secondary btn-sm" id="stCopyImg">${svgIcon('copy', 13, 2)} Chép ảnh</button>
        <a class="btn btn-secondary btn-sm" id="stSave" href="${r.translatedImage}" download="ban-dich.png">${svgIcon('download', 13, 2)} Lưu ảnh</a>
      </div>` : ''}
      ${contentHtml}
      ${r.warnings?.length ? `<div class="st-warn">${r.warnings.map(esc).join('<br>')}</div>` : ''}
      <div class="st-row" style="margin-top:12px">
        <button type="button" class="btn btn-primary btn-sm" id="stCopy" ${paras.some((p) => p.translatedText) ? '' : 'disabled'}>${svgIcon('copy', 13, 2)} Chép dịch</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stCopyO">Chép gốc</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stToggle">${s.showOriginal ? 'Xem dịch' : 'Xem gốc'}</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stEditOcr" ${s.lastJobId && paras.length ? '' : 'disabled'}>${svgIcon('edit', 13, 2)} Sửa OCR</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stSpeak" ${paras.length ? '' : 'disabled'}>${svgIcon('voxcpm', 13, 2)} Nghe</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stVox" ${paras.length ? '' : 'disabled'}>VoxCPM</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stDocx" ${paras.length ? '' : 'disabled'}>${svgIcon('file', 13, 2)} Word</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stAskAi" ${paras.length ? '' : 'disabled'}>${svgIcon('spark', 13, 2)} Hỏi AI</button>
        <button type="button" class="btn btn-secondary btn-sm" id="stAgain">${svgIcon('refresh', 13, 2)} Dịch lại</button>
      </div>`;

    out.querySelectorAll('[data-qr-copy]').forEach((b) => {
      b.onclick = async () => { await navigator.clipboard.writeText(b.dataset.qrCopy || '').catch(() => {}); toast('Đã chép nội dung mã QR!', 'success'); };
    });
    const copy = (orig) => copyRich(text(orig), richHtml(paras, orig))
      .then(() => toast(orig ? 'Đã sao chép văn bản gốc!' : 'Đã sao chép bản dịch (giữ định dạng)!', 'success'));
    out.querySelector('#stCopy').onclick = () => copy(false);
    out.querySelector('#stCopyO').onclick = () => copy(true);
    out.querySelector('#stToggle').onclick = () => { s.showOriginal = !s.showOriginal; this._draw(); };
    out.querySelector('#stEditOcr')?.addEventListener('click', () => { s.editingOcr = !s.editingOcr; this._drawOut(out); });
    out.querySelector('#stCancelOcr')?.addEventListener('click', () => { s.editingOcr = false; this._drawOut(out); });
    out.querySelector('#stApplyOcr')?.addEventListener('click', () => {
      const overrides = {};
      out.querySelectorAll('[data-ocr-id]').forEach((ta) => { overrides[ta.dataset.ocrId] = ta.value; });
      s.editingOcr = false;
      this._retranslate(overrides);
    });
    out.querySelector('#stAgain').onclick = () => (s.lastJobId ? this._retranslate() : this._translate());
    out.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => { s.view = b.dataset.view; this._draw(); }; });
    out.querySelector('#stCmp')?.addEventListener('input', (e) => {
      s.cmp = +e.target.value;
      const im2 = s.el.querySelector('.st-ovimg');
      const line = s.el.querySelector('.st-cmp-line');
      if (im2) im2.style.clipPath = `inset(0 0 0 ${s.cmp}%)`;
      if (line && s.result?.imageWidth) {
        const img = s.el.querySelector('#stStage > img');
        const k = img ? img.clientWidth / s.img.w : 1;
        const off = s.result._offset || { x: 0, y: 0 };
        line.style.left = `${(off.x + (s.result.imageWidth * s.cmp) / 100) * k}px`;
      }
    });
    out.querySelector('#stSpeak')?.addEventListener('click', () => {
      if (!window.speechSynthesis) { toast('Trình duyệt không hỗ trợ đọc văn bản.', 'warning'); return; }
      window.speechSynthesis.cancel();
      const txt = text(s.showOriginal);
      if (!txt) return;
      const utt = new SpeechSynthesisUtterance(txt.slice(0, 1200));
      const langCode = s.showOriginal ? (r.sourceLanguage || 'en') : r.targetLanguage;
      utt.lang = SPEECH_LANG[langCode] || langCode;
      window.speechSynthesis.speak(utt);
    });
    out.querySelector('#stVox')?.addEventListener('click', () => {
      const txt = text(false).slice(0, 2000);
      if (!txt) return;
      sessionStorage.setItem('pm_vox_text', txt);
      router.navigate('/VoxCPM');
    });
    out.querySelector('#stCopyImg')?.addEventListener('click', async () => {
      try {
        const blob = await (await fetch(r.translatedImage)).blob();
        await navigator.clipboard.write([new ClipboardItem({
          'image/png': blob,
          'text/html': new Blob([richHtml(paras, false)], { type: 'text/html' }),
          'text/plain': new Blob([text(false)], { type: 'text/plain' }),
        })]);
        toast('Đã sao chép ảnh đã dịch!', 'success');
      } catch { toast('Trình duyệt chặn chép ảnh — dùng nút Lưu ảnh.', 'warning'); }
    });
    out.querySelector('#stDocx')?.addEventListener('click', async () => {
      await this._exportDocx(
        `Bản dịch màn hình (${src} → ${LANGS[r.targetLanguage] || r.targetLanguage})`,
        `## Bản dịch\n${text(false)}\n\n## Văn bản gốc\n${text(true)}`,
        'ban_dich_man_hinh.docx',
      );
    });
    out.querySelector('#stAskAi')?.addEventListener('click', () => {
      workspaceStore.pendingPrompt = {
        content: `Dựa vào đoạn nội dung vừa dịch màn hình dưới đây, hãy giải thích rõ hơn các thuật ngữ quan trọng và tóm tắt ý chính:\n\n${text(false).slice(0, 6000)}`,
        attachments: [],
      };
      router.navigate('/chat');
    });
  },

  async _exportDocx(title, content, filename) {
    try {
      const res = await fetch('/api/export/docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, filename }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast(`Đã tải file ${filename}!`, 'success');
    } catch (err) { toast('Lỗi xuất Word: ' + err.message, 'error'); }
  },

  async _exportBatchDocx() {
    const done = this._s.batch.filter((b) => b.result);
    if (!done.length) return;
    const parts = done.map((b, i) => {
      const paras = b.result.paragraphs || [];
      const tr = paras.map((p) => p.translatedText || p.text).join('\n');
      return `## ${i + 1}. ${b.file.name}\n${tr}`;
    });
    await this._exportDocx(`Bản dịch hàng loạt (${done.length} ảnh)`, parts.join('\n\n'), 'ban_dich_hang_loat.docx');
  },

  async _ingestFiles(files) {
    const s = this._s;
    const valid = files.filter((f) => /^image\/(png|jpeg|webp|bmp)$/.test(f.type)).slice(0, MAX_BATCH);
    if (!valid.length) {
      s.error = 'Chỉ nhận ảnh PNG, JPG, WebP hoặc BMP.';
      this._draw();
      return;
    }
    for (const b of s.batch) { if (b.url) URL.revokeObjectURL(b.url); }
    s.batch = [];
    for (const file of valid) {
      const url = URL.createObjectURL(file);
      const dims = await new Promise((res) => {
        const im = new Image();
        im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight });
        im.onerror = () => res({ w: 0, h: 0 });
        im.src = url;
      });
      if (dims.w > 0) s.batch.push({ file, url, w: dims.w, h: dims.h, status: 'pending', result: null, jobId: null, error: null });
      else URL.revokeObjectURL(url);
    }
    if (!s.batch.length) { s.error = 'Không đọc được ảnh.'; this._draw(); return; }
    this._selectBatchItem(0);
  },

  _selectBatchItem(idx) {
    const s = this._s;
    const b = s.batch[idx];
    if (!b) return;
    s.batchIdx = idx;
    s.img = { file: b.file, url: b.url, w: b.w, h: b.h };
    s.rect = null;
    s.result = b.result;
    s.lastJobId = b.jobId;
    s.error = b.error;
    s.editingOcr = false;
    s.ocrPreview = [];
    this._draw();
  },

  async _runBatch() {
    const s = this._s;
    if (s.batchRunning) return;
    s.batchRunning = true;
    for (let i = 0; i < s.batch.length; i++) {
      if (this._s !== s) break;
      this._selectBatchItem(i);
      s.batch[i].status = 'running';
      await this._translate({ waitForDone: true });
      if (this._s !== s) break;
      s.batch[i].status = s.result ? 'done' : 'error';
      s.batch[i].result = s.result;
      s.batch[i].jobId = s.lastJobId;
      s.batch[i].error = s.error;
    }
    if (this._s === s) { s.batchRunning = false; this._draw(); toast('Đã hoàn thành dịch hàng loạt!', 'success'); }
  },

  async _crop() {
    const s = this._s;
    if (!s.rect) return { blob: s.img.file, offset: { x: 0, y: 0 } };
    const bmp = await createImageBitmap(s.img.file);
    const c = document.createElement('canvas');
    c.width = s.rect.w;
    c.height = s.rect.h;
    c.getContext('2d').drawImage(bmp, s.rect.x, s.rect.y, s.rect.w, s.rect.h, 0, 0, s.rect.w, s.rect.h);
    bmp.close();
    return { blob: await new Promise((r) => c.toBlob(r, 'image/png')), offset: { x: s.rect.x, y: s.rect.y } };
  },

  async _watchJob(jobId, offset) {
    const s = this._s;
    s.sseAbort?.abort();
    const ctrl = new AbortController();
    s.sseAbort = ctrl;

    // Try SSE streaming first (shows early OCR preview while AI translates)
    try {
      const resp = await fetch(`${API}/jobs/${jobId}/events`, {
        headers: { 'X-ST-Token': s.token },
        signal: ctrl.signal,
      });
      if (!resp.ok || !resp.body) throw new Error('SSE unavailable');
      const reader = resp.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (this._s !== s || s.job !== jobId) return;
        buf += dec.decode(value, { stream: true });
        const blocks = buf.split('\n\n');
        buf = blocks.pop() || '';
        for (const blk of blocks) {
          let ev = 'state', dataStr = '';
          for (const ln of blk.split('\n')) {
            if (ln.startsWith('event:')) ev = ln.slice(6).trim();
            else if (ln.startsWith('data:')) dataStr += ln.slice(5).trim();
          }
          if (!dataStr) continue;
          const payload = JSON.parse(dataStr);
          const j = payload.job;
          if (!j) {
            if (ev === 'error') { s.job = null; s.error = payload.error || 'Lỗi SSE'; this._draw(); return; }
            continue;
          }
          if (Array.isArray(j.ocr_preview)) s.ocrPreview = j.ocr_preview;
          if (ev === 'done' || j.state === 'COMPLETED') {
            s.job = null;
            s.lastJobId = j.can_retranslate ? j.id : s.lastJobId;
            s.result = { ...j.result, _offset: offset };
            this._syncCurrentBatch();
            this._draw();
            return;
          }
          if (ev === 'error' || ['FAILED', 'CANCELLED', 'TIMEOUT'].includes(j.state)) {
            s.job = null;
            s.error = j.state === 'CANCELLED' ? 'Đã huỷ.' : (j.error || j.state);
            this._syncCurrentBatch();
            this._draw();
            return;
          }
          s.stage = j.state;
          this._draw();
        }
      }
    } catch (e) {
      if (e?.name === 'AbortError' || this._s !== s || s.job !== jobId) return;
    }

    // Fallback polling
    s.pollErr = 0;
    await new Promise((resolve) => {
      const tick = async () => {
        if (this._s !== s || s.job !== jobId) return resolve();
        try {
          const { job: j } = await this._call(`/jobs/${jobId}`);
          if (this._s !== s) return resolve();
          s.pollErr = 0;
          if (Array.isArray(j.ocr_preview)) s.ocrPreview = j.ocr_preview;
          if (j.state === 'COMPLETED') {
            s.job = null;
            s.lastJobId = j.can_retranslate ? j.id : s.lastJobId;
            s.result = { ...j.result, _offset: offset };
            this._syncCurrentBatch();
            this._draw();
            return resolve();
          }
          if (['FAILED', 'CANCELLED', 'TIMEOUT'].includes(j.state)) {
            s.job = null;
            s.error = j.state === 'CANCELLED' ? 'Đã huỷ.' : (j.error || j.state);
            this._syncCurrentBatch();
            this._draw();
            return resolve();
          }
          if (j.state !== s.stage) { s.stage = j.state; this._draw(); }
          s.poll = setTimeout(tick, 700);
        } catch (e) {
          if ((s.pollErr = (s.pollErr || 0) + 1) <= 5 && this._s === s && s.job === jobId) {
            s.poll = setTimeout(tick, 1500);
            return;
          }
          s.job = null;
          s.error = e.message;
          this._draw();
          resolve();
        }
      };
      tick();
    });
  },

  _syncCurrentBatch() {
    const s = this._s;
    const b = s.batch[s.batchIdx];
    if (!b) return;
    b.result = s.result;
    b.jobId = s.lastJobId;
    b.error = s.error;
    b.status = s.result ? 'done' : (s.error ? 'error' : b.status);
  },

  async _translate({ waitForDone = false } = {}) {
    const s = this._s;
    s.error = null;
    s.result = null;
    s.ocrPreview = [];
    s.editingOcr = false;
    s.stage = 'CREATED';
    try {
      const { blob, offset } = await this._crop();
      const fd = new FormData();
      fd.append('image', blob, 'image.png');
      fd.append('target', s.target);
      fd.append('preset', s.preset);
      if (Object.keys(s.userGloss.glossary || {}).length) fd.append('glossary', JSON.stringify(s.userGloss.glossary));
      if ((s.userGloss.preserve_terms || []).length) fd.append('preserve_terms', JSON.stringify(s.userGloss.preserve_terms));
      const { job, cached } = await this._call('/jobs', { method: 'POST', body: fd });
      if (cached && job.result) {
        s.result = { ...job.result, _offset: offset };
        this._syncCurrentBatch();
        this._draw();
        return;
      }
      s.job = job.id;
      this._draw();
      const p = this._watchJob(job.id, offset);
      if (waitForDone) await p;
    } catch (e) {
      s.job = null;
      s.error = e.message;
      this._draw();
    }
  },

  async _retranslate(overrides = null) {
    const s = this._s;
    if (!s.lastJobId) return this._translate();
    const offset = s.result?._offset || { x: 0, y: 0 };
    s.error = null;
    s.stage = 'TRANSLATING';
    try {
      const { job } = await this._call(`/jobs/${s.lastJobId}/retranslate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: s.target,
          preset: s.preset,
          overrides,
          glossary: s.userGloss.glossary,
          preserve_terms: s.userGloss.preserve_terms,
        }),
      });
      s.job = job.id;
      this._draw();
      await this._watchJob(job.id, offset);
    } catch (e) {
      if (e.code === 'ocr_expired') {
        s.lastJobId = null;
        return this._translate();
      }
      s.job = null;
      s.error = e.message;
      this._draw();
    }
  },

  // ── Cài đặt & Từ điển cá nhân ─────────────────────────────
  _drawSettings(body) {
    const s = this._s;
    const c = s.caps;
    if (!c) {
      body.innerHTML = `<div class="mp-panel">${s.error ? `<div class="st-err">${esc(s.error)}</div>` : '<span class="st-spin"></span>Đang tải…'}</div>`;
      return;
    }
    const gl = Object.entries(c.settings.glossary || {}).map(([k, v]) => `${k} = ${v}`).join('\n');
    const ugl = Object.entries(s.userGloss.glossary || {}).map(([k, v]) => `${k} = ${v}`).join('\n');
    body.innerHTML = `<div class="st-grid">
      <div class="mp-panel">
        ${panelHead('01', 'Từ điển cá nhân', 'lưu trên trình duyệt của bạn, gửi kèm mọi lượt dịch')}
        <label class="st-muted" for="uGloss">Thuật ngữ riêng (mỗi dòng: <code>từ gốc = bản dịch</code>)</label>
        <textarea id="uGloss" class="st-ta" style="margin:6px 0 12px" placeholder="Sprint = Chu kỳ làm việc&#10;Deploy = Triển khai">${esc(ugl)}</textarea>
        <label class="st-muted" for="uKeep">Giữ nguyên không dịch (phân cách dấu phẩy)</label>
        <input id="uKeep" class="st-select" style="width:100%;margin:6px 0 12px" value="${esc((s.userGloss.preserve_terms || []).join(', '))}" placeholder="ZEROXAI, Docker, FastAPI" />
        <div class="st-row"><button type="button" class="btn btn-primary btn-sm" id="uSave">Lưu từ điển cá nhân</button><span id="uMsg" class="st-muted"></span></div>

        <div style="margin-top:24px">${panelHead('02', 'Model & hệ thống')}</div>
        <table class="st-table">
          <tr><td>Đọc chữ (OCR)</td><td><b>${esc(c.ocr.engine)}</b> · ${c.ocr.languages.map((l) => LANGS[l] || l).join(', ')}<div class="st-muted">${esc(c.ocr.note)}</div></td></tr>
          <tr><td>AI dịch</td><td>${c.translation.ok ? `<span class="st-badge">● ${esc(c.translation.model)}${c.translation.local ? ' · Ollama' : ''}</span>` : `<span class="st-badge bad">${esc(c.translation.error)}</span>`}</td></tr>
          <tr><td>Quyền riêng tư</td><td>${c.external?.length ? `Ảnh không rời máy chủ. Chữ đọc được có thể gửi tới: ${esc(c.external.join(', '))}.` : '100% cục bộ trên máy chủ.'} Chỉ giữ tạm RAM 10 phút để đổi ngôn ngữ nhanh, không ghi đĩa.</td></tr>
        </table>
      </div>
      <div class="mp-panel">
        ${panelHead('03', 'Cấu hình chung (Admin)')}
        <div class="st-row" style="margin:10px 0 14px">
          <label for="sDef">Mặc định</label><select id="sDef" class="st-select">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === c.settings.target_lang ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <label for="sMode">Hiển thị</label><select id="sMode" class="st-select"><option value="overlay">Ảnh dịch</option><option value="popup" ${c.settings.display_mode === 'popup' ? 'selected' : ''}>Chỉ chữ</option></select>
        </div>
        <textarea id="sGloss" class="st-ta" placeholder="Invoice = Hoá đơn">${esc(gl)}</textarea>
        <input id="sKeep" class="st-select" style="width:100%;margin-top:8px" value="${esc((c.settings.preserve_terms || []).join(', '))}" placeholder="ZEROXAI, Kubernetes" />
        <div class="st-row" style="margin-top:12px"><button type="button" class="btn btn-primary btn-sm" id="sSave" ${c.can_edit_settings ? '' : 'disabled'}>Lưu cấu hình chung</button><span id="sMsg" class="st-muted">${c.can_edit_settings ? '' : 'Chỉ quản trị viên sửa được.'}</span></div>

        <div style="margin-top:22px">${panelHead('04', 'Kiểm chứng ngôn ngữ')}</div>
        <table class="st-table">${c.targets.map((t) => `<tr>
          <td>${esc(t.name)}</td>
          <td>${t.verified ? '<span class="st-badge">✓ Đã kiểm chứng</span>' : '<span class="st-muted">Chưa kiểm chứng</span>'}</td>
          <td style="text-align:right"><button type="button" class="btn btn-secondary btn-sm" data-test="${t.id}" ${s.testing[t.id] || !c.translation.ok || !c.can_edit_settings ? 'disabled' : ''}>${s.testing[t.id] ? 'Đang thử…' : 'Thử'}</button></td></tr>
          ${s.testing[`${t.id}_out`] ? `<tr><td colspan="3" class="st-muted">${esc(s.testing[`${t.id}_out`])}</td></tr>` : ''}`).join('')}</table>
      </div></div>
      ${c.can_edit_settings ? `<div class="mp-panel" style="margin-top:16px">${panelHead('05', 'Dịch vụ dịch miễn phí & thứ tự ưu tiên', 'bấm ↑ / ↓ để đổi thứ tự thử dịch')}
        <div id="sProv"><span class="st-spin"></span>Đang tải…</div></div>` : ''}`;

    body.querySelector('#uSave').onclick = () => {
      const glossary = {};
      for (const line of body.querySelector('#uGloss').value.split('\n')) {
        const i = line.indexOf('=');
        if (i > 0 && line.slice(0, i).trim()) glossary[line.slice(0, i).trim()] = line.slice(i + 1).trim();
      }
      const preserve_terms = body.querySelector('#uKeep').value.split(',').map((x) => x.trim()).filter(Boolean);
      s.userGloss = { glossary, preserve_terms };
      saveUserGloss(s.userGloss);
      body.querySelector('#uMsg').textContent = `Đã lưu (${Object.keys(glossary).length} thuật ngữ).`;
      toast('Đã lưu từ điển cá nhân trên trình duyệt!', 'success');
    };

    if (c.can_edit_settings) this._loadProviders(body.querySelector('#sProv'));
    body.querySelectorAll('[data-test]').forEach((b) => { b.onclick = () => this._selftest(b.dataset.test); });
    body.querySelector('#sSave').onclick = async () => {
      const glossary = {};
      for (const line of body.querySelector('#sGloss').value.split('\n')) {
        const i = line.indexOf('=');
        if (i > 0 && line.slice(0, i).trim()) glossary[line.slice(0, i).trim()] = line.slice(i + 1).trim();
      }
      const preserve_terms = body.querySelector('#sKeep').value.split(',').map((x) => x.trim()).filter(Boolean);
      const msg = body.querySelector('#sMsg');
      try {
        await this._call('/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target_lang: body.querySelector('#sDef').value, display_mode: body.querySelector('#sMode').value, glossary, preserve_terms }) });
        msg.textContent = 'Đã lưu.';
        toast('Đã lưu cấu hình chung!', 'success');
        await this._init();
      } catch (e) { msg.textContent = e.message; msg.className = 'st-err'; }
    };
  },

  async _loadProviders(box) {
    try { this._drawProviders(box, (await this._call('/providers')).providers); }
    catch (e) { box.innerHTML = `<div class="st-err">${esc(e.message)}</div>`; }
  },

  _drawProviders(box, list) {
    const num = (n) => Number(n).toLocaleString('vi-VN');
    const keyedIds = list.filter((p) => !p.keyless).map((p) => p.id);
    const field = (p, k, label, val, ph = '', type = 'text') => `<label class="st-muted" style="flex:1 1 180px">${label}
      <input class="st-select" style="width:100%;margin-top:4px" data-f="${k}" type="${type}" autocomplete="off" value="${esc(val)}" placeholder="${esc(ph)}"></label>`;
    box.innerHTML = list.map((p) => {
      const kIdx = keyedIds.indexOf(p.id);
      const orderBtns = !p.keyless ? `
        <button type="button" class="btn btn-secondary btn-sm" data-move="${p.id}:-1" ${kIdx <= 0 ? 'disabled' : ''} title="Ưu tiên cao hơn">↑</button>
        <button type="button" class="btn btn-secondary btn-sm" data-move="${p.id}:1" ${kIdx < 0 || kIdx >= keyedIds.length - 1 ? 'disabled' : ''} title="Ưu tiên thấp hơn">↓</button>` : '';
      const latTxt = p.avg_ms != null ? ` · ~${p.avg_ms}ms (${p.ok_count} OK)` : '';
      return `<form class="st-prov" data-p="${p.id}">
        <div class="st-row">
          ${orderBtns}
          <label><input type="checkbox" data-f="enabled" ${p.enabled ? 'checked' : ''}> <b>${esc(p.label)}</b></label>
          <span class="st-badge ${p.ready ? '' : 'bad'}">${p.ready ? '● Sẵn sàng' : esc(p.why)}</span>
          <span class="st-muted">Đã dùng ${num(p.used)}${p.limit ? ` / ${num(p.limit)}` : ''} ${esc(p.unit)} ${p.period === 'day' ? 'hôm nay' : 'tháng này'}${esc(latTxt)}</span>
        </div>
        <div class="st-muted" style="margin:6px 0">${esc(p.note)} <a href="${esc(p.signup)}" target="_blank" rel="noopener">${p.keyless ? 'Xem hạn mức' : 'Lấy key'}</a></div>
        <div class="st-row" style="align-items:flex-end">
          ${p.keyless ? '' : field(p, 'api_key', 'API key', '', p.key || 'Dán API key', 'password')}
          ${p.id === 'cloudflare' ? field(p, 'account_id', 'Account ID', p.account_id) : ''}
          ${p.id === 'azure' ? field(p, 'region', 'Region', p.region, 'ví dụ southeastasia') : ''}
          ${p.id === 'mymemory' ? field(p, 'email', 'Email (không bắt buộc)', p.email, '', 'email') : ''}
          ${p.kind === 'llm' ? field(p, 'model', 'Model', p.model) : ''}
          ${field(p, 'limit', `Mức chặn (${esc(p.unit)})`, p.limit, '', 'number')}
          <button class="btn btn-primary btn-sm" type="submit">Lưu</button>
          <button class="btn btn-secondary btn-sm" type="button" data-try>Thử dịch</button>
          ${p.key ? '<button class="btn btn-secondary btn-sm" type="button" data-clear>Xoá key</button>' : ''}
        </div><div class="st-muted" data-msg role="status" style="margin-top:6px"></div></form>`;
    }).join('');
    const post = (path, body) => this._call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    box.querySelectorAll('[data-move]').forEach((btn) => {
      btn.onclick = async () => {
        const [pid, deltaStr] = btn.dataset.move.split(':');
        const idx = keyedIds.indexOf(pid);
        const nxt = idx + Number(deltaStr);
        if (idx < 0 || nxt < 0 || nxt >= keyedIds.length) return;
        const arr = [...keyedIds];
        [arr[idx], arr[nxt]] = [arr[nxt], arr[idx]];
        try {
          const r = await post('/providers/order', { order: arr });
          this._drawProviders(box, r.providers);
          toast('Đã cập nhật thứ tự ưu tiên provider!', 'success');
        } catch (e) { toast(e.message, 'error'); }
      };
    });
    box.querySelectorAll('form').forEach((f) => {
      const id = f.dataset.p;
      const say = (t, bad) => { const m = box.querySelector(`[data-p="${id}"] [data-msg]`); if (m) { m.textContent = t; m.className = bad ? 'st-err' : 'st-muted'; } };
      const save = async (extra = {}) => {
        const d = { ...extra };
        f.querySelectorAll('[data-f]').forEach((i) => { d[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value; });
        try { this._drawProviders(box, (await post('/providers', { [id]: d })).providers); say('Đã lưu.'); }
        catch (e) { say(e.message, true); }
      };
      f.onsubmit = (e) => { e.preventDefault(); save(); };
      const clear = f.querySelector('[data-clear]');
      if (clear) clear.onclick = () => save({ clear_key: true });
      f.querySelector('[data-try]').onclick = async () => {
        say('Đang thử…');
        let msg, bad = false;
        try { const r = await post('/providers/test', { id }); msg = `✓ "${r.sample}" (${(r.ms / 1000).toFixed(1)}s)`; }
        catch (e) { msg = e.message; bad = true; }
        await this._loadProviders(box);
        say(msg, bad);
      };
    });
  },

  async _selftest(t) {
    const s = this._s;
    s.testing[t] = true;
    s.testing[`${t}_out`] = '';
    this._draw();
    try {
      const r = await this._call('/selftest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ target: t }) });
      s.testing[`${t}_out`] = `Mẫu: "${r.sample}" (${(r.ms / 1000).toFixed(1)}s)`;
    } catch (e) {
      if (!this._s) return;
      s.testing[`${t}_out`] = e.message.startsWith('HTTP') ? 'Kiểm tra không đạt.' : e.message;
    }
    if (!this._s) return;
    s.testing[t] = false;
    await this._init();
  },

  // ── Ứng dụng ──────────────────────────────────────────────
  _drawApps(body) {
    body.innerHTML = `<div class="st-grid">
      <div class="mp-panel">
        ${panelHead('01', 'Ứng dụng Windows', 'dịch mọi vùng & dịch chữ đã copy')}
        <ol class="st-steps">
          <li><a href="${API}/download/exe">Tải ZEROXAI-ScreenTranslator.exe</a> và chạy (không cần cài gì thêm).</li>
          <li>Lần sau bấm <b>Bật nút nổi</b> ở đầu trang này là mở được.</li>
          <li><b>Ctrl+Alt+T</b> (hoặc bấm nút tròn <b>文</b>): kéo chọn vùng để dịch — tự bắt luôn mã QR nếu có trong vùng chụp!</li>
          <li><b>Ctrl+Alt+C</b>: dịch ngay đoạn chữ vừa copy (clipboard) không cần chụp ảnh hay chạy OCR.</li>
          <li>Chuột phải vào nút để chọn ngôn ngữ đích, mở trang này hoặc thoát.</li>
        </ol>
      </div>
      <div class="mp-panel">
        ${panelHead('02', 'Tiện ích Chrome / Edge', 'dịch vùng trên trang web')}
        <ol class="st-steps">
          <li>Mở <span class="st-code">chrome://extensions</span> (Edge: <span class="st-code">edge://extensions</span>), bật <b>Chế độ nhà phát triển</b>.</li>
          <li><a href="${API}/download/extension">Tải tiện ích (zip)</a>, giải nén.</li>
          <li>Bấm <b>Tải tiện ích đã giải nén</b>, chọn thư mục <span class="st-code">extension</span> vừa giải nén.</li>
          <li>Bấm biểu tượng tiện ích hoặc <b>Alt+Shift+T</b> trên trang cần dịch, rồi kéo chọn vùng.</li>
        </ol>
      </div></div>`;
  },
};
