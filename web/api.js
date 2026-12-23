/** 本機版：把計算交給這台電腦上的程式。網站版在建置時換成 web/hosted/api.js。 */
export const HOSTED = false, FAILED = '連不上本機程式。請確認終端機裡的 npm start 還在執行，再重新整理。';
export async function api(method, path, data) {
  const r = await fetch('/api/' + path, { method, headers: { 'x-destiny': '1', 'content-type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}
