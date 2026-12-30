// ZEROXAI Screen Translator — content script: nút nổi, chọn vùng, popup kết quả, lớp dịch tại chỗ.
// Toàn bộ giao diện nằm trong Shadow DOM để không đụng CSS của trang.
(() => {
  if (window.__zxST) return; // đã nạp: background gửi tiếp tin 'start'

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
  const paraCss = (p, min = 11, max = 26) => {
    const st = p.style || {}, c = [];
    if (st.size) c.push(`font-size:${Math.max(min, Math.min(max, st.size))}px`);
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

  const host = document.createElement('zx-screen-translator');
  host.style.cssText = 'all:initial;position:absolute;top:0;left:0;width:0;height:0;z-index:2147483646;';
  document.documentElement.appendChild(host);
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    :host{all:initial}
    *{box-sizing:border-box;font-family:"Segoe UI",system-ui,-apple-system,sans-serif}
    .fab{position:fixed;width:44px;height:44px;border-radius:50%;border:0;background:#111827;color:#fff;cursor:grab;
      box-shadow:0 6px 20px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700;z-index:3;transition:transform .12s, background .12s}
    .fab:hover{background:#1f2937;transform:scale(1.05)} .fab:active{cursor:grabbing;transform:scale(.97)}
    .fab:focus-visible{outline:3px solid #60a5fa;outline-offset:2px}
    .fab .tip{position:absolute;right:52px;white-space:nowrap;background:#111827;color:#fff;font-size:12px;padding:5px 9px;border-radius:6px;opacity:0;pointer-events:none;transition:opacity .12s}
    .fab:hover .tip{opacity:1}
    .sel{position:fixed;inset:0;cursor:crosshair;background:rgba(15,23,42,.38);z-index:4}
    .rect{position:fixed;border:2px solid #3b82f6;background:rgba(59,130,246,.08);box-shadow:0 0 0 9999px rgba(15,23,42,.38)}
    .sel.has-rect{background:transparent}
    .dims{position:fixed;background:#111827;color:#fff;font-size:11px;padding:3px 7px;border-radius:5px;pointer-events:none}
    .hint{position:fixed;top:16px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;font-size:13px;padding:8px 14px;border-radius:8px;pointer-events:none}
    .card{position:absolute;width:380px;max-width:calc(100vw - 24px);background:#fff;color:#111827;border-radius:12px;
      box-shadow:0 12px 40px rgba(15,23,42,.22),0 0 0 1px rgba(15,23,42,.06);z-index:5;display:flex;flex-direction:column;max-height:70vh;font-size:14px}
    .hd{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #eef0f3}
    .hd b{font-size:13px;font-weight:600;flex:1;color:#374151}
    select{font:inherit;font-size:12.5px;border:1px solid #d1d5db;border-radius:6px;padding:3px 6px;background:#fff;color:#111827}
    .ib{border:0;background:none;width:28px;height:28px;border-radius:6px;cursor:pointer;color:#4b5563;font-size:14px;display:inline-flex;align-items:center;justify-content:center}
    .ib:hover{background:#f3f4f6} .ib.on{background:#e0ebff;color:#1d4ed8}
    .bd{padding:12px;overflow:auto;line-height:1.55;white-space:pre-wrap;word-break:break-word;user-select:text}
    .p{margin:0 0 10px} .p:last-child{margin:0} .muted{color:#6b7280;font-size:12.5px}
    .warn{margin:0 12px 10px;padding:8px 10px;background:#fff7ed;color:#9a3412;border-radius:8px;font-size:12.5px}
    .err{color:#b91c1c}
    .ft{display:flex;gap:6px;padding:10px 12px;border-top:1px solid #eef0f3;flex-wrap:wrap}
    .btn{font:inherit;font-size:12.5px;border:1px solid #d1d5db;background:#fff;color:#111827;border-radius:7px;padding:5px 10px;cursor:pointer}
    .btn:hover{background:#f9fafb} .btn.pri{background:#111827;color:#fff;border-color:#111827} .btn.pri:hover{background:#1f2937}
    .btn:disabled{opacity:.5;cursor:default}
    .spin{width:16px;height:16px;border:2px solid #d1d5db;border-top-color:#111827;border-radius:50%;animation:s .8s linear infinite;display:inline-block;vertical-align:-3px;margin-right:8px}
    @keyframes s{to{transform:rotate(360deg)}}
    .ov{position:absolute;z-index:4;pointer-events:none}
    .ovb{position:absolute;background:rgba(255,255,255,.96);color:#111827;border-radius:3px;padding:1px 3px;line-height:1.2;overflow:hidden;
      box-shadow:0 0 0 1px rgba(59,130,246,.35);pointer-events:auto;word-break:break-word}
    .ovbar{position:absolute;display:flex;gap:4px;pointer-events:auto;background:#111827;border-radius:8px;padding:3px}
    .ovbar button{border:0;background:none;color:#fff;font-size:12px;padding:4px 8px;border-radius:6px;cursor:pointer} .ovbar button:hover{background:#374151}
  </style><div id="ui"></div>`;
  const ui = root.getElementById('ui');

  let fab = null, sel = null, card = null, ov = null, port = null, last = null, pinned = false;
  const prefs = { target: 'vi', mode: 'overlay', fabPos: null }; // kết quả chính: ảnh dịch phủ tại chỗ

  async function loadPrefs() {
    const s = await chrome.storage.sync.get(['target', 'mode']);
    const l = await chrome.storage.local.get(['fabPos']);
    Object.assign(prefs, { target: s.target || 'vi', mode: s.mode || 'overlay', fabPos: l.fabPos || null });
  }

  function connect() {
    if (port) return port;
    port = chrome.runtime.connect({ name: 'st' });
    port.onDisconnect.addListener(() => { port = null; });
    port.onMessage.addListener(onMessage);
    return port;
  }

  // ── Nút nổi (kéo thả, nhớ vị trí, bám mép) ─────────────────
  function showFab() {
    if (fab) return;
    fab = document.createElement('button');
    fab.className = 'fab';
    fab.setAttribute('aria-label', 'Dịch vùng màn hình');
    fab.innerHTML = '文<span class="tip">Dịch vùng màn hình (Alt+Shift+T)</span>';
    const place = (x, y) => {
      const nx = Math.min(Math.max(8, x), innerWidth - 52);
      const ny = Math.min(Math.max(8, y), innerHeight - 52);
      fab.style.left = `${nx}px`; fab.style.top = `${ny}px`;
      return { x: nx, y: ny };
    };
    const p = prefs.fabPos || { x: innerWidth - 64, y: innerHeight * 0.55 };
    place(p.x, p.y);
    let drag = null;
    fab.addEventListener('pointerdown', (e) => {
      drag = { sx: e.clientX, sy: e.clientY, ox: fab.offsetLeft, oy: fab.offsetTop, moved: false };
      fab.setPointerCapture(e.pointerId);
    });
    fab.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) place(drag.ox + dx, drag.oy + dy);
    });
    fab.addEventListener('pointerup', () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (moved) {
        // bám mép gần nhất theo chiều ngang
        const x = fab.offsetLeft + 22 < innerWidth / 2 ? 8 : innerWidth - 52;
        prefs.fabPos = place(x, fab.offsetTop);
        chrome.storage.local.set({ fabPos: prefs.fabPos });
      } else startSelect();
    });
    fab.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startSelect(); } });
    ui.appendChild(fab);
  }

  // ── Chọn vùng ─────────────────────────────────────────────
  function startSelect() {
    closeCard(); closeOverlay();
    if (sel) return;
    sel = document.createElement('div');
    sel.className = 'sel';
    sel.innerHTML = '<div class="hint">Kéo chuột để chọn vùng cần dịch · Esc để huỷ</div>';
    let a = null, rectEl = null, dims = null, r = null;
    sel.addEventListener('pointerdown', (e) => {
      a = { x: e.clientX, y: e.clientY };
      sel.setPointerCapture(e.pointerId);
      rectEl = document.createElement('div'); rectEl.className = 'rect';
      dims = document.createElement('div'); dims.className = 'dims';
      sel.append(rectEl, dims); sel.classList.add('has-rect');
    });
    sel.addEventListener('pointermove', (e) => {
      if (!a) return;
      r = { x: Math.min(a.x, e.clientX), y: Math.min(a.y, e.clientY), w: Math.abs(e.clientX - a.x), h: Math.abs(e.clientY - a.y) };
      Object.assign(rectEl.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
      dims.textContent = `${Math.round(r.w * devicePixelRatio)} × ${Math.round(r.h * devicePixelRatio)}`;
      Object.assign(dims.style, { left: `${r.x}px`, top: `${Math.max(0, r.y - 22)}px` });
    });
    sel.addEventListener('pointerup', () => {
      const rr = r; endSelect();
      if (rr && rr.w >= 12 && rr.h >= 12) capture(rr);
    });
    ui.appendChild(sel);
    addEventListener('keydown', onKey, true);
  }
  function endSelect() { sel?.remove(); sel = null; removeEventListener('keydown', onKey, true); }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); endSelect(); } }

  // Ẩn mọi lớp của mình trước khi chụp để không lọt vào ảnh
  const nextFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))));
  async function capture(rect) {
    last = { rect, doc: { x: rect.x + scrollX, y: rect.y + scrollY } };
    host.style.visibility = 'hidden';
    await nextFrames();
    connect().postMessage({ type: 'translate', rect, viewportW: innerWidth, target: prefs.target });
    renderCard({ loading: 'CREATED' });
  }

  function onMessage(m) {
    if (m.type === 'captured') host.style.visibility = 'visible';
    else if (m.type === 'state') renderCard({ loading: m.state });
    else if (m.type === 'done') { last.result = m.result; last.scale = m.scale; show(); }
    else if (m.type === 'error') { host.style.visibility = 'visible'; renderCard({ error: m.error, code: m.code }); }
  }

  function show() {
    const res = last.result;
    const usable = res.paragraphs.some((p) => p.translatedText);
    if (prefs.mode === 'overlay' && usable) { closeCard(); renderOverlay(false); } else { closeOverlay(); renderCard({ result: res }); }
  }

  // ── Popup ─────────────────────────────────────────────────
  function cardPos() {
    // Ưu tiên: bên phải vùng chọn → bên trái → bên dưới → bên trên; không che vùng đang dịch nếu còn chỗ
    const { doc, rect } = last;
    const w = Math.min(380, innerWidth - 24), h = 240, gap = 12;
    const vx0 = scrollX + gap, vx1 = scrollX + innerWidth - gap, vy0 = scrollY + gap, vy1 = scrollY + innerHeight - gap;
    const clampX = (x) => Math.min(Math.max(vx0, x), vx1 - w);
    const clampY = (y) => Math.min(Math.max(vy0, y), Math.max(vy0, vy1 - h));
    if (doc.x + rect.w + gap + w <= vx1) return { x: doc.x + rect.w + gap, y: clampY(doc.y) };
    if (doc.x - gap - w >= vx0) return { x: doc.x - gap - w, y: clampY(doc.y) };
    if (doc.y + rect.h + gap + h <= vy1) return { x: clampX(doc.x), y: doc.y + rect.h + gap };
    if (doc.y - gap - h >= vy0) return { x: clampX(doc.x), y: doc.y - gap - h };
    return { x: clampX(doc.x), y: clampY(doc.y) };
  }
  function closeCard() { card?.remove(); card = null; }

  function renderCard(st) {
    if (!card) { card = document.createElement('div'); card.className = 'card'; ui.appendChild(card); }
    const { x, y } = cardPos();
    Object.assign(card.style, { left: `${x}px`, top: `${y}px` });
    const langSel = `<select id="tl" aria-label="Ngôn ngữ đích">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === prefs.target ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
    let body = '', foot = '', warn = '';
    if (st.loading) {
      body = `<div><span class="spin"></span>${esc(STAGES[st.loading] || 'Đang xử lý…')}</div><div class="muted" style="margin-top:6px">Đọc chữ trên máy chủ ZEROXAI; phần chữ có thể gửi tới dịch vụ dịch ngoài.</div>`;
      foot = '<button class="btn" data-a="cancel">Huỷ</button>';
    } else if (st.error) {
      const unavailable = ['model_unavailable', 'not_local', 'offline'].includes(st.code);
      body = `<div class="err">${st.code === 'login_required' ? 'Cần đăng nhập admin ZEROXAI trên trình duyệt này (một lần), rồi bấm Thử lại.' : esc(st.error)}</div>${unavailable ? '<div class="muted" style="margin-top:6px">Mở ZEROXAI → Screen Translator → Cài đặt để kiểm tra model dịch cục bộ.</div>' : ''}`;
      foot = `${st.code === 'login_required' ? '<button class="btn pri" data-a="login">Đăng nhập</button>' : ''}<button class="btn pri" data-a="again">Thử lại</button><button class="btn" data-a="close">Đóng</button>`;
    } else {
      const res = st.result;
      const orig = !!st.showOriginal;
      body = res.paragraphs.length
        ? res.paragraphs.map((p) => `<p class="p" dir="auto" style="${paraCss(p)}">${paraHtml(p, orig)}</p>`).join('')
        : '<div class="muted">Không tìm thấy chữ trong vùng đã chọn.</div>';
      if (res.warnings?.length) warn = `<div class="warn">${res.warnings.map(esc).join('<br>')}</div>`;
      foot = `<button class="btn pri" data-a="copy">Sao chép bản dịch</button><button class="btn" data-a="copyo">Sao chép gốc</button>
        <button class="btn" data-a="toggle">${orig ? 'Xem bản dịch' : 'Xem gốc'}</button><button class="btn" data-a="again">Dịch lại</button>
        <button class="btn" data-a="overlay" ${res.paragraphs.some((p) => p.translatedText) ? '' : 'disabled'}>Dịch tại chỗ</button>`;
    }
    const src = st.result?.sourceLanguage ? (LANGS[st.result.sourceLanguage] || st.result.sourceLanguage) : 'Tự nhận diện';
    card.innerHTML = `<div class="hd"><b>${esc(src)} →</b>${langSel}
        <button class="ib ${pinned ? 'on' : ''}" data-a="pin" title="${pinned ? 'Bỏ ghim' : 'Ghim popup'}">📌</button>
        <button class="ib" data-a="close" title="Đóng">✕</button></div>
      <div class="bd">${body}</div>${warn}<div class="ft">${foot}</div>`;
    card.querySelector('#tl').onchange = (e) => { prefs.target = e.target.value; chrome.storage.sync.set({ target: prefs.target }); if (last?.result) capture(last.rect); };
    card.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => act(b.dataset.a, st); });
  }

  function act(a, st) {
    const res = last?.result;
    const text = (orig) => res.paragraphs.map((p) => (orig || !p.translatedText ? p.text : p.translatedText)).join('\n\n');
    if (a === 'close') { closeCard(); }
    else if (a === 'cancel') { connect().postMessage({ type: 'cancel' }); }
    else if (a === 'login') { connect().postMessage({ type: 'login' }); }
    else if (a === 'pin') { pinned = !pinned; renderCard(st); }
    else if (a === 'copy' || a === 'copyo') {
      copyRich(text(a === 'copyo'), richHtml(res.paragraphs, a === 'copyo')).then(() => flash(a === 'copy' ? 'Đã sao chép bản dịch' : 'Đã sao chép bản gốc'),
        () => flash('Trình duyệt chặn sao chép trên trang này'));
    } else if (a === 'toggle') renderCard({ result: res, showOriginal: !st.showOriginal });
    else if (a === 'again') capture(last.rect);
    else if (a === 'overlay') { prefs.mode = 'overlay'; chrome.storage.sync.set({ mode: 'overlay' }); closeCard(); renderOverlay(false); }
  }

  function flash(msg) {
    const b = card?.querySelector('[data-a="copy"]');
    if (!b) return;
    const t = b.textContent; b.textContent = msg; setTimeout(() => { if (b.isConnected) b.textContent = t; }, 1400);
  }

  // ── Lớp dịch tại chỗ ──────────────────────────────────────
  function closeOverlay() { ov?.remove(); ov = null; }
  function renderOverlay(original) {
    closeOverlay();
    const { result: res, scale, doc, rect } = last;
    ov = document.createElement('div');
    ov.className = 'ov';
    Object.assign(ov.style, { left: `${doc.x}px`, top: `${doc.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
    if (!original && res.translatedImage) {
      // Ảnh dịch (xoá chữ gốc, vẽ bản dịch) phủ đúng vùng đã chọn — lớp riêng, trang web bên dưới không bị sửa
      const im = document.createElement('img');
      im.src = res.translatedImage; im.alt = 'Ảnh đã dịch';
      Object.assign(im.style, { position: 'absolute', left: '0', top: '0', width: `${rect.w}px`, height: `${rect.h}px`, pointerEvents: 'none' });
      ov.appendChild(im);
      ui.appendChild(ov);
    }
    for (const p of (!original && res.translatedImage) ? [] : res.paragraphs) {
      const bb = p.boundingBox;
      const el = document.createElement('div');
      el.className = 'ovb';
      const w = Math.max(24, bb.width / scale), h = Math.max(14, bb.height / scale);
      Object.assign(el.style, { left: `${bb.x / scale}px`, top: `${bb.y / scale}px`, width: `${w}px`, minHeight: `${h}px` });
      el.dir = 'auto'; el.innerHTML = paraHtml(p, original);
      el.style.cssText += `;${paraCss(p, 10, 40)}${paraColors(p)}`;
      el.title = original ? (p.translatedText || '') : p.text;
      ov.appendChild(el);
      // co cỡ chữ cho vừa khung gốc (tối thiểu 10px; vẫn không vừa thì cho tràn xuống, không cắt chữ)
      let fs = Math.min(40, Math.max(10, p.style?.size ? p.style.size / scale : h / Math.max(1, p.blockIds.length) * 0.8));
      el.style.fontSize = `${fs}px`;
      ui.appendChild(ov);
      while (el.scrollHeight > h + 2 && fs > 10) { fs -= 1; el.style.fontSize = `${fs}px`; }
    }
    const bar = document.createElement('div');
    bar.className = 'ovbar';
    Object.assign(bar.style, { left: '0px', top: `${rect.h + 6}px` });
    bar.innerHTML = `<button data-o="toggle">${original ? 'Xem bản dịch' : 'Xem gốc'}</button><button data-o="popup">Xem dạng popup</button><button data-o="close">Đóng ✕</button>`;
    bar.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.o === 'toggle') renderOverlay(!original);
        else if (b.dataset.o === 'popup') { prefs.mode = 'popup'; chrome.storage.sync.set({ mode: 'popup' }); closeOverlay(); renderCard({ result: res }); }
        else closeOverlay();
      };
    });
    ov.appendChild(bar);
    ui.appendChild(ov);
  }

  // Bấm ra ngoài popup (khi chưa ghim) thì đóng
  addEventListener('pointerdown', (e) => {
    if (card && !pinned && !e.composedPath().includes(host)) closeCard();
  }, true);

  window.__zxST = {
    async start() { await loadPrefs(); showFab(); startSelect(); },
  };
  chrome.runtime.onMessage.addListener((m) => { if (m.type === 'start') window.__zxST.start(); });
})();
