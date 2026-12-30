/**
 * ZEROXAI — Screen Translator (trang trong hub, route /screen-translator)
 * Dịch ảnh chụp màn hình (dán/kéo thả/chọn tệp, chọn vùng trên ảnh), cài đặt model & thuật ngữ,
 * hướng dẫn cài ứng dụng Windows và tiện ích Chrome/Edge. Mở cho mọi người; đổi cài đặt chung chỉ từ máy chủ hoặc admin.
 */
import { pageHero, panelHead } from '../../components/pageHero.js';

const API = '/api/screen-translator';
const LANGS = { vi: 'Tiếng Việt', en: 'English', zh: '中文', ja: '日本語', ko: '한국어', fr: 'Français', de: 'Deutsch', es: 'Español', th: 'ไทย', id: 'Bahasa Indonesia', pt: 'Português', it: 'Italiano', ru: 'Русский', ar: 'العربية', hi: 'हिन्दी', lo: 'ລາວ', km: 'ខ្មែរ' };
const STAGES = { CREATED: 'Đang chuẩn bị…', PREPROCESSING: 'Đang xử lý ảnh…', OCR_PROCESSING: 'Đang đọc chữ…', LANGUAGE_DETECTION: 'Đang nhận diện ngôn ngữ…', TRANSLATING: 'AI đang dịch…', RESULT_MAPPING: 'Đang ghép kết quả…', RENDERING: 'Đang dựng ảnh dịch…' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Định dạng gốc của đoạn (server phân tích từ ảnh): phông, cỡ, đậm/nghiêng/gạch chân, màu, canh lề, thụt lề.
// html của server đã thoát ký tự; chỉ giữ lại thẻ <b><i><u>.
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
  const fn = /^[A-Za-z0-9 ]{2,40}$/.test(st.fontName || "") ? `'${st.fontName}',` : "";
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
// Chép cả HTML (giữ định dạng khi dán vào Word/Docs) lẫn chữ thường
const copyRich = (plain, html) => {
  if (window.ClipboardItem && navigator.clipboard?.write) {
    return navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([plain], { type: 'text/plain' }),
      'text/html': new Blob([html], { type: 'text/html' }) })]).catch(() => navigator.clipboard.writeText(plain));
  }
  return navigator.clipboard.writeText(plain);
};
const richHtml = (paras, orig) => paras.map((p) => `<p style="margin:0 0 .6em;${paraCss(p, 9, 48)}${paraColors(p)}">${paraHtml(p, orig)}</p>`).join('');

