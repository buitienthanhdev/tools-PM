/* Photo Studio — công cụ AI chạy trên máy chủ (/api/image). Chỉ gửi ảnh khi người dùng bấm chạy;
   máy chủ xoá ảnh gửi lên và kết quả ngay sau khi trình duyệt nhận xong. */

export const AI_TOOLS = [
  { id: 'background', model: 'bg', name: 'Tách nền', hint: 'Giữ người hoặc vật chính, bỏ nền phía sau.' },
  { id: 'erase', model: 'erase', name: 'Xoá vật thể', hint: 'Tô lên vật cần xoá, AI vẽ bù phần nền.' },
  { id: 'denoise', model: 'denoise', name: 'Khử nhiễu', hint: 'Giảm hạt nhiễu ở ảnh chụp tối.' },
  { id: 'deblur', model: 'deblur', name: 'Khử nhoè', hint: 'Cứu ảnh nhoè do rung tay hoặc vật chuyển động.' },
  { id: 'enhance', model: 'enhance', name: 'Tăng chi tiết', hint: 'Làm rõ chi tiết, giữ nguyên kích thước ảnh.', maxPixels: 8_000_000 },
];
export const MAX_SEND_PIXELS = 32_000_000;
const MATTE_EDGE = 2048; // model tách nền chỉ nhìn ảnh 1024 px, gửi lớn hơn không nét thêm

const wait = (ms, signal) => new Promise((resolve, reject) => {
  const stop = () => { clearTimeout(t); reject(new DOMException('Đã huỷ', 'AbortError')); };
  const t = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
  if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true });
});

async function api(url, opt = {}) {
  let r;
  try { r = await fetch(url, { credentials: 'same-origin', ...opt }); } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Mất kết nối tới máy chủ. Hãy thử lại.');
  }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('Cần đăng nhập để dùng công cụ AI trên máy chủ.');
  if (!r.ok) throw new Error(d.error || `Máy chủ báo lỗi (HTTP ${r.status}).`);
  return d;
}
const post = (url, body, signal) => api(url, { method: 'POST', signal, ...(body instanceof FormData ? { body } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }) });

async function needModel(key, onProgress, signal) {
  for (let asked = false; ; asked = true) {
    const s = await api('/api/image/ai/models', { signal });
    if (!s.runtime_available) throw new Error('Máy chủ chưa cài bộ chạy AI ảnh.');
    const m = s.models[key];
    if (m?.available) return;
    if (asked && m?.status === 'error') throw new Error(m.error || 'Máy chủ không tải được model.');
    if (!asked) await post(`/api/image/ai/models/${key}`, null, signal);
    onProgress(null, `Máy chủ đang tải model lần đầu… ${Math.round(m?.progress || 0)}%`);
    await wait(1500, signal);
  }
}

/** Chạy một công cụ: gửi ảnh, theo dõi tiến độ, nhận kết quả, rồi bảo máy chủ xoá. Huỷ qua signal. */
export async function runTool(tool, image, mask, onProgress, signal) {
  const def = AI_TOOLS.find((t) => t.id === tool);
  let upload;
  let job;
  try {
    onProgress(null, 'Đang chuẩn bị…');
    await needModel(def.model, onProgress, signal);
    onProgress(null, 'Đang gửi ảnh…');
    const f = new FormData();
    f.append('image', image, image.type === 'image/png' ? 'a.png' : 'a.jpg');
    upload = (await post('/api/image/upload', f, signal)).job_id;
    const g = new FormData();
    g.append('job_id', upload);
    g.append('temporary', '1');
    if (mask) g.append('mask', mask, 'm.png');
    job = (await post(`/api/image/ai/${tool}`, g, signal)).job_id;
    for (;;) {
      await wait(500, signal);
      const s = await api(`/api/job/${job}`, { signal });
      if (s.status === 'failed') throw new Error(s.message || 'Máy chủ không xử lý được ảnh.');
      if (s.status === 'cancelled') throw new DOMException('Đã huỷ', 'AbortError');
      if (s.status === 'completed') {
        onProgress(100, 'Đang nhận kết quả…');
        const r = await fetch(s.result.enhanced_path, { credentials: 'same-origin', signal });
        const blob = await r.blob();
        if (!r.ok || !blob.type.startsWith('image/')) throw new Error('Không nhận được kết quả từ máy chủ.');
        return blob;
      }
      onProgress(s.progress > 5 ? s.progress : null, /chờ/i.test(s.message || '') ? s.message : 'Máy chủ đang xử lý…');
    }
  } finally {
    if (upload || job) post('/api/image/discard', { upload_id: upload, job_id: job }).catch(() => {}); // máy chủ vẫn tự dọn theo hạn nếu lệnh này không tới
  }
}

