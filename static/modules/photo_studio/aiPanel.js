/* Photo Studio — thẻ AI: chạy công cụ trên máy chủ, lớp AI, tô vùng cần xoá. Trộn vào photoStudioModule. */

import { eventBus } from '../../stores/eventBus.js';
import { AI_TOOLS, MAX_SEND_PIXELS, eraseJob, onlyChanged, runTool, wholeImage } from './ai.js';
import { activeAi, cropPixels, outToSource } from './model.js';
import * as store from './store.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });

export const aiState = () => ({ aiJob: null, aiError: null, aiBlobs: new Map(), aiLoad: null, aiBad: new Set(), erase: false, strokes: [], eraseBrush: 24 });

export const aiPanel = {
  /* ---------- lớp AI ---------- */

  aiReady(doc) { return activeAi(doc).every((l) => this.e.engine.ai.has(l.id)); },

  /** Nạp file của các lớp đang bật vào card đồ hoạ. */
  needAi() {
    const e = this.e;
    return (e.aiLoad ||= (async () => {
      try {
        for (const l of activeAi(e.doc)) {
          if (e.engine.ai.has(l.id) || e.aiBad.has(l.id)) continue;
          try {
            const blob = e.aiBlobs.get(l.id) || await store.part(e.item.id, l.id);
            if (!blob) throw new Error('mất file');
            const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none' });
            if (this.e !== e) return;
            e.engine.setAi(l.id, bmp);
            bmp.close();
          } catch (err) {
            e.aiBad.add(l.id);
            toast(`Không mở được lớp AI "${l.name}" (${err.message}). Hãy xoá lớp này rồi chạy lại công cụ.`, 'error');
          }
        }
      } finally { e.aiLoad = null; }
      this.draw();
    })());
  },

  /** Trước khi xuất: thiếu lớp nào thì báo lỗi, không xuất ảnh sai. */
  async requireAi() {
    while (!this.aiReady(this.e.doc)) {
      const bad = activeAi(this.e.doc).find((l) => this.e.aiBad.has(l.id));
      if (bad) throw new Error(`Lớp AI "${bad.name}" bị mất file. Hãy tắt hoặc xoá lớp này rồi xuất lại.`);
      await this.needAi();
    }
  },

  async runAi(tool) {
    const e = this.e;
    if (e.aiJob) return;
    const def = AI_TOOLS.find((t) => t.id === tool);
    const job = e.aiJob = { tool, ctl: new AbortController(), progress: null, message: 'Đang chuẩn bị…' };
    e.aiError = null;
    this.panel();
    try {
      await this.requireAi();
      let box = [0, 0, 1, 1];
      let erase = null;
      let image;
      if (tool === 'erase') { erase = await eraseJob(e.engine, e.doc, e.strokes); image = erase.image; box = erase.box; } else image = await wholeImage(e.engine, e.doc, tool);
      let blob = await runTool(tool, image, erase?.mask, (progress, message) => { Object.assign(job, { progress, message }); if (this.e === e) this.aiProgress(); }, job.ctl.signal);
      if (erase) blob = await onlyChanged(blob, erase.before);
      if (this.e !== e) return;
      const id = Math.random().toString(36).slice(2, 10);
      const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none' });
      if (!erase && tool !== 'background' && (bmp.width !== e.engine.src.w || bmp.height !== e.engine.src.h)) throw new Error('Kết quả không khớp kích thước ảnh.');
      e.engine.setAi(id, bmp);
      bmp.close();
      e.aiBlobs.set(id, blob);
      try { await store.addPart(e.item.id, id, blob); e.aiBlobs.delete(id); } catch { toast('Trình duyệt không lưu được lớp AI (có thể hết dung lượng). Nhớ xuất ảnh trước khi rời trang.', 'warning'); }
      if (this.e !== e) return;
      if (tool === 'background') e.doc.ai = e.doc.ai.filter((l) => l.tool !== tool); // tách lại thì thay lớp cũ
      e.doc.ai.push({ id, tool, name: def.name, on: true, opacity: 100, box, bg: '' });
      if (erase) { e.strokes = []; }
      this.commit();
    } catch (err) {
      if (err.name !== 'AbortError') e.aiError = { tool, message: err.message };
    } finally {
      e.aiJob = null;
      if (this.e === e) { if (e.tab === 'ai') this.panel(); else if (e.aiError) toast(`${def.name}: ${e.aiError.message}`, 'error'); this.draw(); }
    }
  },

  aiProgress() {
    const { aiJob: j, side } = this.e;
    const box = side.querySelector('.ps-job');
    if (!box || !j) return;
    box.querySelector('span').textContent = j.message;
    const bar = box.querySelector('progress');
    if (j.progress == null) bar.removeAttribute('value'); else bar.value = j.progress;
  },

  aiAct(name, btn) {
    const e = this.e;
    const l = e.doc.ai.find((x) => x.id === btn.dataset.id);
    const refresh = () => { this.panel(); this.draw(); this.commit(); };
    switch (name) {
      case 'ai-run': if (btn.dataset.id === 'erase' && !e.strokes.length) { e.erase = true; this.panel(); } else this.runAi(btn.dataset.id); break;
      case 'ai-cancel': e.aiJob?.ctl.abort(); break;
      case 'ai-eye': l.on = !l.on; refresh(); break;
      case 'ai-del': e.doc.ai = e.doc.ai.filter((x) => x !== l); refresh(); break;
      case 'ai-bg': l.bg = btn.dataset.v; refresh(); break;
      case 'ai-undo': e.strokes.pop(); this.panel(); this.draw(); break;
      case 'ai-stop': e.erase = false; e.strokes = []; this.panel(); this.draw(); break;
      default:
    }
  },

  aiInput(t) {
    const e = this.e;
    const l = e.doc.ai.find((x) => x.id === t.dataset.ai);
    if (t.dataset.eraser) e.eraseBrush = Number(t.value);
    else if (t.dataset.aibg) l.bg = t.value;
    else l.opacity = Number(t.value);
  },

  aiBody() {
    const e = this.e;
    const px = e.engine.src.w * e.engine.src.h;
    const tooBig = (t) => px > (t.maxPixels || MAX_SEND_PIXELS) && t.id !== 'background' && t.id !== 'erase';
    const job = e.aiJob;
    const tools = AI_TOOLS.map((t) => `<div class="ps-tool"><div><b>${t.name}</b><small>${tooBig(t) ? `Ảnh lớn hơn ${(t.maxPixels || MAX_SEND_PIXELS) / 1e6} MP nên không dùng được công cụ này.` : t.hint}</small></div>
      <button type="button" class="btn btn-secondary" data-act="ai-run" data-id="${t.id}" ${job || tooBig(t) || (t.id === 'erase' && e.erase) ? 'disabled' : ''}>${t.id === 'erase' ? 'Tô vùng' : 'Chạy'}</button></div>
      ${t.id === 'erase' && e.erase ? `<div class="ps-erase"><p class="ps-dim">Tô kín vật cần xoá. Hai ngón tay hoặc con lăn chuột để phóng to.</p>
        <label class="ps-sl"><span>Cỡ cọ</span><output>${e.eraseBrush}</output><input type="range" min="4" max="80" step="1" value="${e.eraseBrush}" data-eraser="1" aria-label="Cỡ cọ"></label>
        <div class="ps-row"><button type="button" class="btn btn-primary" data-act="ai-run" data-id="erase" ${job || !e.strokes.length ? 'disabled' : ''}>Xoá vật thể</button><button type="button" class="btn btn-secondary" data-act="ai-undo" ${job || !e.strokes.length ? 'disabled' : ''}>Bỏ nét cuối</button><button type="button" class="btn btn-secondary" data-act="ai-stop" ${job ? 'disabled' : ''}>Đóng</button></div></div>` : ''}`).join('');
    const swatch = (l) => l.tool !== 'background' ? '' : `<div class="ps-sw">${[['', 'Trong suốt'], ['#ffffff', 'Trắng'], ['#e9e6e1', 'Be nhạt'], ['#1b1b1d', 'Đen']].map(([c, n]) => `<button type="button" class="${c ? '' : 'ps-clear'}" data-act="ai-bg" data-id="${l.id}" data-v="${c}" style="${c ? `background:${c}` : ''}" aria-pressed="${l.bg === c}" aria-label="Nền ${n}" title="${n}"></button>`).join('')}<input type="color" value="${l.bg || '#7aa7d9'}" data-ai="${l.id}" data-aibg="1" aria-label="Màu nền tự chọn" title="Màu nền tự chọn"></div>`;
    const layers = [...e.doc.ai].reverse().map((l) => `<div class="ps-layer"><button type="button" data-act="ai-eye" data-id="${l.id}" aria-pressed="${l.on}" aria-label="${l.on ? 'Tắt' : 'Bật'} ${esc(l.name)}">${l.on ? '●' : '○'}</button><span class="ps-lname">${esc(l.name)}</span><button type="button" data-act="ai-del" data-id="${l.id}" aria-label="Xoá lớp ${esc(l.name)}">Xoá</button></div>
      <label class="ps-sl"><span>Độ mạnh</span><output>${l.opacity}%</output><input type="range" min="0" max="100" step="1" value="${l.opacity}" data-ai="${l.id}" data-hundred="1" aria-label="Độ mạnh của ${esc(l.name)}"></label>${swatch(l)}`).join('');
    return `<p class="ps-note">Các công cụ này gửi ảnh lên máy chủ Sonxit để xử lý, xong là xoá ngay khỏi máy chủ.</p>
      ${job ? `<div class="ps-job" role="status"><b>${AI_TOOLS.find((t) => t.id === job.tool).name}</b><span>${esc(job.message)}</span><progress max="100" ${job.progress == null ? '' : `value="${job.progress}"`}></progress><button type="button" class="btn btn-secondary" data-act="ai-cancel">Huỷ</button></div>` : ''}
      ${e.aiError ? `<div class="ps-job" role="alert"><b>${AI_TOOLS.find((t) => t.id === e.aiError.tool).name}: không thành công</b><span>${esc(e.aiError.message)}</span><button type="button" class="btn btn-secondary" data-act="ai-run" data-id="${e.aiError.tool}">Thử lại</button></div>` : ''}
      ${tools}${layers ? `<h4>Lớp AI</h4>${layers}` : ''}`;
  },

  /* ---------- toạ độ và nét tô ---------- */

  /** Điểm trên khung nhìn → { x, y } 0..1 của ảnh gốc, k = số pixel gốc trên một pixel màn hình; ngoài ảnh thì null. */
  sourceAt(p) {
    const { engine, doc, view } = this.e;
    const o = cropPixels(engine.src, doc.geom);
    const out = [(p.x - view.x) / (o.w * view.s), (p.y - view.y) / (o.h * view.s)];
    const [x, y] = engine.toSource(doc, ...out);
    const m = outToSource(engine.src, doc.geom);
    return { x, y, out, inside: x >= 0 && y >= 0 && x <= 1 && y <= 1, k: Math.hypot(m[0] * engine.src.w, m[1] * engine.src.h) / o.w / view.s };
  },

  strokeTo(p, start) {
    const e = this.e;
    const s = this.sourceAt(p);
    if (start) e.strokes.push({ pts: [], out: [], r: e.eraseBrush * s.k, ro: e.eraseBrush / e.view.s });
    const cur = e.strokes.at(-1);
    cur.pts.push([s.x * e.engine.src.w, s.y * e.engine.src.h]);
    cur.out.push(s.out);
    this.draw();
  },

  paintStrokes(o) {
    const e = this.e;
    const c = e.stage.querySelector('.ps-mask');
    c.hidden = !e.erase || !e.strokes.length;
    if (c.hidden) return;
    c.width = e.canvas.width;
    c.height = e.canvas.height;
    const x = c.getContext('2d');
    const k = e.view.s * e.dpr;
    x.strokeStyle = '#ff3b5c';
    x.lineCap = x.lineJoin = 'round';
    for (const s of e.strokes) {
      x.lineWidth = s.ro * 2 * k;
      x.beginPath();
      const at = ([u, v]) => [e.view.x * e.dpr + u * o.w * k, e.view.y * e.dpr + v * o.h * k];
      s.out.forEach((q) => x.lineTo(...at(q)));
      if (s.out.length === 1) { const [u, v] = at(s.out[0]); x.lineTo(u + 0.01, v); }
      x.stroke();
    }
  },
};
