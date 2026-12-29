/* Photo Studio — chạy findFaces() ở luồng riêng để trang không đứng hình. Phải là worker thường (không phải module):
   MediaPipe nạp WASM bằng importScripts. */
/* eslint-env worker */
self.onmessage = async ({ data: { id, bmp } }) => {
  try {
    const { findFaces } = await import('/modules/photo_studio/face.js');
    const found = await findFaces(bmp);
    bmp.close();
    self.postMessage({ id, found }, found.faces.flatMap((f) => [f.maskA.buffer, f.maskB.buffer]));
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) });
  }
};
