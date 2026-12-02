/* Web Designer (/web-designer): đưa link → Hub làm quy trình clone-website của JCodesMore/ai-website-cloner-template
   (Map → Observe → Build → Compare) bằng Chrome trên máy chủ + AI local có thị giác → bản dựng HTML sửa được,
   so sánh song song, sửa từng phần, xuất zip HTML hoặc gói Next.js cho Claude Code.
   Backend: modules/webdesigner, API /api/webdesigner/*, xem thử /wd-preview/<token>/ (CSP sandbox). */

import { eventBus } from '../../stores/eventBus.js';
import { pageHero, panelHead } from '../../components/pageHero.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });
const API = '/api/webdesigner';

async function api(path, opt = {}) {
  const r = await fetch(API + path, { credentials: 'same-origin', ...opt,
    headers: opt.body ? { 'Content-Type': 'application/json' } : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Lỗi ${r.status}`);
  return d;
}

// Markdown tối giản cho page brief (escape trước; bảng, tiêu đề, danh sách, `code`, link http)
function md(src) {
  const inline = (t) => t.replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const lines = esc(src).split('\n');
  let html = '', i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      const row = (x, tag) => '<tr>' + x.trim().replace(/^\||\|$/g, '').split('|').map((c) => `<${tag}>${inline(c.trim())}</${tag}>`).join('') + '</tr>';
      html += '<div class="wd-tbl"><table>' + row(l, 'th'); i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) html += row(lines[i++], 'td');
      html += '</table></div>'; continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { html += `<h${h[1].length + 2}>${inline(h[2])}</h${h[1].length + 2}>`; i++; continue; }
    if (/^\s*-\s+/.test(l)) {
      html += '<ul>'; while (i < lines.length && /^\s*-\s+/.test(lines[i])) html += `<li>${inline(lines[i++].replace(/^\s*-\s+/, ''))}</li>`;
      html += '</ul>'; continue;
    }
    if (l.trim()) html += `<p>${inline(l)}</p>`;
    i++;
  }
  return html;
}

const STAGES = ['Lập bản đồ', 'Quan sát trang', 'AI dựng lại', 'So sánh'];

const CSS = `
.wd-wrap{max-width:1180px;width:100%;min-width:0;margin:0 auto;display:flex;flex-direction:column;gap:26px}
.wd-wrap [hidden]{display:none!important}
.wd-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px}
.wd-url{flex:1 1 320px;font-size:16px}
.wd-notes{width:100%;min-height:64px;resize:vertical;margin-top:12px}
.wd-consent{display:flex;gap:9px;align-items:flex-start;font-size:13px;color:var(--text-muted);margin-top:12px;line-height:1.5}
.wd-consent input{margin-top:3px}
.wd-steps{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.wd-step{flex:1 1 140px;font-size:12.5px;padding:9px 12px;border-radius:10px;border:1px solid var(--border-color);color:var(--text-dim)}
.wd-step.on{border-color:var(--border-accent);color:var(--text-main);background:var(--bg-active)}
.wd-step.done{color:var(--text-muted)}
.wd-step b{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:2px}
.wd-wait{color:var(--text-muted);font-size:13.5px;margin-top:10px;min-height:1.2em}
.wd-bar{height:4px;border-radius:4px;background:var(--bg-input);margin-top:8px;overflow:hidden}
.wd-bar i{display:block;height:100%;background:var(--border-accent);transition:width .4s}
.wd-title{font-size:20px;line-height:1.35;margin:4px 0 0;font-weight:600;overflow-wrap:anywhere}
.wd-wrap .mp-panel{min-width:0}
.wd-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--border-color);margin:14px 0 16px}
.wd-tabs button{all:unset;cursor:pointer;font-size:13.5px;padding:8px 12px;color:var(--text-muted);border-bottom:2px solid transparent;margin-bottom:-1px}
.wd-tabs button.on{color:var(--text-main);border-bottom-color:var(--border-accent)}
.wd-seg{display:inline-flex;border:1px solid var(--border-color);border-radius:8px;overflow:hidden}
.wd-seg button{all:unset;cursor:pointer;font-size:12.5px;padding:5px 11px;color:var(--text-muted)}
.wd-seg button.on{background:var(--bg-active);color:var(--text-main)}
.wd-cmp{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
.wd-cmp.mobile{grid-template-columns:repeat(2,minmax(0,300px));justify-content:center}
.wd-cmp figure{margin:0;min-width:0}
.wd-cmp figcaption{font-size:12px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.07em;margin-bottom:6px}
.wd-scroll{height:70vh;overflow:auto;border:1px solid var(--border-color);border-radius:10px;background:var(--bg-input)}
.wd-scroll img{display:block;width:100%;height:auto}
.wd-frame{display:flex;justify-content:center;background:var(--bg-input);border:1px solid var(--border-color);border-radius:10px;padding:10px}
.wd-frame iframe{width:100%;height:75vh;border:0;border-radius:6px;background:#fff;transition:width .25s}
.wd-frame.mobile iframe{width:390px;max-width:100%}
.wd-secs{display:flex;flex-direction:column;gap:14px}
.wd-sec{display:grid;grid-template-columns:260px 1fr;gap:14px;border:1px solid var(--border-color);border-radius:10px;padding:12px}
.wd-sec img{width:100%;max-height:180px;object-fit:cover;object-position:top;border-radius:6px;border:1px solid var(--border-color)}
.wd-sec h4{margin:0 0 4px;font-size:14px}
.wd-sec small{color:var(--text-dim);font-size:12px}
.wd-sec textarea{width:100%;min-height:54px;margin-top:8px}
.wd-brief{font-size:14px;line-height:1.65;overflow-wrap:anywhere}
.wd-brief h3,.wd-brief h4{margin:20px 0 8px}
.wd-brief code{font-size:12px;background:var(--bg-input);padding:1px 5px;border-radius:4px}
.wd-brief a{color:var(--accent, var(--amber))}
.wd-tbl{overflow-x:auto}.wd-brief table{border-collapse:collapse;font-size:12.5px;margin:6px 0}
.wd-brief th,.wd-brief td{border:1px solid var(--border-color);padding:4px 8px;text-align:left;vertical-align:top}
.wd-code{max-height:70vh;overflow:auto;background:var(--bg-input);border-radius:10px;padding:12px;font-family:var(--font-mono);font-size:12px;white-space:pre;margin:0}
.wd-gaps{margin:0 0 6px;padding-left:20px;font-size:13.5px;color:var(--text-muted);line-height:1.6}
.wd-list{display:flex;flex-direction:column;gap:4px}
.wd-list .it{display:flex;gap:10px;align-items:center;padding:7px 10px;border-radius:8px;cursor:pointer;font-size:13.5px}
.wd-list .it:hover{background:var(--bg-card-hover)}
.wd-list .it span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wd-list small{color:var(--text-dim)}
.wd-note{font-size:12px;color:var(--text-dim);line-height:1.6}
.wd-warn{font-size:13px;color:var(--rose);margin-top:8px}
@media (max-width:760px){.wd-cmp,.wd-cmp.mobile{grid-template-columns:1fr}.wd-scroll{height:55vh}.wd-sec{grid-template-columns:1fr}}
`;

export const webdesignerModule = {
  id: 'webdesigner',
  name: 'Web Designer',
  route: '/web-designer',
  icon: '🎨',
  category: 'Design AI',
  description: 'Đưa link một trang web, AI quan sát và dựng lại thành HTML có thể sửa: ảnh chụp, font, màu, tài sản thật, so sánh song song; xuất gói Next.js cho Claude Code.',
  status: 'active',
  s: null,

  unmount() { if (this.s) { clearTimeout(this.s.poll); this.s = null; } },

  async render(el) {
    this.unmount();
    if (!document.querySelector('style[data-webdesigner-css]')) {
      const st = document.createElement('style'); st.dataset.webdesignerCss = '1'; st.textContent = CSS; document.head.appendChild(st);
    }
    const s = (this.s = { el, job: null, tab: 'cmp', view: 'desktop', v: Date.now() });
    el.innerHTML = `
      ${pageHero(this, {
        title: 'Web <span class="thin">Designer</span>',
        sub: 'Dán link một trang web. Hub mở trang bằng Chrome ở khổ desktop và mobile, đo bố cục, font, màu, tải ảnh và SVG thật, rồi AI dựng lại từng phần thành HTML sửa được. Kết quả có so sánh song song với bản gốc, sửa được từng phần, và xuất được gói Next.js để làm tiếp bằng Claude Code.',
        word: 'Dựng lại',
        meta: ['Quy trình ai-website-cloner-template', 'Ảnh, font, màu thật', 'AI chạy trên máy chủ'],
      })}
      <div class="mp-body"><div class="wd-wrap">
        <div class="mp-panel">
          ${panelHead('01', 'Trang', 'nguồn')}
          <div class="wd-row" style="margin-top:0">
            <input class="form-input wd-url" id="wd-url" type="url" inputmode="url" placeholder="https://trang-cua-ban.vn" autocomplete="off">
            <button class="btn btn-primary" id="wd-go">Dựng lại trang</button>
          </div>
          <textarea class="form-textarea wd-notes" id="wd-notes" maxlength="1500" placeholder="Yêu cầu riêng (không bắt buộc), vd: giữ bố cục nhưng đổi màu chủ đạo sang xanh lá; dịch chữ sang tiếng Việt; bỏ phần bảng giá"></textarea>
          <label class="wd-consent"><input type="checkbox" id="wd-ok"><span>Tôi sở hữu trang này hoặc được phép dựng lại (chuyển nền tảng, khôi phục mã nguồn, học bố cục). Không dùng để mạo danh, lừa đảo; logo, thương hiệu và nội dung gốc thuộc về chủ sở hữu.</span></label>
          <div class="wd-steps" id="wd-steps" hidden></div>
          <div class="wd-bar" id="wd-bar" hidden><i style="width:0"></i></div>
          <div class="wd-wait" id="wd-wait"></div>
        </div>
        <div class="mp-panel" id="wd-out" hidden>
          <div id="wd-head"></div>
          <div class="wd-tabs" id="wd-tabs">
            <button data-t="cmp">So sánh</button><button data-t="live">Xem thử</button><button data-t="secs">Từng phần</button>
            <button data-t="brief">Page brief</button><button data-t="code">Mã HTML</button>
          </div>
          <div id="wd-tab"></div>
        </div>
        <div class="mp-panel" id="wd-listp" hidden>
          ${panelHead('03', 'Bản dựng', 'của tôi')}
          <div class="wd-list" id="wd-list"></div>
        </div>
        <div class="wd-note" id="wd-note"></div>
      </div></div>`;
    const $ = (id) => el.querySelector('#' + id);
    const file = (name) => `${API}/jobs/${s.job.id}/file/${name}?v=${s.v}`;

    const steps = (stage, prog) => {
      $('wd-steps').hidden = false;
      $('wd-steps').innerHTML = STAGES.map((t, i) => {
        const n = i + 1; const cls = stage > n ? 'done' : stage === n ? 'on' : '';
        return `<div class="wd-step ${cls}"><b>${stage > n ? '✓' : n}</b>${t}</div>`;
      }).join('');
      $('wd-bar').hidden = !prog;
      if (prog) $('wd-bar').firstElementChild.style.width = `${Math.round((prog[0] / prog[1]) * 100)}%`;
    };

    const renderList = async () => {
      try {
        const list = await api('/jobs');
        if (this.s !== s) return;
        $('wd-listp').hidden = !list.length;
        $('wd-list').innerHTML = list.map((j) => `<div class="it" data-id="${esc(j.id)}"><span>${esc(j.title || j.url)}</span>
          <small>${j.status === 'running' ? 'đang dựng' : j.status === 'error' ? 'lỗi' : new Date(j.created * 1000).toLocaleDateString('vi-VN')}</small></div>`).join('');
      } catch { /* chưa có quyền / mạng */ }
    };

    const tabBody = {
      cmp: (j) => `
        <div class="wd-row" style="margin-top:0;justify-content:space-between">
          <div class="wd-seg" id="wd-view"><button data-v="desktop" class="${s.view === 'desktop' ? 'on' : ''}">Desktop 1440px</button><button data-v="mobile" class="${s.view === 'mobile' ? 'on' : ''}">Mobile 390px</button></div>
          <span class="wd-note">Cuộn một bên, bên kia cuộn theo</span></div>
        <div class="wd-cmp ${s.view === 'mobile' ? 'mobile' : ''}">
          <figure><figcaption>Trang gốc</figcaption><div class="wd-scroll" data-sync><img src="${file(`shots/source-${s.view}.jpg`)}" alt="Ảnh chụp trang gốc" loading="lazy"></div></figure>
          <figure><figcaption>Bản dựng</figcaption><div class="wd-scroll" data-sync><img src="${file(`shots/clone-${s.view}.jpg`)}" alt="Ảnh chụp bản dựng" loading="lazy"></div></figure>
        </div>
        ${j.gaps?.length ? `<h4 style="margin:18px 0 6px;font-size:14px">Còn khác biệt</h4><ul class="wd-gaps">${j.gaps.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}`,
      live: (j) => `
        <div class="wd-row" style="margin-top:0;margin-bottom:10px;justify-content:space-between">
          <div class="wd-seg" id="wd-view"><button data-v="desktop" class="${s.view === 'desktop' ? 'on' : ''}">Desktop</button><button data-v="mobile" class="${s.view === 'mobile' ? 'on' : ''}">Mobile</button></div>
          <a class="btn btn-secondary btn-sm" href="${esc(j.preview)}?v=${s.v}" target="_blank" rel="noopener">Mở tab mới ↗</a></div>
        <div class="wd-frame ${s.view === 'mobile' ? 'mobile' : ''}"><iframe src="${esc(j.preview)}?v=${s.v}" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" title="Xem thử bản dựng"></iframe></div>`,
      secs: (j) => `<p class="wd-note" style="margin-top:0">Phần nào chưa giống, viết yêu cầu rồi bấm "Dựng lại phần này" (để trống = AI tự dựng lại cho khớp ảnh hơn). Mất khoảng 1 phút mỗi phần.</p>
        <div class="wd-secs">${(j.sections || []).map((x) => `
          <div class="wd-sec"><img src="${file(`shots/sec-${String(x.n).padStart(2, '0')}.jpg`)}" alt="Phần ${x.n} của trang gốc" loading="lazy">
            <div><h4>${x.n}. ${esc(x.title)}</h4><small>&lt;${esc(x.tag)}&gt; · cao ${x.h}px</small>
              <textarea class="form-textarea" data-n="${x.n}" maxlength="1500" placeholder="vd: chữ tiêu đề to hơn, ba thẻ nằm ngang, nền tối như ảnh"></textarea>
              <div class="wd-row" style="margin-top:8px"><button class="btn btn-secondary btn-sm" data-redo="${x.n}" ${j.busy ? 'disabled' : ''}>${j.busy === x.n ? 'Đang dựng lại…' : 'Dựng lại phần này'}</button></div>
            </div></div>`).join('')}</div>`,
      brief: (j) => `<div class="wd-brief">${md(j.brief || '')}</div>`,
      code: () => `<div class="wd-row" style="margin-top:0;margin-bottom:10px"><button class="btn btn-secondary btn-sm" id="wd-copy">Sao chép mã</button></div><pre class="wd-code" id="wd-code">Đang tải…</pre>`,
    };

    const renderTab = async () => {
      const j = s.job; if (!j) return;
      el.querySelectorAll('#wd-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === s.tab));
      $('wd-tab').innerHTML = tabBody[s.tab](j);
      if (s.tab === 'code') {
        try {
          const r = await fetch(file('code'), { credentials: 'same-origin' });
          const t = await r.text(); if (this.s === s && $('wd-code')) $('wd-code').textContent = t;
        } catch (e) { $('wd-code').textContent = e.message; }
      }
      if (s.tab === 'cmp') {  // cuộn đồng bộ theo tỉ lệ
        const panes = [...el.querySelectorAll('[data-sync]')]; let lock = false;
        panes.forEach((p) => p.addEventListener('scroll', () => {
          if (lock) return; lock = true;
          const r = p.scrollTop / Math.max(1, p.scrollHeight - p.clientHeight);
          panes.filter((q) => q !== p).forEach((q) => { q.scrollTop = r * (q.scrollHeight - q.clientHeight); });
          requestAnimationFrame(() => { lock = false; });
        }));
      }
    };

    const showJob = (j) => {
      s.job = j;
      $('wd-out').hidden = false;
      const running = j.status === 'running';
      $('wd-head').innerHTML = panelHead('02', 'Bản', 'dựng')
        + `<h2 class="wd-title">${esc(j.title || j.url)}</h2>
        <div class="wd-row" style="margin-top:6px;margin-bottom:8px">
          <a class="btn btn-secondary btn-sm" href="${esc(j.finalUrl || j.url)}" target="_blank" rel="noopener noreferrer">Trang gốc ↗</a>
          <a class="btn btn-secondary btn-sm" href="${API}/jobs/${j.id}/download/html" ${running && !j.busy ? 'hidden' : ''}>Tải HTML (.zip)</a>
          <a class="btn btn-primary btn-sm" href="${API}/jobs/${j.id}/download/nextjs" ${running && !j.busy ? 'hidden' : ''} title="Template Next.js + page brief + ảnh chụp + tài sản, mở bằng Claude Code và chạy /clone-website">Gói Next.js cho Claude Code</a>
          <button class="btn btn-secondary btn-sm" id="wd-del" ${running ? 'disabled' : ''}>Xoá</button>
        </div>`
        + `<div class="wd-note" style="overflow-wrap:anywhere">${esc(j.finalUrl || j.url)} · ${(j.sections || []).length} phần${j.notes ? ` · yêu cầu riêng: ${esc(j.notes)}` : ''}</div>`
        + (j.passwordFields ? '<div class="wd-warn">Trang gốc có ô mật khẩu: bản dựng đã vô hiệu hoá ô mật khẩu và chặn gửi form.</div>' : '')
        + (j.lastError ? `<div class="wd-warn">Lần dựng lại gần nhất lỗi: ${esc(j.lastError)}</div>` : '');
      $('wd-del').onclick = async () => {
        if (!confirm('Xoá bản dựng này (ảnh chụp, tài sản, mã)?')) return;
        try { await api('/jobs/' + j.id, { method: 'DELETE' }); $('wd-out').hidden = true; s.job = null; renderList(); } catch (e) { toast(e.message, 'error'); }
      };
      if (j.status === 'done' || j.busy) renderTab(); else $('wd-tab').innerHTML = '';
      el.querySelector('#wd-tabs').hidden = !(j.status === 'done' || j.busy);
    };

    const lock = (on, msg = '') => { $('wd-go').disabled = on; $('wd-wait').textContent = msg; };

    const poll = (id, t0, onDone) => {
      const tick = async () => {
        if (this.s !== s) return;
        try {
          const j = await api('/jobs/' + id);
          if (j.status === 'running') {
            if (!j.busy) steps(j.stage, j.progress);
            $('wd-wait').textContent = `${j.msg || 'Đang xử lý'} · ${Math.round((Date.now() - t0) / 1000)}s`;
            if (j.busy && s.job?.id === id && !s.job.busy) { s.job = j; renderTab(); }
            s.poll = setTimeout(tick, 2500); return;
          }
          s.v = Date.now();
          onDone(j);
        } catch (e) { toast(e.message, 'error'); }
        lock(false); $('wd-bar').hidden = true;
      };
      tick();
    };

    const open = async (id) => {
      try {
        const j = await api('/jobs/' + id);
        s.v = Date.now(); s.tab = 'cmp'; showJob(j);
        if (j.status === 'running') { lock(true); poll(id, Date.now(), (x) => { $('wd-steps').hidden = true; showJob(x); renderList(); }); }
        if (j.status === 'error') toast(j.error || 'Bản dựng lỗi', 'error');
        $('wd-out').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e) { toast(e.message, 'error'); }
    };

    const go = async () => {
      const url = $('wd-url').value.trim();
      if (!url) return toast('Dán link trang cần dựng lại', 'warning');
      if (!$('wd-ok').checked) return toast('Hãy tick xác nhận quyền dựng lại trang', 'warning');
      lock(true, 'Đang gửi…'); steps(1);
      try {
        const { job } = await api('/jobs', { method: 'POST', body: JSON.stringify({ url, notes: $('wd-notes').value.trim(), consent: true }) });
        renderList();
        poll(job, Date.now(), (j) => {
          $('wd-steps').hidden = true; s.tab = 'cmp'; showJob(j); renderList();
          if (j.status === 'error') toast(j.error || 'Không dựng được', 'error');
          else { toast('Đã dựng xong — xem so sánh bên dưới', 'success'); $('wd-out').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        });
      } catch (e) { toast(e.message, 'error'); lock(false); $('wd-steps').hidden = true; }
    };

    $('wd-go').onclick = go;
    $('wd-url').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    $('wd-tabs').onclick = (e) => { const b = e.target.closest('button[data-t]'); if (b) { s.tab = b.dataset.t; renderTab(); } };
    $('wd-tab').onclick = async (e) => {
      const v = e.target.closest('#wd-view button'); if (v) { s.view = v.dataset.v; renderTab(); return; }
      if (e.target.id === 'wd-copy') { try { await navigator.clipboard.writeText($('wd-code').textContent); toast('Đã sao chép', 'success'); } catch { toast('Trình duyệt chặn sao chép', 'warning'); } return; }
      const r = e.target.closest('[data-redo]');
      if (r && s.job) {
        const n = +r.dataset.redo; const instruction = el.querySelector(`textarea[data-n="${n}"]`).value.trim();
        try {
          await api(`/jobs/${s.job.id}/sections/${n}`, { method: 'POST', body: JSON.stringify({ instruction }) });
          s.job.busy = n; renderTab(); lock(true, `AI đang dựng lại phần ${n}…`);
          poll(s.job.id, Date.now(), (j) => { const keep = s.tab; showJob(j); s.tab = keep; renderTab();
            toast(j.lastError ? `Không dựng lại được: ${j.lastError}` : `Đã dựng lại phần ${n}`, j.lastError ? 'error' : 'success'); });
        } catch (err) { toast(err.message, 'error'); }
      }
    };
    $('wd-list').onclick = (e) => { const it = e.target.closest('.it'); if (it) open(it.dataset.id); };
    renderList();

    try {
      const st = await api('/status');
      if (this.s !== s) return;
      $('wd-note').innerHTML = `Quy trình & template: <a href="${esc(st.source)}" target="_blank" rel="noopener">JCodesMore/ai-website-cloner-template</a> (MIT, commit ${esc(st.commit)}) · Model: ${esc(st.model)}${st.llm ? '' : ` · <span style="color:var(--rose)">${esc(st.error)}</span>`} · tối đa ${st.maxSections} phần/trang · lưu ${st.retentionDays} ngày<br>Bản dựng HTML là bản nháp do AI local viết: khớp bố cục, chữ, màu và ảnh thật; hover, menu thả, slider, hoạt ảnh cần làm tiếp bằng gói Next.js + Claude Code.`;
    } catch (e) { $('wd-note').textContent = e.message; }
  },
};
