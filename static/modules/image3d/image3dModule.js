/* Image 3D (/image-3D): tải ảnh của cùng một cảnh → VGGT (facebookresearch/vggt) trên GPU máy chủ dựng đám mây điểm 3D,
   độ sâu, vị trí máy ảnh. Trình xem WebGL tự viết (xoay/kéo/zoom), xuất PLY.
   Backend: modules/image3d, API /api/image3d/*. */

import { eventBus } from '../../stores/eventBus.js';
import { pageHero, panelHead } from '../../components/pageHero.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });
const API = '/api/image3d';
const STAGES = ['Chờ GPU', 'Nạp model', 'Dựng 3D', 'Xuất kết quả'];

async function api(path, opt = {}) {
  const r = await fetch(API + path, { credentials: 'same-origin', ...opt });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Lỗi ${r.status}`);
  return d;
}

const CSS = `
.i3-wrap{max-width:1180px;width:100%;min-width:0;margin:0 auto;display:flex;flex-direction:column;gap:26px}
.i3-wrap [hidden]{display:none!important}
.i3-wrap .mp-panel{min-width:0}
.i3-drop{border:1.5px dashed var(--border-color);border-radius:12px;padding:26px;text-align:center;cursor:pointer;color:var(--text-muted);font-size:14px;transition:border-color .2s,background .2s}
.i3-drop.on,.i3-drop:hover{border-color:var(--border-accent);background:var(--bg-active)}
.i3-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;margin-top:12px}
.i3-thumbs div{position:relative}
.i3-thumbs img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;border:1px solid var(--border-color);display:block}
.i3-thumbs button{all:unset;cursor:pointer;position:absolute;top:3px;right:3px;width:20px;height:20px;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;font-size:12px;text-align:center;line-height:20px}
.i3-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:14px;font-size:13.5px}
.i3-row label{display:flex;gap:8px;align-items:center;color:var(--text-muted)}
.i3-steps{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.i3-step{flex:1 1 130px;font-size:12.5px;padding:9px 12px;border-radius:10px;border:1px solid var(--border-color);color:var(--text-dim)}
.i3-step.on{border-color:var(--border-accent);color:var(--text-main);background:var(--bg-active)}
.i3-step.done{color:var(--text-muted)}
.i3-step b{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:2px}
.i3-wait{color:var(--text-muted);font-size:13.5px;margin-top:10px;min-height:1.2em}
.i3-title{font-size:20px;line-height:1.35;margin:4px 0 0;font-weight:600;overflow-wrap:anywhere}
.i3-view{position:relative;height:68vh;min-height:360px;border-radius:12px;overflow:hidden;background:#0b0d12;border:1px solid var(--border-color);margin-top:12px;touch-action:none}
.i3-view canvas{width:100%;height:100%;display:block;cursor:grab}
.i3-view canvas:active{cursor:grabbing}
.i3-hud{position:absolute;left:10px;bottom:8px;font-size:11.5px;color:rgba(255,255,255,.55);pointer-events:none}
.i3-tools{position:absolute;top:10px;right:10px;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.i3-tools button{all:unset;cursor:pointer;font-size:12px;padding:5px 10px;border-radius:7px;background:rgba(255,255,255,.1);color:#e8e8e8}
.i3-tools button.on{background:rgba(255,255,255,.28)}
.i3-pairs{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:14px}
.i3-pairs figure{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:4px}
.i3-pairs img{width:100%;border-radius:6px;display:block;aspect-ratio:4/3;object-fit:cover}
.i3-pairs figcaption{grid-column:1/-1;font-size:11.5px;color:var(--text-dim)}
.i3-list{display:flex;flex-direction:column;gap:4px}
.i3-list .it{display:flex;gap:10px;align-items:center;padding:7px 10px;border-radius:8px;cursor:pointer;font-size:13.5px}
.i3-list .it:hover{background:var(--bg-card-hover)}
.i3-list .it span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.i3-list small,.i3-note{color:var(--text-dim);font-size:12px;line-height:1.6}
.i3-note a{color:var(--accent, var(--amber))}
.i3-warn{font-size:13px;color:var(--rose);margin-top:8px}
@media (max-width:760px){.i3-view{height:56vh}}
`;

/* ── Trình xem đám mây điểm WebGL ─────────────────────────────── */
const m4 = {
  mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); },
  look(e, c, u) {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nrm(sub(e, c)), x = nrm(cross(u, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  },
};

function viewer(canvas, buf, cams, hud) {
  const gl = canvas.getContext('webgl', { antialias: true });
  if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL');
  const n = buf.byteLength / 15;
  const xyz = new Float32Array(buf, 0, n * 3), rgb = new Uint8Array(buf, n * 12, n * 3);
  // Toạ độ OpenCV (y xuống, z tới trước) → lật y, z cho WebGL; tâm = trung vị, cỡ = phân vị 90% khoảng cách
  const med = [0, 1, 2].map((k) => { const s = []; for (let i = k; i < xyz.length; i += 3 * Math.max(1, Math.floor(n / 20000))) s.push(xyz[i]); s.sort((a, b) => a - b); return s[s.length >> 1] || 0; });
  const pos = new Float32Array(n * 3);
  const ds = [];
  for (let i = 0; i < n; i++) {
    pos[i * 3] = xyz[i * 3] - med[0]; pos[i * 3 + 1] = -(xyz[i * 3 + 1] - med[1]); pos[i * 3 + 2] = -(xyz[i * 3 + 2] - med[2]);
    if (i % Math.max(1, Math.floor(n / 20000)) === 0) ds.push(Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
  }
  ds.sort((a, b) => a - b);
  const R = ds[Math.floor(ds.length * 0.9)] || 1;
  const camPos = (cams || []).map((c) => [c[0] - med[0], -(c[1] - med[1]), -(c[2] - med[2])]);

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec3 p;attribute vec3 c;uniform mat4 m;uniform float sz;varying vec3 vc;
    void main(){vc=c;gl_Position=m*vec4(p,1.0);gl_PointSize=clamp(sz/gl_Position.w,1.0,10.0);}`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision mediump float;varying vec3 vc;void main(){gl_FragColor=vec4(vc,1.0);}`));
  gl.linkProgram(prog); gl.useProgram(prog);
  const mk = (data, loc, size, type, norm) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, loc); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, type, norm, 0, 0); return b;
  };
  const pb = mk(pos, 'p', 3, gl.FLOAT, false), cb = mk(rgb, 'c', 3, gl.UNSIGNED_BYTE, true);
  // Máy ảnh: điểm đỏ to
  const camP = new Float32Array(camPos.flat()), camC = new Uint8Array(camPos.flatMap(() => [255, 70, 70]));
  const cpb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cpb); gl.bufferData(gl.ARRAY_BUFFER, camP, gl.STATIC_DRAW);
  const ccb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ccb); gl.bufferData(gl.ARRAY_BUFFER, camC, gl.STATIC_DRAW);
  const uM = gl.getUniformLocation(prog, 'm'), uS = gl.getUniformLocation(prog, 'sz');
  gl.enable(gl.DEPTH_TEST);

  const st = { yaw: 0, pitch: 0.15, dist: R * 2.2, tx: 0, ty: 0, size: 1, cams: true, spin: false };
  const home = { ...st };
  let raf = 0, last = 0;
  const draw = () => {
    raf = 0;
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.043, 0.051, 0.07, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const cp = Math.cos(st.pitch), c = [st.tx, st.ty, 0];
    // mặc định nhìn từ phía máy ảnh (z dương sau khi lật)
    const eye = [c[0] + st.dist * cp * Math.sin(st.yaw), c[1] + st.dist * Math.sin(st.pitch), c[2] + st.dist * cp * Math.cos(st.yaw)];
    const mvp = m4.mul(m4.persp(0.9, w / Math.max(h, 1), R * 0.01, R * 50), m4.look(eye, c, [0, 1, 0]));
    gl.uniformMatrix4fv(uM, false, mvp);
    const proj = canvas.height / (2 * Math.tan(0.45));  // px trên mỗi đơn vị ở khoảng cách 1
    gl.uniform1f(uS, st.size * (R / 300) * proj);
    const bind = (b, loc, size, type, norm) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(gl.getAttribLocation(prog, loc), size, type, norm, 0, 0); };
    bind(pb, 'p', 3, gl.FLOAT, false); bind(cb, 'c', 3, gl.UNSIGNED_BYTE, true);
    gl.drawArrays(gl.POINTS, 0, n);
    if (st.cams && camPos.length) {
      gl.uniform1f(uS, (R / 25) * proj);
      bind(cpb, 'p', 3, gl.FLOAT, false); bind(ccb, 'c', 3, gl.UNSIGNED_BYTE, true);
      gl.drawArrays(gl.POINTS, 0, camPos.length);
    }
    if (st.spin) { const t = performance.now(); st.yaw += Math.min(t - (last || t), 50) * 0.0004; last = t; req(); } else last = 0;
  };
  const req = () => { if (!raf) raf = requestAnimationFrame(draw); };

  let drag = null; const pts = new Map();
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey || pts.size === 2, d: pts.size === 2 ? null : 0 };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !pts.has(e.pointerId)) return;
    if (pts.size === 2) {  // chụm hai ngón = zoom
      const [a, b] = [...pts.values()]; const d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      const [a2, b2] = [...pts.values()]; const d1 = Math.hypot(a2[0] - b2[0], a2[1] - b2[1]);
      if (d0 > 0) st.dist = Math.min(R * 20, Math.max(R * 0.05, st.dist * (d0 / d1))); req(); return;
    }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan) { const k = st.dist / canvas.clientHeight; st.tx -= dx * k * Math.cos(st.yaw); st.ty += dy * k; }
    else { st.yaw -= dx * 0.006; st.pitch = Math.max(-1.5, Math.min(1.5, st.pitch + dy * 0.006)); }
    req();
  });
  const up = (e) => { pts.delete(e.pointerId); if (!pts.size) drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); st.dist = Math.min(R * 20, Math.max(R * 0.05, st.dist * Math.exp(e.deltaY * 0.001))); req(); }, { passive: false });
  const ro = new ResizeObserver(req); ro.observe(canvas);
  hud.textContent = `${n.toLocaleString('vi-VN')} điểm hiển thị · kéo: xoay · Shift/chuột phải: dời · cuộn/chụm: zoom`;
  req();
  return {
    set(k, v) { st[k] = v; req(); },
    get: (k) => st[k],
    reset() { Object.assign(st, home); req(); },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

export const image3dModule = {
  id: 'image3d',
  name: 'Image 3D',
  route: '/image-3D',
  icon: '🧊',
  category: 'Design AI',
  description: 'Tải một hoặc nhiều ảnh của cùng một cảnh, VGGT (Meta AI) dựng lại thành đám mây điểm 3D màu, độ sâu và vị trí máy ảnh; xoay xem ngay trên web, xuất PLY.',
  status: 'active',
  s: null,

  unmount() {
    if (!this.s) return;
    clearTimeout(this.s.poll); this.s.view?.destroy(); this.s.files.forEach((f) => URL.revokeObjectURL(f.url)); this.s = null;
  },

  async render(el) {
    this.unmount();
    if (!document.querySelector('style[data-image3d-css]')) {
      const st = document.createElement('style'); st.dataset.image3dCss = '1'; st.textContent = CSS; document.head.appendChild(st);
    }
    const s = (this.s = { el, files: [], job: null, view: null, max: 32 });
    el.innerHTML = `
      ${pageHero(this, {
      title: 'Image <span class="thin">3D</span>',
      sub: 'Chụp một vật, một căn phòng hay một góc phố từ vài góc khác nhau (hoặc chỉ 1 ảnh), tải lên. VGGT của Meta AI đoán độ sâu và vị trí máy ảnh cho từng ảnh trong vài giây, rồi ghép thành đám mây điểm 3D có màu để xoay xem ngay trên web hoặc tải về dạng PLY.',
      word: '3D',
      meta: ['VGGT-1B (CVPR 2025)', 'Chạy trên GPU máy chủ', 'Xuất PLY + camera'],
    })}
      <div class="mp-body"><div class="i3-wrap">
        <div class="mp-panel">
          ${panelHead('01', 'Ảnh', 'đầu vào')}
          <div class="i3-drop" id="i3-drop" tabindex="0">Kéo thả ảnh vào đây hoặc <b>bấm để chọn</b><br><span class="i3-note">JPG, PNG, WEBP · 1 đến 32 ảnh của cùng một cảnh · ảnh chồng lấn nhau càng nhiều càng tốt</span></div>
          <input type="file" id="i3-file" accept="image/jpeg,image/png,image/webp,image/bmp" multiple hidden>
          <div class="i3-thumbs" id="i3-thumbs"></div>
          <div class="i3-row">
            <label title="Bỏ bớt các điểm AI ít chắc chắn (nhiễu, trời, mép vật)">Lọc nhiễu <input type="range" id="i3-conf" min="0" max="90" step="5" value="50"> <b id="i3-confv">50%</b></label>
            <label title="Cắt: giữ chiều rộng 518px. Đệm: giữ toàn bộ khung ảnh (ảnh dọc)"><input type="checkbox" id="i3-pad"> Giữ nguyên khung ảnh (đệm thay vì cắt)</label>
            <span style="flex:1"></span>
            <button class="btn btn-primary" id="i3-go" disabled>Dựng 3D</button>
          </div>
          <div class="i3-steps" id="i3-steps" hidden></div>
          <div class="i3-wait" id="i3-wait"></div>
        </div>
        <div class="mp-panel" id="i3-out" hidden></div>
        <div class="mp-panel" id="i3-listp" hidden>
          ${panelHead('03', 'Bản dựng', 'của tôi')}
          <div class="i3-list" id="i3-list"></div>
        </div>
        <div class="i3-note" id="i3-note"></div>
      </div></div>`;
    const $ = (id) => el.querySelector('#' + id);

    const thumbs = () => {
      $('i3-thumbs').innerHTML = s.files.map((f, i) => `<div><img src="${f.url}" alt="${esc(f.file.name)}"><button data-rm="${i}" title="Bỏ ảnh">✕</button></div>`).join('');
      $('i3-go').disabled = !s.files.length || !!s.running;
    };
    const add = (list) => {
      const ok = [...list].filter((f) => /^image\/(jpeg|png|webp|bmp)$/.test(f.type));
      if (ok.length < list.length) toast('Bỏ qua file không phải ảnh JPG/PNG/WEBP/BMP', 'warning');
      for (const f of ok) { if (s.files.length >= s.max) { toast(`Tối đa ${s.max} ảnh`, 'warning'); break; } s.files.push({ file: f, url: URL.createObjectURL(f) }); }
      thumbs();
    };
    const drop = $('i3-drop');
    drop.onclick = () => $('i3-file').click();
    drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('i3-file').click(); } };
    $('i3-file').onchange = (e) => { add(e.target.files); e.target.value = ''; };
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('on'); };
    drop.ondragleave = () => drop.classList.remove('on');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('on'); add(e.dataTransfer.files); };
    $('i3-thumbs').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; const [f] = s.files.splice(+b.dataset.rm, 1); URL.revokeObjectURL(f.url); thumbs(); };
    $('i3-conf').oninput = (e) => { $('i3-confv').textContent = e.target.value + '%'; };

    const steps = (stage) => {
      $('i3-steps').hidden = false;
      $('i3-steps').innerHTML = STAGES.map((t, i) => `<div class="i3-step ${stage > i ? 'done' : stage === i ? 'on' : ''}"><b>${stage > i ? '✓' : i + 1}</b>${t}</div>`).join('');
    };

    const renderList = async () => {
      try {
        const list = await api('/jobs');
        if (this.s !== s) return;
        $('i3-listp').hidden = !list.length;
        $('i3-list').innerHTML = list.map((j) => `<div class="it" data-id="${esc(j.id)}"><span>${esc(j.title)}</span>
          <small>${j.images} ảnh · ${j.status === 'running' ? 'đang dựng' : j.status === 'error' ? 'lỗi' : new Date(j.created * 1000).toLocaleDateString('vi-VN')}</small></div>`).join('');
      } catch { /* chưa có quyền / mạng */ }
    };

    const showJob = async (j) => {
      s.job = j; s.view?.destroy(); s.view = null;
      const out = $('i3-out'); out.hidden = false;
      const r = j.result || {}, f = (name) => `${API}/jobs/${j.id}/file/${name}`;
      out.innerHTML = panelHead('02', 'Cảnh', '3D') + `<h2 class="i3-title">${esc(j.title)}</h2>
        <div class="i3-row" style="margin-top:6px">
          ${j.status === 'done' ? `<a class="btn btn-primary btn-sm" href="${f('scene.ply')}">Tải PLY</a>
          <a class="btn btn-secondary btn-sm" href="${API}/jobs/${j.id}/download">Tải trọn gói (.zip)</a>` : ''}
          <button class="btn btn-secondary btn-sm" id="i3-del" ${j.status === 'running' ? 'disabled' : ''}>Xoá</button></div>
        ${j.status === 'error' ? `<div class="i3-warn">${esc(j.error || 'Lỗi')}</div>` : ''}
        ${j.status === 'done' ? `<div class="i3-note" style="margin-top:8px">${j.images} ảnh · ${(r.points || 0).toLocaleString('vi-VN')} điểm · lọc ${j.conf}% · ${r.totalSec}s (model ${r.inferSec}s) · GPU tối đa ${r.peakGB} GB</div>
          <div class="i3-view"><canvas id="i3-cv"></canvas>
            <div class="i3-tools"><button data-k="spin">Tự xoay</button><button data-k="cams" class="on">Máy ảnh</button><button data-k="small">Điểm −</button><button data-k="big">Điểm +</button><button data-k="reset">Về góc đầu</button></div>
            <div class="i3-hud" id="i3-hud">Đang tải đám mây điểm…</div></div>
          <h4 style="margin:20px 0 0;font-size:14px">Ảnh và độ sâu (sáng = gần)</h4>
          <div class="i3-pairs" id="i3-pairs"></div>` : ''}`;
      $('i3-del').onclick = async () => {
        if (!confirm('Xoá bản dựng này (ảnh, đám mây điểm)?')) return;
        try { await api('/jobs/' + j.id, { method: 'DELETE' }); s.view?.destroy(); s.view = null; out.hidden = true; s.job = null; renderList(); } catch (e) { toast(e.message, 'error'); }
      };
      if (j.status !== 'done') return;
      $('i3-pairs').innerHTML = (j.files || []).map((name, i) => {
        const nn = String(i + 1).padStart(2, '0');
        return `<figure><img src="${f(`images/${esc(name)}`)}" alt="Ảnh ${i + 1}" loading="lazy"><img src="${f(`depth/${nn}.jpg`)}" alt="Độ sâu ảnh ${i + 1}" loading="lazy"><figcaption>Ảnh ${i + 1}</figcaption></figure>`;
      }).join('');
      try {
        const buf = await (await fetch(f('preview.bin'), { credentials: 'same-origin' })).arrayBuffer();
        if (this.s !== s || s.job !== j) return;
        s.view = viewer($('i3-cv'), buf, r.camCenters, $('i3-hud'));
        out.querySelector('.i3-tools').onclick = (e) => {
          const b = e.target.closest('button'); if (!b || !s.view) return; const k = b.dataset.k;
          if (k === 'spin' || k === 'cams') { const v = !s.view.get(k); s.view.set(k, v); b.classList.toggle('on', v); }
          else if (k === 'small' || k === 'big') s.view.set('size', Math.max(0.25, Math.min(4, s.view.get('size') * (k === 'big' ? 1.4 : 1 / 1.4))));
          else s.view.reset();
        };
      } catch (e) { $('i3-hud').textContent = e.message; }
    };

    const poll = (id, t0) => {
      const tick = async () => {
        if (this.s !== s) return;
        try {
          const j = await api('/jobs/' + id);
          if (j.status === 'running') {
            steps(j.stage); $('i3-wait').textContent = `${j.msg || 'Đang xử lý'} · ${Math.round((Date.now() - t0) / 1000)}s`;
            s.poll = setTimeout(tick, 2000); return;
          }
          $('i3-steps').hidden = true; $('i3-wait').textContent = '';
          await showJob(j); renderList();
          if (j.status === 'error') toast(j.error || 'Không dựng được', 'error');
          else { toast('Đã dựng xong cảnh 3D', 'success'); $('i3-out').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        } catch (e) { toast(e.message, 'error'); }
        s.running = false; thumbs();
      };
      tick();
    };

    $('i3-go').onclick = async () => {
      if (!s.files.length) return;
      const fd = new FormData();
      s.files.forEach((x) => fd.append('images', x.file, x.file.name));
      fd.append('conf', $('i3-conf').value); fd.append('mode', $('i3-pad').checked ? 'pad' : 'crop');
      s.running = true; thumbs(); steps(0); $('i3-wait').textContent = 'Đang tải ảnh lên…';
      try {
        const { job } = await api('/jobs', { method: 'POST', body: fd });
        renderList(); poll(job, Date.now());
      } catch (e) { toast(e.message, 'error'); s.running = false; thumbs(); $('i3-steps').hidden = true; $('i3-wait').textContent = ''; }
    };
    $('i3-list').onclick = async (e) => {
      const it = e.target.closest('.it'); if (!it) return;
      try {
        const j = await api('/jobs/' + it.dataset.id);
        if (j.status === 'running') { s.running = true; thumbs(); poll(j.id, Date.now()); } else await showJob(j);
        $('i3-out').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) { toast(err.message, 'error'); }
    };
    renderList();

    try {
      const st = await api('/status');
      if (this.s !== s) return;
      s.max = st.maxImages;
      $('i3-note').innerHTML = `Mô hình: <a href="${esc(st.source)}" target="_blank" rel="noopener">facebookresearch/vggt</a> (commit ${esc(st.commit)}, VGGT License; trọng số VGGT-1B chỉ dùng phi thương mại) · tối đa ${st.maxImages} ảnh, ${st.maxImageMb} MB/ảnh · lưu ${st.retentionDays} ngày${st.busy ? ` · đang có ${st.busy} lượt chạy, bạn sẽ xếp hàng` : ''}${st.ready ? '' : `<br><span style="color:var(--rose)">${esc(st.error)}</span>`}<br>Mẹo: chụp quanh vật/cảnh, mỗi ảnh lệch 15–30°, tránh vật thể bóng loáng hoặc chuyển động. Một ảnh vẫn dựng được (độ sâu đơn ảnh) nhưng chỉ thấy một mặt.`;
    } catch (e) { $('i3-note').textContent = e.message; }
  },
};
