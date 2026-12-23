const LANGS = { vi: 'Tiếng Việt', en: 'English', zh: '中文', ja: '日本語', ko: '한국어', fr: 'Français', de: 'Deutsch', es: 'Español', th: 'ไทย' };
const $ = (id) => document.getElementById(id);
const API = 'http://127.0.0.1:5000/api/screen-translator';

(async () => {
  const s = await chrome.storage.sync.get(['target', 'mode']);
  $('target').innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('target').value = s.target || 'vi';
  $('mode').value = s.mode || 'popup';
  $('target').onchange = () => chrome.storage.sync.set({ target: $('target').value });
  $('mode').onchange = () => chrome.storage.sync.set({ mode: $('mode').value });
  $('test').onclick = async () => {
    const st = $('st');
    st.className = 'st muted'; st.textContent = 'Đang kiểm tra…';
    try {
      const p = await (await fetch(`${API}/pair`, { method: 'POST' })).json();
      if (!p.token) throw new Error(p.error || 'Không ghép nối được');
      await chrome.storage.local.set({ stToken: p.token });
      const c = await (await fetch(`${API}/capabilities`, { headers: { 'X-ST-Token': p.token } })).json();
      const tl = c.targets.find((t) => t.id === $('target').value);
      st.className = c.translation.ok ? 'st ok' : 'st bad';
      st.textContent = c.translation.ok
        ? `Đã kết nối. OCR: ${c.ocr.engine}; dịch: ${c.translation.model} (cục bộ). ${LANGS[tl.id]}: ${tl.verified ? 'đã kiểm chứng' : 'chưa kiểm chứng, vào ZEROXAI → Screen Translator → Cài đặt để chạy kiểm tra'}.`
        : `Đã kết nối nhưng chưa dịch được: ${c.translation.error}`;
    } catch (e) {
      st.className = 'st bad';
      st.textContent = `Không kết nối được ZEROXAI tại 127.0.0.1:5000 (${e.message}).`;
    }
  };
})();
