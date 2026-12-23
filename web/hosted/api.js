/** 網站版：計算放在瀏覽器的背景執行緒，資料不離開這個頁面。 */
export const HOSTED = true, FAILED = '計算程式載入失敗。請重新整理，或換一個較新的瀏覽器。';
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), waiting = new Map();
let id = 0, broken = false;
worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); data.error ? w.reject(new Error(data.error)) : w.resolve(JSON.parse(data.json)); };
worker.onerror = () => { broken = true; for (const w of waiting.values()) w.reject(new Error(FAILED)); waiting.clear(); };
export const api = (method, path, data) => new Promise((resolve, reject) => {
  if (broken) return reject(new Error(FAILED));
  waiting.set(++id, { resolve, reject }); worker.postMessage({ id, route: `${method} /api/${path}`, json: JSON.stringify(data ?? {}) });
});
