/**
 * ZEROXAI Hybrid Multi-Agent Visual Workspace & Mouse Swarm Engine (Phase 4).
 *
 * Renders ONLY verified backend execution telemetry from /api/agent-os/*:
 * - Overview (Agent Team + Task Graph DAG + Human Approvals)
 * - Visual Canvas (Real nodes, SVG edges, design tokens + real (x,y) Multi-Cursor overlay)
 * - Browser Workspace (Real Playwright screenshots + real DOM click coordinates + console audit)
 * - Code Workspace (Real sandbox file tree, lease owners, file viewer & unified diff viewer)
 * - Artifacts & Execution/Visual Replay Scrubber (explicitly labeled LIVE vs REPLAY)
 * - Clickable Agent Inspector + Bottom Events/Terminal Drawer
 */
import { svgIcon } from './icons.js';
import { router } from '../js/router.js';
import { eventBus } from '../stores/eventBus.js';
import { workspaceStore } from '../stores/workspaceStore.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

async function apiJson(url, opts = {}) {
  const r = await fetch(url, opts);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}

export class SwarmWorkspace {
  constructor({ compact = false } = {}) {
    this.compact = compact;
    this.hostEl = null;
    this.runs = [];
    this.run = null;        // current snapshot
    this.mode = 'live';     // 'live' | 'replay'
    this.tab = 'canvas';    // 'overview' | 'canvas' | 'browser' | 'code' | 'artifacts' | 'replay'
    this.events = [];
    this.cursors = {};      // agentId -> { viewportType, x, y, normX, normY, action, target }
    this.selectedAgentId = null;
    this.selectedFile = null;
    this.selectedFileContent = '';
    this.showBottom = !compact;
    this.bottomTab = 'events';
    this._sse = null;
    this._lastSeq = 0;
    this._replayIdx = 0;
    this._replayTimer = null;
    this._launching = false;
  }

  mount(el, { runId = null } = {}) {
    this.hostEl = el;
    this.render();
    this.loadRuns(runId);
  }

  unmount() {
    this._closeStream();
    this._stopReplay();
    this.hostEl = null;
  }

  _closeStream() {
    if (this._sse) {
      this._sse.close();
      this._sse = null;
    }
  }

  _stopReplay() {
    if (this._replayTimer) {
      clearInterval(this._replayTimer);
      this._replayTimer = null;
    }
  }

  async loadRuns(selectRunId = null) {
    try {
      const d = await apiJson('/api/agent-os/runs');
      this.runs = d.runs || [];
      const targetId = selectRunId || this.run?.runId || this.runs[0]?.runId || null;
      if (targetId) {
        await this.attachRun(targetId);
      } else {
        this.render();
      }
    } catch {
      this.render();
    }
  }

