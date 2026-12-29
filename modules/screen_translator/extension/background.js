// ZEROXAI Screen Translator — service worker (MV3).
// Chụp tab, cắt đúng vùng, gửi tới máy chủ ZEROXAI (mặc định https://sonxit.io.vn, đổi được trong trang tuỳ chọn).
const DEFAULT_SERVER = 'https://sonxit.io.vn';
const server = async () => (await chrome.storage.sync.get('server')).server || DEFAULT_SERVER;

async function getToken(force = false) {
  const srv = await server();
  if (!force) {
    const { stToken, stTokenServer } = await chrome.storage.local.get(['stToken', 'stTokenServer']);
    if (stToken && stTokenServer === srv) return stToken;
  }
  const r = await fetch(`${srv}/api/screen-translator/pair`, { method: 'POST', credentials: 'include' });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.token) throw Object.assign(new Error(d.error || `Không ghép nối được ZEROXAI (HTTP ${r.status})`), { code: d.code || 'pair_failed' });
  await chrome.storage.local.set({ stToken: d.token, stTokenServer: srv });
  return d.token;
}

async function api(path, opts = {}, retry = true) {
  let r;
  const srv = await server();
  const tk = await getToken().catch((e) => { if (e.code) throw e; return null; }); // lỗi có mã (chưa đăng nhập…) báo đúng nguyên nhân
  try {
    if (!tk) throw new Error('offline');
    r = await fetch(`${srv}/api/screen-translator${path}`, { ...opts, credentials: 'include', headers: { ...(opts.headers || {}), 'X-ST-Token': tk } });
  } catch (e) {
    throw Object.assign(new Error(`Không kết nối được ZEROXAI (${srv}). Kiểm tra mạng hoặc đổi máy chủ trong tuỳ chọn tiện ích.`), { code: 'offline' });
  }
  if (r.status === 401 && retry) {
    await getToken(true);
    return api(path, opts, false);
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.ok === false) throw Object.assign(new Error(d.error || `HTTP ${r.status}`), { code: d.code || 'http_error' });
  return d;
}

async function cropVisible(tabId, windowId, rect, viewportW) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  const bmp = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const scale = bmp.width / viewportW; // = devicePixelRatio thực tế của ảnh chụp
  const sx = Math.max(0, Math.round(rect.x * scale));
  const sy = Math.max(0, Math.round(rect.y * scale));
  const sw = Math.min(bmp.width - sx, Math.round(rect.w * scale));
  const sh = Math.min(bmp.height - sy, Math.round(rect.h * scale));
  if (sw < 8 || sh < 8) throw Object.assign(new Error('Vùng chọn quá nhỏ.'), { code: 'bad_size' });
  const canvas = new OffscreenCanvas(sw, sh);
  canvas.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, sw, sh);
  bmp.close();
  return { blob: await canvas.convertToBlob({ type: 'image/png' }), scale };
}

// Trang đăng nhập của máy chủ đang chọn: đăng nhập web một lần, tiện ích dùng chung phiên đó
const openLogin = async () => chrome.tabs.create({ url: `${await server()}/login` });

const running = new Map(); // tabId -> jobId

async function translate(tab, msg, send) {
  const { blob, scale } = await cropVisible(tab.id, tab.windowId, msg.rect, msg.viewportW);
  send({ type: 'captured' });
  const fd = new FormData();
  fd.append('image', blob, 'region.png');
  if (msg.target) fd.append('target', msg.target);
  const { job } = await api('/jobs', { method: 'POST', body: fd });
  running.set(tab.id, job.id);
  const started = Date.now();
  let fails = 0;
  while (Date.now() - started < 200000) {
    await new Promise((r) => setTimeout(r, 700));
    let j;
    try { ({ job: j } = await api(`/jobs/${job.id}`)); fails = 0; } catch (e) {
      if (e.code === 'offline' && ++fails <= 4) continue; // mạng chập chờn: job vẫn chạy trên máy chủ
      throw e;
    }
    send({ type: 'state', state: j.state });
    if (j.state === 'COMPLETED') return { result: j.result, scale };
    if (['FAILED', 'CANCELLED', 'TIMEOUT'].includes(j.state)) throw Object.assign(new Error(j.error || j.state), { code: j.code || j.state.toLowerCase() });
  }
  throw Object.assign(new Error('Quá thời gian chờ kết quả.'), { code: 'timeout' });
}

async function inject(tab) {
  await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content.css'] }).catch(() => {});
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
  await chrome.tabs.sendMessage(tab.id, { type: 'start' });
}

chrome.action.onClicked.addListener((tab) => {
  inject(tab).catch((e) => console.warn('[ST] Không chạy được trên trang này:', e.message));
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'st') return;
  const tab = port.sender.tab;
  port.onMessage.addListener(async (msg) => {
    const send = (m) => { try { port.postMessage(m); } catch { /* cổng đã đóng */ } };
    if (msg.type === 'translate') {
      try {
        const out = await translate(tab, msg, send);
        send({ type: 'done', ...out });
      } catch (e) {
        send({ type: 'error', code: e.code || 'error', error: e.message });
      } finally {
        running.delete(tab.id);
      }
    } else if (msg.type === 'cancel') {
      const jid = running.get(tab.id);
      if (jid) api(`/jobs/${jid}/cancel`, { method: 'POST' }).catch(() => {});
    } else if (msg.type === 'login') {
      openLogin();
    } else if (msg.type === 'capabilities') {
      try { send({ type: 'capabilities', data: await api('/capabilities') }); } catch (e) { send({ type: 'capabilities', error: e.message, code: e.code }); }
    }
  });
});
