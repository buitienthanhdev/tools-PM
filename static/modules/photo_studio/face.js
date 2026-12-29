/* Photo Studio — tìm khuôn mặt, dựng mask từng vùng và trường biến dạng. Chạy hoàn toàn trong trình duyệt;
   landmark và mask chỉ nằm trong bộ nhớ, tính lại mỗi lần mở ảnh, không lưu vào dự án.
   Model MediaPipe phục vụ từ /vendor/mediapipe (ghim phiên bản, xem docs/photo-studio/MODEL-LICENSES.md). */

const BASE = '/vendor/mediapipe/';
export const MAX_FACES = 10;
export const FIELD = 128; // lưới biến dạng của mỗi mặt
const SEG = 256;

const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const LIP_OUT = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const LIP_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
/* Mỗi bên: mí trên và mí dưới từ đuôi mắt vào khoé trong, nếp mí, mày trên, mày dưới, gò má */
const SIDES = [
  { up: [33, 246, 161, 160, 159, 158, 157, 173, 133], low: [33, 7, 163, 144, 145, 153, 154, 155, 133], crease: [130, 247, 30, 29, 27, 28, 56, 190, 243], browUp: [70, 63, 105, 66, 107], browLow: [46, 53, 52, 65, 55], cheek: 50, temple: 127 },
  { up: [263, 466, 388, 387, 386, 385, 384, 398, 362], low: [263, 249, 390, 373, 374, 380, 381, 382, 362], crease: [359, 467, 260, 259, 257, 258, 286, 414, 463], browUp: [300, 293, 334, 296, 336], browLow: [276, 283, 282, 295, 285], cheek: 280, temple: 356 },
];

