/* Photo Studio — kiểu trang điểm dựng sẵn, tự thiết kế bằng tham số. Mục không ghi = 0. */

const look = (id, name, p) => ({ id, name, p });

export const LOOKS = [
  look('moc', 'Mộc', { base: 35, lips: 40, lipsC: '#c4666a', blush: 25, blushC: '#e08f86', brow: 25, browC: '#5b4335' }),
  look('dao-sua', 'Đào sữa', { base: 40, lips: 55, lipsC: '#e0686a', blush: 50, blushC: '#f08a7c', brow: 30, browC: '#6a4b3a', shadow: 35, shadowC: '#d9977f' }),
  look('hong-sen', 'Hồng sen', { base: 40, lips: 60, lipsC: '#cf4a72', blush: 45, blushC: '#ea7f98', brow: 30, browC: '#5b4335', liner: 40, linerC: '#3a2622', shadow: 35, shadowC: '#c98593' }),
  look('dat-nung', 'Đất nung', { base: 40, lips: 70, lipsC: '#a3492f', blush: 35, blushC: '#c9704f', brow: 40, browC: '#4a3226', liner: 45, linerC: '#33211a', shadow: 55, shadowC: '#9a5a3c' }),
  look('cong-so', 'Công sở', { base: 45, lips: 55, lipsC: '#b04a55', blush: 25, blushC: '#d98078', brow: 40, browC: '#4a372c', liner: 50, linerC: '#241a18', shadow: 30, shadowC: '#a98573' }),
  look('do-co-dien', 'Đỏ cổ điển', { base: 50, lips: 85, lipsC: '#b3121f', blush: 20, blushC: '#d6736a', brow: 50, browC: '#3b2a22', liner: 80, linerC: '#120e0e', shadow: 20, shadowC: '#b08f7c' }),
  look('man-chin', 'Mận chín', { base: 45, lips: 80, lipsC: '#6f1d3a', blush: 35, blushC: '#b85a6e', brow: 45, browC: '#3b2a22', liner: 65, linerC: '#1a1214', shadow: 55, shadowC: '#7a4056' }),
  look('tiec-dem', 'Tiệc đêm', { base: 55, lips: 70, lipsC: '#9c2b3a', blush: 40, blushC: '#c9675f', brow: 55, browC: '#33251f', liner: 95, linerC: '#0c0a0b', shadow: 80, shadowC: '#54424a' }),
];

/* Màu gợi ý cho từng mục */
export const SWATCHES = {
  lipsC: ['#c4666a', '#e0686a', '#cf4a72', '#b3121f', '#a3492f', '#8a3b3b', '#6f1d3a'],
  blushC: ['#e08f86', '#f08a7c', '#ea7f98', '#c9704f', '#b85a6e'],
  shadowC: ['#d9977f', '#c98593', '#9a5a3c', '#7a4056', '#54424a', '#4f6078'],
  linerC: ['#0c0a0b', '#33211a', '#2a3350'],
  browC: ['#2b201c', '#3b2a22', '#5b4335', '#7d5f47'],
};
