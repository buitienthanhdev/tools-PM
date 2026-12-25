/**
 * Caro World Cup: đấu trường (đăng ký → phòng chờ → bốc thăm → nhánh đấu → lễ trao cúp), Bảng Vàng, hồ sơ kỳ thủ.
 *   /games?g=arena    → đấu trường (theo trạng thái giải: phòng chờ hoặc nhánh đấu)
 *   /games?g=hall     → Bảng Vàng
 *   /games?g=profile  → hồ sơ của bạn (…&id=<mã> để xem người khác)
 * Trận đấu là phòng caro thường (/games?room=MÃ) có thêm thông tin arena. Máy chủ: modules/games/arena.py.
 * Các hàm ở đây được gộp vào gamesModule (dùng chung this._s, this._go, this._post…).
 */
const API = '/api/games/arena';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RULE_TEXT = { blocked: 'Chặn 2 đầu', freestyle: 'Tự do', standard: 'Chuẩn (đúng 5)', renju: 'Renju' };

export function arenaKey() {
  let k = ls.get('caro.wc.key');
  if (!k || !/^[A-Za-z0-9_-]{16,64}$/.test(k)) {
    const b = new Uint8Array(24);
    crypto.getRandomValues(b);
    k = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    ls.set('caro.wc.key', k);
  }
  return k;
}

export const trophy = (w = 120, cls = '') => `<svg class="wc-trophy ${cls}" width="${w}" height="${Math.round(w * 1.15)}" viewBox="0 0 100 115" aria-hidden="true">
  <defs><linearGradient id="wcG" x1="0" x2="1"><stop offset="0" stop-color="#a86f08"/><stop offset=".42" stop-color="#ffe58a"/><stop offset=".62" stop-color="#f5c542"/><stop offset="1" stop-color="#9a6206"/></linearGradient></defs>
  <path d="M24 14H11c0 14 7 22 17 23M76 14h13c0 14-7 22-17 23" fill="none" stroke="url(#wcG)" stroke-width="6" stroke-linecap="round"/>
  <path d="M24 8h52v18c0 17-11 30-26 32C35 56 24 43 24 26z" fill="url(#wcG)"/>
  <rect x="44" y="57" width="12" height="18" fill="url(#wcG)"/><path d="M32 75h36l5 14H27z" fill="url(#wcG)"/>
  <rect x="22" y="89" width="56" height="13" rx="3" fill="#2a1e05"/><rect x="31" y="92.5" width="38" height="6" rx="2" fill="url(#wcG)"/>
  <path d="M50 17l3.6 7.2 7.9 1.1-5.7 5.6 1.4 7.9L50 35.1l-7.1 3.7 1.4-7.9-5.7-5.6 7.9-1.1z" fill="#fffbe6" opacity=".92"/></svg>`;

