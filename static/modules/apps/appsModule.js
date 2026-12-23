/* ============================================================
   SONXIT — Application Launcher (route "/apps")
   Browse, search, filter by category, and favorite all real AI tools.
   ============================================================ */

import { moduleRegistry } from '../../js/moduleRegistry.js';
import { router } from '../../js/router.js';
import { globalStore } from '../../stores/globalStore.js';
import { eventBus } from '../../stores/eventBus.js';
import { moduleIcon, svgIcon } from '../../components/icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const appsModule = {
  id: 'apps',
  name: 'Applications',
  route: '/apps',
  icon: '⊞',
  category: 'Workspace',
  description: 'Khám phá và mở nhanh toàn bộ ứng dụng AI trong hệ sinh thái SONXIT',
  status: 'active',

  _category: 'All',
  _query: '',
  _view: 'grid',
  _unsub: null,

  render(containerEl) {
    this.unmount(containerEl);
    this._unsub = eventBus.on('favorites:changed', () => this._draw(containerEl));
    this._draw(containerEl);
  },

  _draw(containerEl) {
    const allTools = moduleRegistry.getAllModules().filter(
      (m) => !['catalog', 'chat', 'projects', 'files', 'apps', 'login', 'admin'].includes(m.id) && !m.hidden
    );
    // Thứ tự hạng mục theo modules/categories.json; hạng mục trống không hiện
    const order = (moduleRegistry.categories || []).map((c) => c.name);
    const used = Array.from(new Set(allTools.map((m) => m.category || 'AI')));
    used.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    const categories = ['All', 'Favorites', ...used];
    const q = this._query.trim().toLowerCase();

    const filtered = allTools.filter((m) => {
      if (this._category === 'Favorites' && !globalStore.isFavorite(m.id)) return false;
      else if (this._category !== 'All' && this._category !== 'Favorites' && m.category !== this._category) return false;
      if (q && !`${m.name} ${m.category} ${m.description}`.toLowerCase().includes(q)) return false;
      return true;
    });

    // Xếp theo hạng mục; ở tab All chèn tiêu đề từng hạng mục để dễ tìm
    filtered.sort((a, b) => (order.indexOf(a.category) + 1 || 99) - (order.indexOf(b.category) + 1 || 99));
    const showHeads = this._category === 'All' && !q;
    const head = (m, i) => (showHeads && (i === 0 || filtered[i - 1].category !== m.category)
      ? `<h2 class="sx-apps-cat" style="grid-column:1/-1;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--text-muted);margin:${i ? '14px' : '0'} 0 2px;">${esc(m.category)}</h2>` : '');

    containerEl.innerHTML = `
      <div class="sx-page-header">
        <div>
          <h1>Applications</h1>
          <p>${allTools.length} ứng dụng AI chuyên dụng sẵn sàng trong không gian làm việc SONXIT.</p>
        </div>
      </div>

      <div class="sx-toolbar">
        <div class="sx-toolbar-group">
          <div class="sx-seg" style="flex-wrap:wrap;">
            ${categories.map((cat) => `<button type="button" data-cat="${esc(cat)}" class="${this._category === cat ? 'active' : ''}">${esc(cat)}</button>`).join('')}
          </div>
        </div>
        <div class="sx-toolbar-group">
          <input type="search" class="mac-sidebar-search" id="appsSearch" placeholder="Tìm ứng dụng…" value="${esc(this._query)}" style="width:200px;padding-left:10px;" />
          <div class="sx-seg">
            <button type="button" data-view="grid" class="${this._view === 'grid' ? 'active' : ''}" title="Lưới">${svgIcon('grid', 14, 2)}</button>
            <button type="button" data-view="list" class="${this._view === 'list' ? 'active' : ''}" title="Danh sách">${svgIcon('list', 14, 2)}</button>
          </div>
        </div>
      </div>

      ${this._view === 'grid' ? `
        <div class="sx-apps-grid">
          ${filtered.map((m, i) => {
            const fav = globalStore.isFavorite(m.id);
            return `${head(m, i)}
              <article class="sx-app-card">
                <div class="sx-app-card-top">
                  <span class="sx-app-icon">${moduleIcon(m, 20, 1.85)}</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span class="mac-nav-badge">${esc(m.category)}</span>
                    <button type="button" class="mac-icon-btn" data-fav="${esc(m.id)}" title="${fav ? 'Bỏ yêu thích' : 'Thêm yêu thích'}" style="color:${fav ? 'var(--status-warning)' : 'var(--text-muted)'};">
                      ${svgIcon('star', 15, 2)}
                    </button>
                  </div>
                </div>
                <h3>${esc(m.name)}</h3>
                <p>${esc(m.description || '')}</p>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">
                  <span style="font-size:11.5px;color:var(--status-success);">
                    Miễn phí 100% · Sẵn sàng
                  </span>
                  <button type="button" class="btn btn-primary btn-sm" data-open="${esc(m.route)}">Mở ứng dụng</button>
                </div>
              </article>`;
          }).join('')}
        </div>` : `
        <div class="sx-card" style="padding:8px;">
          ${filtered.map((m, i) => {
            const fav = globalStore.isFavorite(m.id);
            return `${head(m, i)}
              <div class="sx-list-row" style="cursor:default;">
                <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                  <span class="sx-app-icon" style="width:34px;height:34px;flex-shrink:0;">${moduleIcon(m, 17, 1.85)}</span>
                  <div style="min-width:0;">
                    <div style="font-weight:600;font-size:14px;">${esc(m.name)} <span class="mac-nav-badge" style="margin-left:6px;">${esc(m.category)}</span></div>
                    <div style="font-size:12.5px;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(m.description || '')}</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button type="button" class="mac-icon-btn" data-fav="${esc(m.id)}" style="color:${fav ? 'var(--status-warning)' : 'var(--text-muted)'};">${svgIcon('star', 15, 2)}</button>
                  <button type="button" class="btn btn-primary btn-sm" data-open="${esc(m.route)}">Mở</button>
                </div>
              </div>`;
          }).join('')}
        </div>`}
    `;

    containerEl.querySelectorAll('[data-cat]').forEach((b) => {
      b.onclick = () => { this._category = b.dataset.cat; this._draw(containerEl); };
    });
    containerEl.querySelectorAll('[data-view]').forEach((b) => {
      b.onclick = () => { this._view = b.dataset.view; this._draw(containerEl); };
    });
    const search = containerEl.querySelector('#appsSearch');
    search?.addEventListener('input', () => {
      this._query = search.value;
      const pos = search.selectionStart;
      this._draw(containerEl);
      const next = containerEl.querySelector('#appsSearch');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
    containerEl.querySelectorAll('[data-fav]').forEach((b) => {
      b.onclick = () => globalStore.toggleFavorite(b.dataset.fav);
    });
    containerEl.querySelectorAll('[data-open]').forEach((b) => {
      b.onclick = () => router.navigate(b.dataset.open);
    });
  },

  unmount(containerEl) {
    if (this._unsub) this._unsub();
    this._unsub = null;
    if (containerEl) containerEl.innerHTML = '';
  },
};
