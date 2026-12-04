import { mountImageWorkspace, unmountImageWorkspace } from './imageWorkspace.js';
import { pageHero } from '../../components/pageHero.js';

let cssReady = null;
function loadCss() {
  return (cssReady ||= new Promise((resolve) => {
    const l = document.createElement('link');
    l.id = 'is-css';
    l.rel = 'stylesheet';
    l.href = '/styles/image.css';
    l.onload = l.onerror = resolve;
    document.head.appendChild(l);
  }));
}

export const imageModule = {
  id: 'image',
  name: 'Image Workspace',
  route: '/Image',
  icon: '🖼️',
  category: 'Vision AI',
  description: 'Chỉnh sửa và nâng cấp ảnh bằng AI theo dự án: ảnh nguồn bên trái, kết quả bên phải.',
  status: 'active',

  _mountEl: null,

  async render(containerEl) {
    await loadCss();
    if (window.router?.currentModule?.id !== 'image') return;
    containerEl.innerHTML = `
      ${pageHero(this, {
        title: 'Chỉnh sửa & <span class="thin">nâng cấp ảnh</span> bằng AI',
        sub: 'Tăng nét, phóng to độ phân giải (Upscale), tách nền, khử nhiễu, phục hồi khuôn mặt và quản lý lịch sử ảnh theo từng dự án.',
        meta: ['Real-ESRGAN · ONNX', 'So sánh trước / sau', 'Lưu lịch sử dự án'],
      })}
      <div id="imageStudioHost"></div>
    `;
    this._mountEl = containerEl.querySelector('#imageStudioHost');
    mountImageWorkspace(this._mountEl, this);
  },

  unmount(containerEl) {
    if (this._mountEl) unmountImageWorkspace(this._mountEl);
    this._mountEl = null;
    if (containerEl) containerEl.innerHTML = '';
  },
};
