/* Photo Studio — bộ lọc dựng sẵn, tự thiết kế hoàn toàn bằng tham số của layer chỉnh màu.
   Dự án lưu bản sao tham số (steps) nên sửa bộ lọc ở đây không làm đổi ảnh đã chỉnh; khi sửa thì tăng FILTER_VERSION. */

import { newLayer } from './model.js';

export const FILTER_VERSION = 1;

/** Đường cong theo %: nâng đen, hạ trắng, và lệch [r,g,b] ở vùng tối / vùng sáng. Đen và trắng tuyệt đối không bị ám màu. */
function tone(lift, roll, dark = [0, 0, 0], light = [0, 0, 0]) {
  const c = { rgb: [[0, lift / 100], [1, 1 - roll / 100]] };
  ['r', 'g', 'b'].forEach((k, i) => { c[k] = [[0, 0], [0.25, 0.25 + dark[i] / 100], [0.75, 0.75 + light[i] / 100], [1, 1]]; });
  return c;
}

/** hsl: { số thứ tự dải trong BANDS: [sắc, đậm, sáng] } — 0 đỏ, 1 cam (da), 2 vàng, 3 lục, 4 lơ, 5 lam, 6 tím, 7 hồng */
function look(id, name, { hsl = {}, ...rest }) {
  const p = { ...newLayer().p, ...rest };
  for (const [i, v] of Object.entries(hsl)) p.hsl[i] = v;
  return { id, v: FILTER_VERSION, name, steps: [{ opacity: 100, p }] };
}

export const FILTERS = [
  ['Hàn Quốc', [
    look('han-suong-mai', 'Sương mai', { exposure: 0.2, contrast: -14, highlights: -15, shadows: 22, vibrance: 8, curves: tone(3, 0, [-1, 0, 2], [0, 0, 1]) }),
    look('han-ma-dao', 'Má đào', { exposure: 0.12, tint: 9, saturation: -4, hsl: { 0: [0, 6, 6], 1: [-6, 0, 14] }, curves: tone(2, 0, [1, 0, 1], [1.5, 0, 1]), glow: 12 }),
    look('han-tra-sua', 'Trà sữa', { temperature: 14, saturation: -20, contrast: -8, shadows: 10, hsl: { 5: [0, -30, 0] }, curves: tone(5, 3, [2, 1, 0], [1, 0.5, -1]) }),
    look('han-ban-cong', 'Nắng ban công', { exposure: 0.25, temperature: 11, highlights: -22, shadows: 14, vibrance: 14, curves: tone(0, 0, [0, 0, 0], [1, 0.8, -1]), glow: 26 }),
    look('han-su-trang', 'Sứ trắng', { exposure: 0.28, temperature: -9, contrast: 8, saturation: -10, hsl: { 1: [0, -14, 20], 2: [0, -20, 10] } }),
    look('han-pho-thu', 'Phố thu', { temperature: 9, contrast: 16, saturation: -6, hsl: { 1: [0, 8, 0], 2: [-22, 6, 0], 3: [-45, -35, -8] }, curves: tone(2, 0, [1, 0, -1]), vignette: 14 }),
  ]],
  ['Nhật Bản', [
    look('nhat-bien-lang', 'Biển lặng', { temperature: -13, contrast: -10, exposure: 0.1, hsl: { 4: [8, 14, 8], 5: [-10, 12, 10] }, curves: tone(5, 0, [-2, 0.5, 2.5]) }),
    look('nhat-la-non', 'Lá non', { exposure: 0.18, tint: -5, vibrance: 12, shadows: 16, hsl: { 2: [14, 6, 12], 3: [-12, 14, 22] }, curves: tone(2, 0, [-1, 1.5, 0]) }),
    look('nhat-giay-do', 'Giấy dó', { temperature: 9, saturation: -26, contrast: -12, curves: tone(9, 6, [1, 0.5, 0], [0.5, 0, -1.5]), grain: 16 }),
    look('nhat-chieu-he', 'Chiều hè', { exposure: 0.1, vibrance: 16, contrast: 6, hsl: { 5: [-14, 6, 6] }, curves: tone(3, 0, [-2.5, 1, 2], [2, 1.2, -2.5]) }),
    look('nhat-mua-rao', 'Mưa rào', { temperature: -8, saturation: -28, contrast: 10, exposure: -0.08, hsl: { 1: [0, 22, 0] }, curves: tone(2, 2, [-0.5, 0.3, 0.8], [-0.5, 0, 0.5]) }),
    look('nhat-hoa-giay', 'Hoa giấy', { exposure: 0.14, tint: 6, contrast: -8, hsl: { 0: [-8, 10, 6], 3: [0, -30, 6], 6: [10, 14, 8], 7: [0, 24, 10] }, curves: tone(5, 0, [0.5, -0.5, 2], [1, 0, 1]), glow: 16 }),
  ]],
  ['Chân dung', [
    look('cd-da-am', 'Da ấm', { temperature: 8, vibrance: 8, shadows: 8, hsl: { 1: [2, 6, 8] }, curves: tone(0, 0, [0.5, 0, 0], [1, 0.4, -0.5]) }),
    look('cd-da-trong', 'Da trong', { exposure: 0.15, highlights: -18, shadows: 18, hsl: { 0: [6, -14, 6], 1: [0, -8, 12] } }),
    look('cd-phong-chup', 'Phòng chụp', { contrast: 22, highlights: -10, saturation: -4, hsl: { 1: [0, 0, 6] }, vignette: 30 }),
    look('cd-anh-nen', 'Ánh nến', { exposure: -0.1, temperature: 24, contrast: 8, curves: tone(0, 0, [1.5, 0, -1], [1, 0.4, -1]), vignette: 34, glow: 22 }),
    look('cd-diu-mat', 'Dịu mắt', { contrast: -24, exposure: 0.08, vibrance: 6, highlights: -10, glow: 40 }),
    look('cd-tap-chi', 'Tạp chí', { contrast: 30, saturation: -18, shadows: -10, exposure: 0.1, curves: tone(0, 0, [-0.5, 0, 1]) }),
  ]],
  ['Phim', [
    look('phim-cuon-cu', 'Cuộn cũ', { temperature: 10, saturation: -12, curves: tone(10, 7, [0, 1.8, -0.5], [2, 1, -3]), grain: 40, vignette: 18 }),
    look('phim-rap-dem', 'Rạp đêm', { contrast: 18, exposure: -0.12, hsl: { 3: [40, -25, -6], 5: [-24, 4, -4] }, curves: tone(1, 0, [-5, 0.5, 4], [3, 0.8, -3]), vignette: 22, grain: 10 }),
    look('phim-nguoi', 'Phim nguội', { temperature: -13, contrast: 12, saturation: -10, hsl: { 1: [4, 24, 0] }, curves: tone(5, 2, [-0.5, 0.3, 1.8], [0, 0.5, 0]), grain: 26 }),
    look('phim-cat-vang', 'Cát vàng', { temperature: 18, contrast: 10, saturation: -14, hsl: { 3: [-60, -50, 0], 5: [-20, -45, -8] }, curves: tone(4, 3, [2, 1, -1], [1.5, 1.2, -3]), grain: 14 }),
    look('phim-anh-bac', 'Ánh bạc', { saturation: -100, contrast: 38, highlights: 10, grain: 30, vignette: 12 }),
    look('phim-than-chi', 'Than chì', { saturation: -100, contrast: -10, exposure: -0.15, curves: tone(9, 8), grain: 18 }),
  ]],
];