let models = null;
export function loadModels() {
  return (models ||= (async () => {
    const lib = `${BASE}vision_bundle.js`; // qua biến để bản gộp không kéo thư viện vào
    const { FaceLandmarker, ImageSegmenter } = await import(lib);
    const wasm = { wasmLoaderPath: `${BASE}vision_wasm_internal.js`, wasmBinaryPath: `${BASE}vision_wasm_internal.wasm` };
    const marks = await FaceLandmarker.createFromOptions(wasm, { baseOptions: { modelAssetPath: `${BASE}face_landmarker.task`, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: MAX_FACES });
    const seg = await ImageSegmenter.createFromOptions(wasm, { baseOptions: { modelAssetPath: `${BASE}selfie_multiclass_256x256.tflite`, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
    return { marks, seg };
  })().catch((e) => { models = null; throw e; }));
}

/* ---------- tìm mặt ---------- */

const newCanvas = (w, h) => {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h); // trong worker
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pause = () => new Promise((r) => setTimeout(r));

function bounds(pts) {
  let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
  for (const i of OVAL) { const [x, y] = pts[i]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function overlap(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / Math.min(a.w * a.h, b.w * b.h) : 0;
}

/** Vẽ một vùng ảnh ra canvas nhỏ (xoay rot × 90° nếu ảnh nằm ngang), kèm hàm đổi toạ độ 0..1 của canvas về pixel ảnh. */
function cut(bmp, box, edge, rot) {
  const k = Math.min(1, edge / Math.max(box.w, box.h));
  const w = Math.max(1, Math.round(box.w * k));
  const h = Math.max(1, Math.round(box.h * k));
  const c = rot % 2 ? newCanvas(h, w) : newCanvas(w, h);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.translate(c.width / 2, c.height / 2);
  x.rotate((rot * Math.PI) / 2);
  x.drawImage(bmp, box.x, box.y, box.w, box.h, -w / 2, -h / 2, w, h);
  const back = (u, v) => {
    let [a, b] = [u - 0.5, v - 0.5];
    for (let i = 0; i < rot; i++) [a, b] = [b, -a];
    return [box.x + (a + 0.5) * box.w, box.y + (b + 0.5) * box.h];
  };
  return { c, back };
}

function detect(marks, bmp, box, edge, rot) {
  const { c, back } = cut(bmp, box, edge, rot);
  return marks.detect(c).faceLandmarks.map((f) => f.map((p) => back(p.x, p.y)));
}

/** Trả danh sách mặt, trái → phải. Bộ dò chỉ nhận mặt chiếm khoảng 1/5 ảnh trở lên nên quét thêm từng ô cho ảnh nhiều người. */
export async function findFaces(bmp) {
  const { marks, seg } = await loadModels();
  const { width: W, height: H } = bmp;
  for (const rot of [0, 1, 3, 2]) {
    const found = [];
    const add = (list) => list.forEach((pts) => {
      const box = bounds(pts);
      if (box.w > 12 && box.h > 12 && !found.some((f) => overlap(f.box, box) > 0.45)) found.push({ pts, box });
    });
    for (const n of [1, 2, 3]) {
      const w = n > 1 ? (W / n) * 1.35 : W;
      const h = n > 1 ? (H / n) * 1.35 : H;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          add(detect(marks, bmp, { x: n > 1 ? ((W - w) * i) / (n - 1) : 0, y: n > 1 ? ((H - h) * j) / (n - 1) : 0, w, h }, 640, rot));
          await pause();
        }
      }
    }
    if (!found.length) continue;
    found.sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);
    const out = [];
    for (const f of found.slice(0, MAX_FACES)) {
      // chạy lại trên vùng cắt quanh mặt: đường viền chính xác hơn, và loại mặt nhận nhầm
      const s = Math.max(f.box.w, f.box.h) * 2;
      const box = { x: f.box.x + f.box.w / 2 - s / 2, y: f.box.y + f.box.h / 2 - s / 2, w: s, h: s };
      const again = detect(marks, bmp, box, 640, rot).map((pts) => ({ pts, box: bounds(pts) })).filter((g) => overlap(g.box, f.box) > 0.5);
      if (again.length && !out.some((g) => overlap(g.box, again[0].box) > 0.45)) out.push(again[0]);
      await pause();
    }
    if (!out.length) continue;
    out.sort((a, b) => a.box.x + a.box.w / 2 - b.box.x - b.box.w / 2);
    const px = Math.max(...out.map((f) => Math.max(f.box.w, f.box.h)));
    const size = px > 420 && out.length <= 4 ? 1024 : 512; // nhiều mặt thì mask nhỏ để không tốn bộ nhớ
    for (const f of out) { describe(f, W, H); masks(f, bmp, seg, size, rot); await pause(); }
    return { faces: out, size, total: found.length };
  }
  return { faces: [], size: 0, total: 0 };
}

const uvOf = ({ o, ex, ey }) => ([x, y]) => [(x - o[0]) * ex[0] + (y - o[1]) * ex[1], (x - o[0]) * ey[0] + (y - o[1]) * ey[1]];

/** Hệ trục của mặt: gốc giữa hai mắt, u theo hàng mắt, v hướng xuống cằm. */
function describe(f, W, H) {
  const { pts, box } = f;
  const mid = (s) => lerp(pts[s.up[0]], pts[s.up[8]], 0.5);
  const [a, b] = SIDES.map(mid);
  const d = dist(a, b) || 1;
  const ex = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  const o = lerp(a, b, 0.5);
  let ey = [-ex[1], ex[0]];
  const chin = [pts[152][0] - o[0], pts[152][1] - o[1]];
  if (chin[0] * ey[0] + chin[1] * ey[1] < 0) ey = [-ey[0], -ey[1]];
  const uv = uvOf({ o, ex, ey });
  const oval = OVAL.map((i) => uv(pts[i]));
  const us = oval.map((p) => p[0]);
  f.W = W; f.H = H; f.ex = ex; f.ey = ey; f.o = o;
  f.fw = Math.max(...us) - Math.min(...us);
  f.chin = uv(pts[152])[1];
  f.side = [-1, 1].map((s) => oval.filter((p) => p[0] * s > 0 && p[1] > -0.1 * f.chin).map((p) => [p[1], p[0] * s]).sort((p, q) => p[0] - q[0]));
  f.eyeW = SIDES.map((s) => dist(pts[s.up[0]], pts[s.up[8]]));
  // Ngửa/cúi mạnh hoặc nghiêng hẳn: landmark quanh mắt không còn đáng tin (đo trên ảnh thật: mặt thường ≥ 0,16 và ≤ 0,16)
  const nose = uv(pts[1]);
  f.steep = nose[1] / f.chin < 0.13 || Math.abs(nose[0]) / f.fw > 0.2;
  const s = Math.max(box.w, box.h) * 1.25;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2 - box.h * 0.05;
  f.mbox = { x: cx - s / 2, y: cy - s / 2, w: s, h: s };
  const t = Math.max(box.w, box.h) * 2.8;
  f.fbox = { x: cx - t / 2, y: cy - t / 2, w: t, h: t };
  const uv01 = (b) => [b.x / W, b.y / H, b.w / W, b.h / H]; // engine dùng toạ độ 0..1 của ảnh gốc
  f.maskBox = uv01(f.mbox);
  f.fieldBox = uv01(f.fbox);
}

/* ---------- mask ---------- */

/** Làm nhoè bằng 3 lượt trung bình trượt, gần đúng Gauss. */
function blur(a, n, r) {
  const rad = Math.round(r);
  if (rad < 1) return a;
  const tmp = new Float32Array(n);
  const line = (off, inc) => {
    for (let pass = 0; pass < 3; pass++) {
      let sum = 0;
      for (let i = -rad; i <= rad; i++) sum += a[off + Math.min(n - 1, Math.max(0, i)) * inc];
      for (let i = 0; i < n; i++) {
        tmp[i] = sum / (2 * rad + 1);
        sum += a[off + Math.min(n - 1, i + rad + 1) * inc] - a[off + Math.max(0, i - rad) * inc];
      }
      for (let i = 0; i < n; i++) a[off + i * inc] = tmp[i];
    }
  };
  for (let y = 0; y < n; y++) line(y * n, 1);
  for (let x = 0; x < n; x++) line(x, n);
  return a;
}

/** Độ tin cậy "da mặt" quanh khuôn mặt: chỗ tóc, tay, gọng kính che thì gần 0. */
function skinMap(f, bmp, seg, rot) {
  const { c, back } = cut(bmp, f.mbox, SEG, rot);
  const box = newCanvas(SEG, SEG);
  box.getContext('2d').drawImage(c, 0, 0, SEG, SEG);
  const r = seg.segment(box);
  const src = r.confidenceMasks[3].getAsFloat32Array();
  const out = new Float32Array(SEG * SEG);
  for (let y = 0; y < SEG; y++) {
    for (let x = 0; x < SEG; x++) {
      const p = back((x + 0.5) / SEG, (y + 0.5) / SEG);
      const i = Math.min(SEG - 1, Math.max(0, Math.floor(((p[0] - f.mbox.x) / f.mbox.w) * SEG)));
      const j = Math.min(SEG - 1, Math.max(0, Math.floor(((p[1] - f.mbox.y) / f.mbox.h) * SEG)));
      out[j * SEG + i] = src[y * SEG + x];
    }
  }
  r.close?.();
  return out;
}

function masks(f, bmp, seg, n, rot) {
  const { pts, mbox, fw, ex, ey, eyeW } = f;
  const k = n / mbox.w;
  const at = (p) => [(p[0] - mbox.x) * k, (p[1] - mbox.y) * k];
  const P = (i) => at(pts[i]);
  const uv = uvOf(f);
  const u = fw * k; // bề ngang mặt tính theo pixel mask
  const c = newCanvas(n, n);
  const x = c.getContext('2d', { willReadFrequently: true });
  const loop = (list) => { // đường cong mềm qua các điểm
    const m = list.map((p, i) => lerp(p, list[(i + 1) % list.length], 0.5));
    x.moveTo(...m[m.length - 1]);
    list.forEach((p, i) => x.quadraticCurveTo(...p, ...m[i]));
    x.closePath();
  };
  const paint = (soft, draw) => {
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#000';
    x.fillRect(0, 0, n, n);
    x.fillStyle = x.strokeStyle = '#fff';
    draw();
    const d = x.getImageData(0, 0, n, n).data;
    const a = new Float32Array(n * n);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
    return blur(a, n, soft * u);
  };
  const fill = (...lists) => { x.beginPath(); lists.forEach(loop); x.fill('evenodd'); };
  const move = (p, du, dv) => [p[0] + ex[0] * du + ey[0] * dv, p[1] + ex[1] * du + ey[1] * dv];

  // Mặt nghiêng: bên khuất bị ép lại, tô vào sẽ lem → bỏ bên có mắt hẹp hơn hẳn
  const seen = eyeW.map((w) => w > 0.45 * Math.max(...eyeW));
  const eyeOk = seen.map((v) => v && !f.steep);
  const eyes = SIDES.map((s) => [...s.up.map(P), ...s.low.slice(1, -1).reverse().map(P)]);
  const lipOut = LIP_OUT.map(P);
  const lipIn = LIP_IN.map(P);
  const brows = SIDES.map((s) => [...s.browUp.map(P), ...s.browLow.map(P).reverse()]);

  // Viền mặt của model dừng ở giữa trán: đẩy các điểm phía trên lên, phần tóc sẽ bị mask da loại ra
  const oval = OVAL.map((i) => { const v = uv(pts[i])[1]; return move(P(i), 0, v < 0 ? v * k * 0.35 : 0); });
  const skin = paint(0.012, () => fill(oval));
  const holes = paint(0.008, () => {
    [...eyes, lipOut].forEach((l) => fill(l));
    x.lineWidth = u * 0.02;
    x.lineJoin = 'round';
    [...eyes, lipOut].forEach((l) => { x.beginPath(); loop(l); x.stroke(); });
  });
  const brow = paint(0.007, () => brows.forEach((l, i) => eyeOk[i] && fill(l)));
  const lips = paint(0.003, () => fill(lipOut, lipIn));

  const cheeks = paint(0.03, () => SIDES.forEach((s, i) => {
    if (!seen[i]) return;
    const m = lerp(P(s.cheek), P(s.temple), 0.12);
    const t = P(s.temple);
    x.save();
    x.translate(...m);
    x.rotate(Math.atan2(t[1] - m[1], t[0] - m[0]));
    x.scale(1, 0.62);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, u * 0.2);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.45, 'rgba(255,255,255,.62)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(-u, -u, 2 * u, 2 * u);
    x.restore();
  }));

  const liner = paint(0.0015, () => SIDES.forEach((s, i) => {
    if (!eyeOk[i]) return;
    const w = eyeW[i] * k;
    const lid = s.up.map(P);
    const c0 = lerp(lid[0], lid[8], 0.5);
    const out = [(lid[0][0] - c0[0]) / (w / 2), (lid[0][1] - c0[1]) / (w / 2)]; // hướng ra đuôi mắt
    const wing = move([lid[0][0] + out[0] * w * 0.13, lid[0][1] + out[1] * w * 0.13], 0, -w * 0.075);
    const thick = [0.06, 0.066, 0.064, 0.06, 0.054, 0.046, 0.036, 0.024, 0.008];
    const top = lid.map((p, j) => move(p, 0, -w * thick[j]));
    x.beginPath();
    x.moveTo(...wing);
    x.quadraticCurveTo(...top[0], ...lerp(top[0], top[1], 0.5));
    for (let j = 1; j < 8; j++) x.quadraticCurveTo(...top[j], ...lerp(top[j], top[j + 1], 0.5));
    x.lineTo(...lid[8]);
    for (let j = 7; j >= 1; j--) x.quadraticCurveTo(...lid[j], ...lerp(lid[j], lid[j - 1], 0.5));
    x.lineTo(...lid[0]);
    x.closePath();
    x.fill();
  }));

  const shadow = paint(0.012, () => SIDES.forEach((s, i) => {
    if (!eyeOk[i]) return;
    const lid = s.up.map(P);
    const crease = s.crease.map(P);
    const low = s.browLow.map(P);
    const w = eyeW[i] * k;
    for (let q = 1; q <= 10; q++) { // chồng nhiều lớp mỏng: đậm sát mí, nhạt dần lên phía mày
      const top = crease.map((p, j) => { const b = (j / 8) * 4; const l = Math.floor(b); return lerp(lid[j], lerp(p, lerp(low[l], low[Math.min(4, l + 1)], b - l), 0.38), q / 10); });
      const tip = lerp(lid[0], low[0], 0.12 + 0.02 * q);
      x.globalAlpha = 0.24;
      x.beginPath();
      loop([...lid, ...top.reverse(), [tip[0] - ex[0] * w * 0.05 * (i ? -1 : 1), tip[1]]]);
      x.fill();
    }
    x.globalAlpha = 1;
  }));
  const eyeHole = paint(0.003, () => eyes.forEach((l) => fill(l)));

  // Ghép với bản đồ da: model tách vùng không chắc (ảnh lạ) thì chỉ dựa vào landmark
  const raw = skinMap(f, bmp, seg, rot);
  const mapAt = (i, j) => {
    const a = Math.min(SEG - 1.001, Math.max(0, ((i + 0.5) / n) * SEG - 0.5));
    const b = Math.min(SEG - 1.001, Math.max(0, ((j + 0.5) / n) * SEG - 0.5));
    const [p, q] = [Math.floor(a), Math.floor(b)];
    const [s, t] = [a - p, b - q];
    const o = q * SEG + p;
    return (raw[o] * (1 - s) + raw[o + 1] * s) * (1 - t) + (raw[o + SEG] * (1 - s) + raw[o + SEG + 1] * s) * t;
  };
  const inside = paint(0, () => fill(OVAL.map(P)));
  let hit = 0;
  let all = 0;
  for (let j = 0; j < n; j += 8) for (let i = 0; i < n; i += 8) if (inside[j * n + i] > 0.5) { all++; hit += mapAt(i, j); }
  f.trusted = hit / all > 0.4;

  const A = new Uint8Array(n * n * 4);
  const B = new Uint8Array(n * n * 4);
  const px = pixels(bmp, mbox, n);
  const sum = { skin: [0, 0, 0, 0], lips: [0, 0, 0, 0] };
  const edge = Math.max(2, n * 0.02);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const o = j * n + i;
      const m = f.trusted ? mapAt(i, j) : 1;
      const rim = Math.min(1, Math.min(i, j, n - 1 - i, n - 1 - j) / edge); // mép khung mask luôn về 0
      const open = step(0.12, 0.45, m) * rim;
      const sk = skin[o] * step(0.35, 0.8, m) * rim * (1 - holes[o]);
      const v = [sk * (1 - 0.85 * brow[o]), lips[o] * open, cheeks[o] * sk, brow[o] * (f.trusted ? step(0.05, 0.3, m) : 1) * rim, liner[o] * open, Math.min(1, shadow[o]) * open * (1 - eyeHole[o])];
      for (let q = 0; q < 4; q++) A[o * 4 + q] = Math.round(v[q] * 255);
      B[o * 4] = Math.round(v[4] * 255);
      B[o * 4 + 1] = Math.round(v[5] * 255);
      B[o * 4 + 3] = 255;
      if (i % 4 || j % 4) continue;
      for (const [key, w] of [['skin', v[0]], ['lips', v[1]]]) {
        if (w < 0.9) continue;
        for (let q = 0; q < 3; q++) sum[key][q] += px[o * 4 + q] / 255;
        sum[key][3]++;
      }
    }
  }
  const mean = (s, d) => (s[3] ? s.slice(0, 3).map((v) => v / s[3]) : d);
  f.skin = mean(sum.skin, [0.7, 0.55, 0.45]);
  f.lips = mean(sum.lips, f.skin);
  // Chỗ sáng nhất quanh mặt (phân vị 98) cho biết ảnh có thiếu sáng không, không phụ thuộc màu da
  const lum = [];
  for (let i = 0; i < px.length; i += 4 * 37) lum.push(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]);
  f.light = Math.min(1, lum.sort((a, b) => a - b)[Math.floor(lum.length * 0.98)] / 255 / 0.6);
  f.maskA = A;
  f.maskB = B;
}