const av = (p, size = 40) => `<span class="wc-av" style="--s:${size}px">${esc(p?.avatar || '🎯')}</span>`;
const mmss = (sec) => { const t = Math.max(0, Math.ceil(sec)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const date = (ts) => (ts ? new Date(ts * 1000).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');

export const ARENA_CSS = `
.wc,.wc-ov{--gold:#f5c542;--gold2:#ffe58a;--navy:#0a1330;--blue:#1d3a8a;--cyan:#38bdf8;--pink:#f472b6;--ok:#34d399}
.wc{position:relative;color:#e8eeff;background:radial-gradient(1200px 500px at 50% -10%,#2a4bb8 0%,transparent 60%),radial-gradient(700px 400px at 100% 100%,#5b1f7a55,transparent 60%),linear-gradient(180deg,#0d1a45,#070d24);
  border-radius:22px;padding:22px clamp(14px,3vw,34px) 34px;overflow:hidden;box-shadow:0 20px 60px rgba(5,10,40,.35);margin-bottom:30px}
.wc::before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.16) 1px,transparent 1.4px);background-size:28px 28px;mask-image:linear-gradient(#000,transparent 70%);pointer-events:none}
.wc>*{position:relative}
.wc a{color:var(--gold2)}
.wc-nav{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px}
.wc-pill{border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#dfe7ff;border-radius:999px;padding:7px 14px;font:inherit;font-size:13px;cursor:pointer;transition:.15s}
.wc-pill:hover{background:rgba(255,255,255,.14);transform:translateY(-1px)}.wc-pill.on{background:var(--gold);color:#2a1e05;border-color:var(--gold);font-weight:700}
.wc-hero{display:grid;grid-template-columns:auto 1fr;gap:clamp(14px,3vw,34px);align-items:center;padding:10px 0 18px}
@media(max-width:640px){.wc-hero{grid-template-columns:1fr;text-align:center;justify-items:center}}
.wc-trophy{filter:drop-shadow(0 8px 24px rgba(245,197,66,.45));animation:wcFloat 3.4s ease-in-out infinite}
@keyframes wcFloat{50%{transform:translateY(-8px) rotate(-1.5deg)}}
.wc-title{font-size:clamp(30px,6vw,56px);font-weight:900;letter-spacing:.02em;line-height:1;margin:0;background:linear-gradient(90deg,#fff,var(--gold2) 40%,var(--gold) 60%,#fff);-webkit-background-clip:text;background-clip:text;color:transparent;background-size:200% 100%;animation:wcShine 6s linear infinite}
@keyframes wcShine{to{background-position:-200% 0}}
.wc-sub{font-size:clamp(13px,2vw,17px);letter-spacing:.32em;color:var(--cyan);font-weight:700;margin-top:8px}
.wc-ed{display:inline-flex;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap}
.wc-badge{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:5px 12px;font-size:12.5px;font-weight:700;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14)}
.wc-badge.live{background:#ef444422;border-color:#ef4444aa;color:#fecaca}.wc-badge.live::before{content:"";width:8px;height:8px;border-radius:50%;background:#ef4444;animation:wcPulse 1.2s infinite}
.wc-badge.open{background:#34d39922;border-color:#34d399aa;color:#bbf7d0}
@keyframes wcPulse{50%{opacity:.25;transform:scale(.7)}}
.wc-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:6px 0 18px}
.wc-stat{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:12px 14px}
.wc-stat small{display:block;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:#9fb0e0}
.wc-stat b{display:block;font-size:24px;margin-top:4px;color:#fff}.wc-stat b.gold{color:var(--gold)}
.wc-champ{display:flex;align-items:center;gap:10px}.wc-champ b{font-size:16px}
.wc-card{background:rgba(9,18,52,.7);border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:16px;backdrop-filter:blur(4px)}
.wc-h{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--gold);font-weight:800;margin:0 0 12px;display:flex;align-items:center;gap:8px}
.wc-cols{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}
@media(max-width:900px){.wc-cols{grid-template-columns:minmax(0,1fr)}}
.wc-big{display:inline-flex;align-items:center;justify-content:center;gap:10px;border:0;border-radius:16px;padding:16px 30px;font:inherit;font-size:18px;font-weight:900;letter-spacing:.06em;cursor:pointer;color:#2a1e05;
  background:linear-gradient(180deg,var(--gold2),var(--gold) 55%,#d99a12);box-shadow:0 6px 0 #9a6206,0 14px 30px rgba(245,197,66,.35);transition:transform .1s,box-shadow .1s}
.wc-big:hover{transform:translateY(-2px)}.wc-big:active{transform:translateY(4px);box-shadow:0 2px 0 #9a6206}
.wc-big.cyan{background:linear-gradient(180deg,#7dd3fc,var(--cyan) 55%,#0284c7);box-shadow:0 6px 0 #075985,0 14px 30px rgba(56,189,248,.35);color:#04223a}
.wc-big.ok{background:linear-gradient(180deg,#6ee7b7,var(--ok) 55%,#059669);box-shadow:0 6px 0 #065f46,0 14px 30px rgba(52,211,153,.35);color:#022c22}
.wc-big:disabled{opacity:.55;cursor:default;transform:none}
.wc-ghost{background:none;border:1px solid rgba(255,255,255,.25);color:#dfe7ff;border-radius:12px;padding:10px 16px;font:inherit;cursor:pointer}
.wc-ghost:hover{background:rgba(255,255,255,.08)}
.wc-cta{display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;padding:18px 10px}
@media(max-width:640px){.wc-stat b{font-size:19px}.wc-hero>.wc-trophy{width:90px;height:auto}.wc-big{padding:14px 22px;font-size:16px}}
.wc-note{font-size:13px;color:#a9b8e6;line-height:1.55}
.wc-av{--s:40px;display:inline-grid;place-items:center;width:var(--s);height:var(--s);font-size:calc(var(--s)*.58);border-radius:50%;flex:none;
  background:radial-gradient(circle at 30% 25%,#3b5bd6,#172a6b);box-shadow:inset 0 0 0 2px rgba(255,255,255,.22)}
.wc-players{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
.wc-pl{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);animation:wcIn .4s ease both}
.wc-pl.me{border-color:var(--gold);box-shadow:0 0 0 1px var(--gold) inset}
.wc-pl .nm{min-width:0;flex:1}.wc-pl .nm b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}
.wc-pl .st{font-size:11.5px;font-weight:700}.wc-pl .st.r{color:var(--ok)}.wc-pl .st.w{color:#fbbf24}
.wc-pl.empty{border-style:dashed;justify-content:center;color:#6f80b8;font-size:12.5px;background:none;min-height:62px;animation:none}
@keyframes wcIn{from{opacity:0;transform:translateY(8px) scale(.96)}}
.wc-me{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.wc-avpick{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.wc-avpick button{width:38px;height:38px;border-radius:50%;border:2px solid transparent;background:rgba(255,255,255,.07);font-size:20px;cursor:pointer;transition:.12s}
.wc-avpick button:hover{transform:scale(1.12)}.wc-avpick button.on{border-color:var(--gold);background:rgba(245,197,66,.18)}
.wc-input{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);color:#fff;border-radius:10px;padding:9px 12px;font:inherit;min-width:0}
.wc-input::placeholder{color:#8292c4}
.wc-err{color:#fda4af;font-size:13px;min-height:1em;margin-top:6px}
.wc-count{font-size:clamp(40px,8vw,64px);font-weight:900;color:var(--gold);font-variant-numeric:tabular-nums;line-height:1;text-shadow:0 0 30px rgba(245,197,66,.5)}
.wc-bracket{display:flex;gap:18px;overflow-x:auto;padding:6px 2px 12px;scroll-snap-type:x proximity}
.wc-round{display:flex;flex-direction:column;min-width:220px;flex:1;scroll-snap-align:start}
.wc-round h4{margin:0 0 10px;text-align:center;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--cyan)}
.wc-round.final h4{color:var(--gold)}
.wc-round .ms{display:flex;flex-direction:column;justify-content:space-around;flex:1;gap:12px}
.wc-m{border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);overflow:hidden;transition:.2s}
.wc-m.mine{border-color:var(--gold);box-shadow:0 0 18px rgba(245,197,66,.25)}
.wc-m.live{border-color:#ef4444aa}.wc-m.click{cursor:pointer}.wc-m.click:hover{transform:translateY(-2px);background:rgba(255,255,255,.09)}
.wc-m .p{display:flex;align-items:center;gap:8px;padding:7px 10px;font-size:13.5px}
.wc-m .p+.p{border-top:1px solid rgba(255,255,255,.08)}
.wc-m .p b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.wc-m .p.win{background:linear-gradient(90deg,rgba(245,197,66,.25),transparent);color:#fff}.wc-m .p.win b{font-weight:800}
.wc-m .p.lose{opacity:.42;text-decoration:line-through}.wc-m .p.tbd{color:#6f80b8;font-style:italic}
.wc-m .ft{font-size:11px;padding:4px 10px;background:rgba(0,0,0,.22);color:#a9b8e6;display:flex;justify-content:space-between;gap:6px}
.wc-m .ft .lv{color:#fca5a5;font-weight:700}
.wc-mymatch{display:flex;align-items:center;justify-content:center;gap:18px;flex-wrap:wrap;padding:16px;border-radius:18px;margin-bottom:16px;
  background:linear-gradient(135deg,rgba(245,197,66,.22),rgba(56,189,248,.14));border:1px solid rgba(245,197,66,.6);animation:wcGlow 2s ease-in-out infinite}
@keyframes wcGlow{50%{box-shadow:0 0 34px rgba(245,197,66,.35)}}
.wc-vs{font-size:28px;font-weight:900;color:var(--gold);font-style:italic}
.wc-fighter{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:110px;font-weight:800}
.wc-ov{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:radial-gradient(circle at 50% 40%,rgba(30,58,138,.92),rgba(3,7,25,.96));color:#fff;animation:wcFade .3s ease both;padding:20px;overflow:auto}
@keyframes wcFade{from{opacity:0}}
.wc-ov .box{text-align:center;max-width:760px;width:100%}
.wc-ov h2{font-size:clamp(28px,6vw,52px);font-weight:900;margin:10px 0;letter-spacing:.03em;color:var(--gold,#f5c542);text-shadow:0 0 30px rgba(245,197,66,.45)}
.wc-ov .kicker{letter-spacing:.35em;color:#7dd3fc;font-weight:800;font-size:13px}
.wc-draw{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin-top:20px}
.wc-pair{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);
  opacity:0;animation:wcDeal .55s cubic-bezier(.2,1.4,.4,1) forwards}
.wc-pair span{display:flex;align-items:center;gap:8px;min-width:0;font-weight:700}.wc-pair span b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wc-pair i{color:#f5c542;font-weight:900;font-style:italic}
@keyframes wcDeal{from{opacity:0;transform:translateY(-40px) rotateX(70deg) scale(.8)}to{opacity:1;transform:none}}
.wc-shuffle{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:16px 0}
.wc-shuffle .wc-av{animation:wcShuf .5s ease-in-out infinite alternate}
@keyframes wcShuf{to{transform:translateY(-14px) rotate(12deg)}}
.wc-ceremony .champ{font-size:clamp(28px,6vw,48px);font-weight:900;margin:8px 0 2px}
.wc-ceremony .wc-trophy{width:min(200px,40vw);height:auto;animation:wcRise 1.2s cubic-bezier(.2,1.3,.4,1) both,wcFloat 3.4s 1.2s ease-in-out infinite}
@keyframes wcRise{from{opacity:0;transform:translateY(60px) scale(.6)}}
.wc-rays{position:fixed;left:50%;top:38%;width:900px;height:900px;margin:-450px 0 0 -450px;background:repeating-conic-gradient(rgba(245,197,66,.13) 0 10deg,transparent 10deg 20deg);
  border-radius:50%;mask-image:radial-gradient(circle,#000 20%,transparent 65%);animation:wcSpin 30s linear infinite;pointer-events:none}
@keyframes wcSpin{to{transform:rotate(360deg)}}
.wc-confetti{position:fixed;inset:0;pointer-events:none;z-index:9001}
.wc-hall{display:grid;gap:12px}
.wc-hrow{display:grid;grid-template-columns:70px auto 1fr auto;gap:14px;align-items:center;padding:14px 16px;border-radius:18px;background:linear-gradient(90deg,rgba(245,197,66,.16),rgba(255,255,255,.04));border:1px solid rgba(245,197,66,.35);animation:wcIn .45s ease both}
.wc-hrow:first-child{background:linear-gradient(90deg,rgba(245,197,66,.34),rgba(255,255,255,.06));border-color:var(--gold)}
.wc-hrow .ed{font-size:12px;color:#ffe58a;text-align:center;font-weight:800;line-height:1.2}.wc-hrow .ed b{display:block;font-size:24px}
.wc-hrow .who b{font-size:17px;display:block}.wc-hrow .meta{font-size:12.5px;color:#b8c5ee}
.wc-hrow .cups{font-size:18px;white-space:nowrap}
@media(max-width:560px){.wc-hrow{grid-template-columns:52px auto 1fr}.wc-hrow .cups{grid-column:1/-1;text-align:right}}
.wc-podium{display:flex;gap:10px;flex-wrap:wrap}
.wc-king{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);font-weight:700;cursor:pointer}
.wc-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.wc-badges{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}
.wc-bd{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.07);border:1px solid rgba(245,197,66,.45)}
.wc-bd i{font-style:normal;font-size:28px}.wc-bd b{display:block;font-size:13.5px}.wc-bd span{font-size:11.5px;color:#b8c5ee}
.wc-bd.off{filter:grayscale(1);opacity:.4;border-color:rgba(255,255,255,.1)}
.wc-hist{display:grid;gap:6px}.wc-hist div{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.05);font-size:13.5px}
.wc-empty{text-align:center;padding:30px 10px;color:#a9b8e6}
.gz-modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px}
.gz-mode{display:flex;gap:12px;align-items:center;padding:14px 16px;border-radius:16px;border:1px solid var(--border-primary);background:var(--bg-surface);cursor:pointer;font:inherit;color:inherit;text-align:left;transition:transform .15s,box-shadow .15s}
.gz-mode:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(0,0,0,.12)}
.gz-mode i{font-style:normal;font-size:30px}.gz-mode b{display:block;font-size:15px}
.gz-mode.wcm{background:linear-gradient(135deg,#0d1a45,#1d3a8a);color:#fff;border-color:#f5c542}.gz-mode.wcm span{color:#ffe58a}
.cr-arena{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;background:linear-gradient(90deg,#0d1a45,#1d3a8a);color:#ffe58a;font-weight:800;font-size:13px}
.cr-result{border-radius:14px;padding:16px;text-align:center;background:linear-gradient(135deg,#0d1a45,#1d3a8a);color:#fff}
.cr-result b{display:block;font-size:20px;color:#f5c542;margin-bottom:6px}
`;

function confetti(ms = 6000) {
  const cv = document.createElement('canvas');
  cv.className = 'wc-confetti';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
  const colors = ['#f5c542', '#ffe58a', '#38bdf8', '#f472b6', '#34d399', '#ffffff', '#a78bfa'];
  const ps = Array.from({ length: 180 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H, w: 6 + Math.random() * 7, h: 8 + Math.random() * 10,
    vx: -1.5 + Math.random() * 3, vy: 2 + Math.random() * 3.5, r: Math.random() * 6, vr: -0.2 + Math.random() * 0.4, c: colors[(Math.random() * colors.length) | 0] }));
  const t0 = performance.now();
  const step = (t) => {
    if (!cv.isConnected) return;
    ctx.clearRect(0, 0, W, H);
    const fade = Math.min(1, (ms - (t - t0)) / 800);
    for (const p of ps) {
      p.x += p.vx + Math.sin((t + p.r * 400) / 600); p.y += p.vy; p.r += p.vr;
      if (p.y > H + 20 && t - t0 < ms - 1500) { p.y = -20; p.x = Math.random() * W; }
      ctx.save(); ctx.globalAlpha = Math.max(0, fade); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r))); ctx.restore();
    }
    if (t - t0 < ms) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}