const blobOf = (c, type, q) => new Promise((resolve, reject) => { c.toBlob((b) => { c.width = c.height = 0; if (b) resolve(b); else reject(new Error('Thiết bị không đủ bộ nhớ để gửi ảnh này.')); }, type, q); });
function canvasOf(data) {
  const c = document.createElement('canvas');
  c.width = data.width;
  c.height = data.height;
  c.getContext('2d', { willReadFrequently: true }).putImageData(data, 0, 0);
  return c;
}

/** Chuẩn bị ảnh gửi đi cho công cụ xử lý cả ảnh. */
export async function wholeImage(engine, doc, tool) {
  const { w, h } = engine.src;
  let c = canvasOf(engine.readSource(doc, 0, 0, w, h));
  if (tool === 'background') {
    const k = Math.min(1, MATTE_EDGE / Math.max(w, h));
    const s = document.createElement('canvas');
    s.width = Math.max(1, Math.round(w * k));
    s.height = Math.max(1, Math.round(h * k));
    const x = s.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(c, 0, 0, s.width, s.height);
    c.width = c.height = 0;
    c = s;
  }
  return w * h > 8_000_000 || tool === 'background' ? blobOf(c, 'image/jpeg', 0.97) : blobOf(c, 'image/png'); // ảnh lớn gửi JPEG để dưới giới hạn 50 MB
}

/** strokes: [{ pts: [[x, y], …] (pixel ảnh gốc), r }]. Chỉ gửi phần ảnh quanh vùng tô: nét hơn vì model làm việc ở 512 px. */
export async function eraseJob(engine, doc, strokes) {
  const { w: W, h: H } = engine.src;
  let [x0, y0, x1, y1] = [W, H, 0, 0];
  for (const s of strokes) for (const [x, y] of s.pts) { x0 = Math.min(x0, x - s.r); y0 = Math.min(y0, y - s.r); x1 = Math.max(x1, x + s.r); y1 = Math.max(y1, y + s.r); }
  const side = Math.round(Math.max(512, 2.4 * Math.max(x1 - x0, y1 - y0)));
  const w = Math.min(W, side);
  const h = Math.min(H, side);
  const x = Math.round(Math.min(W - w, Math.max(0, (x0 + x1 - w) / 2)));
  const y = Math.round(Math.min(H - h, Math.max(0, (y0 + y1 - h) / 2)));
  const before = engine.readSource(doc, x, y, w, h);
  const m = document.createElement('canvas');
  m.width = w;
  m.height = h;
  const c = m.getContext('2d');
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#fff';
  c.lineCap = c.lineJoin = 'round';
  for (const s of strokes) {
    c.lineWidth = s.r * 2;
    c.beginPath();
    s.pts.forEach(([px, py]) => c.lineTo(px - x, py - y));
    if (s.pts.length === 1) c.lineTo(s.pts[0][0] - x + 0.01, s.pts[0][1] - y);
    c.stroke();
  }
  return { image: await blobOf(canvasOf(before), 'image/png'), mask: await blobOf(m, 'image/png'), before, box: [x / W, y / H, w / W, h / H] };
}

/** Chỉ giữ phần AI thật sự đã vẽ lại, để lớp này không che các lớp khác. */
export async function onlyChanged(blob, before) {
  const bmp = await createImageBitmap(blob);
  const { width: w, height: h } = before;
  if (bmp.width !== w || bmp.height !== h) throw new Error('Kết quả không khớp kích thước ảnh.');
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(bmp, 0, 0);
  bmp.close();
  const px = x.getImageData(0, 0, w, h);
  const a = px.data;
  const b = before.data;
  for (let i = 0; i < a.length; i += 4) if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2]) a[i + 3] = 0;
  x.putImageData(px, 0, 0);
  return blobOf(c, 'image/png');
}
