/**
 * Khu Game (route /games). Trò đầu tiên: Cờ Caro online 2 người, quân đặt trên giao điểm (góc ô) của giấy kẻ ô.
 *   /games              → danh sách trò chơi
 *   /games?g=caro       → sảnh caro (tạo phòng, vào phòng, phòng đang mở)
 *   /games?room=MÃ      → phòng chơi (gửi link này cho bạn để mời; chơi với máy cũng là một phòng, máy giữ ghế còn lại)
 *   /games?g=arena|hall|profile → Caro World Cup: đấu trường, Bảng Vàng, hồ sơ kỳ thủ (arenaUI.js)
 * Máy chủ: /api/games/caro/* (modules/games/api.py), cập nhật bằng long-poll.
 */
import { pageHero, panelHead } from '../../components/pageHero.js';
import { arenaMethods, ARENA_CSS, arenaKey } from './arenaUI.js';

const API = '/api/games/caro';
const ASSET = '/modules/games/assets';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const RULES = {
  freestyle: ['Tự do', '5 quân liên tiếp trở lên là thắng.'],
  standard: ['Chuẩn (đúng 5)', 'Phải đúng 5 quân; 6 quân trở lên không tính.'],
  blocked: ['Chặn 2 đầu', '5 quân trở lên, nhưng bị đối phương chặn cả hai đầu thì không tính.'],
  renju: ['Renju', 'Bàn 15×15. X (đi trước) bị cấm 3-3, 4-4 và 6 quân; O thắng với 5 trở lên.'],
};
const OPENINGS = {
  free: ['Tự do', 'Đặt quân ở đâu cũng được.'],
  pro: ['Pro', 'Nước đầu ở tâm; X thứ hai cách tâm từ 3 giao điểm.'],
  longpro: ['Long Pro', 'Nước đầu ở tâm; X thứ hai cách tâm từ 4 giao điểm.'],
  swap: ['Swap', 'Người cầm X đặt 3 quân đầu, đối thủ chọn cầm X hay O.'],
};
const OPPONENTS = [['human', 'Người (online)'], ['easy', 'Máy · Dễ'], ['normal', 'Máy · Vừa'], ['hard', 'Máy · Khó']];
const TIMERS = { 0: 'Không giới hạn', 15: '15 giây', 30: '30 giây', 60: '60 giây', 120: '2 phút' };
const REASONS = { five: 'xếp đủ 5 quân', timeout: 'đối thủ hết giờ', resign: 'đối thủ đầu hàng', left: 'đối thủ rời phòng',
  draw: 'hai bên đồng ý hoà', full: 'bàn cờ đã kín' };

const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
};
const viewerId = () => {
  let v = ls.get('caro.viewer');
  if (!v) { v = Math.random().toString(36).slice(2, 12); ls.set('caro.viewer', v); }
  return v;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Giấy kẻ ô: lấy màu từ ảnh mẫu (nền trắng xanh nhạt, ô nhỏ xanh tím nhạt, đường đậm xanh đen mỗi 4 ô)
const PAPER = { bg: '#f1f6f8', minor: 'rgba(118,128,196,.55)', major: 'rgba(52,56,138,.85)', outside: 'rgba(120,130,170,.07)' };

const CSS = `
.gz-wrap{margin:0 auto;padding:0 0 40px;width:100%;box-sizing:border-box}
.gz-card{background:var(--bg-surface);border:1px solid var(--border-primary);border-radius:12px;padding:16px}
.gz-games{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px}
.gz-game{display:flex;gap:14px;align-items:center;cursor:pointer;transition:transform .15s,box-shadow .15s;text-align:left;font:inherit;color:inherit}
.gz-game:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(0,0,0,.12)}
.gz-game img{width:72px;height:72px;border-radius:16px;flex:none}
.gz-caro{cursor:default;align-items:flex-start;grid-column:span 2;max-width:560px}.gz-caro:hover{transform:none}
.gz-caro-act{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.gz-cupbtn{background:linear-gradient(135deg,#0d1a45,#1d3a8a)!important;color:#ffe58a!important;border-color:#f5c542!important}
@media(max-width:620px){.gz-caro{grid-column:auto}}
.gz-game b{font-size:16px}.gz-muted{color:var(--text-secondary);font-size:13px;line-height:1.5}
.gz-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(280px,1fr);gap:16px}
@media(max-width:1000px){.gz-grid{grid-template-columns:minmax(0,1fr)}}
.gz-field{margin:12px 0}.gz-field>label{display:block;font-size:12.5px;font-weight:600;color:var(--text-secondary);margin-bottom:6px;text-transform:uppercase;letter-spacing:.03em}
.gz-opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.gz-opt{border:1px solid var(--border-primary);border-radius:10px;padding:9px 11px;cursor:pointer;background:none;text-align:left;font:inherit;color:inherit}
.gz-opt.on{border-color:var(--accent-primary);box-shadow:0 0 0 2px var(--accent-tint)}
.gz-opt b{display:block;font-size:13.5px}.gz-opt span{font-size:12px;color:var(--text-secondary);line-height:1.4}
.gz-chips{display:flex;gap:6px;flex-wrap:wrap}
.gz-chip{border:1px solid var(--border-primary);border-radius:999px;padding:6px 12px;background:none;font:inherit;font-size:13px;cursor:pointer;color:inherit}
.gz-chip.on{background:var(--accent-primary);border-color:var(--accent-primary);color:#fff}
.gz-input{width:100%;padding:9px 11px;border:1px solid var(--border-primary);border-radius:8px;background:var(--bg-surface);color:inherit;font:inherit}
.gz-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.gz-err{color:var(--rose,#e11d48);font-size:13px;margin-top:8px;min-height:1em}
.gz-rooms{width:100%;border-collapse:collapse;font-size:13px}
.gz-rooms td,.gz-rooms th{padding:8px 6px;border-bottom:1px solid var(--border-primary);text-align:left}
.gz-rooms th{font-weight:600;color:var(--text-secondary);font-size:12px}
.gz-code{font-family:ui-monospace,Consolas,monospace;font-weight:700;letter-spacing:.08em}
.cr-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0 12px}
.cr-top h2{font-size:19px;margin:0}
.cr-tag{font-size:12px;border:1px solid var(--border-primary);border-radius:999px;padding:3px 10px;color:var(--text-secondary)}
.cr-main{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}
@media(max-width:980px){.cr-main{grid-template-columns:minmax(0,1fr)}}
.cr-boardwrap{position:relative;overflow:auto;width:fit-content;max-width:100%;margin:0 auto;max-height:calc(100vh - 150px);border-radius:6px;box-shadow:0 1px 2px rgba(0,0,0,.08),0 10px 30px rgba(30,40,90,.16);background:${PAPER.bg}}
.cr-boardwrap canvas{display:block;margin:0 auto;touch-action:manipulation;cursor:pointer}
.cr-zoom{position:sticky;left:8px;bottom:8px;display:inline-flex;gap:4px;margin-top:-44px;padding:0 0 8px 8px;z-index:2}
.cr-zoom button{width:32px;height:32px;border-radius:8px;border:1px solid rgba(52,56,138,.35);background:rgba(255,255,255,.9);font-size:17px;cursor:pointer;color:#34388a}
.cr-side{display:flex;flex-direction:column;gap:12px}
.cr-player{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border-primary);border-radius:10px;background:var(--bg-surface)}
.cr-player.turn{border-color:var(--accent-primary);box-shadow:0 0 0 2px var(--accent-tint)}
.cr-player img{width:30px;height:30px;object-fit:contain;flex:none}
.cr-player .nm{flex:1;min-width:0}.cr-player .nm b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cr-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#9ca3af;margin-right:5px}.cr-dot.on{background:#22c55e}
.cr-score{font-size:22px;font-weight:700;min-width:26px;text-align:right}
.cr-clock{font-family:ui-monospace,Consolas,monospace;font-size:13px;color:var(--text-secondary)}.cr-clock.low{color:var(--rose,#e11d48);font-weight:700}
.cr-status{font-size:15px;font-weight:600;line-height:1.45}
.cr-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cr-actions .btn{justify-content:center}
.cr-ask{border:1px dashed var(--accent-primary);border-radius:10px;padding:10px 12px;font-size:13.5px}
.cr-log{max-height:140px;overflow:auto;font-family:ui-monospace,Consolas,monospace;font-size:12px;color:var(--text-secondary);line-height:1.6}
`;

const IMGS = {};
function loadImages(onload) {
  for (const k of ['X', 'O']) {
    if (IMGS[k]) continue;
    const im = new Image();
    im.onload = onload;
    im.src = `${ASSET}/${k.toLowerCase()}.png`;
    IMGS[k] = im;
  }
}

// Mỗi quân lệch nhẹ góc/cỡ (cố định theo toạ độ) cho giống nét viết tay
const jitter = (x, y, k) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s) - 0.5;
};

