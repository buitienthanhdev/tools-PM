/* Image 3D (/image-3D): tải một ảnh bảng 4 góc → Pixal3D standalone tạo mô hình GLB.
   Backend: modules/image3d, API /api/image3d/*. */

import { eventBus } from '../../stores/eventBus.js';
import { pageHero, panelHead } from '../../components/pageHero.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });
const API = '/api/image3d';
const STAGES = ['Chờ GPU', 'Chuẩn bị ảnh', 'Dựng Pixal3D/TRELLIS.2', 'Xuất GLB'];
let modelViewerPromise;

function loadModelViewer() {
  if (customElements.get('model-viewer')) return Promise.resolve();
  if (!modelViewerPromise) {
    const version = import.meta.url.match(/\/v\/([a-f0-9]{10})\//)?.[1];
    const src = version
      ? `/v/${version}/modules/image3d/vendor/model-viewer.min.js`
      : '/modules/image3d/vendor/model-viewer.min.js';
    modelViewerPromise = import(src)
      .then(() => customElements.whenDefined('model-viewer'))
      .catch((error) => {
        modelViewerPromise = null;
        throw error;
      });
  }
  return modelViewerPromise;
}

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
.i3-thumbs{display:block;margin-top:12px}
.i3-thumbs div{position:relative;max-width:620px}
.i3-thumbs img{width:100%;height:auto;max-height:300px;object-fit:contain;border-radius:8px;border:1px solid var(--border-color);display:block;background:#0b0d12}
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
.i3-model-viewer{width:100%;height:min(68vh,680px);min-height:360px;display:block;margin-top:12px;border:1px solid var(--border-color);border-radius:10px;background:#0b0d12}
.i3-model-status{color:var(--text-muted);font-size:13px;margin:8px 0 0;min-height:1.2em}
.i3-pairs{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:14px}
.i3-pairs figure{margin:0;display:grid;grid-template-columns:1fr;gap:4px}
.i3-pairs img{width:100%;border-radius:6px;display:block;height:auto;max-height:420px;object-fit:contain;background:#0b0d12}
.i3-pairs figcaption{grid-column:1/-1;font-size:11.5px;color:var(--text-dim)}
.i3-views{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-top:14px}
.i3-views figure{margin:0;min-width:0}
.i3-views img{width:100%;display:block;border-radius:8px;background:#0b0d12}
.i3-views figcaption{font-size:12px;color:var(--text-dim);margin-top:5px}
.i3-list{display:flex;flex-direction:column;gap:4px}
.i3-list .it{display:flex;gap:10px;align-items:center;padding:7px 10px;border-radius:8px;cursor:pointer;font-size:13.5px}
.i3-list .it:hover{background:var(--bg-card-hover)}
.i3-list .it span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.i3-list small,.i3-note{color:var(--text-dim);font-size:12px;line-height:1.6}
.i3-note a{color:var(--accent, var(--amber))}
.i3-warn{font-size:13px;color:var(--rose);margin-top:8px}
@media(max-width:600px){.i3-model-viewer{height:54vh;min-height:300px}}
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
  description: 'Tạo mô hình 3D GLB từ một ảnh bảng 4 góc bằng Pixal3D/TRELLIS.2 standalone service.',
  status: 'active',
  s: null,

  unmount() {
    if (!this.s) return;
    clearTimeout(this.s.poll); this.s.files.forEach((f) => URL.revokeObjectURL(f.url)); this.s = null;
  },

  async render(el) {
    this.unmount();
    if (!document.querySelector('style[data-image3d-css]')) {
      const st = document.createElement('style'); st.dataset.image3dCss = '1'; st.textContent = CSS; document.head.appendChild(st);
    }
    const s = (this.s = { el, files: [], job: null, min: 1, max: 1 });
    el.innerHTML = `
      ${pageHero(this, {
      title: 'Image <span class="thin">3D</span>',
      sub: 'Tải một ảnh ghép bốn góc của cùng nhân vật. Pixal3D Multi-View dựng mô hình 3D có texture bằng service độc lập, không dùng ComfyUI.',
      word: '3D',
      meta: ['Pixal3D Multi-View', 'Trellis2', 'Xuất mô hình GLB'],
    })}
      <div class="mp-body"><div class="i3-wrap">
        <div class="mp-panel">
          ${panelHead('01', 'Ảnh', '4 góc')}
          <div class="i3-drop" id="i3-drop" tabindex="0">Kéo thả ảnh bảng 4 góc vào đây hoặc <b>bấm để chọn</b><br>          <span class="i3-note">JPG, PNG, WEBP · 1 ảnh, 4 góc tự căn chỉnh</span></div>
          <input type="file" id="i3-file" accept="image/jpeg,image/png,image/webp,image/bmp" hidden>
          <div class="i3-thumbs" id="i3-thumbs"></div>
          <div class="i3-row">
            <span class="i3-note">Từ trái sang phải: <b>Front · Left · Back · Right</b>. Cùng một nhân vật, thấy trọn người trong cả bốn góc.</span>
            <span style="flex:1"></span>
            <label for="i3-preset">Chất lượng
              <select id="i3-preset">
                <option value="quality">Chất lượng cao</option>
                <option value="fast">Nhanh</option>
              </select>
            </label>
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
      $('i3-go').disabled = s.files.length !== 1 || !!s.running;
    };
    const add = (list) => {
      const picked = [...list];
      if (!picked.length) return;
      if (picked.length !== 1) { toast('Chỉ tải lên một ảnh bảng gồm đủ 4 góc nhìn', 'warning'); return; }
      const [f] = picked;
      if (!/^image\/(jpeg|png|webp|bmp)$/.test(f.type)) { toast('Chỉ nhận ảnh JPG, PNG, WEBP hoặc BMP', 'warning'); return; }
      s.files.forEach((old) => URL.revokeObjectURL(old.url));
      s.files = [{ file: f, url: URL.createObjectURL(f) }];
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
      s.job = j;
      const out = $('i3-out'); out.hidden = false;
      const r = j.result || {}, f = (name) => `${API}/jobs/${j.id}/file/${name}`;
      const legacy = !r.model && Number.isFinite(r.points);
      out.innerHTML = panelHead('02', 'Mô hình', '3D') + `<h2 class="i3-title">${esc(j.title)}</h2>
        <div class="i3-row" style="margin-top:6px">
          ${j.status === 'done' && r.model ? `<a class="btn btn-primary btn-sm" href="${f('model.glb')}">Tải mô hình GLB</a>` : ''}
          ${j.status === 'done' && legacy ? `<a class="btn btn-primary btn-sm" href="${f('scene.ply')}">Tải PLY cũ</a>
          ${r.mesh ? `<a class="btn btn-secondary btn-sm" href="${f('mesh.ply')}">Tải lưới Poisson</a>` : ''}` : ''}
          ${j.status === 'done' ? `<a class="btn btn-secondary btn-sm" href="${API}/jobs/${j.id}/download">Tải trọn gói (.zip)</a>` : ''}
          <button class="btn btn-secondary btn-sm" id="i3-del" ${j.status === 'running' ? 'disabled' : ''}>Xoá</button></div>
        ${j.status === 'error' ? `<div class="i3-warn">${esc(j.error || 'Lỗi')}</div>` : ''}
        ${j.status === 'done' ? `<div class="i3-note" style="margin-top:8px">${r.model ? `Pixal3D Multi-View · ${r.presetLabel ? `${esc(r.presetLabel)} · ` : ''}GLB ${(r.modelBytes / 1048576).toFixed(1)} MB` : legacy ? 'Bản dựng COLMAP cũ · định dạng PLY' : 'Đã hoàn tất'} · ${r.totalSec}s</div>
          ${r.model ? `<h4 style="margin:20px 0 0;font-size:14px">Xem mô hình 3D</h4>
            <model-viewer id="i3-model" class="i3-model-viewer" src="${esc(f('model.glb'))}" alt="Mô hình 3D: ${esc(j.title)}" camera-controls auto-rotate touch-action="pan-y" shadow-intensity="1"></model-viewer>
            <p class="i3-model-status" id="i3-model-status" role="status">Đang tải mô hình 3D…</p>` : ''}
          ${r.model ? `<h4 style="margin:20px 0 0;font-size:14px">Bốn góc đã dùng</h4><div class="i3-views" id="i3-views"></div>` : ''}
          <h4 style="margin:20px 0 0;font-size:14px">Ảnh bảng đầu vào</h4>
          <div class="i3-pairs" id="i3-pairs"></div>` : ''}`;
      $('i3-del').onclick = async () => {
        if (!confirm('Xoá bản dựng này (ảnh và mô hình 3D)?')) return;
        try { await api('/jobs/' + j.id, { method: 'DELETE' }); out.hidden = true; s.job = null; renderList(); } catch (e) { toast(e.message, 'error'); }
      };
      if (j.status !== 'done') return;
      $('i3-pairs').innerHTML = (j.files || []).map((name, i) => {
        return `<figure><img src="${f(`images/${esc(name)}`)}" alt="Ảnh ${i + 1}" loading="lazy"><figcaption>Ảnh ${i + 1}</figcaption></figure>`;
      }).join('');
      if (r.model) {
        const model = $('i3-model'), status = $('i3-model-status');
        model.addEventListener('load', () => { status.hidden = true; }, { once: true });
        model.addEventListener('error', () => {
          status.textContent = 'Không thể hiển thị mô hình trong trình duyệt. Bạn vẫn có thể tải tệp GLB ở trên.';
        }, { once: true });
        loadModelViewer().catch((error) => {
          status.textContent = `${error.message}. Bạn vẫn có thể tải tệp GLB ở trên.`;
        });
        const labels = { front: 'Front', right: 'Right', back: 'Back', left: 'Left' };
        $('i3-views').innerHTML = (r.views || []).map((name) => {
          const view = name.replace(/\.png$/i, '');
          return `<figure><img src="${f(`views/${esc(name)}`)}" alt="${esc(labels[view] || view)}" loading="lazy"><figcaption>${esc(labels[view] || view)}</figcaption></figure>`;
        }).join('');
      }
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
      if (s.files.length !== 1) {
        toast('Cần một ảnh bảng theo thứ tự Front, Left, Back, Right', 'warning');
        return;
      }
      const fd = new FormData();
      const [image] = s.files;
      fd.append('images', image.file, image.file.name);
      fd.append('preset', $('i3-preset').value);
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
      thumbs();
      $('i3-note').innerHTML = `Engine: <a href="${esc(st.source)}" target="_blank" rel="noopener">Pixal3D</a> · ${esc(st.version)} · ${st.maxImageMb} MB/ảnh · lưu ${st.retentionDays} ngày${st.busy ? ` · đang có ${st.busy} lượt chạy, bạn sẽ xếp hàng` : ''}${st.ready ? '' : `<br><span style="color:var(--rose)">${esc(st.error)}</span>`}<br>Tự tách và căn chỉnh bốn góc theo thứ tự Front · Left · Back · Right; không cần prompt hay chỉnh thông số khác.`;
    } catch (e) { $('i3-note').textContent = e.message; }
  },
};
