/**
 * Nút nổi dịch màn hình chạy hoàn toàn trên web (không cài gì):
 *  - chia sẻ màn hình một lần (getDisplayMedia) để trang chụp được mọi ứng dụng;
 *  - nút tròn 文 nằm trong cửa sổ Picture-in-Picture (Document PiP, Chrome/Edge ≥ 116), luôn nổi trên cùng;
 *  - bấm nút → chụp khung hình → cửa sổ nổi phóng to, ảnh tối mờ → kéo chọn vùng → bản dịch giữ định dạng.
 * Đóng tab ZEROXAI (hoặc dừng chia sẻ) là nút nổi tắt theo.
 */
import { copyRich, esc, paraColors, paraCss, paraHtml, richHtml } from './format.js';

const API = '/api/screen-translator';
const LANGS = { vi: 'Tiếng Việt', en: 'English', zh: '中文', ja: '日本語', ko: '한국어', fr: 'Français', de: 'Deutsch', es: 'Español', th: 'ไทย' };
const STAGES = { CREATED: 'Đang chuẩn bị…', PREPROCESSING: 'Đang xử lý ảnh…', OCR_PROCESSING: 'Đang đọc chữ…', LANGUAGE_DETECTION: 'Đang nhận diện ngôn ngữ…', TRANSLATING: 'AI đang dịch…', RESULT_MAPPING: 'Đang ghép kết quả…' };
const FAB = { w: 230, h: 96 };

const CSS = `
*{box-sizing:border-box}html,body{margin:0;height:100%;font:13px/1.45 'Segoe UI',Arial,sans-serif;color:#111827;background:#fff;overflow:hidden}
.idle{display:flex;align-items:center;gap:10px;padding:12px;height:100%}
.fab{width:60px;height:60px;border-radius:50%;border:0;background:#111827;color:#fff;font-size:26px;font-weight:700;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.25);flex:none}
.fab:hover{background:#1f2937}
select{font:inherit;padding:4px 6px;border:1px solid #d1d5db;border-radius:6px;background:#fff}
.hint{color:#6b7280;font-size:11.5px}
.sel{position:fixed;inset:0;background:#000;cursor:crosshair}
.sel canvas{position:absolute;inset:0;width:100%;height:100%}
.tip{position:fixed;top:10px;left:50%;transform:translateX(-50%);background:rgba(17,24,39,.9);color:#fff;padding:6px 12px;border-radius:8px;font-size:12.5px;pointer-events:none}
.card{display:flex;flex-direction:column;height:100%}
.hd{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid #e5e7eb}
.hd b{font-weight:600}
.bd{flex:1;overflow:auto;padding:12px 14px;line-height:1.5}
.bd p{margin:0 0 .6em}
.ft{display:flex;gap:6px;flex-wrap:wrap;padding:8px 12px;border-top:1px solid #e5e7eb;align-items:center}
.btn{border:0;border-radius:6px;padding:6px 10px;font:inherit;font-size:12.5px;cursor:pointer;background:#f3f4f6;color:#111827}
.btn.pri{background:#111827;color:#fff}.btn:disabled{opacity:.5;cursor:default}
.muted{color:#6b7280;font-size:12px}.err{color:#b91c1c}.warn{color:#9a3412;font-size:12px;margin-top:8px}
.spin{width:14px;height:14px;border:2px solid #d1d5db;border-top-color:#2563eb;border-radius:50%;animation:s .8s linear infinite;display:inline-block;vertical-align:-2px;margin-right:8px}
@keyframes s{to{transform:rotate(360deg)}}
`;

