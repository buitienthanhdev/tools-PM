/** Hiển thị bản dịch giữ định dạng gốc (dùng chung cho trang và nút nổi). */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Định dạng gốc của đoạn (server phân tích từ ảnh): phông, cỡ, đậm/nghiêng/gạch chân, màu, canh lề, thụt lề.
// html của server đã thoát ký tự; chỉ giữ lại thẻ <b><i><u>.
export const FAM = { serif: "'Times New Roman',Times,serif", sans: "Arial,'Segoe UI',Helvetica,sans-serif" };
export const onlyBIU = (h) => String(h).replace(/<(?!\/?[biu]>)/g, '&lt;');
export const paraHtml = (p, orig) => {
  if (!orig && p.translatedText) return p.html ? onlyBIU(p.html) : esc(p.translatedText);
  const m = p.style?.marker;
  return p.tagged && p.tagged.includes('<') ? onlyBIU((m ? `${esc(m)} ` : '') + p.tagged) : esc(p.text);
};
export const paraCss = (p, min = 11, max = 26) => {
  const st = p.style || {}, c = [];
  if (st.size) c.push(`font-size:${Math.max(min, Math.min(max, st.size))}px`);
  if (st.font) c.push(`font-family:${FAM[st.font] || FAM.sans}`);
  if (st.bold) c.push('font-weight:700');
  if (st.italic) c.push('font-style:italic');
  if (st.underline) c.push('text-decoration:underline');
  if (st.align === 'center' || st.align === 'right') c.push(`text-align:${st.align}`);
  if (st.indent) c.push(`margin-left:${Math.min(80, st.indent)}px`);
  return c.join(';');
};
export const paraColors = (p) => {
  const st = p.style || {};
  return st.color && st.bg && st.color !== st.bg ? `;color:${st.color};background:${st.bg}` : '';
};
// Chép cả HTML (giữ định dạng khi dán vào Word/Docs) lẫn chữ thường
export const copyRich = (plain, html, nav = navigator) => {
  if ((nav.ClipboardItem || window.ClipboardItem) && nav.clipboard?.write) {
    return nav.clipboard.write([new (window.ClipboardItem)({ 'text/plain': new Blob([plain], { type: 'text/plain' }),
      'text/html': new Blob([html], { type: 'text/html' }) })]).catch(() => nav.clipboard.writeText(plain));
  }
  return nav.clipboard.writeText(plain);
};
export const richHtml = (paras, orig) => paras.map((p) => `<p style="margin:0 0 .6em;${paraCss(p, 9, 48)}${paraColors(p)}">${paraHtml(p, orig)}</p>`).join('');