export const gamesModule = {
  id: 'games',
  name: 'Khu Game',
  route: '/games',
  icon: '🎮',
  category: 'Giải trí & Game',
  description: 'Trò chơi trực tuyến: Cờ Caro online 2 người.',
  status: 'active',

  _s: null,

  render(el) {
    this.unmount();
    if (!document.getElementById('gz-css')) {
      const st = document.createElement('style');
      st.id = 'gz-css'; st.textContent = CSS + ARENA_CSS; document.head.appendChild(st);
    }
    this._s = { el, alive: true };
    this._route();
  },

  unmount() {
    const s = this._s;
    if (!s) return;
    s.alive = false;
    this._stopRoom();
    this._stopArena();
    if (s.lobbyTimer) clearInterval(s.lobbyTimer);
    this._s = null;
  },

  _go(search) {
    history.pushState({ route: '/games' }, '', `/games${search}`);
    this._route();
  },

  _route() {
    const s = this._s;
    if (!s) return;
    this._stopRoom();
    this._stopArena();
    if (s.lobbyTimer) { clearInterval(s.lobbyTimer); s.lobbyTimer = null; }
    window.scrollTo?.(0, 0);
    const q = new URLSearchParams(location.search);
    const room = (q.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const g = q.get('g');
    if (room) this._enterRoom(room);
    else if (g === 'caro') this._lobby();
    else if (g === 'arena') this._arena();
    else if (g === 'hall') this._hall();
    else if (g === 'profile') this._profilePage(q.get('id'));
    else this._hub();
  },

  // ── Danh sách trò chơi ─────────────────────────────────────
  _hub() {
    const s = this._s;
    s.el.innerHTML = `${pageHero(this, {
      title: 'Khu <span class="thin">Game</span>',
      sub: 'Chơi trực tuyến với bạn bè ngay trên trình duyệt, không cần cài đặt hay đăng nhập.',
      word: 'PLAY', meta: ['Online 2 người', 'Mời bằng link', 'Có khán giả', 'Giải đấu World Cup'],
    })}<div class="gz-wrap"><div class="gz-games">
      <div class="gz-card gz-game gz-caro">
        <img src="${ASSET}/caro-icon.png" alt="">
        <div><b>Cờ Caro</b><div class="gz-muted">Online 2 người hoặc chơi với máy (3 mức) trên giấy kẻ ô, và đấu trường World Cup loại trực tiếp lên ngôi Bảng Vàng.</div>
          <div class="gz-caro-act"><button class="btn btn-primary" data-g="caro">▶ Chơi ngay</button><button class="btn gz-cupbtn" data-g="arena">🏆 World Cup</button></div></div>
      </div>
    </div></div>`;
    s.el.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => this._go(`?g=${b.dataset.g}`); });
  },

  // ── Sảnh caro ──────────────────────────────────────────────
  _lobby() {
    const s = this._s;
    const o = s.opt ||= { vs: 'human', rule: 'freestyle', size: 19, opening: 'free', timer: 0, side: 'X', public: true };
    const ai = o.vs !== 'human';
    const opts = (key, map) => Object.entries(map).map(([k, [t, d]]) =>
      `<button class="gz-opt ${o[key] === k ? 'on' : ''}" data-k="${key}" data-v="${k}"><b>${t}</b><span>${d}</span></button>`).join('');
    const chips = (key, list) => list.map(([v, t]) =>
      `<button class="gz-chip ${String(o[key]) === String(v) ? 'on' : ''}" data-k="${key}" data-v="${v}">${t}</button>`).join('');
    s.el.innerHTML = `${pageHero(this, {
      title: 'Cờ <span class="thin">Caro</span>',
      sub: 'Đánh vào góc ô (giao điểm) như trên giấy kẻ ô. Tạo phòng rồi gửi link cho bạn, hoặc vào một phòng đang chờ.',
      word: 'X·O', meta: ['Online 2 người', 'Chơi với máy 3 mức', 'Xin đi lại · Cầu hoà', 'Tính điểm nhiều ván'],
    })}<div class="gz-wrap"><div class="gz-modes">
        <button class="gz-mode" data-mode="human"><i>👥</i><div><b>Đấu thường</b><span class="gz-muted">Tạo phòng, gửi link mời bạn</span></div></button>
        <button class="gz-mode" data-mode="ai"><i>🤖</i><div><b>Đấu với AI</b><span class="gz-muted">3 mức: Dễ · Vừa · Khó</span></div></button>
        <button class="gz-mode wcm" data-mode="arena"><i>🏆</i><div><b>Đấu trường World Cup</b><span>Tranh cúp · Bảng Vàng</span></div></button>
      </div><div class="gz-grid">
      <div class="gz-card" id="gzCreateCard">
        ${panelHead('01', 'Tạo phòng', ai ? 'chọn luật rồi đấu với máy' : 'chọn luật rồi mời bạn')}
        <div class="gz-field"><label>Đối thủ</label><div class="gz-chips">${chips('vs', OPPONENTS)}</div></div>
        <div class="gz-field"><label>Tên của bạn</label><input class="gz-input" id="gzName" maxlength="24" placeholder="Ví dụ: Minh" value="${esc(ls.get('caro.name', ''))}"></div>
        <div class="gz-field"><label>Luật thắng</label><div class="gz-opts">${opts('rule', RULES)}</div></div>
        <div class="gz-field"><label>Khai cuộc</label><div class="gz-opts">${opts('opening', OPENINGS)}</div></div>
        <div class="gz-field"><label>Bàn cờ</label><div class="gz-chips">${o.rule === 'renju'
          ? '<span class="gz-muted">Renju luôn dùng bàn 15×15</span>' : chips('size', [[15, '15×15'], [19, '19×19'], [25, '25×25']])}</div></div>
        <div class="gz-field"><label>Thời gian mỗi nước</label><div class="gz-chips">${chips('timer', Object.entries(TIMERS))}</div></div>
        <div class="gz-field"><label>Bạn cầm</label><div class="gz-chips">${chips('side', [['X', 'X (đi trước)'], ['O', 'O'], ['random', 'Ngẫu nhiên']])}</div></div>
        <div class="gz-field gz-row" ${ai ? 'style="display:none"' : ''}><label style="display:flex;gap:8px;align-items:center;text-transform:none;font-weight:400;font-size:13.5px;color:inherit;margin:0">
          <input type="checkbox" id="gzPublic" ${o.public ? 'checked' : ''}> Hiện phòng trong danh sách phòng đang mở</label></div>
        <button class="btn btn-primary" id="gzCreate">${ai ? 'Bắt đầu chơi với máy' : 'Tạo phòng'}</button>
        <div class="gz-err" id="gzErr"></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="gz-card">
          ${panelHead('02', 'Vào phòng', 'nhập mã bạn gửi')}
          <div class="gz-row" style="margin-top:10px"><input class="gz-input gz-code" id="gzCode" maxlength="5" placeholder="MÃ PHÒNG" style="flex:1;text-transform:uppercase">
          <button class="btn btn-secondary" id="gzJoin">Vào</button></div>
        </div>
        <div class="gz-card">
          ${panelHead('03', 'Phòng đang mở', 'tự làm mới')}
          <div id="gzRooms" class="gz-muted" style="margin-top:8px">Đang tải…</div>
        </div>
        <div class="gz-card gz-muted">
          <b style="color:var(--text-primary)">Cách chơi</b><br>
          Bấm vào giao điểm để đặt quân (trên điện thoại: chạm một lần để chọn, chạm lại để đặt). X luôn đi trước.
          Hết ván, bấm <b>Ván mới</b>: hai bên đổi màu để luân phiên đi trước. Phòng tự đóng sau 45 phút không ai chơi.
        </div>
      </div>
    </div></div>`;
    s.el.querySelectorAll('[data-mode]').forEach((b) => {
      b.onclick = () => {
        const m = b.dataset.mode;
        if (m === 'arena') return this._go('?g=arena');
        o.vs = m === 'ai' ? (o.vs !== 'human' ? o.vs : 'normal') : 'human';
        this._lobby();
        this._s.el.querySelector('#gzCreateCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });
    s.el.querySelectorAll('[data-k]').forEach((b) => {
      b.onclick = () => {
        const v = b.dataset.v;
        o[b.dataset.k] = /^\d+$/.test(v) ? Number(v) : v;
        o.public = s.el.querySelector('#gzPublic').checked;
        ls.set('caro.name', s.el.querySelector('#gzName').value.trim());
        this._lobby();
      };
    });
    const name = () => { const n = s.el.querySelector('#gzName').value.trim(); ls.set('caro.name', n); return n; };
    const err = (m) => { s.el.querySelector('#gzErr').textContent = m || ''; };
    s.el.querySelector('#gzCreate').onclick = async () => {
      err('');
      o.public = s.el.querySelector('#gzPublic').checked;
      try {
        const r = await this._post('/rooms', { ...o, ai: ai ? o.vs : null, name: name() || 'Người chơi 1' });
        ls.set(`caro.tok.${r.code}`, r.token);
        this._go(`?room=${r.code}`);
      } catch (e) { err(e.message); }
    };
    const join = () => {
      const c = s.el.querySelector('#gzCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length < 4) return err('Nhập mã phòng (5 ký tự).');
      name();
      this._go(`?room=${c}`);
    };
    s.el.querySelector('#gzJoin').onclick = join;
    s.el.querySelector('#gzCode').onkeydown = (e) => { if (e.key === 'Enter') join(); };
    const loadRooms = async () => {
      try {
        const r = await (await fetch(`${API}/rooms`)).json();
        const box = this._s?.el.querySelector('#gzRooms');
        if (!box) return;
        box.innerHTML = r.rooms?.length ? `<table class="gz-rooms"><tr><th>Mã</th><th>Chủ phòng</th><th>Luật</th><th></th></tr>${r.rooms.map((x) => `
          <tr><td class="gz-code">${x.code}</td><td>${esc(x.host)}</td>
          <td>${RULES[x.rule]?.[0] || x.rule} · ${x.size}×${x.size}${x.opening !== 'free' ? ` · ${OPENINGS[x.opening][0]}` : ''}${x.timer ? ` · ${x.timer}s` : ''}</td>
          <td><button class="btn btn-${x.status === 'waiting' ? 'primary' : 'secondary'}" data-room="${x.code}" style="padding:4px 12px">${x.status === 'waiting' ? 'Vào chơi' : 'Xem'}</button></td></tr>`).join('')}</table>`
          : 'Chưa có phòng nào đang mở. Hãy tạo phòng mới!';
        box.querySelectorAll('[data-room]').forEach((b) => { b.onclick = () => { name(); this._go(`?room=${b.dataset.room}`); }; });
      } catch { /* thử lại ở lượt sau */ }
    };
    loadRooms();
    s.lobbyTimer = setInterval(loadRooms, 5000);
  },

  async _post(path, body) {
    const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false) throw new Error(j.error || `Lỗi ${r.status}`);
    return j;
  },

  // ── Phòng chơi ─────────────────────────────────────────────
  async _enterRoom(code) {
    const s = this._s;
    s.el.innerHTML = '<div class="gz-wrap"><div class="gz-card gz-muted">Đang vào phòng…</div></div>';
    let j;
    try {
      j = await this._post(`/rooms/${code}/join`, { token: ls.get(`caro.tok.${code}`), name: ls.get('caro.name', '') });
    } catch (e) {
      if (this._s !== s) return;
      s.el.innerHTML = `<div class="gz-wrap"><div class="gz-card"><b>${esc(e.message)}</b>
        <div style="margin-top:12px"><button class="btn btn-primary" id="gzBack">Về sảnh Caro</button></div></div></div>`;
      s.el.querySelector('#gzBack').onclick = () => this._go('?g=caro');
      return;
    }
    if (this._s !== s) return;
    if (j.token) ls.set(`caro.tok.${code}`, j.token);
    const room = s.room = { code, token: j.token || ls.get(`caro.tok.${code}`) || '', state: null, v: -1, zoom: ls.get('caro.zoom', 1),
      hover: null, pick: null, msg: '', ctrl: new AbortController(), alive: true };
    this._drawRoomShell();
    loadImages(() => this._paint());
    this._poll(room);
    room.tick = setInterval(() => this._clock(), 250);
  },

  _stopRoom() {
    const room = this._s?.room;
    if (!room) return;
    room.alive = false;
    room.ctrl.abort();
    clearInterval(room.tick);
    room.ro?.disconnect();
    this._dropDocks();
    this._s.room = null;
  },

  async _poll(room) {
    while (room.alive) {
      try {
        const r = await fetch(`${API}/rooms/${room.code}?v=${room.v}`, {
          signal: room.ctrl.signal, headers: { 'X-Caro-Token': room.token, 'X-Caro-Viewer': viewerId(), 'X-Arena-Key': arenaKey() } });
        const j = await r.json();
        if (!room.alive) return;
        if (r.status === 404) { this._closed(j.error); return; }
        const changed = j.version !== room.v;
        if (changed) this._apply(room, j);
        else {
          room.state.remaining = j.remaining;
          if (!j.ai) this._rxAudience(room, j);  // khán giả rời ghế không đổi phiên bản phòng
        }
        room.recvAt = performance.now();
        if (!j.waited && !changed) await sleep(1500);
      } catch (e) {
        if (!room.alive) return;
        await sleep(2000);
      }
    }
  },

  _apply(room, st) {
    const prev = room.state;
    room.v = st.version;
    room.state = st;
    room.recvAt = performance.now();
    if (prev && st.moves.length > prev.moves.length && st.you && st.actor === st.you) this._beep(520);
    if (prev && prev.status !== 'finished' && st.status === 'finished') this._beep(st.winner && st.winner === st.you ? 880 : 300, 0.25);
    if (st.moves.length !== prev?.moves.length) room.pick = null;
    // World Cup: đánh xong (có người thắng) thì 10 giây sau kỳ thủ tự về đấu trường
    if (st.arena && st.you && st.status === 'finished' && st.winner && !room.exitAt) room.exitAt = performance.now() + 10000;
    if (!prev && !st.ai) this._rxMount(room);
    this._renderSide();
    this._paint();
    if (!st.ai) this._rxEvents(room, st);
  },

  _closed(msg) {
    const s = this._s;
    this._stopRoom();
    s.el.innerHTML = `<div class="gz-wrap"><div class="gz-card"><b>${esc(msg || 'Phòng đã đóng.')}</b>
      <div style="margin-top:12px"><button class="btn btn-primary" id="gzBack">Về sảnh Caro</button></div></div></div>`;
    s.el.querySelector('#gzBack').onclick = () => this._go('?g=caro');
  },

  ...arenaMethods,

  _beep(freq, dur = 0.08) {
    try {
      const ac = this._ac ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = freq; o.type = 'triangle';
      g.gain.setValueAtTime(0.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
    } catch { /* không có âm thanh */ }
  },

  _drawRoomShell() {
    const s = this._s, room = s.room;
    s.el.innerHTML = `<div class="gz-wrap">
      <div class="cr-top">
        <button class="btn btn-secondary" id="crBack" style="padding:5px 12px">← Sảnh</button>
        <h2>Phòng <span class="gz-code">${room.code}</span></h2>
        <span id="crTags" class="gz-row"></span>
        <span style="flex:1"></span>
        <button class="btn btn-secondary" id="crCopy" style="padding:5px 12px">Chép link mời</button>
      </div>
      <div class="cr-main">
        <div><div class="cr-boardwrap" id="crWrap"><canvas id="crCv"></canvas></div>
          <div class="cr-zoom"><button id="crZin" title="Phóng to">+</button><button id="crZout" title="Thu nhỏ">−</button><button id="crZfit" title="Vừa khung">⤢</button></div>
          <div id="crAud"></div></div>
        <div class="cr-sidecol"><div class="cr-side" id="crSide"></div><div id="crChat"></div></div>
      </div></div>`;
    s.el.querySelector('#crBack').onclick = () => this._go(room.state?.arena ? '?g=arena' : '?g=caro');
    s.el.querySelector('#crCopy').onclick = (e) => {
      navigator.clipboard?.writeText(`${location.origin}/games?room=${room.code}`).then(() => {
        e.target.textContent = 'Đã chép!'; setTimeout(() => { e.target.textContent = 'Chép link mời'; }, 1500);
      });
    };
    const zoom = (z) => { room.zoom = Math.max(0.6, Math.min(2.4, z)); ls.set('caro.zoom', room.zoom); this._paint(true); };
    s.el.querySelector('#crZin').onclick = () => zoom(room.zoom * 1.2);
    s.el.querySelector('#crZout').onclick = () => zoom(room.zoom / 1.2);
    s.el.querySelector('#crZfit').onclick = () => zoom(1);
    const cv = s.el.querySelector('#crCv');
    const at = (e) => {
      const g = room.geo; if (!g) return null;
      const r = cv.getBoundingClientRect();
      const x = Math.round((e.clientX - r.left - g.ox) / g.cell), y = Math.round((e.clientY - r.top - g.oy) / g.cell);
      return x >= 0 && y >= 0 && x < g.n && y < g.n ? [x, y] : null;
    };
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const p = at(e);
      if (String(p) !== String(room.hover)) { room.hover = p; this._paint(); }
    });
    cv.addEventListener('pointerleave', () => { room.hover = null; this._paint(); });
    cv.addEventListener('click', (e) => {
      const p = at(e);
      if (!p || !this._myTurn()) return;
      if (room.state.moves.some(([x, y]) => x === p[0] && y === p[1])) return;
      // điện thoại: chạm lần 1 để chọn, chạm lại đúng chỗ để đặt (tránh bấm nhầm)
      const touch = e.pointerType === 'touch' || (!e.pointerType && matchMedia('(pointer:coarse)').matches);
      if (touch && String(room.pick) !== String(p)) { room.pick = p; this._paint(); return; }
      this._move(p);
    });
    room.ro = new ResizeObserver(() => this._paint(true));
    room.ro.observe(s.el.querySelector('#crWrap').parentElement);
  },

  _myTurn() {
    const st = this._s?.room?.state;
    return !!(st && st.you && st.status === 'playing' && st.actor === st.you);
  },

  async _move([x, y]) {
    const room = this._s.room;
    room.pick = null;
    try {
      await this._post(`/rooms/${room.code}/move`, { token: room.token, x, y, n: room.state.moves.length });
      this._beep(660);
    } catch (e) { this._flash(e.message); }
  },

  async _act(action, extra = {}) {
    const room = this._s?.room;
    if (!room) return;
    try {
      const j = await this._post(`/rooms/${room.code}/action`, { token: room.token, action, ...extra });
      if (j.note) this._flash(j.note);
    } catch (e) { this._flash(e.message); }
  },

  _flash(msg) {
    const room = this._s?.room;
    if (!room) return;
    room.msg = msg;
    this._renderSide();
    clearTimeout(room.msgT);
    room.msgT = setTimeout(() => { if (room.alive) { room.msg = ''; this._renderSide(); } }, 4000);
  },

  _statusText(st) {
    const name = (c) => esc(st.players[c]?.name || c);
    if (st.status === 'waiting' && st.arena) {
      const left = `<b data-checkin>${Math.ceil(st.arena.checkin_left || 0)}</b> giây`;
      return st.you ? `Đang chờ đối thủ vào trận… còn ${left}. Quá hạn, kỳ thủ vắng mặt bị xử thua.` : `Đang chờ hai kỳ thủ vào trận (còn ${left}).`;
    }
    if (st.status === 'finished' && st.arena && (st.reason === 'noshow' || st.reason === 'coin')) {
      const w = name(st.winner);
      return st.reason === 'noshow' ? `${w} đi tiếp — đối thủ không vào trận.` : `Cả hai vắng mặt — bốc thăm: ${w} đi tiếp.`;
    }
    if (st.status === 'finished' && st.arena && !st.winner) return 'Hoà! Ván quyết định sẽ bắt đầu ngay, hai bên đổi màu…';
    if (st.status === 'waiting') return 'Đang chờ đối thủ vào phòng… Gửi link mời hoặc mã phòng cho bạn.';
    if (st.status === 'choose') return st.you === 'O' ? 'Khai cuộc Swap: chọn màu bạn muốn cầm.' : st.players.O?.bot ? 'Máy đang chọn màu…' : `Đang chờ ${name('O')} chọn màu…`;
    if (st.status === 'finished') {
      if (!st.winner) return `Hoà — ${REASONS[st.reason] || ''}.`;
      const why = st.reason === 'five' ? REASONS.five : REASONS[st.reason];
      if (st.you) return st.winner === st.you ? `🎉 Bạn thắng — ${why}!` : `Bạn thua — ${st.reason === 'five' ? `${name(st.winner)} xếp đủ 5 quân` : why.replace('đối thủ', 'bạn')}.`;
      return `${name(st.winner)} (${st.winner}) thắng — ${why}.`;
    }
    const swapNote = st.opening === 'swap' && st.moves.length < 3 ? ` (khai cuộc: đặt quân ${st.turn} thứ ${st.moves.length + 1}/3)` : '';
    if (st.you && st.actor === st.you) return `Tới lượt bạn${swapNote}.`;
    if (st.players[st.actor]?.bot) return 'Máy đang nghĩ…';
    if (st.you) return `Đang chờ ${name(st.actor)} đi…`;
    return `Lượt của ${name(st.actor)} (${st.turn}).`;
  },

  _renderSide() {
    const s = this._s, room = s?.room, st = room?.state;
    if (!st) return;
    const box = s.el.querySelector('#crSide');
    const ar = st.arena;
    s.el.querySelector('#crCopy').style.display = st.ai ? 'none' : '';
    s.el.querySelector('#crBack').textContent = ar ? '← Đấu trường' : '← Sảnh';
    s.el.querySelector('#crTags').innerHTML = [RULES[st.rule][0], `${st.size}×${st.size}`, st.opening !== 'free' && `Khai cuộc ${OPENINGS[st.opening][0]}`,
      st.timer && `${st.timer}s/nước`, st.spectators && `👁 ${st.spectators}`].filter(Boolean).map((t) => `<span class="cr-tag">${t}</span>`).join('');
    const player = (c) => {
      const p = st.players[c];
      return `<div class="cr-player ${st.status === 'playing' && st.actor === c ? 'turn' : ''} ${room.pray?.col === c && performance.now() < room.pray.until ? 'pray' : ''}" data-col="${c}">
        <img src="${ASSET}/${c.toLowerCase()}.png" alt="${c}">
        <div class="nm"><b>${p ? esc(p.name) : '<span class="gz-muted">Đang trống</span>'}${st.you === c ? ' <span class="gz-muted">(bạn)</span>' : ''}</b>
          <span class="gz-muted">${p ? (p.bot ? '🤖 Máy' : `<i class="cr-dot ${p.online ? 'on' : ''}"></i>${p.online ? 'Đang kết nối' : 'Mất kết nối'}`) : 'Chờ người vào'}</span>
          <span class="cr-clock" data-clock="${c}"></span></div>
        <div class="cr-score">${p ? p.score : ''}</div></div>`;
    };
    const pend = st.pending || {}, opp = st.you === 'X' ? 'O' : 'X';
    const asks = [];
    if (st.you && pend.undo === opp) asks.push(['undo', 'Đối thủ xin đi lại. Đồng ý?']);
    if (st.you && pend.draw === opp) asks.push(['draw', 'Đối thủ đề nghị hoà. Đồng ý?']);
    const waits = [];
    if (st.you && pend.undo === st.you) waits.push('Đã gửi lời xin đi lại…');
    if (st.you && pend.draw === st.you) waits.push('Đã đề nghị hoà…');
    const rem = pend.rematch || [];
    if (st.you && st.status === 'finished' && rem.length && !rem.includes(st.you)) asks.push(['rematch', 'Đối thủ muốn chơi ván mới.']);
    if (st.you && rem.includes(st.you)) waits.push('Đang chờ đối thủ đồng ý ván mới…');
    const playing = st.status === 'playing' || st.status === 'choose';
    let arenaEnd = '';
    if (ar && st.status === 'finished' && st.winner) {
      const won = st.you && st.winner === st.you;
      arenaEnd = `<div class="cr-result">${st.you ? (won ? `<b>${ar.final ? '🏆 BẠN LÀ NHÀ VÔ ĐỊCH!' : '🎉 CHIẾN THẮNG! Vào vòng trong'}</b>${ar.final ? 'Tên bạn đã được khắc vào Bảng Vàng.' : 'Về đấu trường để chờ đối thủ tiếp theo.'}`
        : `<b>Dừng bước ở ${esc(ar.round)}</b>Bạn đã chiến đấu hết mình! Ở lại xem ai sẽ lên ngôi nhé.`) : `<b>${esc(st.players[st.winner]?.name)} đi tiếp</b>`}
        <div style="margin-top:12px"><button class="btn btn-primary" data-arena>Về đấu trường</button></div>
        ${room.exitAt ? '<div class="gz-muted" style="margin-top:8px">Tự về đấu trường sau <strong data-exit>10</strong> giây</div>' : ''}</div>`;
    }
    box.innerHTML = `${ar ? `<div class="cr-arena">🏆 World Cup #${ar.edition} · ${esc(ar.round)}</div>${ar.note ? `<div class="gz-muted">${esc(ar.note)}</div>` : ''}` : ''}
      ${player('X')}${player('O')}${arenaEnd}
      <div class="gz-card"><div class="gz-muted" style="margin-bottom:4px">Ván ${st.game_no}${ar && st.game_no > 1 ? ' (ván quyết định)' : ''}</div><div class="cr-status">${this._statusText(st)}</div>
        ${room.msg ? `<div class="gz-err">${esc(room.msg)}</div>` : ''}
        ${waits.map((w) => `<div class="gz-muted" style="margin-top:6px">${w}</div>`).join('')}</div>
      ${st.status === 'choose' && st.you === 'O' ? `<div class="cr-ask">Bạn muốn cầm màu nào? (O đi nước tiếp theo)
        <div class="cr-actions" style="margin-top:8px"><button class="btn btn-primary" data-pick="X">Cầm X</button><button class="btn btn-secondary" data-pick="O">Cầm O</button></div></div>` : ''}
      ${asks.map(([k, t]) => `<div class="cr-ask">${t}<div class="cr-actions" style="margin-top:8px">
        <button class="btn btn-primary" data-reply="${k}" data-ok="1">Đồng ý</button><button class="btn btn-secondary" data-reply="${k}">Từ chối</button></div></div>`).join('')}
      ${ar ? (st.you && playing ? '<button class="btn btn-secondary" data-a="resign">🏳 Bỏ cuộc</button>' : '')
        + (st.you ? '' : '<div class="gz-card gz-muted">Bạn đang xem trực tiếp trận đấu World Cup.</div>')
        + (arenaEnd ? '' : '<button class="btn btn-secondary" data-arena>Về đấu trường</button>')
    : st.you ? `<div class="cr-actions">
        <button class="btn btn-secondary" data-a="undo" ${st.status !== 'playing' || !st.moves.length || pend.undo ? 'disabled' : ''}>↶ ${st.ai ? 'Đi lại' : 'Xin đi lại'}</button>
        <button class="btn btn-secondary" data-a="draw" ${st.status !== 'playing' || !st.moves.length || pend.draw ? 'disabled' : ''}>🤝 Cầu hoà</button>
        <button class="btn btn-secondary" data-a="resign" ${!playing || !st.players[opp] ? 'disabled' : ''}>🏳 Đầu hàng</button>
        <button class="btn btn-primary" data-a="rematch" ${st.status !== 'finished' || rem.includes(st.you) ? 'disabled' : ''}>Ván mới</button>
      </div>
      <div class="gz-row"><input class="gz-input" id="crName" maxlength="24" value="${esc(st.players[st.you]?.name)}" style="flex:1">
        <button class="btn btn-secondary" id="crRename" style="padding:6px 12px">Đổi tên</button></div>
      <button class="btn btn-secondary" data-a="leave">Rời phòng</button>`
    : '<div class="gz-card gz-muted">Bạn đang xem ván đấu (phòng đã đủ 2 người).</div>'}
      <div class="gz-card"><div class="gz-muted" style="margin-bottom:6px">Nước đi (${st.moves.length})</div>
        <div class="cr-log">${st.moves.map(([x, y], i) => `${i + 1}.${i % 2 ? 'O' : 'X'} ${String.fromCharCode(65 + (x % 26))}${y + 1}`).join('  ') || '—'}</div></div>`;
    box.querySelectorAll('[data-a]').forEach((b) => {
      b.onclick = async () => {
        const a = b.dataset.a;
        if (a === 'resign' && !confirm(ar ? 'Bỏ cuộc sẽ bị loại khỏi giải. Chắc chắn?' : 'Đầu hàng ván này?')) return;
        if (a === 'leave') {
          if (!st.ai && st.status === 'playing' && st.moves.length && !confirm('Rời phòng khi đang chơi sẽ bị tính thua. Rời phòng?')) return;
          await this._act('leave');
          ls.set(`caro.tok.${room.code}`, null);
          this._go('?g=caro');
          return;
        }
        this._act(a);
      };
    });
    box.querySelectorAll('[data-reply]').forEach((b) => {
      b.onclick = () => (b.dataset.reply === 'rematch' ? this._act(b.dataset.ok ? 'rematch' : 'rematch_decline')
        : this._act(`${b.dataset.reply}_reply`, { accept: !!b.dataset.ok }));
    });
    box.querySelectorAll('[data-arena]').forEach((b) => { b.onclick = () => this._go('?g=arena'); });
    box.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => this._act('swap_choice', { pick: b.dataset.pick }); });
    const rn = box.querySelector('#crRename');
    if (rn) {
      rn.onclick = () => {
        const n = box.querySelector('#crName').value.trim();
        if (n) { ls.set('caro.name', n); this._act('rename', { name: n }); }
      };
    }
    this._clock();
  },

  _clock() {
    const room = this._s?.room, st = room?.state;
    if (!st) return;
    const left = st.remaining == null ? null : Math.max(0, st.remaining - (performance.now() - room.recvAt) / 1000);
    this._s.el.querySelectorAll('[data-clock]').forEach((c) => {
      const mine = left != null && st.status === 'playing' && st.actor === c.dataset.clock;
      c.textContent = mine ? ` · ⏱ ${Math.ceil(left)}s` : '';
      c.classList.toggle('low', mine && left <= 5);
    });
    const ck = this._s.el.querySelector('[data-checkin]');
    if (ck && st.arena) ck.textContent = Math.max(0, Math.ceil((st.arena.checkin_left || 0) - (performance.now() - room.recvAt) / 1000));
    if (room.exitAt) {
      const n = Math.max(0, Math.ceil((room.exitAt - performance.now()) / 1000));
      const ex = this._s.el.querySelector('[data-exit]');
      if (ex) ex.textContent = n;
      if (n <= 0) { room.exitAt = 0; this._go('?g=arena'); }
    }
  },

  // ── Vẽ bàn cờ giấy kẻ ô ────────────────────────────────────
  _paint(resize = false) {
    const s = this._s, room = s?.room, st = room?.state;
    if (!st) return;
    const wrap = s.el.querySelector('#crWrap'), cv = s.el.querySelector('#crCv');
    if (!wrap || !cv) return;
    const n = st.size, pad = 1.2;
    if (resize || !room.geo || room.geo.n !== n) {
      const avail = Math.min(wrap.parentElement.clientWidth, Math.max(320, window.innerHeight - 170));
      const base = Math.max(20, Math.min(46, Math.floor(avail / (n - 1 + 2 * pad))));
      const cell = Math.round(base * room.zoom);
      const px = Math.round(cell * (n - 1 + 2 * pad));
      room.geo = { n, cell, ox: Math.round(cell * pad), oy: Math.round(cell * pad), w: px, h: px };
      const dpr = window.devicePixelRatio || 1;
      cv.width = px * dpr; cv.height = px * dpr;
      cv.style.width = `${px}px`; cv.style.height = `${px}px`;
      room.dpr = dpr;
    }
    const { cell, ox, oy, w, h } = room.geo;
    const ctx = cv.getContext('2d');
    ctx.setTransform(room.dpr, 0, 0, room.dpr, 0, 0);
    ctx.fillStyle = PAPER.bg; ctx.fillRect(0, 0, w, h);
    // vùng ngoài bàn cờ hơi mờ
    ctx.fillStyle = PAPER.outside;
    ctx.fillRect(0, 0, w, oy - cell * 0.5); ctx.fillRect(0, oy + (n - 1) * cell + cell * 0.5, w, h);
    ctx.fillRect(0, 0, ox - cell * 0.5, h); ctx.fillRect(ox + (n - 1) * cell + cell * 0.5, 0, w, h);
    // ô nhỏ trên cả tờ giấy, đường đậm mỗi 4 ô (như giấy mẫu)
    const first = (o) => o - Math.floor(o / cell) * cell;
    const drawLines = (major) => {
      ctx.beginPath();
      ctx.strokeStyle = major ? PAPER.major : PAPER.minor;
      ctx.lineWidth = major ? 1.6 : 0.9;
      for (let x = first(ox); x <= w; x += cell) {
        const i = Math.round((x - ox) / cell);
        if ((((i % 4) + 4) % 4 === 0) === major) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, h); }
      }
      for (let y = first(oy); y <= h; y += cell) {
        const j = Math.round((y - oy) / cell);
        if ((((j % 4) + 4) % 4 === 0) === major) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(w, Math.round(y) + 0.5); }
      }
      ctx.stroke();
    };
    drawLines(false); drawLines(true);
    // khung bàn cờ như nét bút chì
    ctx.strokeStyle = 'rgba(60,60,80,.35)'; ctx.lineWidth = 1.2; ctx.setLineDash([6, 4]);
    ctx.strokeRect(ox - cell * 0.5, oy - cell * 0.5, (n - 1) * cell + cell, (n - 1) * cell + cell);
    ctx.setLineDash([]);
    const P = (x, y) => [ox + x * cell, oy + y * cell];
    // nước cấm Renju (chỉ hiện khi X sắp đi)
    if (st.forbidden?.length && st.status === 'playing') {
      ctx.strokeStyle = 'rgba(220,38,38,.7)'; ctx.lineWidth = 1.5;
      for (const [x, y] of st.forbidden) {
        const [cx, cy] = P(x, y), r = cell * 0.16;
        ctx.beginPath(); ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r); ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r); ctx.stroke();
      }
    }
    // nước vừa đi: vệt bút dạ quang
    const last = st.moves[st.moves.length - 1];
    if (last) {
      const [cx, cy] = P(...last);
      ctx.fillStyle = 'rgba(255,214,10,.45)';
      ctx.beginPath(); ctx.arc(cx, cy, cell * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    const stone = (piece, x, y, alpha = 1) => {
      const im = IMGS[piece];
      if (!im?.complete || !im.naturalWidth) return;
      const [cx, cy] = P(x, y);
      const size = cell * (piece === 'X' ? 1.12 : 0.92) * (1 + jitter(x, y, 1) * 0.12);
      const ratio = im.naturalWidth / im.naturalHeight;
      const dw = ratio >= 1 ? size : size * ratio, dh = ratio >= 1 ? size / ratio : size;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy); ctx.rotate(jitter(x, y, 2) * 0.3);
      ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh); ctx.restore();
    };
    st.moves.forEach(([x, y], i) => stone(i % 2 ? 'O' : 'X', x, y));
    // quân xem trước ở giao điểm đang trỏ/chọn
    const ghost = room.pick || room.hover;
    if (ghost && this._myTurn() && !st.moves.some(([x, y]) => x === ghost[0] && y === ghost[1])) {
      stone(st.turn, ghost[0], ghost[1], room.pick ? 0.75 : 0.4);
      if (room.pick) {
        const [cx, cy] = P(...room.pick);
        ctx.strokeStyle = 'rgba(37,99,235,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, cell * 0.55, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // đường thắng: nét bút đỏ gạch qua 5 quân
    if (st.line?.length) {
      const a = P(...st.line[0]), b = P(...st.line[st.line.length - 1]);
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, ext = cell * 0.45;
      ctx.strokeStyle = 'rgba(220,38,38,.85)'; ctx.lineWidth = Math.max(3, cell * 0.12); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a[0] - dx / len * ext, a[1] - dy / len * ext); ctx.lineTo(b[0] + dx / len * ext, b[1] + dy / len * ext); ctx.stroke();
      ctx.lineCap = 'butt';
    }
  },
};
