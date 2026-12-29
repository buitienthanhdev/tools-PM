/* Photo Studio — dự án lưu trong IndexedDB của trình duyệt; ảnh không rời máy khách.
   items: thông tin + chỉnh sửa + ảnh thu nhỏ; files: file gốc nguyên vẹn (không bao giờ ghi đè). */

let dbPromise = null;

function open() {
  return (dbPromise ||= new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('Trình duyệt chặn lưu trữ cục bộ.')); return; }
    const r = indexedDB.open('pm-photo-studio', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('items', { keyPath: 'id' });
      r.result.createObjectStore('files');
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }).catch((e) => { dbPromise = null; throw e; }));
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(['items', 'files'], mode);
    const req = fn(t.objectStore('items'), t.objectStore('files'));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = t.onabort = () => reject(t.error || new Error('Không ghi được vào bộ nhớ trình duyệt.'));
  });
}

/** Máy dùng chung: mỗi tài khoản chỉ thấy dự án của mình. */
export const list = async (owner) => (await tx('readonly', (i) => i.getAll())).filter((p) => p.owner === owner).sort((a, b) => b.updatedAt - a.updatedAt);
export const create = (item, file) => tx('readwrite', (i, f) => { i.add(item); f.add(file, item.id); });
export const save = (item) => tx('readwrite', (i) => { i.put(item); });
export const file = (id) => tx('readonly', (i, f) => f.get(id));
export const remove = (id) => tx('readwrite', (i, f) => { i.delete(id); f.delete(id); });

/* Bộ lọc cá nhân: vài KB tham số, không chứa ảnh, nên để ở localStorage theo tài khoản. */
const presetKey = (owner) => `pm-photo-studio-filters:${owner}`;
export function presets(owner) {
  try { return JSON.parse(localStorage.getItem(presetKey(owner))) || []; } catch { return []; }
}
export const savePresets = (owner, items) => localStorage.setItem(presetKey(owner), JSON.stringify(items));
