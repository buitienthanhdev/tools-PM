/* ============================================================
   SONXIT — Finder-Inspired Files & Assets Management (route "/files")
   List & Grid views, category filtering, search, upload, preview & Inspector.
   ============================================================ */

import { workspaceStore } from '../../stores/workspaceStore.js';
import { globalStore } from '../../stores/globalStore.js';
import { eventBus } from '../../stores/eventBus.js';
import { svgIcon } from '../../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtSize(b) {
  if (!b) return '0 B';
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1048576).toFixed(1)} MB`;
}

function fmtDate(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function fileExt(name) {
  const m = String(name || '').match(/\.([a-z0-9]{1,5})$/i);
  return m ? m[1].toUpperCase() : '';
}

function thumbBadgeMeta(f) {
  const ext = fileExt(f.name);
  if (f.kind === 'audio') return { cls: 't-audio', icon: 'music', ext: ext || 'AUD' };
  if (f.kind === 'video') return { cls: 't-video', icon: 'video', ext: ext || 'VID' };
  if (ext === 'PDF') return { cls: 't-pdf', icon: 'file', ext: 'PDF' };
  if (['DOC', 'DOCX'].includes(ext)) return { cls: 't-doc', icon: 'file', ext };
  if (['XLS', 'XLSX', 'CSV'].includes(ext)) return { cls: 't-sheet', icon: 'grid', ext };
  return { cls: '', icon: 'file', ext: ext || 'FILE' };
}

function renderMiniThumb(f) {
  if (f.kind === 'image' && f.url) {
    return `<span class="sx-mini-thumb"><img src="${esc(f.url)}" alt="${esc(f.name)}" loading="lazy" /></span>`;
  }
  if (f.kind === 'video' && f.url) {
    return `<span class="sx-mini-thumb t-video"><video src="${esc(f.url)}#t=0.5" muted playsinline preload="metadata"></video><span class="sx-thumb-play">${svgIcon('video', 14, 2)}</span></span>`;
  }
  const m = thumbBadgeMeta(f);
  return `<span class="sx-mini-thumb ${m.cls}">${svgIcon(m.icon, 15, 1.9)}<span class="sx-thumb-ext">${esc(m.ext)}</span></span>`;
}

function renderGridThumb(f) {
  if (f.kind === 'image' && f.url) {
    return `<img src="${esc(f.url)}" alt="${esc(f.name)}" loading="lazy" />`;
  }
  if (f.kind === 'video' && f.url) {
    return `<video src="${esc(f.url)}#t=0.5" muted playsinline preload="metadata"></video><span class="sx-thumb-play">${svgIcon('video', 24, 1.8)}</span>`;
  }
  const m = thumbBadgeMeta(f);
  return `<div class="sx-mini-thumb ${m.cls}" style="width:58px;height:58px;border-radius:14px;">${svgIcon(m.icon, 24, 1.8)}<span class="sx-thumb-ext" style="font-size:10px;margin-top:4px;">${esc(m.ext)}</span></div>`;
}

export const filesModule = {
  id: 'files',
  name: 'Files & Assets',
  route: '/files',
  icon: '📁',
  category: 'Workspace',
  description: 'Quản lý tệp tải lên, tài liệu và tài nguyên tạo bởi AI theo phong cách Finder',
  status: 'active',

  _view: 'list',
  _kind: 'all',
  _query: '',
  _unsub: null,

  async render(containerEl) {
    this.unmount(containerEl);
    if (!workspaceStore.loaded) await workspaceStore.loadAll();
    this._unsub = eventBus.on('workspace:updated', () => this._draw(containerEl));
    this._draw(containerEl);
  },

  _draw(containerEl) {
    const q = this._query.trim().toLowerCase();
    const files = workspaceStore.files.filter((f) => {
      if (this._kind !== 'all' && f.kind !== this._kind) return false;
      if (q && !(f.name || '').toLowerCase().includes(q)) return false;
      return true;
    });

    const kinds = [
      { id: 'all', label: 'Tất cả' },
      { id: 'image', label: 'Hình ảnh' },
      { id: 'document', label: 'Tài liệu' },
      { id: 'audio', label: 'Âm thanh' },
      { id: 'video', label: 'Video' },
    ];

    containerEl.innerHTML = `
      <div class="sx-page-header">
        <div>
          <h1>Files & Assets</h1>
          <p>Quản lý tệp tải lên và tài nguyên dùng chung giữa các dự án và công cụ AI.</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="file" id="finderUploadInput" multiple hidden />
          <button type="button" class="btn btn-primary btn-sm" id="btnFinderUpload">
            ${svgIcon('upload', 15, 2)} Tải tệp lên
          </button>
        </div>
      </div>

      <div class="sx-toolbar">
        <div class="sx-toolbar-group">
          <div class="sx-seg">
            ${kinds.map((k) => `<button type="button" data-kind="${k.id}" class="${this._kind === k.id ? 'active' : ''}">${k.label}</button>`).join('')}
          </div>
        </div>
        <div class="sx-toolbar-group">
          <input type="search" class="mac-sidebar-search" id="finderSearch" placeholder="Tìm tên tệp…" value="${esc(this._query)}" style="width:200px;padding-left:10px;" />
          <div class="sx-seg">
            <button type="button" data-view="list" class="${this._view === 'list' ? 'active' : ''}" title="Danh sách">${svgIcon('list', 14, 2)}</button>
            <button type="button" data-view="grid" class="${this._view === 'grid' ? 'active' : ''}" title="Lưới">${svgIcon('grid', 14, 2)}</button>
          </div>
        </div>
      </div>

      ${!workspaceStore.isServerBacked() ? `
        <div class="sx-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <span style="font-size:13px;color:var(--text-secondary);">Đăng nhập tài khoản SONXIT để tải lên, lưu trữ và đồng bộ tệp trên máy chủ.</span>
          <a class="btn btn-primary btn-sm" href="/login" data-link>Đăng nhập</a>
        </div>` : ''}

      ${files.length ? (this._view === 'list' ? `
        <div style="overflow-x:auto;">
          <table class="sx-files-table">
            <thead>
              <tr>
                <th>Tên tệp</th>
                <th>Loại</th>
                <th>Kích thước</th>
                <th>Nguồn</th>
                <th>Cập nhật</th>
                <th style="text-align:right;">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${files.map((f) => `
                <tr data-file-id="${esc(f.id)}">
                  <td style="font-weight:500;">
                    <div class="sx-file-name-cell">
                      ${renderMiniThumb(f)}
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(f.name)}">${esc(f.name)}</span>
                    </div>
                  </td>
                  <td><span class="mac-nav-badge">${esc(f.kind)}</span></td>
                  <td style="color:var(--text-secondary);">${fmtSize(f.size)}</td>
                  <td style="color:var(--text-secondary);">${esc(f.source || 'Upload')}</td>
                  <td style="color:var(--text-secondary);">${fmtDate(f.modified_at)}</td>
                  <td style="text-align:right;white-space:nowrap;">
                    <a class="mac-icon-btn" href="${esc(f.url)}?download=1" download="${esc(f.name)}" title="Tải xuống">${svgIcon('download', 15, 1.9)}</a>
                    <button type="button" class="mac-icon-btn" data-del-file="${esc(f.id)}" title="Xóa tệp">${svgIcon('trash', 15, 1.9)}</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : `
        <div class="sx-files-grid">
          ${files.map((f) => `
            <div class="sx-file-tile" data-file-id="${esc(f.id)}">
              <div class="sx-file-thumb">
                ${renderGridThumb(f)}
              </div>
              <div style="font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(f.name)}">${esc(f.name)}</div>
              <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-muted);">
                <span>${fmtSize(f.size)}</span>
                <span>${esc(f.kind)}</span>
              </div>
            </div>`).join('')}
        </div>`) : `
        <div class="sx-card" style="text-align:center;padding:48px 16px;color:var(--text-muted);">
          <div style="margin-bottom:8px;">${svgIcon('files', 28, 1.6)}</div>
          <div style="font-size:14px;font-weight:500;color:var(--text-primary);margin-bottom:4px;">Chưa có tệp nào</div>
          <div style="font-size:13px;">Tải tệp lên bằng nút "Tải tệp lên" hoặc đính kèm trong AI Assistant.</div>
        </div>`}
    `;

    const uploadInput = containerEl.querySelector('#finderUploadInput');
    containerEl.querySelector('#btnFinderUpload')?.addEventListener('click', () => uploadInput?.click());
    uploadInput?.addEventListener('change', async () => {
      for (const f of Array.from(uploadInput.files || [])) {
        try {
          await workspaceStore.uploadFile(f, { project_id: globalStore.getState().activeProjectId, source: 'Finder' });
          globalStore.addNotification({ title: `Đã tải lên ${f.name}`, body: fmtSize(f.size), route: '/files' });
        } catch (err) {
          eventBus.emit('toast:show', { message: err.message, type: 'error' });
        }
      }
      uploadInput.value = '';
    });

    containerEl.querySelectorAll('[data-kind]').forEach((b) => {
      b.onclick = () => { this._kind = b.dataset.kind; this._draw(containerEl); };
    });
    containerEl.querySelectorAll('[data-view]').forEach((b) => {
      b.onclick = () => { this._view = b.dataset.view; this._draw(containerEl); };
    });
    const search = containerEl.querySelector('#finderSearch');
    search?.addEventListener('input', () => {
      this._query = search.value;
      const pos = search.selectionStart;
      this._draw(containerEl);
      const next = containerEl.querySelector('#finderSearch');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });

    containerEl.querySelectorAll('[data-file-id]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button, a')) return;
        const file = workspaceStore.files.find((x) => x.id === el.dataset.fileId);
        if (file) {
          globalStore.setInspectorContext({ type: 'file', file });
          globalStore.toggleInspector(true);
        }
      });
    });

    containerEl.querySelectorAll('[data-del-file]').forEach((b) => {
      b.addEventListener('click', async () => {
        await workspaceStore.deleteFile(b.dataset.delFile);
        eventBus.emit('toast:show', { message: 'Đã xóa tệp', type: 'info' });
      });
    });
  },

  unmount(containerEl) {
    if (this._unsub) this._unsub();
    this._unsub = null;
    if (containerEl) containerEl.innerHTML = '';
  },
};
