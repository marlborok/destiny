import { HttpError, api } from './calc/api.js';
/** 收到一次計算、回一次結果，什麼都不留。 */
onmessage = ({ data: { id, route, json } }) => {
  try { postMessage({ id, json: JSON.stringify(api(route, JSON.parse(json))) }); }
  catch (e) { if (!(e instanceof HttpError)) console.error(e); postMessage({ id, error: e instanceof HttpError ? e.message : '內部錯誤' }); }
};
