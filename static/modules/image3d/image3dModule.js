/* Image 3D (/image-3D): workspace tái dựng 3D đa góc — 4 ảnh Trước/Phải/Sau/Trái → Pixal3D (multi-view) → GLB.
   Backend: modules/image3d (API /api/image3d/*). Trình xem: Three.js r134 tự lưu trữ tại ./vendor/three (MIT). */

import { eventBus } from '../../stores/eventBus.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });
const API = '/api/image3d';
const VIEWS = ['front', 'right', 'back', 'left'];
// Quy ước theo PHÍA CỦA VẬT (như bản vẽ nhân vật: 右側面 = bên phải nhân vật). Khoá nội bộ theo camera rig:
// "left" = camera bên trái người xem = thấy bên PHẢI của vật (vật quay mặt sang phải ảnh); "right" ngược lại.
const SHOW = ['front', 'left', 'back', 'right']; // thứ tự hiển thị: Trước · Phải · Sau · Trái
// Góc chéo tuỳ chọn (ảnh THẬT chụp chéo 45°), khoá theo camera nội bộ, nhãn theo phía của vật
const DIAG_SHOW = ['front_left', 'back_left', 'back_right', 'front_right'];
const ALLV = [...SHOW, ...DIAG_SHOW];
const LABEL = { front: 'Trước', left: 'Phải', back: 'Sau', right: 'Trái', top: 'Trên', bottom: 'Dưới',
  front_left: 'Trước-phải', back_left: 'Sau-phải', back_right: 'Sau-trái', front_right: 'Trước-trái' };
const DEG = { front: '0°', left: '90°', back: '180°', right: '270°', front_left: '45°', back_left: '135°', back_right: '225°', front_right: '315°' };
const HINT = {
  front: 'Nhìn thẳng mặt trước',
  left: 'Bên PHẢI của vật — vật quay mặt sang PHẢI ảnh',
  back: 'Nhìn thẳng phía sau',
  right: 'Bên TRÁI của vật — vật quay mặt sang TRÁI ảnh',
  front_left: 'Chéo giữa mặt trước và bên phải vật',
  back_left: 'Chéo giữa mặt sau và bên phải vật',
  back_right: 'Chéo giữa mặt sau và bên trái vật',
  front_right: 'Chéo giữa mặt trước và bên trái vật',
};
const STAGES = [ // thứ tự pipeline thật (Hub + service); mỗi mục chỉ ✓ khi job đã đi qua
  ['validate', 'Kiểm tra ảnh'], ['segment', 'Tách nền (BiRefNet)'], ['normalize', 'Chuẩn hoá tỉ lệ & tâm'], ['crossview', 'Đối chiếu 4 góc'],
  ['queue', 'Chờ GPU'], ['upload', 'Gửi ảnh tới Pixal3D'], ['load_views', 'Nạp camera rig'],
  ['sparse', 'Cấu trúc thưa 3D'], ['shape_lr', 'Hình học 512'], ['shape_hr', 'Hình học độ phân giải cao'], ['texture', 'Texture PBR'],
  ['select', 'Chấm silhouette bản dựng'], ['cleanup', 'Dọn mảnh rời'], ['bake', 'Giản lược lưới · UV · bake texture'],
  ['evaluate', 'Render lại các góc & đo chất lượng'], ['save', 'Lưu kết quả'],
];
const STAGE_IDX = Object.fromEntries(STAGES.map(([k], i) => [k, i]));
const fmtB = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
const fmtN = (n) => (n == null ? '—' : Number(n).toLocaleString('vi-VN'));
const fmtT = (s) => (s == null ? '—' : s >= 60 ? `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s` : `${Math.round(s)}s`);

async function api(path, opt = {}) {
  const r = await fetch(API + path, { credentials: 'same-origin', ...opt });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || `Lỗi ${r.status}`); e.data = d; e.status = r.status; throw e; }
  return d;
}

/* ───────────────────────── Trình xem Three.js ───────────────────────── */
let threePromise;
function loadThree() {
  if (!threePromise) {
    const version = import.meta.url.match(/\/v\/([a-f0-9]{10})\//)?.[1];
    const base = version ? `/v/${version}/modules/image3d/vendor/three/` : '/modules/image3d/vendor/three/';
    threePromise = Promise.all(['three.module.js', 'GLTFLoader.js', 'OrbitControls.js', 'RoomEnvironment.js'].map((f) => import(base + f)))
      .then(([THREE, g, o, r]) => ({ THREE, GLTFLoader: g.GLTFLoader, OrbitControls: o.OrbitControls, RoomEnvironment: r.RoomEnvironment }))
      .catch((e) => { threePromise = null; throw e; });
  }
  return threePromise;
}

class Viewer {
  constructor(lib, host) {
    const { THREE, OrbitControls, RoomEnvironment } = lib;
    this.lib = lib; this.T = THREE; this.host = host;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.physicallyCorrectLights = true;
    host.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.bg = { light: new THREE.Color(0xeef1f5), dark: new THREE.Color(0x15181e) };
    this.scene.background = this.bg.light;
    const pmrem = new THREE.PMREMGenerator(r);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envMap;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.35);
    this.key = new THREE.DirectionalLight(0xffffff, 1.2);
    this.scene.add(this.hemi, this.key);
    this.persp = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
    this.camera = this.persp;
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.addEventListener('change', () => this.req());
    this.grid = new THREE.GridHelper(2, 20, 0x9aa3ad, 0xc9d0d8);
    this.axes = new THREE.AxesHelper(0.35);
    this.scene.add(this.grid, this.axes);
    this.mode = 'pbr'; this.radius = 0.6; this.center = new THREE.Vector3();
    this.light = { az: 35, el: 40, k: 1.2, env: 0.6 };
    this.setLight({});
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.resize();
    const loop = () => { this.raf = requestAnimationFrame(loop); if (this.controls.update() || this.dirty) { this.dirty = false; r.render(this.scene, this.camera); } };
    loop();
  }

  req() { this.dirty = true; }

  resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.persp.aspect = w / h; this.persp.updateProjectionMatrix();
    this.fitOrtho(); this.req();
  }

  fitOrtho() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1, a = w / h, s = this.radius * 1.25;
    Object.assign(this.ortho, { left: -s * a, right: s * a, top: s, bottom: -s });
    this.ortho.updateProjectionMatrix();
  }

  async load(url, onProgress) {
    const { THREE, GLTFLoader } = this.lib;
    const gltf = await new Promise((res, rej) => new GLTFLoader().load(url, res, (e) => onProgress?.(e.loaded, e.total), rej));
    this.clear();
    this.model = gltf.scene;
    this.meshes = [];
    let tris = 0, verts = 0;
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      this.meshes.push(o); o.userData.orig = o.material;
      const g = o.geometry; verts += g.attributes.position.count; tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
    const box = new THREE.Box3().setFromObject(this.model), size = box.getSize(new THREE.Vector3());
    this.radius = Math.max(size.length() / 2, 1e-3);
    box.getCenter(this.center);
    this.grid.position.y = box.min.y; this.grid.scale.setScalar(Math.max(1, this.radius * 2));
    this.axes.position.set(this.center.x, box.min.y, this.center.z);
    this.scene.add(this.model);
    this.stats = { tris, verts, meshes: this.meshes.length, size: size.toArray() };
    this.fitOrtho(); this.setMode(this.mode); this.view('iso');
    return this.stats;
  }

  clear() {
    if (!this.model) return;
    this.scene.remove(this.model);
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose(); o.userData.observedGeom?.dispose();
      [o.userData.orig, o.userData.alt].flat().filter(Boolean).forEach((m) => { Object.values(m).forEach((v) => v?.isTexture && v.dispose()); m.dispose(); });
    });
    this.model = null; this.meshes = [];
  }

  setObserved(bits) { this.observedBits = bits; }

  _observedGeometry(o) {
    // observed.bin: 1 bit/mặt (numpy packbits, bit cao trước) theo thứ tự chỉ số tam giác của GLB
    if (o.userData.observedGeom) return o.userData.observedGeom;
    const { THREE } = this.lib, bits = this.observedBits, g = o.geometry;
    const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (!bits || this.meshes.length !== 1 || Math.ceil(n / 8) !== bits.length) return null;
    const ng = g.index ? g.toNonIndexed() : g.clone();
    const col = new Float32Array(n * 9);
    for (let f = 0; f < n; f++) {
      const seen = (bits[f >> 3] >> (7 - (f & 7))) & 1;
      const c = seen ? [0.62, 0.74, 0.66] : [0.96, 0.55, 0.18];
      for (let k = 0; k < 3; k++) col.set(c, f * 9 + k * 3);
    }
    ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
    o.userData.observedGeom = ng; o.userData.baseGeom = g;
    return ng;
  }

  setMode(mode) {
    const { THREE } = this.lib;
    this.mode = mode;
    let ok = true;
    for (const o of this.meshes || []) {
      const orig = o.userData.orig;
      if (o.userData.baseGeom) o.geometry = o.userData.baseGeom;
      o.userData.alt?.dispose?.();
      let m = orig;
      if (mode === 'albedo') m = new THREE.MeshBasicMaterial({ map: orig.map || null, color: orig.map ? 0xffffff : orig.color });
      else if (mode === 'solid') m = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.7, metalness: 0 });
      else if (mode === 'wire') m = new THREE.MeshBasicMaterial({ color: 0x2b3440, wireframe: true });
      else if (mode === 'normals') m = new THREE.MeshNormalMaterial();
      else if (mode === 'observed') {
        const ng = this._observedGeometry(o);
        if (ng) { o.geometry = ng; m = new THREE.MeshLambertMaterial({ vertexColors: true }); } else ok = false;
      }
      if (m.envMapIntensity != null) m.envMapIntensity = this.light.env;
      o.userData.alt = m === orig ? null : m;
      o.material = m;
    }
    this.req();
    return ok;
  }

  setLight({ az, el, k, env }) {
    Object.assign(this.light, Object.fromEntries(Object.entries({ az, el, k, env }).filter(([, v]) => v != null)));
    const a = (this.light.az * Math.PI) / 180, e = (this.light.el * Math.PI) / 180;
    this.key.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(5);
    this.key.intensity = this.light.k;
    this.scene.environment = this.light.env > 0 ? this.envMap : null;
    this.renderer.toneMappingExposure = 0.85;
    if (this.scene.environment) this.meshes?.forEach((o) => { if (o.material.envMapIntensity != null) o.material.envMapIntensity = this.light.env; });
    this.req();
  }

  setProjection(kind) {
    const next = kind === 'ortho' ? this.ortho : this.persp;
    if (next === this.camera) return;
    next.position.copy(this.camera.position); next.quaternion.copy(this.camera.quaternion);
    this.camera = next; this.controls.object = next; this.fitOrtho(); this.controls.update(); this.req();
  }

  view(name) {
    const { THREE } = this.lib;
    const dirs = { front: [0, 0, 1], right: [1, 0, 0], back: [0, 0, -1], left: [-1, 0, 0], top: [0, 1, 1e-4], bottom: [0, -1, 1e-4], iso: [1, 0.75, 1] };
    const d = new THREE.Vector3(...(dirs[name] || dirs.iso)).normalize();
    const fit = Math.min(this.persp.fov, (2 * Math.atan(Math.tan((this.persp.fov * Math.PI) / 360) * this.persp.aspect) * 180) / Math.PI);
    const dist = (this.radius / Math.sin((fit * Math.PI) / 360)) * 1.15;
    for (const cam of [this.persp, this.ortho]) { cam.position.copy(this.center).addScaledVector(d, dist); cam.lookAt(this.center); }
    this.ortho.zoom = 1; this.ortho.updateProjectionMatrix();
    this.controls.target.copy(this.center); this.controls.update(); this.req();
  }

  toggle(what, on) { this[what].visible = on; this.req(); }
  setBackground(dark) { this.scene.background = dark ? this.bg.dark : this.bg.light; this.req(); }

  destroy() {
    cancelAnimationFrame(this.raf); this.ro.disconnect(); this.clear(); this.controls.dispose();
    this.envMap.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss?.(); this.renderer.domElement.remove();
  }
}

