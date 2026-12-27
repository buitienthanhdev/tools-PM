/* ============================================================
   SONXIT — Workspace Store (Conversations, Projects, Files, Capabilities)
   Uses real Flask backend (/api/workspace/*) when logged in,
   and gracefully falls back to localStorage for guest browsing.
   ============================================================ */

import { authStore } from './authStore.js';
import { eventBus } from './eventBus.js';

const LS_CONVS = 'sonxit_guest_conversations';
const LS_PROJS = 'sonxit_guest_projects';

function loadLS(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function saveLS(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch { /* quota */ }
}

// Mã kỳ thủ Đấu trường của trình duyệt này: để "đánh cờ hộ tôi" trong chat dùng đúng ghế của người ra lệnh
function chatHeaders() {
  const h = { 'Content-Type': 'application/json' };
  try {
    const k = JSON.parse(localStorage.getItem('caro.wc.key') || 'null');
    if (typeof k === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(k)) h['X-Arena-Key'] = k;
  } catch { /* chưa vào Đấu trường */ }
  return h;
}

async function req(url, opts = {}) {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

class WorkspaceStore {
  constructor() {
    this.conversations = [];
    this.runningIds = []; // hội thoại có lượt trả lời đang chạy nền trên máy chủ
    this.projects = [];
    this.files = [];
    this.capabilities = [];
    this.ollamaModels = [];
    this.loaded = false;
    this.pendingPrompt = null; // handoff from Home composer -> Chat workspace
  }

  isServerBacked() {
    return authStore.isActive();
  }

  async loadAll() {
    // Always load public capabilities
    try {
      const cap = await req('/api/workspace/capabilities');
      this.capabilities = cap.capabilities || [];
      this.ollamaModels = cap.ollama_models || [];
    } catch {
      this.capabilities = [];
      this.ollamaModels = [];
    }

    if (this.isServerBacked()) {
      try {
        const [c, p, f] = await Promise.all([
          req('/api/workspace/conversations').catch(() => ({ conversations: [] })),
          req('/api/workspace/projects').catch(() => ({ projects: [] })),
          req('/api/workspace/files').catch(() => ({ files: [] })),
        ]);
        this.conversations = c.conversations || [];
        this.runningIds = c.running || [];
        this.projects = p.projects || [];
        this.files = f.files || [];
      } catch {
        this.conversations = [];
        this.projects = [];
        this.files = [];
      }
    } else {
      this.conversations = loadLS(LS_CONVS, []);
      this.projects = loadLS(LS_PROJS, []);
      this.files = [];
    }
    this.loaded = true;
    eventBus.emit('workspace:updated');
  }

  async refreshConversations() {
    if (!this.isServerBacked()) return;
    try {
      const c = await req('/api/workspace/conversations');
      this.conversations = c.conversations || [];
      this.runningIds = c.running || [];
      eventBus.emit('workspace:updated');
    } catch { /* thử lại ở lần sau */ }
  }

  async getRunProgress(convId) {
    if (!this.isServerBacked() || !convId) return null;
    try {
      return await req(`/api/workspace/conversations/${encodeURIComponent(convId)}/progress`);
    } catch { return null; }
  }

  async cancelRun(convId) {
    if (!this.isServerBacked() || !convId) return;
    try {
      await req(`/api/workspace/conversations/${encodeURIComponent(convId)}/cancel`, { method: 'POST' });
    } catch { /* không chặn giao diện */ }
  }

  async createConversation({ title = 'Cuộc trò chuyện mới', project_id = null } = {}) {
    if (this.isServerBacked()) {
      const d = await req('/api/workspace/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, project_id }),
      });
      this.conversations.unshift(d.conversation);
      eventBus.emit('workspace:updated');
      return d.conversation;
    }
    const now = Date.now();
    const conv = {
      id: 'local_' + now.toString(36),
      title,
      project_id,
      pinned: false,
      created_at: now,
      updated_at: now,
      messages: [],
    };
    this.conversations.unshift(conv);
    saveLS(LS_CONVS, this.conversations);
    eventBus.emit('workspace:updated');
    return conv;
  }

  async updateConversation(id, patch) {
    if (this.isServerBacked()) {
      const d = await req(`/api/workspace/conversations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      this.conversations = this.conversations.map((c) => (c.id === id ? d.conversation : c));
      eventBus.emit('workspace:updated');
      return d.conversation;
    }
    this.conversations = this.conversations.map((c) => (c.id === id ? { ...c, ...patch, updated_at: Date.now() } : c));
    saveLS(LS_CONVS, this.conversations);
    eventBus.emit('workspace:updated');
    return this.conversations.find((c) => c.id === id);
  }

  async deleteConversation(id) {
    if (this.isServerBacked()) {
      await req(`/api/workspace/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    }
    this.conversations = this.conversations.filter((c) => c.id !== id);
    if (!this.isServerBacked()) saveLS(LS_CONVS, this.conversations);
    eventBus.emit('workspace:updated');
  }

  async loadExperts() {
    if (this.experts) return this.experts;
    try {
      this.experts = (await req('/api/workspace/experts')).experts || [];
    } catch { this.experts = []; }
    return this.experts;
  }

  async loadRecipes(force = false) {
    if (this.recipes && !force) return this.recipes;
    try {
      const d = await req('/api/workspace/recipes');
      this.recipes = { builtin: d.builtin || [], saved: d.saved || [] };
    } catch { this.recipes = { builtin: [], saved: [] }; }
    return this.recipes;
  }

  async saveRecipe(convId, messageId, name) {
    const d = await req('/api/workspace/recipes', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conv_id: convId, message_id: messageId, name }),
    });
    await this.loadRecipes(true);
    return d.recipe;
  }

  async decideApproval(convId, apId, approve) {
    const d = await req(`/api/workspace/approvals/${encodeURIComponent(apId)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conv_id: convId, approve }),
    });
    if (d.conversation) {
      this.conversations = this.conversations.map((c) => (c.id === convId ? d.conversation : c));
      eventBus.emit('workspace:updated');
    }
    return d;
  }

  async deleteRecipe(slug) {
    await req(`/api/workspace/recipes/${encodeURIComponent(slug)}`, { method: 'DELETE' });
    await this.loadRecipes(true);
  }

  async sendMessageStream(convId, { content, attachments = [], model = null, expert = null, recipe = null, voice = false }, onEvent = () => {}, { signal = null } = {}) {
    if (!this.isServerBacked()) {
      return this.sendMessage(convId, { content, attachments, model, expert, recipe, voice });
    }
    const res = await fetch(`/api/workspace/conversations/${encodeURIComponent(convId)}/stream`, {
      method: 'POST',
      headers: chatHeaders(),
      body: JSON.stringify({ content, attachments, model, expert, recipe, voice }),
      signal: signal || undefined,
    });
    if (!res.ok || !res.body) {
      return this.sendMessage(convId, { content, attachments, model, expert, recipe, voice });
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalPayload = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const block of parts) {
        let ev = 'message';
        let dataStr = '';
        for (const line of block.split('\n')) {
          if (line.startsWith('event:')) ev = line.slice(6).trim();
          else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
        }
        if (!dataStr) continue;
        try {
          const payload = JSON.parse(dataStr);
          if (ev === 'final') {
            finalPayload = payload;
            // báo máy chủ là đã nhận: khỏi đẩy thông báo "đã trả lời xong" vào chuông
            fetch(`/api/workspace/conversations/${encodeURIComponent(convId)}/ack`, { method: 'POST' }).catch(() => {});
            if (payload.conversation) {
              this.conversations = this.conversations.map((c) => (c.id === convId ? payload.conversation : c));
              eventBus.emit('workspace:updated');
            }
          } else if (ev === 'error') {
            throw new Error(payload.error || 'Lỗi xử lý Agent');
          } else {
            onEvent(ev, payload);
          }
        } catch (e) {
          if (ev === 'error') throw e;
        }
      }
    }
    return finalPayload;
  }

  async sendMessage(convId, { content, attachments = [], model = null, expert = null, recipe = null, voice = false }) {
    if (this.isServerBacked()) {
      const d = await req(`/api/workspace/conversations/${encodeURIComponent(convId)}/messages`, {
        method: 'POST',
        headers: chatHeaders(),
        body: JSON.stringify({ content, attachments, model, expert, recipe, voice }),
      });
      this.conversations = this.conversations.map((c) => (c.id === convId ? d.conversation : c));
      eventBus.emit('workspace:updated');
      return d;
    }
    // Guest fallback: honest notice that AI execution requires login
    const conv = this.conversations.find((c) => c.id === convId);
    if (!conv) throw new Error('Không tìm thấy cuộc trò chuyện');
    const now = Date.now();
    const userMsg = { id: 'u_' + now, role: 'user', content, attachments, created_at: now };
    if (!conv.messages.length && content) conv.title = content.slice(0, 60);
    const assistantMsg = {
      id: 'a_' + (now + 1),
      role: 'assistant',
      content: '',
      error: 'Không kết nối được máy chủ AI local. Vui lòng kiểm tra trạng thái máy chủ.',
      suggested_tools: [],
      created_at: now + 1,
    };
    conv.messages.push(userMsg, assistantMsg);
    conv.updated_at = now + 1;
    saveLS(LS_CONVS, this.conversations);
    eventBus.emit('workspace:updated');
    return { user_message: userMsg, assistant_message: assistantMsg, conversation: conv };
  }

  async createProject({ name, description = '', modules = [] }) {
    if (this.isServerBacked()) {
      const d = await req('/api/workspace/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, modules }),
      });
      this.projects.unshift(d.project);
      eventBus.emit('workspace:updated');
      return d.project;
    }
    const now = Date.now();
    const proj = {
      id: 'proj_' + now.toString(36),
      name,
      description,
      status: 'active',
      modules,
      tasks: [],
      created_at: now,
      updated_at: now,
    };
    this.projects.unshift(proj);
    saveLS(LS_PROJS, this.projects);
    eventBus.emit('workspace:updated');
    return proj;
  }

  async updateProject(id, patch) {
    if (this.isServerBacked()) {
      const d = await req(`/api/workspace/projects/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      this.projects = this.projects.map((p) => (p.id === id ? d.project : p));
      eventBus.emit('workspace:updated');
      return d.project;
    }
    this.projects = this.projects.map((p) => (p.id === id ? { ...p, ...patch, updated_at: Date.now() } : p));
    saveLS(LS_PROJS, this.projects);
    eventBus.emit('workspace:updated');
    return this.projects.find((p) => p.id === id);
  }

  async deleteProject(id) {
    if (this.isServerBacked()) {
      await req(`/api/workspace/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
    }
    this.projects = this.projects.filter((p) => p.id !== id);
    if (!this.isServerBacked()) saveLS(LS_PROJS, this.projects);
    eventBus.emit('workspace:updated');
  }

  async aiBreakTasks(id, goal = '') {
    if (this.isServerBacked()) {
      const d = await req(`/api/workspace/projects/${encodeURIComponent(id)}/ai-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal }),
      });
      this.projects = this.projects.map((p) => (p.id === id ? d.project : p));
      eventBus.emit('workspace:updated');
      return d;
    }
    return null;
  }

  async uploadFile(file, { project_id = null, source = 'Upload' } = {}) {
    if (!this.isServerBacked()) {
      throw new Error('Không kết nối được kho lưu trữ tệp máy chủ.');
    }
    const fd = new FormData();
    fd.append('file', file);
    if (project_id) fd.append('project_id', project_id);
    fd.append('source', source);
    const d = await req('/api/workspace/files', { method: 'POST', body: fd });
    this.files.unshift(d.file);
    eventBus.emit('workspace:updated');
    return d.file;
  }

  async updateFile(id, patch) {
    if (!this.isServerBacked()) return null;
    const d = await req(`/api/workspace/files/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    this.files = this.files.map((f) => (f.id === id ? d.file : f));
    eventBus.emit('workspace:updated');
    return d.file;
  }

  async deleteFile(id) {
    if (!this.isServerBacked()) return;
    await req(`/api/workspace/files/${encodeURIComponent(id)}`, { method: 'DELETE' });
    this.files = this.files.filter((f) => f.id !== id);
    eventBus.emit('workspace:updated');
  }
}

export const workspaceStore = new WorkspaceStore();
window.workspaceStore = workspaceStore;
