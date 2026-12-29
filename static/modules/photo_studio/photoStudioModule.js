/* Photo Studio (/photo-studio) — chỉnh ảnh realtime trong trình duyệt.
   model.js: dữ liệu chỉnh sửa · face.js: tìm khuôn mặt, mask, biến dạng · engine.js: WebGL2 · store.js: dự án trong IndexedDB ·
   ai.js + aiPanel.js: công cụ AI, chỗ duy nhất gọi máy chủ và chỉ khi người dùng bấm. */

import { pageHero } from '../../components/pageHero.js';
import { authStore } from '../../stores/authStore.js';
import { eventBus } from '../../stores/eventBus.js';
import { aiPanel, aiState } from './aiPanel.js';
import { Engine } from './engine.js';
import { MAX_FACES, findFaces, findFacesInWorker, stopFaceWorker } from './face.js';
import { FILTERS } from './filters.js';
import { LOOKS, SWATCHES } from './looks.js';
import { BANDS, BASE, COLOR, FX, LIGHT, MAKEUP, MAKEUP_ALL, SHAPE, SKIN, activeAi, activeSteps, cropPixels, curveSampler, faceOn, faceParams, flip, frameSize, isFilter, newDoc, newFilterLayer, newLayer, outToSource, rotateRight, setFace, upgradeDoc, withFilter } from './model.js';
import * as store from './store.js';

const MAX_BYTES = 100 * 1024 * 1024;
const MAX_PIXELS = 60_000_000;
const MAX_HISTORY = 100;
const RATIOS = [['Tự do', 0], ['Gốc', -1], ['1:1', 1], ['4:5', 4 / 5], ['5:4', 5 / 4], ['3:4', 3 / 4], ['4:3', 4 / 3], ['9:16', 9 / 16], ['16:9', 16 / 9]];
const FACE_EDGE = 4096; // cạnh ảnh dùng để tìm mặt và dựng mask
const HSL_AXES = [['Sắc', 0], ['Đậm', 1], ['Sáng', 2]];
const CURVE_TABS = [['rgb', 'Chung'], ['r', 'Đỏ'], ['g', 'Lục'], ['b', 'Lam']];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });
const clone = (v) => JSON.parse(JSON.stringify(v));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const owner = () => authStore.user?.email || '';

let cssReady = null;
function loadCss() {
  return (cssReady ||= new Promise((resolve) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = '/styles/photo-studio.css';
    l.onload = l.onerror = resolve;
    document.head.appendChild(l);
  }));
}