export const webFab = {
  supported: () => !!(window.documentPictureInPicture && navigator.mediaDevices?.getDisplayMedia),
  active: () => !!window.__stFab,

  needsPip: () => !!window.__stFab && !window.__stFab.pip,

  /** Gọi từ một cú bấm của người dùng. onState('on'|'off'|'need-pip') báo trạng thái cho trang. */
  async start({ target = 'vi', onState = () => {} } = {}) {
    if (window.__stFab) return window.__stFab.pip ? undefined : webFab.openPip();
    if (!webFab.supported()) throw new Error('Trình duyệt này chưa hỗ trợ nút nổi. Dùng Chrome hoặc Edge bản mới.');
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'monitor', frameRate: 5, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false, selfBrowserSurface: 'include', surfaceSwitching: 'include', monitorTypeSurfaces: 'include' });
    } catch {
      throw new Error('Cần cho phép chia sẻ màn hình (chọn "Toàn bộ màn hình") để nút nổi chụp được mọi cửa sổ.');
    }
    const st = { pip: null, target, stream, token: null, frame: null, last: null, onState, job: 0 };
    window.__stFab = st;
    stream.getVideoTracks()[0].addEventListener('ended', () => stop(st));
    token(st).then((t) => fetch(`${API}/warm`, { method: 'POST', headers: { 'X-ST-Token': t } })).catch(() => {});
    try {
      await webFab.openPip();
    } catch {
      onState('need-pip'); // chọn màn hình quá lâu nên trình duyệt đòi thêm một cú bấm để mở cửa sổ nổi
    }
  },

  async openPip() {
    const st = window.__stFab;
    if (!st || st.pip) return;
    const pip = await documentPictureInPicture.requestWindow({ width: FAB.w, height: FAB.h });
    st.pip = pip;
    const style = pip.document.createElement('style');
    style.textContent = CSS;
    pip.document.head.appendChild(style);
    pip.document.title = 'ZEROXAI dịch màn hình';
    pip.addEventListener('pagehide', () => stop(st));
    drawIdle(st);
    st.onState('on');
  },

  stop() { if (window.__stFab) stop(window.__stFab); },
};

function stop(st) {
  if (window.__stFab !== st) return;
  window.__stFab = null;
  st.stream?.getTracks().forEach((t) => t.stop());
  try { st.pip?.close(); } catch { /* đã đóng */ }
  st.onState('off');
}

async function token(st) {
  if (st.token) return st.token;
  const p = await (await fetch(`${API}/pair`, { method: 'POST' })).json();
  if (!p.token) throw new Error(p.error || 'Không kết nối được ZEROXAI');
  st.token = p.token;
  return p.token;
}

