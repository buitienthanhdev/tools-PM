/**
 * Live Agent Windows & Virtual AI Cursor Stage (ZEROXAI).
 *
 * Each sub-AI invoked by ZEROXAI opens its own compact macOS-style window
 * with its own color-coded virtual cursor (pointer-events: none, GPU transform)
 * moving through Input -> Config -> Execute -> Output without touching the user's real mouse.
 *
 * v2 Upgrades:
 * - Interactive Before/After comparison slider for Image AI outputs
 * - Real-time % progress + ETA polling for background jobs (Video / Whisper)
 * - Inline audio preview for VoxCPM Voice AI outputs
 * - Per-window Cancel / Close / Open full module controls
 */
import { svgIcon } from './icons.js';
import { router } from '../js/router.js';

const esc = (s) => String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

const STAGE_KEY = 'zeroxai_live_stage_v1';

class AgentStage {
  constructor() {
    this.enabled = localStorage.getItem(STAGE_KEY) !== '0';
    this.windows = new Map();
    this.hostEl = null;
    this._timers = new Map();
    this._jobPolls = new Map();
  }

  setEnabled(flag) {
    this.enabled = !!flag;
    localStorage.setItem(STAGE_KEY, this.enabled ? '1' : '0');
    this.render();
  }

  attach(el) {
    this.hostEl = el;
    this.render();
  }

  clear() {
    this._timers.forEach((arr) => arr.forEach(clearTimeout));
    this._timers.clear();
    this._jobPolls.forEach((t) => clearInterval(t));
    this._jobPolls.clear();
    this.windows.clear();
    this.render();
  }

  openWindow(data) {
    const id = data.id || `win_${Date.now()}`;
    const argsText = data.args && Object.keys(data.args).length
      ? Object.entries(data.args)
          .filter(([, v]) => v !== null && v !== undefined && v !== '')
          .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
          .join(' · ')
          .slice(0, 96)
      : 'Tự động theo ngữ cảnh';

    this.windows.set(id, {
      id,
      module_id: data.module_id || 'chat',
      name: data.name || 'ZEROXAI Agent',
      color: data.color || '#2463EB',
      route: data.route || '/',
      tool: data.tool || '',
      argsText,
      step: data.step || 1,
      total: data.total || 1,
      status: 'running',
      activeSlot: 'input',
      cursorLabel: 'Khởi động…',
      summary: '',
      outputPreview: '',
      artifacts: [],
      liveJob: null,
      livePct: null,
      liveMsg: '',
      baSplit: 50,
      queueDelay: 0,
    });
    this.render();
  }

  queueCursorAction(data) {
    const win = this.windows.get(data.id);
    if (!win) return;
    const delay = win.queueDelay;
    win.queueDelay += 340;

    const tid = setTimeout(() => {
      const cur = this.windows.get(data.id);
      if (!cur) return;
      cur.activeSlot = data.target || 'run';
      cur.cursorLabel = data.label || '';
      cur.queueDelay = Math.max(0, cur.queueDelay - 340);
      this._moveCursorToSlot(data.id, cur.activeSlot, cur.cursorLabel, data.action === 'click' || data.action === 'process');
    }, delay);

    const arr = this._timers.get(data.id) || [];
    arr.push(tid);
    this._timers.set(data.id, arr);
  }

  addArtifact(id, artifact) {
    const win = this.windows.get(id);
    if (!win || !artifact) return;
    win.artifacts.push(artifact);
    this.render();
  }

  updateProgress(id, data) {
    const win = this.windows.get(id);
    if (!win) return;
    if (data?.live_job) {
      win.liveJob = data.live_job;
      this._startJobPoll(id, data.live_job);
    }
    if (typeof data?.progress === 'number') win.livePct = data.progress;
    if (data?.message) win.liveMsg = data.message;
    this.render();
  }

  _startJobPoll(winId, liveJob) {
    if (!liveJob?.poll_url || this._jobPolls.has(winId)) return;
    const poll = async () => {
      const win = this.windows.get(winId);
      if (!win) {
        clearInterval(this._jobPolls.get(winId));
        this._jobPolls.delete(winId);
        return;
      }
      try {
        const r = await fetch(liveJob.poll_url);
        if (!r.ok) return;
        const d = await r.json();
        const j = d.job || d;
        win.livePct = Math.round(Number(j.progress || 0));
        win.liveMsg = j.message || j.stage || j.status || '';
        if (j.status === 'completed') {
          win.status = 'done';
          win.livePct = 100;
          clearInterval(this._jobPolls.get(winId));
          this._jobPolls.delete(winId);
        } else if (j.status === 'failed' || j.status === 'cancelled') {
          win.status = 'error';
          clearInterval(this._jobPolls.get(winId));
          this._jobPolls.delete(winId);
        }
        this.render();
      } catch { /* transient */ }
    };
    poll();
    this._jobPolls.set(winId, setInterval(poll, 1600));
  }

