/**
 * SpaceT — God's Eye View (quả địa cầu 3D thời gian thực) nhúng vào Hub tại /SpaceT.
 * Đồng bộ concept: Box 1 (pageHero mô tả module) → Box 2 (khung quả địa cầu 3D).
 */

import { pageHero } from '../../components/pageHero.js';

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
      <div class="mp-panel" style="padding:0;overflow:hidden;position:relative;height:calc(100vh - 220px);min-height:540px;background:#05070d;">
        <iframe id="st-frame" src="${SPACET_ORIGIN}/" title="SpaceT — God's Eye View"
          allow="fullscreen; geolocation; clipboard-write" referrerpolicy="strict-origin-when-cross-origin"
          style="position:absolute;inset:0;width:100%;height:100%;border:0;"></iframe>
        <div id="st-status" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:1rem;color:#cbd5e1;background:#05070d;pointer-events:none;transition:opacity .25s;">
          Đang tải quả địa cầu…
        </div>
      </div>`;

    const frame = el.querySelector('#st-frame');
    const status = el.querySelector('#st-status');

    const onLoad = () => {
      clearTimeout(slowTimer);
      status.style.opacity = '0';
      setTimeout(() => { status.style.display = 'none'; }, 300);
    };
    const slowTimer = setTimeout(() => {
      status.innerHTML = `Đang tải lâu hơn bình thường…<br><a href="${SPACET_ORIGIN}/" target="_blank" rel="noopener" style="pointer-events:auto;color:#7dd3fc;">Mở trực tiếp ${SPACET_ORIGIN.replace('https://', '')}</a>`;
    }, SLOW_LOAD_MS);
    frame.addEventListener('load', onLoad, { once: true });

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