async function call(st, path, opts = {}) {
  const r = await fetch(`${API}${path}`, { ...opts, headers: { ...(opts.headers || {}), 'X-ST-Token': await token(st) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.ok === false) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}

function resize(st, w, h, center = false) {
  try {
    st.pip.resizeTo(w, h);
    if (center) st.pip.moveTo?.(Math.max(0, (screen.availWidth - w) / 2), Math.max(0, (screen.availHeight - h) / 2));
  } catch { /* trình duyệt giới hạn kích thước cửa sổ nổi */ }
}

function drawIdle(st) {
  const d = st.pip.document;
  resize(st, FAB.w, FAB.h);
  d.body.innerHTML = `<div class="idle"><button class="fab" id="go" title="Chụp vùng màn hình để dịch">文</button>
    <div><select id="tl">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === st.target ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <div class="hint" style="margin-top:4px">Bấm 文 để chọn vùng</div></div></div>`;
  d.getElementById('tl').onchange = (e) => { st.target = e.target.value; };
  d.getElementById('go').onclick = () => snap(st);
}

async function grab(st) {
  const track = st.stream.getVideoTracks()[0];
  if (window.ImageCapture) {
    try { return await new ImageCapture(track).grabFrame(); } catch { /* dùng video bên dưới */ }
  }
  const v = document.createElement('video');
  v.muted = true; v.srcObject = st.stream;
  await v.play();
  const bmp = await createImageBitmap(v);
  v.srcObject = null;
  return bmp;
}

async function snap(st) {
  const d = st.pip.document;
  d.body.innerHTML = '<div class="idle"><span class="spin"></span>Đang chụp…</div>';
  // Thu nhỏ cửa sổ nổi trước khi chụp để nó không che nội dung
  await new Promise((r) => setTimeout(r, 120));
  let frame;
  try { frame = await grab(st); } catch (e) { return drawCard(st, { error: `Không chụp được màn hình: ${e.message}` }); }
  st.frame = frame;
  // Phóng cửa sổ nổi gần bằng màn hình, hiện ảnh vừa chụp tối mờ để kéo chọn vùng
  const W = Math.round(screen.availWidth * 0.96), H = Math.round(screen.availHeight * 0.94);
  resize(st, W, H, true);
  d.body.innerHTML = '<div class="sel"><canvas id="cv"></canvas><div class="tip">Kéo chọn vùng chữ cần dịch · Esc để huỷ</div></div>';
  const cv = d.getElementById('cv');
  const ctx = cv.getContext('2d');
  let rect = null, a = null, k = 1, ox = 0, oy = 0;
  const layout = () => {
    const vw = st.pip.innerWidth, vh = st.pip.innerHeight;
    cv.width = vw; cv.height = vh;
    k = Math.min(vw / frame.width, vh / frame.height);
    ox = (vw - frame.width * k) / 2; oy = (vh - frame.height * k) / 2;
    paint();
  };
  const paint = () => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.globalAlpha = 0.45; ctx.drawImage(frame, ox, oy, frame.width * k, frame.height * k); ctx.globalAlpha = 1;
    if (rect && rect.w > 1 && rect.h > 1) {
      ctx.drawImage(frame, rect.x, rect.y, rect.w, rect.h, ox + rect.x * k, oy + rect.y * k, rect.w * k, rect.h * k);
      ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2;
      ctx.strokeRect(ox + rect.x * k, oy + rect.y * k, rect.w * k, rect.h * k);
      ctx.fillStyle = 'rgba(17,24,39,.85)'; ctx.font = '12px Segoe UI';
      const lab = `${Math.round(rect.w)} × ${Math.round(rect.h)}`;
      ctx.fillRect(ox + rect.x * k, oy + rect.y * k - 20, ctx.measureText(lab).width + 12, 18);
      ctx.fillStyle = '#fff'; ctx.fillText(lab, ox + rect.x * k + 6, oy + rect.y * k - 7);
    }
  };
  const toImg = (e) => ({ x: Math.min(Math.max(0, (e.clientX - ox) / k), frame.width), y: Math.min(Math.max(0, (e.clientY - oy) / k), frame.height) });
  st.pip.onresize = layout;
  layout();
  const done = () => { st.pip.onresize = null; d.onkeydown = null; };
  d.onkeydown = (e) => { if (e.key === 'Escape') { done(); drawIdle(st); } };
  cv.onpointerdown = (e) => { a = toImg(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => {
    if (!a) return;
    const b = toImg(e);
    rect = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
    paint();
  };
  cv.onpointerup = () => {
    if (!a) return;
    a = null;
    if (!rect || rect.w < 8 || rect.h < 8) { rect = null; paint(); return; }
    done();
    translate(st, rect);
  };
}

async function translate(st, rect) {
  const job = ++st.job;
  const c = document.createElement('canvas');
  c.width = Math.round(rect.w); c.height = Math.round(rect.h);
  c.getContext('2d').drawImage(st.frame, rect.x, rect.y, rect.w, rect.h, 0, 0, c.width, c.height);
  st.last = { rect, blob: await new Promise((r) => c.toBlob(r, 'image/png')) };
  run(st, job);
}

async function run(st, job) {
  const t0 = performance.now();
  drawCard(st, { loading: 'CREATED' });
  try {
    const fd = new FormData();
    fd.append('image', st.last.blob, 'image.png');
    fd.append('target', st.target);
    const { job: j0 } = await call(st, '/jobs', { method: 'POST', body: fd });
    for (;;) {
      await new Promise((r) => setTimeout(r, 500));
      if (job !== st.job || window.__stFab !== st) return;
      const { job: j } = await call(st, `/jobs/${j0.id}`);
      if (j.state === 'COMPLETED') { st.last.result = j.result; return drawCard(st, { result: j.result }); }
      if (['FAILED', 'CANCELLED', 'TIMEOUT'].includes(j.state)) return drawCard(st, { error: j.error || j.state });
      drawCard(st, { loading: j.state, secs: (performance.now() - t0) / 1000 });
    }
  } catch (e) {
    if (job === st.job) drawCard(st, { error: e.message });
  }
}

function drawCard(st, { loading, secs, result, error, original = false }) {
  const d = st.pip.document;
  if (!d.querySelector('.card') || !loading) resize(st, 480, 380);
  let body, foot;
  if (loading) {
    body = `<div><span class="spin"></span>${esc(STAGES[loading] || 'Đang xử lý…')}</div>${secs ? `<div class="muted" style="margin-top:6px">${secs.toFixed(0)} giây</div>` : ''}`;
    foot = '<button class="btn" data-a="back">Huỷ</button>';
  } else if (error) {
    body = `<div class="err">${esc(error)}</div>`;
    foot = `${st.last ? '<button class="btn pri" data-a="again">Thử lại</button>' : ''}<button class="btn" data-a="snap">Chụp vùng khác</button><button class="btn" data-a="back">Thu nhỏ</button>`;
  } else {
    const ps = result.paragraphs;
    body = ps.length ? ps.map((p) => `<p style="${paraCss(p, 11, 28)}${paraColors(p)}">${paraHtml(p, original)}</p>`).join('')
      : '<div class="muted">Không tìm thấy chữ trong vùng đã chọn.</div>';
    if (ps.length && result.warnings?.length) body += `<div class="warn">${result.warnings.map(esc).join('<br>')}</div>`;
    const has = ps.some((p) => p.translatedText);
    foot = `<button class="btn pri" data-a="copy" ${has ? '' : 'disabled'}>Chép bản dịch</button><button class="btn" data-a="copyo" ${ps.length ? '' : 'disabled'}>Chép gốc</button>
      <button class="btn" data-a="toggle" ${ps.length ? '' : 'disabled'}>${original ? 'Xem bản dịch' : 'Xem gốc'}</button>
      <button class="btn" data-a="snap">Chụp vùng khác</button><button class="btn" data-a="back">Thu nhỏ</button><span class="muted" id="ok"></span>`;
  }
  const src = result?.sourceLanguage ? (LANGS[result.sourceLanguage] || result.sourceLanguage) : 'Tự nhận diện';
  d.body.innerHTML = `<div class="card"><div class="hd"><b>${esc(src)} →</b>
      <select id="tl">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === st.target ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="bd">${body}</div><div class="ft">${foot}</div></div>`;
  d.getElementById('tl').onchange = (e) => { st.target = e.target.value; if (st.last) run(st, ++st.job); };
  d.querySelectorAll('[data-a]').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'back') { st.job++; drawIdle(st); }
      else if (a === 'snap') { st.job++; snap(st); }
      else if (a === 'again') run(st, ++st.job);
      else if (a === 'toggle') drawCard(st, { result, original: !original });
      else if (a === 'copy' || a === 'copyo') {
        const orig = a === 'copyo';
        const plain = result.paragraphs.map((p) => (orig || !p.translatedText ? p.text : p.translatedText)).join('\n\n');
        copyRich(plain, richHtml(result.paragraphs, orig), st.pip.navigator).then(() => {
          const ok = d.getElementById('ok'); if (ok) ok.textContent = '✓ Đã chép';
        }, () => { const ok = d.getElementById('ok'); if (ok) ok.textContent = 'Không chép được'; });
      }
    };
  });
}