  finishWindow(data) {
    const win = this.windows.get(data.id);
    if (!win) return;
    if (data.live_job) {
      win.liveJob = data.live_job;
      win.status = 'running';
      win.summary = data.summary || '';
      win.activeSlot = 'run';
      win.cursorLabel = 'Đang xử lý GPU…';
      this._startJobPoll(data.id, data.live_job);
      this.render();
      return;
    }
    win.status = data.ok ? 'done' : 'error';
    win.summary = data.summary || '';
    win.outputPreview = data.output_preview || '';
    win.activeSlot = 'output';
    win.cursorLabel = data.ok ? 'Hoàn tất' : 'Lỗi';
    this.render();
  }

  _moveCursorToSlot(winId, slotName, label, doRipple) {
    if (!this.hostEl) return;
    const winEl = this.hostEl.querySelector(`[data-ag-win="${CSS.escape(winId)}"]`);
    if (!winEl) return;
    const bodyEl = winEl.querySelector('.ag-win-body');
    const slotEl = winEl.querySelector(`[data-slot="${CSS.escape(slotName)}"]`);
    const cursorEl = winEl.querySelector('.ag-cursor');
    if (!bodyEl || !slotEl || !cursorEl) return;

    winEl.querySelectorAll('[data-slot]').forEach((s) => s.classList.toggle('ag-slot-active', s === slotEl));

    const lbl = cursorEl.querySelector('.ag-cursor-label');
    if (lbl && label) lbl.textContent = label;

    const bRect = bodyEl.getBoundingClientRect();
    const sRect = slotEl.getBoundingClientRect();
    const cursorW = Math.min(cursorEl.offsetWidth || 185, bRect.width - 16);
    const maxX = Math.max(10, bRect.width - cursorW - 10);
    const x = Math.max(10, Math.min(maxX, (sRect.left - bRect.left) + Math.min(sRect.width * 0.35, 72)));
    const y = Math.max(10, (sRect.top - bRect.top) + sRect.height * 0.45);
    cursorEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;

    if (doRipple) {
      cursorEl.classList.remove('clicking');
      void cursorEl.offsetWidth;
      cursorEl.classList.add('clicking');
    }
  }

  _renderArtifact(w, a) {
    if (a.kind === 'image' && a.before_url) {
      const pct = w.baSplit ?? 50;
      return `
        <div class="ag-ba-wrap" data-ba-win="${esc(w.id)}">
          <img class="ag-ba-img" src="${esc(a.url)}" alt="Sau" />
          <div class="ag-ba-before" style="clip-path:inset(0 ${100 - pct}% 0 0);">
            <img class="ag-ba-img" src="${esc(a.before_url)}" alt="Trước" />
          </div>
          <div class="ag-ba-line" style="left:${pct}%;"></div>
          <span class="ag-ba-tag left">Trước</span>
          <span class="ag-ba-tag right">Sau</span>
          <input type="range" class="ag-ba-range" min="0" max="100" value="${pct}" data-ba-slider="${esc(w.id)}" aria-label="So sánh trước và sau" />
        </div>`;
    }
    if (a.kind === 'image') {
      return `<div class="ag-mini-art"><img src="${esc(a.url)}" alt="${esc(a.name)}" /><span>${esc(a.name)}</span></div>`;
    }
    if (a.kind === 'audio' || /\.(wav|mp3|ogg|m4a)$/i.test(a.name || '')) {
      return `
        <div class="ag-mini-art" style="flex-direction:column;align-items:stretch;">
          <span style="font-size:11px;font-weight:600;">${esc(a.name)}</span>
          <audio controls src="${esc(a.url)}" style="width:100%;height:28px;"></audio>
        </div>`;
    }
    return `<div class="ag-mini-art"><a href="${esc(a.url)}" target="_blank" rel="noopener" style="color:var(--accent-blue);text-decoration:none;">${esc(a.name)}</a></div>`;
  }