function pixels(bmp, box, n) {
  const c = newCanvas(n, n);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(bmp, box.x, box.y, box.w, box.h, 0, 0, n, n);
  return x.getImageData(0, 0, n, n).data;
}

/* ---------- biến dạng ---------- */

export const WARPS = ['slim', 'jaw', 'chin', 'eyes', 'nose'];
export const hasWarp = (p) => WARPS.some((k) => p[k] !== 0);

/** Lưới FIELD × FIELD × 4: độ dời (theo 0..1 của ảnh) phải cộng vào điểm lấy mẫu. Về 0 trước khi tới mép khung. */
export function warpField(f, p) {
  const out = new Float32Array(FIELD * FIELD * 4);
  if (!hasWarp(p)) return out;
  const { fbox, fw, chin, ex, ey, o, pts, eyeW } = f;
  const amt = (k) => p[k] / 100;
  const half = (v, s) => {
    const a = f.side[s];
    let r = fw / 2;
    if (a.length) {
      if (v <= a[0][0]) r = a[0][1];
      else if (v >= a.at(-1)[0]) r = a.at(-1)[1];
      else { let i = 0; while (a[i + 1][0] < v) i++; const t = (v - a[i][0]) / (a[i + 1][0] - a[i][0] || 1); r = a[i][1] + (a[i + 1][1] - a[i][1]) * t; }
    }
    return Math.max(r, fw * 0.36); // không bó theo cằm nhọn: nền dưới hàm sẽ bị gãy khúc
  };
  const uv = uvOf(f);
  const eyes = SIDES.map((s, i) => ({ c: uv(lerp(pts[s.up[0]], pts[s.up[8]], 0.5)), r: Math.max(eyeW[i], 0.6 * Math.max(...eyeW)) }));
  const nose = uv(lerp(pts[129], pts[358], 0.5));
  const bump = (a) => (a < 1 ? (1 - a) * (1 - a) : 0);
  for (let j = 0; j < FIELD; j++) {
    for (let i = 0; i < FIELD; i++) {
      const X = fbox.x + ((i + 0.5) / FIELD) * fbox.w - o[0];
      const Y = fbox.y + ((j + 0.5) / FIELD) * fbox.h - o[1];
      const u = X * ex[0] + Y * ex[1];
      const v = X * ey[0] + Y * ey[1];
      let du = 0;
      let dv = 0;
      if (p.slim || p.jaw) {
        const s = u < 0 ? 0 : 1;
        const hw = half(v, s);
        const r = Math.abs(u) / hw;
        const across = r < 1 ? r * r * (3 - 2 * r) : 1 - step(1, 2.4, r);
        const end = 1 - step(chin, chin * 1.7, v);
        du += (s ? 1 : -1) * hw * across * end * (0.08 * amt('slim') * step(-0.15 * chin, 0.45 * chin, v) + 0.09 * amt('jaw') * step(0.35 * chin, 0.8 * chin, v));
      }
      if (p.chin) dv += 0.07 * chin * amt('chin') * bump((u / (0.45 * fw)) ** 2 + ((v - 1.05 * chin) / (0.38 * chin)) ** 2);
      if (p.nose) { const a = u - nose[0]; du += 0.24 * amt('nose') * a * bump((a / (0.24 * fw)) ** 2 + ((v - nose[1]) / (0.3 * chin)) ** 2); }
      if (p.eyes) for (const { c, r } of eyes) { const w = 0.2 * amt('eyes') * bump(((u - c[0]) ** 2 + (v - c[1]) ** 2) / (r * r)); du -= (u - c[0]) * w; dv -= (v - c[1]) * w; }
      const rim = step(0, 6, Math.min(i, j, FIELD - 1 - i, FIELD - 1 - j));
      const q = (j * FIELD + i) * 4;
      out[q] = ((du * ex[0] + dv * ey[0]) * rim) / f.W;
      out[q + 1] = ((du * ex[1] + dv * ey[1]) * rim) / f.H;
    }
  }
  return out;
}

