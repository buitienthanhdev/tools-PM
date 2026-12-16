/**
 * SpaceT — God's Eye View (quả địa cầu 3D thời gian thực) nhúng vào Hub tại /SpaceT.
 * Đồng bộ concept: Box 1 (pageHero mô tả module) → Box 2 (khung quả địa cầu 3D).
 */

import { pageHero, svgIcon } from '../../components/pageHero.js';
import { workspaceStore } from '../../stores/workspaceStore.js';
import { router } from '../../js/router.js';

const SPACET_ORIGIN = 'https://spacet.sonxit.io.vn';
const SLOW_LOAD_MS = 30000;

export const spacetModule = {
  id: 'spacet',
  name: 'SpaceT',
  route: '/SpaceT',
  icon: '🌐',
  category: 'Geospatial',
  description: "Quả địa cầu 3D thời gian thực: máy bay, vệ tinh, động đất, thời tiết (God's Eye View).",
  status: 'active',

  _cleanup: null,

  render(el) {
    this.unmount();

    el.innerHTML = `
      ${pageHero(this, {
        title: 'Quả địa cầu 3D <span class="thin">thời gian thực</span> (SpaceT)',
        sub: 'Theo dõi trực tiếp chuyến bay, vệ tinh quỹ đạo, địa chấn và dữ liệu thời tiết toàn cầu trên bản đồ 3D tương tác.',
        meta: ['3D Globe', 'Live Flights & Satellites', "God's Eye View"],
      })}
      <div class="mp-panel" id="st-panel" style="padding:0;overflow:hidden;position:relative;height:calc(100vh - 220px);min-height:540px;background:#05070d;display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 14px;background:rgba(15,23,42,0.92);border-bottom:1px solid rgba(255,255,255,0.08);z-index:4;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:#cbd5e1;">
            <span id="st-health-dot" style="width:8px;height:8px;border-radius:50%;background:#94a3b8;display:inline-block;"></span>
            <span id="st-health-txt">Đang kiểm tra kết nối SpaceT...</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="st-reload">🔄 Tải lại</button>
            <button type="button" class="btn btn-secondary btn-sm" id="st-fullscreen">⛶ Toàn màn hình</button>
            <a class="btn btn-secondary btn-sm" href="${SPACET_ORIGIN}/" target="_blank" rel="noopener">↗ Mở tab mới</a>
            <button type="button" class="btn btn-primary btn-sm" id="st-ask-ai">${svgIcon('spark', 13, 2)} Hỏi AI phân tích Địa không gian</button>
          </div>
        </div>
        <div style="position:relative;flex:1;min-height:0;">
          <iframe id="st-frame" src="${SPACET_ORIGIN}/" title="SpaceT — God's Eye View"
            allow="fullscreen; geolocation; clipboard-write" referrerpolicy="strict-origin-when-cross-origin"
            style="position:absolute;inset:0;width:100%;height:100%;border:0;"></iframe>
          <div id="st-status" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:1rem;color:#cbd5e1;background:#05070d;pointer-events:none;transition:opacity .25s;">
            Đang tải quả địa cầu…
          </div>
        </div>
      </div>`;

    const panel = el.querySelector('#st-panel');
    const frame = el.querySelector('#st-frame');
    const status = el.querySelector('#st-status');
    const dot = el.querySelector('#st-health-dot');
    const hTxt = el.querySelector('#st-health-txt');

    fetch('/api/health/tools')
      .then((r) => r.json())
      .then((d) => {
        const up = d?.spacet !== false;
        if (dot) dot.style.background = up ? '#10b981' : '#f59e0b';
        if (hTxt) hTxt.textContent = up ? 'SpaceT Globe trực tuyến' : 'SpaceT đang khởi động / kiểm tra lại';
      })
      .catch(() => {
        if (dot) dot.style.background = '#94a3b8';
        if (hTxt) hTxt.textContent = 'SpaceT 3D Globe';
      });

    const onLoad = () => {
      clearTimeout(slowTimer);
      status.style.opacity = '0';
      setTimeout(() => { status.style.display = 'none'; }, 300);
    };
    const slowTimer = setTimeout(() => {
      status.innerHTML = `Đang tải lâu hơn bình thường…<br><a href="${SPACET_ORIGIN}/" target="_blank" rel="noopener" style="pointer-events:auto;color:#7dd3fc;">Mở trực tiếp ${SPACET_ORIGIN.replace('https://', '')}</a>`;
    }, SLOW_LOAD_MS);
    frame.addEventListener('load', onLoad, { once: true });

    el.querySelector('#st-reload')?.addEventListener('click', () => {
      status.style.display = 'flex';
      status.style.opacity = '1';
      status.textContent = 'Đang tải lại quả địa cầu…';
      frame.addEventListener('load', onLoad, { once: true });
      frame.src = `${SPACET_ORIGIN}/?t=${Date.now()}`;
    });

    el.querySelector('#st-fullscreen')?.addEventListener('click', () => {
      if (!document.fullscreenElement) panel?.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });

    el.querySelector('#st-ask-ai')?.addEventListener('click', () => {
      workspaceStore.pendingPrompt = {
        content: 'Hãy phân tích thông tin địa không gian / hàng không / động đất / thời tiết toàn cầu đáng chú ý hôm nay và nêu các vùng có rủi ro cần theo dõi.',
        attachments: [],
      };
      router.navigate('/chat');
    });

    this._cleanup = () => {
      clearTimeout(slowTimer);
    };
  },

  unmount(el) {
    if (this._cleanup) {
      this._cleanup();
      this._cleanup = null;
    }
    if (el) el.innerHTML = '';
  },
};
