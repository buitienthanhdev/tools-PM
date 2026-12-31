/* ============================================================
   ZEROXAI — AI Conversation Workspace (route "/chat")
   Left panel split into 2 sections:
   1. DỰ ÁN (Projects): expandable project folders, each with a
      dedicated Project Files folder + child conversations.
   2. CÁC CUỘC TRÒ CHUYỆN: standalone conversations outside projects.
   Supports moving chats into projects (AI gains file/context access)
   and removing chats from projects (AI stops referencing project files).
   ============================================================ */

import { workspaceStore } from '../../stores/workspaceStore.js';
import { globalStore } from '../../stores/globalStore.js';
import { eventBus } from '../../stores/eventBus.js';
import { router } from '../../js/router.js';
import { svgIcon } from '../../components/icons.js';
import { agentStage } from '../../components/agentStage.js';
import { brainStudioModal } from '../../components/brainStudioModal.js';
import { SwarmWorkspace } from '../../components/swarmWorkspace.js';
import { STT_KEY, VoiceMode, VOICE_LABELS } from './voiceMode.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function renderMarkdown(raw) {
  const text = String(raw ?? '').replace(/\r\n/g, '\n').trim();
  if (!text) return '';

  const blocks = [];
  const safe = text.replace(/```(\w*)\n([\s\S]*?)```/g, (_, _lang, code) => {
    const idx = blocks.length;
    blocks.push(`<pre><code>${esc(code.trimEnd())}</code></pre>`);
    return `@@CODEBLOCK_${idx}@@`;
  });

  const inline = (line) =>
    esc(line)
      .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');

  const lines = safe.split('\n');
  const out = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
  };

  const cells = (row) => row.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  for (let li = 0; li < lines.length; li++) {
    const trimmed = lines[li].trim();
    if (!trimmed) { closeLists(); continue; }
    if (/^\|.*\|$/.test(trimmed)) {  // bảng markdown (kết quả phân tích dữ liệu hay trả về dạng bảng)
      closeLists();
      const rows = [];
      while (li < lines.length && /^\|.*\|$/.test(lines[li].trim())) rows.push(lines[li++].trim());
      li--;
      const sepAt = rows.findIndex((r) => /^\|[\s:|-]+\|$/.test(r) && r.includes('-'));
      const head = sepAt === 1 ? cells(rows[0]) : null;
      const body = rows.filter((_, i) => i !== sepAt && !(head && i === 0));
      const align = sepAt >= 0 ? cells(rows[sepAt]).map((c) => (/:$/.test(c) ? 'right' : (/^:/.test(c) ? 'left' : ''))) : [];
      const td = (tag, c, i) => `<${tag}${align[i] ? ` style="text-align:${align[i]}"` : ''}>${inline(c)}</${tag}>`;
      out.push(`<div class="sx-md-table"><table>${head ? `<thead><tr>${head.map((c, i) => td('th', c, i)).join('')}</tr></thead>` : ''}<tbody>${body.map((r) => `<tr>${cells(r).map((c, i) => td('td', c, i)).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) { closeLists(); out.push('<hr class="sx-md-hr" />'); continue; }
    const cbMatch = trimmed.match(/^@@CODEBLOCK_(\d+)@@$/);
    if (cbMatch) { closeLists(); out.push(blocks[Number(cbMatch[1])]); continue; }
    const olMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (olMatch) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (!inOl) { out.push(`<ol start="${olMatch[1]}">`); inOl = true; }
      out.push(`<li>${inline(olMatch[2])}</li>`);
      continue;
    }
    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`<li>${inline(ulMatch[1])}</li>`);
      continue;
    }
    closeLists();
    const hMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (hMatch) out.push(`<p><strong>${inline(hMatch[1])}</strong></p>`);
    else out.push(`<p>${inline(trimmed)}</p>`);
  }
  closeLists();
  return out.join('');
}

// Gom sự kiện tiến trình (SSE trực tiếp, hoặc phát lại từ /progress khi mở lại trang) thành danh sách bước để vẽ.
// state = { steps: [{label, status: todo|active|done|error, step?, t?, details?}], text }
function reduceLive(state, ev, data, ts = Date.now() / 1000) {
  const steps = state.steps;
  const closeActive = () => steps.forEach((s) => { if (s.status === 'active') s.status = 'done'; });
  const push = (item) => {  // bước mới nằm trước các việc "sắp làm"
    const i = steps.findIndex((s) => s.status === 'todo');
    if (i < 0) steps.push(item); else steps.splice(i, 0, item);
  };
  const lastReal = () => [...steps].reverse().find((s) => s.status !== 'todo');
  if (ev === 'token') state.text += (data.t || '');
  else if (ev === 'replace') state.text = data.text || state.text;
  else if (ev === 'plan') {
    (data.steps || []).forEach((p) => { if (!steps.some((s) => s.step === p.step)) steps.push({ label: p.label, status: 'todo', step: p.step }); });
  } else if (ev === 'step') { closeActive(); push({ label: data.label || 'Đang xử lý', status: 'active', t: ts }); }
  else if (ev === 'step_done') { closeActive(); push({ label: data.label, status: 'done' }); }
  else if (ev === 'tool_start') {
    closeActive();
    const todo = steps.find((s) => s.status === 'todo' && s.step === data.step);
    if (todo) Object.assign(todo, { label: data.label || todo.label, status: 'active', t: ts });
    else push({ label: data.label || `Đang gọi ${data.tool}`, status: 'active', step: data.step, t: ts });
  } else if (ev === 'tool_end') {
    closeActive();
    const st = [...steps].reverse().find((s) => s.step === data.step && s.status !== 'todo') || lastReal();
    if (st) { st.status = data.ok ? 'done' : 'error'; if (data.summary) st.label = data.summary; }
  } else if (ev === 'step_detail') {
    const st = lastReal();
    if (st) st.details = [...(st.details || []).filter((d) => d.kind !== data.kind), { kind: data.kind, text: String(data.text || '') }];
  }
  if (steps.length > 40) steps.splice(0, steps.length - 40);
  return state;
}

function renderLiveSteps(steps) {
  return steps.map((st) => `
    <div class="sx-tstep ${esc(st.status)}">
      <span class="sx-tstep-dot"></span>
      <span class="sx-tstep-label">${esc(st.label)}${st.status === 'active' ? '…' : ''}</span>
      ${st.status === 'active' && st.t ? `<span class="sx-tstep-time" data-since="${st.t}"></span>` : ''}
    </div>
    ${(st.details || []).map((d) => `<pre class="sx-tstep-${d.kind === 'code' ? 'code' : 'out'}" title="${d.kind === 'code' ? 'Mã Python AI vừa viết' : 'Kết quả chạy mã'}">${esc(d.text.slice(0, 4000))}</pre>`).join('')}`).join('');
}

