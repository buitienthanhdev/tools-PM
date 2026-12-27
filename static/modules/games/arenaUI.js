/**
 * Caro World Cup — giao diện trắng kiểu vẽ tay (nét mực đen dày, màu phẳng, chữ viết tay Patrick Hand).
 *   /games?g=arena    → ghế chờ (trò chuyện bằng bong bóng trên avatar, ném trứng/cà chua…) rồi sơ đồ nhánh đấu
 *   /games?g=hall     → Bảng Vàng
 *   /games?g=profile  → hồ sơ của bạn (…&id=<mã> để xem người khác)
 * Phòng đấu (/games?room=MÃ) dùng _rx*: bình luận, ném đồ lên sàn (tự ẩn 3 giây), tụng kinh cầu an.
 * Máy chủ: modules/games/arena.py. Các hàm ở đây được gộp vào gamesModule (dùng chung this._s, this._go…).
 */
const API = '/api/games/arena';
const ROOM_API = '/api/games/caro/rooms';
const ASSET = '/modules/games/assets';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RULE_TEXT = { blocked: 'Chặn 2 đầu', freestyle: 'Tự do', standard: 'Chuẩn (đúng 5)', renju: 'Renju' };
const TAUNTS = ['Tớ chỉ cần dùng nửa phần sức lực 😎', 'Nút đầu hàng ở đâu ấy nhỉ? 🤔', 'Đưa cúp đây rồi đi ăn cơm 🍚', 'Run chưa? Tay run kìa 🤭',
  'Đánh nhanh còn về ngủ 😴', 'Chấp cậu 3 nước luôn 🐔', 'Hôm nay tớ đẹp nên tớ thắng ✨', 'Mẹ gọi về ăn cơm rồi, đánh lẹ 🏃',
  'Cúp này khắc tên tớ rồi 🏆', 'Ai thua thì rửa bát nhé 🍽️'];
const CHEERS = ['Cố lên!! 💪', 'Đánh hay quá 👏', 'Nước này thần sầu 🔥', 'Ối giời ơi 😱', 'Run tay rồi kìa 🤭', 'Thôi xong 💀',
  'Chặn đầu kia kìa!! 📢', 'Hồi hộp quá 😬'];
const ITEMS = { egg: ['🥚', 'Trứng', '#ffe066'], tomato: ['🍅', 'Cà chua', '#ff6b6b'], veg: ['🥬', 'Rau', '#8ce99a'],
  rock: ['🪨', 'Đá', '#adb5bd'], slipper: ['🩴', 'Dép', '#74c0fc'], flower: ['💐', 'Hoa', '#faa2c1'] };
const STICKERS = { ...ITEMS, pray: ['🙏', 'Cầu an', '#ffd43b'] };  // kéo thả: đồ ném (troll) + tụng kinh cầu an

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

// Cúp vẽ tay: vàng phẳng, viền mực đen
export const trophy = (w = 120, cls = '') => `<svg class="bo-trophy ${cls}" width="${w}" height="${Math.round(w * 1.12)}" viewBox="0 0 100 112" aria-hidden="true">
  <g stroke="#1f1f1f" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
  <path d="M25 16H11c0 15 8 23 18 24M75 16h14c0 15-8 23-18 24" fill="none"/>
  <path d="M24 9h52v18c0 17-11 30-26 32C35 57 24 44 24 27z" fill="#ffd43b"/>
  <path d="M33 15v12c0 8 4 15 9 19" fill="none" stroke="#fff" stroke-width="4" opacity=".9"/>
  <path d="M44 58h12v16H44z" fill="#ffd43b"/><path d="M31 74h38l5 13H26z" fill="#ffd43b"/>
  <rect x="21" y="87" width="58" height="15" rx="4" fill="#ff8787"/></g>
  <path d="M50 21l3.6 7.3 8 1.1-5.8 5.6 1.4 8L50 39.2 42.8 43l1.4-8-5.8-5.6 8-1.1z" fill="#fff" stroke="#1f1f1f" stroke-width="2.5" stroke-linejoin="round"/></svg>`;