  render() {
    if (!this.hostEl) return;
    if (!this.enabled || !this.windows.size) {
      this.hostEl.style.display = 'none';
      this.hostEl.innerHTML = '';
      return;
    }

    this.hostEl.style.display = 'flex';
    const list = Array.from(this.windows.values());

    this.hostEl.innerHTML = `
      <div class="ag-stage-head">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
          ${svgIcon('grid', 14, 2)} Live Agent Windows (${list.length})
        </span>
        <button type="button" class="mac-icon-btn" id="agStageClear" style="width:24px;height:24px;" title="Đóng tất cả cửa sổ AI">
          ${svgIcon('x', 13, 2)}
        </button>
      </div>
      <div class="ag-stage-list">
        ${list.map((w) => `
          <div class="ag-win ${w.status}" data-ag-win="${esc(w.id)}" style="--ag-color:${esc(w.color)};">
            <div class="ag-win-bar">
              <div class="ag-win-dots">
                <span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span>
              </div>
              <div class="ag-win-title">
                <span class="ag-badge-dot"></span>
                <span>${esc(w.name)}</span>
                <span class="ag-win-step">${w.step}/${w.total}</span>
              </div>
              <div class="ag-win-actions">
                <button type="button" class="ag-win-btn" data-ag-open="${esc(w.route)}" title="Mở toàn màn hình ${esc(w.name)}">${svgIcon('external', 12, 2)}</button>
                <button type="button" class="ag-win-btn" data-ag-close="${esc(w.id)}" title="Đóng cửa sổ">${svgIcon('x', 12, 2)}</button>
              </div>
            </div>

            <div class="ag-win-body">
              <div class="ag-slot ${w.activeSlot === 'input' ? 'ag-slot-active' : ''}" data-slot="input">
                <small>01 · ĐẦU VÀO</small>
                <div>${esc(w.tool)}</div>
              </div>
              <div class="ag-slot ${w.activeSlot === 'config' ? 'ag-slot-active' : ''}" data-slot="config">
                <small>02 · THAM SỐ</small>
                <div>${esc(w.argsText)}</div>
              </div>
              <div class="ag-slot ${w.activeSlot === 'run' ? 'ag-slot-active' : ''}" data-slot="run">
                <small style="display:flex;justify-content:space-between;">
                  <span>03 · THỰC THI</span>
                  ${w.livePct !== null ? `<span class="ag-live-pct">${w.livePct}%</span>` : ''}
                </small>
                ${w.livePct !== null
                  ? `<div class="ag-run-bar"><div class="ag-run-fill real" style="width:${Math.max(4, Math.min(100, w.livePct))}%;"></div></div>
                     ${w.liveMsg ? `<div style="font-size:10.5px;color:var(--text-tertiary);margin-top:3px;">${esc(w.liveMsg)}</div>` : ''}`
                  : `<div class="ag-run-bar"><div class="ag-run-fill ${w.status === 'running' ? 'running' : 'done'}"></div></div>`}
              </div>
              <div class="ag-slot ${w.activeSlot === 'output' ? 'ag-slot-active' : ''}" data-slot="output">
                <small>04 · KẾT QUẢ</small>
                ${w.artifacts.length
                  ? w.artifacts.map((a) => this._renderArtifact(w, a)).join('')
                  : `<div>${esc(w.summary || w.outputPreview || (w.status === 'running' ? 'Đang chờ kết quả…' : '—'))}</div>`}
              </div>

              <!-- Virtual AI Cursor (pointer-events: none, GPU transform) -->
              <div class="ag-cursor ${w.status !== 'running' ? 'idle' : ''}" aria-hidden="true">
                <svg class="ag-cursor-svg" width="18" height="18" viewBox="0 0 24 24" fill="var(--ag-color)" stroke="#FFFFFF" stroke-width="1.8">
                  <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
                </svg>
                <span class="ag-cursor-ripple"></span>
                <span class="ag-cursor-tag">
                  <b>${esc(w.name)}</b>
                  <span class="ag-cursor-label">${esc(w.cursorLabel)}</span>
                </span>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    this.hostEl.querySelector('#agStageClear')?.addEventListener('click', () => this.clear());
    this.hostEl.querySelectorAll('[data-ag-open]').forEach((b) => {
      b.onclick = () => router.navigate(b.dataset.agOpen);
    });
    this.hostEl.querySelectorAll('[data-ag-close]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.agClose;
        if (this._jobPolls.has(id)) {
          clearInterval(this._jobPolls.get(id));
          this._jobPolls.delete(id);
        }
        this.windows.delete(id);
        this.render();
      };
    });
    this.hostEl.querySelectorAll('[data-ba-slider]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const wid = inp.dataset.baSlider;
        const pct = Number(inp.value);
        const w = this.windows.get(wid);
        if (w) w.baSplit = pct;
        const wrap = inp.closest('.ag-ba-wrap');
        const bef = wrap?.querySelector('.ag-ba-before');
        const line = wrap?.querySelector('.ag-ba-line');
        if (bef) bef.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
        if (line) line.style.left = `${pct}%`;
      });
    });

    requestAnimationFrame(() => {
      list.forEach((w) => this._moveCursorToSlot(w.id, w.activeSlot, w.cursorLabel, false));
    });
  }
}

export const agentStage = new AgentStage();
window.agentStage = agentStage;