/** Giải mã đúng hướng EXIF, giữ màu ở vùng trong suốt, thu nhỏ nếu vượt giới hạn texture của máy. */
async function decode(blob, maxEdge) {
  const opt = { imageOrientation: 'from-image', premultiplyAlpha: 'none' };
  let bmp;
  try { bmp = await createImageBitmap(blob, opt); } catch {
    throw new Error('Không đọc được ảnh. Hãy dùng JPEG, PNG, WebP hoặc AVIF; HEIC chỉ mở được trên Safari.');
  }
  const { width: w, height: h } = bmp;
  if (w * h > MAX_PIXELS) { bmp.close(); throw new Error(`Ảnh ${Math.round(w * h / 1e6)} MP vượt giới hạn ${MAX_PIXELS / 1e6} MP.`); }
  const k = maxEdge / Math.max(w, h);
  if (k >= 1) return { bmp, w, h, reduced: false };
  bmp.close();
  const small = await createImageBitmap(blob, { ...opt, resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high' });
  return { bmp: small, w, h, reduced: true };
}

const sliderRow = ([key, label, min, max, step], value, attr) => `
  <label class="ps-sl"><span>${label}</span><output>${fmt(value, step)}</output>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" ${attr}="${key}" aria-label="${label}" title="Bấm đúp để về 0"></label>`;
const fmt = (v, step) => (v > 0 ? '+' : '') + (step < 1 ? Number(v).toFixed(2) : v);

export const photoStudioModule = {
  id: 'photo_studio',
  name: 'Photo Studio',
  route: '/photo-studio',
  icon: '📷',
  category: 'Vision AI',
  description: 'Chỉnh màu, làm đẹp và trang điểm ảnh realtime, không phá huỷ ảnh gốc',

  ...aiPanel,

  async render(el) {
    await loadCss();
    if (window.router?.currentModule?.id !== this.id) return;
    this.el = el;
    this.off = new AbortController();
    this.home();
  },

  unmount(el) {
    this.closeEditor();
    stopFaceWorker();
    this.off?.abort();
    this.off = null;
    this.el = null;
    if (el) el.innerHTML = '';
  },

  /* ---------- màn hình mở ảnh ---------- */

  async home() {
    this.closeEditor();
    const el = this.el;
    el.innerHTML = `${pageHero(this, {
      title: 'Photo <span class="thin">Studio</span>',
      sub: 'Bộ lọc màu, làm đẹp, trang điểm, chỉnh sáng, đường cong, cắt xoay ngay trên máy của bạn. Ảnh gốc luôn được giữ nguyên.',
      meta: ['Xử lý trong trình duyệt', 'Chỉ gửi ảnh đi khi bạn bấm công cụ AI', 'Lưu dự án để sửa tiếp'],
    })}
      <section class="mp-panel ps-home">
        <label class="ps-drop" tabindex="0" id="ps-drop"><b>Chọn hoặc kéo thả ảnh vào đây</b><span>JPEG, PNG, WebP, AVIF · tối đa 100 MB, ${MAX_PIXELS / 1e6} MP</span>
          <input type="file" id="ps-file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/bmp" hidden></label>
        <h3>Dự án đã lưu trên trình duyệt này <small class="ps-dim" id="ps-used"></small></h3>
        <div class="ps-projects" id="ps-projects"></div>
      </section>`;
    const drop = el.querySelector('#ps-drop');
    const input = el.querySelector('#ps-file');
    input.onchange = () => { if (input.files[0]) this.importFile(input.files[0]); input.value = ''; };
    drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } };
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('on'); };
    drop.ondragleave = () => drop.classList.remove('on');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('on'); if (e.dataTransfer.files[0]) this.importFile(e.dataTransfer.files[0]); };
    await this.renderProjects();
  },

  async renderProjects() {
    const box = this.el?.querySelector('#ps-projects');
    if (!box) return;
    let items = [];
    try { items = await store.list(owner()); } catch (e) { box.innerHTML = `<p class="ps-dim">Không mở được bộ nhớ trình duyệt: ${esc(e.message)}. Bạn vẫn chỉnh được ảnh nhưng dự án sẽ không được lưu.</p>`; return; }
    store.usedBytes(items.map((p) => p.id)).then((n) => { const s = this.el?.querySelector('#ps-used'); if (s) s.textContent = n ? `${(n / 1048576).toFixed(1)} MB` : ''; }).catch(() => {});
    box.innerHTML = items.length ? items.map((p) => `
      <div class="ps-proj" data-id="${esc(p.id)}">
        <button type="button" class="ps-open">${p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : '<i></i>'}<b>${esc(p.name)}</b><small>${p.w}×${p.h} · ${new Date(p.updatedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</small></button>
        <button type="button" class="ps-del" aria-label="Xoá dự án ${esc(p.name)}">Xoá</button>
      </div>`).join('') : '<p class="ps-dim">Chưa có dự án nào.</p>';
    box.querySelectorAll('.ps-proj').forEach((row) => {
      const item = items.find((p) => p.id === row.dataset.id);
      row.querySelector('.ps-open').onclick = () => this.openProject(item);
      row.querySelector('.ps-del').onclick = async () => {
        if (!window.confirm(`Xoá dự án "${item.name}" và ảnh gốc lưu trong trình duyệt?`)) return;
        try { await store.remove(item.id); } catch (e) { toast(e.message, 'error'); }
        this.renderProjects();
      };
    });
  },

  async importFile(f) {
    if (f.size > MAX_BYTES) { toast('Ảnh vượt quá 100 MB.', 'error'); return; }
    const now = Date.now();
    const item = { id: crypto.randomUUID?.() || `${now}-${Math.random().toString(36).slice(2)}`, owner: owner(), name: f.name, w: 0, h: 0, doc: newDoc(), thumb: '', createdAt: now, updatedAt: now };
    if (!(await this.openEditor(item, f))) return;
    try {
      await store.create({ ...item, doc: clone(item.doc) }, new Blob([f], { type: f.type }));
      this.e.saved = true;
      this.scheduleSave();
    } catch (e) {
      this.status('Không lưu được dự án');
      toast(`Không lưu được dự án vào trình duyệt (${e?.name === 'QuotaExceededError' ? 'hết dung lượng' : e?.message || 'bị chặn'}). Nhớ xuất ảnh trước khi rời trang.`, 'error');
    }
  },

  async openProject(item) {
    try {
      const blob = await store.file(item.id);
      if (!blob) throw new Error('Không tìm thấy ảnh gốc của dự án.');
      if (await this.openEditor({ ...item, doc: upgradeDoc(clone(item.doc)) }, blob)) this.e.saved = true;
    } catch (e) { toast(e.message, 'error'); }
  },

  /* ---------- editor ---------- */

  async openEditor(item, blob) {
    const el = this.el;
    const canvas = document.createElement('canvas');
    let engine;
    let img;
    try {
      engine = new Engine(canvas);
      img = await decode(blob, engine.maxTexture);
      if (this.el !== el || !el) throw null;
      engine.setImage(img.bmp);
      img.bmp.close();
    } catch (e) {
      engine?.dispose();
      if (e) toast(e.message, 'error');
      return false;
    }
    item.w = img.w;
    item.h = img.h;
    const e = this.e = { item, blob, engine, canvas, doc: item.doc, undo: [], redo: [], last: JSON.stringify(item.doc), layer: null,
      tab: 'light', curve: 'rgb', axis: 0, crop: null, ratio: 0, split: null, hold: false, fit: true, view: { s: 1, x: 0, y: 0 }, saved: false, off: new AbortController(), pts: new Map(),
      faces: null, faceJob: null, faceError: '', face: null, heal: false, brush: 14, ...aiState() };
    el.innerHTML = `
      <div class="ps" tabindex="-1">
        <div class="ps-bar">
          <button class="btn btn-secondary" data-act="home">‹ Ảnh khác</button>
          <span class="ps-name" title="${esc(item.name)}">${esc(item.name)}</span><small class="ps-status" role="status"></small>
          <span class="ps-sp"></span>
          <button class="btn btn-secondary" data-act="undo" title="Ctrl+Z">Hoàn tác</button>
          <button class="btn btn-secondary" data-act="redo" title="Ctrl+Shift+Z">Làm lại</button>
          <button class="btn btn-secondary" data-act="split" aria-pressed="false">So sánh</button>
          <button class="btn btn-secondary" data-hold title="Nhấn giữ để xem ảnh gốc">Giữ xem gốc</button>
          <button class="btn btn-primary" data-act="export">Xuất ảnh</button>
        </div>
        <div class="ps-main">
          <div class="ps-stage"><canvas class="ps-mask" hidden></canvas><div class="ps-faces"></div><i class="ps-brush" hidden></i><div class="ps-divider" hidden role="slider" tabindex="0" aria-label="Vạch so sánh trước và sau" aria-valuemin="0" aria-valuemax="100"><i></i></div>
            <div class="ps-crop" hidden><i data-h="nw"></i><i data-h="n"></i><i data-h="ne"></i><i data-h="e"></i><i data-h="se"></i><i data-h="s"></i><i data-h="sw"></i><i data-h="w"></i></div>
            <div class="ps-zoom"><button data-act="zout" aria-label="Thu nhỏ">−</button><output></output><button data-act="zin" aria-label="Phóng to">+</button><button data-act="fit">Vừa khung</button><button data-act="full">100%</button></div>
          </div>
          <aside class="ps-side"></aside>
        </div>
      </div>
      <dialog class="ps-dlg"></dialog>`;
    e.root = el.querySelector('.ps');
    e.stage = el.querySelector('.ps-stage');
    e.side = el.querySelector('.ps-side');
    e.dlg = el.querySelector('.ps-dlg');
    e.stage.prepend(canvas);
    store.prune(item.id, item.doc.ai.map((l) => l.id)).catch(() => {});
    this.bind();
    this.panel();
    this.buttons();
    e.ro = new ResizeObserver(() => this.resize());
    e.ro.observe(e.stage);
    this.resize();
    if (img.reduced) toast(`Máy này chỉ xử lý được cạnh tối đa ${engine.maxTexture} px, ảnh làm việc và ảnh xuất sẽ được thu nhỏ. File gốc trong dự án vẫn nguyên.`, 'warning');
    if (faceOn(e.doc)) this.needFaces().catch(() => {});
    return true;
  },

  closeEditor() {
    const e = this.e;
    if (!e) return;
    if (e.timer) { clearTimeout(e.timer); this.save(e); }
    this.e = null;
    e.aiJob?.ctl.abort();
    cancelAnimationFrame(e.raf);
    e.off.abort();
    e.ro?.disconnect();
    e.engine.dispose();
  },

  get layer() { const e = this.e; const own = e.doc.layers.filter((l) => !isFilter(l)); return own.find((l) => l.id === e.layer) || own.at(-1); },
  get filter() { return this.e.doc.layers.find(isFilter); },

  bind() {
    const e = this.e;
    const signal = e.off.signal;
    const on = (t, type, fn, opt = {}) => t.addEventListener(type, fn, { signal, ...opt });
    on(e.root, 'click', (ev) => { const b = ev.target.closest('[data-act]'); if (b && !b.disabled) this.act(b.dataset.act, b); });
    on(e.side, 'input', (ev) => this.input(ev.target));
    on(e.side, 'change', (ev) => { this.input(ev.target); this.commit(); });
    on(e.side, 'dblclick', (ev) => {
      const r = ev.target.closest('.ps-sl')?.querySelector('input[type=range]');
      if (!r) return;
      r.value = r.dataset.hundred || r.dataset.opacity || r.dataset.face === 'mk' ? 100 : 0;
      this.input(r);
      this.commit();
    });
    const hold = e.root.querySelector('[data-hold]');
    const setHold = (v) => { if (e.hold !== v) { e.hold = v; this.draw(); } };
    on(hold, 'pointerdown', () => setHold(true));
    on(window, 'pointerup', () => setHold(false));
    on(window, 'pointercancel', () => setHold(false));
    on(hold, 'keydown', (ev) => { if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); setHold(true); } });
    on(hold, 'keyup', () => setHold(false));
    on(hold, 'contextmenu', (ev) => ev.preventDefault());
    on(document, 'keydown', (ev) => {
      if (!(ev.ctrlKey || ev.metaKey) || e.dlg.open || /^(textarea|select)$/i.test(ev.target.tagName) || (ev.target.tagName === 'INPUT' && ev.target.type !== 'range')) return;
      const k = ev.key.toLowerCase();
      if (k === 'z' || k === 'y') { ev.preventDefault(); this.act(k === 'y' || ev.shiftKey ? 'redo' : 'undo'); }
    });
    on(e.stage, 'wheel', (ev) => { ev.preventDefault(); const p = this.pos(ev); this.zoom(Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.0015)), p.x, p.y); }, { passive: false });
    on(e.canvas, 'webglcontextlost', (ev) => { ev.preventDefault(); this.status('Đang khôi phục đồ hoạ…'); });
    on(e.canvas, 'webglcontextrestored', async () => {
      try {
        e.engine.init();
        const img = await decode(e.blob, e.engine.maxTexture);
        e.engine.setImage(img.bmp);
        img.bmp.close();
        if (e.faces) e.engine.setFaces(e.faces);
        this.status('');
        this.panel();
        this.draw();
      } catch (err) { toast(err.message, 'error'); }
    });
    this.bindStage(on);
    const div = e.stage.querySelector('.ps-divider');
    on(div, 'pointerdown', (ev) => {
      ev.stopPropagation();
      div.setPointerCapture(ev.pointerId);
      div.onpointermove = (m) => { e.split = clamp(this.pos(m).x / e.stage.clientWidth, 0, 1); this.draw(); };
      div.onpointerup = div.onpointercancel = () => { div.onpointermove = null; };
    });
    on(div, 'keydown', (ev) => {
      const d = { ArrowLeft: -0.02, ArrowRight: 0.02 }[ev.key];
      if (d) { ev.preventDefault(); e.split = clamp(e.split + d, 0, 1); this.draw(); }
    });
  },

  pos(ev) { const r = this.e.stage.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; },

  /** Kéo ảnh, chụm hai ngón, và kéo khung cắt. */
  bindStage(on) {
    const e = this.e;
    let drag = null;
    let stroke = false; // đang tô vùng cần xoá
    let tap = null; // đang chấm mụn: chạm rồi nhấc tại chỗ; kéo thì vẫn là di chuyển ảnh
    on(e.stage, 'pointerdown', (ev) => {
      if (ev.target.closest('.ps-zoom, .ps-divider, .ps-faces button') || ev.button > 0) return;
      const p = this.pos(ev);
      tap = e.heal && !e.pts.size ? p : null;
      if (stroke) { e.strokes.pop(); stroke = false; this.draw(); } // ngón thứ hai: chuyển sang phóng to
      if (e.erase && !e.aiJob && !e.pts.size) stroke = true;
      e.stage.setPointerCapture(ev.pointerId);
      e.pts.set(ev.pointerId, p);
      if (stroke) this.strokeTo(p, true);
      const box = e.crop && ev.target.closest('.ps-crop');
      drag = box && e.pts.size === 1 ? { h: ev.target.dataset.h || 'move', p, start: { ...e.crop.crop } } : null;
    });
    on(e.stage, 'pointermove', (ev) => {
      const old = e.pts.get(ev.pointerId);
      const p = this.pos(ev);
      this.brush(p);
      if (!old) return;
      if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) < 6 && e.pts.size === 1) return;
      tap = null;
      if (stroke) { e.pts.set(ev.pointerId, p); this.strokeTo(p); return; }
      if (drag) { this.dragCrop(drag, p); return; }
      const other = [...e.pts].find(([id]) => id !== ev.pointerId)?.[1];
      e.pts.set(ev.pointerId, p);
      if (other) {
        const d0 = Math.hypot(old.x - other.x, old.y - other.y);
        const d1 = Math.hypot(p.x - other.x, p.y - other.y);
        if (d0 > 0) this.zoom(d1 / d0, (p.x + other.x) / 2, (p.y + other.y) / 2);
        e.view.x += (p.x - old.x) / 2;
        e.view.y += (p.y - old.y) / 2;
      } else { e.view.x += p.x - old.x; e.view.y += p.y - old.y; }
      e.fit = false;
      this.bound();
      this.draw();
    });
    const up = (ev) => { e.pts.delete(ev.pointerId); drag = null; if (stroke) { stroke = false; this.panel(); } };
    on(e.stage, 'pointerup', (ev) => { up(ev); if (tap) this.healAt(tap); tap = null; });
    on(e.stage, 'pointerleave', () => this.brush(null));
    on(e.stage, 'pointercancel', up);
  },

  dragCrop(d, p) {
    const e = this.e;
    const f = frameSize(e.engine.src, e.crop);
    const dx = (p.x - d.p.x) / (e.view.s * f.w);
    const dy = (p.y - d.p.y) / (e.view.s * f.h);
    const s = d.start;
    let { x, y, w, h } = s;
    if (d.h === 'move') {
      x = clamp(x + dx, 0, 1 - w);
      y = clamp(y + dy, 0, 1 - h);
    } else {
      const minW = Math.min(1, 16 / f.w);
      const minH = Math.min(1, 16 / f.h);
      const west = d.h.includes('w');
      const north = d.h.includes('n');
      const maxW = west ? s.x + s.w : 1 - s.x;
      const maxH = north ? s.y + s.h : 1 - s.y;
      if (/[ew]/.test(d.h)) w = clamp(s.w + (west ? -dx : dx), minW, maxW);
      if (/[ns]/.test(d.h)) h = clamp(s.h + (north ? -dy : dy), minH, maxH);
      const r = this.ratio();
      if (r) {
        const k = r * f.h / f.w; // w = h·k theo đơn vị chuẩn hoá
        if (/^[ns]$/.test(d.h)) w = h * k; else h = w / k;
        const fit = Math.min(1, maxW / w, maxH / h);
        w *= fit; h *= fit;
      }
      if (west) x = s.x + s.w - w;
      if (north) y = s.y + s.h - h;
    }
    e.crop.crop = { x, y, w, h };
    this.draw();
  },

  ratio() {
    const e = this.e;
    if (e.ratio >= 0) return e.ratio;
    const f = frameSize(e.engine.src, e.crop);
    return f.w / f.h;
  },

  applyRatio() {
    const e = this.e;
    const r = this.ratio();
    if (!r) return;
    const f = frameSize(e.engine.src, e.crop);
    const k = r * f.h / f.w;
    const w = Math.min(1, k);
    const h = w / k;
    e.crop.crop = { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
  },

  /* ---------- khung nhìn ---------- */

  /** Khi đang cắt: hiện cả khung ảnh; ngoài ra hiện phần đã cắt. */
  shownDoc() {
    const e = this.e;
    return e.crop ? { ...e.doc, geom: { ...e.crop, crop: { x: 0, y: 0, w: 1, h: 1 } } } : e.doc;
  },

  resize() {
    const e = this.e;
    if (!e) return;
    const w = e.stage.clientWidth;
    const h = e.stage.clientHeight;
    if (!w || !h) return;
    e.dpr = Math.min(window.devicePixelRatio || 1, 2);
    e.canvas.width = Math.round(w * e.dpr);
    e.canvas.height = Math.round(h * e.dpr);
    if (e.fit) this.fitView(); else this.bound();
    this.draw(true);
  },

  fitView() {
    const e = this.e;
    const o = cropPixels(e.engine.src, this.shownDoc().geom);
    const pad = e.crop ? 28 : 12;
    const W = e.stage.clientWidth;
    const H = e.stage.clientHeight;
    const s = Math.min((W - pad * 2) / o.w, (H - pad * 2) / o.h);
    e.view = { s, x: (W - o.w * s) / 2, y: (H - o.h * s) / 2 };
    e.fit = true;
  },

  zoom(k, px, py) {
    const e = this.e;
    const s = clamp(e.view.s * k, 0.02, 16);
    const r = s / e.view.s;
    e.view = { s, x: px - (px - e.view.x) * r, y: py - (py - e.view.y) * r };
    e.fit = false;
    this.bound();
    this.draw();
  },

  /** Luôn giữ ít nhất 60 px ảnh trong khung. */
  bound() {
    const e = this.e;
    const o = cropPixels(e.engine.src, this.shownDoc().geom);
    e.view.x = clamp(e.view.x, 60 - o.w * e.view.s, e.stage.clientWidth - 60);
    e.view.y = clamp(e.view.y, 60 - o.h * e.view.s, e.stage.clientHeight - 60);
  },

  draw(now = false) {
    const e = this.e;
    if (!e) return;
    cancelAnimationFrame(e.raf);
    if (now) this.paint(); else e.raf = requestAnimationFrame(() => this.paint());
  },

  paint() {
    const e = this.e;
    if (!e) return;
    const doc = this.shownDoc();
    const o = cropPixels(e.engine.src, doc.geom);
    const v = e.view;
    const split = e.split != null && !e.crop;
    e.engine.draw(e.hold ? { ...doc, layers: [], face: null, heals: [], ai: [] } : doc, { x: Math.round(v.x * e.dpr), y: Math.round(v.y * e.dpr), w: o.w * v.s * e.dpr, h: o.h * v.s * e.dpr }, split ? e.split : 0);
    e.stage.querySelector('.ps-zoom output').textContent = `${Math.round(v.s * e.dpr * 100)}%`;
    const div = e.stage.querySelector('.ps-divider');
    div.hidden = !split;
    if (split) { div.style.left = `${e.split * 100}%`; div.setAttribute('aria-valuenow', Math.round(e.split * 100)); }
    this.markers(doc, o);
    this.paintStrokes(o);
    if (!this.aiReady(e.doc) && !e.doc.ai.some((l) => e.aiBad.has(l.id))) this.needAi();
    const box = e.stage.querySelector('.ps-crop');
    box.hidden = !e.crop;
    if (e.crop) {
      const c = e.crop.crop;
      Object.assign(box.style, { left: `${v.x + c.x * o.w * v.s}px`, top: `${v.y + c.y * o.h * v.s}px`, width: `${c.w * o.w * v.s}px`, height: `${c.h * o.h * v.s}px` });
      const size = e.side.querySelector('[data-size]');
      const px = cropPixels(e.engine.src, e.crop);
      if (size) size.textContent = `${px.w} × ${px.h} px`;
    }
  },

  /* ---------- lịch sử và lưu ---------- */

  commit() {
    const e = this.e;
    if (e.crop) return;
    const now = JSON.stringify(e.doc);
    if (now === e.last) return;
    e.undo.push(e.last);
    if (e.undo.length > MAX_HISTORY) e.undo.shift();
    e.redo = [];
    e.last = now;
    this.buttons();
    this.scheduleSave();
  },

  travel(from, to) {
    const e = this.e;
    if (!from.length) return;
    to.push(e.last);
    e.last = from.pop();
    e.doc = JSON.parse(e.last);
    if (e.fit) this.fitView(); else this.bound();
    this.panel();
    this.buttons();
    this.draw();
    this.scheduleSave();
  },

  buttons() {
    const e = this.e;
    const b = (a) => e.root.querySelector(`.ps-bar [data-act=${a}]`);
    b('undo').disabled = !e.undo.length || !!e.crop;
    b('redo').disabled = !e.redo.length || !!e.crop;
    b('export').disabled = b('split').disabled = !!e.crop;
    b('split').setAttribute('aria-pressed', e.split != null);
  },

  status(t) { const s = this.e?.root.querySelector('.ps-status'); if (s) s.textContent = t; },

  scheduleSave() {
    const e = this.e;
    if (!e.saved) return;
    this.status('Chưa lưu…');
    clearTimeout(e.timer);
    e.timer = setTimeout(() => this.save(e), 700);
  },

  async save(e) {
    e.timer = null;
    const doc = JSON.parse(e.last);
    try {
      if ((!faceOn(doc) || e.faces) && activeAi(doc).every((l) => e.engine.ai.has(l.id))) { // chưa tìm xong mặt hay chưa nạp lớp AI thì giữ ảnh bìa cũ
        const o = e.engine.outputSize(doc);
        const k = Math.min(1, 320 / Math.max(o.w, o.h));
        const c = e.engine.toCanvas(doc, Math.max(1, Math.round(o.w * k)), Math.max(1, Math.round(o.h * k)));
        e.item.thumb = c.toDataURL('image/webp', 0.8);
      }
      e.item.doc = doc;
      e.item.updatedAt = Date.now();
      await store.save({ ...e.item });
      if (this.e === e && !e.timer) this.status('Đã lưu trên trình duyệt');
    } catch (err) {
      if (this.e === e) this.status('Không lưu được dự án');
      console.warn('[photo-studio] lưu lỗi', err);
    }
  },

  /* ---------- thao tác ---------- */

  act(name, btn) {
    const e = this.e;
    const c = { x: e.stage.clientWidth / 2, y: e.stage.clientHeight / 2 };
    const layers = e.doc.layers;
    const i = layers.indexOf(this.layer);
    const refresh = () => { this.panel(); this.draw(); this.commit(); };
    switch (name) {
      case 'home': this.home(); break;
      case 'undo': if (!e.crop) this.travel(e.undo, e.redo); break;
      case 'redo': if (!e.crop) this.travel(e.redo, e.undo); break;
      case 'split': e.split = e.split == null ? 0.5 : null; this.buttons(); this.draw(); break;
      case 'export': this.exportDialog(); break;
      case 'zin': this.zoom(1.25, c.x, c.y); break;
      case 'zout': this.zoom(0.8, c.x, c.y); break;
      case 'fit': this.fitView(); this.draw(); break;
      case 'full': this.zoom(1 / e.dpr / e.view.s, c.x, c.y); break;
      case 'tab': e.tab = btn.dataset.tab; this.setCrop(e.tab === 'crop'); e.heal = e.erase = false; e.strokes = e.aiJob ? e.strokes : []; this.panel(); this.draw(); break;
      case 'axis': e.axis = Number(btn.dataset.v); this.panel(); break;
      case 'curve': e.curve = btn.dataset.v; this.panel(); break;
      case 'curve-reset': this.layer.p.curves[e.curve] = [[0, 0], [1, 1]]; refresh(); break;
      case 'l-add': { const l = newLayer(`Lớp ${layers.length + 1}`); layers.splice(i + 1, 0, l); e.layer = l.id; refresh(); break; }
      case 'l-del': if (layers.filter((l) => !isFilter(l)).length > 1) { layers.splice(i, 1); e.layer = layers[Math.max(0, i - 1)].id; refresh(); } break;
      case 'l-up': if (i < layers.length - 1) { layers.splice(i + 1, 0, layers.splice(i, 1)[0]); refresh(); } break;
      case 'l-down': if (i > 0) { layers.splice(i - 1, 0, layers.splice(i, 1)[0]); refresh(); } break;
      case 'l-reset': this.layer.p = newLayer().p; refresh(); break;
      case 'l-pick': if (this.filter?.id === btn.dataset.id) e.tab = 'filter'; else e.layer = btn.dataset.id; this.panel(); break;
      case 'l-eye': { const l = layers.find((x) => x.id === btn.dataset.id); l.on = !l.on; refresh(); break; }
      case 'f-pick': { const f = this.filters().find((x) => x.id === btn.dataset.id); e.doc.layers = withFilter(layers, f && newFilterLayer(f)); refresh(); break; }
      case 'f-save': this.saveFilter(); break;
      case 'f-del': {
        const mine = store.presets(owner());
        const f = mine.find((x) => x.id === btn.dataset.id);
        if (!window.confirm(`Xoá bộ lọc "${f.name}"? Ảnh đã dùng bộ lọc này không bị ảnh hưởng.`)) break;
        store.savePresets(owner(), mine.filter((x) => x !== f));
        this.panel();
        break;
      }
      case 'face': e.face = btn.dataset.v === '' ? null : Number(btn.dataset.v); this.panel(); this.draw(); break;
      case 'face-retry': e.faceError = ''; this.panel(); break;
      case 'face-reset': for (const [k] of [...SKIN, ...SHAPE]) setFace(e.doc.face, e.face, k, 0); refresh(); break;
      case 'look': { const p = { ...this.noMakeup(), ...LOOKS.find((x) => x.id === btn.dataset.id)?.p }; for (const k of Object.keys(p)) setFace(e.doc.face, e.face, k, p[k]); refresh(); break; }
      case 'swatch': setFace(e.doc.face, e.face, btn.dataset.key, btn.dataset.v); refresh(); break;
      case 'heal': e.heal = !e.heal; this.panel(); break;
      case 'heal-clear': e.doc.heals = []; refresh(); break;
      case 'c-rot': e.crop = rotateRight(e.crop); this.fitView(); this.panel(); this.draw(); break;
      case 'c-fx': case 'c-fy': e.crop = flip(e.crop, name === 'c-fx' ? 'x' : 'y'); this.panel(); this.draw(); break;
      case 'c-ratio': e.ratio = Number(btn.dataset.v); this.applyRatio(); this.panel(); this.draw(); break;
      case 'c-reset': e.crop = newDoc().geom; e.ratio = 0; this.fitView(); this.panel(); this.draw(); break;
      case 'c-ok': e.doc.geom = e.crop; e.tab = 'light'; this.setCrop(false); this.panel(); this.commit(); break;
      case 'c-cancel': e.tab = 'light'; this.setCrop(false); this.panel(); this.commit(); break;
      default: if (name.startsWith('ai-')) this.aiAct(name, btn);
    }
  },

  setCrop(on) {
    const e = this.e;
    if (on === !!e.crop) return;
    e.crop = on ? clone(e.doc.geom) : null;
    e.ratio = 0;
    this.fitView();
    this.buttons();
    this.draw();
  },

  input(t) {
    const e = this.e;
    const v = Number(t.value);
    const step = Number(t.step);
    if (t.dataset.k) this.layer.p[t.dataset.k] = v;
    else if (t.dataset.hsl) this.layer.p.hsl[Number(t.dataset.hsl)][e.axis] = v;
    else if (t.dataset.opacity) (t.dataset.opacity === 'filter' ? this.filter : this.layer).opacity = v;
    else if (t.dataset.face) setFace(e.doc.face, e.face, t.dataset.face, v);
    else if (t.dataset.color) setFace(e.doc.face, e.face, t.dataset.color, t.value);
    else if (t.dataset.ai || t.dataset.eraser) this.aiInput(t);
    else if (t.dataset.brush) e.brush = v;
    else if (t.dataset.angle != null) e.crop.angle = v;
    else return;
    const out = t.closest('.ps-sl')?.querySelector('output');
    if (out) out.textContent = t.dataset.brush || t.dataset.eraser ? v : t.dataset.opacity || t.dataset.hundred ? `${v}%` : t.dataset.angle != null ? `${v.toFixed(1)}°` : fmt(v, step);
    this.draw();
  },

  /* ---------- khuôn mặt ---------- */

  /** Tìm mặt một lần cho mỗi ảnh; chỉ tải model khi thật sự cần. */
  needFaces() {
    const e = this.e;
    return (e.faceJob ||= (async () => {
      try {
        let found;
        try { found = await findFacesInWorker((await decode(e.blob, FACE_EDGE)).bmp); } catch (err) { // trình duyệt cũ: chạy ngay trên trang
          console.warn('[photo-studio] không chạy được ở luồng riêng', err);
          if (this.e !== e) return;
          const { bmp } = await decode(e.blob, FACE_EDGE);
          found = await findFaces(bmp);
          bmp.close();
        }
        if (this.e !== e) return;
        e.engine.setFaces(found);
        e.faces = found;
      } catch (err) {
        e.faceJob = null;
        e.faceError = 'Không tải hoặc không chạy được bộ nhận diện khuôn mặt trên trình duyệt này.';
        console.warn('[photo-studio] tìm mặt lỗi', err);
        throw new Error(e.faceError);
      } finally {
        if (this.e === e) { if (this.faceTab) this.panel(); this.draw(); }
      }
    })());
  },

  get faceTab() { return this.e.tab === 'beauty' || this.e.tab === 'makeup'; },

  /** Số thứ tự trên ảnh khi có nhiều mặt; bấm để chỉnh riêng. */
  markers(doc, o) {
    const e = this.e;
    const box = e.stage.querySelector('.ps-faces');
    const list = this.faceTab && !e.heal && e.faces?.faces.length > 1 ? e.faces.faces : [];
    if (box.childElementCount !== list.length) box.innerHTML = list.map((_, i) => `<button type="button" data-act="face" data-v="${i}" aria-label="Chỉnh riêng khuôn mặt ${i + 1}">${i + 1}</button>`).join('');
    if (!list.length) return;
    const [a, b, c, d, x, y] = outToSource(e.engine.src, doc.geom);
    const det = a * d - b * c;
    list.forEach((f, i) => {
      const u = (f.box.x + f.box.w / 2) / f.W - x;
      const v = (f.box.y + f.box.h / 2) / f.H - y;
      const px = (d * u - c * v) / det;
      const py = (a * v - b * u) / det;
      const m = box.children[i];
      m.hidden = px < 0 || py < 0 || px > 1 || py > 1;
      m.setAttribute('aria-pressed', e.face === i);
      m.style.left = `${e.view.x + px * o.w * e.view.s}px`;
      m.style.top = `${e.view.y + py * o.h * e.view.s - (f.box.h / 2) * (e.engine.src.h / f.H) * e.view.s}px`; // trên trán, không che mặt
    });
  },

  brush(p) {
    const e = this.e;
    const b = e.stage.querySelector('.ps-brush');
    b.hidden = !(e.heal || e.erase) || !p;
    const r = e.erase ? e.eraseBrush : e.brush;
    if (!b.hidden) Object.assign(b.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${r * 2}px`, height: `${r * 2}px` });
  },

  healAt(p) {
    const e = this.e;
    const { x, y, k, inside } = this.sourceAt(p);
    if (!inside) return;
    e.doc.heals.push({ x, y, r: Math.min(250, e.brush * k) / e.engine.src.w });
    this.panel();
    this.draw();
    this.commit();
  },

  /** Phần đầu chung của các thẻ khuôn mặt. ok = có mặt để chỉnh. */
  faceHead() {
    const e = this.e;
    if (e.faceError) return { ok: false, html: `<p class="ps-note" role="alert">${esc(e.faceError)}</p><button type="button" class="btn btn-secondary" data-act="face-retry">Thử lại</button>` };
    if (!e.faces) { this.needFaces().catch(() => {}); return { ok: false, html: '<p class="ps-note" role="status">Đang tìm khuôn mặt… Lần đầu cần tải bộ nhận diện khoảng 25 MB; ảnh vẫn ở trên máy bạn.</p>' }; }
    const n = e.faces.faces.length;
    if (!n) return { ok: false, html: '<p class="ps-note" role="status">Không tìm thấy khuôn mặt nào trong ảnh này. Mặt quá nhỏ, quay nghiêng hẳn hoặc bị che quá nửa có thể không nhận ra.</p>' };
    const chip = (v, label) => `<button type="button" data-act="face" data-v="${v}" aria-pressed="${String(e.face ?? '') === String(v)}">${label}</button>`;
    return { ok: true, html: (n > 1 ? `<div class="ps-ratios">${chip('', 'Tất cả')}${e.faces.faces.map((_, i) => chip(i, `Mặt ${i + 1}`)).join('')}</div>` : '')
      + (e.faces.total > MAX_FACES ? `<p class="ps-dim">Ảnh có nhiều người: chỉ chỉnh được ${MAX_FACES} khuôn mặt lớn nhất.</p>` : '') };
  },

  faceSliders(list, ok) {
    const e = this.e;
    const p = e.face == null ? e.doc.face.p : faceParams(e.doc.face, e.face);
    return `<fieldset class="ps-fs" ${ok ? '' : 'disabled'}>${list.map((d) => sliderRow(d, p[d[0]], 'data-face')).join('')}</fieldset>`;
  },

  beautyPanel() {
    const e = this.e;
    const { ok, html } = this.faceHead();
    const n = e.doc.heals.length;
    return `${html}<h4>Da</h4>${this.faceSliders(SKIN, ok)}<h4>Đường nét</h4>${this.faceSliders(SHAPE, ok)}
      <button type="button" class="btn btn-secondary" data-act="face-reset" ${ok ? '' : 'disabled'}>Đặt lại làm đẹp</button>
      <h4>Xoá mụn, đốm</h4>
      <button type="button" class="btn btn-secondary" data-act="heal" aria-pressed="${e.heal}">${e.heal ? 'Xong' : 'Bắt đầu chấm'}</button>
      ${e.heal ? `<label class="ps-sl"><span>Cỡ đầu chấm</span><output>${e.brush}</output><input type="range" min="4" max="50" step="1" value="${e.brush}" data-brush="1" aria-label="Cỡ đầu chấm"></label><p class="ps-dim">Chạm vào từng nốt mụn. Vòng tròn nên lớn hơn nốt một chút; phóng to ảnh để chấm chính xác. Kéo để di chuyển ảnh.</p>` : ''}
      ${n ? `<p class="ps-dim">Đã xoá ${n} đốm.</p><button type="button" class="btn btn-secondary" data-act="heal-clear">Bỏ hết đốm đã xoá</button>` : ''}`;
  },

  noMakeup() { return { ...Object.fromEntries([...MAKEUP, ...BASE].map(([k]) => [k, 0])), mk: 100 }; },

  makeupPanel() {
    const e = this.e;
    const { ok, html } = this.faceHead();
    const p = e.face == null ? e.doc.face.p : faceParams(e.doc.face, e.face);
    const none = this.noMakeup();
    const n = e.faces?.faces.length;
    const steep = (e.faces?.faces || []).map((f, i) => (f.steep ? i + 1 : 0)).filter((i) => i && (e.face == null || e.face === i - 1));
    const same = (l) => { const q = { ...none, ...l.p }; return Object.keys(q).every((k) => k === 'mk' || p[k] === q[k]); };
    const looks = [{ id: '', name: 'Không trang điểm', p: {} }, ...LOOKS].map((l) => `<button type="button" class="ps-look" data-act="look" data-id="${l.id}" aria-pressed="${same(l)}">
      <i>${['shadowC', 'blushC', 'lipsC'].filter((k) => l.p[k]).map((k) => `<b style="background:${l.p[k]}"></b>`).join('')}</i><span>${l.name}</span></button>`).join('');
    const one = (d) => `${sliderRow(d, p[d[0]], 'data-face')}<div class="ps-sw">${SWATCHES[d[5]].map((c) => `<button type="button" data-act="swatch" data-key="${d[5]}" data-v="${c}" style="background:${c}" aria-pressed="${p[d[5]] === c}" aria-label="${d[1]} màu ${c}"></button>`).join('')}<input type="color" value="${p[d[5]]}" data-color="${d[5]}" aria-label="${d[1]}: màu tự chọn" title="Màu tự chọn"></div>`;
    return `${html}<fieldset class="ps-fs" ${ok ? '' : 'disabled'}><h4>Kiểu có sẵn</h4><div class="ps-looks">${looks}</div>${sliderRow(MAKEUP_ALL, p.mk, 'data-face')}
      <h4>Từng phần</h4>${MAKEUP.map(one).join('')}${BASE.map((d) => sliderRow(d, p[d[0]], 'data-face')).join('')}</fieldset>
      ${steep.length ? `<p class="ps-note" role="status">${n > 1 ? `Mặt ${steep.join(', ')}` : 'Khuôn mặt này'} quay nghiêng hoặc ngửa nhiều nên không tô mắt và lông mày; son có thể lệch nhẹ.</p>` : ''}<p class="ps-dim">Đẹp nhất với mặt nhìn thẳng.</p>`;
  },

  /* ---------- bộ lọc ---------- */

  filters() { return [...FILTERS.flatMap(([, list]) => list), ...store.presets(owner())]; },

  /** Gộp mọi lớp đang bật thành một bộ lọc cá nhân, rồi dùng chính nó cho ảnh này: ảnh không đổi, không bị áp hai lần. */
  saveFilter() {
    const e = this.e;
    const steps = activeSteps(e.doc.layers).map(({ opacity, p }) => ({ opacity, p }));
    const name = e.side.querySelector('[data-fname]').value.trim();
    if (!steps.length) { toast('Ảnh chưa có chỉnh sửa nào để lưu.', 'warning'); return; }
    if (!name) { toast('Hãy đặt tên cho bộ lọc.', 'warning'); return; }
    const f = { id: `rieng-${Date.now()}`, v: 1, name, steps };
    try { store.savePresets(owner(), [...store.presets(owner()), f]); } catch { toast('Trình duyệt không cho lưu bộ lọc.', 'error'); return; }
    e.doc.layers = [newFilterLayer(f), ...e.doc.layers.filter((l) => !isFilter(l) && !l.on), newLayer()];
    e.layer = null;
    this.panel();
    this.draw();
    this.commit();
    toast(`Đã lưu bộ lọc "${name}".`, 'success');
  },

  filterPanel() {
    const cur = this.filter;
    const mine = store.presets(owner());
    const tile = (f) => `<button type="button" class="ps-ftile" data-act="f-pick" data-id="${esc(f.id)}" aria-pressed="${f.id === (cur?.filter || '')}"><span>${esc(f.name)}</span></button>`;
    const group = (name, list) => `<h4>${name}</h4><div class="ps-filters">${list.map(tile).join('')}</div>`;
    return `${cur ? `<label class="ps-sl ps-strength"><span>Cường độ: ${esc(cur.name.replace('Bộ lọc: ', ''))}</span><output>${cur.opacity}%</output><input type="range" min="0" max="100" step="1" value="${cur.opacity}" data-opacity="filter" aria-label="Cường độ bộ lọc" title="Bấm đúp để về 100"></label>` : ''}
      <div class="ps-filters">${tile({ id: '', name: 'Không lọc' })}</div>
      ${FILTERS.map(([name, list]) => group(name, list)).join('')}
      <h4>Của tôi</h4>
      ${mine.length ? `<div class="ps-filters">${mine.map((f) => `<div>${tile(f)}<button type="button" class="ps-fdel" data-act="f-del" data-id="${esc(f.id)}" aria-label="Xoá bộ lọc ${esc(f.name)}">Xoá</button></div>`).join('')}</div>` : ''}
      <p class="ps-dim">Lưu mọi chỉnh màu đang có thành bộ lọc để dùng cho ảnh khác. Bộ lọc nằm trên trình duyệt này.</p>
      <div class="ps-row"><input type="text" class="ps-fname" data-fname maxlength="40" placeholder="Tên bộ lọc" aria-label="Tên bộ lọc"><button type="button" class="btn btn-secondary" data-act="f-save">Lưu</button></div>`;
  },

  /** Ảnh mẫu lấy từ chính ảnh đang mở; vẽ lần lượt để giao diện không khựng, và giữ lại tới khi ảnh nền đổi. */
  async thumbs() {
    const e = this.e;
    const { geom, layers, face, heals, ai } = e.doc;
    const key = JSON.stringify([geom, withFilter(layers, { type: 'filter' }), face, heals, ai, !!e.faces, this.aiReady(e.doc)]);
    if (e.thumbs?.key !== key) e.thumbs = { key, map: new Map() };
    const { map } = e.thumbs;
    const all = this.filters();
    const o = e.engine.outputSize(e.doc);
    const k = Math.min(1, 180 / Math.min(o.w, o.h), 720 / Math.max(o.w, o.h));
    for (const tile of e.side.querySelectorAll('.ps-ftile')) {
      const { id } = tile.dataset;
      if (!map.has(id)) {
        await new Promise((r) => setTimeout(r));
        if (this.e !== e || !tile.isConnected) return;
        const f = all.find((x) => x.id === id);
        try { map.set(id, e.engine.toCanvas({ geom, face, heals, ai, layers: withFilter(layers, f && newFilterLayer(f)) }, Math.max(1, Math.round(o.w * k)), Math.max(1, Math.round(o.h * k)))); } catch { return; } // mất ngữ cảnh đồ hoạ: vẽ lại khi khôi phục
      }
      tile.prepend(map.get(id));
    }
  },

  /* ---------- bảng bên phải ---------- */

  panel() {
    const e = this.e;
    const l = this.layer;
    e.layer = l.id;
    const tabs = [['filter', 'Bộ lọc'], ['beauty', 'Làm đẹp'], ['makeup', 'Trang điểm'], ['ai', 'AI'], ['light', 'Ánh sáng'], ['color', 'Màu'], ['hsl', 'HSL'], ['curves', 'Đường cong'], ['fx', 'Hiệu ứng'], ['crop', 'Cắt & xoay']];
    const seg = (act, items, cur) => `<div class="ps-seg">${items.map(([label, v]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === cur}">${label}</button>`).join('')}</div>`;
    const scroll = e.side.scrollTop;
    const body = {
      filter: () => this.filterPanel(),
      beauty: () => this.beautyPanel(),
      makeup: () => this.makeupPanel(),
      ai: () => this.aiBody(),
      fx: () => FX.map((d) => sliderRow(d, l.p[d[0]], 'data-k')).join(''),
      light: () => LIGHT.map((d) => sliderRow(d, l.p[d[0]], 'data-k')).join(''),
      color: () => COLOR.map((d) => sliderRow(d, l.p[d[0]], 'data-k')).join(''),
      hsl: () => seg('axis', HSL_AXES, e.axis) + BANDS.map(([name, hue], i) => `<div class="ps-band" style="--h:${hue}">${sliderRow([i, name, -100, 100, 1], l.p.hsl[i][e.axis], 'data-hsl')}</div>`).join(''),
      curves: () => `${seg('curve', CURVE_TABS.map(([k, n]) => [n, k]), e.curve)}<svg class="ps-curve" data-ch="${e.curve}" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Đường cong ${esc(CURVE_TABS.find(([k]) => k === e.curve)[1])}"></svg>
        <p class="ps-dim">Bấm để thêm điểm, kéo để chỉnh, bấm đúp vào điểm để xoá.</p><button type="button" class="btn btn-secondary" data-act="curve-reset">Đặt lại đường này</button>`,
      crop: () => `<div class="ps-ratios">${RATIOS.map(([n, v]) => `<button type="button" data-act="c-ratio" data-v="${v}" aria-pressed="${v === e.ratio}">${n}</button>`).join('')}</div>
        <label class="ps-sl"><span>Nghiêng</span><output>${e.crop?.angle.toFixed(1)}°</output><input type="range" min="-45" max="45" step="0.1" value="${e.crop?.angle}" data-angle aria-label="Nghiêng"></label>
        <div class="ps-row"><button type="button" class="btn btn-secondary" data-act="c-rot">Xoay phải 90°</button><button type="button" class="btn btn-secondary" data-act="c-fx">Lật ngang</button><button type="button" class="btn btn-secondary" data-act="c-fy">Lật dọc</button></div>
        <p class="ps-dim">Kích thước sau khi cắt: <b data-size></b></p>
        <div class="ps-row"><button type="button" class="btn btn-primary" data-act="c-ok">Áp dụng</button><button type="button" class="btn btn-secondary" data-act="c-cancel">Huỷ</button><button type="button" class="btn btn-secondary" data-act="c-reset">Đặt lại</button></div>`,
    }[e.tab]();
    e.side.innerHTML = `
      <div class="ps-tabs" role="tablist">${tabs.map(([id, n]) => `<button type="button" role="tab" data-act="tab" data-tab="${id}" aria-selected="${id === e.tab}">${n}</button>`).join('')}</div>
      <div class="ps-body">${body}</div>
      ${e.tab === 'crop' || e.tab === 'filter' || e.tab === 'ai' || this.faceTab ? '' : `<div class="ps-layers"><h4>Lớp chỉnh sửa</h4>
        ${[...e.doc.layers].reverse().map((x) => `<div class="ps-layer${x.id === l.id ? ' on' : ''}"><button type="button" data-act="l-eye" data-id="${x.id}" aria-pressed="${x.on}" aria-label="${x.on ? 'Tắt' : 'Bật'} ${esc(x.name)}">${x.on ? '●' : '○'}</button><button type="button" class="ps-lname" data-act="l-pick" data-id="${x.id}">${esc(x.name)}</button><small>${x.opacity}%</small></div>`).join('')}
        <label class="ps-sl"><span>Độ mạnh của lớp</span><output>${l.opacity}%</output><input type="range" min="0" max="100" step="1" value="${l.opacity}" data-opacity="layer" aria-label="Độ mạnh của lớp"></label>
        <div class="ps-row"><button type="button" class="btn btn-secondary" data-act="l-add">Thêm lớp</button><button type="button" class="btn btn-secondary" data-act="l-up" aria-label="Đưa lớp lên">↑</button><button type="button" class="btn btn-secondary" data-act="l-down" aria-label="Đưa lớp xuống">↓</button><button type="button" class="btn btn-secondary" data-act="l-reset">Đặt lại</button><button type="button" class="btn btn-secondary" data-act="l-del" ${e.doc.layers.filter((x) => !isFilter(x)).length < 2 ? 'disabled' : ''}>Xoá</button></div></div>`}`;
    e.stage.classList.toggle('healing', e.heal || e.erase);
    if (this.faceTab || e.tab === 'ai') e.side.scrollTop = scroll;
    if (e.tab === 'filter') { e.side.scrollTop = scroll; this.thumbs(); }
    if (e.tab === 'curves') this.curveEditor(e.side.querySelector('.ps-curve'));
    if (e.tab === 'crop') this.draw();
  },

  curveEditor(svg) {
    const e = this.e;
    const pts = () => this.layer.p.curves[e.curve];
    const show = () => {
      const f = curveSampler(pts());
      let d = '';
      for (let i = 0; i <= 100; i++) d += `${i ? 'L' : 'M'}${i} ${(100 - clamp(f(i / 100), 0, 1) * 100).toFixed(2)}`;
      svg.innerHTML = `<path class="g" d="M25 0V100M50 0V100M75 0V100M0 25H100M0 50H100M0 75H100M0 100L100 0"/><path class="c" d="${d}"/>${pts().map(([x, y]) => `<circle cx="${x * 100}" cy="${100 - y * 100}" r="2.6"/>`).join('')}`;
    };
    const at = (ev) => { const r = svg.getBoundingClientRect(); return [clamp((ev.clientX - r.left) / r.width, 0, 1), clamp(1 - (ev.clientY - r.top) / r.height, 0, 1), r]; };
    const near = (x, y, r) => pts().findIndex((p) => Math.hypot((p[0] - x) * r.width, (p[1] - y) * r.height) < 16);
    svg.onpointerdown = (ev) => {
      ev.preventDefault();
      const [x, y, r] = at(ev);
      const p = pts();
      let i = near(x, y, r);
      if (i < 0) {
        if (p.length >= 12) return;
        i = p.findIndex((q) => q[0] > x);
        if (i < 1 || x - p[i - 1][0] < 0.02 || p[i][0] - x < 0.02) return;
        p.splice(i, 0, [x, y]);
      }
      svg.setPointerCapture(ev.pointerId);
      svg.onpointermove = (m) => {
        const [mx, my] = at(m);
        const last = p.length - 1;
        p[i] = [i === 0 ? 0 : i === last ? 1 : clamp(mx, p[i - 1][0] + 0.02, p[i + 1][0] - 0.02), my];
        show();
        this.draw();
      };
      svg.onpointerup = svg.onpointercancel = () => { svg.onpointermove = svg.onpointerup = svg.onpointercancel = null; this.commit(); };
      show();
      this.draw();
    };
    svg.ondblclick = (ev) => {
      const [x, y, r] = at(ev);
      const i = near(x, y, r);
      if (i > 0 && i < pts().length - 1) { pts().splice(i, 1); show(); this.draw(); this.commit(); }
    };
    show();
  },

  /* ---------- xuất ảnh ---------- */

  exportDialog() {
    const e = this.e;
    const o = e.engine.outputSize(e.doc);
    const long = Math.max(o.w, o.h);
    const sizes = [long, ...[4096, 2048, 1080].filter((s) => s < long)];
    const dim = (s) => `${Math.max(1, Math.round(o.w * s / long))} × ${Math.max(1, Math.round(o.h * s / long))}`;
    e.dlg.innerHTML = `<form method="dialog"><h3>Xuất ảnh</h3>
      <label>Định dạng<select name="type"><option value="image/jpeg">JPEG</option><option value="image/png">PNG (giữ vùng trong suốt)</option><option value="image/webp">WebP</option></select></label>
      <label>Kích thước<select name="size">${sizes.map((s) => `<option value="${s}">${dim(s)} px${s === long ? ' (đầy đủ)' : ''}</option>`).join('')}</select></label>
      <label data-q>Chất lượng <output>92</output><input type="range" name="q" min="50" max="100" value="92"></label>
      <p class="ps-dim">Ảnh xuất ở hệ màu sRGB và không kèm thông tin EXIF hay vị trí GPS.</p>
      <div class="ps-row"><button type="button" class="btn btn-primary" data-go>Tải xuống</button><button class="btn btn-secondary">Đóng</button></div></form>`;
    const f = e.dlg.querySelector('form');
    f.q.oninput = () => { f.querySelector('[data-q] output').textContent = f.q.value; };
    f.type.onchange = () => { f.querySelector('[data-q]').hidden = f.type.value === 'image/png'; };
    f.querySelector('[data-go]').onclick = async (ev) => {
      const b = ev.currentTarget;
      b.disabled = true;
      b.textContent = 'Đang xuất…';
      await new Promise((r) => setTimeout(r, 30)); // cho trình duyệt vẽ trạng thái trước khi bận
      try {
        const s = Number(f.size.value) / long;
        const blob = await this.exportBlob(f.type.value, Number(f.q.value) / 100, Math.max(1, Math.round(o.w * s)), Math.max(1, Math.round(o.h * s)));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${e.item.name.replace(/\.[^.]+$/, '')}-studio.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[blob.type]}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        e.dlg.close();
      } catch (err) {
        toast(err.message, 'error');
        b.disabled = false;
        b.textContent = 'Tải xuống';
      }
    };
    e.dlg.showModal();
  },

  async exportBlob(type, quality, w, h) {
    if (faceOn(this.e.doc)) await this.needFaces(); // không tìm được mặt thì báo lỗi, không xuất ảnh thiếu làm đẹp
    await this.requireAi();
    const c = this.e.engine.toCanvas(this.e.doc, w, h);
    if (type === 'image/jpeg') { // JPEG không có trong suốt → nền trắng
      const x = c.getContext('2d');
      x.globalCompositeOperation = 'destination-over';
      x.fillStyle = '#fff';
      x.fillRect(0, 0, w, h);
    }
    const blob = await new Promise((r) => c.toBlob(r, type, quality));
    c.width = c.height = 0;
    if (!blob) throw new Error('Thiết bị không đủ bộ nhớ để xuất kích thước này. Hãy chọn cỡ nhỏ hơn.');
    if (blob.type !== type) throw new Error('Trình duyệt này không xuất được định dạng đã chọn. Hãy chọn JPEG hoặc PNG.');
    return blob;
  },
};
