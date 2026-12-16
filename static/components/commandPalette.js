/* ============================================================
   SONXIT — Global Spotlight Command Palette (Cmd/Ctrl + K)
   Searches Applications, Projects, Conversations, Files & Commands.
   Full keyboard navigation (ArrowUp, ArrowDown, Enter, Escape).
   ============================================================ */

import { moduleRegistry } from '../js/moduleRegistry.js';
import { router } from '../js/router.js';
import { globalStore } from '../stores/globalStore.js';
import { workspaceStore } from '../stores/workspaceStore.js';
import { eventBus } from '../stores/eventBus.js';
import { moduleIcon, svgIcon } from './icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initCommandPalette(containerEl) {
  let isOpen = false;
  let query = '';
  let selectedIdx = 0;
  let items = [];

  containerEl.innerHTML = `
    <div class="mac-cmd-overlay" id="macCmdOverlay" role="dialog" aria-modal="true" aria-label="Spotlight Command Palette">
      <div class="mac-cmd-box">
        <div class="mac-cmd-input-row">
          ${svgIcon('search', 18, 2)}
          <input type="text" class="mac-cmd-input" id="macCmdInput" placeholder="Tìm ứng dụng, dự án, hội thoại, tệp hoặc gõ lệnh…" autocomplete="off" />
          <kbd style="font-size:11px;padding:2px 6px;border-radius:5px;border:1px solid var(--border-primary);color:var(--text-muted);">ESC</kbd>
        </div>
        <div class="mac-cmd-results" id="macCmdResults"></div>
        <div class="mac-cmd-foot">
          <span>↑↓ Di chuyển · Enter Mở</span>
          <span>ZEROXAI Spotlight · buitienthanhdev</span>
        </div>
      </div>
    </div>
  `;

  const overlay = containerEl.querySelector('#macCmdOverlay');
  const input = containerEl.querySelector('#macCmdInput');
  const resultsEl = containerEl.querySelector('#macCmdResults');

  const buildItems = () => {
    const q = query.trim().toLowerCase();
    const list = [];

    // 1. Applications
    const mods = moduleRegistry.getAllModules().filter((m) => !m.hidden);
    mods.forEach((m) => {
      const hay = `${m.name} ${m.category || ''} ${m.description || ''} ${m.route}`.toLowerCase();
      if (!q || hay.includes(q)) {
        list.push({
          group: 'Applications',
          label: m.name,
          meta: m.category || 'Workspace',
          icon: moduleIcon(m, 16, 1.85),
          run: () => router.navigate(m.route),
        });
      }
    });

    // 2. Projects
    workspaceStore.projects.forEach((p) => {
      if (!q || `${p.name} ${p.description || ''}`.toLowerCase().includes(q)) {
        list.push({
          group: 'Projects',
          label: p.name,
          meta: 'Project',
          icon: svgIcon('projects', 16, 1.85),
          run: () => {
            globalStore.setActiveProject(p.id);
            router.navigate('/projects');
          },
        });
      }
    });

    // 3. Conversations
    workspaceStore.conversations.forEach((c) => {
      if (!q || (c.title || '').toLowerCase().includes(q)) {
        list.push({
          group: 'Conversations',
          label: c.title || 'Cuộc trò chuyện',
          meta: `${(c.messages || []).length} tin nhắn`,
          icon: svgIcon('chat', 16, 1.85),
          run: () => {
            sessionStorage.setItem('sonxit_open_conv', c.id);
            router.navigate('/chat');
          },
        });
      }
    });

    // 4. Files
    workspaceStore.files.forEach((f) => {
      if (!q || (f.name || '').toLowerCase().includes(q)) {
        list.push({
          group: 'Files',
          label: f.name,
          meta: f.kind || 'file',
          icon: svgIcon('file', 16, 1.85),
          run: () => {
            globalStore.setInspectorContext({ type: 'file', file: f });
            globalStore.toggleInspector(true);
            router.navigate('/files');
          },
        });
      }
    });

    // 5. Commands
    const cmds = [
      { label: 'Bắt đầu cuộc trò chuyện AI mới', meta: 'Command', icon: svgIcon('plus', 16, 2), run: async () => { await workspaceStore.createConversation({}); router.navigate('/chat'); } },
      { label: 'Mở Cổng AI & Bot (MCP · OpenAPI · /v1 SDK)', meta: 'AI Protocol', icon: svgIcon('ai_hub', 16, 1.85), run: () => router.navigate('/ai-hub') },
      { label: 'Sao chép địa chỉ MCP Server (/mcp)', meta: 'Copy URL', icon: svgIcon('copy', 16, 1.85), run: () => navigator.clipboard?.writeText(`${location.origin}/mcp`).then(() => eventBus.emit('toast:show', { message: `Đã sao chép: ${location.origin}/mcp`, type: 'success' })) },
      { label: 'Sao chép OpenAI SDK Base URL (/v1)', meta: 'Copy URL', icon: svgIcon('copy', 16, 1.85), run: () => navigator.clipboard?.writeText(`${location.origin}/v1`).then(() => eventBus.emit('toast:show', { message: `Đã sao chép: ${location.origin}/v1`, type: 'success' })) },
      { label: 'Mở Agent Studio (Multi-Agent DAG)', meta: 'Workspace', icon: svgIcon('workflow', 16, 1.85), run: () => router.navigate('/agent-studio') },
      { label: 'Tạo dự án mới', meta: 'Command', icon: svgIcon('projects', 16, 1.85), run: () => { router.navigate('/projects'); setTimeout(() => eventBus.emit('projects:open-new'), 60); } },
      { label: 'Chuyển giao diện Sáng / Tối', meta: 'View', icon: svgIcon('sun', 16, 1.85), run: () => globalStore.toggleTheme() },
      { label: 'Ẩn / Hiện Thanh bên (Sidebar)', meta: 'View', icon: svgIcon('sidebar', 16, 1.85), run: () => globalStore.toggleSidebar() },
      { label: 'Ẩn / Hiện Inspector', meta: 'View', icon: svgIcon('inspector', 16, 1.85), run: () => globalStore.toggleInspector() },
    ];
    cmds.forEach((c) => {
      if (!q || c.label.toLowerCase().includes(q)) {
        list.push({ group: 'Commands', ...c });
      }
    });

    if (q) {
      list.push({
        group: 'ZEROXAI',
        label: `Hỏi ZEROXAI: "${query.trim()}"`,
        meta: 'Run AI',
        icon: svgIcon('spark', 16, 1.9),
        run: () => {
          workspaceStore.pendingPrompt = { content: query.trim(), attachments: [] };
          router.navigate('/chat');
        },
      });
    }

    items = list.slice(0, 18);
    if (selectedIdx >= items.length) selectedIdx = 0;
  };

  const renderList = () => {
    buildItems();
    if (!items.length) {
      resultsEl.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">Không tìm thấy kết quả phù hợp.</div>';
      return;
    }
    let html = '';
    let lastGroup = '';
    items.forEach((it, i) => {
      if (it.group !== lastGroup) {
        html += `<div class="mac-cmd-group">${esc(it.group)}</div>`;
        lastGroup = it.group;
      }
      html += `
        <button type="button" class="mac-cmd-row ${i === selectedIdx ? 'selected' : ''}" data-idx="${i}">
          <span style="display:inline-flex;color:var(--text-secondary);">${it.icon}</span>
          <span>${esc(it.label)}</span>
          <small>${esc(it.meta)}</small>
        </button>`;
    });
    resultsEl.innerHTML = html;
    resultsEl.querySelectorAll('.mac-cmd-row').forEach((btn) => {
      btn.addEventListener('click', () => execute(Number(btn.dataset.idx)));
    });
  };

  const open = () => {
    isOpen = true;
    query = '';
    selectedIdx = 0;
    input.value = '';
    overlay.classList.add('open');
    renderList();
    requestAnimationFrame(() => input.focus());
  };

  const close = () => {
    isOpen = false;
    overlay.classList.remove('open');
  };

  const execute = (idx) => {
    const it = items[idx];
    if (!it) return;
    close();
    Promise.resolve(it.run()).catch(() => {});
  };

  input.addEventListener('input', () => {
    query = input.value;
    selectedIdx = 0;
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % Math.max(items.length, 1);
      renderList();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIdx = (selectedIdx - 1 + Math.max(items.length, 1)) % Math.max(items.length, 1);
      renderList();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      execute(selectedIdx);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  eventBus.on('spotlight:open', () => (isOpen ? close() : open()));
}
