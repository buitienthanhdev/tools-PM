const LANGS = { vi: 'Tiếng Việt', en: 'English', zh: '中文', ja: '日本語', ko: '한국어', fr: 'Français', de: 'Deutsch', es: 'Español', th: 'ไทย', id: 'Bahasa Indonesia', pt: 'Português', it: 'Italiano', ru: 'Русский', ar: 'العربية', hi: 'हिन्दी', lo: 'ລາວ', km: 'ខ្មែរ' };
const $ = (id) => document.getElementById(id);
const DEFAULT_SERVER = 'https://sonxit.io.vn';

(async () => {
  const s = await chrome.storage.sync.get(['target', 'mode', 'server']);
  $('target').innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('target').value = s.target || 'vi';
  $('mode').value = s.mode || 'overlay';
  $('server').value = s.server || DEFAULT_SERVER;
  $('target').onchange = () => chrome.storage.sync.set({ target: $('target').value });
  $('mode').onchange = () => chrome.storage.sync.set({ mode: $('mode').value });
  $('server').onchange = () => chrome.storage.sync.set({ server: $('server').value });
  $('test').onclick = async () => {
    const st = $('st');
    const API = `${$('server').value}/api/screen-translator`;
    st.className = 'st muted'; st.textContent = 'Đang kiểm tra…';
    try {
      const p = await (await fetch(`${API}/pair`, { method: 'POST', credentials: 'include' })).json();
      if (p.code === 'login_required') {
        st.className = 'st bad';
        st.innerHTML = 'Chưa đăng nhập. <a target="_blank">Đăng nhập admin</a> trên trình duyệt này rồi kiểm tra lại.';
        st.querySelector('a').href = `${$('server').value}/login`;
        return;
      }
      if (!p.token) throw new Error(p.error || 'Không ghép nối được');
      await chrome.storage.local.set({ stToken: p.token, stTokenServer: $('server').value });
      const c = await (await fetch(`${API}/capabilities`, { credentials: 'include', headers: { 'X-ST-Token': p.token } })).json();
      const tl = c.targets.find((t) => t.id === $('target').value);
      st.className = c.translation.ok ? 'st ok' : 'st bad';
      st.textContent = c.translation.ok
        ? `Đã kết nối. OCR: ${c.ocr.engine}; dịch: ${c.translation.model}. ${LANGS[tl.id]}: ${tl.verified ? 'đã kiểm chứng' : 'chưa kiểm chứng'}.`
        : `Đã kết nối nhưng chưa dịch được: ${c.translation.error}`;
    } catch (e) {
      st.className = 'st bad';
      st.textContent = `Không kết nối được ${$('server').value} (${e.message}).`;
    }
  };
})();