const av = (p, size = 44, extra = '') => `<span class="bo-av ${p?.bot ? 'bot' : ''} ${extra}" style="--s:${size}px" ${p?.id ? `data-pid="${esc(p.id)}"` : ''}>${esc(p?.avatar || '🎯')}</span>`;
const mmss = (sec) => { const t = Math.max(0, Math.ceil(sec)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const date = (ts) => (ts ? new Date(ts * 1000).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const botTag = (p) => (p?.bot ? '<i class="bo-bot">BOT AI</i>' : '');

const DOODLES = `<svg class="bo-doodle d1" viewBox="0 0 60 60"><path d="M30 5l6 17 18 1-14 11 5 18-15-10-15 10 5-18L6 23l18-1z" fill="#ffd43b" stroke="#1f1f1f" stroke-width="3" stroke-linejoin="round"/></svg>
  <svg class="bo-doodle d2" viewBox="0 0 80 40"><path d="M10 30c-8 0-8-12 2-12 0-10 16-12 20-4 4-8 20-6 18 4 12-2 14 12 4 12z" fill="#fff" stroke="#1f1f1f" stroke-width="3" stroke-linejoin="round"/></svg>
  <svg class="bo-doodle d3" viewBox="0 0 60 60"><path d="M30 30c0-4 6-4 6 0 0 8-12 8-12 0 0-12 18-12 18 0 0 16-24 16-24 0 0-20 30-20 30 0" fill="none" stroke="#4dabf7" stroke-width="3.5" stroke-linecap="round"/></svg>
  <svg class="bo-doodle d4" viewBox="0 0 40 40"><path d="M20 4v32M4 20h32M9 9l22 22M31 9L9 31" stroke="#ff6b6b" stroke-width="3.5" stroke-linecap="round"/></svg>`;

export const ARENA_CSS = `
@font-face{font-family:'Patrick Hand';font-style:normal;font-weight:400;font-display:swap;src:url(${ASSET}/patrick-hand-vietnamese.woff2) format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}
@font-face{font-family:'Patrick Hand';font-style:normal;font-weight:400;font-display:swap;src:url(${ASSET}/patrick-hand-latin-ext.woff2) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'Patrick Hand';font-style:normal;font-weight:400;font-display:swap;src:url(${ASSET}/patrick-hand-latin.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
.bo,.bo-ov,.bo-layer,.rx-aud,.bo-chat,.bo-dock,.bo-ghost{--ink:#1f1f1f;--yellow:#ffd43b;--red:#ff6b6b;--blue:#4dabf7;--green:#51cf66;--pink:#f783ac;--paper:#fff;
  --wob:18px 24px 16px 22px/22px 16px 24px 18px;font-family:'Patrick Hand','Comic Sans MS','Segoe Print',cursive;color:var(--ink)}
.bo{position:relative;background:#fff;border:3px solid var(--ink);border-radius:26px 32px 24px 30px/30px 24px 32px 26px;padding:20px clamp(12px,3vw,32px) 30px;margin-bottom:30px;box-shadow:6px 7px 0 var(--ink);overflow:hidden;font-size:17px}
.bo-doodle{position:absolute;opacity:.9;pointer-events:none}
.bo-doodle.d1{width:46px;top:18px;right:4%;transform:rotate(14deg);animation:boBob 4s ease-in-out infinite}
.bo-doodle.d2{width:90px;top:120px;right:16%;animation:boBob 6s ease-in-out infinite reverse}
.bo-doodle.d3{width:50px;bottom:20px;left:2%}.bo-doodle.d4{width:30px;top:62%;right:2%;animation:boSpin 9s linear infinite}
@keyframes boBob{50%{transform:translateY(-8px) rotate(-6deg)}}@keyframes boSpin{to{transform:rotate(360deg)}}
.bo>*{position:relative}
.bo-nav{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.bo-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;font:inherit;font-size:18px;color:var(--ink);cursor:pointer;background:#fff;
  border:3px solid var(--ink);border-radius:var(--wob);padding:8px 16px;box-shadow:3px 4px 0 var(--ink);transition:transform .08s,box-shadow .08s;line-height:1.1;white-space:nowrap}
.bo-btn:hover{transform:translate(-1px,-2px) rotate(-1deg);box-shadow:4px 6px 0 var(--ink)}
.bo-btn:active{transform:translate(3px,4px);box-shadow:0 0 0 var(--ink)}
.bo-btn:disabled{opacity:.5;cursor:default;transform:none}
.bo-btn.y{background:var(--yellow)}.bo-btn.r{background:var(--red);color:#fff;text-shadow:1px 1px 0 var(--ink)}.bo-btn.b{background:var(--blue);color:#fff;text-shadow:1px 1px 0 var(--ink)}
.bo-btn.g{background:var(--green)}.bo-btn.sm{font-size:15px;padding:5px 11px;box-shadow:2px 3px 0 var(--ink)}
.bo-btn.big{font-size:clamp(22px,4vw,30px);padding:12px 30px;box-shadow:5px 6px 0 var(--ink)}
.bo-btn.on{background:var(--yellow)}
.bo-head{display:flex;align-items:center;gap:clamp(10px,3vw,28px);flex-wrap:wrap;padding:6px 0 10px}
.bo-title{margin:0;font-size:clamp(40px,8vw,72px);line-height:.9;font-weight:400;letter-spacing:.01em}
.bo-title span{background:linear-gradient(transparent 55%,var(--yellow) 55%,var(--yellow) 90%,transparent 90%);padding:0 6px}
.bo-sub{font-size:clamp(17px,2.6vw,22px);margin-top:6px;color:#495057}
.bo-tags{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.bo-tag{border:2.5px solid var(--ink);border-radius:999px;padding:2px 12px;font-size:15px;background:#fff}
.bo-tag.live{background:var(--red);color:#fff}.bo-tag.open{background:var(--green)}
.bo-trophy{flex:none;animation:boBob 3.5s ease-in-out infinite;filter:drop-shadow(4px 5px 0 rgba(0,0,0,.12))}
.bo-card{background:#fff;border:3px solid var(--ink);border-radius:var(--wob);padding:14px 16px;box-shadow:4px 5px 0 var(--ink)}
.bo-card.y{background:#fff9db}.bo-card.b{background:#e7f5ff}.bo-card.p{background:#fff0f6}.bo-card.g{background:#ebfbee}
.bo-h{font-size:24px;margin:0 0 10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-weight:400}
.bo-h small{font-size:16px;color:#868e96}
.bo-muted{color:#6c757d;font-size:16px;line-height:1.35}
.bo-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.bo-grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px;align-items:start;margin-top:12px}
@media(max-width:900px){.bo-grid{grid-template-columns:minmax(0,1fr)}}
.bo-count{font-size:clamp(46px,9vw,74px);line-height:1;font-variant-numeric:tabular-nums}
.bo-av{--s:44px;position:relative;display:inline-grid;place-items:center;width:var(--s);height:var(--s);font-size:calc(var(--s)*.56);line-height:1;border-radius:50%;
  background:#fff;border:3px solid var(--ink);box-shadow:2px 3px 0 var(--ink);flex:none;font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif;box-sizing:border-box}
.bo-av.bot{background:#e7f5ff}.bo-av.me{background:#fff3bf}
.bo-av.hit{animation:boHit .45s}
@keyframes boHit{20%{transform:translate(-6px,2px) rotate(-12deg)}40%{transform:translate(6px,-2px) rotate(10deg)}60%{transform:translate(-4px,0) rotate(-6deg)}}
.bo-bot{font-style:normal;font-family:system-ui,sans-serif;font-size:10px;font-weight:700;background:var(--blue);color:#fff;border:2px solid var(--ink);border-radius:6px;padding:0 4px;margin-left:4px;vertical-align:2px;letter-spacing:.04em}
.bo-bench{position:relative;padding:18px 6px 34px;margin-top:4px}
.bo-bench::after{content:"";position:absolute;left:0;right:0;bottom:6px;height:22px;border:3px solid var(--ink);border-radius:8px 10px 6px 12px;
  background:repeating-linear-gradient(90deg,#f4c27a 0 40px,#e8ae5f 40px 43px);box-shadow:3px 4px 0 var(--ink)}
.bo-seats{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:22px 10px;position:relative;z-index:1}
.bo-seat{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;cursor:default;animation:boPop .45s cubic-bezier(.2,1.6,.4,1) both;min-width:0}
.bo-seat .bo-av{transition:transform .15s}
.bo-seat:hover .bo-av{transform:rotate(-8deg) scale(1.06)}
.bo-seat b{font-weight:400;font-size:16px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#fff;border:2px solid var(--ink);border-radius:8px;padding:0 6px}
.bo-seat{position:relative}
.bo-kick{position:absolute;top:-8px;left:calc(50% + 18px);z-index:2;width:26px;height:26px;border-radius:50%;border:2.5px solid var(--ink);background:var(--red);color:#fff;
  font:700 13px/1 system-ui,sans-serif;cursor:pointer;box-shadow:1px 2px 0 var(--ink);padding:0;display:grid;place-items:center}
.bo-kick:hover{transform:scale(1.15) rotate(90deg)}
.bo-seat.empty{cursor:default;animation:none;opacity:.45}.bo-seat.empty .bo-av{border-style:dashed;box-shadow:none;color:#adb5bd;font-size:20px}
.bo-seat.empty.add{cursor:pointer;opacity:.7}.bo-seat.empty.add .bo-av{font-size:28px;color:var(--blue)}
.bo-seat.empty.add:hover{opacity:1}.bo-seat.empty.add:hover .bo-av{border-style:solid;background:#e7f5ff;box-shadow:2px 3px 0 var(--ink)}
.bo-seat .off{font-size:12px;color:#adb5bd}
@keyframes boPop{from{opacity:0;transform:translateY(16px) scale(.6)}}
.bo-chip{flex:none;font:inherit;font-size:15px;border:2.5px solid var(--ink);border-radius:999px;padding:3px 12px;background:#fff;cursor:pointer;box-shadow:2px 2px 0 var(--ink);color:var(--ink)}
.bo-chip:hover{background:#fff9db}.bo-chip:active{transform:translate(2px,2px);box-shadow:none}
.bo-input{font:inherit;font-size:17px;border:3px solid var(--ink);border-radius:12px;padding:6px 12px;background:#fff;color:var(--ink);min-width:0;flex:1}
.bo-input:focus{outline:none;background:#fff9db}
.bo-err{color:#e03131;min-height:1em;font-size:16px}
/* bong bóng truyện tranh + đồ bay */
.bo-layer{position:fixed;inset:0;pointer-events:none;z-index:8500;overflow:hidden}
.bo-bub{position:fixed;max-width:220px;background:#fff;border:3px solid var(--ink);border-radius:18px 20px 16px 22px;padding:6px 12px;font-size:17px;line-height:1.2;color:#1f1f1f;
  box-shadow:3px 4px 0 var(--ink);transform:translate(-50%,-100%);animation:boBub 4.2s ease both;text-align:center;word-break:break-word;font-family:'Patrick Hand','Comic Sans MS',cursive;z-index:8600}
.bo-bub::after{content:"";position:absolute;left:50%;bottom:-11px;width:16px;height:16px;background:#fff;border-right:3px solid #1f1f1f;border-bottom:3px solid #1f1f1f;transform:translateX(-50%) rotate(45deg)}
.bo-bub small{display:block;font-size:13px;color:#868e96}
@keyframes boBub{0%{opacity:0;transform:translate(-50%,-80%) scale(.4)}8%{opacity:1;transform:translate(-50%,-100%) scale(1.08)}12%{transform:translate(-50%,-100%) scale(1)}85%{opacity:1}100%{opacity:0;transform:translate(-50%,-112%)}}
.bo-fly{position:fixed;font-size:34px;line-height:1;transform:translate(-50%,-50%);font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif}
.bo-splat{position:fixed;transform:translate(-50%,-50%);animation:boSplat 1.3s ease-out forwards}
@keyframes boSplat{0%{transform:translate(-50%,-50%) scale(.2)}15%{transform:translate(-50%,-50%) scale(1.15)}70%{opacity:1}100%{opacity:0;transform:translate(-50%,-30%) scale(1)}}
/* sơ đồ nhánh đấu */
.bo-tree{position:relative;overflow-x:auto;overflow-y:hidden;padding-bottom:6px}
.bo-tree-in{position:relative;margin:0 auto}
.bo-tree svg.lines{position:absolute;left:0;top:0;overflow:visible}
.bo-lvl{position:absolute;left:0;transform:translateY(-50%);border:3px solid var(--red);color:var(--ink);background:#fff;border-radius:6px 9px 7px 8px;padding:1px 8px;font-size:17px;white-space:nowrap;z-index:2;line-height:1.1;text-align:center}
.bo-lvl small{display:block;font-size:12px;color:#868e96}
.bo-tp{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;transition:left .9s cubic-bezier(.3,1.4,.5,1),top .9s cubic-bezier(.3,1.4,.5,1);z-index:3}
.bo-tp b{font-weight:400;font-size:14px;background:#fff;border:2px solid var(--ink);border-radius:7px;padding:0 5px;margin-top:2px;max-width:92px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;position:absolute;top:100%}
.bo-tp.out .bo-av{filter:grayscale(1);opacity:.75}
.bo-tp.out::before,.bo-tp.out::after{content:"";position:absolute;left:50%;top:50%;width:120%;height:5px;background:#e03131;border-radius:3px;transform:translate(-50%,-50%) rotate(45deg);box-shadow:0 0 0 1.5px #fff;z-index:2}
.bo-tp.out::after{transform:translate(-50%,-50%) rotate(-45deg)}
.bo-tp.champ .bo-av{background:var(--yellow)}
.bo-tp.champ .crown{position:absolute;bottom:100%;font-size:26px;animation:boBob 2s ease-in-out infinite}
.bo-tp.mine .bo-av{background:#fff3bf}
.bo-node{position:absolute;transform:translate(-50%,-50%);z-index:2;font-size:14px;border:2.5px solid var(--ink);border-radius:999px;background:#fff;padding:0 8px;white-space:nowrap;line-height:1.3}
.bo-node.live{background:var(--red);color:#fff;cursor:pointer;animation:boPulse 1.2s ease-in-out infinite}
.bo-node.wait{background:#fff9db}
@keyframes boPulse{50%{transform:translate(-50%,-50%) scale(1.12)}}
.bo-vs{font-size:30px;color:var(--red);transform:rotate(-8deg);display:inline-block;text-shadow:2px 2px 0 var(--ink)}
.bo-mymatch{display:flex;align-items:center;justify-content:center;gap:clamp(10px,3vw,26px);flex-wrap:wrap;text-align:center}
.bo-fighter{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:19px;min-width:90px}
/* lớp phủ */
.bo-ov{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:rgba(255,255,255,.93);padding:16px;overflow:auto;animation:boFade .25s both}
@keyframes boFade{from{opacity:0}}
.bo-ov .box{width:min(720px,100%);text-align:center;background:#fff;border:3px solid var(--ink);border-radius:26px 32px 24px 30px/30px 24px 32px 26px;box-shadow:7px 8px 0 var(--ink);padding:22px clamp(14px,4vw,34px);position:relative;animation:boPop .4s cubic-bezier(.2,1.5,.4,1) both;box-sizing:border-box}
.bo-ov h2{font-size:clamp(32px,6vw,52px);font-weight:400;margin:4px 0 8px;line-height:1}
.bo-ov h2 span{background:linear-gradient(transparent 55%,var(--yellow) 55%,var(--yellow) 92%,transparent 92%);padding:0 6px}
.bo-avpick{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:8px;margin:12px 0}
.bo-avpick button{height:52px;border:3px solid var(--ink);border-radius:50%;background:#fff;font-size:26px;cursor:pointer;box-shadow:2px 3px 0 var(--ink);font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif;transition:transform .1s;padding:0}
.bo-avpick button:hover{transform:scale(1.1) rotate(-8deg)}.bo-avpick button.on{background:var(--yellow);transform:scale(1.12)}
.bo-roll{display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin:14px 0}
.bo-roll>span{animation:boRoll .35s ease-in-out infinite alternate}
@keyframes boRoll{from{transform:translateY(0) rotate(-14deg)}to{transform:translateY(-16px) rotate(14deg)}}
.bo-slot{display:inline-grid;place-items:center;width:78px;height:78px;border:3px solid var(--ink);border-radius:var(--wob);background:#fff9db;box-shadow:3px 4px 0 var(--ink);overflow:hidden;font-size:42px;font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif}
.bo-pairs{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin-top:14px}
.bo-pair{display:flex;align-items:center;justify-content:space-between;gap:8px;border:3px solid var(--ink);border-radius:var(--wob);padding:8px 10px;background:#fff;box-shadow:3px 4px 0 var(--ink);opacity:0;animation:boDeal .5s cubic-bezier(.2,1.5,.4,1) forwards}
.bo-pair span{display:flex;align-items:center;gap:6px;min-width:0}.bo-pair b{font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:90px}
@keyframes boDeal{from{opacity:0;transform:translateY(-30px) rotate(-8deg) scale(.7)}to{opacity:1;transform:none}}
.bo-rays{position:fixed;left:50%;top:40%;width:1100px;height:1100px;margin:-550px 0 0 -550px;background:repeating-conic-gradient(#fff3bf 0 9deg,#fff 9deg 18deg);border-radius:50%;animation:boSpin 40s linear infinite;pointer-events:none}
.bo-ceremony .bo-trophy{width:min(190px,42vw);height:auto;animation:boRise 1s cubic-bezier(.2,1.4,.4,1) both,boBob 3s 1s ease-in-out infinite}
@keyframes boRise{from{opacity:0;transform:translateY(60px) scale(.5) rotate(-20deg)}}
.bo-confetti{position:fixed;inset:0;pointer-events:none;z-index:9001}
.bo-hall{display:grid;gap:12px}
.bo-hrow{display:grid;grid-template-columns:74px auto 1fr auto;gap:12px;align-items:center;border:3px solid var(--ink);border-radius:var(--wob);padding:10px 14px;background:#fff;box-shadow:4px 5px 0 var(--ink);cursor:pointer;animation:boPop .4s both}
.bo-hrow:first-child{background:#fff9db}
.bo-hrow .ed{text-align:center;line-height:1}.bo-hrow .ed b{display:block;font-size:30px;font-weight:400;color:var(--red)}
.bo-hrow .who b{font-size:22px;font-weight:400}.bo-hrow .cups{font-size:22px;white-space:nowrap}
@media(max-width:560px){.bo-hrow{grid-template-columns:56px auto 1fr}.bo-hrow .cups{grid-column:1/-1;text-align:right}}
.bo-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}
.bo-tile{border:3px solid var(--ink);border-radius:var(--wob);padding:8px 12px;background:#fff;box-shadow:3px 4px 0 var(--ink)}
.bo-tile small{font-size:15px;color:#868e96;display:block}.bo-tile b{font-weight:400;font-size:32px;line-height:1.1}
.bo-badges{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
.bo-bd{display:flex;gap:10px;align-items:center;border:3px solid var(--ink);border-radius:var(--wob);padding:8px 12px;background:#fff9db;box-shadow:3px 4px 0 var(--ink)}
.bo-bd i{font-style:normal;font-size:32px;font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif}.bo-bd b{font-weight:400;font-size:18px;display:block}.bo-bd span{font-size:14px;color:#6c757d}
.bo-bd.off{background:#f8f9fa;filter:grayscale(1);opacity:.5;box-shadow:none;border-style:dashed}
.bo-hist{display:grid;gap:6px}.bo-hist div{display:flex;justify-content:space-between;gap:10px;border-bottom:2px dashed #dee2e6;padding:4px 2px}
.bo-empty{text-align:center;padding:24px 10px}
@media(max-width:640px){.bo{font-size:16px}.bo-head>.bo-trophy{width:80px;height:auto}.bo-seats{grid-template-columns:repeat(auto-fill,minmax(78px,1fr))}.bo-seat .bo-av{--s:52px!important}}
/* phòng đấu: khu cổ vũ */
/* bố cục đấu trường: nội dung bên trái, chat chung bên phải */
.bo-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start;margin-top:4px}
@media(max-width:900px){.bo-layout{grid-template-columns:minmax(0,1fr)}}
.bo-lobbyhead{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:space-between}
.bo-lobbyhead .bo-h{margin:0}
.bo-hostbox{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:17px}
.bo-hostbox small{color:#6c757d;font-size:15px;max-width:220px;line-height:1.2}
.bo-status{text-align:center;font-size:20px;padding:10px 14px;margin-bottom:14px}
.bo-tag.btn{cursor:pointer;font:inherit;font-size:15px;color:var(--ink)}.bo-tag.btn:hover{background:#fff9db}
/* khung chat chung */
.bo-chat{background:#fff;border:3px solid var(--ink);border-radius:var(--wob);box-shadow:4px 5px 0 var(--ink);display:flex;flex-direction:column;height:min(520px,70vh);min-height:300px;font-size:16px;box-sizing:border-box}
.bo-chat-h{padding:8px 14px;border-bottom:3px dashed #dee2e6;font-size:21px;display:flex;align-items:center;gap:6px}
.bo-chat-h small{font-size:14px;color:#868e96;margin-left:auto}
.bo-chat-list{flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px;scrollbar-width:thin}
.bo-cm{display:flex;gap:7px;align-items:flex-start;animation:boPop .3s both}
.bo-cm .bo-av{--s:30px;border-width:2px;box-shadow:1px 2px 0 var(--ink)}
.bo-cm div{background:#f1f3f5;border:2px solid var(--ink);border-radius:4px 14px 14px 14px;padding:2px 10px 3px;min-width:0;word-break:break-word;line-height:1.25}
.bo-cm small{display:block;font-size:12px;color:#868e96;line-height:1.2}
.bo-cm.mine{flex-direction:row-reverse}.bo-cm.mine div{background:#fff3bf;border-radius:14px 4px 14px 14px}
.bo-cs{font-size:14px;color:#868e96;text-align:center;line-height:1.3;animation:boPop .3s both}.bo-cs b{font-weight:400;color:#495057}
.bo-chat-in{display:flex;gap:6px;padding:8px;border-top:3px dashed #dee2e6}
.bo-chat-in .bo-input{font-size:16px;padding:5px 10px}
/* dock: chỉ 2 nút — sticker và câu nói nhanh */
.bo-dock{position:fixed;bottom:22px;left:24px;z-index:8000;display:flex;gap:10px;align-items:flex-end}
.bo-dk{width:58px;height:58px;border-radius:50%;border:3px solid var(--ink);background:var(--yellow);font-size:27px;box-shadow:3px 4px 0 var(--ink);cursor:pointer;padding:0;transition:transform .1s;font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif}
.bo-dk:hover{transform:translateY(-2px) rotate(-6deg)}.bo-dk.on{background:var(--red)}
.bo-pop{position:absolute;bottom:74px;left:0;background:#fff;border:3px solid var(--ink);border-radius:var(--wob);box-shadow:4px 5px 0 var(--ink);padding:10px 12px;width:max-content;max-width:min(540px,calc(100vw - 48px));animation:boPop .25s both}
.bo-pop[hidden]{display:none}
.bo-tray{display:flex;gap:8px;flex-wrap:wrap}
.bo-stk{display:grid;place-items:center;width:56px;height:56px;font-size:31px;border:3px solid var(--ink);border-radius:var(--wob);background:#fff;cursor:grab;box-shadow:2px 3px 0 var(--ink);
  touch-action:none;user-select:none;-webkit-user-select:none;transition:transform .1s;font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif}
.bo-stk:hover{transform:rotate(-12deg) scale(1.08)}.bo-stk.pray{background:#fff9db}
.bo-pop .hint{font-size:14px;color:#868e96;margin-top:8px;max-width:360px}
.bo-quick{display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-height:min(340px,50vh);overflow:auto}
.bo-quick .bo-chip{text-align:left}
.bo-ghost{position:fixed;z-index:9500;font-size:46px;pointer-events:none;transform:translate(-50%,-60%) rotate(-12deg);filter:drop-shadow(3px 4px 0 rgba(0,0,0,.25));font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif}
.bo-drop{outline:4px dashed #ff6b6b!important;outline-offset:3px}
.bo-toast{transform:translate(-50%,0)!important;animation:boFade .25s both!important}
.bo-toast::after{display:none}
@media(max-width:640px){.bo-dock{bottom:84px;left:14px!important}.bo-dk{width:52px;height:52px}}
/* phòng đấu: hàng ghế khán giả, chat */
.rx-aud{margin-top:14px;border:3px solid var(--ink);border-radius:var(--wob);background:#fff;box-shadow:4px 5px 0 var(--ink);padding:10px 14px 0;font-size:16px}
.rx-aud .bo-h{font-size:20px;margin:0}
.rx-audhead{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.bo-dock.inline{position:relative;bottom:auto;left:auto!important;z-index:20}
.bo-dock.inline .bo-dk{width:50px;height:50px;font-size:24px}
.rx-aud .bo-bench{padding:14px 4px 32px}
.rx-aud .bo-seats{grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:14px 8px}
.rx-aud .bo-seat:not(.empty) .bo-av{animation:rxLook 3.2s ease-in-out infinite}
.rx-aud .bo-seat:nth-child(2n) .bo-av{animation-delay:-1.4s}
@keyframes rxLook{50%{transform:translateY(-4px) rotate(-5deg)}}
.cr-sidecol{display:flex;flex-direction:column;gap:12px;min-width:0}
.rx-chat{height:340px;min-height:0}
.cr-player.hit{animation:boHit .45s}
.rx-stick{position:absolute;z-index:4;transform:translate(-50%,-50%);pointer-events:none;animation:rxStick 3s ease forwards;font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif}
@keyframes rxStick{0%{transform:translate(-50%,-50%) scale(.3)}10%{transform:translate(-50%,-50%) scale(1.2)}18%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0}}
.cr-player.pray{box-shadow:0 0 0 4px #ffd43b,0 0 26px 6px rgba(255,212,59,.8)!important;transition:box-shadow .3s}
.rx-lotus{position:fixed;font-size:26px;pointer-events:none;z-index:8600;animation:rxRise 2.4s ease-out both;font-family:"Segoe UI Emoji","Apple Color Emoji",sans-serif}
@keyframes rxRise{from{opacity:1;transform:translate(-50%,0) scale(.6)}to{opacity:0;transform:translate(calc(-50% + var(--dx)),-120px) scale(1.2)}}
.gz-modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px}
.gz-mode{display:flex;gap:12px;align-items:center;padding:14px 16px;border-radius:16px;border:1px solid var(--border-primary);background:var(--bg-surface);cursor:pointer;font:inherit;color:inherit;text-align:left;transition:transform .15s,box-shadow .15s}
.gz-mode:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(0,0,0,.12)}
.gz-mode i{font-style:normal;font-size:30px}.gz-mode b{display:block;font-size:15px}
.gz-mode.wcm{background:#ffd43b;color:#1f1f1f;border:3px solid #1f1f1f;box-shadow:4px 5px 0 #1f1f1f;font-family:'Patrick Hand','Comic Sans MS',cursive;font-size:17px}.gz-mode.wcm b{font-size:21px;font-weight:400}
.cr-arena{display:flex;align-items:center;gap:8px;padding:6px 12px;border:3px solid #1f1f1f;border-radius:14px 18px 12px 16px;background:#ffd43b;color:#1f1f1f;font-family:'Patrick Hand','Comic Sans MS',cursive;font-size:19px;box-shadow:3px 4px 0 #1f1f1f}
.cr-result{border:3px solid #1f1f1f;border-radius:18px 24px 16px 22px;padding:14px;text-align:center;background:#fff9db;color:#1f1f1f;box-shadow:4px 5px 0 #1f1f1f;font-family:'Patrick Hand','Comic Sans MS',cursive;font-size:18px}
.cr-result b{display:block;font-size:28px;font-weight:400;margin-bottom:4px}
`;

function confetti(ms = 6000) {
  const cv = document.createElement('canvas');
  cv.className = 'bo-confetti';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
  const colors = ['#ffd43b', '#ff6b6b', '#4dabf7', '#51cf66', '#f783ac', '#845ef7'];
  const ps = Array.from({ length: 160 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H, w: 8 + Math.random() * 8, h: 10 + Math.random() * 10,
    vx: -1.5 + Math.random() * 3, vy: 2 + Math.random() * 3.5, r: Math.random() * 6, vr: -0.2 + Math.random() * 0.4, c: colors[(Math.random() * colors.length) | 0] }));
  const t0 = performance.now();
  const step = (t) => {
    if (!cv.isConnected) return;
    ctx.clearRect(0, 0, W, H);
    const fade = Math.min(1, (ms - (t - t0)) / 800);
    for (const p of ps) {
      p.x += p.vx + Math.sin((t + p.r * 400) / 600); p.y += p.vy; p.r += p.vr;
      if (p.y > H + 20 && t - t0 < ms - 1500) { p.y = -20; p.x = Math.random() * W; }
      ctx.save(); ctx.globalAlpha = Math.max(0, fade); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c; ctx.strokeStyle = '#1f1f1f'; ctx.lineWidth = 1.5;
      const hh = p.h * Math.abs(Math.cos(p.r));
      ctx.fillRect(-p.w / 2, -hh / 2, p.w, hh); ctx.strokeRect(-p.w / 2, -hh / 2, p.w, hh); ctx.restore();
    }
    if (t - t0 < ms) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}

const layer = () => {
  let l = document.querySelector('.bo-layer');
  if (!l) { l = document.createElement('div'); l.className = 'bo-layer'; document.body.appendChild(l); }
  return l;
};
const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, h: r.height }; };
const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
const findAv = (pid) => [...document.querySelectorAll(`#boBody [data-pid="${CSS.escape(pid)}"]`)].find(visible);

function bubbleAt(el, text, sub) {
  const c = center(el);
  const b = document.createElement('div');
  b.className = 'bo-bub';
  b.style.left = `${Math.min(innerWidth - 115, Math.max(115, c.x))}px`;
  b.style.top = `${Math.max(70, c.top - 12)}px`;
  b.innerHTML = `${sub ? `<small>${esc(sub)}</small>` : ''}${esc(text)}`;
  layer().appendChild(b);
  setTimeout(() => b.remove(), 4300);
}

function splatSvg(color, size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><path d="M50 8c8 0 9 14 16 12s14-10 18-2-6 14 0 20 18 4 15 14-16 4-16 12 12 14 4 20-14-4-20 4-2 16-12 16-8-12-16-14-16 8-22 0 6-16-2-20-18-2-16-12 14-6 12-14S6 28 14 22s14 6 20 0S42 8 50 8z" fill="${color}" stroke="#1f1f1f" stroke-width="4" stroke-linejoin="round"/></svg>`;
}

function splatAt(item, pt) {
  const color = (STICKERS[item] || ITEMS.tomato)[2];
  const s = document.createElement('div');
  s.className = 'bo-splat';
  s.style.left = `${pt.x}px`; s.style.top = `${pt.y}px`;
  s.innerHTML = item === 'flower' ? '<span style="font-size:46px">💖</span>' : splatSvg(color, item === 'rock' || item === 'slipper' ? 56 : 74);
  layer().appendChild(s);
  setTimeout(() => s.remove(), 1350);
}

function lotusAt(pt) {
  for (let i = 0; i < 6; i += 1) {
    const l = document.createElement('div');
    l.className = 'rx-lotus'; l.textContent = i % 2 ? '🪷' : '🙏';
    l.style.left = `${pt.x + (i - 3) * 22}px`; l.style.top = `${pt.y}px`; l.style.setProperty('--dx', `${(i - 3) * 14}px`);
    l.style.animationDelay = `${i * 0.12}s`;
    document.body.appendChild(l);
    setTimeout(() => l.remove(), 3200);
  }
}

function shake(el) {
  if (!el) return;
  el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
}

// đồ bay vòng cung từ `from` tới `to`; chạm đích thì gọi onLand
function flyItem(item, from, to, onLand) {
  const f = document.createElement('div');
  f.className = 'bo-fly';
  f.textContent = (STICKERS[item] || ITEMS.tomato)[0];
  f.style.left = `${from.x}px`; f.style.top = `${from.y}px`;
  layer().appendChild(f);
  const dx = to.x - from.x, dy = to.y - from.y, arc = -Math.min(220, 80 + Math.hypot(dx, dy) * 0.3);
  f.animate([
    { transform: 'translate(-50%,-50%) rotate(0deg) scale(.8)' },
    { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 + arc}px)) rotate(300deg) scale(1.3)` },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(620deg) scale(1)` },
  ], { duration: 650, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'forwards' });
  setTimeout(() => { f.remove(); onLand?.(); }, 650);  // hẹn giờ thay vì onfinish: tab nền có thể làm chậm hoạt ảnh
}

// toạ độ màn hình ↔ % trong một khung (chỗ thả sticker gửi lên máy chủ theo %, máy khác vẽ lại theo khung của họ)
const pctIn = (el, x, y) => {
  const r = el.getBoundingClientRect();
  const c = (v) => Math.max(0, Math.min(100, Math.round(v * 1000) / 10));
  return { x: c((x - r.left) / r.width), y: c((y - r.top) / r.height) };
};
const ptIn = (el, p) => { const r = el.getBoundingClientRect(); return { x: r.left + (r.width * p.x) / 100, y: r.top + (r.height * p.y) / 100 }; };

function toast(text) {
  const b = document.createElement('div');
  b.className = 'bo-bub bo-toast';
  b.style.left = '50%'; b.style.top = `${innerHeight - 170}px`;
  b.textContent = text;
  layer().appendChild(b);
  setTimeout(() => b.remove(), 2600);
}

const chatShell = (placeholder) => `<div class="bo-chat-h">💬 Chat chung <small data-chat-n></small></div>
  <div class="bo-chat-list" data-chat-list><div class="bo-cs" data-chat-empty>Chưa ai nói gì… mở màn đi! 😄</div></div>
  <div class="bo-chat-in"><input class="bo-input" data-chat-in maxlength="80" placeholder="${esc(placeholder)}"><button class="bo-btn sm b" data-chat-send>Gửi</button></div>`;

function chatLine(e, mine) {
  if (e.kind === 'chat') return `<div class="bo-cm ${mine ? 'mine' : ''}">${av({ ...e.from, id: undefined }, 30)}<div><small>${esc(e.from.name)}</small>${esc(e.text)}</div></div>`;
  if (e.kind === 'pray') return `<div class="bo-cs">🙏 <b>${esc(e.from.name)}</b> tụng kinh cầu an${e.to_name ? ` cho <b>${esc(e.to_name)}</b>` : ''}</div>`;
  const it = ITEMS[e.item] || ITEMS.tomato;
  return `<div class="bo-cs">${it[0]} <b>${esc(e.from.name)}</b> ném ${it[1].toLowerCase()} ${e.to_name ? `vào <b>${esc(e.to_name)}</b>` : 'lên sàn'}</div>`;
}

function chatAdd(box, html) {
  const list = box?.querySelector('[data-chat-list]');
  if (!list) return;
  list.querySelector('[data-chat-empty]')?.remove();
  const stick = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  list.insertAdjacentHTML('beforeend', html);
  while (list.children.length > 80) list.firstChild.remove();
  if (stick) list.scrollTop = list.scrollHeight;
}

export const arenaMethods = {
  _boNav(active) {
    const tabs = [['arena', '🏟️ Đấu trường'], ['hall', '🏆 Bảng Vàng'], ['profile', '👤 Hồ sơ']];
    return `<div class="bo-nav"><button class="bo-btn sm" data-go="?g=caro">← Cờ Caro</button>
      ${tabs.map(([g, t]) => `<button class="bo-btn sm ${active === g ? 'on' : ''}" data-go="?g=${g}">${t}</button>`).join('')}</div>`;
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
    document.querySelectorAll('.bo-ov,.bo-confetti').forEach((n) => n.remove());
    this._dropDocks();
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
    s.el.innerHTML = `<div class="gz-wrap"><div class="bo" id="bo">${DOODLES}${this._boNav('arena')}
      <div class="bo-head">${trophy(118)}<div style="flex:1;min-width:220px">
        <h1 class="bo-title"><span>Caro World Cup</span></h1><div class="bo-sub">Đấu trường cờ caro — ai sẽ ôm cúp về nhà? 🏆</div>
        <div class="bo-tags" id="boTags"></div></div></div>
      <div class="bo-layout"><div id="boBody"><div class="bo-empty bo-muted">Đang mở cửa đấu trường… 🏃</div></div>
        <aside class="bo-chat" id="boChat">${chatShell('Nói gì đó với cả đấu trường…')}</aside></div></div></div>`;
    this._wcBind(s.el);
    const a = s.arena = { ctrl: new AbortController(), alive: true, v: -1, st: null, recv: 0, ev: null, pos: {} };
    this._chatBind(s.el.querySelector('#boChat'), (text) => this._wcSay(text));
    this._dock(TAUNTS, (text) => this._wcSay(text), {
      target: (el) => {
        const avEl = el?.closest('#boBody [data-pid]');
        if (avEl) return { hl: avEl, to: avEl.dataset.pid };
        return el?.closest('#boBody') ? { spot: true } : null;
      },
      fire: (item, t, x, y) => this._wcDrop(item, t, x, y),
    });

    a.tick = setInterval(() => this._wcClock(), 250);
    // Thoát/đóng/tải lại trang = rời ghế chờ (máy chủ đợi vài giây: tải lại xong quay về thì vẫn giữ ghế)
    if (!this._wcUnload) {
      this._wcUnload = () => {
        if (!this._wcSeated) return;  // nhớ cả khi đang ở tab Bảng Vàng/Hồ sơ
        navigator.sendBeacon(`${API}/leave`, new Blob([JSON.stringify({ key: arenaKey(), soft: true })], { type: 'application/json' }));
      };
      window.addEventListener('pagehide', this._wcUnload);
    }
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
        if (changed) this._wcApply(a, j);
        if (!j.waited && !changed) await sleep(1500);
      } catch (e) {
        if (!a.alive) return;
        if (++fails === 3 && !a.st) {
          const b = this._s?.el.querySelector('#boBody');
          if (b) b.innerHTML = `<div class="bo-empty">Không kết nối được máy chủ. Đang thử lại… 🔌<br><small class="bo-muted">${esc(e.message)}</small></div>`;
        }
        await sleep(2000);
      }
    }
  },

  _wcSig(st) {  // phần cần vẽ lại (bỏ qua sự kiện/đồng hồ) → chat, ném đồ không làm vẽ lại cả trang
    const t = st.tournament;
    return JSON.stringify([t.tid, t.status, t.players.map((p) => [p.id, p.name, p.avatar, p.online, p.ready]), t.host,
      t.rounds.map((r) => r.matches.map((m) => [m.status, m.winner, m.a?.id, m.b?.id, m.game_no])), t.next_in != null,
      st.me, st.champion?.tid, st.last?.tid]);
  },

  _wcApply(a, st) {
    const prev = a.st;
    a.st = st;
    this._wcSeated = !!st.me?.registered && st.tournament.status === 'registration';
    const t = st.tournament, me = st.me || {};
    if (!this._s) return;
    const sig = this._wcSig(st);
    const redraw = sig !== a.sig;
    a.sig = sig;
    if (redraw) a.recv = performance.now();
    if (me.match) ls.set(`caro.tok.${me.match.room}`, me.match.token);  // token ghế để vào phòng đấu với tư cách kỳ thủ
    if (st.last && ls.get('caro.wc.cer') !== st.last.tid && Date.now() / 1000 - st.last.finished_at < 1800) {
      ls.set('caro.wc.cer', st.last.tid);
      this._wcCeremony(st.last);
    }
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
    if (t.status === 'running' && ls.get('caro.wc.draw') !== t.tid && st.now - (t.started || 0) < 90) {
      ls.set('caro.wc.draw', t.tid);
      this._wcDrawShow(t, matchShow);
    } else if (matchShow) matchShow();
    if (prev && t.status === 'registration' && t.players.length > prev.tournament.players.length) this._beep(520);
    if (redraw) this._wcRender();
    // sự kiện: lần đầu tải trang thì đổ lịch sử vào khung chat (không diễn), về sau mới diễn bong bóng / sticker
    const evs = st.events || [];
    if (a.ev == null) {
      const chat = this._s.el.querySelector('#boChat');
      evs.forEach((e) => chatAdd(chat, chatLine(e, e.from?.id === me.id)));
      a.ev = evs.reduce((m, e) => Math.max(m, e.id), 0);
    }
    evs.filter((e) => e.id > a.ev).forEach((e, i) => setTimeout(() => this._wcEvent(e), i * 250));
    a.ev = Math.max(a.ev, ...evs.map((e) => e.id));

    this._wcOnboard(st);
  },

  _wcEvent(e) {
    const a = this._s?.arena;
    if (!a?.st) return;
    const myId = a.st.me?.id;
    chatAdd(this._s.el.querySelector('#boChat'), chatLine(e, e.from?.id === myId));
    if (e.kind === 'chat') {
      const el = findAv(e.from.id);
      if (el) bubbleAt(el, e.text, e.from.name);
      this._beep(990, 0.04);
    } else if (e.from?.id !== myId) {
      this._wcFx(e, false);  // sticker của mình đã diễn ngay lúc thả
    }
  },

  // Diễn một sticker ở đấu trường: vào avatar (e.to) hoặc một chỗ trong khu đấu trường (e.x, e.y theo %)
  _wcFx(e, local) {
    const body = this._s?.el.querySelector('#boBody');
    const tgt = e.to ? findAv(e.to) : null;
    if (!body || (e.to && !tgt)) return;
    const pt = tgt ? center(tgt) : ptIn(body, e);
    if (e.kind === 'pray') {
      lotusAt(pt);
      if (tgt) bubbleAt(tgt, `Nam mô A Di Đà Phật… phù hộ ${e.to_name || ''} 🙏`, `${e.from.name} tụng kinh cầu an`);
      [0, 380, 760].forEach((d) => setTimeout(() => this._beep(820, 0.05), d));  // mõ cốc cốc
      return;
    }
    const land = () => {
      splatAt(e.item, pt);
      if (e.to) shake(findAv(e.to));
      this._beep(e.item === 'flower' ? 1200 : 140, 0.12);
    };
    if (local) { land(); return; }
    const src = e.from?.id && findAv(e.from.id);
    flyItem(e.item, src ? center(src) : { x: pt.x, y: innerHeight + 30 }, pt, land);
  },

  async _wcSay(text) {
    if (!text) return;
    try { await this._wcPost('/react', { kind: 'chat', text }); } catch (e) { this._wcErr(e); }
  },

  _wcErr(e) {
    if (/thẻ kỳ thủ/.test(e.message) && this._s?.arena?.st) this._wcOnboard(this._s.arena.st, true);
    else toast(e.message);
  },

  async _wcDrop(item, t, x, y) {
    const a = this._s?.arena;
    if (!a?.st) return;
    if (!t) { toast('Kéo sticker thả vào avatar hoặc khu đấu trường nhé 🎯'); return; }
    const kind = item === 'pray' ? 'pray' : 'throw';
    const where = t.to ? { to: t.to } : pctIn(this._s.el.querySelector('#boBody'), x, y);
    const me = a.st.me || {};
    const toName = t.to ? this._wcAllPlayers().find((p) => p.id === t.to)?.name : '';
    this._wcFx({ kind, item, ...where, to_name: toName, from: { id: me.id, name: me.name || 'Bạn' } }, true);
    try { await this._wcPost('/react', { kind, ...(kind === 'throw' ? { item } : {}), ...where }); } catch (e) { this._wcErr(e); }
  },

  _wcAllPlayers() {
    const t = this._s?.arena?.st?.tournament;
    if (!t) return [];
    const map = new Map(t.players.map((p) => [p.id, p]));
    t.rounds.forEach((r) => r.matches.forEach((m) => [m.a, m.b].forEach((p) => p && map.set(p.id, p))));
    return [...map.values()];
  },

  _wcRender() {
    const s = this._s, a = s?.arena, st = a?.st;
    if (!st) return;
    const t = st.tournament;
    s.el.querySelector('#boTags').innerHTML = `<span class="bo-tag">World Cup #${t.edition}</span>
      ${t.status === 'running' ? '<span class="bo-tag live">● Đang thi đấu</span>' : '<span class="bo-tag open">Đang mở ghế chờ</span>'}
      <button class="bo-tag btn" id="boRules">📜 Luật chơi</button>
      ${st.champion ? `<button class="bo-tag btn" id="boChamp" style="background:#fff9db">👑 Đương kim: ${esc(st.champion.champion.name)}</button>` : ''}`;
    s.el.querySelector('#boRules').onclick = () => this._wcRules(st);
    const ch = s.el.querySelector('#boChamp');
    if (ch) ch.onclick = () => (st.last ? this._wcCeremony(st.last) : this._go('?g=hall'));
    const body = s.el.querySelector('#boBody');
    body.innerHTML = t.status === 'registration' ? this._wcLobbyHtml(st) : this._wcRunningHtml(st);
    const named = !!(st.me?.name && st.me.name !== 'Kỳ thủ');
    s.el.querySelector('#boChat [data-chat-in]').placeholder = named ? 'Nói gì đó với cả đấu trường…' : 'Lưu thẻ kỳ thủ để chat…';
    s.el.querySelector('#boChat [data-chat-n]').textContent = t.status === 'registration' ? `${t.players.length} người trong ghế` : `${t.size} kỳ thủ`;
    this._wcBindBody(body);
    this._wcFlip();
    this._wcClock();
  },

  _wcRules(st) {
    this._wcOverlay(`<div class="box" style="text-align:left"><h2 style="text-align:center"><span>Luật chơi</span> 📜</h2>
      <div style="font-size:19px;line-height:1.5">
      • Lưu thẻ là vào <b>ghế chờ</b>, không giới hạn thời gian. Bấm ghế trống để mời <b>Bot AI</b>.<br>
      • <b>Chủ phòng</b> 👑 (người vào ghế sớm nhất) bấm <b>Battle</b>: thiếu thì bot vào cho đủ ${st.settings.min} rồi ghép trận ngẫu nhiên.<br>
      • ${RULE_TEXT[st.settings.rule]}, bàn ${st.settings.size}×${st.settings.size}, ${st.settings.timer} giây mỗi nước. Thua là về, số lẻ thì có người <b>miễn đấu</b>.<br>
      • Đánh xong 10 giây tự về đây, chờ cả vòng xong mới sang vòng mới. Không vào trận đúng hẹn là xử thua, hoà thì đánh lại.<br>
      • Bấm 🎭 rồi <b>kéo thả sticker</b> vào avatar hay chỗ bất kì để troll 🍅 hoặc tụng kinh cầu an 🙏. Bấm 💬 để chọn câu nói nhanh.</div>
      <div style="text-align:center;margin-top:14px"><button class="bo-btn y" data-close>Hiểu rồi!</button></div></div>`);
  },

  _wcLobbyHtml(st) {
    const t = st.tournament, me = st.me || {};
    const seats = Math.min(t.capacity, Math.max(8, t.players.length + 2));
    const host = t.players.find((p) => p.id === t.host);
    const isHost = !!me.id && me.id === t.host;
    const short = Math.max(0, st.settings.min - t.players.filter((p) => p.ready).length);
    const hostBox = isHost
      ? `<button class="bo-btn r" id="boBattle">⚔️ BATTLE!</button><small>${short ? `thiếu ${short} người, bấm là Bot AI vào cho đủ ${st.settings.min} 🤖` : 'đủ người rồi, bấm là vô!'}</small>`
      : host ? `<span>👑 Chủ phòng <b style="font-weight:400;background:#fff3bf;padding:0 4px;border-radius:6px">${esc(host.name)}</b> · chờ bấm Battle ☕</span>`
        : '<span class="bo-muted">Ai vào ghế đầu tiên sẽ làm chủ phòng 👑</span>';
    return `<div class="bo-card">
        <div class="bo-lobbyhead"><h3 class="bo-h">🪑 Ghế chờ <small>${t.players.length}/${t.capacity}</small></h3><div class="bo-hostbox">${hostBox}</div></div>
        <div class="bo-err" id="boBattleErr"></div>
        <div class="bo-bench"><div class="bo-seats">${t.players.map((p) => `
          <div class="bo-seat">${isHost && p.id !== me.id ? `<button class="bo-kick" data-kick="${esc(p.id)}" data-kick-name="${p.bot ? '' : esc(p.name)}" title="Mời ${esc(p.name)} ra khỏi ghế">✕</button>` : ''}${av(p, 62, p.id === me.id ? 'me' : '')}
            <b>${p.id === t.host ? '👑 ' : ''}${esc(p.name)}${p.id === me.id ? ' (bạn)' : ''}${p.titles ? ` 🏆${p.titles}` : ''}</b>${p.bot ? '<i class="bo-bot">BOT AI</i>' : p.online ? '' : '<span class="off">mất kết nối</span>'}</div>`).join('')}
          ${Array.from({ length: Math.max(0, seats - t.players.length) }, () => (me.registered
            ? '<div class="bo-seat empty add" data-addbot title="Bấm để mời Bot AI vào ghế này"><span class="bo-av" style="--s:62px">＋</span><b>mời Bot AI</b></div>'
            : '<div class="bo-seat empty"><span class="bo-av" style="--s:62px">?</span><b>trống</b></div>')).join('')}
        </div></div>
        ${me.auto ? '<div class="bo-muted" style="margin-top:6px">🤖 Trợ lý ZEROXAI đang đánh hộ bạn (chỉ bạn thấy dòng này). Nhắn "thôi đánh hộ" trong AI Assistant để tự đánh.</div>' : ''}
        ${me.registered ? '<div class="bo-row" style="justify-content:flex-end"><button class="bo-btn sm" id="boLeave">Rời ghế</button></div>'
          : '<div class="bo-row" style="justify-content:center;margin-top:6px"><button class="bo-btn big y" id="boSit">🪑 Vào ghế chờ</button></div>'}
      </div>`;
  },

  _wcRunningHtml(st) {
    const t = st.tournament, me = st.me || {};
    const cur = t.rounds.findIndex((r) => r.matches.some((m) => m.status !== 'done'));
    let top;
    if (me.match) {
      const m = me.match;
      top = `<div class="bo-card y bo-mymatch" style="margin-bottom:14px"><div class="bo-fighter">${av(me, 66, 'me')}Bạn (${m.color})</div>
        <div><div style="font-size:20px">${esc(m.round)}</div><div class="bo-vs">VS</div>
          <div style="margin-top:6px"><button class="bo-btn y" data-room="${m.room}">⚔️ Vào trận</button></div>
          ${m.checkin_left != null ? `<div class="bo-muted" style="margin-top:6px">Vào trước <b data-cd="${m.checkin_left}">${mmss(m.checkin_left)}</b> kẻo bị xử thua</div>` : '<div class="bo-muted">Trận đang diễn ra</div>'}</div>
        <div class="bo-fighter">${av(m.opponent, 66)}<span>${esc(m.opponent.name)}${botTag(m.opponent)}</span></div></div>`;
    } else if (t.next_in != null) {
      top = `<div class="bo-card g bo-status">🎉 Cả vòng đã xong! Vòng tiếp theo mở sau <b data-cd="${t.next_in}">${mmss(t.next_in)}</b></div>`;
    } else if (me.waiting_next) {
      const rd = t.rounds[cur];
      const done = rd ? rd.matches.filter((m) => m.status === 'done').length : 0;
      top = `<div class="bo-card g bo-status">✅ Bạn đã thắng! Chờ các trận khác cùng vòng kết thúc (${done}/${rd?.matches.length || 0} trận xong)… ☕</div>`;
    } else if (me.eliminated) {
      top = '<div class="bo-card p bo-status">😵 Bạn bị loại rồi! Nhưng vẫn ở lại xem, cổ vũ, ném cà chua được nhé 🍅</div>';
    } else {
      top = '<div class="bo-card bo-status">👀 Giải đang đấu. Bấm 👀 Xem trên sơ đồ để vào xem trận — ghế chờ kỳ sau mở ngay khi có nhà vô địch.</div>';
    }
    return `${top}${me.auto ? '<div class="bo-muted" style="margin-top:6px">🤖 Trợ lý ZEROXAI đang đánh hộ bạn (chỉ bạn thấy dòng này). Nhắn "thôi đánh hộ" trong AI Assistant để tự đánh.</div>' : ''}
      <div class="bo-card"><h3 class="bo-h">🗺️ Sơ đồ thi đấu <small>${t.size} kỳ thủ · bấm 👀 Xem để vào xem trận</small></h3>
        ${this._wcTreeHtml(t.rounds, me.id, 'cur')}</div>`;
  },

  // Sơ đồ nhánh đấu vẽ tay (như sơ đồ thi đấu thể thao): kỳ thủ ở dưới, mỗi vòng một bậc, người thắng leo lên,
  // người bị loại bị gạch chéo. Trận miễn đấu: đường đi thẳng lên.
  _wcTreeHtml(rounds, myId, key) {
    const R = rounds.length;
    const leaves = [];
    rounds[0].matches.forEach((m, i) => [m.a, m.b].forEach((p) => { if (p) leaves.push({ p, mi: i }); }));
    const S = Math.max(74, Math.min(120, 860 / Math.max(1, leaves.length)));
    const LW = 96, H = 96, top = 92;
    const W = LW + leaves.length * S + 10;
    const y = (lvl) => top + (R - lvl) * H;
    const HT = y(0) + 50;
    leaves.forEach((l, k) => { l.x = LW + (k + 0.5) * S; });
    const nodes = rounds.map(() => []);
    rounds.forEach((rd, r) => rd.matches.forEach((m, i) => {
      const kids = r === 0 ? leaves.filter((l) => l.mi === i).map((l) => ({ x: l.x, lvl: 0, pid: l.p.id }))
        : [nodes[r - 1][2 * i], nodes[r - 1][2 * i + 1]].map((n) => ({ x: n.x, lvl: r, pid: n.winner }));
      nodes[r][i] = { x: kids.reduce((s2, k) => s2 + k.x, 0) / kids.length, lvl: r + 1, kids, m, winner: m.winner };
    }));
    let lines = '', hot = '';
    nodes.forEach((rn) => rn.forEach((n) => {
      const ny = y(n.lvl);
      n.kids.forEach((k) => {
        lines += `<path d="M${k.x} ${y(k.lvl)}V${ny}"/>`;
        if (n.winner && k.pid === n.winner) hot += `<path d="M${k.x} ${y(k.lvl)}V${ny}H${n.x}"/>`;
      });
      if (n.kids.length === 2) lines += `<path d="M${n.kids[0].x} ${ny}H${n.kids[1].x}"/>`;
    }));
    const root = nodes[R - 1][0];
    lines += `<path d="M${root.x} ${y(R)}V${y(R) - 30}"/>`;
    if (root.winner) hot += `<path d="M${root.x} ${y(R)}V${y(R) - 30}"/>`;
    // vị trí hiện tại của từng kỳ thủ: lá → nút của trận đã thắng cao nhất
    const pos = {}, out = new Set(), info = {};
    leaves.forEach((l) => { pos[l.p.id] = { x: l.x, y: y(0) }; info[l.p.id] = l.p; });
    nodes.forEach((rn) => rn.forEach((n) => {
      const m = n.m;
      if (m.status !== 'done' || !m.winner) return;
      pos[m.winner] = { x: n.x, y: y(n.lvl) };
      [m.a, m.b].forEach((p) => { if (p && p.id !== m.winner) out.add(p.id); });
    }));
    const champ = root.winner;
    const sz = Math.round(Math.min(48, S * 0.58));
    const people = Object.entries(pos).map(([id, p]) => `<div class="bo-tp ${out.has(id) ? 'out' : ''} ${id === champ ? 'champ' : ''} ${id === myId ? 'mine' : ''}"
        data-k="${key}" data-tp="${esc(id)}" style="left:${p.x}px;top:${p.y}px">${id === champ ? '<span class="crown">👑</span>' : ''}${av(key === 'cur' ? info[id] : { ...info[id], id: undefined }, sz, id === myId ? 'me' : '')}<b>${esc(info[id].name)}</b></div>`).join('');
    const marks = nodes.flatMap((rn) => rn.filter((n) => n.kids.length === 2 && n.m.status !== 'done').map((n) => {
      const st = n.m.status;
      const live = st === 'playing' || st === 'checkin';
      return `<div class="bo-node ${live ? 'live' : 'wait'}" ${live && n.m.room && key === 'cur' ? `data-room="${n.m.room}"` : ''} style="left:${n.x}px;top:${y(n.lvl)}px">${live ? (st === 'playing' ? '👀 Xem' : '⏳ chờ vào') : '?'}</div>`;
    })).join('');
    const labels = rounds.map((rd, r) => `<div class="bo-lvl" style="top:${y(r + 1)}px">Vòng ${r + 1}<small>${esc(rd.name)}</small></div>`).join('')
      + `<div class="bo-lvl" style="top:${y(0)}px">Kỳ thủ</div>`;
    return `<div class="bo-tree"><div class="bo-tree-in" style="width:${W}px;height:${HT}px">
      <svg class="lines" width="${W}" height="${HT}"><g fill="none" stroke="#1f1f1f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${lines}</g>
        <g fill="none" stroke="#ff6b6b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${hot}</g></svg>
      <div style="position:absolute;left:${root.x}px;top:${y(R) - 30}px;transform:translate(-50%,-100%)">${trophy(40)}</div>
      ${labels}${marks}${people}</div></div>`;
  },

  // Avatar người thắng leo lên nút mới: đặt lại vị trí cũ rồi để CSS chuyển động tới vị trí mới
  _wcFlip() {
    const a = this._s?.arena;
    if (!a) return;
    const next = {};
    let moved = false;
    this._s.el.querySelectorAll('.bo-tp[data-k="cur"]').forEach((el) => {
      const id = el.dataset.tp, nl = el.style.left, nt = el.style.top;
      next[id] = [nl, nt];
      const old = a.pos[id];
      if (old && (old[0] !== nl || old[1] !== nt)) {
        moved = true;
        el.style.transition = 'none';
        el.style.left = old[0]; el.style.top = old[1];
        void el.offsetWidth;
        el.style.transition = '';
        requestAnimationFrame(() => { el.style.left = nl; el.style.top = nt; });
      }
    });
    if (moved) [600, 760].forEach((f, i) => setTimeout(() => this._beep(f, 0.08), 300 + i * 140));
    a.pos = next;
  },

  // Dock dưới màn hình: 🎭 khay sticker (cầm kéo thả) và 💬 câu nói nhanh. drop = { target(el) → {hl?, ...} | null, fire(item, t, x, y) }
  _dock(phrases, say, drop, host) {
    this._dropDocks();
    const d = document.createElement('div');
    d.className = host ? 'bo-dock inline' : 'bo-dock';
    d.innerHTML = `<div class="bo-pop" data-pop="st" hidden><div class="bo-tray">${Object.entries(STICKERS).map(([k, [e, n]]) => `<span class="bo-stk ${k === 'pray' ? 'pray' : ''}" data-stk="${k}" title="${n}">${e}</span>`).join('')}</div>
        <div class="hint">Cầm sticker kéo thả vào avatar hay chỗ bất kì để troll 🍅 — 🙏 là tụng kinh cầu an</div></div>
      <div class="bo-pop" data-pop="chat" hidden><div class="bo-quick">${phrases.map((t) => `<button class="bo-chip" data-say="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
      <button class="bo-dk" data-dk="st" title="Sticker">🎭</button><button class="bo-dk" data-dk="chat" title="Câu nói nhanh">💬</button>`;
    if (host) host.appendChild(d);  // nằm sẵn trong trang (phòng đấu: ngay trên hàng ghế khán giả)
    else {
      document.body.appendChild(d);
      const place = () => { d.style.left = `${Math.max(14, (this._s?.el.getBoundingClientRect().left || 0) + 22)}px`; };
      place();
      d._ro = new ResizeObserver(place);  // khung trang đổi cỡ (thu/mở thanh bên) → dock bám theo mép trái nội dung
      d._ro.observe(document.body);
    }
    const close = () => {
      d.querySelectorAll('[data-pop]').forEach((p) => { p.hidden = true; });
      d.querySelectorAll('[data-dk]').forEach((x) => x.classList.remove('on'));
    };
    d.querySelectorAll('[data-dk]').forEach((b) => {
      b.onclick = () => {
        const pop = d.querySelector(`[data-pop="${b.dataset.dk}"]`);
        const open = pop.hidden;
        close();
        pop.hidden = !open;
        b.classList.toggle('on', open);
      };
    });
    d.querySelectorAll('[data-say]').forEach((b) => { b.onclick = () => { say(b.dataset.say); close(); }; });
    d.querySelectorAll('[data-stk]').forEach((el) => { el.onpointerdown = (e) => this._drag(e, el.dataset.stk, drop); });
    return d;
  },

  _dropDocks() {
    document.querySelectorAll('.bo-dock,.bo-ghost').forEach((n) => { n._ro?.disconnect(); n.remove(); });
  },

  // Cầm sticker kéo đi (chuột hoặc cảm ứng): bóng sticker theo tay, chỗ thả được thì viền đỏ nét đứt
  _drag(e, item, drop) {
    e.preventDefault();
    const g = document.createElement('div');
    g.className = 'bo-ghost';
    g.textContent = STICKERS[item][0];
    document.body.appendChild(g);
    let hl = null;
    const x0 = e.clientX, y0 = e.clientY;
    const look = (ev) => drop.target(document.elementFromPoint(ev.clientX, ev.clientY));
    const move = (ev) => {
      g.style.left = `${ev.clientX}px`; g.style.top = `${ev.clientY}px`;
      const t = look(ev);
      if ((t?.hl || null) !== hl) { hl?.classList.remove('bo-drop'); hl = t?.hl || null; hl?.classList.add('bo-drop'); }
    };
    const up = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      hl?.classList.remove('bo-drop');
      g.remove();
      if (ev.type !== 'pointerup') return;
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) { toast('Giữ và kéo sticker tới chỗ muốn thả nhé 👆'); return; }
      drop.fire(item, look(ev), ev.clientX, ev.clientY);
    };
    move(e);
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  },

  _chatBind(box, say) {
    const inp = box.querySelector('[data-chat-in]');
    const send = () => { const v = inp.value.trim(); inp.value = ''; if (v) say(v); };
    box.querySelector('[data-chat-send]').onclick = send;
    inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
  },

  _wcBindBody(body) {
    this._wcBind(body);
    body.querySelectorAll('[data-room]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); this._go(`?room=${b.dataset.room}`); }; });
    const sit = body.querySelector('#boSit');
    if (sit) sit.onclick = () => this._wcOnboard(this._s.arena.st, true);
    body.querySelectorAll('[data-kick]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation();
        b.disabled = true;
        if (b.dataset.kickName && !confirm(`Mời ${b.dataset.kickName} ra khỏi ghế chờ? Người này sẽ không vào lại được giải này.`)) return;
        try { await this._wcPost('/kick', { id: b.dataset.kick }); this._beep(300, 0.1); } catch (er) { alert(er.message); b.disabled = false; }
      };
    });
    body.querySelectorAll('[data-addbot]').forEach((b) => {
      b.onclick = async () => {
        b.style.pointerEvents = 'none';
        try { await this._wcPost('/bot'); this._beep(620, 0.08); } catch (e) { alert(e.message); b.style.pointerEvents = ''; }
      };
    });
    const bt = body.querySelector('#boBattle');
    if (bt) {
      bt.onclick = async () => {
        bt.disabled = true;
        try { await this._wcPost('/battle'); } catch (e) { body.querySelector('#boBattleErr').textContent = e.message; bt.disabled = false; }
      };
    }
    const lv = body.querySelector('#boLeave');
    if (lv) lv.onclick = async () => { if (!confirm('Rời ghế chờ giải này?')) return; this._s.skipSit = true; try { await this._wcPost('/leave'); } catch (e) { alert(e.message); } };
  },

  _wcClock() {
    const a = this._s?.arena;
    if (!a?.st) return;
    const el = (performance.now() - a.recv) / 1000;
    this._s.el.querySelectorAll('#boBody [data-cd]').forEach((n) => {
      if (n.dataset.cd === '') return;
      n.textContent = mmss(Number(n.dataset.cd) - el);
    });
  },

  // Mới vào: popup giữa màn hình bắt đặt tên + chọn avatar; lưu là vào thẳng ghế chờ
  _wcOnboard(st, force = false) {
    const t = st.tournament, me = st.me || {};
    if (document.querySelector('.bo-ov')) return;
    const named = !!(me.name && me.name !== 'Kỳ thủ');
    const canSit = t.status === 'registration' && !me.registered;
    if (!force && (this._s.skipSit || (named && !canSit))) return;
    const name = (named ? me.name : '') || ls.get('caro.name', '');
    let pick = me.avatar || ls.get('caro.avatar') || st.settings.avatars[Math.floor(Math.random() * st.settings.avatars.length)];
    const { ov, close } = this._wcOverlay(`<div class="box" style="text-align:left">
      <h2 style="text-align:center"><span>${named ? 'Vào ghế chờ nào!' : 'Chào kỳ thủ mới!'}</span> ✍️</h2>
      <div class="bo-muted" style="text-align:center">${canSit ? 'Đặt tên, chọn avatar rồi lưu là được ngồi ghế chờ World Cup.' : 'Giải đang đấu. Lưu thẻ để xem, cổ vũ và chọc ghẹo mọi người.'}</div>
      <div class="bo-row" style="margin-top:14px;flex-wrap:nowrap">${av({ avatar: pick }, 70)}<input class="bo-input" id="obName" maxlength="24" placeholder="Tên thi đấu (vd: Thánh Caro)" value="${esc(name)}" style="font-size:22px"></div>
      <div class="bo-avpick">${st.settings.avatars.map((x) => `<button data-av="${esc(x)}" class="${x === pick ? 'on' : ''}">${x}</button>`).join('')}</div>
      <div class="bo-err" id="obErr"></div>
      <div class="bo-row" style="justify-content:center"><button class="bo-btn big y" id="obSave">${canSit ? '💾 Lưu & vào ghế chờ' : '💾 Lưu thẻ'}</button>
        <button class="bo-btn sm" id="obSkip">Chỉ xem thôi</button></div></div>`);
    const big = ov.querySelector('.bo-row .bo-av');
    ov.querySelectorAll('[data-av]').forEach((b) => {
      b.onclick = () => { pick = b.dataset.av; big.textContent = pick; ov.querySelectorAll('[data-av]').forEach((x) => x.classList.toggle('on', x === b)); };
    });
    const inp = ov.querySelector('#obName');
    setTimeout(() => inp.focus(), 50);
    const save = async () => {
      const n = inp.value.trim();
      if (!n) { ov.querySelector('#obErr').textContent = 'Phải có tên mới vào được nha 😤'; inp.focus(); return; }
      ls.set('caro.name', n); ls.set('caro.avatar', pick);
      ov.querySelector('#obSave').disabled = true;
      try {
        await this._wcPost('/profile', { name: n, avatar: pick });
        if (canSit) await this._wcPost('/join', { name: n, avatar: pick });
        this._beep(700, 0.12);
        close();
      } catch (e) { ov.querySelector('#obErr').textContent = e.message; ov.querySelector('#obSave').disabled = false; }
    };
    ov.querySelector('#obSave').onclick = save;
    inp.onkeydown = (e) => { if (e.key === 'Enter') save(); };
    ov.querySelector('#obSkip').onclick = () => { this._s.skipSit = true; close(); };
  },

  // ── Màn hình hiệu ứng ──────────────────────────────────────
  _wcOverlay(html, { onClose, ms } = {}) {
    document.querySelectorAll('.bo-ov').forEach((n) => n.remove());
    const ov = document.createElement('div');
    ov.className = 'bo-ov';
    ov.innerHTML = html;
    document.body.appendChild(ov);
    let done = false;
    const close = () => { if (done) return; done = true; ov.remove(); onClose?.(); };
    ov.querySelectorAll('[data-close]').forEach((b) => { b.onclick = close; });
    if (ms) setTimeout(close, ms);
    return { ov, close };
  },

  // "Đang ghép trận…": máy chủ đã bốc thăm xong, ở đây chỉ diễn hoạt cảnh quay số rồi lật từng cặp
  _wcDrawShow(t, after) {
    const first = t.rounds[0];
    const people = first.matches.flatMap((m) => [m.a, m.b]).filter(Boolean);
    const n = first.matches.length;
    const { ov } = this._wcOverlay(`<div class="box"><div class="bo-muted">World Cup #${t.edition} · ${t.size} kỳ thủ</div>
      <h2><span>Đang ghép trận…</span> 🎲</h2>
      <div class="bo-row" style="justify-content:center;gap:16px;margin:14px 0" id="drSlots"><span class="bo-slot" id="drA">❔</span><span class="bo-vs">VS</span><span class="bo-slot" id="drB">❔</span></div>
      <div class="bo-roll" id="drRoll">${people.map((p, i) => `<span style="animation-delay:${(i % 5) * 0.07}s">${av({ ...p, id: undefined }, 46)}</span>`).join('')}</div>
      <div class="bo-pairs" id="drPairs"></div>
      <div style="margin-top:18px"><button class="bo-btn y" data-close>${after ? 'Tiếp tục ➜' : 'Xem sơ đồ ➜'}</button></div></div>`,
    { onClose: after, ms: 2600 + n * 450 + 3200 });
    let k = 0;
    const spin = setInterval(() => {
      if (!ov.isConnected) { clearInterval(spin); return; }
      ov.querySelector('#drA').textContent = people[k % people.length].avatar;
      ov.querySelector('#drB').textContent = people[(k * 7 + 3) % people.length].avatar;
      k += 1;
      if (k % 3 === 0) this._beep(400 + (k % 7) * 40, 0.03);
    }, 90);
    setTimeout(() => {
      clearInterval(spin);
      if (!ov.isConnected) return;
      ov.querySelector('#drSlots').style.display = 'none';
      ov.querySelector('#drRoll').style.display = 'none';
      ov.querySelector('#drPairs').innerHTML = first.matches.map((m, i) => `<div class="bo-pair" style="animation-delay:${i * 0.45}s">
        <span>${av({ ...m.a, id: undefined }, 34)}<b>${esc(m.a?.name)}</b></span><span class="bo-vs" style="font-size:22px">${m.b ? 'VS' : '—'}</span>
        <span>${m.b ? `<b>${esc(m.b.name)}</b>${av({ ...m.b, id: undefined }, 34)}` : '<b class="bo-muted">Miễn đấu 😎</b>'}</span></div>`).join('');
      first.matches.forEach((_, i) => setTimeout(() => this._beep(520 + i * 50, 0.06), i * 450));
    }, 2600);
  },

  _wcMatchShow(m) {
    const me = this._s?.arena?.st?.me || {};
    this._wcOverlay(`<div class="box"><div style="font-size:22px">${esc(m.round)}</div><h2><span>Trận của bạn!</span> ⚔️</h2>
      <div class="bo-row" style="justify-content:center;gap:24px;margin:16px 0">
        <div class="bo-fighter">${av({ avatar: me.avatar }, 92, 'me')}<span>${esc(me.name || 'Bạn')}</span><span class="bo-muted">cầm ${m.color}</span></div>
        <span class="bo-vs" style="font-size:52px">VS</span>
        <div class="bo-fighter">${av({ ...m.opponent, id: undefined }, 92)}<span>${esc(m.opponent.name)}${botTag(m.opponent)}</span><span class="bo-muted">cầm ${m.color === 'X' ? 'O' : 'X'}</span></div></div>
      <button class="bo-btn big y" id="wcGo">Vào trận ngay!</button>
      <div class="bo-muted" style="margin-top:10px">Tự vào sau <b id="wcGoN">5</b> giây · X luôn đi trước</div></div>`);
    let n = 5;
    const go = () => {
      clearInterval(iv); document.querySelectorAll('.bo-ov').forEach((x) => x.remove());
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
    this._wcOverlay(`<div class="bo-rays"></div><div class="box bo-ceremony">${trophy(190)}
      <div class="bo-muted" style="margin-top:6px">Caro World Cup #${last.edition} · ${last.size} kỳ thủ</div>
      <h2><span>NHÀ VÔ ĐỊCH!</span> 🏆</h2>
      <div style="display:flex;justify-content:center;margin:8px 0">${av({ ...last.champion, id: undefined }, 100)}</div>
      <div style="font-size:clamp(34px,6vw,50px);line-height:1">${esc(last.champion.name)}${botTag(last.champion)}</div>
      <div style="font-size:22px;margin-top:4px">👑 Tân vương cờ caro 👑</div>
      ${last.runner_up ? `<div class="bo-muted" style="margin-top:10px">🥈 Á quân: ${esc(last.runner_up.name)} · ${date(last.finished_at)}</div>` : ''}
      <div class="bo-muted">Tên đã được khắc vĩnh viễn vào Bảng Vàng.</div>
      <div class="bo-row" style="justify-content:center;margin-top:16px"><button class="bo-btn y" id="wcToHall">🏆 Xem Bảng Vàng</button><button class="bo-btn" data-close>Đóng</button></div></div>`);
    confetti(7000);
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._beep(f, 0.25), i * 180));
    document.getElementById('wcToHall').onclick = () => { document.querySelectorAll('.bo-ov').forEach((x) => x.remove()); this._go('?g=hall'); };
  },

  // ── Bảng Vàng ──────────────────────────────────────────────
  async _hall() {
    const s = this._s;
    s.el.innerHTML = `<div class="gz-wrap"><div class="bo">${DOODLES}${this._boNav('hall')}
      <div class="bo-head">${trophy(100)}<div><h1 class="bo-title"><span>Bảng Vàng</span></h1><div class="bo-sub">Những người đã ôm cúp Caro World Cup về nhà</div></div></div>
      <div id="boHall"><div class="bo-empty bo-muted">Đang lật Bảng Vàng…</div></div></div></div>`;
    this._wcBind(s.el);
    const box = s.el.querySelector('#boHall');
    let j;
    try { j = await (await fetch(`${API}/hall`)).json(); } catch (e) {
      box.innerHTML = '<div class="bo-empty">Không tải được Bảng Vàng 😢 <button class="bo-btn sm" id="boRetry">Thử lại</button></div>';
      box.querySelector('#boRetry').onclick = () => this._hall();
      return;
    }
    if (this._s !== s) return;
    if (!j.hall?.length) {
      box.innerHTML = `<div class="bo-card y bo-empty">${trophy(70)}<p style="font-size:24px;margin:10px 0 4px">Bảng Vàng còn trống trơn!</p>
        <p class="bo-muted">Chưa ai lên ngôi. Hãy là người đầu tiên khắc tên mình vào lịch sử ✍️</p><button class="bo-btn big y" data-go="?g=arena">🏟️ Vào đấu trường</button></div>`;
      this._wcBind(box);
      return;
    }
    box.innerHTML = `${j.kings.length ? `<div class="bo-card y" style="margin-bottom:16px"><h3 class="bo-h">👑 Vua danh hiệu</h3><div class="bo-row">${j.kings.map((k, i) => `
        <button class="bo-btn sm" data-pid="${esc(k.id)}">${['🥇', '🥈', '🥉'][i] || '🏅'} ${esc(k.avatar)} ${esc(k.name)}${k.bot ? ' 🤖' : ''} · ${k.titles} 🏆</button>`).join('')}</div></div>` : ''}
      <div class="bo-hall">${j.hall.map((h, i) => `<div class="bo-hrow" style="animation-delay:${Math.min(i, 10) * 0.06}s" data-pid="${esc(h.champion.id)}">
          <div class="ed">Kỳ<b>#${h.edition}</b></div>${av({ ...h.champion, id: undefined }, 56)}
          <div class="who"><b>${esc(h.champion.name)}</b>${botTag(h.champion)}<div class="bo-muted">Vô địch ${date(h.at)} · ${h.size} kỳ thủ${h.runner_up ? ` · Á quân: ${esc(h.runner_up.name)}` : ''}</div></div>
          <div class="cups">🏆 × ${h.titles}</div></div>`).join('')}</div>`;
    box.querySelectorAll('[data-pid]').forEach((b) => { b.onclick = () => this._go(`?g=profile&id=${encodeURIComponent(b.dataset.pid)}`); });
  },

  // ── Hồ sơ kỳ thủ ───────────────────────────────────────────
  async _profilePage(id) {
    const s = this._s;
    s.el.innerHTML = `<div class="gz-wrap"><div class="bo">${DOODLES}${this._boNav(id ? '' : 'profile')}<div id="boProf"><div class="bo-empty bo-muted">Đang tải hồ sơ…</div></div></div></div>`;
    this._wcBind(s.el);
    const box = s.el.querySelector('#boProf');
    let j;
    try {
      j = await (await fetch(`${API}/profile${id ? `?id=${encodeURIComponent(id)}` : ''}`, { headers: { 'X-Arena-Key': arenaKey() } })).json();
    } catch (e) {
      box.innerHTML = '<div class="bo-empty">Không tải được hồ sơ 😢</div>';
      return;
    }
    if (this._s !== s) return;
    const p = j.profile;
    if (!p) {
      box.innerHTML = `<div class="bo-card y bo-empty"><p style="font-size:24px">${id ? 'Không tìm thấy kỳ thủ này 🤔' : 'Bạn chưa có thẻ kỳ thủ!'}</p>
        <p class="bo-muted">Thẻ được tạo khi bạn đặt tên ở đấu trường.</p><button class="bo-btn big y" data-go="?g=arena">🏟️ Vào đấu trường</button></div>`;
      this._wcBind(box);
      return;
    }
    const tile = (k, v) => `<div class="bo-tile"><small>${k}</small><b>${v}</b></div>`;
    box.innerHTML = `<div class="bo-head">${av({ avatar: p.avatar }, 110)}<div>
        <h1 class="bo-title" style="font-size:clamp(34px,6vw,56px)"><span>${esc(p.name)}</span></h1>
        <div class="bo-sub">${p.titles ? `${'🏆'.repeat(Math.min(p.titles, 5))} ${p.titles} lần vô địch` : 'Kỳ thủ đấu trường'}</div>
        ${id ? '' : '<div class="bo-muted" style="margin-top:6px">Đổi tên, avatar: vào Đấu trường → Vào ghế chờ.</div>'}</div></div>
      <div class="bo-tiles" style="margin-bottom:16px">${tile('Lần tham dự', p.apps)}${tile('Trận thắng', p.wins)}${tile('Trận thua', p.losses)}${tile('Cúp vô địch', p.titles)}${tile('Thành tích tốt nhất', esc(p.best_name || '—'))}</div>
      <div class="bo-grid"><div class="bo-card"><h3 class="bo-h">🎖️ Danh hiệu</h3><div class="bo-badges">${p.badges.map((b) => `
        <div class="bo-bd ${b.got ? '' : 'off'}" title="${esc(b.desc)}"><i>${b.icon}</i><div><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div></div>`).join('')}</div></div>
      <div class="bo-card"><h3 class="bo-h">📜 Lịch sử thi đấu</h3><div class="bo-hist">${p.history.length ? p.history.map((h) => `
        <div><span>Kỳ #${h.edition}</span><span>${esc(h.result)}${h.by ? ` <span class="bo-muted">· thua ${esc(h.by)}</span>` : ''}</span></div>`).join('') : '<div class="bo-muted">Chưa có giải nào kết thúc.</div>'}</div></div></div>`;
    this._wcBind(box);
  },

  // ── Phòng đấu: hàng ghế khán giả, chat chung, kéo thả sticker lên sàn / thẻ kỳ thủ / khán giả ──
  _rxMount(room) {
    const chat = this._s.el.querySelector('#crChat');
    if (!chat) return;
    chat.className = 'bo-chat rx-chat';
    chat.innerHTML = chatShell('Bình luận trận đấu…');
    this._chatBind(chat, (text) => this._rxPost(room, { kind: 'chat', text }));
    room.dock = this._dock(CHEERS, (text) => this._rxPost(room, { kind: 'chat', text }), {
      target: (el) => {
        const card = el?.closest('.cr-player[data-col]');
        if (card) return { hl: card, target: card.dataset.col };
        const seat = el?.closest('#crAud [data-aud]');
        if (seat) return { hl: seat, to: seat.dataset.aud };
        return el?.closest('#crWrap') ? { board: true } : null;
      },
      fire: (item, t, x, y) => this._rxDrop(room, item, t, x, y),
    }, this._rxBench()?.querySelector('.rx-dockhost'));
  },

  // Khung hàng ghế khán giả (dựng một lần; dock 🎭 💬 nằm ở đầu hàng ghế, danh sách ghế vẽ lại riêng)
  _rxBench() {
    const box = this._s?.el.querySelector('#crAud');
    if (box && !box.querySelector('.bo-seats')) {
      box.className = 'rx-aud';
      box.innerHTML = `<div class="rx-audhead"><div class="rx-dockhost"></div><h3 class="bo-h">🪑 Hàng ghế khán giả <small></small></h3></div>
        <div class="bo-bench"><div class="bo-seats"></div></div>`;
    }
    return box;
  },

  async _rxPost(room, body) {
    try {
      const r = await fetch(`${ROOM_API}/${room.code}/react`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: arenaKey(), viewer: ls.get('caro.viewer'), token: room.token, ...body }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.ok === false) throw new Error(j.error || `Lỗi ${r.status}`);
    } catch (e) { toast(e.message); }
  },

  _rxDrop(room, item, t, x, y) {
    const st = room.state;
    if (!st) return;
    const kind = item === 'pray' ? 'pray' : 'throw';
    if (!t || (kind === 'pray' && !t.target)) {
      toast(kind === 'pray' ? 'Thả 🙏 lên thẻ kỳ thủ để tụng kinh cầu an nhé' : 'Thả sticker lên sàn đấu, thẻ kỳ thủ hoặc khán giả nhé 🎯');
      return;
    }
    if (t.target && !st.players[t.target]) return;
    const where = t.target ? { target: t.target } : t.to ? { to: t.to } : pctIn(this._s.el.querySelector('#crWrap'), x, y);
    const toName = t.target ? st.players[t.target]?.name : t.to ? (st.audience || []).find((p) => p.id === t.to)?.name : '';
    this._rxFx(room, { kind, item, ...where, to_name: toName, from: { name: 'Bạn' } }, true);
    this._rxPost(room, { kind, ...(kind === 'throw' ? { item } : {}), ...where });
  },

  _rxEvents(room, st) {
    this._rxAudience(room, st);
    const evs = st.events || [];
    const chat = this._s.el.querySelector('#crChat');
    const mine = (e) => !!((e.from?.col && e.from.col === st.you) || (e.from?.aud && e.from.aud === st.aud));
    if (room.ev == null) {  // lần đầu: lịch sử vào khung chat, không diễn lại
      evs.forEach((e) => chatAdd(chat, chatLine(e, mine(e))));
      room.ev = evs.reduce((m, e) => Math.max(m, e.id), 0);
      return;
    }
    const fresh = evs.filter((e) => e.id > room.ev);
    room.ev = Math.max(room.ev, ...evs.map((e) => e.id));
    fresh.forEach((e, i) => setTimeout(() => {
      if (!room.alive) return;
      chatAdd(chat, chatLine(e, mine(e)));
      if (e.kind === 'chat') {
        const el = e.from?.col ? this._s.el.querySelector(`.cr-player[data-col="${e.from.col}"]`)
          : e.from?.aud ? this._s.el.querySelector(`#crAud [data-aud="${e.from.aud}"]`) : null;
        if (el && visible(el)) bubbleAt(el, e.text, e.from.name);
        this._beep(990, 0.04);
      } else if (!mine(e)) this._rxFx(room, e, false);  // sticker của mình đã diễn ngay lúc thả
    }, i * 250));
  },

  // Hàng ghế khán giả dưới sàn đấu: ai vào xem là ngồi vào một ghế, ngước lên coi trận
  _rxAudience(room, st) {
    if (st.ai) return;
    const box = this._rxBench();
    if (!box) return;
    const list = st.audience || [];
    const sig = JSON.stringify([list, st.aud]);
    if (sig === room.audSig) return;
    room.audSig = sig;
    const seats = Math.max(6, list.length + 1);
    box.querySelector('.bo-h small').textContent = list.length ? `${list.length} người đang xem` : 'chưa ai ngồi';
    box.querySelector('.bo-seats').innerHTML = `${list.map((p) => `<div class="bo-seat"><span class="bo-av ${p.id === st.aud ? 'me' : ''}" style="--s:50px" data-aud="${esc(p.id)}">${esc(p.avatar)}</span>
        <b>${esc(p.name)}${p.id === st.aud ? ' (bạn)' : ''}</b></div>`).join('')}
        ${Array.from({ length: seats - list.length }, () => '<div class="bo-seat empty"><span class="bo-av" style="--s:50px">?</span><b>trống</b></div>').join('')}`;
  },

  // Diễn một sticker trong phòng: lên sàn (x, y %, tự ẩn sau 3 giây), vào thẻ kỳ thủ, vào khán giả, hoặc cầu an
  _rxFx(room, e, local) {
    if (!room.alive) return;
    const el = this._s.el;
    const wrap = el.querySelector('#crWrap');
    if (!wrap) return;
    if (e.kind === 'pray') {
      const card = el.querySelector(`.cr-player[data-col="${e.target}"]`);
      room.pray = { col: e.target, until: performance.now() + 3000 };  // _renderSide giữ lại hào quang khi vẽ lại thẻ
      if (card) {
        card.classList.add('pray');
        setTimeout(() => this._s?.el.querySelector(`.cr-player[data-col="${e.target}"]`)?.classList.remove('pray'), 3000);
        bubbleAt(card, `Nam mô A Di Đà Phật… phù hộ ${e.to_name || e.target} 🙏`, `${e.from.name} tụng kinh cầu an`);
        lotusAt(center(card));
      }
      [0, 380, 760].forEach((d) => setTimeout(() => this._beep(820, 0.05), d));  // tiếng mõ cốc cốc
      return;
    }
    const tgt = e.target ? el.querySelector(`.cr-player[data-col="${e.target}"]`) : e.to ? el.querySelector(`#crAud [data-aud="${e.to}"]`) : null;
    if ((e.target || e.to) && !tgt) return;
    const it = STICKERS[e.item] || ITEMS.tomato;
    const pt = tgt ? center(tgt) : ptIn(wrap, e);
    const land = () => {
      this._beep(e.item === 'flower' ? 1200 : 140, 0.12);
      if (tgt) { splatAt(e.item, pt); shake(tgt); return; }
      const s = document.createElement('div');
      s.className = 'rx-stick';
      s.style.left = `${wrap.scrollLeft + (wrap.clientWidth * e.x) / 100}px`;
      s.style.top = `${wrap.scrollTop + (wrap.clientHeight * e.y) / 100}px`;
      s.innerHTML = e.item === 'flower' ? '<span style="font-size:40px">💐</span>'
        : `${splatSvg(it[2], 70)}<span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:28px">${it[0]}</span>`;
      wrap.appendChild(s);
      setTimeout(() => s.remove(), 3000);  // vật ném tự ẩn sau 3 giây
    };
    if (local) land();
    else flyItem(e.item, { x: pt.x, y: innerHeight + 30 }, pt, land);
  },
};
