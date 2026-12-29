/* Photo Studio — dữ liệu chỉnh sửa (không phá huỷ) và toán hình học/đường cong. Không đụng DOM hay WebGL. */

export const DOC_VERSION = 4;

/* [khoá, nhãn, min, max, bước] — mọi giá trị mặc định là 0 = không đổi ảnh */
export const LIGHT = [
  ['exposure', 'Phơi sáng (EV)', -3, 3, 0.05],
  ['contrast', 'Tương phản', -100, 100, 1],
  ['highlights', 'Vùng sáng', -100, 100, 1],
  ['shadows', 'Vùng tối', -100, 100, 1],
];
export const COLOR = [
  ['temperature', 'Nhiệt độ màu', -100, 100, 1],
  ['tint', 'Sắc lục – hồng', -100, 100, 1],
  ['vibrance', 'Độ tươi', -100, 100, 1],
  ['saturation', 'Bão hoà', -100, 100, 1],
];
export const FX = [
  ['glow', 'Toả sáng', 0, 100, 1],
  ['vignette', 'Tối góc', 0, 100, 1],
  ['grain', 'Hạt phim', 0, 100, 1],
];
/* Làm đẹp khuôn mặt: mịn và sáng da đi theo mask, các mục còn lại biến dạng theo landmark */
export const SKIN = [
  ['smooth', 'Mịn da', 0, 100, 1],
  ['bright', 'Sáng da', 0, 100, 1],
];
export const SHAPE = [
  ['slim', 'Thon mặt', -100, 100, 1],
  ['jaw', 'Gọn hàm', -100, 100, 1],
  ['chin', 'Ngắn cằm', -100, 100, 1],
  ['eyes', 'Mắt to', -100, 100, 1],
  ['nose', 'Thon mũi', -100, 100, 1],
];
/* Trang điểm: [độ đậm, …, khoá màu]. Màu mặc định chỉ có tác dụng khi độ đậm > 0. */
export const MAKEUP = [
  ['lips', 'Son môi', 0, 100, 1, 'lipsC', '#c4666a'],
  ['blush', 'Má hồng', 0, 100, 1, 'blushC', '#e08f86'],
  ['shadow', 'Phấn mắt', 0, 100, 1, 'shadowC', '#d9977f'],
  ['liner', 'Kẻ mắt', 0, 100, 1, 'linerC', '#0c0a0b'],
  ['brow', 'Lông mày', 0, 100, 1, 'browC', '#3b2a22'],
];
export const BASE = [
  ['base', 'Kem nền (đều màu da)', 0, 100, 1],
  ['tone', 'Tông nền tối – sáng', -100, 100, 1],
];
export const MAKEUP_ALL = ['mk', 'Độ đậm toàn bộ', 0, 100, 1];
const FACE_ZERO = [...SKIN, ...SHAPE, ...MAKEUP, ...BASE].map(([k]) => k);
const SLIDERS = [...LIGHT, ...COLOR, ...FX];
export const BANDS = [
  ['Đỏ', 0], ['Cam', 30], ['Vàng', 60], ['Lục', 120], ['Lơ', 180], ['Lam', 240], ['Tím', 270], ['Hồng', 300],
];
export const CHANNELS = ['rgb', 'r', 'g', 'b'];

const straight = () => [[0, 0], [1, 1]];
const uid = () => Math.random().toString(36).slice(2, 10);

export function newLayer(name = 'Chỉnh màu') {
  const p = {};
  for (const [k] of SLIDERS) p[k] = 0;
  p.hsl = BANDS.map(() => [0, 0, 0]);
  p.curves = { rgb: straight(), r: straight(), g: straight(), b: straight() };
  return { id: uid(), type: 'adjust', name, on: true, opacity: 100, p };
}

export function newDoc() {
  return {
    v: DOC_VERSION,
    geom: { rot: 0, flipX: false, flipY: false, angle: 0, crop: { x: 0, y: 0, w: 1, h: 1 } },
    layers: [newLayer()],
    face: newFace(),
    ai: [], // lớp AI, dưới mọi chỉnh sửa khác: { id, tool, name, on, opacity, box: [x, y, w, h] theo 0..1 của ảnh gốc, bg }
    heals: [], // đốm đã xoá: { x, y theo 0..1 của ảnh gốc, r theo bề ngang ảnh gốc }
  };
}

/** p: chung cho mọi khuôn mặt; own[i]: những mục đặt riêng cho mặt thứ i (đếm từ trái sang). */
export const newFace = () => ({ p: { ...Object.fromEntries(FACE_ZERO.map((k) => [k, 0])), ...Object.fromEntries(MAKEUP.map((m) => [m[5], m[6]])), mk: 100 }, own: {} });
export const faceParams = (face, i) => ({ ...face.p, ...face.own[i] });
/** Có mục nào đang làm đổi khuôn mặt không. */
export const faceOn = (doc) => !!doc.face && [doc.face.p, ...Object.values(doc.face.own)].some((p) => FACE_ZERO.some((k) => p[k]));
/** Các lớp AI đang có tác dụng. */
export const activeAi = (doc) => (doc.ai || []).filter((l) => l.on && l.opacity > 0);
/** Sửa cho một mặt (i) hoặc cho tất cả (i = null, bỏ luôn giá trị riêng của mục đó). */
export function setFace(face, i, key, value) {
  if (i != null) { (face.own[i] ||= {})[key] = value; return; }
  face.p[key] = value;
  for (const own of Object.values(face.own)) delete own[key];
}