/* ───────────────────────── CSS ───────────────────────── */
const CSS = `
.i3{--i3-gap:14px;display:flex;flex-direction:column;gap:var(--i3-gap);padding:14px 18px 22px;min-width:0}
.i3 [hidden]{display:none!important}
.i3-top{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap}
.i3-top h1{font-size:20px;margin:0;font-weight:650;letter-spacing:-.01em}
.i3-top .sub{color:var(--text-muted);font-size:13px}
.i3-top .svc{margin-left:auto;font-size:12px;color:var(--text-dim);display:flex;gap:6px;align-items:center}
.i3-dot{width:8px;height:8px;border-radius:50%;background:var(--text-dim);display:inline-block}
.i3-dot.ok{background:#22a06b}.i3-dot.bad{background:var(--rose,#e5484d)}
.i3-ws{display:grid;grid-template-columns:330px minmax(0,1fr) 310px;gap:var(--i3-gap);align-items:start}
.i3-col{display:flex;flex-direction:column;gap:var(--i3-gap);min-width:0}
.i3-card{background:var(--bg-card);border:1px solid var(--border-color);border-radius:12px;padding:14px;min-width:0}
.i3-card h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-muted);margin:0 0 10px;font-weight:650;display:flex;gap:8px;align-items:center}
.i3-card h3 .n{color:var(--text-dim)}
.i3-sheetdrop{border:1.5px dashed var(--border-accent);border-radius:10px;padding:12px;margin-bottom:10px;text-align:center;font-size:13px;cursor:pointer;background:var(--bg-active);line-height:1.5}
.i3-sheetdrop span{font-size:11.5px;color:var(--text-muted)}
.i3-sheetdrop.on,.i3-sheetdrop:hover{border-style:solid}
.i3-slots{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.i3-slots.diag{grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}
.i3-slots.diag .ph{font-size:10.5px;padding:18px 3px 0}.i3-slots.diag .ph b{font-size:11.5px}.i3-slots.diag .lb{font-size:10px;padding:0 5px}
.i3-diag{margin-top:10px;font-size:12.5px}.i3-diag summary{cursor:pointer;color:var(--text-muted)}
.i3-slot{position:relative;border:1.5px dashed var(--border-color);border-radius:10px;aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;cursor:pointer;overflow:hidden;background:repeating-conic-gradient(var(--bg-active) 0 25%,transparent 0 50%) 0 0/14px 14px;transition:border-color .15s}
.i3-slot:hover,.i3-slot.on{border-color:var(--border-accent)}
.i3-slot.filled{border-style:solid}
.i3-slot img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.i3-slot .lb{position:absolute;left:6px;top:6px;font-size:11px;font-weight:650;background:var(--bg-card);border:1px solid var(--border-color);padding:1px 7px;border-radius:20px;z-index:1}
.i3-slot .ph{font-size:12px;color:var(--text-muted);padding:22px 8px 0;line-height:1.4}
.i3-slot .ph b{display:block;font-size:13px;color:var(--text-main);margin-bottom:2px}
.i3-slot .act{position:absolute;right:5px;top:5px;display:flex;gap:4px;z-index:1}
.i3-slot .act button{all:unset;cursor:pointer;width:22px;height:22px;border-radius:6px;background:rgba(0,0,0,.6);color:#fff;font-size:12px;text-align:center;line-height:22px}
.i3-slot .st{position:absolute;left:0;right:0;bottom:0;font-size:11px;padding:3px 6px;background:rgba(0,0,0,.55);color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;z-index:1}
.i3-slot .st.warn{background:rgba(180,110,0,.85)}.i3-slot .st.err{background:rgba(200,40,50,.9)}
.i3-hint{font-size:11.5px;color:var(--text-dim);line-height:1.5;margin-top:8px}
.i3-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.i3-row.mt{margin-top:10px}
.i3 .btn[disabled]{opacity:.5;cursor:not-allowed}
.i3-issues{display:flex;flex-direction:column;gap:5px;margin-top:8px;font-size:12.5px;line-height:1.45}
.i3-issue{padding:6px 9px;border-radius:8px;border:1px solid var(--border-color)}
.i3-issue.error{border-color:rgba(229,72,77,.5);background:rgba(229,72,77,.08)}
.i3-issue.warn{border-color:rgba(214,140,0,.5);background:rgba(214,140,0,.08)}
.i3-issue.info{color:var(--text-muted)}
.i3-kv{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:12.5px}
.i3-kv dt{color:var(--text-muted)}.i3-kv dd{margin:0;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.i3-presets{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.i3-preset{border:1px solid var(--border-color);border-radius:10px;padding:8px 10px;cursor:pointer;font-size:12px;color:var(--text-muted);line-height:1.4}
.i3-preset b{display:block;color:var(--text-main);font-size:13px}
.i3-preset.on{border-color:var(--border-accent);background:var(--bg-active)}
.i3-adv{margin-top:10px;font-size:12.5px}
.i3-adv summary{cursor:pointer;color:var(--text-muted)}
.i3-adv .g{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
.i3-adv label{display:flex;flex-direction:column;gap:3px;color:var(--text-muted);font-size:11.5px}
.i3-adv select,.i3-adv input[type=number]{font:inherit;font-size:12.5px;padding:5px 6px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-input,var(--bg-card));color:var(--text-main)}
.i3-vp{position:relative;height:calc(100vh - 150px);min-height:520px;border-radius:12px;overflow:hidden;border:1px solid var(--border-color);background:#eef1f5}
.i3-vp canvas{display:block;width:100%!important;height:100%!important;touch-action:none}
.i3-vp .empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#5b6570;font-size:13.5px;text-align:center;padding:20px}
.i3-vp .empty b{font-size:16px;color:#26303a}
.i3-tb{position:absolute;left:10px;right:10px;display:flex;gap:6px;flex-wrap:wrap;pointer-events:none}
.i3-tb.t{top:10px}.i3-tb.b{bottom:10px;justify-content:space-between;align-items:flex-end}
.i3-tb .grp{display:flex;gap:2px;background:rgba(255,255,255,.92);border:1px solid rgba(0,0,0,.08);border-radius:9px;padding:3px;pointer-events:auto;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.i3-tb button{all:unset;cursor:pointer;font-size:11.5px;font-weight:600;padding:4px 8px;border-radius:6px;color:#3a4450;letter-spacing:.02em}
.i3-tb button:hover{background:rgba(0,0,0,.06)}.i3-tb button.on{background:#26303a;color:#fff}
.i3-tb .light{display:flex;gap:8px;align-items:center;font-size:11px;color:#3a4450;padding:2px 8px}
.i3-tb .light input{width:70px}
.i3-vstat{font-size:11.5px;color:#3a4450;background:rgba(255,255,255,.92);border-radius:8px;padding:5px 9px;pointer-events:auto;font-variant-numeric:tabular-nums}
.i3-legend{font-size:11.5px;background:rgba(255,255,255,.92);border-radius:8px;padding:5px 9px;color:#3a4450}
.i3-legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 4px 0 8px;vertical-align:-1px}
.i3-loading{position:absolute;inset:auto 0 50% 0;text-align:center;font-size:13px;color:#3a4450}
.i3-stages{display:flex;flex-direction:column;gap:2px;font-size:12.5px}
.i3-stage{display:flex;gap:8px;align-items:center;padding:3px 0;color:var(--text-dim)}
.i3-stage .ic{width:16px;text-align:center;font-size:11px}
.i3-stage.done{color:var(--text-muted)}.i3-stage.on{color:var(--text-main);font-weight:600}
.i3-stage.on .ic::before{content:'';display:inline-block;width:9px;height:9px;border-radius:50%;border:2px solid var(--border-accent);border-top-color:transparent;animation:i3spin .8s linear infinite}
@keyframes i3spin{to{transform:rotate(360deg)}}
.i3-bar{height:6px;border-radius:4px;background:var(--bg-active);overflow:hidden;margin:8px 0 4px}
.i3-bar i{display:block;height:100%;background:var(--accent,#3b82f6);transition:width .4s}
.i3-small{font-size:11.5px;color:var(--text-dim);line-height:1.5}
.i3-err{font-size:12.5px;color:var(--rose,#e5484d);margin-top:6px;overflow-wrap:anywhere}
.i3-exp{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.i3-exp .btn{justify-content:center}
.i3-bottom{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:var(--i3-gap)}
.i3-cmp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.i3-cmp figure{margin:0;min-width:0}
.i3-cmp .pair{display:grid;grid-template-columns:1fr 1fr;gap:4px}
.i3-cmp img{width:100%;aspect-ratio:1;object-fit:contain;border-radius:7px;background:repeating-conic-gradient(var(--bg-active) 0 25%,transparent 0 50%) 0 0/12px 12px;border:1px solid var(--border-color)}
.i3-cmp figcaption{font-size:11.5px;color:var(--text-muted);margin-top:4px;display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap}
.i3-cmp figcaption b{color:var(--text-main)}
.i3-hist{display:flex;flex-direction:column;gap:4px;max-height:330px;overflow:auto}
.i3-h{display:flex;gap:9px;align-items:center;padding:5px 7px;border-radius:8px;cursor:pointer;font-size:12.5px}
.i3-h:hover{background:var(--bg-card-hover)}.i3-h.on{background:var(--bg-active)}
.i3-h img{width:38px;height:38px;object-fit:contain;border-radius:6px;background:var(--bg-active);flex:none}
.i3-h .t{flex:1;min-width:0}.i3-h .t div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.i3-h small{color:var(--text-dim);font-size:11px}
.i3-badge{font-size:10.5px;padding:1px 6px;border-radius:10px;border:1px solid var(--border-color);color:var(--text-muted);white-space:nowrap}
.i3-badge.done{border-color:rgba(34,160,107,.5);color:#1a8a5a}.i3-badge.error{border-color:rgba(229,72,77,.5);color:var(--rose,#e5484d)}
.i3-badge.running,.i3-badge.analyzing{border-color:var(--border-accent);color:var(--text-main)}
.i3-tbl{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}
.i3-tbl th,.i3-tbl td{padding:3px 4px;text-align:right;border-bottom:1px solid var(--border-color)}
.i3-tbl th:first-child,.i3-tbl td:first-child{text-align:left}
.i3-tbl th{color:var(--text-muted);font-weight:600}
@media(max-width:1280px){.i3-ws{grid-template-columns:300px minmax(0,1fr)}.i3-ws>.i3-col.r{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}}
@media(max-width:860px){.i3{padding:10px}.i3-ws,.i3-bottom{grid-template-columns:1fr}.i3-vp{height:62vh;min-height:380px}.i3-cmp{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

/* ───────────────────────── Module ───────────────────────── */
export const image3dModule = {
  id: 'image3d',
  name: 'Image 3D',
  route: '/image-3D',
  icon: '🧊',
  category: 'Design AI',
  description: 'Tái dựng một mô hình 3D có texture từ 4 ảnh Trước/Phải/Sau/Trái bằng Pixal3D đa góc.',
  status: 'active',
  s: null,

  unmount() {
    const s = this.s;
    if (!s) return;
    clearTimeout(s.poll); clearInterval(s.clock);
    Object.values(s.slots).forEach((x) => x && URL.revokeObjectURL(x.url));
    s.viewer?.destroy();
    this.s = null;
  },

  async render(el) {
    this.unmount();
    if (!document.querySelector('style[data-image3d-css]')) {
      const st = document.createElement('style'); st.dataset.image3dCss = '2'; st.textContent = CSS; document.head.appendChild(st);
    } else document.querySelector('style[data-image3d-css]').textContent = CSS;
    const s = (this.s = { el, slots: Object.fromEntries(ALLV.map((v) => [v, null])), job: null, status: null, preset: 'high', viewer: null, loadedModel: null });
    const alive = () => this.s === s;

    el.innerHTML = `<div class="i3">
      <div class="i3-top"><h1>Image 3D</h1>
        <span class="sub">4 ảnh của cùng một vật → một mô hình 3D có texture, dựng đồng thời từ cả 4 góc.</span>
        <span class="svc" id="i3-svc"><span class="i3-dot"></span>Đang kiểm tra máy dựng…</span></div>
      <div class="i3-ws">
        <div class="i3-col">
          <section class="i3-card"><h3><span class="n">01</span> Ảnh tham chiếu</h3>
            <div class="i3-sheetdrop" id="i3-sheetdrop" tabindex="0"><b>Nạp 1 ảnh ghép 4 góc</b> — tự cắt ra 4 tấm vào 4 ô bên dưới<br>
              <span>Bấm hoặc kéo thả · ảnh 4 cột (hoặc lưới 2×2) · thứ tự theo ô chọn bên dưới</span></div>
            <div class="i3-slots" id="i3-slots"></div>
            <details class="i3-diag" id="i3-diag" hidden><summary>Thêm góc chéo 45° (tuỳ chọn) <span id="i3-diag-n"></span></summary>
              <div class="i3-hint">Chỉ dùng ảnh <b>chụp/vẽ thật</b> ở góc chéo — mỗi góc thêm là thông tin thật cho mô hình, giảm phần phải suy ra. Không bắt buộc đủ 4.</div>
              <div class="i3-slots diag" id="i3-slots-diag"></div></details>
            <div class="i3-hint">PNG / JPG / WEBP, tối đa <span id="i3-mb">25</span> MB. Nền trong suốt được giữ nguyên; nền thường sẽ được tách tự động.
              Cùng một vật, cùng tư thế, thấy trọn vật trong cả 4 ảnh.</div>
            <div class="i3-row mt">
              <select id="i3-sheet-order" class="btn btn-secondary btn-sm" title="Thứ tự cột từ trái sang phải">
                <option value="front,left,back,right">Ảnh ghép: Trước·Phải·Sau·Trái (bên phải vật ở cột 2)</option>
                <option value="front,right,back,left">Ảnh ghép: Trước·Trái·Sau·Phải (bên trái vật ở cột 2)</option>
              </select>
              <input type="file" id="i3-sheet" accept="image/png,image/jpeg,image/webp" hidden>
              <button class="btn btn-secondary btn-sm" id="i3-swap" title="Đổi ảnh Trái ↔ Phải (cả góc chéo)">⇄ Đổi Trái/Phải</button>
            </div>
            <label class="i3-small" style="display:flex;gap:6px;align-items:center;margin-top:8px" title="So màu mép ảnh cạnh với ảnh Trước/Sau; nghi đặt ngược thì tự đổi và ghi rõ trong phần Phân tích"><input type="checkbox" id="i3-lrauto" checked> Tự kiểm tra hướng Trái/Phải</label>
            <div class="i3-row mt"><button class="btn btn-primary" id="i3-analyze" disabled>Phân tích 4 ảnh</button>
              <span class="i3-small" id="i3-slot-note"></span></div>
          </section>
          <section class="i3-card" id="i3-an" hidden><h3><span class="n">02</span> Phân tích ảnh</h3><div id="i3-an-body"></div></section>
          <section class="i3-card" id="i3-cfg" hidden><h3><span class="n">03</span> Cấu hình dựng</h3>
            <div class="i3-presets" id="i3-presets"></div>
            <details class="i3-adv"><summary>Tuỳ chọn nâng cao</summary><div class="g">
              <label>Hình học<select id="i3-o-geo"><option value="">Theo preset</option><option value="1024_cascade">1024 cascade</option><option value="1536_cascade">1536 cascade (tự lùi 1024 nếu hết VRAM)</option></select></label>
              <label>Texture<select id="i3-o-tex"><option value="">Theo preset</option></select></label>
              <label>Số mặt tối đa<select id="i3-o-face"><option value="">Theo preset</option></select></label>
              <label>Số bản dựng thử<select id="i3-o-cand"><option value="">Theo preset</option></select></label>
              <label>Seed<input type="number" id="i3-o-seed" min="0" max="2147483647" placeholder="42"></label>
              <label>Remesh topology<select id="i3-o-remesh"><option value="">Theo preset</option><option value="1">Bật</option><option value="0">Tắt</option></select></label>
            </div><div class="i3-hint">Nhiều bản dựng thử: mỗi seed dựng một bản, hệ thống giữ bản có silhouette IoU trung bình 4 góc cao nhất (đo được, không phải đánh giá chủ quan).</div></details>
            <div class="i3-row mt"><button class="btn btn-primary" id="i3-go">Dựng 3D</button><span class="i3-small" id="i3-cfg-note"></span></div>
          </section>
        </div>
        <div class="i3-col">
          <div class="i3-vp" id="i3-vp">
            <div class="empty" id="i3-vp-empty"><b>Chưa có mô hình</b>Tải 4 ảnh, phân tích rồi bấm “Dựng 3D”. Hoặc chọn một bản dựng trong lịch sử.</div>
            <div class="i3-loading" id="i3-vp-load" hidden></div>
            <div class="i3-tb t" id="i3-tb" hidden>
              <div class="grp" id="i3-cams">${['front', 'left', 'back', 'right', 'top', 'bottom', 'iso'].map((v) => `<button data-cam="${v}">${{ front: 'TRƯỚC', left: 'PHẢI', back: 'SAU', right: 'TRÁI', top: 'TRÊN', bottom: 'DƯỚI', iso: 'ISO' }[v]}</button>`).join('')}<button data-cam="reset" title="Đặt lại camera">↺</button></div>
              <div class="grp" id="i3-proj"><button data-proj="persp" class="on">Phối cảnh</button><button data-proj="ortho">Trực giao</button></div>
              <div class="grp" id="i3-modes">${[['pbr', 'Vật liệu PBR'], ['albedo', 'Texture'], ['solid', 'Khối'], ['wire', 'Lưới'], ['normals', 'Pháp tuyến'], ['observed', 'Thấy / suy ra']].map(([k, t]) => `<button data-mode="${k}" ${k === 'pbr' ? 'class="on"' : ''}>${t}</button>`).join('')}</div>
            </div>
            <div class="i3-tb b" id="i3-tb2" hidden>
              <div class="grp"><button data-tg="grid" class="on">Lưới nền</button><button data-tg="axes" class="on">Trục</button><button data-tg="dark">Nền tối</button>
                <span class="light">Đèn <input type="range" id="i3-l-k" min="0" max="4" step="0.1" value="1.2" title="Cường độ đèn chính">
                Hướng <input type="range" id="i3-l-az" min="0" max="360" value="35" title="Hướng đèn">
                Môi trường <input type="range" id="i3-l-env" min="0" max="1.5" step="0.05" value="0.6" title="Ánh sáng môi trường (IBL)"></span></div>
              <div class="i3-legend" id="i3-legend" hidden><i style="background:#9ebda8"></i>Thấy trong ảnh<i style="background:#f58c2e"></i>Do mô hình suy ra</div>
              <div class="i3-vstat" id="i3-vstat"></div>
            </div>
          </div>
        </div>
        <div class="i3-col r">
          <section class="i3-card"><h3>Pipeline</h3><div id="i3-job"><div class="i3-small">Chưa có job.</div></div></section>
          <section class="i3-card" id="i3-model" hidden><h3>Mô hình</h3><div id="i3-model-body"></div></section>
          <section class="i3-card" id="i3-export" hidden><h3>Xuất file</h3>
            <div class="i3-exp" id="i3-exp-btns"></div><div class="i3-hint" id="i3-exp-note"></div></section>
        </div>
      </div>
      <div class="i3-bottom">
        <section class="i3-card"><h3>So sánh ảnh tham chiếu ↔ mô hình render lại</h3><div id="i3-cmp"><div class="i3-small">Sau khi dựng, mô hình được render lại từ đúng 4 camera của ảnh vào để so silhouette và màu.</div></div></section>
        <section class="i3-card"><h3>Lịch sử dựng</h3><div class="i3-hist" id="i3-hist"><div class="i3-small">Đang tải…</div></div></section>
      </div>
    </div>`;
    const $ = (id) => el.querySelector('#' + id);
    const file = (j, name) => `${API}/jobs/${j.id}/file/${name}`;

    /* ── Ô ảnh ── */
    const pickers = {};
    const drawSlots = () => {
      const an = s.job?.analysis;
      const slotHtml = (v) => {
        const x = s.slots[v];
        const iss = (an?.issues || []).filter((i) => i.view === v && i.level !== 'info');
        const lvl = iss.some((i) => i.level === 'error') ? 'err' : iss.length ? 'warn' : '';
        return `<div class="i3-slot ${x ? 'filled' : ''}" data-slot="${v}" tabindex="0" title="${esc(HINT[v])}">
          <span class="lb">${LABEL[v]} · ${DEG[v]}</span>
          ${x ? `<img src="${x.url}" alt="${LABEL[v]}"><div class="act"><button data-act="replace" title="Thay ảnh">⟳</button><button data-act="remove" title="Bỏ ảnh">✕</button></div>
            <div class="st ${lvl}">${lvl ? esc(iss[0].msg) : `${esc(x.name)}${x.remote ? ' · đã lưu trên máy chủ' : ` · ${fmtB(x.size)}`}`}</div>`
            : `<div class="ph"><b>${LABEL[v]}</b>${esc(HINT[v])}<br>Bấm hoặc kéo thả ảnh</div>`}
        </div>`;
      };
      $('i3-slots').innerHTML = SHOW.map(slotHtml).join('');
      $('i3-slots-diag').innerHTML = DIAG_SHOW.map(slotHtml).join('');
      const nd = DIAG_SHOW.filter((v) => s.slots[v]).length;
      $('i3-diag-n').textContent = nd ? `· ${nd} ảnh` : '';
      if (nd) $('i3-diag').open = true;
      const n = VIEWS.filter((v) => s.slots[v]).length;
      $('i3-analyze').disabled = n !== 4 || ['analyzing', 'running'].includes(s.job?.status) || !s.status?.ready;
      $('i3-slot-note').textContent = n === 4 ? '' : `Còn thiếu ${4 - n} góc: ${SHOW.filter((v) => !s.slots[v]).map((v) => LABEL[v]).join(', ')}`;
    };
    const setSlot = (v, f) => {
      if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { toast(`${f.name}: chỉ nhận PNG, JPG, WEBP`, 'warning'); return; }
      const mb = s.status?.maxImageMb || 25;
      if (f.size > mb * 1048576) { toast(`${f.name}: lớn hơn ${mb} MB`, 'warning'); return; }
      if (s.slots[v]) URL.revokeObjectURL(s.slots[v].url);
      s.slots[v] = { file: f, url: URL.createObjectURL(f), name: f.name, size: f.size };
      s.dirtyInputs = true;
      drawSlots();
    };
    for (const v of ALLV) {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp'; inp.hidden = true;
      inp.onchange = () => { if (inp.files[0]) maybeSheet(v, inp.files[0]); inp.value = ''; };
      el.appendChild(inp); pickers[v] = inp;
    }
    // Ảnh rất ngang (≥ 2.2:1) thả vào một ô → coi là ảnh ghép 4 góc và tự cắt
    const maybeSheet = async (v, f) => {
      try { const b = await createImageBitmap(f); if (b.width / b.height >= 2.2) { splitSheet(f); return; } } catch { /* để setSlot báo lỗi */ }
      setSlot(v, f);
    };
    const bindSlots = (slotsEl, multi) => {
      slotsEl.onclick = (e) => {
        const slot = e.target.closest('[data-slot]'); if (!slot) return;
        const v = slot.dataset.slot, act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'remove') { URL.revokeObjectURL(s.slots[v].url); s.slots[v] = null; s.dirtyInputs = true; drawSlots(); return; }
        pickers[v].click();
      };
      slotsEl.onkeydown = (e) => { const slot = e.target.closest('[data-slot]'); if (slot && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickers[slot.dataset.slot].click(); } };
      slotsEl.ondragover = (e) => { const slot = e.target.closest('[data-slot]'); if (!slot) return; e.preventDefault(); slotsEl.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); slot.classList.add('on'); };
      slotsEl.ondragleave = (e) => e.target.closest('[data-slot]')?.classList.remove('on');
      slotsEl.ondrop = (e) => {
        const slot = e.target.closest('[data-slot]'); if (!slot) return; e.preventDefault(); slot.classList.remove('on');
        const files = [...e.dataTransfer.files];
        if (multi && files.length === 4) { SHOW.forEach((v, i) => setSlot(v, files[i])); toast('Đã xếp 4 ảnh theo thứ tự chọn: Trước, Phải, Sau, Trái — kiểm tra lại từng ô', 'info'); } else if (files[0]) maybeSheet(slot.dataset.slot, files[0]);
      };
    };
    bindSlots($('i3-slots'), true);
    bindSlots($('i3-slots-diag'), false);
    $('i3-swap').onclick = () => {
      for (const [a, b] of [['left', 'right'], ['front_left', 'front_right'], ['back_left', 'back_right']]) [s.slots[a], s.slots[b]] = [s.slots[b], s.slots[a]];
      s.dirtyInputs = true; drawSlots();
    };
    // Tách ảnh ghép: tìm các khoảng trống (nền trong suốt hoặc cùng màu nền) để cắt đúng giữa các vật;
    // không tìm được đúng 4 vật thì chia đều. Ảnh gần vuông (< 1.6:1) được coi là lưới 2×2.
    const splitSheet = async (f) => {
      if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { toast(`${f.name}: chỉ nhận PNG, JPG, WEBP`, 'warning'); return; }
      try {
        const bmp = await createImageBitmap(f), order = $('i3-sheet-order').value.split(',');
        const W = bmp.width, H = bmp.height;
        const c0 = document.createElement('canvas'); c0.width = W; c0.height = H;
        const g = c0.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        const px = g.getImageData(0, 0, W, H).data;
        const alpha = (() => { for (let i = 3; i < px.length; i += 4 * 97) if (px[i] < 250) return true; return false; })();
        const bg = [0, 1, 2].map((k) => [0, W - 1, (H - 1) * W, H * W - 1].map((i) => px[i * 4 + k]).sort((a, b) => a - b)[1]);
        const isObj = (i) => (alpha ? px[i * 4 + 3] > 24 : Math.abs(px[i * 4] - bg[0]) + Math.abs(px[i * 4 + 1] - bg[1]) + Math.abs(px[i * 4 + 2] - bg[2]) > 40);
        const runs = (n, occ) => { // các đoạn liên tục có vật; gộp khe < 1.5% kích thước
          const out = []; let st = -1;
          for (let x = 0; x <= n; x++) { const on = x < n && occ(x); if (on && st < 0) st = x; if (!on && st >= 0) { out.push([st, x]); st = -1; } }
          const merged = []; for (const r of out) { const l = merged[merged.length - 1]; if (l && r[0] - l[1] < n * 0.015) l[1] = r[1]; else merged.push(r); }
          return merged.filter((r) => r[1] - r[0] > n * 0.02);
        };
        const cuts = (n, k, rs) => (rs.length === k ? [0, ...rs.slice(1).map((r, i) => Math.round((rs[i][1] + r[0]) / 2)), n] : Array.from({ length: k + 1 }, (_, i) => Math.round((n * i) / k)));
        const colOcc = (y0, y1) => (x) => { let c = 0; for (let y = y0; y < y1; y += 2) if (isObj(y * W + x)) { c++; if (c > 1) return true; } return false; };
        let boxes, smart;
        if (W / H >= 1.6) {
          const rs = runs(W, colOcc(0, H)); const xs = cuts(W, 4, rs); smart = rs.length === 4;
          boxes = [0, 1, 2, 3].map((i) => [xs[i], 0, xs[i + 1], H]);
        } else {
          const rowOcc = (y) => { let c = 0; for (let x = 0; x < W; x += 2) if (isObj(y * W + x)) { c++; if (c > 1) return true; } return false; };
          const ry = runs(H, rowOcc); const ys = cuts(H, 2, ry); smart = ry.length === 2;
          boxes = [];
          for (let r = 0; r < 2; r++) { const rx = runs(W, colOcc(ys[r], ys[r + 1])); const xs = cuts(W, 2, rx); smart = smart && rx.length === 2; for (let k = 0; k < 2; k++) boxes.push([xs[k], ys[r], xs[k + 1], ys[r + 1]]); }
        }
        for (let i = 0; i < 4; i++) {
          const [x0, y0, x1, y1] = boxes[i];
          const c = document.createElement('canvas'); c.width = x1 - x0; c.height = y1 - y0;
          c.getContext('2d').drawImage(bmp, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
          const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
          setSlot(order[i], new File([blob], `${f.name.replace(/\.\w+$/, '')}-${order[i]}.png`, { type: 'image/png' }));
        }
        toast(`Đã cắt ảnh ghép thành 4 góc (${smart ? 'theo khoảng trống giữa các vật' : 'chia đều'}) — kiểm tra ô Phải/Trái, sai thì bấm “Đổi Trái/Phải”`, 'success');
      } catch (err) { toast(`Không tách được ảnh: ${err.message}`, 'error'); }
    };
    const sd = $('i3-sheetdrop');
    sd.onclick = () => $('i3-sheet').click();
    sd.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('i3-sheet').click(); } };
    sd.ondragover = (e) => { e.preventDefault(); sd.classList.add('on'); };
    sd.ondragleave = () => sd.classList.remove('on');
    sd.ondrop = (e) => { e.preventDefault(); sd.classList.remove('on'); const f = e.dataTransfer.files[0]; if (f) splitSheet(f); };
    $('i3-sheet').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) splitSheet(f); };

    /* ── Phân tích ── */
    const drawAnalysis = (j) => {
      const an = j?.analysis;
      $('i3-an').hidden = !j || (!an && j.status !== 'analyzing' && !(j.status === 'error' && !j.config));
      if ($('i3-an').hidden) return;
      if (!an) { $('i3-an-body').innerHTML = j.status === 'error' ? `<div class="i3-err">${esc(j.error)}</div>` : `<div class="i3-small">${esc(j.msg || 'Đang phân tích…')}</div>`; return; }
      const cv = an.crossView || {}, fb = cv.front_back || {}, rl = cv.right_left || {};
      const issues = an.issues || [];
      const errs = issues.filter((i) => i.level === 'error').length, warns = issues.filter((i) => i.level === 'warn').length;
      $('i3-an-body').innerHTML = `
        <div class="i3-small" style="margin-bottom:6px">${errs ? `<b style="color:var(--rose)">${errs} lỗi chặn</b> · ` : ''}${warns} cảnh báo · ${issues.length - errs - warns} ghi chú</div>
        <table class="i3-tbl"><tr><th>Góc</th><th>Cỡ</th><th>Độ nét</th><th>Tách nền</th><th>Vật (px)</th></tr>
        ${ALLV.filter((v) => an.views?.[v]).map((v) => { const x = an.views?.[v] || {}; const m = x.mask || {}; return `<tr><td>${LABEL[v]}</td><td>${x.width}×${x.height}</td><td>${x.blur ?? '—'}</td><td>${esc(x.segmentation || '—')}</td><td>${m.objectWidth ?? '—'}×${m.objectHeight ?? '—'}</td></tr>`; }).join('')}</table>
        ${an.normalization ? `<dl class="i3-kv" style="margin-top:8px">
          <dt>Trước ↔ Sau (lật)</dt><dd>IoU ${fb.mirrorIoU ?? '—'} · lệch rộng ${fb.widthRelDiff != null ? Math.round(fb.widthRelDiff * 100) + '%' : '—'}</dd>
          <dt>Phải ↔ Trái (lật)</dt><dd>IoU ${rl.mirrorIoU ?? '—'} · lệch rộng ${rl.widthRelDiff != null ? Math.round(rl.widthRelDiff * 100) + '%' : '—'}</dd>
          ${an.lrOrientation?.score != null ? `<dt>Hướng Trái/Phải</dt><dd>${an.lrOrientation.swapped ? '<b>đã tự đổi</b>' : Math.abs(an.lrOrientation.score) < 0.05 ? 'không kết luận được (trước/sau giống màu)' : 'khớp cách đặt'} · điểm màu ${an.lrOrientation.score > 0 ? '+' : ''}${an.lrOrientation.score}</dd>` : ''}
          <dt>Chênh độ phóng</dt><dd>${cv.zoomSpread ?? '—'}× → đã đưa về cùng chiều cao</dd>
          <dt>ΔE màu lớn nhất</dt><dd>${cv.meanColorDeltaE ? Math.max(...Object.values(cv.meanColorDeltaE)) : '—'}</dd></dl>` : ''}
        <div class="i3-issues">${issues.map((i) => `<div class="i3-issue ${i.level}">${i.view ? `<b>${LABEL[i.view]}:</b> ` : ''}${esc(i.msg)}</div>`).join('') || '<div class="i3-issue info">Không phát hiện vấn đề với các ngưỡng kiểm tra.</div>'}</div>
        ${an.normalization ? `<div class="i3-hint">Đầu vào thực tế của mô hình (đã tách nền, cùng tỉ lệ, căn tâm):</div>
          <div class="i3-cmp" style="grid-template-columns:repeat(4,1fr);gap:4px;margin-top:4px">${ALLV.filter((v) => an.views?.[v]).map((v) => `<img src="${file(j, `views/${v}.png`)}" alt="${LABEL[v]} chuẩn hoá" title="${LABEL[v]}" loading="lazy">`).join('')}</div>` : ''}`;
    };

    /* ── Cấu hình ── */
    const drawConfig = () => {
      const st = s.status, j = s.job;
      const can = j && j.version === 2 && j.analysis && !['analyzing', 'running'].includes(j.status);
      $('i3-cfg').hidden = !can;
      if (!can || !st) return;
      $('i3-presets').innerHTML = Object.entries(st.presets).map(([k, p]) => `<div class="i3-preset ${s.preset === k ? 'on' : ''}" data-preset="${k}">
        <b>${esc(p.label)}</b>${p.pipeline.replace('_cascade', '')} · ${p.steps} bước · tex ${p.texture_size} · ≤${fmtN(p.decimation_target)} mặt${p.candidates > 1 ? ` · ${p.candidates} bản thử` : ''}${p.remesh ? ' · remesh' : ''}</div>`).join('');
      const blocking = j.analysis.blocking;
      $('i3-go').disabled = blocking || s.dirtyInputs;
      $('i3-cfg-note').textContent = blocking ? 'Có lỗi chặn — thay ảnh rồi phân tích lại.' : s.dirtyInputs ? 'Ảnh đã đổi — phân tích lại trước khi dựng.' : '';
    };
    $('i3-presets').onclick = (e) => { const p = e.target.closest('[data-preset]'); if (p) { s.preset = p.dataset.preset; drawConfig(); } };

    /* ── Pipeline / job ── */
    const progressText = (j) => {
      const p = j.progress || {};
      if (j.status !== 'running' || !p.stepsTotal) return '';
      const pct = Math.min(100, Math.round((100 * (p.stepsDone || 0)) / p.stepsTotal));
      return `<div class="i3-bar"><i style="width:${pct}%"></i></div><div class="i3-small">${p.stepsDone || 0}/${p.stepsTotal} bước lấy mẫu (${pct}%)${p.candidates > 1 ? ` · bản thử ${p.candidate}/${p.candidates}` : ''}${p.stageTotal ? ` · giai đoạn ${p.stageStep}/${p.stageTotal}` : ''}. Các bước sau lấy mẫu (bake, đo) không có phần trăm.</div>`;
    };
    const drawJob = () => {
      const j = s.job;
      if (!j) { $('i3-job').innerHTML = '<div class="i3-small">Chưa có job.</div>'; return; }
      const cur = STAGE_IDX[j.stage] ?? -1;
      const reached = j.status === 'done' ? STAGES.length : j.status === 'analyzed' ? STAGE_IDX.queue : cur;
      const showRun = j.config || j.status === 'running';
      const list = STAGES.filter(([k]) => showRun || STAGE_IDX[k] < STAGE_IDX.queue);
      const elapsed = j.started ? ((j.finished || (j.status === 'running' ? j.now + (Date.now() / 1000 - s.fetchedAt) : j.now)) - j.started) : null;
      $('i3-job').innerHTML = `<dl class="i3-kv"><dt>Job</dt><dd><code>${esc(j.id)}</code></dd>
        <dt>Trạng thái</dt><dd><span class="i3-badge ${esc(j.status)}">${esc({ analyzing: 'đang phân tích', analyzed: 'chờ cấu hình', running: 'đang dựng', done: 'xong', error: 'lỗi', cancelled: 'đã huỷ' }[j.status] || j.status)}</span></dd>
        ${elapsed != null ? `<dt>Thời gian</dt><dd id="i3-elapsed">${fmtT(elapsed)}</dd>` : ''}
        ${j.config ? `<dt>Preset</dt><dd>${esc(s.status?.presets?.[j.config.preset]?.label || j.config.preset)} · seed ${j.config.seed}</dd>` : ''}</dl>
        ${progressText(j)}
        ${j.msg ? `<div class="i3-small" style="margin-top:6px">${esc(j.msg)}</div>` : ''}
        <div class="i3-stages" style="margin-top:8px">${list.map(([k, t]) => {
          const i = STAGE_IDX[k];
          const cls = i < reached ? 'done' : i === cur && ['analyzing', 'running'].includes(j.status) ? 'on' : '';
          return `<div class="i3-stage ${cls}"><span class="ic">${cls === 'done' ? '✓' : cls ? '' : '·'}</span>${t}</div>`;
        }).join('')}</div>
        ${j.status === 'error' ? `<div class="i3-err">${esc(j.error)}</div>` : ''}
        ${j.status === 'cancelled' ? '<div class="i3-small">Job đã huỷ.</div>' : ''}
        <div class="i3-row mt">${['analyzing', 'running'].includes(j.status) ? `<button class="btn btn-secondary btn-sm" id="i3-cancel" ${j.cancelRequested ? 'disabled' : ''}>${j.cancelRequested ? 'Đang huỷ…' : 'Huỷ'}</button>` : `<button class="btn btn-secondary btn-sm" id="i3-del">Xoá job</button>`}</div>`;
      $('i3-cancel') && ($('i3-cancel').onclick = async () => { try { await api(`/jobs/${j.id}/cancel`, { method: 'POST' }); j.cancelRequested = true; drawJob(); } catch (e) { toast(e.message, 'error'); } });
      $('i3-del') && ($('i3-del').onclick = async () => {
        if (!confirm('Xoá job này (ảnh, mô hình, báo cáo)?')) return;
        try { await api('/jobs/' + j.id, { method: 'DELETE' }); localStorage.removeItem('i3-job'); s.job = null; clearModel(); drawAll(); loadHistory(); } catch (e) { toast(e.message, 'error'); }
      });
    };

    /* ── Mô hình, báo cáo, xuất ── */
    const clearModel = () => { s.viewer?.clear(); s.loadedModel = null; $('i3-vp-empty').hidden = false; $('i3-tb').hidden = $('i3-tb2').hidden = true; };
    const drawModel = async (j) => {
      const r = j?.report, hasModel = j?.status === 'done' && j.result?.model;
      $('i3-model').hidden = $('i3-export').hidden = !hasModel;
      if (!hasModel) { $('i3-cmp').innerHTML = '<div class="i3-small">Sau khi dựng, mô hình được render lại từ đúng 4 camera của ảnh vào để so silhouette và màu.</div>'; return; }
      const m = r?.mesh || {}, t = r?.timings || {}, ob = r?.observed;
      $('i3-model-body').innerHTML = r ? `<dl class="i3-kv">
        <dt>Phương pháp</dt><dd>Pixal3D đa góc (sinh có điều kiện)</dd>
        <dt>Hình học</dt><dd>${esc(r.pipelineUsed || r.config?.pipeline)} · ${r.config?.steps} bước</dd>
        <dt>Đỉnh / mặt</dt><dd>${fmtN(m.vertices)} / ${fmtN(m.faces)}</dd>
        <dt>Thành phần rời</dt><dd>${fmtN(m.components)} (lớn nhất ${m.largestComponentShare != null ? Math.round(m.largestComponentShare * 100) + '%' : '—'})</dd>
        <dt>Cạnh biên / không đa tạp</dt><dd>${fmtN(m.boundaryEdges)} / ${fmtN(m.nonManifoldEdges)}</dd>
        <dt>Kín nước</dt><dd>${m.watertight ? 'có' : 'không'} · pháp tuyến ${m.windingConsistent ? 'nhất quán' : 'chưa nhất quán'}</dd>
        <dt>Mặt suy biến</dt><dd>${fmtN(m.degenerateFaces)}</dd>
        <dt>Texture</dt><dd>${m.textureSize ? m.textureSize.join('×') : '—'} · phủ UV ${m.uvCoverage != null ? Math.round(m.uvCoverage * 100) + '%' : '—'}</dd>
        <dt>Cạnh seam UV</dt><dd>${fmtN(m.uvSeamEdges)}</dd>
        <dt>Kích thước (đv)</dt><dd>${(m.bboxExtent || []).join(' × ')}</dd>
        ${ob ? `<dt>Bề mặt thấy trong ảnh</dt><dd>${Math.round(ob.areaShare * 100)}% diện tích · phần còn lại do mô hình suy ra</dd>` : ''}
        <dt>Thời gian</dt><dd>lấy mẫu ${fmtT(t.sampling)} · bake ${fmtT(t.bake_export)} · tổng ${fmtT(r.hubTotalSec ?? t.total)}</dd>
        <dt>VRAM đỉnh (PyTorch)</dt><dd>${r.peakGpuAllocatedGB ?? '—'} GB</dd>
        <dt>RAM đỉnh tiến trình</dt><dd>${r.processPeakRssGB ?? '—'} GB</dd>
        <dt>Dung lượng job</dt><dd>${r.storageBytes ? fmtB(r.storageBytes) : '—'}</dd></dl>
        ${(r.candidates || []).length > 1 ? `<div class="i3-hint">Bản thử: ${r.candidates.map((c) => `seed ${c.seed} → IoU ${c.meanSilhouetteIoU}`).join(' · ')} · giữ seed ${r.seedUsed}</div>` : ''}
        ${(r.warnings || []).map((w) => `<div class="i3-issue warn" style="margin-top:6px;font-size:12px">${esc(w)}</div>`).join('')}
        <div class="i3-row mt"><a class="btn btn-secondary btn-sm" href="${file(j, 'report.json')}" target="_blank" rel="noopener">report.json</a><a class="btn btn-secondary btn-sm" href="${file(j, 'run.log')}" target="_blank" rel="noopener">Nhật ký</a></div>`
        : `<div class="i3-small">Bản dựng phiên bản cũ — không có báo cáo đo chất lượng.</div>`;
      const ex = s.status?.exports || {};
      $('i3-exp-btns').innerHTML = [['glb', 'GLB (glTF)'], ['obj', 'OBJ+MTL+PNG'], ['ply', 'PLY (màu đỉnh)'], ['stl', 'STL'], ['fbx', 'FBX']].map(([k, t]) => ex[k] === false
        ? `<button class="btn btn-secondary btn-sm" disabled title="Máy chủ không có bộ chuyển đổi FBX">${t}</button>`
        : `<a class="btn btn-secondary btn-sm" data-exp="${k}" href="${API}/jobs/${j.id}/export/${k}">${t}</a>`).join('') + `<a class="btn btn-primary btn-sm" style="grid-column:1/-1" href="${API}/jobs/${j.id}/download">Tải trọn dự án (.zip)</a>`;
      $('i3-exp-note').textContent = 'GLB giữ nguyên hình học, UV, texture PBR. OBJ giữ UV + texture màu nền. PLY lưu màu theo đỉnh. STL chỉ có hình học. FBX: chưa hỗ trợ (máy chủ không có Blender/FBX SDK). OBJ/PLY/STL tạo lần đầu mất vài giây.';
      if (r?.viewMetrics) {
        $('i3-cmp').innerHTML = `<div class="i3-cmp">${ALLV.filter((v) => r.viewMetrics[v]).map((v) => { const vm = r.viewMetrics[v] || {}; return `<figure><div class="pair">
          <img src="${file(j, `views/${v}.png`)}" alt="${LABEL[v]} tham chiếu" loading="lazy" title="Ảnh tham chiếu (đã chuẩn hoá)">
          <img src="${file(j, `renders/${v}.png`)}" alt="${LABEL[v]} render" loading="lazy" title="Mô hình render lại từ camera ${LABEL[v]}"></div>
          <figcaption><b>${LABEL[v]}</b><span>IoU ${vm.silhouetteIoU ?? '—'} · ΔE ${vm.colorDeltaE ?? '—'}</span></figcaption></figure>`; }).join('')}</div>
          <div class="i3-hint">Trái: ảnh vào đã chuẩn hoá · Phải: mô hình render lại (màu albedo, không đổ bóng). IoU = trùng khớp đường viền (1 = khớp hoàn toàn). ΔE = chênh màu trung bình CIE76 trên vùng trùng — ánh sáng trong ảnh gốc cũng làm tăng ΔE. Không có “điểm chất lượng tổng”.</div>`;
      }
      if (s.loadedModel === j.id) return;
      await showViewer(j);
    };

    const showViewer = async (j) => {
      $('i3-vp-empty').hidden = true; const ld = $('i3-vp-load'); ld.hidden = false; ld.textContent = 'Đang tải trình xem 3D…';
      try {
        const lib = await loadThree();
        if (!alive()) return;
        if (!s.viewer) { s.viewer = new Viewer(lib, $('i3-vp')); }
        s.loadedModel = j.id;
        const stats = await s.viewer.load(file(j, 'model.glb'), (a, b) => { ld.textContent = `Đang tải mô hình… ${b ? Math.round((100 * a) / b) + '%' : fmtB(a)}`; });
        if (!alive() || s.loadedModel !== j.id) return;
        s.viewer.setObserved(null);
        if (j.report?.observed) fetch(file(j, 'observed.bin'), { credentials: 'same-origin' }).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => b && s.viewer?.setObserved(new Uint8Array(b))).catch(() => {});
        ld.hidden = true; $('i3-tb').hidden = $('i3-tb2').hidden = false;
        $('i3-vstat').textContent = `${fmtN(stats.tris)} tam giác · ${fmtN(stats.verts)} đỉnh · ${stats.size.map((x) => x.toFixed(2)).join('×')}`;
        el.querySelectorAll('#i3-modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === s.viewer.mode));
      } catch (e) {
        s.loadedModel = null; ld.hidden = false; ld.textContent = `Không hiển thị được mô hình: ${e.message}. Vẫn có thể tải file ở khung Xuất file.`;
      }
    };
    $('i3-cams').onclick = (e) => { const c = e.target.closest('[data-cam]')?.dataset.cam; if (c && s.viewer) s.viewer.view(c === 'reset' ? 'iso' : c); };
    $('i3-proj').onclick = (e) => { const p = e.target.closest('[data-proj]')?.dataset.proj; if (!p || !s.viewer) return; s.viewer.setProjection(p); el.querySelectorAll('#i3-proj button').forEach((b) => b.classList.toggle('on', b.dataset.proj === p)); };
    $('i3-modes').onclick = (e) => {
      const m = e.target.closest('[data-mode]')?.dataset.mode; if (!m || !s.viewer) return;
      if (!s.viewer.setMode(m)) { toast('Bản dựng này không có dữ liệu vùng thấy/suy ra', 'warning'); s.viewer.setMode('pbr'); }
      el.querySelectorAll('#i3-modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === s.viewer.mode));
      $('i3-legend').hidden = s.viewer.mode !== 'observed';
    };
    $('i3-tb2').onclick = (e) => {
      const b = e.target.closest('[data-tg]'); if (!b || !s.viewer) return;
      b.classList.toggle('on');
      if (b.dataset.tg === 'dark') s.viewer.setBackground(b.classList.contains('on')); else s.viewer.toggle(b.dataset.tg, b.classList.contains('on'));
    };
    $('i3-l-k').oninput = (e) => s.viewer?.setLight({ k: +e.target.value });
    $('i3-l-az').oninput = (e) => s.viewer?.setLight({ az: +e.target.value });
    $('i3-l-env').oninput = (e) => s.viewer?.setLight({ env: +e.target.value });

    /* ── Lịch sử ── */
    const loadHistory = async () => {
      try {
        const list = await api('/jobs');
        if (!alive()) return;
        $('i3-hist').innerHTML = list.length ? list.map((h) => {
          const thumb = h.thumb;
          return `<div class="i3-h ${s.job?.id === h.id ? 'on' : ''}" data-id="${esc(h.id)}">
            ${thumb ? `<img src="${API}/jobs/${h.id}/file/${thumb}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<img alt="" style="visibility:hidden">'}
            <div class="t"><div>${esc(h.title)}</div><small>${new Date(h.created * 1000).toLocaleString('vi-VN')}${h.preset ? ` · ${esc(s.status?.presets?.[h.preset]?.label || h.preset)}` : ''}${h.meanIoU != null ? ` · IoU ${h.meanIoU}` : ''}${h.version !== 2 ? ' · bản cũ' : ''}</small></div>
            <span class="i3-badge ${esc(h.status)}">${esc({ analyzing: 'phân tích', analyzed: 'chờ dựng', running: 'đang dựng', done: 'xong', error: 'lỗi', cancelled: 'huỷ' }[h.status] || h.status)}</span></div>`;
        }).join('') : '<div class="i3-small">Chưa có bản dựng nào.</div>';
        return list;
      } catch (e) { $('i3-hist').innerHTML = `<div class="i3-err">${esc(e.message)}</div>`; return []; }
    };
    $('i3-hist').onclick = async (e) => {
      const it = e.target.closest('[data-id]'); if (!it) return;
      try { await openJob(it.dataset.id, true); } catch (err) { toast(err.message, 'error'); }
    };

    /* ── Đồng bộ ── */
    const drawAll = () => { drawSlots(); drawAnalysis(s.job); drawConfig(); drawJob(); drawModel(s.job); };
    const openJob = async (id, fromHistory) => {
      const j = await api('/jobs/' + id);
      if (!alive()) return;
      s.fetchedAt = Date.now() / 1000;
      const changed = s.job?.id !== j.id;
      s.job = j; localStorage.setItem('i3-job', j.id);
      if (changed) {
        if (s.loadedModel && s.loadedModel !== j.id) clearModel();
        if (j.version === 2 && j.originals) { // nạp lại 4 ảnh gốc vào ô (xem/so sánh, phân tích lại)
          ALLV.forEach((v) => { if (s.slots[v]) URL.revokeObjectURL(s.slots[v].url); s.slots[v] = j.originals[v] ? { url: file(j, `originals/${j.originals[v]}`), name: j.originals[v], size: 0, remote: true } : null; });
          s.dirtyInputs = false;
        }
        el.querySelectorAll('.i3-h').forEach((x) => x.classList.toggle('on', x.dataset.id === j.id));
        if (fromHistory) el.querySelector('.i3-ws').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      drawAll();
      clearTimeout(s.poll);
      if (['analyzing', 'running'].includes(j.status)) {
        s.poll = setTimeout(() => openJob(j.id).catch((e) => toast(e.message, 'error')), 1500);
      } else if (s.lastStatus?.[j.id] && ['analyzing', 'running'].includes(s.lastStatus[j.id])) {
        if (j.status === 'done') toast('Đã dựng xong mô hình 3D', 'success');
        else if (j.status === 'analyzed') toast(j.analysis?.blocking ? 'Phân tích xong — có lỗi cần sửa' : 'Phân tích xong — chọn cấu hình và bấm Dựng 3D', j.analysis?.blocking ? 'warning' : 'success');
        else if (j.status === 'error') toast(j.error || 'Job lỗi', 'error');
        loadHistory();
      }
      s.lastStatus = { ...(s.lastStatus || {}), [j.id]: j.status };
    };
    s.clock = setInterval(() => {
      const j = s.job, e = $('i3-elapsed');
      if (e && j?.started && j.status === 'running') e.textContent = fmtT(j.now + (Date.now() / 1000 - s.fetchedAt) - j.started);
    }, 1000);

    /* ── Hành động chính ── */
    const remoteToFile = async (x, v) => {
      if (!x.remote) return x.file;
      const r = await fetch(x.url, { credentials: 'same-origin' });
      const b = await r.blob(); return new File([b], x.name || `${v}.png`, { type: b.type });
    };
    $('i3-analyze').onclick = async () => {
      const fd = new FormData();
      try {
        for (const v of ALLV) if (s.slots[v]) fd.append(v, await remoteToFile(s.slots[v], v));
        fd.append('lrAuto', $('i3-lrauto').checked ? '1' : '0');
        fd.append('title', (s.slots.front.name || '').replace(/\.\w+$/, '').replace(/-front$/, ''));
        $('i3-analyze').disabled = true;
        const { job } = await api('/jobs', { method: 'POST', body: fd });
        s.dirtyInputs = false; s.lastStatus = { [job]: 'analyzing' };
        await openJob(job); loadHistory();
      } catch (e) { toast(e.message, 'error'); drawSlots(); }
    };
    const overrides = () => {
      const o = { geometry: $('i3-o-geo').value, textureSize: $('i3-o-tex').value, faceTarget: $('i3-o-face').value, candidates: $('i3-o-cand').value, seed: $('i3-o-seed').value };
      if ($('i3-o-remesh').value) o.remesh = $('i3-o-remesh').value === '1';
      return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ''));
    };
    $('i3-go').onclick = async () => {
      const j = s.job; if (!j) return;
      const body = { preset: s.preset, overrides: overrides() };
      const start = (accept) => api(`/jobs/${j.id}/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, acceptWarnings: accept }) });
      try {
        $('i3-go').disabled = true;
        try { await start(false); } catch (e) {
          if (!e.data?.needConfirm) throw e;
          const warns = (j.analysis.issues || []).filter((i) => i.level === 'warn').map((i) => `• ${i.view ? LABEL[i.view] + ': ' : ''}${i.msg}`).join('\n');
          if (!confirm(`Ảnh có cảnh báo:\n${warns}\n\nMô hình có thể sai lệch. Vẫn dựng?`)) { drawConfig(); return; }
          await start(true);
        }
        s.lastStatus = { ...(s.lastStatus || {}), [j.id]: 'running' };
        await openJob(j.id); loadHistory();
      } catch (e) { toast(e.message, 'error'); drawConfig(); }
    };

    /* ── Khởi động ── */
    drawSlots();
    try {
      const st = (s.status = await api('/status'));
      if (!alive()) return;
      $('i3-mb').textContent = st.maxImageMb;
      $('i3-svc').innerHTML = `<span class="i3-dot ${st.ready ? 'ok' : 'bad'}"></span>${st.ready ? `Pixal3D sẵn sàng${st.service?.busy ? ' · GPU đang bận, job sẽ xếp hàng' : ''}` : esc(st.error)}`;
      $('i3-svc').title = st.method;
      const opt = (sel, vals, f) => { $(sel).insertAdjacentHTML('beforeend', vals.map((v) => `<option value="${v}">${f(v)}</option>`).join('')); };
      opt('i3-o-tex', st.options.textureSizes, (v) => `${v}×${v}`);
      opt('i3-o-face', st.options.faceTargets, (v) => fmtN(v));
      opt('i3-o-cand', Array.from({ length: st.options.maxCandidates }, (_, i) => i + 1), (v) => `${v}`);
    } catch (e) { $('i3-svc').innerHTML = `<span class="i3-dot bad"></span>${esc(e.message)}`; }
    drawSlots();
    const list = await loadHistory();
    if (!alive()) return;
    const want = localStorage.getItem('i3-job');
    const resume = list.find((h) => ['analyzing', 'running'].includes(h.status)) || list.find((h) => h.id === want);
    if (resume) openJob(resume.id).catch(() => {});
  },
};