  async startRun({ goal, projectId = null, requireApproval = false, mode = 'auto' }) {
    if (!goal || this._launching) return null;
    this._launching = true;
    this.render();
    try {
      const d = await apiJson('/api/agent-os/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal, project_id: projectId, require_approval: requireApproval, mode }),
      });
      const run = d.run;
      this.runs.unshift({
        runId: run.runId,
        goal: run.goal,
        status: run.status,
        projectId: run.projectId,
        projectName: run.projectName,
        agentCount: run.agents?.length || 0,
        taskCount: run.tasks?.length || 0,
        createdAt: run.createdAt,
      });
      await this.attachRun(run.runId);
      return run;
    } catch (err) {
      eventBus.emit('toast:show', { message: err.message || 'Không thể khởi chạy đội Agent', type: 'error' });
      return null;
    } finally {
      this._launching = false;
      this.render();
    }
  }

  async attachRun(runId) {
    this._closeStream();
    this._stopReplay();
    this._lastSeq = 0;
    this.events = [];
    this.cursors = {};
    this.selectedAgentId = null;
    this.selectedFile = null;
    this.selectedFileContent = '';

    try {
      const [snapRes, evRes] = await Promise.all([
        apiJson(`/api/agent-os/runs/${encodeURIComponent(runId)}`),
        apiJson(`/api/agent-os/runs/${encodeURIComponent(runId)}/events`),
      ]);
      this.run = snapRes.run;
      this.mode = snapRes.mode || 'replay';
      this.events = evRes.events || [];
      this._replayIdx = this.events.length;
      this._rebuildCursorsFromEvents(this.events);
      this._lastSeq = this.events.reduce((m, e) => Math.max(m, Number(e.sequence || 0)), 0);

      if (this.run?.code?.files?.length) {
        this._openCodeFile(this.run.code.files[0].path);
      }

      if (this.mode === 'live' && ['created', 'running', 'paused'].includes(this.run?.status)) {
        this._connectStream(runId);
      }
      this.render();
    } catch (err) {
      eventBus.emit('toast:show', { message: err.message, type: 'error' });
    }
  }

  _rebuildCursorsFromEvents(evList) {
    const map = {};
    for (const ev of evList) {
      if (ev.type === 'agent.cursor_moved' && ev.agentId && ev.payload) {
        map[ev.agentId] = { ...ev.payload, timestamp: ev.timestamp };
      }
    }
    this.cursors = map;
  }

  _connectStream(runId) {
    this._closeStream();
    const url = `/api/agent-os/runs/${encodeURIComponent(runId)}/stream?after=${this._lastSeq}`;
    const es = new EventSource(url);
    this._sse = es;

    es.addEventListener('agent_event', (msg) => {
      try {
        const ev = JSON.parse(msg.data);
        const seq = Number(ev.sequence || 0);
        if (seq <= this._lastSeq) return;
        this._lastSeq = seq;
        this.events.push(ev);
        if (this.events.length > 1500) this.events.shift();
        this._applyLiveEvent(ev);
        this.render();
      } catch { /* ignore */ }
    });

    es.addEventListener('snapshot', (msg) => {
      try {
        this.run = JSON.parse(msg.data);
        if (['completed', 'failed', 'cancelled'].includes(this.run?.status)) {
          this.mode = 'replay';
          this._closeStream();
          workspaceStore.loadAll().catch(() => {});
        }
        if (this.run?.code?.files?.length && !this.selectedFile) {
          this._openCodeFile(this.run.code.files[0].path);
        }
        this.render();
      } catch { /* ignore */ }
    });

    es.onerror = () => {
      // Automatic reconnect with snapshot & sequence catch-up when run is still live
      if (this.mode === 'live' && this.run && ['created', 'running', 'paused'].includes(this.run.status)) {
        es.close();
        setTimeout(() => {
          if (this.hostEl && this.run?.runId === runId && this.mode === 'live') {
            this._connectStream(runId);
          }
        }, 1800);
      }
    };
  }

  _applyLiveEvent(ev) {
    if (!this.run) return;
    const p = ev.payload || {};
    if (ev.type === 'agent.created') {
      if (!this.run.agents.find((a) => a.agentId === p.agentId)) this.run.agents.push(p);
    } else if (ev.type === 'agent.status_changed') {
      const ag = this.run.agents.find((a) => a.agentId === ev.agentId);
      if (ag) Object.assign(ag, p);
    } else if (ev.type === 'task.created') {
      if (!this.run.tasks.find((t) => t.id === p.id)) this.run.tasks.push(p);
    } else if (ev.type === 'task.updated' || ev.type === 'task.completed' || ev.type === 'task.blocked') {
      const idx = this.run.tasks.findIndex((t) => t.id === p.id);
      if (idx >= 0) this.run.tasks[idx] = p;
      else this.run.tasks.push(p);
    } else if (ev.type === 'agent.cursor_moved' && ev.agentId) {
      this.cursors[ev.agentId] = { ...p, timestamp: ev.timestamp };
    } else if (ev.type === 'canvas.updated' && p.canvas) {
      this.run.canvas = p.canvas;
    } else if (ev.type === 'code.diff_created') {
      this.run.code = this.run.code || { files: [], diffs: [] };
      this.run.code.diffs.push(p);
      if (!this.run.code.files.find((f) => f.path === p.path)) {
        this.run.code.files.push({ path: p.path, size: (p.diff || '').length, leaseOwner: null });
      }
      if (!this.selectedFile) this._openCodeFile(p.path);
    } else if (ev.type === 'browser.screenshot') {
      this.run.browser = this.run.browser || [];
      this.run.browser.push(p);
    } else if (ev.type === 'artifact.created') {
      this.run.artifacts = this.run.artifacts || [];
      this.run.artifacts.push(p);
    } else if (ev.type === 'approval.requested') {
      this.run.approvals = this.run.approvals || [];
      this.run.approvals.push({ ...p, status: 'pending' });
    } else if (ev.type === 'approval.completed') {
      const a = (this.run.approvals || []).find((x) => x.id === p.id);
      if (a) a.status = p.approved ? 'approved' : 'rejected';
    } else if (ev.type === 'run.paused') {
      this.run.status = 'paused';
    } else if (ev.type === 'run.resumed') {
      this.run.status = 'running';
    } else if (ev.type === 'run.completed') {
      this.run.status = 'completed';
      this.run.summary = p.summary || this.run.summary;
    } else if (ev.type === 'run.failed') {
      this.run.status = 'failed';
      this.run.error = p.error || this.run.error;
    } else if (ev.type === 'run.cancelled') {
      this.run.status = 'cancelled';
    }
  }

  async _openCodeFile(relPath) {
    if (!this.run?.runId || !relPath) return;
    this.selectedFile = relPath;
    try {
      const d = await apiJson(`/api/agent-os/runs/${encodeURIComponent(this.run.runId)}/files/${encodeURIComponent(relPath)}`);
      this.selectedFileContent = d.content || '';
    } catch {
      this.selectedFileContent = '';
    }
    this.render();
  }

  async _control(action) {
    if (!this.run?.runId) return;
    try {
      const d = await apiJson(`/api/agent-os/runs/${encodeURIComponent(this.run.runId)}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      this.run = d.run;
      this.render();
    } catch (err) {
      eventBus.emit('toast:show', { message: err.message, type: 'error' });
    }
  }

  async _resolveApproval(approvalId, approved) {
    if (!this.run?.runId) return;
    try {
      const d = await apiJson(`/api/agent-os/runs/${encodeURIComponent(this.run.runId)}/approvals/${encodeURIComponent(approvalId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved }),
      });
      this.run = d.run;
      this.render();
    } catch (err) {
      eventBus.emit('toast:show', { message: err.message, type: 'error' });
    }
  }

  _renderCursorsForViewport(viewportType) {
    const agents = this.run?.agents || [];
    const out = [];
    for (const ag of agents) {
      const cur = this.cursors[ag.agentId];
      if (!cur || cur.viewportType !== viewportType) continue;
      const leftPct = Math.max(2, Math.min(92, (Number(cur.normX || 0) * 100)));
      const topPct = Math.max(2, Math.min(90, (Number(cur.normY || 0) * 100)));
      out.push(`
        <button type="button" class="sw-cursor" data-inspect-ag="${esc(ag.agentId)}"
                style="left:${leftPct.toFixed(1)}%;top:${topPct.toFixed(1)}%;--sw-c:${esc(ag.color)};"
                title="${esc(ag.label)} · ${esc(cur.action || '')} (${cur.x}, ${cur.y})">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--sw-c)" stroke="#fff" stroke-width="1.8">
            <path d="M5 3l14 9-6.5 1.8L9.5 20 5 3z"/>
          </svg>
          <span class="sw-cursor-pill">
            <b>${esc(ag.label)}</b>
            <span>${esc(cur.target || cur.action || '')}</span>
          </span>
        </button>
      `);
    }
    return out.join('');
  }

  _renderCanvasTab() {
    const canvas = this.run?.canvas || { width: 1200, height: 760, nodes: [], edges: [], tokens: {} };
    const nodes = canvas.nodes || [];
    const edges = canvas.edges || [];
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const W = canvas.width || 1200;
    const H = canvas.height || 760;

    const svgEdges = edges.map((e) => {
      const a = byId[e.from], b = byId[e.to];
      if (!a || !b) return '';
      const x1 = ((a.x + a.w / 2) / W) * 100;
      const y1 = ((a.y + a.h / 2) / H) * 100;
      const x2 = ((b.x + b.w / 2) / W) * 100;
      const y2 = ((b.y + b.h / 2) / H) * 100;
      return `<line x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%" stroke="rgba(100,116,139,0.45)" stroke-width="2" stroke-dasharray="4 3" />`;
    }).join('');

    const tokenChips = Object.entries(canvas.tokens || {}).map(([k, v]) => `
      <span class="sw-token-chip">
        ${String(v).startsWith('#') ? `<span class="sw-swatch" style="background:${esc(v)};"></span>` : ''}
        <b>${esc(k)}</b>: ${esc(v)}
      </span>`).join('');

    return `
      <div class="sw-tokens-bar">${tokenChips || '<span style="color:var(--text-muted);font-size:12px;">Chưa có design tokens</span>'}</div>
      <div class="sw-canvas-stage" aria-label="Visual Canvas">
        <svg class="sw-canvas-svg" preserveAspectRatio="none">${svgEdges}</svg>
        ${nodes.map((n) => {
          const left = ((n.x / W) * 100).toFixed(2);
          const top = ((n.y / H) * 100).toFixed(2);
          const width = ((n.w / W) * 100).toFixed(2);
          const minH = Math.max(66, Math.round((n.h / H) * 440));
          return `
            <div class="sw-node" style="left:${left}%;top:${top}%;width:${width}%;min-height:${minH}px;border-top:3px solid ${esc(n.color || '#2463EB')};">
              <div class="sw-node-kind">${esc(n.kind)}</div>
              <div class="sw-node-title">${esc(n.title)}</div>
              <div class="sw-node-body">${esc(n.content)}</div>
            </div>`;
        }).join('')}
        ${this._renderCursorsForViewport('canvas')}
        ${!nodes.length ? `<div class="sw-empty-center">Chờ Architect / Designer Agent tạo node trên Visual Canvas…</div>` : ''}
      </div>
    `;
  }

  _renderBrowserTab() {
    const shots = this.run?.browser || [];
    if (!shots.length) {
      return `<div class="sw-empty-center" style="min-height:280px;">Chờ QA & Browser Agent mở Playwright Chrome và chụp giao diện thực tế…</div>`;
    }
    const latest = shots[shots.length - 1];
    const dom = latest.dom || {};
    return `
      <div class="sw-browser-wrap">
        <div class="sw-browser-bar">
          <div class="ag-win-dots"><span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span></div>
          <div class="sw-browser-url">${esc(latest.target)} · ${latest.viewport?.w}×${latest.viewport?.h}px</div>
          <span class="mac-badge ${(latest.consoleErrors || []).length ? '' : 'mac-badge-green'}" style="font-size:11px;">
            ${(latest.consoleErrors || []).length} lỗi console · ${dom.buttons || 0} nút · ${dom.brokenImages || 0} ảnh lỗi
          </span>
        </div>
        <div class="sw-browser-viewport">
          <img src="${esc(latest.screenshotUrl)}" alt="Playwright Screenshot" />
          ${this._renderCursorsForViewport('browser')}
        </div>
        ${shots.length > 1 ? `
          <div class="sw-shot-strip">
            ${shots.map((s) => `
              <a href="${esc(s.screenshotUrl)}" target="_blank" rel="noopener" class="sw-shot-thumb">
                <img src="${esc(s.screenshotUrl)}" alt="${esc(s.target)}" />
                <span>${s.viewport?.w}×${s.viewport?.h}</span>
              </a>`).join('')}
          </div>` : ''}
      </div>
    `;
  }

  _renderCodeTab() {
    const files = this.run?.code?.files || [];
    const diffs = this.run?.code?.diffs || [];
    const curDiff = [...diffs].reverse().find((d) => d.path === this.selectedFile);
    return `
      <div class="sw-code-grid">
        <div class="sw-code-tree">
          <div class="sw-subhead">SANDBOX FILES (${files.length})</div>
          ${files.length ? files.map((f) => `
            <button type="button" class="sw-file-row ${this.selectedFile === f.path ? 'active' : ''}" data-open-code="${esc(f.path)}">
              <span>${svgIcon('file', 13, 2)} ${esc(f.path)}</span>
              ${f.leaseOwner ? `<span class="mac-badge mac-badge-blue" style="font-size:10px;">Lock</span>` : `<small>${f.size}B</small>`}
            </button>`).join('') : `<div style="padding:12px;font-size:12px;color:var(--text-muted);">Chưa có tệp mã nguồn.</div>`}
        </div>
        <div class="sw-code-main">
          ${this.selectedFile ? `
            <div class="sw-subhead" style="display:flex;justify-content:space-between;">
              <span>${esc(this.selectedFile)}</span>
              ${curDiff ? `<span style="color:var(--accent-primary);">Diff dòng ${curDiff.line} · ${esc(curDiff.operation)}</span>` : ''}
            </div>
            <pre class="sw-code-pre">${esc(this.selectedFileContent || '(Đang tải nội dung tệp…)')}</pre>
            ${curDiff?.diff ? `
              <div class="sw-subhead" style="margin-top:8px;">UNIFIED DIFF THỰC TẾ</div>
              <pre class="sw-diff-pre">${curDiff.diff.split('\n').map((ln) => {
                if (ln.startsWith('+') && !ln.startsWith('+++')) return `<span class="diff-add">${esc(ln)}</span>`;
                if (ln.startsWith('-') && !ln.startsWith('---')) return `<span class="diff-del">${esc(ln)}</span>`;
                return `<span>${esc(ln)}</span>`;
              }).join('\n')}</pre>` : ''}
          ` : `<div class="sw-empty-center" style="min-height:240px;">Chọn 1 tệp mã nguồn để xem nội dung và diff thực tế.</div>`}
        </div>
      </div>
    `;
  }

  _renderOverviewTab() {
    const agents = this.run?.agents || [];
    const tasks = this.run?.tasks || [];
    const approvals = (this.run?.approvals || []).filter((a) => a.status === 'pending');

    return `
      ${approvals.length ? `
        <div class="sw-approvals">
          ${approvals.map((a) => `
            <div class="sw-approval-card">
              <div>
                <strong style="font-size:13px;">Yêu cầu phê duyệt (${esc(a.risk)})</strong>
                <div style="font-size:12.5px;color:var(--text-secondary);">${esc(a.title)}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="mac-btn mac-btn-primary" data-approve-id="${esc(a.id)}" style="padding:5px 11px;font-size:12px;">Phê duyệt</button>
                <button type="button" class="mac-btn mac-btn-ghost" data-reject-id="${esc(a.id)}" style="padding:5px 11px;font-size:12px;">Từ chối</button>
              </div>
            </div>`).join('')}
        </div>` : ''}

      <div class="sw-subhead">ĐỘI AGENT ĐANG PHỐI HỢP (${agents.length})</div>
      <div class="sw-agent-grid">
        ${agents.map((ag) => `
          <button type="button" class="sw-agent-card ${this.selectedAgentId === ag.agentId ? 'selected' : ''}" data-inspect-ag="${esc(ag.agentId)}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;">
                <span style="width:9px;height:9px;border-radius:50%;background:${esc(ag.color)};"></span>
                ${esc(ag.label)}
              </span>
              <span class="sw-st-pill ${esc((ag.status || '').toLowerCase())}">${esc(ag.status)}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px;text-align:left;">${esc(ag.lastActivity)}</div>
          </button>`).join('')}
      </div>

      <div class="sw-subhead" style="margin-top:12px;">TASK GRAPH & DEPENDENCIES (${tasks.length})</div>
      <div class="sw-task-list">
        ${tasks.map((t) => {
          const ag = agents.find((a) => a.agentId === t.agentId);
          return `
            <div class="sw-task-row ${esc(t.status)}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <strong style="font-size:12.5px;">${esc(t.title)}</strong>
                <span class="sw-st-pill ${esc(t.status)}">${esc(t.status)}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">
                Phụ trách: <b>${esc(ag?.label || t.role)}</b>
                ${t.dependencies?.length ? ` · Phụ thuộc: ${esc(t.dependencies.join(', '))}` : ''}
                ${t.retryCount ? ` · Đã retry ${t.retryCount} lần` : ''}
              </div>
              ${t.outputSummary ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${esc(t.outputSummary)}</div>` : ''}
              ${t.error ? `<div style="font-size:12px;color:#D92D20;margin-top:4px;">Lỗi: ${esc(t.error)}</div>` : ''}
            </div>`;
        }).join('')}
      </div>
    `;
  }

  _renderArtifactsTab() {
    const arts = this.run?.artifacts || [];
    if (!arts.length) return `<div class="sw-empty-center" style="min-height:220px;">Chưa có tệp bàn giao nào được xuất ra.</div>`;
    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;">
        ${arts.map((a) => `
          <div class="sx-artifact-card">
            ${a.kind === 'image' ? `<a href="${esc(a.url)}" target="_blank" rel="noopener"><img class="sx-artifact-img" src="${esc(a.url)}" alt="${esc(a.name)}" /></a>` : ''}
            <div class="sx-artifact-meta">
              <div style="min-width:0;"><b>${esc(a.name)}</b><small>${esc(a.source || 'ZEROXAI')}</small></div>
              <a class="btn btn-primary btn-sm" href="${esc(a.url)}?download=1" download="${esc(a.name)}">Tải</a>
            </div>
          </div>`).join('')}
      </div>
    `;
  }

  _renderReplayTab() {
    const total = this.events.length;
    const shown = this.events.slice(0, this._replayIdx);
    return `
      <div class="sw-replay-bar">
        <span class="mac-badge" style="background:rgba(245,158,11,0.14);color:#B45309;font-size:11px;">REPLAY MODE · Persisted History</span>
        <button type="button" class="mac-btn mac-btn-ghost" id="swReplayPlay" style="padding:4px 10px;font-size:12px;">${this._replayTimer ? 'Tạm dừng' : 'Phát lại'}</button>
        <input type="range" id="swReplaySlider" min="0" max="${total}" value="${this._replayIdx}" style="flex:1;" />
        <span style="font-size:12px;color:var(--text-muted);">${this._replayIdx}/${total} sự kiện</span>
      </div>
      <div class="sw-event-list">
        ${shown.slice(-60).reverse().map((ev) => `
          <div class="sw-ev-row">
            <span class="sw-ev-seq">#${ev.sequence}</span>
            <span class="sw-ev-type">${esc(ev.type)}</span>
            <span class="sw-ev-ag">${esc(ev.agentId || 'system')}</span>
            <span class="sw-ev-msg">${esc(JSON.stringify(ev.payload || {}).slice(0, 140))}</span>
          </div>`).join('')}
      </div>
    `;
  }

  _renderInspector() {
    if (!this.selectedAgentId || !this.run) return '';
    const ag = (this.run.agents || []).find((a) => a.agentId === this.selectedAgentId);
    if (!ag) return '';
    const agEvents = this.events.filter((e) => e.agentId === ag.agentId).slice(-12).reverse();
    return `
      <div class="sw-inspector">
        <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:8px;border-bottom:1px solid var(--border-subtle);">
          <span style="display:inline-flex;align-items:center;gap:7px;font-weight:700;font-size:13px;">
            <span style="width:10px;height:10px;border-radius:50%;background:${esc(ag.color)};"></span>
            ${esc(ag.label)}
          </span>
          <button type="button" class="mac-icon-btn" id="swCloseInsp" style="width:24px;height:24px;">${svgIcon('x', 13, 2)}</button>
        </div>
        <div class="sw-insp-meta">
          <div><small>Agent ID</small><code>${esc(ag.agentId)}</code></div>
          <div><small>Vai trò</small><span>${esc(ag.role)}</span></div>
          <div><small>Model</small><span>${esc(ag.model)}</span></div>
          <div><small>Trạng thái</small><span class="sw-st-pill ${esc((ag.status || '').toLowerCase())}">${esc(ag.status)}</span></div>
          <div><small>Tác vụ</small><span>${esc(ag.currentTask || '—')}</span></div>
          <div><small>Tệp đã sửa</small><span>${esc((ag.filesModified || []).join(', ') || '—')}</span></div>
        </div>
        <div class="sw-subhead" style="margin-top:8px;">SỰ KIỆN GẦN NHẤT (${agEvents.length})</div>
        <div style="display:flex;flex-direction:column;gap:4px;max-height:180px;overflow-y:auto;">
          ${agEvents.map((e) => `<div style="font-size:11px;color:var(--text-secondary);"><b>#${e.sequence} ${esc(e.type)}</b></div>`).join('')}
        </div>
      </div>
    `;
  }

  render() {
    if (!this.hostEl) return;
    const isLive = this.mode === 'live' && ['created', 'running', 'paused'].includes(this.run?.status);
    const termEvents = this.events.filter((e) => e.type === 'terminal.output');

    this.hostEl.innerHTML = `
      <div class="sw-shell ${this.compact ? 'compact' : ''}">
        <div class="sw-topbar">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span class="sw-mode-pill ${isLive ? 'live' : 'replay'}">
              <span class="dot"></span>${isLive ? 'LIVE EXECUTION' : 'REPLAY / SNAPSHOT'}
            </span>
            <select id="swRunSelect" class="sx-composer-select" style="max-width:220px;" aria-label="Chọn phiên thực thi">
              ${this.runs.length ? this.runs.map((r) => `<option value="${esc(r.runId)}" ${r.runId === this.run?.runId ? 'selected' : ''}>${esc(r.goal.slice(0, 42))} (${esc(r.status)})</option>`).join('') : '<option value="">Chưa có phiên Agent nào</option>'}
            </select>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${isLive ? `
              <button type="button" class="mac-btn mac-btn-ghost" id="swPauseBtn" style="padding:4px 9px;font-size:11.5px;">${this.run?.status === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}</button>
              <button type="button" class="mac-btn mac-btn-ghost" id="swCancelBtn" style="padding:4px 9px;font-size:11.5px;color:#D92D20;">Dừng</button>
            ` : ''}
            ${this.compact ? `<button type="button" class="mac-btn mac-btn-ghost" id="swExpandStudio" title="Mở toàn màn hình Agent Studio" style="padding:4px 9px;font-size:11.5px;">${svgIcon('external', 12, 2)} Agent Studio</button>` : ''}
          </div>
        </div>

        <div class="sw-tabbar">
          ${[
            ['overview', 'Overview'],
            ['canvas', 'Canvas'],
            ['browser', 'Browser'],
            ['code', 'Code'],
            ['artifacts', 'Artifacts'],
            ['replay', 'Replay'],
          ].map(([k, lbl]) => `<button type="button" class="sw-tab ${this.tab === k ? 'active' : ''}" data-sw-tab="${k}">${lbl}</button>`).join('')}
        </div>

        <div class="sw-main-row">
          <div class="sw-viewport">
            ${!this.run
              ? `<div class="sw-empty-center" style="min-height:280px;flex-direction:column;gap:8px;">
                   <strong style="font-size:14px;">ZEROXAI Hybrid Multi-Agent Workspace</strong>
                   <span style="font-size:12.5px;color:var(--text-secondary);max-width:360px;text-align:center;">
                     Giao một mục tiêu dự án (ví dụ: <em>"Xây dựng website quản lý tiến độ dự án"</em>) để đội Architect, PM, Designer, Frontend, Backend và QA Browser tự phối hợp thực thi trực tiếp.
                   </span>
                 </div>`
              : (this.tab === 'overview' ? this._renderOverviewTab()
                : this.tab === 'canvas' ? this._renderCanvasTab()
                : this.tab === 'browser' ? this._renderBrowserTab()
                : this.tab === 'code' ? this._renderCodeTab()
                : this.tab === 'artifacts' ? this._renderArtifactsTab()
                : this._renderReplayTab())}
          </div>
          ${this._renderInspector()}
        </div>

        ${this.run ? `
          <div class="sw-bottom ${this.showBottom ? 'open' : ''}">
            <div class="sw-bottom-head">
              <div style="display:flex;gap:8px;">
                <button type="button" class="sw-btab ${this.bottomTab === 'events' ? 'active' : ''}" data-btab="events">Events (${this.events.length})</button>
                <button type="button" class="sw-btab ${this.bottomTab === 'terminal' ? 'active' : ''}" data-btab="terminal">Terminal & QA (${termEvents.length})</button>
              </div>
              <button type="button" class="mac-icon-btn" id="swToggleBottom" style="width:22px;height:22px;" title="Thu gọn / Mở rộng">${this.showBottom ? '▾' : '▴'}</button>
            </div>
            ${this.showBottom ? `
              <div class="sw-bottom-body">
                ${this.bottomTab === 'terminal'
                  ? (termEvents.length ? termEvents.map((e) => `<pre style="font-size:11.5px;margin:0;white-space:pre-wrap;">${esc(e.payload?.output || '')}</pre>`).join('') : '<div style="font-size:12px;color:var(--text-muted);">Chưa có log terminal.</div>')
                  : this.events.slice(-25).reverse().map((ev) => `
                      <div class="sw-ev-row">
                        <span class="sw-ev-seq">#${ev.sequence}</span>
                        <span class="sw-ev-type">${esc(ev.type)}</span>
                        <span class="sw-ev-ag">${esc(ev.agentId || 'supervisor')}</span>
                      </div>`).join('')}
              </div>` : ''}
          </div>` : ''}
      </div>
    `;

    this.hostEl.querySelector('#swRunSelect')?.addEventListener('change', (e) => {
      if (e.target.value) this.attachRun(e.target.value);
    });
    this.hostEl.querySelector('#swExpandStudio')?.addEventListener('click', () => {
      if (this.run?.runId) sessionStorage.setItem('zeroxai_studio_run', this.run.runId);
      router.navigate('/agent-studio');
    });
    this.hostEl.querySelector('#swPauseBtn')?.addEventListener('click', () => {
      this._control(this.run?.status === 'paused' ? 'resume' : 'pause');
    });
    this.hostEl.querySelector('#swCancelBtn')?.addEventListener('click', () => this._control('cancel'));
    this.hostEl.querySelectorAll('[data-sw-tab]').forEach((b) => {
      b.addEventListener('click', () => { this.tab = b.dataset.swTab; this.render(); });
    });
    this.hostEl.querySelectorAll('[data-inspect-ag]').forEach((b) => {
      b.addEventListener('click', () => { this.selectedAgentId = b.dataset.inspectAg; this.render(); });
    });
    this.hostEl.querySelector('#swCloseInsp')?.addEventListener('click', () => { this.selectedAgentId = null; this.render(); });
    this.hostEl.querySelectorAll('[data-open-code]').forEach((b) => {
      b.addEventListener('click', () => this._openCodeFile(b.dataset.openCode));
    });
    this.hostEl.querySelectorAll('[data-approve-id]').forEach((b) => {
      b.addEventListener('click', () => this._resolveApproval(b.dataset.approveId, true));
    });
    this.hostEl.querySelectorAll('[data-reject-id]').forEach((b) => {
      b.addEventListener('click', () => this._resolveApproval(b.dataset.rejectId, false));
    });
    this.hostEl.querySelector('#swToggleBottom')?.addEventListener('click', () => {
      this.showBottom = !this.showBottom;
      this.render();
    });
    this.hostEl.querySelectorAll('[data-btab]').forEach((b) => {
      b.addEventListener('click', () => { this.bottomTab = b.dataset.btab; this.showBottom = true; this.render(); });
    });
    this.hostEl.querySelector('#swReplaySlider')?.addEventListener('input', (e) => {
      this._stopReplay();
      this._replayIdx = Number(e.target.value);
      this._rebuildCursorsFromEvents(this.events.slice(0, this._replayIdx));
      this.render();
    });
    this.hostEl.querySelector('#swReplayPlay')?.addEventListener('click', () => {
      if (this._replayTimer) {
        this._stopReplay();
        this.render();
        return;
      }
      if (this._replayIdx >= this.events.length) this._replayIdx = 0;
      this._replayTimer = setInterval(() => {
        if (this._replayIdx >= this.events.length) {
          this._stopReplay();
          this.render();
          return;
        }
        this._replayIdx += 1;
        this._rebuildCursorsFromEvents(this.events.slice(0, this._replayIdx));
        this.render();
      }, 260);
      this.render();
    });
  }
}