export const arenaMethods = {
  _wcNav(active) {
    const tabs = [['arena', '🏟️ Đấu trường'], ['hall', '🏆 Bảng Vàng'], ['profile', '👤 Hồ sơ của tôi']];
    return `<div class="wc-nav"><button class="wc-pill" data-go="?g=caro">← Cờ Caro</button>
      ${tabs.map(([g, t]) => `<button class="wc-pill ${active === g ? 'on' : ''}" data-go="?g=${g}">${t}</button>`).join('')}</div>`;
  },

  _wcBind(root) {
    root.querySelectorAll('[data-go]').forEach((b) => { b.onclick = (e) => { e.preventDefault(); this._go(b.dataset.go); }; });
  },

  _stopArena() {
    const a = this._s?.arena;
    if (!a) return;
    a.alive = false;
    a.ctrl.abort();
    clearInterval(a.tick);
    this._s.arena = null;
    document.querySelectorAll('.wc-ov,.wc-confetti').forEach((n) => n.remove());
  },

  async _wcPost(path, body = {}) {
    const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: arenaKey(), ...body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false) throw new Error(j.error || `Lỗi ${r.status}`);
    return j;
  },

  // ── Đấu trường ─────────────────────────────────────────────
  _arena() {
    const s = this._s;
    s.el.innerHTML = `<div class="gz-wrap"><div class="wc" id="wc">${this._wcNav('arena')}
      <div class="wc-hero">${trophy(130)}<div>
        <h1 class="wc-title">CARO WORLD CUP</h1><div class="wc-sub">ĐẤU TRƯỜNG ĐỈNH CAO</div>
        <div class="wc-ed" id="wcEd"></div></div></div>
      <div id="wcBody"><div class="wc-empty">Đang mở cửa đấu trường…</div></div></div></div>`;
    this._wcBind(s.el);
    const a = s.arena = { ctrl: new AbortController(), alive: true, v: -1, st: null, recv: 0 };
    a.tick = setInterval(() => this._wcClock(), 250);
    this._wcPoll(a);
  },

  async _wcPoll(a) {
    let fails = 0;
    while (a.alive) {
      try {
        const r = await fetch(`${API}?v=${a.v}`, { signal: a.ctrl.signal, headers: { 'X-Arena-Key': arenaKey() } });
        const j = await r.json();
        if (!a.alive) return;
        if (!r.ok || !j.ok) throw new Error(j.error || `Lỗi ${r.status}`);
        fails = 0;
        const changed = j.version !== a.v || !a.st;
        a.v = j.version;
        if (changed) { a.recv = performance.now(); this._wcApply(a, j); }
        if (!j.waited && !changed) await sleep(1500);
      } catch (e) {
        if (!a.alive) return;
        if (++fails === 3) {
          const b = this._s?.el.querySelector('#wcBody');
          if (b && !a.st) b.innerHTML = `<div class="wc-empty">Không kết nối được máy chủ đấu trường. Đang thử lại…<br><small>${esc(e.message)}</small></div>`;
        }
        await sleep(2000);
      }
    }
  },

  _wcApply(a, st) {
    const prev = a.st;
    a.st = st;
    const t = st.tournament, me = st.me || {};
    const s = this._s;
    if (!s) return;
    if (me.match) ls.set(`caro.tok.${me.match.room}`, me.match.token);  // token ghế để vào phòng đấu với tư cách kỳ thủ
    // lễ trao cúp: giải vừa kết thúc mà máy này chưa xem
    if (st.last && ls.get('caro.wc.cer') !== st.last.tid && Date.now() / 1000 - st.last.finished_at < 1800) {
      ls.set('caro.wc.cer', st.last.tid);
      this._wcCeremony(st.last);
    }
    // trận của mình vừa mở (nếu đang chiếu bốc thăm thì hiện sau màn bốc thăm)
    let matchShow = null;
    if (me.match && ls.get('caro.wc.m') !== `${t.tid}:${me.match.id}` && me.match.status === 'checkin') {
      ls.set('caro.wc.m', `${t.tid}:${me.match.id}`);
      const m = me.match;
      matchShow = () => {
        if (this._s?.arena !== a) return;
        this._beep(660, 0.15); setTimeout(() => this._beep(880, 0.2), 160);
        this._wcMatchShow(m);
      };
    }
    // bốc thăm: giải vừa khai mạc
    if (t.status === 'running' && ls.get('caro.wc.draw') !== t.tid && st.now - (t.started || 0) < 90) {
      ls.set('caro.wc.draw', t.tid);
      this._wcDrawShow(t, matchShow);
    } else if (matchShow) matchShow();
    if (prev && prev.tournament.status === 'registration' && t.status === 'registration' && t.players.length > prev.tournament.players.length) this._beep(520);
    this._wcRender();
  },

  _wcRender() {
    const s = this._s, a = s?.arena, st = a?.st;
    if (!st) return;
    const t = st.tournament, me = st.me || {};
    const ed = s.el.querySelector('#wcEd');
    ed.innerHTML = `<span class="wc-badge">🏆 World Cup #${t.edition}</span>
      ${t.status === 'running' ? '<span class="wc-badge live">ĐANG THI ĐẤU</span>' : '<span class="wc-badge open">ĐANG MỞ ĐĂNG KÝ</span>'}
      <span class="wc-badge">⚔️ ${RULE_TEXT[st.settings.rule] || st.settings.rule} · ${st.settings.size}×${st.settings.size} · ${st.settings.timer}s/nước</span>`;
    const body = s.el.querySelector('#wcBody');
    const champ = st.champion;
    const champHtml = champ ? `<div class="wc-champ">${av(champ.champion, 34)}<b>${esc(champ.champion.name)}</b></div>` : '<b>Chưa có</b>';
    const ready = t.players.filter((p) => p.ready).length;
    if (t.status === 'registration') {
      const focused = document.activeElement?.id === 'wcName';
      const keepName = focused ? document.activeElement.value : null;
      body.innerHTML = `
        <div class="wc-stats">
          <div class="wc-stat"><small>Đã đăng ký</small><b>${t.players.length} / ${t.capacity}</b></div>
          <div class="wc-stat"><small>Đã sẵn sàng</small><b>${ready} <span style="font-size:14px;color:#9fb0e0">/ cần ${st.settings.min}</span></b></div>
          <div class="wc-stat"><small>Khai mạc</small><b class="gold" data-cd="${t.countdown ?? ''}">${t.countdown != null ? mmss(t.countdown) : 'Chờ đủ người'}</b></div>
          <div class="wc-stat"><small>Đương kim vô địch</small>${champHtml}</div>
        </div>
        <div class="wc-cols">
          <div class="wc-card">
            <h3 class="wc-h">🏟️ Phòng chờ · ${t.players.length} kỳ thủ</h3>
            ${this._wcCta(st)}
            <div class="wc-players" style="margin-top:14px">${t.players.map((p) => `
              <div class="wc-pl ${p.id === me.id ? 'me' : ''}">${av(p, 42)}<div class="nm"><b>${esc(p.name)}${p.titles ? ` <span title="Số cúp">🏆${p.titles}</span>` : ''}</b>
                <span class="st ${p.ready ? 'r' : 'w'}">${p.ready ? '✔ Sẵn sàng' : '… Đang chờ'}</span>${p.online ? '' : ' <span class="st" style="color:#94a3b8">· mất kết nối</span>'}</div></div>`).join('')}
              ${Array.from({ length: Math.max(0, Math.min(t.capacity, Math.max(8, t.players.length + 2)) - t.players.length) }, () => '<div class="wc-pl empty">Còn trống</div>').join('')}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:16px">${this._wcMeCard(st)}${this._wcRulesCard(st)}</div>
        </div>`;
      if (focused) { const n = body.querySelector('#wcName'); n.value = keepName; n.focus(); }
    } else {
      body.innerHTML = `
        <div class="wc-stats">
          <div class="wc-stat"><small>Kỳ thủ</small><b>${t.size}</b></div>
          <div class="wc-stat"><small>Vòng đấu</small><b>${t.rounds.length}</b></div>
          <div class="wc-stat"><small>Đang diễn ra</small><b>${this._wcLiveRound(t)}</b></div>
          <div class="wc-stat"><small>Đương kim vô địch</small>${champHtml}</div>
        </div>
        ${this._wcMyBox(st)}
        <div class="wc-card"><h3 class="wc-h">🗺️ Nhánh đấu loại trực tiếp ${t.dropped?.length ? `<span class="wc-note" style="text-transform:none;letter-spacing:0;font-weight:400">· ${t.dropped.length} người không sẵn sàng lúc khai mạc</span>` : ''}</h3>
          ${this._wcBracket(t.rounds)}
          <div class="wc-note" style="margin-top:8px">Bấm vào trận đang đấu để vào xem trực tiếp. Bạn vẫn có thể ở lại theo dõi hành trình tìm nhà vô địch dù đã bị loại.</div></div>`;
    }
    if (st.last) {
      body.insertAdjacentHTML('beforeend', `<div class="wc-card" style="margin-top:16px"><h3 class="wc-h">🏆 Kỳ trước · World Cup #${st.last.edition}</h3>
        <div class="wc-me">${av(st.last.champion, 56)}<div style="flex:1;min-width:160px"><b style="font-size:18px">${esc(st.last.champion.name)}</b>
          <div class="wc-note">Vô địch · ${st.last.size} kỳ thủ · ${date(st.last.finished_at)}${st.last.runner_up ? ` · Á quân: ${esc(st.last.runner_up.name)}` : ''}</div></div>
          <button class="wc-ghost" id="wcCer">🎉 Xem lễ trao cúp</button><button class="wc-ghost" id="wcLastB">Xem nhánh đấu</button></div>
        <div id="wcLastBracket" style="display:none;margin-top:12px">${this._wcBracket(st.last.rounds)}</div></div>`);
      body.querySelector('#wcCer').onclick = () => this._wcCeremony(st.last);
      body.querySelector('#wcLastB').onclick = () => { const b = body.querySelector('#wcLastBracket'); b.style.display = b.style.display === 'none' ? '' : 'none'; };
    }
    this._wcBindBody(body, st);
    this._wcClock();
  },

  _wcLiveRound(t) {
    const r = t.rounds.find((rd) => rd.matches.some((m) => m.status !== 'done'));
    return r ? esc(r.name) : '—';
  },

  _wcCta(st) {
    const t = st.tournament, me = st.me || {};
    if (!me.registered) {
      const full = t.players.length >= t.capacity;
      return `<div class="wc-cta"><button class="wc-big" id="wcJoin" ${full ? 'disabled' : ''}>🏆 THAM GIA GIẢI ĐẤU</button>
        <div class="wc-note">${full ? 'Giải đã đủ chỗ, hãy chờ kỳ sau.' : 'Miễn phí · Không cần đăng nhập · Tên và biểu tượng chọn ở thẻ kỳ thủ bên cạnh'}</div><div class="wc-err" id="wcErr"></div></div>`;
    }
    const need = Math.max(0, st.settings.min - t.players.filter((p) => p.ready).length);
    return `<div class="wc-cta">
      ${me.ready ? `<button class="wc-big ok" id="wcReady" data-r="0">✔ ĐÃ SẴN SÀNG</button>` : `<button class="wc-big cyan" id="wcReady" data-r="1">⚡ SẴN SÀNG THI ĐẤU</button>`}
      <div class="wc-note">${t.countdown != null ? `Khai mạc sau <b data-cd="${t.countdown}" style="color:#f5c542">${mmss(t.countdown)}</b>. Giữ trang này mở, bạn sẽ được đưa vào trận tự động.`
        : need ? `Cần thêm ${need} kỳ thủ sẵn sàng để bắt đầu đếm ngược khai mạc. Rủ bạn bè vào cùng!` : 'Đang chuẩn bị khai mạc…'}
        ${me.ready ? '<br>Bấm lại để huỷ sẵn sàng.' : '<br>Chỉ kỳ thủ đã bấm Sẵn sàng mới được bốc thăm.'}</div>
      <button class="wc-ghost" id="wcLeave" style="padding:6px 12px;font-size:13px">Rời giải</button><div class="wc-err" id="wcErr"></div></div>`;
  },

  _wcMeCard(st) {
    const me = st.me || {};
    const name = me.name && me.name !== 'Kỳ thủ' ? me.name : ls.get('caro.name', '');
    const cur = me.avatar || ls.get('caro.avatar', st.settings.avatars[0]);
    return `<div class="wc-card"><h3 class="wc-h">🎴 Thẻ kỳ thủ</h3>
      <div class="wc-me">${av({ avatar: cur }, 56)}<div style="flex:1;min-width:150px;display:flex;gap:6px">
        <input class="wc-input" id="wcName" maxlength="24" placeholder="Tên thi đấu" value="${esc(name)}" style="flex:1">
        <button class="wc-ghost" id="wcSave" style="padding:8px 12px">Lưu</button></div></div>
      <div class="wc-avpick">${st.settings.avatars.map((x) => `<button data-av="${esc(x)}" class="${x === cur ? 'on' : ''}">${x}</button>`).join('')}</div>
      <div class="wc-note" style="margin-top:8px">Thẻ gắn với trình duyệt này. <a href="#" data-go="?g=profile">Xem hồ sơ & danh hiệu →</a></div></div>`;
  },

  _wcRulesCard(st) {
    return `<div class="wc-card wc-note"><h3 class="wc-h">📜 Luật giải</h3>
      • Loại trực tiếp, bốc thăm ngẫu nhiên do máy chủ thực hiện. Số người lẻ → một số kỳ thủ được <b>miễn đấu</b> vòng đầu.<br>
      • Luật ${RULE_TEXT[st.settings.rule]}, bàn ${st.settings.size}×${st.settings.size}, mỗi nước tối đa ${st.settings.timer} giây — hết giờ là thua.<br>
      • Trận mở → có ${Math.round(st.settings.checkin)} giây để vào phòng. Đối thủ không vào: bạn thắng. Hoà → đánh lại ván quyết định.<br>
      • Không xin đi lại, không cầu hoà. Rời trận = bỏ cuộc. Nhà vô địch được khắc tên vào <b>Bảng Vàng</b>.</div>`;
  },

  _wcMyBox(st) {
    const me = st.me || {};
    if (me.match) {
      const m = me.match;
      return `<div class="wc-mymatch"><div class="wc-fighter">${av(me, 64)}<span>Bạn (${m.color})</span></div><div style="text-align:center">
        <div class="wc-note" style="color:#ffe58a;font-weight:800;letter-spacing:.1em">${esc(m.round).toUpperCase()}</div><div class="wc-vs">VS</div>
        <button class="wc-big" data-room="${m.room}" style="margin-top:8px;padding:12px 24px;font-size:16px">⚔️ VÀO TRẬN</button>
        ${m.checkin_left != null ? `<div class="wc-note" style="margin-top:8px">Vào trước <b data-cd="${m.checkin_left}" style="color:#f5c542">${mmss(m.checkin_left)}</b> kẻo bị xử thua</div>` : '<div class="wc-note" style="margin-top:8px">Trận đang diễn ra</div>'}
        </div><div class="wc-fighter">${av(m.opponent, 64)}<span>${esc(m.opponent.name)}</span></div></div>`;
    }
    if (me.waiting_next) return '<div class="wc-mymatch" style="animation:none"><b>✅ Bạn đã vào vòng trong!</b><span class="wc-note">Đang chờ trận khác kết thúc để biết đối thủ tiếp theo…</span></div>';
    if (me.eliminated) return '<div class="wc-card" style="margin-bottom:16px;text-align:center"><b>Bạn đã dừng bước ở giải này.</b> <span class="wc-note">Ở lại cổ vũ và xem ai sẽ lên ngôi nhé — giải sau lại tranh tài!</span></div>';
    return '<div class="wc-card wc-note" style="margin-bottom:16px;text-align:center">Giải đang thi đấu. Đăng ký kỳ sau sẽ mở ngay khi có nhà vô địch — trong lúc chờ, hãy xem trực tiếp các trận bên dưới.</div>';
  },

  _wcBracket(rounds) {
    const row = (p, m, side) => {
      if (!p) {
        if (m.r === 0 && m.status === 'done') return '<div class="p tbd"><span class="wc-av" style="--s:24px">·</span><b>Miễn đấu</b></div>';
        return '<div class="p tbd"><span class="wc-av" style="--s:24px">?</span><b>Chờ xác định</b></div>';
      }
      const cls = m.winner ? (m.winner === p.id ? 'win' : 'lose') : '';
      const col = m.x ? (m.x === p.id ? ' <small style="opacity:.7">X</small>' : ' <small style="opacity:.7">O</small>') : '';
      return `<div class="p ${cls}">${av(p, 24)}<b>${esc(p.name)}${col}</b>${m.winner === p.id ? '<span>✔</span>' : ''}</div>`;
    };
    return `<div class="wc-bracket">${rounds.map((rd, ri) => `<div class="wc-round ${ri === rounds.length - 1 ? 'final' : ''}"><h4>${ri === rounds.length - 1 ? '🏆 ' : ''}${esc(rd.name)}</h4><div class="ms">
      ${rd.matches.map((m) => {
        const live = m.status === 'playing' || m.status === 'checkin';
        const foot = m.status === 'done' ? (m.reason === 'bye' ? 'Miễn đấu' : `Thắng: ${esc(m.why || '')}`)
          : m.status === 'playing' ? `<span class="lv">● Đang đấu</span>${m.game_no > 1 ? `<span>Ván ${m.game_no}</span>` : ''}` : m.status === 'checkin' ? '<span class="lv">Chờ vào trận</span>' : 'Chưa diễn ra';
        return `<div class="wc-m ${m.mine ? 'mine' : ''} ${live ? 'live' : ''} ${m.room && m.reason !== 'bye' ? 'click' : ''}" ${m.room && m.reason !== 'bye' ? `data-room="${m.room}"` : ''}>
          ${row(m.a, m, 'a')}${row(m.b, m, 'b')}<div class="ft">${foot}</div></div>`;
      }).join('')}</div></div>`).join('')}</div>`;
  },

  _wcBindBody(body, st) {
    this._wcBind(body);
    const err = (m) => { const e = body.querySelector('#wcErr'); if (e) e.textContent = m || ''; };
    const nameVal = () => (body.querySelector('#wcName')?.value || '').trim();
    const avatar = () => ls.get('caro.avatar', st.me?.avatar || st.settings.avatars[0]);
    body.querySelectorAll('[data-room]').forEach((b) => { b.onclick = () => this._go(`?room=${b.dataset.room}`); });
    body.querySelectorAll('[data-av]').forEach((b) => {
      b.onclick = async () => {
        ls.set('caro.avatar', b.dataset.av);
        body.querySelectorAll('[data-av]').forEach((x) => x.classList.toggle('on', x === b));
        body.querySelector('.wc-card .wc-me .wc-av').textContent = b.dataset.av;
        try { await this._wcPost('/profile', { name: nameVal() || undefined, avatar: b.dataset.av }); } catch (e) { err(e.message); }
      };
    });
    const save = body.querySelector('#wcSave');
    if (save) {
      const doSave = async () => {
        const n = nameVal();
        if (!n) return;
        ls.set('caro.name', n);
        try { await this._wcPost('/profile', { name: n, avatar: avatar() }); save.textContent = 'Đã lưu ✓'; setTimeout(() => { save.textContent = 'Lưu'; }, 1500); } catch (e) { err(e.message); }
      };
      save.onclick = doSave;
      body.querySelector('#wcName').onkeydown = (e) => { if (e.key === 'Enter') doSave(); };
    }
    const join = body.querySelector('#wcJoin');
    if (join) {
      join.onclick = async () => {
        const n = nameVal();
        if (!n) { err('Nhập tên thi đấu ở thẻ kỳ thủ trước nhé.'); body.querySelector('#wcName')?.focus(); return; }
        ls.set('caro.name', n);
        join.disabled = true;
        try { await this._wcPost('/join', { name: n, avatar: avatar() }); this._beep(700, 0.12); } catch (e) { err(e.message); join.disabled = false; }
      };
    }
    const rd = body.querySelector('#wcReady');
    if (rd) rd.onclick = async () => { rd.disabled = true; try { await this._wcPost('/ready', { ready: rd.dataset.r === '1' }); } catch (e) { err(e.message); rd.disabled = false; } };
    const lv = body.querySelector('#wcLeave');
    if (lv) lv.onclick = async () => { if (!confirm('Rời khỏi danh sách đăng ký giải này?')) return; try { await this._wcPost('/leave'); } catch (e) { err(e.message); } };
  },

  _wcClock() {
    const a = this._s?.arena;
    if (!a?.st) return;
    const el = (performance.now() - a.recv) / 1000;
    this._s.el.querySelectorAll('[data-cd]').forEach((n) => {
      if (n.dataset.cd === '') return;
      n.textContent = mmss(Number(n.dataset.cd) - el);
    });
  },

  // ── Màn hình hiệu ứng ──────────────────────────────────────
  _wcOverlay(html, { onClose, ms } = {}) {
    document.querySelectorAll('.wc-ov').forEach((n) => n.remove());
    const ov = document.createElement('div');
    ov.className = 'wc-ov';
    ov.innerHTML = html;
    document.body.appendChild(ov);
    let done = false;
    const close = () => { if (done) return; done = true; ov.remove(); onClose?.(); };
    ov.querySelectorAll('[data-close]').forEach((b) => { b.onclick = close; });
    if (ms) setTimeout(close, ms);
    return { ov, close };
  },

  _wcDrawShow(t, after) {
    const first = t.rounds[0];
    const names = first.matches.flatMap((m) => [m.a, m.b]).filter(Boolean);
    const { ov } = this._wcOverlay(`<div class="box"><div class="kicker">WORLD CUP #${t.edition} · KHAI MẠC</div><h2>🎲 BỐC THĂM ĐỐI THỦ</h2>
      <div class="wc-shuffle">${names.map((p, i) => `<span style="animation-delay:${(i % 5) * 0.08}s">${av(p, 46)}</span>`).join('')}</div>
      <div class="wc-note" id="wcDrawTxt">Máy chủ đang xáo thăm ${t.size} kỳ thủ…</div><div class="wc-draw" id="wcPairs"></div>
      <div style="margin-top:22px"><button class="wc-big" data-close style="padding:12px 26px;font-size:15px">${after ? 'Tiếp tục' : 'Xem nhánh đấu'}</button></div></div>`,
    { onClose: after, ms: 1800 + t.rounds[0].matches.length * 280 + 3500 });
    this._beep(440, 0.1);
    setTimeout(() => {
      if (!ov.isConnected) return;
      ov.querySelector('.wc-shuffle').style.display = 'none';
      ov.querySelector('#wcDrawTxt').innerHTML = `<b style="color:#7dd3fc;letter-spacing:.15em">${esc(first.name).toUpperCase()}</b>`;
      ov.querySelector('#wcPairs').innerHTML = first.matches.map((m, i) => `<div class="wc-pair" style="animation-delay:${i * 0.28}s">
        <span>${av(m.a, 30)}<b>${esc(m.a?.name)}</b></span><i>${m.b ? 'VS' : '—'}</i><span>${m.b ? `<b>${esc(m.b.name)}</b>${av(m.b, 30)}` : '<b style="color:#94a3b8">Miễn đấu</b>'}</span></div>`).join('');
      first.matches.forEach((_, i) => setTimeout(() => this._beep(500 + i * 40, 0.06), i * 280));
    }, 1800);
  },

  _wcMatchShow(m) {
    const me = this._s?.arena?.st?.me || {};
    this._wcOverlay(`<div class="box"><div class="kicker">${esc(m.round).toUpperCase()}</div><h2>⚔️ TRẬN ĐẤU CỦA BẠN</h2>
      <div style="display:flex;justify-content:center;align-items:center;gap:26px;margin:22px 0;flex-wrap:wrap">
        <div class="wc-fighter">${av(me, 90)}<span>${esc(me.name || 'Bạn')}</span><small style="color:#7dd3fc">Cầm ${m.color}</small></div>
        <div class="wc-vs" style="font-size:48px">VS</div>
        <div class="wc-fighter">${av(m.opponent, 90)}<span>${esc(m.opponent.name)}</span><small style="color:#7dd3fc">Cầm ${m.color === 'X' ? 'O' : 'X'}</small></div></div>
      <button class="wc-big" id="wcGo">VÀO TRẬN NGAY</button>
      <div class="wc-note" style="margin-top:12px">Tự động vào trận sau <b id="wcGoN">5</b> giây · X luôn đi trước</div></div>`);
    let n = 5;
    const go = () => {
      clearInterval(iv); document.querySelectorAll('.wc-ov').forEach((x) => x.remove());
      ls.set(`caro.tok.${m.room}`, m.token);
      this._go(`?room=${m.room}`);
    };
    const iv = setInterval(() => {
      const el = document.getElementById('wcGoN');
      if (!el) { clearInterval(iv); return; }
      n -= 1; el.textContent = n;
      if (n <= 0) go();
    }, 1000);
    document.getElementById('wcGo').onclick = go;
  },

  _wcCeremony(last) {
    this._wcOverlay(`<div class="wc-rays"></div><div class="box wc-ceremony" style="position:relative">
      ${trophy(200)}
      <div class="kicker" style="margin-top:10px">CARO WORLD CUP #${last.edition} · ${last.size} KỲ THỦ</div>
      <h2>🏆 NHÀ VÔ ĐỊCH WORLD CUP!</h2>
      <div style="display:flex;justify-content:center;margin-top:10px">${av(last.champion, 96)}</div>
      <div class="champ">${esc(last.champion.name)}</div>
      <div style="letter-spacing:.3em;color:#ffe58a;font-weight:800">TÂN VƯƠNG CỜ CARO</div>
      ${last.runner_up ? `<div class="wc-note" style="margin-top:14px">🥈 Á quân: <b>${esc(last.runner_up.name)}</b> · ${date(last.finished_at)}</div>` : ''}
      <div class="wc-note" style="margin-top:6px">Tên nhà vô địch đã được khắc vĩnh viễn vào Bảng Vàng.</div>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:22px;flex-wrap:wrap">
        <button class="wc-big" id="wcToHall" style="padding:12px 24px;font-size:15px">🏆 XEM BẢNG VÀNG</button>
        <button class="wc-ghost" data-close>Đóng</button></div></div>`);
    confetti(7000);
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._beep(f, 0.25), i * 180));
    document.getElementById('wcToHall').onclick = () => { document.querySelectorAll('.wc-ov').forEach((x) => x.remove()); this._go('?g=hall'); };
  },

  // ── Bảng Vàng ──────────────────────────────────────────────
  async _hall() {
    const s = this._s;
    s.el.innerHTML = `<div class="gz-wrap"><div class="wc">${this._wcNav('hall')}
      <div class="wc-hero">${trophy(110)}<div><h1 class="wc-title">BẢNG VÀNG</h1><div class="wc-sub">CARO WORLD CUP · HALL OF FAME</div></div></div>
      <div id="wcHall"><div class="wc-empty">Đang mở Bảng Vàng…</div></div></div></div>`;
    this._wcBind(s.el);
    const box = s.el.querySelector('#wcHall');
    let j;
    try { j = await (await fetch(`${API}/hall`)).json(); } catch (e) {
      box.innerHTML = `<div class="wc-empty">Không tải được Bảng Vàng. <button class="wc-ghost" id="wcRetry">Thử lại</button></div>`;
      box.querySelector('#wcRetry').onclick = () => this._hall();
      return;
    }
    if (this._s !== s) return;
    if (!j.hall?.length) {
      box.innerHTML = `<div class="wc-card wc-empty">${trophy(70)}<p style="font-size:17px;color:#fff;margin:12px 0 4px"><b>Bảng Vàng còn trống.</b></p>
        <p>Chưa ai lên ngôi. Hãy là người đầu tiên khắc tên mình vào lịch sử!</p><button class="wc-big" data-go="?g=arena" style="margin-top:10px">🏟️ VÀO ĐẤU TRƯỜNG</button></div>`;
      this._wcBind(box);
      return;
    }
    box.innerHTML = `
      ${j.kings.length ? `<div class="wc-card" style="margin-bottom:16px"><h3 class="wc-h">👑 Vua danh hiệu</h3><div class="wc-podium">${j.kings.map((k, i) => `
        <span class="wc-king" data-pid="${k.id}">${['🥇', '🥈', '🥉'][i] || '🏅'} ${av(k, 28)} ${esc(k.name)} <span style="color:#f5c542">${'🏆'.repeat(Math.min(k.titles, 5))}${k.titles > 5 ? `×${k.titles}` : ''}</span></span>`).join('')}</div></div>` : ''}
      <div class="wc-card"><h3 class="wc-h">🏆 Các nhà vô địch World Cup</h3><div class="wc-hall">${j.hall.map((h, i) => `
        <div class="wc-hrow" style="animation-delay:${Math.min(i, 10) * 0.06}s;cursor:pointer" data-pid="${h.champion.id}">
          <div class="ed">WORLD CUP<b>#${h.edition}</b></div>${av(h.champion, 54)}
          <div class="who"><b>${esc(h.champion.name)}</b><div class="meta">Vô địch ${date(h.at)} · ${h.size} kỳ thủ${h.runner_up ? ` · Á quân: ${esc(h.runner_up.name)}` : ''}</div></div>
          <div class="cups" title="Tổng số cúp">🏆 × ${h.titles}</div></div>`).join('')}</div></div>`;
    box.querySelectorAll('[data-pid]').forEach((b) => { b.onclick = () => this._go(`?g=profile&id=${b.dataset.pid}`); });
  },

  // ── Hồ sơ kỳ thủ ───────────────────────────────────────────
  async _profilePage(id) {
    const s = this._s;
    s.el.innerHTML = `<div class="gz-wrap"><div class="wc">${this._wcNav(id ? '' : 'profile')}<div id="wcProf"><div class="wc-empty">Đang tải hồ sơ…</div></div></div></div>`;
    this._wcBind(s.el);
    const box = s.el.querySelector('#wcProf');
    let j;
    try {
      j = await (await fetch(`${API}/profile${id ? `?id=${encodeURIComponent(id)}` : ''}`, { headers: { 'X-Arena-Key': arenaKey() } })).json();
    } catch (e) {
      box.innerHTML = '<div class="wc-empty">Không tải được hồ sơ.</div>';
      return;
    }
    if (this._s !== s) return;
    const p = j.profile;
    if (!p) {
      box.innerHTML = `<div class="wc-card wc-empty"><p style="font-size:17px;color:#fff"><b>${id ? 'Không tìm thấy kỳ thủ này.' : 'Bạn chưa có hồ sơ đấu trường.'}</b></p>
        <p>Hồ sơ được tạo khi bạn lưu thẻ kỳ thủ hoặc tham gia World Cup lần đầu.</p><button class="wc-big" data-go="?g=arena" style="margin-top:8px">🏟️ VÀO ĐẤU TRƯỜNG</button></div>`;
      this._wcBind(box);
      return;
    }
    const tile = (k, v, gold) => `<div class="wc-stat"><small>${k}</small><b class="${gold ? 'gold' : ''}">${v}</b></div>`;
    box.innerHTML = `<div class="wc-hero" style="grid-template-columns:auto 1fr">${av(p, 110)}<div>
        <h1 class="wc-title" style="font-size:clamp(26px,5vw,44px)">${esc(p.name)}</h1>
        <div class="wc-sub" style="letter-spacing:.2em">${p.titles ? `${'🏆'.repeat(Math.min(p.titles, 5))} ${p.titles} LẦN VÔ ĐỊCH` : 'KỲ THỦ ĐẤU TRƯỜNG'}</div>
        ${id ? '' : '<div class="wc-note" style="margin-top:8px">Đổi tên và biểu tượng ở thẻ kỳ thủ trong <a href="#" data-go="?g=arena">Đấu trường</a>.</div>'}</div></div>
      <div class="wc-tiles" style="margin-bottom:16px">${tile('Lần tham dự', p.apps)}${tile('Trận thắng', p.wins)}${tile('Trận thua', p.losses)}${tile('Cúp vô địch', p.titles, true)}${tile('Thành tích tốt nhất', esc(p.best_name || '—'), true)}</div>
      <div class="wc-cols"><div class="wc-card"><h3 class="wc-h">🎖️ Danh hiệu</h3><div class="wc-badges">${p.badges.map((b) => `
        <div class="wc-bd ${b.got ? '' : 'off'}" title="${esc(b.desc)}"><i>${b.icon}</i><div><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div></div>`).join('')}</div></div>
      <div class="wc-card"><h3 class="wc-h">📜 Lịch sử thi đấu</h3><div class="wc-hist">${p.history.length ? p.history.map((h) => `
        <div><span>World Cup #${h.edition}</span><b>${esc(h.result)}${h.by ? ` <span class="wc-note">· thua ${esc(h.by)}</span>` : ''}</b></div>`).join('') : '<div class="wc-note">Chưa có giải nào kết thúc.</div>'}</div></div></div>`;
    this._wcBind(box);
  },
};
