/* 5 phút chuyện thế giới (/5-phut-chuyen-the-gioi): người dùng đưa một vấn đề chưa có chính kiến → Hub đọc thế giới
   30 ngày qua (engine mvanhorn/last30days-skill + báo chí + Lemmy) → AI local viết góc nhìn nhân sinh quan mới.
   Backend: modules/worldview, API /api/worldview/*. */

import { eventBus } from '../../stores/eventBus.js';
import { router } from '../../js/router.js';
import { pageHero, panelHead } from '../../components/pageHero.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });
const API = '/api/worldview';
const HIST_KEY = 'worldview.history.v1';

async function api(path, opt = {}) {
  const r = await fetch(API + path, { credentials: 'same-origin', ...opt,
    headers: opt.body ? { 'Content-Type': 'application/json' } : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Lỗi ${r.status}`);
  return d;
}

// Ký hiệu LaTeX model hay chèn ($\rightarrow$...) → Unicode (bài cũ trong lịch sử cũng hiện đúng)
const LATEX = { longrightarrow: '→', rightarrow: '→', to: '→', longleftarrow: '←', leftarrow: '←', gets: '←',
  Longrightarrow: '⇒', Rightarrow: '⇒', implies: '⇒', Leftarrow: '⇐', leftrightarrow: '↔', Leftrightarrow: '⇔', iff: '⇔',
  uparrow: '↑', downarrow: '↓', nearrow: '↗', searrow: '↘', times: '×', div: '÷', pm: '±', cdot: '·', neq: '≠', ne: '≠',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', approx: '≈', sim: '~', infty: '∞', ldots: '…', dots: '…', cdots: '…',
  checkmark: '✓', star: '★', circ: '°', degree: '°', quad: ' ', qquad: ' ', '%': '%', '&': '&', $: '$' };
const LATEX_CMD = new RegExp('\\\\(' + Object.keys(LATEX).sort((a, b) => b.length - a.length)
  .map((k) => k.replace(/[$%&]/g, '\\$&')).join('|') + ')(?![A-Za-z])', 'g');
function delatex(s) {
  const cmd = (t) => t.replace(LATEX_CMD, (_, k) => LATEX[k]);
  return String(s ?? '').replace(/(\$\$?)([^$\n]{1,120}?)\1/g, (m, _d, inner) => (inner.includes('\\')
    ? cmd(inner.replace(/\\(?:text|mathrm|mathbf|textbf)\{([^{}]*)\}/g, '$1')).trim() : m)).replace(LATEX_CMD, (_, k) => LATEX[k]);
}

// Markdown tối giản, an toàn (escape trước rồi mới định dạng); link chỉ nhận http(s)
function md(src) {
  src = delatex(src);
  const inline = (t) => t
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
  const lines = esc(src).split('\n');
  let html = '', i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; html += `<pre>${buf.join('\n')}</pre>`; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      const row = (x, tag) => '<tr>' + x.trim().replace(/^\||\|$/g, '').split('|').map((c) => `<${tag}>${inline(c.trim())}</${tag}>`).join('') + '</tr>';
      html += '<div class="wv-tbl"><table>' + row(l, 'th'); i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) html += row(lines[i++], 'td');
      html += '</table></div>'; continue;
    }
    if (/^&gt;\s?/.test(l)) {
      const buf = []; while (i < lines.length && /^&gt;\s?/.test(lines[i])) buf.push(inline(lines[i++].replace(/^&gt;\s?/, '')));
      html += `<blockquote>${buf.join('<br>')}</blockquote>`; continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { html += `<h${h[1].length + 2}>${inline(h[2])}</h${h[1].length + 2}>`; i++; continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ol = /^\s*\d+\./.test(l); html += ol ? '<ol>' : '<ul>';
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) html += `<li>${inline(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>`;
      html += ol ? '</ol>' : '</ul>'; continue;
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) { html += '<hr>'; i++; continue; }
    if (l.trim()) html += `<p>${inline(l)}</p>`;
    i++;
  }
  return html;
}

const readMin = (t) => Math.max(1, Math.round(String(t || '').split(/\s+/).length / 200));
const loadHist = () => { try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); } catch { return []; } };
const saveHist = (h) => { try { localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(0, 12))); } catch { /* trình duyệt chặn lưu */ } };

const EXAMPLES = [
  'Có nên để con dùng AI làm bài tập không?',
  'Tôi 35 tuổi, có nên bỏ việc ổn định để khởi nghiệp?',
  'AI có lấy mất việc của dân văn phòng không?',
  'Có nên mua nhà hay thuê nhà cả đời?',
  'Làm việc 996 có phải là con đường thành công?',
  'Mạng xã hội đang làm người trẻ cô đơn hơn?',
];
const STAGES = ['Hiểu vấn đề', 'Đọc thế giới 30 ngày', 'Viết góc nhìn'];

const CSS = `
.wv-wrap{max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:26px}
.wv-ask textarea{width:100%;min-height:96px;resize:vertical;font-size:16px;line-height:1.55}
.wv-chips{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}
.wv-chip{font:inherit;font-size:12.5px;padding:5px 11px;border-radius:99px;border:1px solid var(--border-color);background:none;color:var(--text-muted);cursor:pointer}
.wv-chip:hover{border-color:var(--border-accent);color:var(--text-main)}
.wv-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px}
.wv-steps{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.wv-wrap [hidden]{display:none!important}
.wv-step{flex:1 1 160px;font-size:12.5px;padding:9px 12px;border-radius:10px;border:1px solid var(--border-color);color:var(--text-dim)}
.wv-step.on{border-color:var(--border-accent);color:var(--text-main);background:var(--bg-active)}
.wv-step.done{color:var(--text-muted)}
.wv-step b{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:2px}
.wv-wait{color:var(--text-muted);font-size:13.5px;margin-top:10px;min-height:1.2em}
.wv-read{font-size:16px;line-height:1.8;color:var(--text-main);overflow-wrap:anywhere}
.wv-read .wv-kicker{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-dim);margin-bottom:6px}
.wv-read .wv-title{font-size:26px;line-height:1.3;margin:0 0 18px;font-weight:600}
.wv-read h3,.wv-read h4{font-size:19px;margin:28px 0 10px}
.wv-read p{margin:0 0 14px}
.wv-read ul,.wv-read ol{margin:0 0 14px;padding-left:22px}.wv-read li{margin-bottom:8px}
.wv-read a{color:var(--accent, var(--amber));text-decoration:underline;text-underline-offset:3px}
.wv-read blockquote{margin:14px 0;padding:8px 16px;border-left:3px solid var(--border-accent);color:var(--text-muted);font-style:italic}
.wv-read pre{background:var(--bg-input);padding:10px;border-radius:8px;overflow:auto;font-size:13px}
.wv-tbl{overflow-x:auto}.wv-read table{border-collapse:collapse;font-size:14px;margin:8px 0}
.wv-read th,.wv-read td{border:1px solid var(--border-color);padding:5px 9px;text-align:left}
.wv-q{font-size:14px;color:var(--text-muted);border-left:3px solid var(--border-color);padding:4px 12px;margin:22px 0 10px;white-space:pre-wrap}
.wv-src summary{cursor:pointer;font-size:13.5px;color:var(--text-muted)}
.wv-src ul{list-style:none;padding:0;margin:10px 0 0;display:flex;flex-direction:column;gap:8px}
.wv-src li{font-size:13.5px;line-height:1.5}
.wv-src li small{color:var(--text-dim);display:block}
.wv-src .k{display:inline-block;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;padding:1px 7px;border-radius:99px;border:1px solid var(--border-color);color:var(--text-dim);margin-right:6px}
.wv-foot{white-space:pre;font-family:var(--font-mono);font-size:12px;color:var(--text-dim);overflow:auto;margin-top:10px}
.wv-hist{display:flex;flex-direction:column;gap:6px}
.wv-hist button{all:unset;cursor:pointer;font-size:13.5px;padding:7px 10px;border-radius:8px;color:var(--text-main)}
.wv-hist button:hover{background:var(--bg-card-hover)}
.wv-hist small{color:var(--text-dim);margin-left:8px}
.wv-note{font-size:12px;color:var(--text-dim);line-height:1.6}
@media (max-width:700px){.wv-read{font-size:15.5px}.wv-read .wv-title{font-size:22px}}
`;

export const worldviewModule = {
  id: 'worldview',
  name: '5 phút chuyện thế giới',
  route: '/5-phut-chuyen-the-gioi',
  icon: '🌏',
  category: 'Thinking AI',
  description: 'Có một vấn đề mà chưa có chính kiến? Đọc 5 phút: thế giới 30 ngày qua đang nói gì (Reddit, Hacker News, Polymarket, báo chí) và một góc nhìn nhân sinh quan mới, tiến bộ.',
  status: 'active',
  s: null,

  unmount() { if (this.s) { clearTimeout(this.s.poll); this.s = null; } },

  async render(el) {
    this.unmount();
    if (!document.querySelector('style[data-worldview-css]')) {
      const st = document.createElement('style'); st.dataset.worldviewCss = '1'; st.textContent = CSS; document.head.appendChild(st);
    }
    const s = (this.s = { el, busy: false, job: null, history: [], cur: null });
    el.innerHTML = `
      ${pageHero(this, {
        title: '5 phút <span class="thin">chuyện thế giới</span>',
        sub: 'Có một vấn đề mà bạn chưa có suy nghĩ, chính kiến? Viết nó ra. Hub đọc xem thế giới 30 ngày qua đang bàn gì về nó — Reddit, Hacker News, thị trường dự đoán Polymarket, báo chí trong và ngoài nước — rồi trao cho bạn một góc nhìn nhân sinh quan mới, tiến bộ. Đọc trong khoảng 5 phút.',
        word: 'Góc nhìn',
        meta: ['Dữ liệu 30 ngày gần nhất', 'Có dẫn nguồn', 'AI chạy trên máy chủ'],
      })}
      <div class="mp-body"><div class="wv-wrap">
        <div class="mp-panel wv-ask">
          ${panelHead('01', 'Vấn đề', 'của bạn')}
          <textarea class="form-textarea" id="wv-q" maxlength="3000" placeholder="Ví dụ: Tôi không biết nên nghĩ gì về việc người trẻ ngày càng ngại kết hôn..."></textarea>
          <div class="wv-chips" id="wv-ex">${EXAMPLES.map((x) => `<button class="wv-chip">${esc(x)}</button>`).join('')}</div>
          <div class="wv-row"><button class="btn btn-primary" id="wv-go">Cho tôi 5 phút</button>
            <span class="wv-note">Mỗi bài đọc mất khoảng 1-3 phút để thu thập và viết.</span></div>
          <div class="wv-steps" id="wv-steps" hidden></div>
          <div class="wv-wait" id="wv-wait"></div>
        </div>
        <div class="mp-panel" id="wv-out" hidden>
          ${panelHead('02', 'Bài đọc', '5 phút', `
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-secondary btn-sm" id="wv-tts">🔊 Nghe bài đọc (VoxCPM)</button>
              <button class="btn btn-secondary btn-sm" id="wv-docx">📄 Xuất Word (.docx)</button>
              <button class="btn btn-secondary btn-sm" id="wv-copy">📋 Copy Markdown</button>
              <button class="btn btn-secondary btn-sm" id="wv-new">Vấn đề khác</button>
            </div>
          `)}
          <article class="wv-read" id="wv-read"></article>
          <div id="wv-thread"></div>
          <div class="wv-row" style="margin-top:20px">
            <textarea class="form-textarea" id="wv-fq" style="flex:1;min-height:60px" placeholder="Hỏi sâu thêm (vd: Áp vào trường hợp của tôi thì sao? Phản biện góc nhìn này giúp tôi)"></textarea>
            <button class="btn btn-secondary" id="wv-fgo">Hỏi tiếp</button>
          </div>
          <details class="wv-src" id="wv-src" style="margin-top:22px"></details>
        </div>
        <div class="mp-panel" id="wv-histp">
          ${panelHead('03', 'Đã đọc', 'gần đây')}
          <div class="wv-hist" id="wv-hist"></div>
        </div>
        <div class="wv-note" id="wv-note"></div>
      </div></div>`;
    const $ = (id) => el.querySelector('#' + id);

    const steps = (stage) => {
      $('wv-steps').hidden = false;
      $('wv-steps').innerHTML = STAGES.map((t, i) => {
        const n = i + 1; const cls = stage > n ? 'done' : stage === n ? 'on' : '';
        return `<div class="wv-step ${cls}"><b>${stage > n ? '✓' : n}</b>${t}</div>`;
      }).join('');
    };
    const renderHist = () => {
      const h = loadHist();
      $('wv-histp').hidden = !h.length;
      $('wv-hist').innerHTML = h.map((x, i) => `<button data-i="${i}">${esc(x.title || x.question)}<small>${esc(x.date)}</small></button>`).join('');
    };
    const renderSources = (j) => {
      const src = j.sources || [];
      $('wv-src').innerHTML = `<summary>Nguồn đã đọc (${src.length})</summary>` + (src.length ? `<ul>${src.map((x) =>
        `<li><span class="k">${esc(x.kind)}</span><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a><small>${esc(x.meta)}</small></li>`).join('')}</ul>` : '<p class="wv-note">Không thu được nguồn nào trong 30 ngày qua.</p>')
        + (j.footer ? `<div class="wv-foot">${esc(j.footer)}</div>` : '');
    };
    const show = (rec) => {
      s.cur = rec; s.history = rec.history || [];
      $('wv-out').hidden = false;
      $('wv-read').innerHTML = `<div class="wv-kicker">Bài đọc ~${readMin(rec.answer)} phút · ${esc(rec.date)}</div>
        <h2 class="wv-title">${esc(rec.title || rec.question)}</h2>${md(rec.answer)}`;
      $('wv-thread').innerHTML = (rec.thread || []).map((t) => `<div class="wv-q">${esc(t.q)}</div><div class="wv-read">${md(t.a)}</div>`).join('');
      renderSources(rec);
    };
    const lock = (on, msg = '') => { s.busy = on; $('wv-go').disabled = on; $('wv-fgo').disabled = on; $('wv-wait').textContent = msg; };

    const poll = (job, t0, onDone) => {
      const tick = async () => {
        if (this.s !== s) return;
        try {
          const j = await api('/jobs/' + job);
          if (j.status === 'running') {
            if (j.stage) steps(j.stage);
            $('wv-wait').textContent = `${j.msg || 'Đang xử lý'} · ${Math.round((Date.now() - t0) / 1000)}s`;
            s.poll = setTimeout(tick, 2000); return;
          }
          if (j.status === 'done') onDone(j); else toast(j.error || 'Lỗi', 'error');
        } catch (e) { toast(e.message, 'error'); }
        lock(false);
      };
      tick();
    };

    const go = async () => {
      if (s.busy) return;
      const question = $('wv-q').value.trim();
      if (question.length < 5) return toast('Hãy viết vấn đề của bạn trước', 'warning');
      lock(true, 'Đang gửi...'); steps(1);
      try {
        const { job } = await api('/ask', { method: 'POST', body: JSON.stringify({ question }) });
        poll(job, Date.now(), (j) => {
          steps(4); $('wv-steps').hidden = true;
          const rec = { job, question, title: j.title, answer: j.answer, sources: j.sources, footer: j.footer, thread: [],
            history: [{ role: 'user', content: question }, { role: 'assistant', content: j.answer }],
            date: new Date().toLocaleDateString('vi-VN') };
          const h = loadHist(); h.unshift(rec); saveHist(h); renderHist();
          show(rec); $('wv-out').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      } catch (e) { toast(e.message, 'error'); lock(false); $('wv-steps').hidden = true; }
    };

    const followup = async () => {
      if (s.busy || !s.cur) return;
      const question = $('wv-fq').value.trim();
      if (question.length < 5) return toast('Nhập câu hỏi tiếp', 'warning');
      lock(true, 'Đang gửi...');
      try {
        const { job } = await api('/ask', { method: 'POST', body: JSON.stringify({ question, followup: s.cur.job, history: s.history }) });
        $('wv-fq').value = '';
        poll(job, Date.now(), (j) => {
          const rec = s.cur;
          rec.thread = [...(rec.thread || []), { q: question, a: j.answer }];
          rec.history = [...s.history, { role: 'user', content: question }, { role: 'assistant', content: j.answer }];
          const h = loadHist(); const i = h.findIndex((x) => x.job === rec.job); if (i >= 0) { h[i] = rec; saveHist(h); }
          show(rec);
        });
      } catch (e) { toast(e.message, 'error'); lock(false); }
    };

    $('wv-ex').onclick = (e) => { const b = e.target.closest('.wv-chip'); if (b) { $('wv-q').value = b.textContent; $('wv-q').focus(); } };
    $('wv-go').onclick = go;
    $('wv-q').onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go(); };
    $('wv-fgo').onclick = followup;
    $('wv-tts').onclick = () => {
      if (!s.cur?.answer) return;
      const clean = `${s.cur.title || s.cur.question}\n\n${s.cur.answer}`
        .replace(/[#>*_`]/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .slice(0, 2000);
      sessionStorage.setItem('pm_vox_text', clean);
      router.navigate('/VoxCPM');
    };
    $('wv-docx').onclick = async () => {
      if (!s.cur?.answer) return;
      const btn = $('wv-docx');
      btn.disabled = true;
      try {
        const res = await fetch('/api/export/docx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: s.cur.title || s.cur.question || '5 phút chuyện thế giới',
            content: s.cur.answer,
            filename: '5_phut_chuyen_the_gioi.docx',
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '5_phut_chuyen_the_gioi.docx';
        a.click();
        URL.revokeObjectURL(url);
        toast('Đã tải bài đọc Word (.docx)!', 'success');
      } catch (e) { toast('Lỗi xuất Word: ' + e.message, 'error'); }
      finally { btn.disabled = false; }
    };
    $('wv-copy').onclick = async () => {
      if (!s.cur?.answer) return;
      const mdText = `# ${s.cur.title || s.cur.question}\n\n${s.cur.answer}`;
      await navigator.clipboard.writeText(mdText).catch(() => {});
      toast('Đã sao chép Markdown bài đọc!', 'success');
    };
    $('wv-new').onclick = () => { $('wv-out').hidden = true; s.cur = null; $('wv-q').value = ''; $('wv-q').focus(); el.scrollIntoView({ behavior: 'smooth' }); };
    $('wv-hist').onclick = (e) => { const b = e.target.closest('button'); if (b) { show(loadHist()[+b.dataset.i]); $('wv-out').scrollIntoView({ behavior: 'smooth' }); } };
    renderHist();

    try {
      const st = await api('/status');
      if (this.s !== s) return;
      $('wv-note').innerHTML = `Bộ máy nghiên cứu: <a href="${esc(st.source)}" target="_blank" rel="noopener">mvanhorn/last30days-skill</a> (MIT, commit ${esc(st.commit)}) · nguồn: ${esc(st.sources)}${st.news ? ', Google News' : ''}${st.lemmy ? ', Lemmy' : ''} · Model: ${esc(st.model)}${st.llm ? '' : ` · <span style="color:var(--rose)">${esc(st.error)}</span>`}<br>Góc nhìn do AI viết để bạn tham khảo và tự suy ngẫm, không phải chân lý; hãy mở nguồn để kiểm chứng.`;
    } catch (e) { $('wv-note').textContent = e.message; }
  },
};