export const chatModule = {
  id: 'chat',
  name: 'AI Assistant',
  route: '/chat',
  icon: '💬',
  category: 'Workspace',
  description: 'Trò chuyện với ZEROXAI (của buitienthanhdev), quản lý dự án, thư mục tệp và điều phối công cụ',
  status: 'active',

  _activeId: null,
  _search: '',
  _sending: false,
  _sendingTarget: null,
  _pendingUserMsg: null,
  _liveSteps: [],
  _streamText: '',
  _abortCtrl: null,
  _swarmOpen: false,
  _swarmMode: false,
  _swarm: null,
  _attachments: [],
  _collapsedProjects: new Set(),
  _expandedFileFolders: new Set(),
  _movingConvId: null,
  _liveJobStates: {},
  _liveJobTimers: {},
  _bgPoll: null,
  _bg: null,
  _tick: null,
  _expert: '', // '' = để ZEROXAI tự chọn chuyên gia
  _recipe: '', // quy trình liên-Studio chọn cho lần gửi tới ('' = không)
  _unsub: null,

  async render(containerEl) {
    this.unmount(containerEl);
    document.body.classList.add('route-chat');

    if (!workspaceStore.loaded) await workspaceStore.loadAll();

    const openId = sessionStorage.getItem('sonxit_open_conv');
    if (openId) {
      sessionStorage.removeItem('sonxit_open_conv');
      this._activeId = openId;
    }

    const pending = workspaceStore.pendingPrompt;
    if (pending) {
      workspaceStore.pendingPrompt = null;
      const conv = await workspaceStore.createConversation({
        title: (pending.content || 'Hội thoại mới').slice(0, 60),
        project_id: pending.project_id || globalStore.getState().activeProjectId,
      });
      this._activeId = conv.id;
      this._draw(containerEl);
      await this._dispatchMessage(containerEl, pending.content, pending.attachments || []);
      return;
    }

    if (!this._activeId || !workspaceStore.conversations.some((c) => c.id === this._activeId)) {
      this._activeId = workspaceStore.conversations[0]?.id || null;
    }

    this._unsub = eventBus.on('workspace:updated', () => this._draw(containerEl));
    this._draw(containerEl);
  },

  _detectSendingTarget(content, attachments) {
    const p = String(content || '').toLowerCase();
    const hasImg = (attachments || []).some((a) => a.kind === 'image');
    const hasVid = (attachments || []).some((a) => a.kind === 'video');
    const hasAud = (attachments || []).some((a) => a.kind === 'audio');
    if (hasVid || /khung hình|fps|hz|video/.test(p)) return { id: 'video', name: 'Video Workspace', route: '/video' };
    if (hasImg || /upscale|phóng to|làm nét|tách nền|xóa nền|khử mờ|khử nhiễu|khuôn mặt/.test(p)) return { id: 'image', name: 'Image Workspace', route: '/Image' };
    if (hasAud || /bóc băng|transcribe|phụ đề/.test(p)) return { id: 'whisper', name: 'Whisper Speech AI', route: '/Whisper' };
    if (/đúng luật|trái luật|pháp luật|bộ luật|nghị định|thông tư|lương ot|tăng ca|làm thêm giờ|hợp đồng lao động|thử việc|bảo hiểm xã hội|nghỉ việc|sa thải|phạt nguội|mức phạt/.test(p)) {
      return { id: 'legal', name: 'AI Tư vấn pháp luật', route: '/legal' };
    }
    return null;
  },

  _thinkingStepsFor(target) {
    if (target) {
      return [
        'Phân tích câu hỏi & ngữ cảnh',
        `Gọi module ${target.name}`,
        'Chờ xử lý & tổng hợp kết quả',
        'Rà soát & định dạng câu trả lời',
      ];
    }
    return [
      'Phân tích câu hỏi & ngữ cảnh dự án',
      'Gọi mô hình ZEROXAI (Ollama local)',
      'Tổng hợp & rà soát nội dung',
      'Định dạng & gửi kết quả',
    ];
  },

  _ensureLiveJobPoll(containerEl, liveJob) {
    if (!liveJob?.id || !liveJob?.poll_url) return;
    const st = this._liveJobStates[liveJob.id];
    if (st && ['completed', 'failed', 'cancelled'].includes(st.status)) return;
    if (this._liveJobTimers[liveJob.id]) return;

    const poll = async () => {
      try {
        const r = await fetch(liveJob.poll_url);
        if (!r.ok) return;
        const data = await r.json();
        const j = data.job || data;
        this._liveJobStates[liveJob.id] = j;
        if (['completed', 'failed', 'cancelled'].includes(j.status)) {
          clearInterval(this._liveJobTimers[liveJob.id]);
          delete this._liveJobTimers[liveJob.id];
        }
        if (router.currentModule?.id === 'chat') this._draw(containerEl);
      } catch { /* ignore transient */ }
    };

    poll();
    this._liveJobTimers[liveJob.id] = setInterval(poll, 1500);
  },

  async _dispatchMessage(containerEl, content, attachments = [], { voice = false } = {}) {
    if ((!content && !attachments.length) || this._sending) return null;
    let am = null;
    if (!this._activeId) {
      const conv = await workspaceStore.createConversation({ project_id: null });
      this._activeId = conv.id;
    }
    this._sending = true;
    this._pendingUserMsg = { id: 'pending_u', role: 'user', content, attachments };
    this._sendingTarget = this._detectSendingTarget(content, attachments);
    this._liveSteps = [{ label: 'Phân tích yêu cầu & ngữ cảnh', status: 'active', t: Date.now() / 1000 }];
    this._streamText = '';
    this._abortCtrl = new AbortController();
    const activeMods = new Set();
    if (this._sendingTarget?.id && globalStore.beginModuleWork) {
      globalStore.beginModuleWork(this._sendingTarget.id);
      activeMods.add(this._sendingTarget.id);
    }
    this._draw(containerEl);
    const sEl = containerEl.querySelector('#chatStream');
    if (sEl) sEl.scrollTop = sEl.scrollHeight;
    let rafTokenPending = false;
    try {
      const modelSel = containerEl.querySelector('#chatModelSel')?.value || null;
      const recipeSlug = this._recipe || null;
      this._recipe = ''; // quy trình chỉ áp cho lần gửi này
      const res = await workspaceStore.sendMessageStream(
        this._activeId,
        { content, attachments, model: modelSel, expert: this._expert || null, recipe: recipeSlug, voice },
        (ev, data) => {
          const live = reduceLive({ steps: this._liveSteps, text: this._streamText }, ev, data);
          this._streamText = live.text;
          if (ev === 'token') {
            if (!rafTokenPending && router.currentModule?.id === 'chat') {
              rafTokenPending = true;
              requestAnimationFrame(() => {
                rafTokenPending = false;
                const liveEl = containerEl.querySelector('#chatStreamLive');
                if (liveEl) {
                  liveEl.style.display = 'block';
                  liveEl.innerHTML = renderMarkdown(this._streamText) + '<span class="sx-stream-caret">▍</span>';
                  const sc = containerEl.querySelector('#chatStream');
                  if (sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 140) {
                    sc.scrollTop = sc.scrollHeight;
                  }
                }
              });
            }
            return;
          }
          if (ev === 'replace') {  // tự kiểm tra xong: thay bản nháp bằng câu trả lời đã sửa
            const liveEl = containerEl.querySelector('#chatStreamLive');
            if (liveEl) liveEl.innerHTML = renderMarkdown(this._streamText);
            return;
          }
          if (ev === 'window_open') {
            agentStage.openWindow(data);
          } else if (ev === 'cursor_action') {
            agentStage.queueCursorAction(data);
          } else if (ev === 'window_artifact') {
            agentStage.addArtifact(data.id, data.artifact);
          } else if (ev === 'window_progress') {
            agentStage.updateProgress(data.id, data);
          } else if (ev === 'window_done') {
            agentStage.finishWindow(data);
          } else if (ev === 'tool_start') {
            if (data.module_id && !activeMods.has(data.module_id) && globalStore.beginModuleWork) {
              globalStore.beginModuleWork(data.module_id);
              activeMods.add(data.module_id);
            }
          } else if (ev === 'tool_end') {
            if (data.module_id && activeMods.has(data.module_id) && globalStore.endModuleWork) {
              globalStore.endModuleWork(data.module_id);
              activeMods.delete(data.module_id);
            }
          }
          if (router.currentModule?.id === 'chat') {
            this._draw(containerEl);
            const sc = containerEl.querySelector('#chatStream');
            if (sc) sc.scrollTop = sc.scrollHeight;
          }
        },
        { signal: this._abortCtrl.signal }
      );
      am = res?.assistant_message || null;
      workspaceStore.runningIds = (workspaceStore.runningIds || []).filter((id) => id !== this._activeId);
      if (am?.artifacts?.length) {
        workspaceStore.loadAll().catch(() => {});
      }
      if (am?.action?.type === 'navigate' && am.action.route) {
        eventBus.emit('toast:show', { message: `ZEROXAI đang mở ${am.action.name}…`, type: 'info' });
        setTimeout(() => router.navigate(am.action.route), 550);
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        eventBus.emit('toast:show', { message: 'Đã dừng phản hồi của ZEROXAI', type: 'info' });
        workspaceStore.loadAll().catch(() => {});
      } else {
        eventBus.emit('toast:show', { message: err.message || 'Không thể gửi tin nhắn', type: 'error' });
      }
    } finally {
      activeMods.forEach((mid) => globalStore.endModuleWork?.(mid));
      this._sending = false;
      this._abortCtrl = null;
      this._streamText = '';
      this._pendingUserMsg = null;
      this._sendingTarget = null;
      this._liveSteps = [];
      this._attachments = [];
      this._draw(containerEl);
      const stream = containerEl.querySelector('#chatStream');
      if (stream) stream.scrollTop = stream.scrollHeight;
    }
    return am;
  },

  // ── Trợ lý giọng nói: cập nhật thanh trạng thái tại chỗ (không vẽ lại cả trang khi đang nghe) ──
  _ensureVoice(containerEl) {
    if (!this._voice) {
      this._voice = new VoiceMode({
        send: async (text) => {
          const am = await this._dispatchMessage(this._container || containerEl, text, [], { voice: true });
          return am?.content || null;
        },
        onState: (_state, extra, isError) => {
          if (isError && extra) eventBus.emit('toast:show', { message: extra, type: 'error' });
          this._paintVoice(this._container || containerEl);
        },
      });
    }
    return this._voice;
  },

  _paintVoice(containerEl) {
    const v = this._voice;
    const vs = v?.state || 'idle';
    const hf = !!v?.handsFree;
    const bar = containerEl?.querySelector('#chatVoiceBar');
    if (bar) bar.style.display = vs !== 'idle' || hf ? 'flex' : 'none';
    const st = containerEl?.querySelector('#chatVoiceStatus');
    if (st) st.textContent = VOICE_LABELS[vs] || (hf ? '🎧 Rảnh tay đang bật' : '');
    containerEl?.querySelector('#chatMicBtn')?.classList.toggle('is-live', vs === 'listening');
    const hb = containerEl?.querySelector('#chatHandsFreeBtn');
    if (hb) hb.classList.toggle('is-on', hf);
  },

  _draw(containerEl) {
    this._container = containerEl;
    const q = this._search.trim().toLowerCase();
    const allConvs = workspaceStore.conversations;
    const matchConv = (c) => !q || (c.title || '').toLowerCase().includes(q);
    const projects = workspaceStore.projects;
    const files = workspaceStore.files;

    const standaloneConvs = allConvs.filter((c) => !c.project_id && matchConv(c));
    const active = allConvs.find((c) => c.id === this._activeId) || null;
    const activeProject = active?.project_id ? projects.find((p) => p.id === active.project_id) : null;
    const activeProjectFiles = activeProject ? files.filter((f) => f.project_id === activeProject.id) : [];
    const models = workspaceStore.ollamaModels || [];
    // Lượt trả lời vẫn chạy nền trên máy chủ (vd: đã tải lại trang giữa chừng)
    const bgRunning = !this._sending && !!active && (workspaceStore.runningIds || []).includes(active.id);

    const renderConvRow = (c, inProject) => `
      <div class="sx-conv-item ${c.id === this._activeId ? 'active' : ''}" data-conv-id="${esc(c.id)}">
        ${c.pinned ? `<span style="color:var(--accent-primary);display:inline-flex;">${svgIcon('pin', 12, 2)}</span>` : ''}
        <span class="sx-conv-title" title="${esc(c.title || 'Cuộc trò chuyện')}">${esc(c.title || 'Cuộc trò chuyện')}</span>
        <span class="sx-conv-actions">
          ${inProject
            ? `<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-eject-conv="${esc(c.id)}" title="Khai trừ khỏi dự án (AI sẽ ngừng tham chiếu tệp dự án)">${svgIcon('x', 12, 2.2)}</button>`
            : (projects.length ? `<button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-move-conv="${esc(c.id)}" title="Đưa vào dự án (AI sẽ hiểu tệp & ngữ cảnh dự án)">${svgIcon('projects', 12, 2)}</button>` : '')}
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-rename-conv="${esc(c.id)}" title="Đổi tên">${svgIcon('edit', 12, 2)}</button>
          <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-del-conv="${esc(c.id)}" title="Xóa">${svgIcon('trash', 12, 2)}</button>
        </span>
      </div>
      ${this._movingConvId === c.id && !inProject ? `
        <div style="display:flex;gap:4px;padding:4px 6px 6px;">
          <select class="sx-composer-select" data-move-select="${esc(c.id)}" style="flex:1;height:26px;font-size:11.5px;">
            <option value="">Chọn dự án…</option>
            ${projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
          </select>
          <button type="button" class="mac-icon-btn" style="width:26px;height:26px;" data-move-cancel title="Hủy">${svgIcon('x', 12, 2)}</button>
        </div>` : ''}`;

    containerEl.innerHTML = `
      <h1 class="sr-only">AI Assistant</h1>
      <div class="sx-chat-shell">
        <aside class="sx-chat-list-col" id="chatListCol">
          <div class="sx-chat-list-head">
            <button type="button" class="btn btn-primary btn-sm" id="btnNewStandaloneConv" style="width:100%;justify-content:center;">
              ${svgIcon('plus', 15, 2)} Cuộc trò chuyện mới
            </button>
            <input type="search" class="mac-sidebar-search" id="chatSearchInput" aria-label="Tìm dự án hoặc hội thoại" placeholder="Tìm dự án hoặc hội thoại…" value="${esc(this._search)}" style="padding-left:10px;" />
          </div>

          <div class="sx-chat-list-body">
            <!-- NGĂN 1: DỰ ÁN -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>Dự án (${projects.length})</span>
                <button type="button" class="mac-icon-btn" id="btnQuickNewProject" style="width:24px;height:24px;" title="Tạo dự án mới" aria-label="Tạo dự án mới">${svgIcon('plus', 13, 2.2)}</button>
              </div>

              ${projects.length ? projects.map((p) => {
                const pConvs = allConvs.filter((c) => c.project_id === p.id && matchConv(c));
                const pFiles = files.filter((f) => f.project_id === p.id);
                const collapsed = this._collapsedProjects.has(p.id);
                const filesOpen = this._expandedFileFolders.has(p.id);
                return `
                  <div class="sx-proj-node">
                    <div class="sx-proj-row" data-toggle-proj="${esc(p.id)}">
                      <span style="display:inline-flex;color:var(--accent-primary);">${svgIcon('projects', 14, 2)}</span>
                      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name)}</span>
                      <span class="mac-nav-badge" style="font-size:10.5px;">${pConvs.length}</span>
                      <button type="button" class="mac-icon-btn" style="width:22px;height:22px;" data-new-proj-chat="${esc(p.id)}" title="Tạo chat con trong dự án ${esc(p.name)}">${svgIcon('plus', 12, 2.2)}</button>
                    </div>
                    ${!collapsed ? `
                      <div class="sx-proj-children">
                        <div class="sx-proj-files-box">
                          <div class="sx-proj-files-head" data-toggle-pfiles="${esc(p.id)}">
                            <span style="display:inline-flex;align-items:center;gap:5px;">
                              ${svgIcon('files', 12, 2)} Tệp dự án (${pFiles.length})
                            </span>
                            <button type="button" class="mac-icon-btn" style="width:20px;height:20px;" data-upload-pfile="${esc(p.id)}" title="Tải tệp vào thư mục dự án">${svgIcon('upload', 11, 2.2)}</button>
                          </div>
                          ${filesOpen ? (pFiles.length ? pFiles.map((f) => `
                            <div class="sx-proj-file-row" data-inspect-pfile="${esc(f.id)}">
                              <span style="display:inline-flex;">${svgIcon('file', 11, 2)}</span>
                              <span class="sx-proj-file-name" title="${esc(f.name)}">${esc(f.name)}</span>
                              <button type="button" class="mac-icon-btn" style="width:18px;height:18px;" data-del-pfile="${esc(f.id)}" title="Xóa tệp">${svgIcon('x', 10, 2.2)}</button>
                            </div>`).join('') : `<div style="font-size:11px;color:var(--text-muted);padding:2px 4px;">Chưa có tệp. Nhấn nút tải lên để AI đọc & làm việc.</div>`) : ''}
                        </div>
                        ${pConvs.length ? pConvs.map((c) => renderConvRow(c, true)).join('') : `<div style="font-size:11.5px;color:var(--text-muted);padding:4px 8px;">Chưa có chat con</div>`}
                      </div>` : ''}
                  </div>`;
              }).join('') : `<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Chưa có dự án. Nhấn <b>+</b> để tạo dự án & thư mục tệp riêng.</div>`}
            </div>

            <div class="sx-chat-pane-divider"></div>

            <!-- NGĂN 2: CÁC CUỘC TRÒ CHUYỆN (CHAT LẺ) -->
            <div class="sx-chat-pane-sec">
              <div class="sx-chat-pane-head">
                <span>Các cuộc trò chuyện (${standaloneConvs.length})</span>
              </div>
              ${standaloneConvs.length
                ? standaloneConvs.map((c) => renderConvRow(c, false)).join('')
                : `<div style="font-size:12px;color:var(--text-muted);padding:6px 10px;">Chưa có cuộc trò chuyện lẻ nào.</div>`}
            </div>
          </div>

          <input type="file" id="projFolderUploadInput" multiple hidden />
        </aside>

        <section class="sx-chat-main">
          <div class="sx-chat-topbar">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;">
              <button type="button" class="mac-icon-btn" id="chatListToggle" title="Danh sách hội thoại">${svgIcon('list', 16, 1.9)}</button>
              <b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(active ? active.title : 'ZEROXAI — by buitienthanhdev')}</b>
              ${active ? (activeProject
                ? `<span class="sx-ctx-banner" title="ZEROXAI đang tham chiếu mô tả & tệp của dự án này">${svgIcon('projects', 12, 2)} ${esc(activeProject.name)} · ${activeProjectFiles.length} tệp</span>`
                : `<span class="sx-ctx-banner standalone">Chat lẻ · Không tham chiếu dự án</span>`) : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${active ? `
                <select class="sx-composer-select" id="chatProjBind" aria-label="Chuyển dự án cho cuộc trò chuyện">
                  <option value="">— Chat lẻ (khai trừ khỏi dự án) —</option>
                  ${projects.map((p) => `<option value="${esc(p.id)}" ${p.id === active.project_id ? 'selected' : ''}>Dự án: ${esc(p.name)}</option>`).join('')}
                </select>` : ''}
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleSwarmSplit" title="Mở/Đóng không gian làm việc Đội Agent (Canvas · Browser · Code) ngay bên phải" style="padding:4px 9px;font-size:11.5px;${this._swarmOpen ? 'border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);' : ''}">
                ${svgIcon('grid', 13, 2)} Đội Agent
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnOpenBrainStudio" title="Quản lý Bộ nhớ dài hạn (Memory), Skill Studio và Lịch tự động" style="padding:4px 9px;font-size:11.5px;">
                ${svgIcon('sparkle', 13, 2)} Brain Studio
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnToggleLiveStage" title="Bật/Tắt cửa sổ trực quan & con trỏ AI con" style="padding:4px 9px;font-size:11.5px;${agentStage.enabled ? 'border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);' : ''}">
                ${svgIcon('eye', 13, 2)} Live View
              </button>
              <span class="sx-ctx-banner" title="ZEROXAI đã khóa cố định mô hình qwen4:35b-a3b" style="font-size:11.5px;padding:4px 9px;">
                ${svgIcon('lock', 12, 2)} qwen4:35b-a3b
              </span>
            </div>
          </div>

          <div class="sx-chat-stream" id="chatStream">
            <div class="sx-chat-stream-inner">
              ${(active?.messages?.length || this._pendingUserMsg) ? [...(active?.messages || []), ...(this._pendingUserMsg ? [this._pendingUserMsg] : [])].map((m) => {
                const body = m.error
                  ? esc(m.error)
                  : (m.role === 'assistant' ? renderMarkdown(m.content) : esc((m.content || '').trim()));
                const attHtml = m.attachments?.length
                  ? `<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">${m.attachments.map((a) => `<span class="sx-attach-chip">${svgIcon('file', 12, 2)} ${esc(a.name)}</span>`).join('')}</div>`
                  : '';
                const stepsHtml = m.execution_steps?.length
                  ? `<div class="sx-exec-steps">${m.execution_steps.map((st) => `<div class="sx-exec-step">${svgIcon('check', 13, 2.4)}<span>${esc(st)}</span></div>`).join('')}</div>`
                  : '';
                const artifactsHtml = m.artifacts?.length
                  ? `<div class="sx-artifacts">${m.artifacts.map((art) => `
                      <div class="sx-artifact-card">
                        ${art.kind === 'image' ? `<a href="${esc(art.url)}" target="_blank" rel="noopener"><img class="sx-artifact-img" src="${esc(art.url)}" alt="${esc(art.name)}" loading="lazy" /></a>` : ''}
                        ${(art.kind === 'audio' || /\.(wav|mp3|ogg|m4a)$/i.test(art.name || '')) ? `<audio controls src="${esc(art.url)}" style="width:100%;height:34px;margin-bottom:6px;"></audio>` : ''}
                        <div class="sx-artifact-meta">
                          <div style="min-width:0;">
                            <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(art.name)}</b>
                            <small>${art.width && art.height ? `${art.width} × ${art.height} px · ` : ''}${esc(art.source || 'ZEROXAI')}</small>
                          </div>
                          <div style="display:flex;gap:6px;flex-shrink:0;">
                            <a class="btn btn-primary btn-sm" href="${esc(art.url)}?download=1" download="${esc(art.name)}">${svgIcon('download', 13, 2)} Tải về</a>
                            <a class="btn btn-secondary btn-sm" href="${esc(art.url)}" target="_blank" rel="noopener">${svgIcon('eye', 13, 2)} Xem</a>
                          </div>
                        </div>
                      </div>`).join('')}</div>`
                  : '';
                const liveJobHtml = (() => {
                  const lj = m.live_job;
                  if (!lj) return '';
                  const st = this._liveJobStates[lj.id] || { status: 'queued', progress: 0, message: 'Đang khởi tạo tác vụ…' };
                  if (st.status === 'completed') {
                    return `
                      <div class="sx-artifacts">
                        <div class="sx-artifact-card">
                          ${lj.type === 'video' ? `<video class="sx-artifact-img" src="${esc(lj.result_url)}" controls playsinline></video>` : ''}
                          <div class="sx-artifact-meta">
                            <div style="min-width:0;">
                              <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(lj.filename || 'result.mp4')}</b>
                              <small>Hoàn tất 100% · ${esc(lj.module_name)} (ZEROXAI)</small>
                            </div>
                            <div style="display:flex;gap:6px;flex-shrink:0;">
                              <a class="btn btn-primary btn-sm" href="${esc(lj.result_url)}?download=1" download="${esc(lj.filename || 'result.mp4')}">${svgIcon('download', 13, 2)} Tải về</a>
                              <a class="btn btn-secondary btn-sm" href="${esc(lj.result_url)}" target="_blank" rel="noopener">${svgIcon('eye', 13, 2)} Xem</a>
                            </div>
                          </div>
                        </div>
                      </div>`;
                  }
                  if (st.status === 'failed' || st.status === 'cancelled') {
                    return `<div class="sx-job-card" style="border-color:rgba(217,72,72,0.4);"><div style="color:var(--status-error);font-weight:600;font-size:13px;">Tác vụ ${esc(lj.module_name)} thất bại: ${esc(st.error_message || st.message || st.status)}</div></div>`;
                  }
                  const rawPct = typeof st.progress === 'number' ? (st.progress <= 1 ? Math.round(st.progress * 100) : Math.round(st.progress)) : 0;
                  const pct = Math.max(0, Math.min(100, rawPct));
                  const eta = st.eta_s ? ` · còn ~${Math.round(st.eta_s)}s` : '';
                  return `
                    <div class="sx-job-card">
                      <div class="sx-job-card-head">
                        <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                          ${esc(lj.module_name)} <span class="mac-working-dots"><i></i><i></i><i></i></span>
                        </span>
                        <span class="sx-job-pct">${pct}%</span>
                      </div>
                      <div class="sx-job-bar"><div class="sx-job-bar-fill ${pct === 0 ? 'indeterminate' : ''}" style="${pct > 0 ? `width:${pct}%` : ''}"></div></div>
                      <div class="sx-job-foot">
                        <span>${esc(st.message || st.stage || 'Đang xử lý…')}${eta}</span>
                        <button type="button" class="btn btn-secondary btn-sm" data-open-tool="${esc(lj.route)}" style="padding:3px 9px;font-size:11.5px;">${svgIcon('arrow', 12, 2)} Mở ${esc(lj.module_name)}</button>
                      </div>
                    </div>`;
                })();
                const rateHtml = (m.role === 'assistant' && m.experience_id)
                  ? `<div class="sx-rate" style="display:flex;gap:4px;margin-top:4px;opacity:.75;">${[[1, '👍', 'Trả lời tốt'], [-1, '👎', 'Chưa tốt — AI sẽ rút kinh nghiệm']].map(([r, ic, t]) => `<button type="button" class="mac-btn mac-btn-ghost" data-rate-msg="${esc(m.experience_id)}" data-rating="${r}" title="${t}" style="font-size:12.5px;padding:2px 7px;${m.rating === r ? 'background:var(--bg-surface-secondary);opacity:1;' : ''}">${ic}</button>`).join('')}</div>`
                  : '';
                const saveRecipeHtml = (m.role === 'assistant' && (m.plan_steps || []).length >= 2 && !(m.recipe && !m.recipe.startsWith('u-')))
                  ? `<div style="margin-top:4px;"><button type="button" class="btn btn-secondary btn-sm" data-save-recipe="${esc(m.id)}" title="Lưu chuỗi ${m.plan_steps.length} bước này để lần sau chạy lại bằng một lần chọn" style="font-size:11.5px;padding:3px 9px;">🧩 Lưu thành quy trình</button></div>`
                  : '';
                const ap = m.role === 'assistant' && m.approval;
                const approvalHtml = !ap ? '' : ap.status === 'pending'
                  ? `<div style="margin-top:6px;display:flex;gap:6px;"><button type="button" class="btn btn-primary btn-sm" data-approve="${esc(ap.id)}" data-ok="1">✅ Duyệt</button><button type="button" class="btn btn-secondary btn-sm" data-approve="${esc(ap.id)}" data-ok="0">✖ Từ chối</button></div>`
                  : `<div style="margin-top:4px;font-size:11.5px;opacity:.7;">${ap.status === 'approved' ? '✅ Đã duyệt' : ap.status === 'rejected' ? '✖ Đã từ chối' : '⌛ Hết hạn duyệt'}</div>`;
                const analysisHtml = (m.role === 'assistant' && m.analysis?.code)
                  ? `<details class="sx-analysis"><summary>🐍 Mã Python đã chạy để ra số liệu · đã lưu vào Bộ não › Phân tích (chạy lại khi có số liệu mới)</summary><pre>${esc(m.analysis.code)}</pre></details>`
                  : '';
                return `<div class="sx-msg sx-msg-${m.role}">${stepsHtml}<div class="sx-bubble ${m.error ? 'sx-msg-error' : ''}">${body}${attHtml}${approvalHtml}${analysisHtml}</div>${liveJobHtml}${artifactsHtml}${m.suggested_tools?.length ? `<div class="sx-tool-recs">${m.suggested_tools.map((t) => `<button type="button" class="sx-tool-pill" data-open-tool="${esc(t.route)}">${svgIcon('arrow', 13, 2)} Mở ${esc(t.name)}</button>`).join('')}</div>` : ''}${rateHtml}${saveRecipeHtml}</div>`;
              }).join('') : `
                <div style="text-align:center;padding:56px 16px;color:var(--text-secondary);">
                  <div style="margin-bottom:10px;color:var(--accent-primary);">${svgIcon('spark', 28, 1.8)}</div>
                  <h2 style="font-size:18px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">Bắt đầu với ZEROXAI</h2>
                  <p style="font-size:13.5px;max-width:480px;margin:0 auto;">Trợ lý AI của <b>buitienthanhdev</b>. Tạo dự án và tải tệp vào <b>Tệp dự án</b> để ZEROXAI luôn hiểu ngữ cảnh, hoặc chat lẻ ở ngăn <b>Các cuộc trò chuyện</b>.</p>
                </div>`}

              ${this._sending ? `
                <div class="sx-msg sx-msg-assistant">
                  <div class="sx-thinking-card">
                    <div class="sx-thinking-head">
                      <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                        <span>ZEROXAI đang làm việc</span>
                        <span class="mac-working-dots" aria-label="Đang làm việc"><i></i><i></i><i></i></span>
                      </span>
                      ${this._sendingTarget ? `<button type="button" class="btn btn-secondary btn-sm" data-open-tool="${esc(this._sendingTarget.route)}" style="padding:3px 9px;font-size:11.5px;">${svgIcon('arrow', 12, 2)} Mở ${esc(this._sendingTarget.name)}</button>` : ''}
                    </div>
                    <div class="sx-thinking-steps">
                      ${renderLiveSteps(this._liveSteps.length ? this._liveSteps : [{ label: 'Đang phân tích yêu cầu', status: 'active' }])}
                    </div>
                    <div class="sx-stream-live" id="chatStreamLive" style="display:${this._streamText ? 'block' : 'none'};margin-top:10px;">${this._streamText ? renderMarkdown(this._streamText) + '<span class="sx-stream-caret">▍</span>' : ''}</div>
                  </div>
                </div>` : ''}
              ${bgRunning ? `
                <div class="sx-msg sx-msg-assistant">
                  <div class="sx-thinking-card">
                    <div class="sx-thinking-head">
                      <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:13px;">
                        <span>ZEROXAI vẫn đang xử lý tin nhắn này</span>
                        <span class="mac-working-dots" aria-label="Đang làm việc"><i></i><i></i><i></i></span>
                      </span>
                      <button type="button" class="btn btn-secondary btn-sm" id="chatBgStop" style="padding:3px 9px;font-size:11.5px;">■ Dừng</button>
                    </div>
                    <div class="sx-thinking-steps">
                      ${this._bg?.id === active?.id && this._bg.steps.length ? renderLiveSteps(this._bg.steps) : ''}
                      <div class="sx-tstep"><span class="sx-tstep-dot"></span><span>Câu trả lời sẽ tự hiện khi xong. Có thể đóng trang, kết quả không mất.</span></div>
                    </div>
                    ${this._bg?.id === active?.id && this._bg.text ? `<div class="sx-stream-live" style="margin-top:10px;">${renderMarkdown(this._bg.text)}<span class="sx-stream-caret">▍</span></div>` : ''}
                  </div>
                </div>` : ''}
            </div>
          </div>

          <div class="sx-chat-compose-wrap">
            <form class="sx-composer" id="chatComposer">
              <textarea id="chatInput" aria-label="Nhắn cho ZEROXAI" placeholder="${activeProject ? `Nhắn cho ZEROXAI trong dự án ${esc(activeProject.name)}…` : 'Nhắn cho ZEROXAI…'}" rows="2" ${this._sending || bgRunning ? 'disabled' : ''}></textarea>
              <div class="sx-composer-attachments" id="chatAttachList"></div>
              <div class="sx-voice-bar" id="chatVoiceBar" style="display:${(this._voice?.state || 'idle') !== 'idle' || this._voice?.handsFree ? 'flex' : 'none'};">
                <span class="sx-voice-dot"></span>
                <span id="chatVoiceStatus">${esc(VOICE_LABELS[this._voice?.state || 'idle'] || (this._voice?.handsFree ? '🎧 Rảnh tay đang bật' : ''))}</span>
                <select id="chatVoiceStt" class="sx-composer-select" title="Công cụ nghe và chép lời">
                  ${[['tinyasr', '👂 Nghe: TinyASR'], ['whisper', '👂 Nghe: Whisper']].map(([k, l]) => `<option value="${k}" ${(this._voice?.stt || localStorage.getItem(STT_KEY) || 'tinyasr') === k ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
                <select id="chatVoiceTts" class="sx-composer-select" title="Cách đọc câu trả lời">
                  ${[['voxcpm', '🔊 Giọng AI (VoxCPM)'], ['browser', '⚡ Giọng máy (nhanh)'], ['off', '🔇 Không đọc']].map(([k, l]) => `<option value="${k}" ${(this._voice?.tts || localStorage.getItem('zx_voice_tts') || 'voxcpm') === k ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-secondary btn-sm" id="chatVoiceStop" style="padding:3px 9px;font-size:11.5px;">■ Tắt giọng nói</button>
              </div>
              <div class="sx-composer-bar">
                <div class="sx-composer-tools">
                  <input type="file" id="chatFileInput" multiple hidden />
                  <button type="button" class="mac-icon-btn" id="chatAttachBtn" title="Đính kèm tệp">${svgIcon('paperclip', 16, 1.9)}</button>
                  ${VoiceMode.supported() ? `
                  <button type="button" class="mac-icon-btn sx-mic-btn ${this._voice?.state === 'listening' ? 'is-live' : ''}" id="chatMicBtn" title="Nói với ZEROXAI — nói xong ngừng một nhịp là tự gửi (Whisper nghe, VoxCPM đọc trả lời)">${svgIcon('whisper', 16, 1.9)}</button>
                  <button type="button" class="btn btn-secondary btn-sm sx-handsfree-btn ${this._voice?.handsFree ? 'is-on' : ''}" id="chatHandsFreeBtn" title="Rảnh tay: trò chuyện bằng giọng nói liên tục, bấm lần nữa để tắt" style="padding:4px 9px;font-size:11.5px;">🎧 Rảnh tay</button>` : ''}
                  <button type="button" class="btn btn-secondary btn-sm" id="chatSwarmModeBtn" title="Bật để giao mục tiêu cho cả đội Multi-Agent (Canvas · Browser · Code)" style="padding:4px 9px;font-size:11.5px;${this._swarmMode ? 'border-color:var(--accent-primary);color:var(--accent-primary);background:var(--accent-tint);' : ''}">
                    ⚡ Chế độ Đội Agent
                  </button>
                  <select id="chatExpertSel" class="sx-composer-select" title="Chuyên gia đảm nhận câu trả lời (Tự động = ZEROXAI tự chọn theo câu hỏi)">
                    <option value="">🧭 Chuyên gia: Tự động</option>
                    ${(workspaceStore.experts || []).map((x) => `<option value="${esc(x.slug)}" ${x.slug === this._expert ? 'selected' : ''}>${esc(x.emoji)} ${esc(x.name_vi)}</option>`).join('')}
                  </select>
                  <select id="chatRecipeSel" class="sx-composer-select" title="Chạy một quy trình nhiều bước (nối các Studio) cho lần gửi này">
                    <option value="">🧩 Quy trình: Không</option>
                    ${(() => {
                      const rc = workspaceStore.recipes || { builtin: [], saved: [] };
                      const opt = (r) => `<option value="${esc(r.slug)}" ${r.slug === this._recipe ? 'selected' : ''}>${esc(r.emoji)} ${esc(r.name)}</option>`;
                      return `<optgroup label="Có sẵn">${rc.builtin.map(opt).join('')}</optgroup>${rc.saved.length ? `<optgroup label="Của tôi">${rc.saved.map(opt).join('')}</optgroup>` : ''}`;
                    })()}
                  </select>
                </div>
                ${this._sending
                  ? `<button type="button" class="sx-stop-btn" id="chatStopBtn" title="Dừng tạo phản hồi">■ Dừng</button>`
                  : `<button type="submit" class="sx-send-btn" title="Gửi">${svgIcon('arrowUp', 16, 2.2)}</button>`}
              </div>
            </form>
          </div>
        </section>

        ${this._swarmOpen
          ? `<aside class="sw-split-col" id="chatSwarmMount" aria-label="Không gian làm việc Multi-Agent"></aside>`
          : `<aside class="ag-stage-col" id="agStageMount" aria-label="Cửa sổ AI con trực tiếp"></aside>`}
      </div>
    `;

    if (this._swarmOpen) {
      if (!this._swarm) this._swarm = new SwarmWorkspace({ compact: true });
      const swMount = containerEl.querySelector('#chatSwarmMount');
      if (swMount) {
        this._swarm.hostEl = swMount;
        if (!this._swarm.run && !this._swarm.runs.length) this._swarm.loadRuns();
        else this._swarm.render();
      }
    } else {
      agentStage.attach(containerEl.querySelector('#agStageMount'));
    }
    containerEl.querySelector('#btnToggleSwarmSplit')?.addEventListener('click', () => {
      this._swarmOpen = !this._swarmOpen;
      this._draw(containerEl);
    });
    containerEl.querySelector('#chatSwarmModeBtn')?.addEventListener('click', () => {
      this._swarmMode = !this._swarmMode;
      if (this._swarmMode) this._swarmOpen = true;
      this._draw(containerEl);
    });
    containerEl.querySelector('#btnOpenBrainStudio')?.addEventListener('click', () => {
      brainStudioModal.open('memory');
    });
    containerEl.querySelector('#btnToggleLiveStage')?.addEventListener('click', () => {
      agentStage.setEnabled(!agentStage.enabled);
      this._draw(containerEl);
    });

    // ── Bind sidebar 2-section events ──
    containerEl.querySelector('#btnNewStandaloneConv')?.addEventListener('click', async () => {
      const c = await workspaceStore.createConversation({ project_id: null });
      this._activeId = c.id;
      this._draw(containerEl);
    });

    containerEl.querySelector('#btnQuickNewProject')?.addEventListener('click', async () => {
      const name = window.prompt('Nhập tên dự án mới:');
      if (!name || !name.trim()) return;
      const proj = await workspaceStore.createProject({ name: name.trim() });
      this._expandedFileFolders.add(proj.id);
      globalStore.setActiveProject(proj.id);
      eventBus.emit('toast:show', { message: `Đã tạo dự án "${proj.name}"`, type: 'success' });
      this._draw(containerEl);
    });

    containerEl.querySelectorAll('[data-toggle-proj]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const pid = row.dataset.toggleProj;
        if (this._collapsedProjects.has(pid)) this._collapsedProjects.delete(pid);
        else this._collapsedProjects.add(pid);
        this._draw(containerEl);
      });
    });

    containerEl.querySelectorAll('[data-new-proj-chat]').forEach((b) => {
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        const pid = b.dataset.newProjChat;
        const proj = projects.find((x) => x.id === pid);
        const c = await workspaceStore.createConversation({ title: `Chat · ${proj?.name || 'Dự án'}`, project_id: pid });
        this._collapsedProjects.delete(pid);
        this._activeId = c.id;
        this._draw(containerEl);
      });
    });

    containerEl.querySelectorAll('[data-toggle-pfiles]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const pid = el.dataset.togglePfiles;
        if (this._expandedFileFolders.has(pid)) this._expandedFileFolders.delete(pid);
        else this._expandedFileFolders.add(pid);
        this._draw(containerEl);
      });
    });

    const projUploadInput = containerEl.querySelector('#projFolderUploadInput');
    let uploadTargetProjId = null;
    containerEl.querySelectorAll('[data-upload-pfile]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        uploadTargetProjId = b.dataset.uploadPfile;
        projUploadInput?.click();
      });
    });
    projUploadInput?.addEventListener('change', async () => {
      if (!uploadTargetProjId) return;
      for (const f of Array.from(projUploadInput.files || [])) {
        try {
          await workspaceStore.uploadFile(f, { project_id: uploadTargetProjId, source: 'Project Folder' });
          this._expandedFileFolders.add(uploadTargetProjId);
          eventBus.emit('toast:show', { message: `Đã thêm tệp "${f.name}" vào thư mục dự án`, type: 'success' });
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
        }
      }
      projUploadInput.value = '';
    });

    containerEl.querySelectorAll('[data-inspect-pfile]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const f = files.find((x) => x.id === el.dataset.inspectPfile);
        if (f) {
          globalStore.setInspectorContext({ type: 'file', file: f });
          globalStore.toggleInspector(true);
        }
      });
    });
    containerEl.querySelectorAll('[data-del-pfile]').forEach((b) => {
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        await workspaceStore.deleteFile(b.dataset.delPfile);
        eventBus.emit('toast:show', { message: 'Đã xóa tệp khỏi dự án', type: 'info' });
      });
    });

    const searchInput = containerEl.querySelector('#chatSearchInput');
    searchInput?.addEventListener('input', () => {
      this._search = searchInput.value;
      const pos = searchInput.selectionStart;
      this._draw(containerEl);
      const next = containerEl.querySelector('#chatSearchInput');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });

    containerEl.querySelectorAll('.sx-conv-item').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        this._activeId = el.dataset.convId;
        this._movingConvId = null;
        this._draw(containerEl);
      });
    });

    // Khai trừ chat khỏi dự án
    containerEl.querySelectorAll('[data-eject-conv]').forEach((b) => {
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        await workspaceStore.updateConversation(b.dataset.ejectConv, { project_id: null });
        eventBus.emit('toast:show', { message: 'Đã khai trừ chat khỏi dự án — ZEROXAI ngừng tham chiếu tệp dự án', type: 'info' });
      });
    });

    // Đưa chat lẻ vào dự án
    containerEl.querySelectorAll('[data-move-conv]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this._movingConvId = this._movingConvId === b.dataset.moveConv ? null : b.dataset.moveConv;
        this._draw(containerEl);
      });
    });
    containerEl.querySelectorAll('[data-move-select]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const pid = sel.value;
        if (!pid) return;
        const proj = projects.find((x) => x.id === pid);
        await workspaceStore.updateConversation(sel.dataset.moveSelect, { project_id: pid });
        this._movingConvId = null;
        this._collapsedProjects.delete(pid);
        eventBus.emit('toast:show', { message: `Đã đưa chat vào dự án "${proj?.name || ''}" — ZEROXAI đã nhận ngữ cảnh & tệp dự án`, type: 'success' });
      });
    });
    containerEl.querySelector('[data-move-cancel]')?.addEventListener('click', () => {
      this._movingConvId = null;
      this._draw(containerEl);
    });

    containerEl.querySelectorAll('[data-rename-conv]').forEach((b) => {
      b.addEventListener('click', async () => {
        const c = allConvs.find((x) => x.id === b.dataset.renameConv);
        if (!c) return;
        const nextTitle = window.prompt('Đổi tên cuộc trò chuyện:', c.title);
        if (nextTitle && nextTitle.trim()) await workspaceStore.updateConversation(c.id, { title: nextTitle.trim() });
      });
    });
    containerEl.querySelectorAll('[data-del-conv]').forEach((b) => {
      b.addEventListener('click', async () => {
        await workspaceStore.deleteConversation(b.dataset.delConv);
        if (this._activeId === b.dataset.delConv) this._activeId = workspaceStore.conversations[0]?.id || null;
        this._draw(containerEl);
      });
    });

    containerEl.querySelector('#chatListToggle')?.addEventListener('click', () => {
      containerEl.querySelector('#chatListCol')?.classList.toggle('open-mobile');
    });

    containerEl.querySelector('#chatProjBind')?.addEventListener('change', async (e) => {
      if (!active) return;
      const pid = e.target.value || null;
      await workspaceStore.updateConversation(active.id, { project_id: pid });
      if (pid) {
        const proj = projects.find((x) => x.id === pid);
        eventBus.emit('toast:show', { message: `Đã đưa vào dự án "${proj?.name || ''}" — ZEROXAI sẽ tham chiếu tệp dự án`, type: 'success' });
      } else {
        eventBus.emit('toast:show', { message: 'Đã khai trừ khỏi dự án — ZEROXAI ngừng tham chiếu tệp dự án', type: 'info' });
      }
    });

    containerEl.querySelectorAll('[data-open-tool]').forEach((b) => {
      b.addEventListener('click', () => router.navigate(b.dataset.openTool));
    });
    containerEl.querySelectorAll('[data-rate-msg]').forEach((b) => {
      b.addEventListener('click', async () => {
        const rating = Number(b.dataset.rating);
        const note = rating < 0 ? (window.prompt('Câu trả lời chưa tốt ở đâu? AI sẽ ghi nhớ để lần sau làm đúng hơn.') || '') : '';
        try {
          const r = await fetch('/api/brain/feedback', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ experience_id: b.dataset.rateMsg, rating, note }),
          });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
          b.parentElement.querySelectorAll('button').forEach((x) => { x.style.background = ''; });
          b.style.background = 'var(--bg-surface-secondary)';
          eventBus.emit('toast:show', { message: rating > 0 ? 'Đã ghi nhận 👍' : 'Đã ghi nhận — AI đang rút kinh nghiệm', type: 'success' });
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
        }
      });
    });

    const fileInput = containerEl.querySelector('#chatFileInput');
    const attachList = containerEl.querySelector('#chatAttachList');
    const composerForm = containerEl.querySelector('#chatComposer');
    const paintAttachments = () => {
      if (!attachList) return;
      attachList.innerHTML = this._attachments.map((f, idx) => `
        <span class="sx-attach-chip">
          ${svgIcon('file', 12, 2)}
          <span>${esc(f.name)}</span>
          <button type="button" data-rm-chat-att="${idx}" aria-label="Xóa tệp ${esc(f.name)}" title="Xóa tệp khỏi khung chat" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;opacity:0.75;">×</button>
        </span>
      `).join('');
      attachList.querySelectorAll('[data-rm-chat-att]').forEach((b) => {
        b.onclick = () => {
          this._attachments.splice(Number(b.dataset.rmChatAtt), 1);
          paintAttachments();
        };
      });
    };
    const addChatFiles = (fileList) => {
      Array.from(fileList || []).forEach((f) => {
        if (this._attachments.length < 8) this._attachments.push(f);
      });
      paintAttachments();
    };
    paintAttachments();

    containerEl.querySelector('#chatAttachBtn')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', () => {
      addChatFiles(fileInput.files);
      fileInput.value = '';
    });
    composerForm?.addEventListener('dragover', (e) => { e.preventDefault(); composerForm.classList.add('drag-over'); });
    composerForm?.addEventListener('dragleave', () => composerForm.classList.remove('drag-over'));
    composerForm?.addEventListener('drop', (e) => {
      e.preventDefault();
      composerForm.classList.remove('drag-over');
      addChatFiles(e.dataTransfer?.files);
    });

    const input = containerEl.querySelector('#chatInput');
    input?.addEventListener('paste', (e) => {
      const items = Array.from(e.clipboardData?.files || []);
      if (items.length) addChatFiles(items);
    });
    const submit = async () => {
      const recipeObj = this._recipe ? [...(workspaceStore.recipes?.builtin || []), ...(workspaceStore.recipes?.saved || [])].find((r) => r.slug === this._recipe) : null;
      const content = (input?.value || '').trim() || (recipeObj && this._attachments.length ? `Chạy quy trình: ${recipeObj.name}` : '');
      if (!content && !this._attachments.length) return;
      if (this._swarmMode && content) {
        if (input) input.value = '';
        this._swarmOpen = true;
        if (!this._swarm) this._swarm = new SwarmWorkspace({ compact: true });
        this._draw(containerEl);
        await this._swarm.startRun({ goal: content, projectId: active?.project_id || null });
        return;
      }
      const toUpload = this._attachments.splice(0, this._attachments.length);
      paintAttachments();
      const uploaded = [];
      for (const f of toUpload) {
        if (workspaceStore.isServerBacked()) {
          try {
            const it = await workspaceStore.uploadFile(f, { project_id: active?.project_id || null, source: 'AI Chat' });
            uploaded.push({ id: it.id, name: it.name, url: it.url, kind: it.kind });
          } catch { uploaded.push({ name: f.name, kind: 'file' }); }
        } else {
          uploaded.push({ name: f.name, kind: 'file' });
        }
      }
      await this._dispatchMessage(containerEl, content, uploaded);
    };

    containerEl.querySelector('#chatStopBtn')?.addEventListener('click', () => {
      this._abortCtrl?.abort();
      // ngắt kết nối không còn dừng máy chủ (lượt chạy tiếp tục nền) nên phải báo huỷ thật
      if (this._activeId) workspaceStore.cancelRun(this._activeId);
    });
    containerEl.querySelector('#chatBgStop')?.addEventListener('click', async () => {
      await workspaceStore.cancelRun(this._activeId);
      eventBus.emit('toast:show', { message: 'Đã yêu cầu dừng, ZEROXAI sẽ dừng sau bước đang chạy', type: 'info' });
    });
    if (bgRunning && !this._bgPoll) {
      const pollBg = async () => {
        const convId = this._activeId;
        const pr = await workspaceStore.getRunProgress(convId);
        if (pr?.running) {  // phát lại toàn bộ sự kiện đã có: thấy đúng AI đang làm bước nào, đã viết tới đâu
          const off = Date.now() / 1000 - (pr.now || Date.now() / 1000);
          const st = { steps: [], text: '' };
          (pr.events || []).forEach(([ev, data, ts]) => reduceLive(st, ev, data, ts + off));
          this._bg = { id: convId, steps: st.steps, text: pr.text || '' };
          if (router.currentModule?.id === 'chat' && this._container) this._draw(this._container);
          return;
        }
        await workspaceStore.refreshConversations();
        if (!(workspaceStore.runningIds || []).includes(convId)) {
          clearInterval(this._bgPoll);
          this._bgPoll = null;
          this._bg = null;
          await workspaceStore.loadAll().catch(() => {});
        }
      };
      this._bgPoll = setInterval(pollBg, 2500);
      pollBg();
    }
    if (!this._tick) {  // đồng hồ đếm giây ở bước đang chạy
      this._tick = setInterval(() => {
        const now = Date.now() / 1000;
        document.querySelectorAll('.sx-tstep-time[data-since]').forEach((el) => {
          const sec = Math.max(0, Math.round(now - Number(el.dataset.since)));
          el.textContent = sec >= 60 ? `${Math.floor(sec / 60)}p${String(sec % 60).padStart(2, '0')}` : `${sec}s`;
        });
      }, 1000);
    }
    containerEl.querySelector('#chatMicBtn')?.addEventListener('click', () => this._ensureVoice(containerEl).toggleMic());
    containerEl.querySelector('#chatHandsFreeBtn')?.addEventListener('click', () => this._ensureVoice(containerEl).toggleHandsFree());
    containerEl.querySelector('#chatVoiceStop')?.addEventListener('click', () => this._voice?.stop());
    containerEl.querySelector('#chatVoiceStt')?.addEventListener('change', (e) => this._ensureVoice(containerEl).setStt(e.target.value));
    containerEl.querySelector('#chatVoiceTts')?.addEventListener('change', (e) => this._ensureVoice(containerEl).setTts(e.target.value));
    containerEl.querySelector('#chatExpertSel')?.addEventListener('change', (e) => { this._expert = e.target.value; });
    containerEl.querySelector('#chatRecipeSel')?.addEventListener('change', (e) => {
      this._recipe = e.target.value;
      const r = [...(workspaceStore.recipes?.builtin || []), ...(workspaceStore.recipes?.saved || [])].find((x) => x.slug === this._recipe);
      if (input) input.placeholder = r ? `${r.emoji} ${r.hint || r.description}` : 'Nhắn cho ZEROXAI…';
    });
    if (!workspaceStore.recipes) workspaceStore.loadRecipes().then(() => { if (router.currentModule?.id === 'chat') this._draw(containerEl); });
    containerEl.querySelectorAll('[data-approve]').forEach((b) => {
      b.addEventListener('click', async () => {
        containerEl.querySelectorAll(`[data-approve="${b.dataset.approve}"]`).forEach((x) => { x.disabled = true; });
        try {
          await workspaceStore.decideApproval(this._activeId, b.dataset.approve, b.dataset.ok === '1');
          this._draw(containerEl);
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
          this._draw(containerEl);
        }
      });
    });
    containerEl.querySelectorAll('[data-save-recipe]').forEach((b) => {
      b.addEventListener('click', async () => {
        const name = window.prompt('Đặt tên cho quy trình (vd: Biên bản họp giao ban):');
        if (name === null) return;
        try {
          const r = await workspaceStore.saveRecipe(this._activeId, b.dataset.saveRecipe, name);
          eventBus.emit('toast:show', { message: `Đã lưu quy trình "${r.name}" — chọn ở ô 🧩 Quy trình để chạy lại`, type: 'success' });
          this._draw(containerEl);
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
        }
      });
    });
    if (!workspaceStore.experts) workspaceStore.loadExperts().then(() => { if (router.currentModule?.id === 'chat') this._draw(containerEl); });
    containerEl.querySelector('#chatComposer')?.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
    });

    const stream = containerEl.querySelector('#chatStream');
    if (stream) stream.scrollTop = stream.scrollHeight;

    // Start polling any live background jobs in the active conversation
    if (active?.messages?.length) {
      active.messages.forEach((m) => {
        if (m.live_job) this._ensureLiveJobPoll(containerEl, m.live_job);
      });
    }
  },

  unmount(containerEl) {
    document.body.classList.remove('route-chat');
    this._voice?.stop();
    this._voice = null;
    this._container = null;
    if (this._unsub) this._unsub();
    this._unsub = null;
    Object.values(this._liveJobTimers).forEach(clearInterval);
    this._liveJobTimers = {};
    if (this._bgPoll) clearInterval(this._bgPoll);
    this._bgPoll = null;
    this._bg = null;
    if (this._tick) clearInterval(this._tick);
    this._tick = null;
    if (this._swarm) {
      this._swarm.unmount();
      this._swarm = null;
    }
    if (containerEl) containerEl.innerHTML = '';
  },
};