const CSS = `
.st-wrap{margin:0 auto;padding:0 0 40px}
.st-launch{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-bottom:18px}
.st-fab-demo{width:52px;height:52px;border-radius:50%;background:#111827;color:#fff;display:grid;place-items:center;font-size:22px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.25);flex:none}
.st-tabs{display:flex;gap:4px;margin:4px 0 16px;border-bottom:1px solid var(--border-primary);overflow-x:auto;scrollbar-width:none}
.st-tabs button{border:0;background:none;padding:10px 14px;font:inherit;font-size:13.5px;color:var(--text-secondary);cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap}
.st-tabs button.on{color:var(--text-primary);border-bottom-color:var(--accent-primary);font-weight:600}
.st-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr);gap:16px}
@media(max-width:1180px){.st-grid{grid-template-columns:1fr}}
.st-card{background:var(--bg-surface);border:1px solid var(--border-primary);border-radius:12px;padding:16px}
.st-drop{border:1.5px dashed var(--border-strong);border-radius:10px;min-height:280px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;color:var(--text-secondary);text-align:center;padding:24px;cursor:pointer}
.st-drop.over{border-color:var(--accent-primary);background:var(--accent-tint)}
.st-stage{position:relative;display:inline-block;max-width:100%;user-select:none;cursor:crosshair;line-height:0;border:1px solid var(--border-primary);border-radius:8px;overflow:hidden}
.st-stage img{max-width:100%;max-height:62vh;display:block}
.st-rect{position:absolute;border:2px solid var(--accent-primary);background:rgba(36,99,235,.08);pointer-events:none}
.st-ovimg{position:absolute;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;pointer-events:none}
.st-ovb{position:absolute;background:rgba(255,255,255,.96);color:#111;border-radius:3px;padding:1px 3px;line-height:1.2;box-shadow:0 0 0 1px rgba(36,99,235,.35);overflow:hidden;word-break:break-word;pointer-events:auto;cursor:default}
.st-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.st-row label{font-size:12.5px;color:var(--text-secondary)}
.st-select{font:inherit;font-size:13px;padding:6px 8px;border:1px solid var(--border-strong);border-radius:8px;background:var(--bg-input);color:var(--text-primary)}
.st-seg{display:inline-flex;border:1px solid var(--border-strong);border-radius:8px;overflow:hidden}
.st-seg button{border:0;background:var(--bg-surface);padding:6px 10px;font:inherit;font-size:12.5px;cursor:pointer;color:var(--text-secondary)}
.st-seg button.on{background:var(--accent-tint);color:var(--accent-primary);font-weight:600}
.st-out{font-size:14.5px;line-height:1.6;white-space:pre-wrap;word-break:break-word;max-height:52vh;overflow:auto}
.st-out p{margin:0 0 10px}
.st-muted{color:var(--text-muted);font-size:12.5px}
.st-warn{background:var(--status-warning-tint);color:#8a5a12;border-radius:8px;padding:8px 10px;font-size:12.5px;margin-top:10px}
.st-err{color:var(--status-error)}
.st-badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:3px 9px;border-radius:99px;background:var(--status-success-tint);color:var(--status-success);font-weight:600}
.st-badge.bad{background:rgba(217,72,72,.1);color:var(--status-error)}
.st-spin{width:16px;height:16px;border:2px solid var(--border-strong);border-top-color:var(--accent-primary);border-radius:50%;animation:stspin .8s linear infinite;display:inline-block;vertical-align:-3px;margin-right:8px}
@keyframes stspin{to{transform:rotate(360deg)}}
.st-table{width:100%;border-collapse:collapse;font-size:13px}
.st-table td{padding:8px 6px;border-top:1px solid var(--border-subtle);vertical-align:middle}
.st-ta{width:100%;min-height:110px;font:inherit;font-size:13px;padding:8px;border:1px solid var(--border-strong);border-radius:8px;background:var(--bg-input);color:var(--text-primary)}
.st-code{font-family:ui-monospace,Consolas,monospace;font-size:12.5px;background:var(--bg-surface-secondary);padding:2px 6px;border-radius:5px;word-break:break-all}
.st-steps{margin:8px 0 0 18px;padding:0;font-size:13.5px;line-height:1.8}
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
      st.id = 'st-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    this._s = { el, tab: 'translate', token: null, caps: null, img: null, rect: null, job: null, result: null,
      showOriginal: false, mode: 'popup', target: 'vi', error: null, code: null, stage: null, poll: null, testing: {} };
    this._paste = (e) => {
      const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
      if (f && this._s.tab === 'translate') { e.preventDefault(); this._setImage(f); }
    };
    document.addEventListener('paste', this._paste);
    this._draw();
    this._init();
  },

  unmount() {
    if (this._paste) document.removeEventListener('paste', this._paste);
    if (this._s?.poll) clearTimeout(this._s.poll);
    if (this._s?.img?.url) URL.revokeObjectURL(this._s.img.url);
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
      this._call('/warm', { method: 'POST' }).catch(() => {}); // khởi động bộ đọc chữ trong lúc người dùng chuẩn bị ảnh
      if (!this._s) return;
      Object.assign(this._s, { caps: c, target: c.settings.target_lang, mode: c.settings.display_mode });
    } catch (e) {
      if (!this._s) return;
      this._s.error = e.message; this._s.code = e.code;
    }
    this._draw();
  },

  _draw() {
    const s = this._s;
    if (!s) return;
    const hero = pageHero(this, {
      title: 'Screen Translator',
      sub: 'Chọn một vùng màn hình hoặc dán ảnh chụp: máy chủ ZEROXAI đọc chữ, dịch bằng các dịch vụ AI miễn phí và tự chuyển sang AI riêng khi hết hạn mức.',
      word: '譯',
      meta: ['OCR trên máy chủ', 'AI dịch riêng', 'Không lưu ảnh và lịch sử'],
    });
    const tabs = [['translate', 'Dịch ảnh'], ['settings', 'Cài đặt & model'], ['apps', 'Ứng dụng & tiện ích']];
    s.el.innerHTML = `${hero}<div class="st-wrap">
      <div class="st-card st-launch">
        <div class="st-fab-demo">文</div>
        <div style="flex:1;min-width:240px">
          <div style="font-size:16px;font-weight:600">Nút nổi dịch màn hình</div>
          <div class="st-muted" style="margin-top:4px">Bấm nút tròn nổi (hoặc Ctrl+Alt+T) → màn hình tối lại → kéo chọn vùng → bản dịch hiện ngay, sao chép giữ định dạng. Dùng được trên mọi ứng dụng, không cần dán ảnh.</div>
          <div id="stLaunchMsg" class="st-muted" style="margin-top:6px"></div>
        </div>
        <div class="st-row">
          <button class="btn btn-primary" id="stLaunch">Bật nút nổi</button>
          <a class="btn btn-secondary" href="${API}/download/exe">Tải cho Windows (.exe)</a>
        </div>
      </div>
      <div class="st-tabs">${tabs.map(([k, v]) => `<button data-tab="${k}" class="${s.tab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div id="stBody"></div></div>`;
    s.el.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { s.tab = b.dataset.tab; this._draw(); }; });
    s.el.querySelector('#stLaunch').onclick = () => {
      // Mở app qua zeroxai-st:// (app tự đăng ký khi chạy lần đầu). Trang không mất focus → coi như chưa cài.
      let left = false;
      const onBlur = () => { left = true; };
      window.addEventListener('blur', onBlur, { once: true });
      location.href = 'zeroxai-st://start';
      setTimeout(() => {
        window.removeEventListener('blur', onBlur);
        const m = s.el.querySelector('#stLaunchMsg');
        if (m) m.innerHTML = left ? 'Đã mở. Nút tròn <b>文</b> nằm ở mép phải màn hình.'
          : 'Máy này chưa cài ứng dụng: bấm <b>Tải cho Windows (.exe)</b>, chạy một lần, lần sau nút <b>Bật nút nổi</b> sẽ mở thẳng.';
      }, 1500);
    };
    const body = s.el.querySelector('#stBody');
    if (s.tab === 'translate') this._drawTranslate(body);
    else if (s.tab === 'settings') this._drawSettings(body);
    else this._drawApps(body);
  },

  // ── Dịch ảnh ──────────────────────────────────────────────
  _drawTranslate(body) {
    const s = this._s;
    const tr = s.caps?.translation;
    const status = !s.caps ? (s.error ? `<span class="st-badge bad">${esc(s.error)}</span>` : '<span class="st-muted">Đang kiểm tra model…</span>')
      : tr.ok ? `<span class="st-badge">● ${tr.local ? 'Cục bộ · ' : ''}${esc(tr.model)}</span>` : `<span class="st-badge bad">Chưa dịch được: ${esc(tr.error)}</span>`;
    body.innerHTML = `<div class="st-grid">
      <div class="st-card">
        ${panelHead('01', 'Ảnh', 'kéo chuột trên ảnh để chỉ dịch một vùng')}
        <div id="stImgArea" style="margin-top:12px"></div>
      </div>
      <div class="st-card">
        ${panelHead('02', 'Bản dịch', '', status)}
        <div class="st-row" style="margin:12px 0">
          <label for="stTarget">Dịch sang</label>
          <select id="stTarget" class="st-select">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === s.target ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <span class="st-seg" role="group" aria-label="Cách hiển thị">
            <button data-mode="overlay" class="${s.mode !== 'popup' ? 'on' : ''}">Ảnh dịch</button>
            <button data-mode="popup" class="${s.mode === 'popup' ? 'on' : ''}">Chỉ chữ</button>
          </span>
        </div>
        <div id="stOut"></div>
      </div></div>`;
    body.querySelector('#stTarget').onchange = (e) => { s.target = e.target.value; };
    body.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { s.mode = b.dataset.mode; this._draw(); }; });
    this._drawImage(body.querySelector('#stImgArea'));
    this._drawOut(body.querySelector('#stOut'));
  },

  _drawImage(area) {
    const s = this._s;
    if (!s.img) {
      area.innerHTML = `<label class="st-drop" id="stDrop"><input type="file" accept="image/png,image/jpeg,image/webp,image/bmp" hidden id="stFile">
        <b style="color:var(--text-primary);font-size:15px">Dán ảnh chụp màn hình (Ctrl+V)</b><span>hoặc kéo thả / bấm để chọn ảnh PNG, JPG, WebP</span>
        <span class="st-muted">Muốn chọn vùng trực tiếp trên màn hình? Dùng ứng dụng Windows hoặc tiện ích trình duyệt (tab bên cạnh).</span></label>`;
      const drop = area.querySelector('#stDrop');
      area.querySelector('#stFile').onchange = (e) => e.target.files[0] && this._setImage(e.target.files[0]);
      drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) this._setImage(f); };
      return;
    }
    const busy = !!s.job;
    area.innerHTML = `<div class="st-stage" id="stStage"><img src="${s.img.url}" alt="Ảnh cần dịch" draggable="false"></div>
      <div class="st-row" style="margin-top:12px">
        <button class="btn btn-primary" id="stGo" ${busy || !s.caps?.translation?.ok ? 'disabled' : ''}>${s.rect ? 'Dịch vùng đã chọn' : 'Dịch toàn bộ ảnh'}</button>
        ${s.rect ? '<button class="btn btn-secondary" id="stClear">Bỏ chọn vùng</button>' : ''}
        <button class="btn btn-secondary" id="stNew" ${busy ? 'disabled' : ''}>Ảnh khác</button>
        <span class="st-muted">${s.img.w} × ${s.img.h} px</span>
      </div>`;
    const stage = area.querySelector('#stStage');
    const img = stage.querySelector('img');
    const k = () => img.clientWidth / s.img.w; // px hiển thị / px ảnh
    const box = (r, cls = 'st-rect') => {
      const d = document.createElement('div'); d.className = cls;
      Object.assign(d.style, { left: `${r.x * k()}px`, top: `${r.y * k()}px`, width: `${r.w * k()}px`, height: `${r.h * k()}px` });
      return d;
    };
    const paint = () => {
      stage.querySelectorAll('.st-rect,.st-ovb,.st-ovimg').forEach((n) => n.remove());
      if (s.rect && !(s.result?.translatedImage && s.mode !== 'popup' && s.view !== 'orig')) stage.appendChild(box(s.rect));
      if (s.result?.translatedImage && s.mode !== 'popup') {
        // Ảnh dịch (đã xoá chữ gốc, vẽ bản dịch) đặt đúng vị trí vùng đã dịch; ảnh gốc bên dưới không bị sửa
        if (s.view === 'orig') return;
        const off = s.result._offset || { x: 0, y: 0 };
        const im2 = document.createElement('img');
        im2.className = 'st-ovimg'; im2.src = s.result.translatedImage; im2.alt = 'Ảnh đã dịch'; im2.draggable = false;
        Object.assign(im2.style, { left: `${off.x * k()}px`, top: `${off.y * k()}px`, width: `${s.result.imageWidth * k()}px`,
          height: `${s.result.imageHeight * k()}px` });
        if (s.view === 'cmp') im2.style.clipPath = `inset(0 0 0 ${s.cmp ?? 50}%)`;
        stage.appendChild(im2);
      } else if (s.result && s.mode === 'overlay') {
        const off = s.result._offset || { x: 0, y: 0 };
        for (const p of s.result.paragraphs) {
          const bb = p.boundingBox;
          const d = box({ x: bb.x + off.x, y: bb.y + off.y, w: Math.max(bb.width, 20), h: bb.height }, 'st-ovb');
          d.style.height = 'auto'; d.style.minHeight = `${bb.height * k()}px`;
          d.dir = 'auto'; d.innerHTML = paraHtml(p, s.showOriginal); d.title = s.showOriginal ? (p.translatedText || '') : p.text;
          d.style.cssText += `;${paraCss(p, 10, 40)}${paraColors(p)}`;
          stage.appendChild(d);
          let fs = Math.max(10, Math.min(40, (p.style?.size || (bb.height / Math.max(1, p.blockIds.length) * 0.8)) * k()));
          d.style.fontSize = `${fs}px`;
          while (d.scrollHeight > bb.height * k() + 2 && fs > 10) { fs -= 1; d.style.fontSize = `${fs}px`; }
        }
      }
    };
    img.onload = paint;
    if (img.complete) paint();
    let a = null;
    stage.onpointerdown = (e) => {
      if (busy) return;
      const b = img.getBoundingClientRect();
      a = { x: (e.clientX - b.left) / k(), y: (e.clientY - b.top) / k() };
      stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove = (e) => {
      if (!a) return;
      const b = img.getBoundingClientRect();
      const x = Math.min(Math.max(0, (e.clientX - b.left) / k()), s.img.w), y = Math.min(Math.max(0, (e.clientY - b.top) / k()), s.img.h);
      s.rect = { x: Math.round(Math.min(a.x, x)), y: Math.round(Math.min(a.y, y)), w: Math.round(Math.abs(x - a.x)), h: Math.round(Math.abs(y - a.y)) };
      paint();
    };
    stage.onpointerup = () => {
      if (!a) return;
      a = null;
      if (s.rect && (s.rect.w < 12 || s.rect.h < 12)) s.rect = null;
      this._draw();
    };
    area.querySelector('#stGo').onclick = () => this._translate();
    area.querySelector('#stClear')?.addEventListener('click', () => { s.rect = null; this._draw(); });
    area.querySelector('#stNew').onclick = () => { URL.revokeObjectURL(s.img.url); Object.assign(s, { img: null, rect: null, result: null, error: null }); this._draw(); };
  },

  _drawOut(out) {
    const s = this._s;
    if (s.job) {
      out.innerHTML = `<div style="padding:8px 0"><span class="st-spin"></span>${esc(STAGES[s.stage] || 'Đang xử lý…')}</div>
        <div class="st-muted">Đọc chữ trên máy chủ ZEROXAI. Lần đầu có thể mất 20–40 giây để nạp model.</div>
        <div class="st-row" style="margin-top:12px"><button class="btn btn-secondary" id="stCancel">Huỷ</button></div>`;
      out.querySelector('#stCancel').onclick = () => this._call(`/jobs/${s.job}/cancel`, { method: 'POST' }).catch(() => {});
      return;
    }
    if (s.error && s.caps) {
      out.innerHTML = `<div class="st-err">${esc(s.error)}</div>`;
      return;
    }
    if (!s.result) {
      out.innerHTML = `<div class="st-muted" style="padding:8px 0">${s.img ? 'Bấm "Dịch" để bắt đầu.' : 'Chưa có ảnh.'}</div>`;
      return;
    }
    const r = s.result;
    const paras = r.paragraphs;
    const text = (orig) => paras.map((p) => (orig || !p.translatedText ? p.text : p.translatedText)).join('\n\n');
    const src = r.sourceLanguage ? (LANGS[r.sourceLanguage] || r.sourceLanguage) : 'không rõ';
    out.innerHTML = `<div class="st-muted" style="margin-bottom:8px">Ngôn ngữ gốc: ${esc(src)} → ${esc(LANGS[r.targetLanguage])} · ${(r.processingMetrics.totalMs / 1000).toFixed(1)} giây</div>
      ${r.translatedImage && s.mode !== 'popup' ? `<div class="st-row" style="margin-bottom:10px">
        <span class="st-seg" role="group" aria-label="Xem ảnh"><button data-view="tr" class="${(s.view || 'tr') === 'tr' ? 'on' : ''}">Bản dịch</button><button data-view="orig" class="${s.view === 'orig' ? 'on' : ''}">Gốc</button><button data-view="cmp" class="${s.view === 'cmp' ? 'on' : ''}">So sánh</button></span>
        ${s.view === 'cmp' ? `<input type="range" id="stCmp" min="0" max="100" value="${s.cmp ?? 50}" aria-label="Thanh so sánh trước/sau" style="width:140px">` : ''}
        <button class="btn btn-secondary btn-sm" id="stCopyImg">Chép ảnh</button><a class="btn btn-secondary btn-sm" id="stSave" href="${r.translatedImage}" download="ban-dich.png">Lưu ảnh</a></div>` : ''}
      <div class="st-out">${paras.length ? paras.map((p) => `<p dir="auto" style="${paraCss(p, 12, 20, 0.8)}">${paraHtml(p, s.showOriginal)}</p>`).join('') : '<span class="st-muted">Không tìm thấy chữ.</span>'}</div>
      ${r.warnings.length ? `<div class="st-warn">${r.warnings.map(esc).join('<br>')}</div>` : ''}
      <div class="st-row" style="margin-top:12px">
        <button class="btn btn-primary btn-sm" id="stCopy" ${paras.some((p) => p.translatedText) ? '' : 'disabled'}>Sao chép bản dịch</button>
        <button class="btn btn-secondary btn-sm" id="stCopyO">Sao chép gốc</button>
        <button class="btn btn-secondary btn-sm" id="stToggle">${s.showOriginal ? 'Xem bản dịch' : 'Xem gốc'}</button>
        <button class="btn btn-secondary btn-sm" id="stAgain">Dịch lại</button>
      </div>`;
    const copy = (orig, btn) => copyRich(text(orig), richHtml(paras, orig)).then(() => { const t = btn.textContent; btn.textContent = 'Đã sao chép'; setTimeout(() => { btn.textContent = t; }, 1300); });
    out.querySelector('#stCopy').onclick = (e) => copy(false, e.target);
    out.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => { s.view = b.dataset.view; this._draw(); }; });
    out.querySelector('#stCmp')?.addEventListener('input', (e) => {
      s.cmp = +e.target.value;
      const im2 = s.el.querySelector('.st-ovimg'); if (im2) im2.style.clipPath = `inset(0 0 0 ${s.cmp}%)`;
    });
    out.querySelector('#stCopyImg')?.addEventListener('click', async (e) => {
      const btn = e.target;
      try {
        const blob = await (await fetch(r.translatedImage)).blob();
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob, 'text/html': new Blob([richHtml(paras, false)], { type: 'text/html' }),
          'text/plain': new Blob([text(false)], { type: 'text/plain' }) })]);
        btn.textContent = 'Đã chép ảnh';
      } catch { btn.textContent = 'Trình duyệt chặn chép ảnh'; }
      setTimeout(() => { btn.textContent = 'Chép ảnh'; }, 1500);
    });
    out.querySelector('#stCopyO').onclick = (e) => copy(true, e.target);
    out.querySelector('#stToggle').onclick = () => { s.showOriginal = !s.showOriginal; this._draw(); };
    out.querySelector('#stAgain').onclick = () => this._translate();
  },

  _setImage(file) {
    const s = this._s;
    if (!/^image\/(png|jpeg|webp|bmp)$/.test(file.type)) { s.error = 'Chỉ nhận ảnh PNG, JPG, WebP hoặc BMP.'; this._draw(); return; }
    if (s.img?.url) URL.revokeObjectURL(s.img.url);
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { if (!this._s) return; Object.assign(s, { img: { file, url, w: im.naturalWidth, h: im.naturalHeight }, rect: null, result: null, error: null }); this._draw(); };
    im.onerror = () => { s.error = 'Không đọc được ảnh.'; this._draw(); };
    im.src = url;
  },

  async _crop() {
    const s = this._s;
    if (!s.rect) return { blob: s.img.file, offset: { x: 0, y: 0 } };
    const bmp = await createImageBitmap(s.img.file);
    const c = document.createElement('canvas');
    c.width = s.rect.w; c.height = s.rect.h;
    c.getContext('2d').drawImage(bmp, s.rect.x, s.rect.y, s.rect.w, s.rect.h, 0, 0, s.rect.w, s.rect.h);
    bmp.close();
    return { blob: await new Promise((r) => c.toBlob(r, 'image/png')), offset: { x: s.rect.x, y: s.rect.y } };
  },

  async _translate() {
    const s = this._s;
    s.error = null; s.result = null; s.stage = 'CREATED';
    try {
      const { blob, offset } = await this._crop();
      const fd = new FormData();
      fd.append('image', blob, 'image.png');
      fd.append('target', s.target);
      const { job } = await this._call('/jobs', { method: 'POST', body: fd });
      s.pollErr = 0;
      s.job = job.id;
      this._draw();
      const tick = async () => {
        if (!this._s || s.job !== job.id) return;
        try {
          const { job: j } = await this._call(`/jobs/${job.id}`);
          if (!this._s) return;
          s.pollErr = 0;
          if (j.state === 'COMPLETED') { s.job = null; s.result = { ...j.result, _offset: offset }; this._draw(); return; }
          if (['FAILED', 'CANCELLED', 'TIMEOUT'].includes(j.state)) { s.job = null; s.error = j.state === 'CANCELLED' ? 'Đã huỷ.' : (j.error || j.state); this._draw(); return; }
          if (j.state !== s.stage) { s.stage = j.state; this._draw(); }
          s.poll = setTimeout(tick, 700);
        } catch (e) {
          // mạng chập chờn: thử lại vài lần trước khi báo lỗi (tác vụ vẫn chạy trên máy chủ)
          if ((s.pollErr = (s.pollErr || 0) + 1) <= 5 && this._s && s.job === job.id) { s.poll = setTimeout(tick, 1500); return; }
          s.job = null; s.error = e.message; this._draw();
        }
      };
      s.poll = setTimeout(tick, 600);
    } catch (e) {
      s.job = null; s.error = e.message; this._draw();
    }
  },

  // ── Cài đặt ───────────────────────────────────────────────
  _drawSettings(body) {
    const s = this._s;
    const c = s.caps;
    if (!c) { body.innerHTML = `<div class="st-card">${s.error ? `<div class="st-err">${esc(s.error)}</div>` : '<span class="st-spin"></span>Đang tải…'}</div>`; return; }
    const gl = Object.entries(c.settings.glossary || {}).map(([k, v]) => `${k} = ${v}`).join('\n');
    body.innerHTML = `<div class="st-grid">
      <div class="st-card">
        ${panelHead('01', 'Model')}
        <table class="st-table" style="margin-top:10px">
          <tr><td>Đọc chữ (OCR)</td><td><b>${esc(c.ocr.engine)}</b> · ${c.ocr.languages.map((l) => LANGS[l] || l).join(', ')}<div class="st-muted">${esc(c.ocr.note)}</div></td></tr>
          <tr><td>AI dịch</td><td>${c.translation.ok ? `<span class="st-badge">● ${esc(c.translation.model)}${c.translation.local ? ' · Ollama trên máy chủ ZEROXAI' : ''}</span>` : `<span class="st-badge bad">${esc(c.translation.error)}</span>`}</td></tr>
          <tr><td>Quyền riêng tư</td><td>${c.external?.length ? `Ảnh không rời máy chủ ZEROXAI. Phần chữ đọc được có thể gửi tới: ${esc(c.external.join(', '))}; đừng dịch nội dung mật` : 'Không gửi sang dịch vụ đám mây'} · không lưu ảnh · không lưu lịch sử dịch</td></tr>
        </table>
        <div style="margin-top:24px">${panelHead('02', 'Ngôn ngữ đích', 'chỉ ngôn ngữ đã kiểm chứng với model hiện tại mới có dấu ✓')}</div>
        <table class="st-table" style="margin-top:10px">${c.targets.map((t) => `<tr>
          <td>${esc(t.name)}</td>
          <td>${t.verified ? `<span class="st-badge">✓ Đã kiểm chứng</span>` : '<span class="st-muted">Chưa kiểm chứng</span>'}</td>
          <td style="text-align:right"><button class="btn btn-secondary btn-sm" data-test="${t.id}" ${s.testing[t.id] || !c.translation.ok || !c.can_edit_settings ? 'disabled' : ''}>${s.testing[t.id] ? 'Đang thử…' : 'Chạy kiểm tra'}</button></td></tr>
          ${s.testing[`${t.id}_out`] ? `<tr><td colspan="3" class="st-muted">${esc(s.testing[`${t.id}_out`])}</td></tr>` : ''}`).join('')}</table>
      </div>
      <div class="st-card">
        ${panelHead('03', 'Mặc định')}
        <div class="st-row" style="margin:12px 0">
          <label for="sDef">Dịch sang</label><select id="sDef" class="st-select">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === c.settings.target_lang ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <label for="sMode">Hiển thị</label><select id="sMode" class="st-select"><option value="overlay">Ảnh dịch</option><option value="popup" ${c.settings.display_mode === 'popup' ? 'selected' : ''}>Chỉ chữ</option></select>
        </div>
        <div style="margin-top:24px">${panelHead('04', 'Bảng thuật ngữ', 'mỗi dòng: thuật ngữ = bản dịch')}</div>
        <textarea id="sGloss" class="st-ta" style="margin-top:10px" placeholder="Invoice = Hoá đơn">${esc(gl)}</textarea>
        <div style="margin-top:12px"><label class="st-muted" for="sKeep">Giữ nguyên, không dịch (phân cách bằng dấu phẩy)</label>
        <input id="sKeep" class="st-select" style="width:100%;margin-top:6px" value="${esc((c.settings.preserve_terms || []).join(', '))}" placeholder="ZEROXAI, Kubernetes"></div>
        <div class="st-row" style="margin-top:14px"><button class="btn btn-primary" id="sSave" ${c.can_edit_settings ? '' : 'disabled'}>Lưu cài đặt</button><span id="sMsg" class="st-muted">${c.can_edit_settings ? '' : 'Cài đặt chung, chỉ quản trị viên đổi được.'}</span></div>
      </div></div>
      ${c.can_edit_settings ? `<div class="st-card" style="margin-top:16px">${panelHead('05', 'Dịch vụ dịch miễn phí', 'dùng lần lượt từ trên xuống, hết hạn mức thì sang dịch vụ kế tiếp, rồi tới Ollama')}
        <div id="sProv" style="margin-top:10px"><span class="st-spin"></span>Đang tải…</div></div>` : ''}`;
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
        await this._init();
      } catch (e) { msg.textContent = e.message; msg.className = 'st-err'; }
    };
  },

  // ── Dịch vụ dịch ngoài (chỉ quản trị viên) ────────────────
  async _loadProviders(box) {
    try { this._drawProviders(box, (await this._call('/providers')).providers); } catch (e) { box.innerHTML = `<div class="st-err">${esc(e.message)}</div>`; }
  },

  _drawProviders(box, list) {
    const num = (n) => Number(n).toLocaleString('vi-VN');
    const field = (p, k, label, val, ph = '', type = 'text') => `<label class="st-muted" style="flex:1 1 190px">${label}
      <input class="st-select" style="width:100%;margin-top:4px" data-f="${k}" type="${type}" autocomplete="off" value="${esc(val)}" placeholder="${esc(ph)}"></label>`;
    box.innerHTML = list.map((p) => `<form data-p="${p.id}" style="padding:14px 0;border-top:1px solid var(--border, #ddd)">
      <div class="st-row"><label><input type="checkbox" data-f="enabled" ${p.enabled ? 'checked' : ''}> <b>${esc(p.label)}</b></label>
        <span class="st-badge ${p.ready ? '' : 'bad'}">${p.ready ? '● Sẵn sàng' : esc(p.why)}</span>
        <span class="st-muted">Đã dùng ${num(p.used)}${p.limit ? ` / ${num(p.limit)}` : ''} ${esc(p.unit)} ${p.period === 'day' ? 'hôm nay' : 'tháng này'}</span></div>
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
      </div><div class="st-muted" data-msg role="status" style="margin-top:6px"></div></form>`).join('');
    const post = (path, body) => this._call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    box.querySelectorAll('form').forEach((f) => {
      const id = f.dataset.p;
      const say = (t, bad) => { const m = box.querySelector(`[data-p="${id}"] [data-msg]`); if (m) { m.textContent = t; m.className = bad ? 'st-err' : 'st-muted'; } };
      const save = async (extra = {}) => {
        const d = { ...extra };
        f.querySelectorAll('[data-f]').forEach((i) => { d[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value; });
        try { this._drawProviders(box, (await post('/providers', { [id]: d })).providers); say('Đã lưu.'); } catch (e) { say(e.message, true); }
      };
      f.onsubmit = (e) => { e.preventDefault(); save(); };
      const clear = f.querySelector('[data-clear]');
      if (clear) clear.onclick = () => save({ clear_key: true });
      f.querySelector('[data-try]').onclick = async () => {
        say('Đang thử…');
        let msg, bad = false;
        try { const r = await post('/providers/test', { id }); msg = `✓ "${r.sample}" (${(r.ms / 1000).toFixed(1)} giây)`; } catch (e) { msg = e.message; bad = true; }
        await this._loadProviders(box);
        say(msg, bad);
      };
    });
  },

  async _selftest(t) {
    const s = this._s;
    s.testing[t] = true; s.testing[`${t}_out`] = ''; this._draw();
    try {
      const r = await this._call('/selftest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ target: t }) });
      s.testing[`${t}_out`] = `Mẫu: "${r.sample}" (${(r.ms / 1000).toFixed(1)} giây)`;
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
      <div class="st-card">
        ${panelHead('01', 'Ứng dụng Windows', 'dịch mọi vùng trên mọi màn hình')}
        <ol class="st-steps">
          <li><a href="${API}/download/exe">Tải ZEROXAI-ScreenTranslator.exe</a> và chạy (không cần cài gì thêm). Windows SmartScreen có thể hỏi: chọn <b>Thông tin thêm → Vẫn chạy</b>.</li>
          <li>Lần sau bấm <b>Bật nút nổi</b> ở đầu trang này là mở được.</li>
          <li>Nút tròn <b>文</b> hiện ở mép phải màn hình. Kéo để đổi chỗ; bấm để chọn vùng, hoặc nhấn <b>Ctrl+Alt+T</b>.</li>
          <li>Kéo chọn vùng chữ: ảnh dịch phủ đúng lên vùng đó, thanh công cụ ở dưới (đổi ngôn ngữ, xem gốc, chép), bên phải là bản dịch dạng văn bản. Esc để đóng.</li>
          <li>Chuột phải vào nút để chọn ngôn ngữ đích, mở trang này hoặc thoát.</li>
        </ol>
        <p class="st-muted" style="margin-top:10px">Ứng dụng tự dùng ZEROXAI trên máy nếu có, không thì dùng sonxit.io.vn (cần Internet).</p>
      </div>
      <div class="st-card">
        ${panelHead('02', 'Tiện ích Chrome / Edge', 'dịch vùng trên trang web')}
        <ol class="st-steps">
          <li>Mở <span class="st-code">chrome://extensions</span> (Edge: <span class="st-code">edge://extensions</span>), bật <b>Chế độ nhà phát triển</b>.</li>
          <li><a href="${API}/download/extension">Tải tiện ích (zip)</a>, giải nén.</li>
          <li>Bấm <b>Tải tiện ích đã giải nén</b>, chọn thư mục <span class="st-code">extension</span> vừa giải nén.</li>
          <li>Bấm biểu tượng tiện ích hoặc <b>Alt+Shift+T</b> trên trang cần dịch, rồi kéo chọn vùng.</li>
        </ol>
        <p class="st-muted" style="margin-top:10px">Mặc định tiện ích dùng sonxit.io.vn; đổi sang ZEROXAI trên máy trong trang tuỳ chọn. Không chạy trên trang nội bộ của trình duyệt (chrome://, edge://), cửa hàng tiện ích và trình xem PDF.</p>
      </div></div>`;
  },
};
