/**
 * ZEROXAI Brain Studio Modal
 * Manage Long-Term Memory, Pluggable Skill Studio (SKILL.md), and Scheduled Automations.
 */
import { svgIcon } from './icons.js';
import { eventBus } from '../stores/eventBus.js';
import { workspaceStore } from '../stores/workspaceStore.js';

const esc = (s) => String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
function scheduleLabel(a) {
  if (a.schedule_type === 'interval') return `Mỗi ${a.interval_minutes} phút`;
  if (a.schedule_type === 'weekly') return `${(a.weekdays || [0]).map((d) => WEEKDAYS[d]).join(', ')} hằng tuần ${a.time_hhmm}`;
  if (a.schedule_type === 'monthly') return `${Number(a.day_of_month) >= 31 ? 'Ngày cuối' : `Ngày ${a.day_of_month || 1}`} hằng tháng ${a.time_hhmm}`;
  return `Hằng ngày ${a.time_hhmm}`;
}

async function apiJson(url, opts = {}) {
  const r = await fetch(url, opts);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}

class BrainStudioModal {
  constructor() {
    this._el = null;
    this._tab = 'memory';
    this._memories = [];
    this._skills = [];
    this._automations = [];
    this._watchers = [];
    this._recipes = { builtin: [], saved: [] };
    this._lessons = [];
    this._exps = [];
    this._stats = null;
    this._loading = false;
  }

  async open(tab = 'memory') {
    this._tab = tab;
    if (!this._el) {
      this._el = document.createElement('div');
      this._el.className = 'zs-modal-backdrop';
      this._el.addEventListener('click', (e) => {
        if (e.target === this._el) this.close();
      });
      document.body.appendChild(this._el);
    }
    this._render();
    await this._loadCurrent();
  }

  close() {
    if (this._el) {
      this._el.remove();
      this._el = null;
    }
  }

  async _loadCurrent() {
    this._loading = true;
    this._render();
    try {
      if (this._tab === 'memory') {
        const d = await apiJson('/api/workspace/memory');
        this._memories = d.memories || [];
      } else if (this._tab === 'brain') {
        const [st, ls, ex] = await Promise.all([
          apiJson('/api/brain/stats'), apiJson('/api/brain/lessons'), apiJson('/api/brain/experiences?limit=40'),
        ]);
        this._stats = st;
        this._lessons = ls.lessons || [];
        this._exps = ex.experiences || [];
      } else if (this._tab === 'skills') {
        const d = await apiJson('/api/workspace/skills');
        this._skills = d.skills || [];
      } else if (this._tab === 'recipes') {
        this._recipes = await workspaceStore.loadRecipes(true);
      } else if (this._tab === 'watchers') {
        const d = await apiJson('/api/workspace/watchers');
        this._watchers = d.watchers || [];
      } else if (this._tab === 'analyses') {
        const d = await apiJson('/api/workspace/analyses');
        this._analyses = d.analyses || [];
      } else if (this._tab === 'goals') {
        const d = await apiJson('/api/workspace/goals');
        this._goals = (d.goals || []).filter((g) => g.status !== 'cancelled');
      } else {
        const d = await apiJson('/api/workspace/automations');
        this._automations = d.automations || [];
      }
    } catch (err) {
      eventBus.emit('toast:show', { message: err.message, type: 'error' });
    } finally {
      this._loading = false;
      this._render();
    }
  }

