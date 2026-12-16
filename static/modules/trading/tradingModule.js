/* Trading AI (/trading): chọn một skill của tradermonty/claude-trading-skills, hỏi bằng tiếng Việt, dán số liệu
   (giá, danh mục, nhật ký lệnh...). Backend: modules/trading, API /api/trading/*, AI local qua Ollama. */

import { eventBus } from '../../stores/eventBus.js';
import { pageHero, panelHead } from '../../components/pageHero.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, type = 'info') => eventBus.emit('toast:show', { message, type });
const API = '/api/trading';

async function api(path, opt = {}) {
  const r = await fetch(API + path, { credentials: 'same-origin', ...opt,
    headers: opt.body ? { 'Content-Type': 'application/json' } : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Lỗi ${r.status}`);
  return d;
}

// Markdown tối giản, an toàn (escape trước rồi mới định dạng)
function md(src) {
  const inline = (t) => t.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
  const lines = esc(src).split('\n');
  let html = '', i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; html += `<pre>${buf.join('\n')}</pre>`; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      const row = (x, tag) => '<tr>' + x.trim().replace(/^\||\|$/g, '').split('|').map((c) => `<${tag}>${inline(c.trim())}</${tag}>`).join('') + '</tr>';
      html += '<div class="tr-tbl"><table>' + row(l, 'th'); i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) html += row(lines[i++], 'td');
      html += '</table></div>'; continue;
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

const CSS = `
.tr-wrap{display:grid;grid-template-columns:340px 1fr;gap:30px;align-items:start}
.tr-search{width:100%;margin-bottom:12px}
.tr-cats{display:flex;flex-direction:column;gap:14px;max-height:70vh;overflow:auto;padding-right:4px}
.tr-cat h4{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--text-dim);margin:0 0 6px}
.tr-skill{display:block;width:100%;text-align:left;background:none;border:1px solid transparent;border-radius:8px;padding:7px 10px;color:var(--text-main);cursor:pointer;font:inherit;font-size:13.5px}
.tr-skill:hover{background:var(--bg-card-hover)}
.tr-skill.on{border-color:var(--border-accent);background:var(--bg-active)}
.tr-skill small{display:block;color:var(--text-dim);font-size:11.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tr-info{font-size:13.5px;color:var(--text-muted);line-height:1.6;margin-bottom:16px}
.tr-tag{display:inline-block;font-size:11px;padding:2px 8px;border-radius:99px;border:1px solid var(--border-color);margin:6px 6px 0 0;color:var(--text-muted)}
.tr-tag.warn{border-color:var(--amber);color:var(--amber)}
.tr-form{display:flex;flex-direction:column;gap:12px}
.tr-form textarea{width:100%;min-height:90px;resize:vertical}
.tr-form textarea.data{min-height:120px;font-family:var(--font-mono);font-size:12.5px}
.tr-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.tr-msgs{display:flex;flex-direction:column;gap:14px;margin-top:22px}
.tr-msg{border:1px solid var(--border-color);border-radius:12px;padding:14px 18px;line-height:1.65;font-size:14px;overflow-wrap:anywhere}
.tr-msg.user{background:var(--bg-elevated);white-space:pre-wrap}
.tr-msg.ai h3,.tr-msg.ai h4,.tr-msg.ai h5,.tr-msg.ai h6{margin:14px 0 6px}
.tr-msg.ai pre{background:var(--bg-input);padding:10px;border-radius:8px;overflow:auto;font-size:12.5px}
.tr-msg.ai code{font-family:var(--font-mono);font-size:.92em}
.tr-tbl{overflow-x:auto}.tr-msg table{border-collapse:collapse;font-size:13px;margin:8px 0}
.tr-msg th,.tr-msg td{border:1px solid var(--border-color);padding:5px 9px;text-align:left}
.tr-msg .who{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--text-dim);margin-bottom:6px}
.tr-wait{color:var(--text-muted);font-size:13.5px}
.tr-note{font-size:12px;color:var(--text-dim);margin-top:14px}
.tr-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--border-color)}
@media (max-width:900px){.tr-wrap{grid-template-columns:1fr}.tr-cats{max-height:40vh}}
`;

export const tradingModule = {
  id: 'trading',
  name: 'Trading AI',
  route: '/trading',
  icon: '📈',
  category: 'Finance AI',
  description: 'Trợ lý giao dịch với 74 skill của claude-trading-skills: bối cảnh thị trường, sàng lọc cổ phiếu, kế hoạch lệnh, quản trị rủi ro, nhật ký giao dịch — chạy AI local.',
  status: 'active',
  s: null,

  unmount() { if (this.s) { clearTimeout(this.s.poll); this.s = null; } },

  async render(el) {
    this.unmount();
    if (!document.querySelector('style[data-trading-css]')) {
      const st = document.createElement('style'); st.dataset.tradingCss = '1'; st.textContent = CSS; document.head.appendChild(st);
    }
    const s = (this.s = { el, skills: [], cur: null, history: [], busy: false, status: null });
    el.innerHTML = `
      ${pageHero(this, {
        title: 'Trading <span class="thin">AI</span>',
        sub: 'Chọn một skill phân tích (bối cảnh thị trường, sàng lọc, kế hoạch lệnh, quản trị rủi ro, nhật ký giao dịch...), đặt câu hỏi và dán số liệu của bạn. AI local làm theo phương pháp của bộ skill claude-trading-skills.',
        word: 'Trading',
        meta: ['74 skill', 'AI chạy trên máy chủ', 'Không gửi dữ liệu ra ngoài'],
      })}
      <div class="mp-body"><div class="tr-wrap">
        <div class="mp-panel">
          ${panelHead('01', 'Skill', 'phân tích')}
          <input class="form-input tr-search" id="tr-q" placeholder="Tìm skill (vd: vcp, dividend, position)..." />
          <div class="tr-cats" id="tr-cats"><div class="mp-empty">Đang tải...</div></div>
        </div>
        <div class="mp-panel">
          ${panelHead('02', 'Hỏi', 'AI', '<button class="btn btn-secondary btn-sm" id="tr-reset">Cuộc trò chuyện mới</button>')}
          <div id="tr-info" class="tr-info"></div>
          <div class="tr-form">
            <textarea class="form-textarea" id="tr-question" placeholder="Ví dụ: Đánh giá thiết lập VCP của mã này và lập kế hoạch vào lệnh với rủi ro 1% tài khoản 500 triệu."></textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:12px;color:var(--text-dim);">Số liệu thị trường / danh mục / nhật ký lệnh (tùy chọn):</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <input type="file" id="tr-file" accept=".xlsx,.xls,.csv,.txt,.json" style="display:none" />
                <button type="button" class="btn btn-secondary btn-sm" id="tr-file-btn">📂 Tải CSV / Excel / TXT</button>
                <button type="button" class="btn btn-secondary btn-sm" id="tr-sample">✨ Nạp dữ liệu mẫu</button>
              </div>
            </div>
            <textarea class="form-textarea data" id="tr-data" placeholder="(Tuỳ chọn) Dán dữ liệu: bảng giá OHLCV, danh mục, nhật ký lệnh, chỉ số... dạng CSV hoặc văn bản"></textarea>
            <div class="tr-row"><button class="btn btn-primary" id="tr-send">Phân tích</button><span class="tr-wait" id="tr-wait"></span></div>
          </div>
          <div class="tr-msgs" id="tr-msgs"></div>
          <div class="tr-note" id="tr-note"></div>
        </div>
      </div></div>`;
    const $ = (id) => el.querySelector('#' + id);

    const list = () => {
      const q = $('tr-q').value.trim().toLowerCase();
      const groups = {};
      for (const k of s.skills) {
        if (q && !`${k.id} ${k.name} ${k.summary}`.toLowerCase().includes(q)) continue;
        (groups[k.category_vi] ||= []).push(k);
      }
      $('tr-cats').innerHTML = Object.entries(groups).map(([c, arr]) => `<div class="tr-cat"><h4>${esc(c)}</h4>${arr.map((k) =>
        `<button class="tr-skill${s.cur?.id === k.id ? ' on' : ''}" data-id="${esc(k.id)}" title="${esc(k.summary)}">${esc(k.name)}<small>${esc(k.summary)}</small></button>`).join('')}</div>`).join('')
        || '<div class="mp-empty">Không thấy skill phù hợp</div>';
    };
    const pick = (k) => {
      s.cur = k; s.history = []; $('tr-msgs').innerHTML = '';
      $('tr-info').innerHTML = `<b style="color:var(--text-main)">${esc(k.name)}</b> — ${esc(k.description || k.summary)}<br>
        ${k.timeframe ? `<span class="tr-tag">${esc(k.timeframe)}</span>` : ''}${k.difficulty ? `<span class="tr-tag">${esc(k.difficulty)}</span>` : ''}
        ${k.needs_data.length ? `<span class="tr-tag warn" title="Skill gốc lấy dữ liệu qua API; ở đây hãy dán số liệu vào ô dữ liệu">Cần bạn dán dữ liệu: ${esc(k.needs_data.join(', '))}</span>` : ''}`;
      list();
    };
    const add = (role, text) => {
      const d = document.createElement('div');
      d.className = `tr-msg ${role === 'user' ? 'user' : 'ai'}`;
      d.innerHTML = `<div class="who">${role === 'user' ? 'Bạn' : 'Trading AI · ' + esc(s.cur?.name)}</div>` + (role === 'user' ? esc(text) : md(text));
      if (role !== 'user') {
        const bar = document.createElement('div');
        bar.className = 'tr-actions';
        const btnCopy = document.createElement('button');
        btnCopy.type = 'button';
        btnCopy.className = 'btn btn-secondary btn-sm';
        btnCopy.textContent = '📋 Sao chép';
        btnCopy.onclick = async () => {
          await navigator.clipboard.writeText(text).catch(() => {});
          toast('Đã sao chép kết quả phân tích!', 'success');
        };
        const btnWord = document.createElement('button');
        btnWord.type = 'button';
        btnWord.className = 'btn btn-secondary btn-sm';
        btnWord.textContent = '📄 Xuất Word';
        btnWord.onclick = async () => {
          btnWord.disabled = true;
          try {
            const res = await fetch('/api/export/docx', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: `Trading AI — ${s.cur?.name || 'Phân tích giao dịch'}`,
                content: text,
                filename: 'trading_analysis.docx',
              }),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'trading_analysis.docx';
            a.click();
            URL.revokeObjectURL(url);
            toast('Đã tải báo cáo Word!', 'success');
          } catch (e) { toast('Lỗi xuất Word: ' + e.message, 'error'); }
          finally { btnWord.disabled = false; }
        };
        const btnXlsx = document.createElement('button');
        btnXlsx.type = 'button';
        btnXlsx.className = 'btn btn-secondary btn-sm';
        btnXlsx.textContent = '📊 Xuất Excel';
        btnXlsx.onclick = async () => {
          btnXlsx.disabled = true;
          try {
            const res = await fetch('/api/ai/tools/doc_create_excel', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: `Trading_${s.cur?.id || 'Analysis'}`,
                content: text,
              }),
            });
            const out = await res.json().catch(() => ({}));
            if (!res.ok || !out.ok) throw new Error(out.error || `HTTP ${res.status}`);
            const dl = out.artifacts?.[0]?.url;
            if (dl) {
              const a = document.createElement('a');
              a.href = dl;
              a.download = out.artifacts[0].name || 'trading_analysis.xlsx';
              a.click();
              toast(out.summary || 'Đã tạo file Excel!', 'success');
            } else {
              toast(out.summary || 'Đã xuất Excel thành công!', 'success');
            }
          } catch (e) { toast('Không tách được bảng để xuất Excel: ' + e.message, 'error'); }
          finally { btnXlsx.disabled = false; }
        };
        bar.append(btnCopy, btnWord, btnXlsx);
        d.appendChild(bar);
      }
      $('tr-msgs').appendChild(d); d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    $('tr-file-btn').onclick = () => $('tr-file').click();
    $('tr-file').onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      $('tr-wait').textContent = `Đang đọc ${file.name}...`;
      try {
        const res = await fetch(API + '/parse-file', { method: 'POST', body: fd });
        const d = await res.json().catch(() => ({}));
        if (!res.ok || !d.ok) throw new Error(d.error || `HTTP ${res.status}`);
        $('tr-data').value = d.preview_text;
        toast(`Đã nạp ${d.rows} dòng từ ${d.filename}`, 'success');
      } catch (err) { toast(err.message, 'error'); }
      finally { $('tr-wait').textContent = ''; e.target.value = ''; }
    };
    $('tr-sample').onclick = () => {
      if (!$('tr-question').value.trim()) {
        $('tr-question').value = 'Phân tích xu hướng OHLCV, vùng hỗ trợ/kháng cự và đề xuất kế hoạch vào lệnh quản trị rủi ro 1% cho tài khoản 500 triệu.';
      }
      $('tr-data').value = [
        'Date,Ticker,Open,High,Low,Close,Volume',
        '2026-12-07,FPT,142.0,144.5,141.2,144.0,2150000',
        '2026-12-08,FPT,144.2,145.8,143.5,145.0,1890000',
        '2026-12-09,FPT,145.0,146.0,144.4,144.8,1420000',
        '2026-12-10,FPT,144.9,145.4,144.1,145.2,1180000',
        '2026-12-11,FPT,145.5,149.8,145.2,149.5,3850000',
        '2026-12-14,FPT,149.6,151.4,148.9,150.8,3120000',
      ].join('\n');
      toast('Đã nạp dữ liệu mẫu OHLCV!', 'success');
    };

    $('tr-q').oninput = list;
    $('tr-cats').onclick = (e) => { const b = e.target.closest('.tr-skill'); if (b) pick(s.skills.find((k) => k.id === b.dataset.id)); };
    $('tr-reset').onclick = () => { s.history = []; $('tr-msgs').innerHTML = ''; };
    $('tr-send').onclick = async () => {
      if (s.busy) return;
      if (!s.cur) return toast('Chọn một skill ở bên trái trước', 'warning');
      const question = $('tr-question').value.trim(); const data = $('tr-data').value;
      if (question.length < 3) return toast('Nhập câu hỏi / yêu cầu', 'warning');
      s.busy = true; $('tr-send').disabled = true; $('tr-wait').textContent = 'Đang gửi...';
      try {
        const { job } = await api('/ask', { method: 'POST', body: JSON.stringify({ skill: s.cur.id, question, data, history: s.history }) });
        add('user', question + (data.trim() ? `\n\n[+ ${data.trim().length.toLocaleString('vi-VN')} ký tự dữ liệu]` : ''));
        const userTurn = question + (data.trim() ? `\n\n${data.trim().slice(0, 4000)}` : '');
        $('tr-question').value = '';
        const t0 = Date.now();
        const tick = async () => {
          if (this.s !== s) return;
          try {
            const j = await api('/jobs/' + job);
            if (j.status === 'running') { $('tr-wait').textContent = `${j.msg || 'Đang xử lý'} · ${Math.round((Date.now() - t0) / 1000)}s`; s.poll = setTimeout(tick, 2000); return; }
            if (j.status === 'done') { add('ai', j.answer); s.history.push({ role: 'user', content: userTurn }, { role: 'assistant', content: j.answer }); }
            else toast(j.error || 'Lỗi', 'error');
          } catch (e) { toast(e.message, 'error'); }
          s.busy = false; $('tr-send').disabled = false; $('tr-wait').textContent = '';
        };
        tick();
      } catch (e) { toast(e.message, 'error'); s.busy = false; $('tr-send').disabled = false; $('tr-wait').textContent = ''; }
    };

    try {
      const [st, sk] = await Promise.all([api('/status'), api('/skills')]);
      if (this.s !== s) return;
      s.skills = sk.skills; s.status = st;
      $('tr-note').innerHTML = `Bộ skill: <a href="${esc(st.source)}" target="_blank" rel="noopener">tradermonty/claude-trading-skills</a> (MIT, commit ${esc(st.commit)}) · Model: ${esc(st.model)}${st.llm ? '' : ` · <span style="color:var(--rose)">${esc(st.error)}</span>`}<br>Phân tích chỉ mang tính tham khảo, không phải khuyến nghị đầu tư.`;
      list();
      pick(s.skills.find((k) => k.id === 'trading-skills-navigator') || s.skills[0]);
    } catch (e) { $('tr-cats').innerHTML = `<div class="mp-error">${esc(e.message)}</div>`; }
  },
};
