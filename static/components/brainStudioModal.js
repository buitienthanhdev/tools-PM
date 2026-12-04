/**
 * ZEROXAI Brain Studio Modal
 * Manage Long-Term Memory, Pluggable Skill Studio (SKILL.md), and Scheduled Automations.
 */
import { svgIcon } from './icons.js';
import { eventBus } from '../stores/eventBus.js';
import { workspaceStore } from '../stores/workspaceStore.js';

const esc = (s) => String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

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
      } else if (this._tab === 'skills') {
        const d = await apiJson('/api/workspace/skills');
        this._skills = d.skills || [];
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
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${m.source === 'chat' ? 'Tự học từ Chat' : 'Thêm thủ công'}</div>
            </div>
            <button type="button" class="mac-icon-btn" data-del-mem="${esc(m.id)}" title="Xóa ghi nhớ">${svgIcon('trash', 14, 1.8)}</button>
          </div>
        `).join('') : `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Chưa có mục ghi nhớ nào.</div>`}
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
            <option value="interval">Mỗi N phút</option>
          </select>
          <input class="zs-input" id="zsAutoTime" value="08:00" placeholder="08:00" style="max-width:100px;" />
          <select class="zs-input" id="zsAutoProj" style="max-width:180px;">
            <option value="">Không gắn dự án</option>
            ${projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
          </select>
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
                ${a.schedule_type === 'daily' ? `Hằng ngày ${esc(a.time_hhmm)}` : `Mỗi ${a.interval_minutes} phút`}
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
              <button type="button" class="zs-tab ${this._tab === 'skills' ? 'active' : ''}" data-zs-tab="skills">Skill Studio</button>
              <button type="button" class="zs-tab ${this._tab === 'automations' ? 'active' : ''}" data-zs-tab="automations">Lịch tự động</button>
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

    // Automation handlers
    this._el.querySelector('#zsAutoForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = this._el.querySelector('#zsAutoName')?.value?.trim();
      const schedule_type = this._el.querySelector('#zsAutoType')?.value || 'daily';
      const timeVal = this._el.querySelector('#zsAutoTime')?.value?.trim() || '08:00';
      const project_id = this._el.querySelector('#zsAutoProj')?.value || null;
      const prompt = this._el.querySelector('#zsAutoPrompt')?.value?.trim();
      if (!name || !prompt) return;
      try {
        await apiJson('/api/workspace/automations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            prompt,
            schedule_type,
            time_hhmm: schedule_type === 'daily' ? timeVal : '08:00',
            interval_minutes: schedule_type === 'interval' ? (parseInt(timeVal, 10) || 60) : 60,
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