  _renderBody() {
    if (this._loading) {
      return `<div style="padding:28px;text-align:center;color:var(--text-muted);font-size:13px;">Đang tải dữ liệu…</div>`;
    }

    if (this._tab === 'memory') {
      return `
        <div style="font-size:12.5px;color:var(--text-secondary);">
          ZEROXAI tự động ghi nhớ khi bạn nhắn <em>"Hãy nhớ..."</em> hoặc bạn có thể thêm trực tiếp bên dưới. Bộ nhớ này đi theo bạn ở mọi cuộc trò chuyện.
        </div>
        <form id="zsMemForm" class="zs-form-row">
          <input class="zs-input" id="zsMemText" placeholder="Ví dụ: Công ty tôi là ABC, báo cáo luôn dùng đơn vị VNĐ và giọng văn súc tích…" required />
          <button type="submit" class="mac-btn mac-btn-primary">Lưu ghi nhớ</button>
        </form>
        ${this._memories.length ? this._memories.map((m) => `
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;">${esc(m.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${m.source === 'auto' ? 'AI tự ghi nhớ từ hội thoại' : m.source === 'chat' ? 'Tự học từ Chat' : m.source === 'tool' ? 'AI lưu theo yêu cầu' : 'Thêm thủ công'}</div>
            </div>
            <button type="button" class="mac-icon-btn" data-del-mem="${esc(m.id)}" title="Xóa ghi nhớ">${svgIcon('trash', 14, 1.8)}</button>
          </div>
        `).join('') : `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Chưa có mục ghi nhớ nào.</div>`}
      `;
    }

    if (this._tab === 'brain') {
      const st = this._stats || {};
      const pct = st.experiences ? Math.round((100 * st.success) / st.experiences) : 0;
      const when = (t) => new Date(t * 1000).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
      return `
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Mỗi lần ZEROXAI dùng công cụ đều được ghi lại. Khi công cụ lỗi hoặc bạn chấm 👎, AI tự rút <b>bài học</b>; trước mỗi việc mới, các bài học liên quan được nạp vào để làm tốt hơn. Bạn có thể tự dạy, sửa, tắt hoặc xóa bài học.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="mac-badge">Kinh nghiệm: <b>${st.experiences || 0}</b></span>
          <span class="mac-badge mac-badge-green">Thành công: <b>${pct}%</b></span>
          <span class="mac-badge">👍 ${st.thumbs_up || 0} · 👎 ${st.thumbs_down || 0}</span>
          <span class="mac-badge mac-badge-blue">Bài học: <b>${st.lessons_active || 0}</b>/${st.lessons || 0} · đã dùng ${st.lesson_uses || 0} lần</span>
        </div>
        <form id="zsLessonForm" class="zs-form-row">
          <input class="zs-input" id="zsLessonText" placeholder="Dạy AI một bài học, vd: Báo cáo gửi sếp luôn có bảng số liệu và tối đa 1 trang" required />
          <input class="zs-input" id="zsLessonTool" placeholder="Công cụ (tùy chọn, vd: genreport.generate)" style="max-width:220px;" />
          <button type="submit" class="mac-btn mac-btn-primary">Dạy AI</button>
        </form>
        <strong style="font-size:13px;">Bài học</strong>
        ${this._lessons.length ? this._lessons.map((l) => `
          <div class="zs-card" style="${l.active ? '' : 'opacity:.55;'}">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;color:var(--text-primary);line-height:1.45;" contenteditable="true" data-edit-lesson="${esc(l.id)}" title="Bấm để sửa, rời ô để lưu">${esc(l.text)}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
                ${l.tool ? `${esc(l.tool)} · ` : ''}${l.source === 'manual' ? 'Bạn dạy' : l.source === 'auto:feedback' ? 'Học từ 👎' : 'Tự học từ lỗi'} · điểm ${Number(l.score).toFixed(1)} · dùng ${l.uses} lần${l.has_vector ? '' : ' · chưa có vector'}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-lesson="${esc(l.id)}" data-next-en="${l.active ? '0' : '1'}" style="font-size:12px;padding:5px 9px;">${l.active ? 'Tắt' : 'Bật'}</button>
              <button type="button" class="mac-icon-btn" data-del-lesson="${esc(l.id)}" title="Xóa bài học">${svgIcon('trash', 14, 1.8)}</button>
            </div>
          </div>
        `).join('') : `<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:13px;">Chưa có bài học nào — AI sẽ tự học khi có lỗi hoặc khi bạn chấm 👎.</div>`}
        <strong style="font-size:13px;">Lần chạy gần đây</strong>
        ${this._exps.map((x) => `
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;"><span class="mac-badge ${x.ok ? 'mac-badge-green' : ''}" style="font-size:10.5px;">${x.ok ? 'OK' : 'Lỗi'}</span> <b>${esc(x.tool)}</b> · ${when(x.created_at)} · ${(x.duration_ms / 1000).toFixed(1)}s</div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(x.prompt || x.summary || '')}</div>
              ${x.error ? `<div style="font-size:11.5px;color:var(--color-danger,#d33);margin-top:2px;">${esc(x.error.slice(0, 200))}</div>` : ''}
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${esc(x.id)}" data-rating="1" style="font-size:13px;padding:4px 8px;${x.rating > 0 ? 'background:var(--bg-surface-secondary);' : ''}">👍</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-rate-exp="${esc(x.id)}" data-rating="-1" style="font-size:13px;padding:4px 8px;${x.rating < 0 ? 'background:var(--bg-surface-secondary);' : ''}">👎</button>
            </div>
          </div>
        `).join('')}
      `;
    }

    if (this._tab === 'skills') {
      return `
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Mỗi Skill là một quy trình chuẩn (<code>skills/*/SKILL.md</code>) dạy ZEROXAI cách phối hợp công cụ theo chuyên môn riêng của bạn.
        </div>
        <form id="zsSkillForm" style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;border:1px solid var(--border-primary);background:var(--bg-surface-secondary);">
          <div class="zs-form-row">
            <input class="zs-input" id="zsSkName" placeholder="Tên kỹ năng (vd: Phân tích hợp đồng xây dựng)" required />
            <input class="zs-input" id="zsSkTriggers" placeholder="Từ khóa kích hoạt, cách nhau dấu phẩy (vd: hợp đồng, nghiệm thu)" />
          </div>
          <input class="zs-input" id="zsSkDesc" placeholder="Mô tả ngắn gọn kỹ năng này làm gì" />
          <textarea class="zs-textarea" id="zsSkBody" placeholder="Hướng dẫn các bước để ZEROXAI thực hiện khi kích hoạt kỹ năng này…" required></textarea>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="mac-btn mac-btn-primary">+ Tạo / Cập nhật Skill</button>
          </div>
        </form>
        ${this._skills.map((sk) => `
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;">
                <strong style="font-size:13.5px;">${esc(sk.name)}</strong>
                <span class="mac-badge ${sk.enabled ? 'mac-badge-green' : ''}" style="font-size:10.5px;">${sk.enabled ? 'Đang bật' : 'Đang tắt'}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${esc(sk.description || sk.instructions.slice(0, 140))}</div>
              ${sk.triggers?.length ? `<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Từ khóa: ${esc(sk.triggers.join(', '))}</div>` : ''}
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-sk="${esc(sk.id)}" data-next-en="${sk.enabled ? '0' : '1'}" style="font-size:12px;padding:5px 9px;">${sk.enabled ? 'Tắt' : 'Bật'}</button>
              <button type="button" class="mac-icon-btn" data-del-sk="${esc(sk.id)}" title="Xóa skill">${svgIcon('trash', 14, 1.8)}</button>
            </div>
          </div>
        `).join('')}
      `;
    }

    if (this._tab === 'recipes') {
      const card = (r) => `
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${esc(r.emoji)} ${esc(r.name)}</strong>
              <span class="mac-badge" style="font-size:10.5px;">${r.steps.length} bước</span>
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${esc(r.description)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${esc(r.steps.join(' → '))} · ${esc(r.hint || '')}</div>
          </div>
          ${r.saved ? `<button type="button" class="mac-icon-btn" data-del-recipe="${esc(r.slug)}" title="Xoá quy trình">${svgIcon('trash', 14, 1.8)}</button>` : ''}
        </div>`;
      return `
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Quy trình nối nhiều Studio thành một lệnh. Chọn ở ô <b>🧩 Quy trình</b> cạnh nút gửi (hoặc nhắn tự nhiên, vd "làm biên bản họp" kèm file ghi âm).
          Sau một lượt chạy nhiều bước ưng ý, bấm <b>🧩 Lưu thành quy trình</b> dưới câu trả lời để dùng lại.
        </div>
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">Của tôi</div>
        ${this._recipes.saved.length ? this._recipes.saved.map(card).join('') : `<div style="padding:10px;color:var(--text-muted);font-size:12.5px;">Chưa lưu quy trình nào.</div>`}
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">Có sẵn</div>
        ${this._recipes.builtin.map(card).join('')}
      `;
    }

    if (this._tab === 'watchers') {
      const KIND = { page: 'Trang web', news: 'Tin tức', github: 'GitHub', youtube: 'YouTube', value: 'Con số' };
      const STATUS = { ok: ['Đang canh', 'mac-badge-green'], new: ['Chờ ghi mốc', 'mac-badge-blue'], retrying: ['Đang thử lại', ''], error: ['Lỗi', ''] };
      const when = (ms) => (ms ? new Date(ms).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—');
      const every = (m) => (m % 60 === 0 ? `${m / 60} giờ` : `${m} phút`);
      return `
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Giao cho ZEROXAI canh một nguồn lâu dài — chỉ báo (chuông + cuộc trò chuyện “[Theo dõi] …”) khi có thay đổi đáng chú ý.
          Có thể nhắn ngay trong chat, ví dụ: <em>“báo tôi khi có tin mới về VinFast”</em>, <em>“theo dõi https://… báo khi có chữ "tuyển kế toán"”</em>,
          <em>“theo dõi giá vàng SJC ở https://… báo khi trên 160 triệu”</em>, <em>“theo dõi kênh https://youtube.com/@…”</em>.
        </div>
        <form id="zsWatchForm" class="zs-form-row">
          <input class="zs-input" id="zsWatchReq" placeholder="Cần theo dõi gì? (vd: báo tôi khi có tin mới về giá điện)" required />
          <button type="submit" class="mac-btn mac-btn-primary">+ Giao theo dõi</button>
        </form>
        ${this._watchers.length ? this._watchers.map((w) => {
          const [stLabel, stCls] = w.enabled ? (STATUS[w.status] || STATUS.new) : ['Đang tắt', ''];
          return `
          <div class="zs-card">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;">${esc(w.name)}</strong>
                <span class="mac-badge" style="font-size:10.5px;">${esc(KIND[w.kind] || w.kind)} · mỗi ${every(w.interval_minutes)}</span>
                <span class="mac-badge ${stCls}" style="font-size:10.5px;">${stLabel}</span>
                ${w.alerts ? `<span class="mac-badge mac-badge-blue" style="font-size:10.5px;">🔔 ${w.alerts} lần báo</span>` : ''}
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;word-break:break-all;">${esc(w.target)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">
                Kiểm tra lần cuối: ${when(w.last_check_at)}${w.last_summary ? ` — ${esc(w.last_summary)}` : ''}
                ${w.last_error ? `<br><span style="color:#e11d48;">Lỗi: ${esc(w.last_error)} (tự thử lại lúc ${when(w.next_check_at)})</span>` : ''}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="mac-btn mac-btn-ghost" data-check-watch="${esc(w.id)}" style="font-size:12px;padding:5px 9px;">Kiểm tra ngay</button>
              <button type="button" class="mac-btn mac-btn-ghost" data-toggle-watch="${esc(w.id)}" data-next-en="${w.enabled ? '0' : '1'}" style="font-size:12px;padding:5px 9px;">${w.enabled ? 'Tắt' : 'Bật'}</button>
              <button type="button" class="mac-icon-btn" data-del-watch="${esc(w.id)}" title="Xoá theo dõi">${svgIcon('trash', 14, 1.8)}</button>
            </div>
          </div>`;
        }).join('') : `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Chưa có mục theo dõi nào.</div>`}
      `;
    }

    if (this._tab === 'analyses') {
      const when = (ts) => new Date(ts * 1000).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
      return `
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Mỗi lần nhờ ZEROXAI phân tích tệp Excel/CSV trong chat (vd: <em>“doanh thu theo vùng, vẽ biểu đồ theo tháng”</em>), kết quả được lưu ở đây.
          Khi có số liệu mới, tải tệp <strong>cùng tên</strong> lên rồi bấm <strong>Chạy lại</strong>: chạy đúng đoạn mã cũ (không cần AI, ra số ngay).
        </div>
        ${this._analyses?.length ? this._analyses.map((a) => {
          const run = (a.runs || [])[0] || {};
          const imgs = (run.artifacts || []).filter((x) => /\.png$/i.test(x.name || ''));
          const files = (run.artifacts || []).filter((x) => !/\.png$/i.test(x.name || ''));
          return `
          <div class="zs-card" style="flex-direction:column;align-items:stretch;gap:6px;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:13.5px;flex:1;min-width:160px;">📊 ${esc(a.title)}</strong>
              <span class="mac-badge" style="font-size:10.5px;">${esc((a.files || []).map((f) => f.name).join(', '))}</span>
              <span class="mac-badge" style="font-size:10.5px;">chạy ${run.ts ? when(run.ts) : '—'}</span>
              <button type="button" class="mac-btn mac-btn-ghost" data-rerun-analysis="${esc(a.id)}" style="font-size:12px;padding:5px 9px;">↻ Chạy lại</button>
              <button type="button" class="mac-icon-btn" data-del-analysis="${esc(a.id)}" title="Xoá">${svgIcon('trash', 14, 1.8)}</button>
            </div>
            ${imgs.length ? `<div style="display:flex;gap:8px;overflow-x:auto;">${imgs.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener"><img src="${esc(x.url)}" alt="${esc(x.name)}" loading="lazy" style="height:150px;border-radius:8px;border:1px solid var(--border-subtle);background:#fff;" /></a>`).join('')}</div>` : ''}
            ${run.stdout ? `<pre style="margin:0;max-height:200px;overflow:auto;padding:8px 10px;border-radius:8px;background:var(--bg-surface-secondary);font:11.5px/1.45 ui-monospace,Consolas,monospace;white-space:pre;">${esc(run.stdout)}</pre>` : ''}
            <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px;">
              ${files.map((x) => `<a class="mac-btn mac-btn-ghost" href="${esc(x.url)}${String(x.url).includes('?') ? '&' : '?'}download=1" download="${esc(x.name)}" style="font-size:12px;padding:4px 9px;">⬇ ${esc(x.name)}</a>`).join('')}
              <details style="flex-basis:100%;"><summary style="cursor:pointer;color:var(--text-muted);">Câu hỏi & mã Python</summary>
                <div style="margin:4px 0;color:var(--text-secondary);">${esc(a.question)}</div>
                <pre style="margin:0;max-height:240px;overflow:auto;padding:8px 10px;border-radius:8px;background:var(--bg-surface-secondary);font:11.5px/1.45 ui-monospace,Consolas,monospace;white-space:pre;">${esc(a.code)}</pre>
              </details>
            </div>
          </div>`;
        }).join('') : `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Chưa có bảng phân tích nào. Đính kèm tệp Excel/CSV trong chat và hỏi bằng lời để bắt đầu.</div>`}
      `;
    }

    if (this._tab === 'goals') {
      const ST = { active: ['Đang chạy', 'mac-badge-green'], paused: ['Tạm dừng', ''], done: ['Hoàn thành', 'mac-badge-blue'] };
      const ICON = { todo: '⬜', running: '⏳', done: '✅', skipped: '⏭️', needs_approval: '⚠️', error: '❌', blocked: '⛔' };
      const dmy = (iso) => (iso ? iso.split('-').reverse().slice(0, 2).join('/') : '—');
      return `
        <div style="font-size:12.5px;color:var(--text-secondary);">
          Giao một mục tiêu nhiều ngày — ZEROXAI chia thành các bước, <strong>🤖 tự làm</strong> phần chuẩn bị (nghiên cứu, soạn tài liệu, lập bảng…) mỗi ngày một bước,
          nhắc <strong>👤 việc của bạn</strong> khi tới hạn và báo tiến độ ở chuông + bản tin sáng. Nhắn trong chat cũng được:
          <em>“mục tiêu: chuẩn bị ra mắt sơn chống thấm mới trước 1/3”</em>, <em>“xong bước 2”</em>, <em>“tiến độ mục tiêu”</em>.
        </div>
        <form id="zsGoalForm" class="zs-form-row">
          <input class="zs-input" id="zsGoalReq" placeholder="Mục tiêu dài hạn (vd: tăng 1.000 khách đăng ký bản tin trong 2 tháng)" required />
          <input class="zs-input" id="zsGoalDl" type="date" title="Hạn chót (tuỳ chọn)" style="max-width:150px;" />
          <button type="submit" class="mac-btn mac-btn-primary" id="zsGoalBtn">+ Giao mục tiêu</button>
        </form>
        ${this._goals?.length ? this._goals.map((g) => {
          const [d, n] = g.progress || [0, 0];
          const [stLabel, stCls] = ST[g.status] || [g.status, ''];
          return `
          <div class="zs-card" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:13.5px;flex:1;min-width:160px;">🎯 ${esc(g.title)}</strong>
              <span class="mac-badge ${stCls}" style="font-size:10.5px;">${stLabel}</span>
              <span class="mac-badge" style="font-size:10.5px;">${d}/${n} bước${g.deadline ? ` · hạn ${dmy(g.deadline)}/${g.deadline.slice(0, 4)}` : ''}</span>
              ${g.next_auto && g.status === 'active' ? `<button type="button" class="mac-btn mac-btn-ghost" data-run-goal="${esc(g.id)}" style="font-size:12px;padding:5px 9px;">Làm bước tiếp ngay</button>` : ''}
              ${g.status !== 'done' ? `<button type="button" class="mac-btn mac-btn-ghost" data-pause-goal="${esc(g.id)}" data-next="${g.status === 'paused' ? 'active' : 'paused'}" style="font-size:12px;padding:5px 9px;">${g.status === 'paused' ? 'Chạy tiếp' : 'Tạm dừng'}</button>` : ''}
              <button type="button" class="mac-icon-btn" data-del-goal="${esc(g.id)}" title="Xoá mục tiêu">${svgIcon('trash', 14, 1.8)}</button>
            </div>
            <div style="height:6px;border-radius:4px;background:var(--bg-surface-secondary);margin:8px 0 6px;overflow:hidden;">
              <div style="height:100%;width:${n ? Math.round((d / n) * 100) : 0}%;background:var(--accent-primary);"></div>
            </div>
            ${(g.steps || []).map((s) => `
              <div style="display:flex;gap:8px;align-items:flex-start;font-size:12.5px;padding:3px 0;">
                <span title="${esc(s.status)}">${ICON[s.status] || '⬜'}</span>
                <div style="flex:1;min-width:0;">
                  <div><strong>${s.n}.</strong> ${s.kind === 'auto' ? '🤖' : '👤'} ${esc(s.title)} <span style="color:var(--text-muted);">· hạn ${dmy(s.due)}</span></div>
                  ${s.result ? `<div style="color:var(--text-muted);font-size:11.5px;margin-top:2px;">${esc(s.result)}</div>` : ''}
                </div>
                ${s.status === 'blocked' && s.kind === 'auto' ? `<button type="button" class="mac-btn mac-btn-ghost" data-step-goal="${esc(g.id)}" data-step="${esc(s.id)}" data-done="0" style="font-size:11.5px;padding:3px 8px;">Làm lại</button>` : ''}
                ${s.status === 'running' ? '' : `<button type="button" class="mac-btn mac-btn-ghost" data-step-goal="${esc(g.id)}" data-step="${esc(s.id)}" data-done="${['done', 'skipped'].includes(s.status) ? '0' : '1'}" style="font-size:11.5px;padding:3px 8px;">${['done', 'skipped'].includes(s.status) ? 'Bỏ đánh dấu' : 'Đã xong'}</button>`}
              </div>`).join('')}
          </div>`;
        }).join('') : `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Chưa có mục tiêu dài hạn nào.</div>`}
      `;
    }

    const projects = workspaceStore.projects || [];
    return `
      <div style="font-size:12.5px;color:var(--text-secondary);">
        Đặt lịch để ZEROXAI tự động chạy nghiên cứu, tổng hợp tin tức hoặc xuất báo cáo và lưu kết quả thành cuộc trò chuyện mới.
      </div>
      <form id="zsAutoForm" style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;border:1px solid var(--border-primary);background:var(--bg-surface-secondary);">
        <div class="zs-form-row">
          <input class="zs-input" id="zsAutoName" placeholder="Tên lịch (vd: Điểm tin sáng 8h)" required />
          <select class="zs-input" id="zsAutoType" style="max-width:140px;">
            <option value="daily">Hằng ngày</option>
            <option value="weekly">Hằng tuần</option>
            <option value="monthly">Hằng tháng</option>
            <option value="interval">Mỗi N phút</option>
          </select>
          <input class="zs-input" id="zsAutoTime" value="08:00" placeholder="08:00" style="max-width:100px;" />
          <select class="zs-input" id="zsAutoProj" style="max-width:180px;">
            <option value="">Không gắn dự án</option>
            ${projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <div class="zs-form-row" id="zsAutoWeek" style="display:none;gap:10px;flex-wrap:wrap;font-size:12.5px;">
          ${WEEKDAYS.map((w, i) => `<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" value="${i}" ${i === 0 ? 'checked' : ''} /> ${w}</label>`).join('')}
        </div>
        <div class="zs-form-row" id="zsAutoMonth" style="display:none;align-items:center;gap:8px;font-size:12.5px;">
          Ngày <input class="zs-input" id="zsAutoDom" type="number" min="1" max="31" value="1" style="max-width:80px;" /> mỗi tháng (31 = ngày cuối tháng)
        </div>
        <textarea class="zs-textarea" id="zsAutoPrompt" placeholder="Lệnh giao cho ZEROXAI (vd: Tìm kiếm trên mạng tin tức công nghệ AI mới nhất hôm nay rồi tóm tắt 5 ý chính)" required></textarea>
        <div style="display:flex;justify-content:flex-end;">
          <button type="submit" class="mac-btn mac-btn-primary">+ Tạo lịch tự động</button>
        </div>
      </form>
      ${this._automations.length ? this._automations.map((a) => `
        <div class="zs-card">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${esc(a.name)}</strong>
              <span class="mac-badge ${a.enabled ? 'mac-badge-blue' : ''}" style="font-size:10.5px;">
                ${esc(scheduleLabel(a))}
              </span>
              ${a.last_status ? `<span class="mac-badge ${a.last_status === 'ok' ? 'mac-badge-green' : ''}" style="font-size:10.5px;">Lần cuối: ${a.last_status === 'ok' ? 'Thành công' : 'Lỗi'}</span>` : ''}
            </div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${esc(a.prompt)}</div>
            ${a.last_summary ? `<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Kết quả gần nhất: ${esc(a.last_summary)}</div>` : ''}
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="mac-btn mac-btn-ghost" data-run-auto="${esc(a.id)}" style="font-size:12px;padding:5px 9px;">Chạy ngay</button>
            <button type="button" class="mac-btn mac-btn-ghost" data-toggle-auto="${esc(a.id)}" data-next-en="${a.enabled ? '0' : '1'}" style="font-size:12px;padding:5px 9px;">${a.enabled ? 'Tắt' : 'Bật'}</button>
            <button type="button" class="mac-icon-btn" data-del-auto="${esc(a.id)}" title="Xóa lịch">${svgIcon('trash', 14, 1.8)}</button>
          </div>
        </div>
      `).join('') : `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Chưa có tác vụ tự động nào.</div>`}
    `;
  }

  _render() {
    if (!this._el) return;
    this._el.innerHTML = `
      <div class="zs-modal" role="dialog" aria-label="ZEROXAI Brain Studio">
        <div class="zs-modal-head">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <strong style="font-size:14.5px;">ZEROXAI Brain Studio</strong>
            <div class="zs-tabs">
              <button type="button" class="zs-tab ${this._tab === 'memory' ? 'active' : ''}" data-zs-tab="memory">Bộ nhớ (Memory)</button>
              <button type="button" class="zs-tab ${this._tab === 'brain' ? 'active' : ''}" data-zs-tab="brain">Kinh nghiệm</button>
              <button type="button" class="zs-tab ${this._tab === 'skills' ? 'active' : ''}" data-zs-tab="skills">Skill Studio</button>
              <button type="button" class="zs-tab ${this._tab === 'automations' ? 'active' : ''}" data-zs-tab="automations">Lịch tự động</button>
              <button type="button" class="zs-tab ${this._tab === 'watchers' ? 'active' : ''}" data-zs-tab="watchers">Theo dõi</button>
              <button type="button" class="zs-tab ${this._tab === 'recipes' ? 'active' : ''}" data-zs-tab="recipes">Quy trình</button>
              <button type="button" class="zs-tab ${this._tab === 'goals' ? 'active' : ''}" data-zs-tab="goals">Mục tiêu</button>
              <button type="button" class="zs-tab ${this._tab === 'analyses' ? 'active' : ''}" data-zs-tab="analyses">Phân tích</button>
            </div>
          </div>
          <button type="button" class="mac-icon-btn" id="zsCloseBtn" title="Đóng">${svgIcon('x', 15, 2)}</button>
        </div>
        <div class="zs-modal-body">${this._renderBody()}</div>
      </div>
    `;

    this._el.querySelector('#zsCloseBtn')?.addEventListener('click', () => this.close());
    this._el.querySelectorAll('[data-zs-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this._tab = b.dataset.zsTab;
        this._loadCurrent();
      });
    });

    // Memory handlers
    this._el.querySelector('#zsMemForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = this._el.querySelector('#zsMemText')?.value?.trim();
      if (!text) return;
      try {
        await apiJson('/api/workspace/memory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });
        eventBus.emit('toast:show', { message: 'Đã lưu vào ZEROXAI Memory', type: 'success' });
        await this._loadCurrent();
      } catch (err) {
        eventBus.emit('toast:show', { message: err.message, type: 'error' });
      }
    });
    this._el.querySelectorAll('[data-del-mem]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/memory/${encodeURIComponent(b.dataset.delMem)}`, { method: 'DELETE' });
        await this._loadCurrent();
      });
    });

    // Brain handlers
    this._el.querySelector('#zsLessonForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = this._el.querySelector('#zsLessonText')?.value?.trim();
      const tool = this._el.querySelector('#zsLessonTool')?.value?.trim() || '';
      if (!text) return;
      try {
        await apiJson('/api/brain/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, tool }) });
        eventBus.emit('toast:show', { message: 'Đã dạy AI bài học mới', type: 'success' });
        await this._loadCurrent();
      } catch (err) {
        eventBus.emit('toast:show', { message: err.message, type: 'error' });
      }
    });
    this._el.querySelectorAll('[data-edit-lesson]').forEach((el) => {
      const orig = el.textContent.trim();
      el.addEventListener('blur', async () => {
        const text = el.textContent.trim();
        if (!text || text === orig) return;
        await apiJson(`/api/brain/lessons/${encodeURIComponent(el.dataset.editLesson)}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
        }).then(() => eventBus.emit('toast:show', { message: 'Đã sửa bài học', type: 'success' }))
          .catch((err) => eventBus.emit('toast:show', { message: err.message, type: 'error' }));
      });
    });
    this._el.querySelectorAll('[data-toggle-lesson]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/brain/lessons/${encodeURIComponent(b.dataset.toggleLesson)}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: b.dataset.nextEn === '1' }),
        });
        await this._loadCurrent();
      });
    });
    this._el.querySelectorAll('[data-del-lesson]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/brain/lessons/${encodeURIComponent(b.dataset.delLesson)}`, { method: 'DELETE' });
        await this._loadCurrent();
      });
    });
    this._el.querySelectorAll('[data-rate-exp]').forEach((b) => {
      b.addEventListener('click', async () => {
        const rating = Number(b.dataset.rating);
        const note = rating < 0 ? (window.prompt('Chưa tốt ở đâu? (AI sẽ rút bài học từ góp ý này)') || '') : '';
        try {
          await apiJson('/api/brain/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ experience_id: b.dataset.rateExp, rating, note }) });
          eventBus.emit('toast:show', { message: rating > 0 ? 'Cảm ơn! Đã ghi nhận 👍' : 'Đã ghi nhận — AI đang rút bài học', type: 'success' });
          await this._loadCurrent();
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
        }
      });
    });

    // Skill handlers
    this._el.querySelector('#zsSkillForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = this._el.querySelector('#zsSkName')?.value?.trim();
      const triggers = this._el.querySelector('#zsSkTriggers')?.value?.trim() || '';
      const description = this._el.querySelector('#zsSkDesc')?.value?.trim() || '';
      const instructions = this._el.querySelector('#zsSkBody')?.value?.trim();
      if (!name || !instructions) return;
      try {
        await apiJson('/api/workspace/skills', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, triggers, description, instructions }),
        });
        eventBus.emit('toast:show', { message: `Đã lưu Skill "${name}"`, type: 'success' });
        await this._loadCurrent();
      } catch (err) {
        eventBus.emit('toast:show', { message: err.message, type: 'error' });
      }
    });
    this._el.querySelectorAll('[data-toggle-sk]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/skills/${encodeURIComponent(b.dataset.toggleSk)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: b.dataset.nextEn === '1' }),
        });
        await this._loadCurrent();
      });
    });
    this._el.querySelectorAll('[data-del-sk]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/skills/${encodeURIComponent(b.dataset.delSk)}`, { method: 'DELETE' });
        await this._loadCurrent();
      });
    });

    // Recipe handlers
    this._el.querySelectorAll('[data-del-recipe]').forEach((b) => {
      b.addEventListener('click', async () => {
        await workspaceStore.deleteRecipe(b.dataset.delRecipe);
        await this._loadCurrent();
      });
    });

    // Watcher handlers
    this._el.querySelector('#zsWatchForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const request = this._el.querySelector('#zsWatchReq')?.value?.trim();
      if (!request) return;
      try {
        const d = await apiJson('/api/workspace/watchers', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request }),
        });
        eventBus.emit('toast:show', { message: `Đã giao theo dõi: ${d.description}`, type: 'success' });
        await this._loadCurrent();
      } catch (err) {
        eventBus.emit('toast:show', { message: err.message, type: 'error' });
      }
    });
    this._el.querySelectorAll('[data-check-watch]').forEach((b) => {
      b.addEventListener('click', async () => {
        b.disabled = true;
        b.textContent = 'Đang kiểm tra…';
        try {
          const r = await fetch(`/api/workspace/watchers/${encodeURIComponent(b.dataset.checkWatch)}/check`, { method: 'POST' });
          const d = await r.json().catch(() => ({}));
          if (d.ok) {
            eventBus.emit('toast:show', { message: d.alerted ? `Có thay đổi: ${d.summary} — đã ghi vào Chat` : d.summary, type: 'success' });
            if (d.alerted) workspaceStore.loadAll().catch(() => {});
          } else {
            eventBus.emit('toast:show', { message: d.error || `Lỗi ${r.status}`, type: 'error' });
          }
        } finally {
          await this._loadCurrent();
        }
      });
    });
    this._el.querySelectorAll('[data-toggle-watch]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/watchers/${encodeURIComponent(b.dataset.toggleWatch)}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: b.dataset.nextEn === '1' }),
        });
        await this._loadCurrent();
      });
    });
    this._el.querySelectorAll('[data-del-watch]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/watchers/${encodeURIComponent(b.dataset.delWatch)}`, { method: 'DELETE' });
        await this._loadCurrent();
      });
    });

    // Goal handlers
    this._el.querySelector('#zsGoalForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const request = this._el.querySelector('#zsGoalReq')?.value?.trim();
      const deadline = this._el.querySelector('#zsGoalDl')?.value || null;
      if (!request) return;
      const btn = this._el.querySelector('#zsGoalBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'Đang lập kế hoạch…'; }
      try {
        const d = await apiJson('/api/workspace/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request, deadline }) });
        eventBus.emit('toast:show', { message: `Đã lập kế hoạch ${d.goal.steps.length} bước cho “${d.goal.title}”`, type: 'success' });
        await this._loadCurrent();
      } catch (err) {
        eventBus.emit('toast:show', { message: err.message, type: 'error' });
        if (btn) { btn.disabled = false; btn.textContent = '+ Giao mục tiêu'; }
      }
    });
    this._el.querySelectorAll('[data-run-goal]').forEach((b) => {
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          const d = await apiJson(`/api/workspace/goals/${encodeURIComponent(b.dataset.runGoal)}/run`, { method: 'POST' });
          eventBus.emit('toast:show', { message: `Đang làm bước ${d.step}: ${d.title} — xong sẽ báo ở chuông`, type: 'success' });
          setTimeout(() => this._tab === 'goals' && this._el && this._loadCurrent(), 1500);
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
          b.disabled = false;
        }
      });
    });
    this._el.querySelectorAll('[data-pause-goal]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/goals/${encodeURIComponent(b.dataset.pauseGoal)}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: b.dataset.next }),
        }).catch((err) => eventBus.emit('toast:show', { message: err.message, type: 'error' }));
        await this._loadCurrent();
      });
    });
    this._el.querySelectorAll('[data-rerun-analysis]').forEach((b) => {
      b.addEventListener('click', async () => {
        b.disabled = true;
        b.textContent = 'Đang chạy…';
        try {
          await apiJson(`/api/workspace/analyses/${encodeURIComponent(b.dataset.rerunAnalysis)}/run`, { method: 'POST' });
          eventBus.emit('toast:show', { message: 'Đã chạy lại trên số liệu mới nhất', type: 'success' });
          await this._loadCurrent();
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
          b.disabled = false;
          b.textContent = '↻ Chạy lại';
        }
      });
    });
    this._el.querySelectorAll('[data-del-analysis]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!window.confirm('Xoá bảng phân tích này? Các tệp biểu đồ/Excel đã tạo vẫn còn trong mục Tệp.')) return;
        await apiJson(`/api/workspace/analyses/${encodeURIComponent(b.dataset.delAnalysis)}`, { method: 'DELETE' });
        await this._loadCurrent();
      });
    });
    this._el.querySelectorAll('[data-del-goal]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!window.confirm('Xoá mục tiêu này? Kết quả các bước vẫn còn trong cuộc trò chuyện của mục tiêu.')) return;
        await apiJson(`/api/workspace/goals/${encodeURIComponent(b.dataset.delGoal)}`, { method: 'DELETE' });
        await this._loadCurrent();
      });
    });
    this._el.querySelectorAll('[data-step-goal]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/goals/${encodeURIComponent(b.dataset.stepGoal)}/steps/${encodeURIComponent(b.dataset.step)}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ done: b.dataset.done === '1' }),
        }).catch((err) => eventBus.emit('toast:show', { message: err.message, type: 'error' }));
        await this._loadCurrent();
      });
    });

    // Automation handlers
    this._el.querySelector('#zsAutoType')?.addEventListener('change', (e) => {
      const t = e.target.value;
      this._el.querySelector('#zsAutoWeek').style.display = t === 'weekly' ? 'flex' : 'none';
      this._el.querySelector('#zsAutoMonth').style.display = t === 'monthly' ? 'flex' : 'none';
      const timeEl = this._el.querySelector('#zsAutoTime');
      timeEl.placeholder = t === 'interval' ? 'số phút' : '08:00';
      if (t === 'interval' && timeEl.value.includes(':')) timeEl.value = '60';
      if (t !== 'interval' && !timeEl.value.includes(':')) timeEl.value = '08:00';
    });
    this._el.querySelector('#zsAutoForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = this._el.querySelector('#zsAutoName')?.value?.trim();
      const schedule_type = this._el.querySelector('#zsAutoType')?.value || 'daily';
      const timeVal = this._el.querySelector('#zsAutoTime')?.value?.trim() || '08:00';
      const project_id = this._el.querySelector('#zsAutoProj')?.value || null;
      const prompt = this._el.querySelector('#zsAutoPrompt')?.value?.trim();
      const weekdays = [...this._el.querySelectorAll('#zsAutoWeek input:checked')].map((c) => Number(c.value));
      const day_of_month = parseInt(this._el.querySelector('#zsAutoDom')?.value, 10) || 1;
      if (!name || !prompt) return;
      try {
        await apiJson('/api/workspace/automations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            prompt,
            schedule_type,
            time_hhmm: schedule_type === 'interval' ? '08:00' : timeVal,
            interval_minutes: schedule_type === 'interval' ? (parseInt(timeVal, 10) || 60) : 60,
            weekdays,
            day_of_month,
            project_id,
          }),
        });
        eventBus.emit('toast:show', { message: `Đã tạo lịch "${name}"`, type: 'success' });
        await this._loadCurrent();
      } catch (err) {
        eventBus.emit('toast:show', { message: err.message, type: 'error' });
      }
    });
    this._el.querySelectorAll('[data-run-auto]').forEach((b) => {
      b.addEventListener('click', async () => {
        b.disabled = true;
        b.textContent = 'Đang chạy…';
        try {
          await apiJson(`/api/workspace/automations/${encodeURIComponent(b.dataset.runAuto)}/run`, { method: 'POST' });
          eventBus.emit('toast:show', { message: 'Đã chạy xong lịch tự động — kết quả đã lưu vào Chat!', type: 'success' });
          workspaceStore.loadAll().catch(() => {});
          await this._loadCurrent();
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
          b.disabled = false;
          b.textContent = 'Chạy ngay';
        }
      });
    });
    this._el.querySelectorAll('[data-toggle-auto]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/automations/${encodeURIComponent(b.dataset.toggleAuto)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: b.dataset.nextEn === '1' }),
        });
        await this._loadCurrent();
      });
    });
    this._el.querySelectorAll('[data-del-auto]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiJson(`/api/workspace/automations/${encodeURIComponent(b.dataset.delAuto)}`, { method: 'DELETE' });
        await this._loadCurrent();
      });
    });
  }
}

export const brainStudioModal = new BrainStudioModal();