/* ---------- chấm mụn ---------- */

/** Vá một đốm tròn (cx, cy, r) trong khối RGBA w × h: chép vùng da lân cận giống nhất rồi bù màu theo viền, nên giữ được vân da. */
export function healSpot(px, w, h, cx, cy, r) {
  const N = 48;
  const ring = Array.from({ length: N }, (_, i) => [Math.cos((i / N) * 2 * Math.PI) * r, Math.sin((i / N) * 2 * Math.PI) * r]);
  const get = (x, y, q) => px[(Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))) * 4 + q];
  const inside = (x, y) => x - r >= 0 && y - r >= 0 && x + r < w && y + r < h;
  let best = null;
  for (const d of [2.2, 2.8, 3.5]) {
    for (let a = 0; a < 16; a++) {
      const dx = Math.round(Math.cos((a / 16) * 2 * Math.PI) * r * d);
      const dy = Math.round(Math.sin((a / 16) * 2 * Math.PI) * r * d);
      if (!inside(cx + dx, cy + dy)) continue;
      let cost = 0;
      for (let q = 0; q < 3; q++) {
        let [s, ss, m, mm] = [0, 0, 0, 0];
        for (const [x, y] of ring) { const e = get(cx + x, cy + y, q) - get(cx + dx + x, cy + dy + y, q); s += e; ss += e * e; }
        for (let y = -r; y <= r; y += Math.max(1, r / 6)) for (let x = -r; x <= r; x += Math.max(1, r / 6)) { const e = get(cx + dx + x, cy + dy + y, q); m += e; mm += e * e; }
        cost += ss / N + 0.5 * (s / N) ** 2 + (mm / 169 - (m / 169) ** 2); // viền khớp, và vùng chép phải phẳng
      }
      if (!best || cost < best.cost) best = { cost, dx, dy };
    }
  }
  if (!best) return;
  const { dx, dy } = best;
  const diff = ring.map(([x, y]) => [0, 1, 2].map((q) => get(cx + x, cy + y, q) - get(cx + dx + x, cy + dy + y, q)));
  const src = px.slice();
  const R = Math.ceil(r);
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y) / r;
      const X = Math.round(cx) + x;
      const Y = Math.round(cy) + y;
      if (d >= 1 || X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const add = [0, 0, 0];
      let total = 0;
      ring.forEach(([a, b], i) => { const g = 1 / ((x - a) ** 2 + (y - b) ** 2 + 0.5); total += g; for (let q = 0; q < 3; q++) add[q] += diff[i][q] * g; });
      const mix = 1 - step(0.75, 1, d);
      const o = (Y * w + X) * 4;
      const from = (Math.min(h - 1, Math.max(0, Y + dy)) * w + Math.min(w - 1, Math.max(0, X + dx))) * 4;
      for (let q = 0; q < 3; q++) px[o + q] = Math.min(255, Math.max(0, Math.round(src[o + q] + (src[from + q] + add[q] / total - src[o + q]) * mix)));
    }
  }
}

/* ---------- chạy ở luồng riêng ---------- */

let worker = null;
let calls = 0;

/** Như findFaces nhưng không làm đứng trang. bmp bị chuyển đi (không dùng lại được). */
export function findFacesInWorker(bmp) {
  return new Promise((resolve, reject) => {
    worker ||= new Worker('/modules/photo_studio/faceWorker.js');
    const w = worker;
    const id = ++calls;
    const done = (fn, v) => { w.removeEventListener('message', got); w.removeEventListener('error', bad); fn(v); };
    const got = ({ data }) => { if (data.id === id) { if (data.error) done(reject, new Error(data.error)); else done(resolve, data.found); } };
    const bad = (e) => done(reject, new Error(e.message || 'worker lỗi'));
    w.addEventListener('message', got);
    w.addEventListener('error', bad);
    w.postMessage({ id, bmp }, [bmp]);
  });
}
/** Trả lại bộ nhớ của bộ nhận diện khi rời Photo Studio. */
export function stopFaceWorker() { worker?.terminate(); worker = null; }