/** Dự án lưu từ phiên bản trước chưa có đủ tham số → thêm giá trị 0, ảnh không đổi. */
export function upgradeDoc(doc) {
  for (const l of doc.layers) if (l.p) l.p = { ...newLayer().p, ...l.p };
  doc.face = { p: { ...newFace().p, ...doc.face?.p }, own: doc.face?.own || {} };
  doc.heals ||= [];
  doc.ai ||= [];
  doc.v = DOC_VERSION;
  return doc;
}

/* Layer bộ lọc: { type: 'filter', filter: id, v, steps: [{ opacity, p }] }, mỗi ảnh có tối đa một. */
export const isFilter = (l) => l.type === 'filter';
export const newFilterLayer = (f) => ({ id: uid(), type: 'filter', filter: f.id, v: f.v, name: `Bộ lọc: ${f.name}`, on: true, opacity: 100, steps: JSON.parse(JSON.stringify(f.steps)) });
/** Thay layer bộ lọc đúng vị trí cũ; chưa có thì đặt trên cùng; null = bỏ bộ lọc. */
export function withFilter(layers, f) {
  const i = layers.findIndex(isFilter);
  const out = layers.filter((l) => !isFilter(l));
  if (f) out.splice(i < 0 ? out.length : i, 0, f);
  return out;
}
/** Các bước thật sự làm đổi ảnh, theo thứ tự áp dụng. */
export const activeSteps = (layers) => layers
  .flatMap((l) => (isFilter(l) ? l.steps.map((s) => ({ on: l.on, opacity: (s.opacity * l.opacity) / 100, p: s.p })) : l))
  .filter((l) => !isNeutral(l));

const isStraight = (c) => c.length === 2 && c[0][0] === 0 && c[0][1] === 0 && c[1][0] === 1 && c[1][1] === 1;
export const hasCurves = (p) => CHANNELS.some((k) => !isStraight(p.curves[k]));
export const hasHsl = (p) => p.hsl.some((b) => b.some((v) => v !== 0));
/** Layer không làm thay đổi ảnh → bỏ qua hẳn, ảnh ra trùng ảnh vào. */
export function isNeutral(layer) {
  const p = layer.p;
  return !layer.on || layer.opacity === 0
    || (SLIDERS.every(([k]) => p[k] === 0) && !hasHsl(p) && !hasCurves(p));
}

/** Nội suy bậc ba đơn điệu (Fritsch–Carlson): đường cong không vọt quá các điểm đã đặt. */
export function curveSampler(points) {
  const n = points.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  const m = points.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0];
    const t = (x - points[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * points[i][1] + (t3 - 2 * t2 + t) * h * m[i]
      + (3 * t2 - 2 * t3) * points[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

/** Bảng 256×RGBA (float): đường chung trước, rồi tới đường từng kênh. */
export function curveTable(curves) {
  const master = curveSampler(curves.rgb);
  const ch = ['r', 'g', 'b'].map((k) => curveSampler(curves[k]));
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const out = new Float32Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const x = clamp(master(i / 255));
    for (let c = 0; c < 3; c++) out[i * 4 + c] = clamp(ch[c](x));
    out[i * 4 + 3] = 1;
  }
  return out;
}

/* ---------- hình học ----------
   ảnh gốc → xoay 90° × rot → lật → nghiêng `angle` (tự phóng để không hở góc) → cắt */

export const frameSize = (src, geom) => (geom.rot % 2 ? { w: src.h, h: src.w } : { w: src.w, h: src.h });

/** Vùng cắt làm tròn theo pixel, để xuất ra đúng từng pixel gốc khi không nghiêng. */
export function cropPixels(src, geom) {
  const f = frameSize(src, geom);
  const x = Math.min(f.w - 1, Math.round(geom.crop.x * f.w));
  const y = Math.min(f.h - 1, Math.round(geom.crop.y * f.h));
  return { x, y, w: Math.max(1, Math.min(f.w - x, Math.round(geom.crop.w * f.w))), h: Math.max(1, Math.min(f.h - y, Math.round(geom.crop.h * f.h))) };
}

/** Ma trận 2×3 [a,b,c,d,e,f]: toạ độ ảnh ra (0..1) → toạ độ texture gốc (0..1). */
export function outToSource(src, geom) {
  const f = frameSize(src, geom);
  const c = cropPixels(src, geom);
  const a = (-geom.angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const as = Math.abs(sin);
  const s = Math.max(cos + (f.h / f.w) * as, cos + (f.w / f.h) * as);
  const map = (ox, oy) => {
    const qx = c.x + ox * c.w - f.w / 2;
    const qy = c.y + oy * c.h - f.h / 2;
    let x = (qx * cos - qy * sin) / s;
    let y = (qx * sin + qy * cos) / s;
    if (geom.flipX) x = -x;
    if (geom.flipY) y = -y;
    for (let i = 0; i < geom.rot; i++) [x, y] = [y, -x];
    return [x / src.w + 0.5, y / src.h + 0.5];
  };
  const o = map(0, 0);
  const u = map(1, 0);
  const v = map(0, 1);
  return [u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]];
}

/** Xoay phải 90° đúng như người dùng đang nhìn thấy, kể cả khi đã lật và đã cắt. */
export function rotateRight(g) {
  const { x, y, w, h } = g.crop;
  return { ...g, rot: (g.rot + 1) % 4, flipX: g.flipY, flipY: g.flipX, crop: { x: 1 - y - h, y: x, w: h, h: w } };
}
export function flip(g, axis) {
  const crop = { ...g.crop };
  if (axis === 'x') crop.x = 1 - crop.x - crop.w; else crop.y = 1 - crop.y - crop.h;
  return { ...g, angle: -g.angle || 0, crop, [axis === 'x' ? 'flipX' : 'flipY']: !g[axis === 'x' ? 'flipX' : 'flipY'] };
}
