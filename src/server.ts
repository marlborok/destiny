import { createServer, type IncomingMessage } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { HttpError, api } from './api.ts';

// 這個程式只負責計算：不寫檔案，也不在記憶體裡留下使用者的資料。出生資料由打開的頁面保管，每次計算時送來，算完就丟。
const { values } = parseArgs({ options: { port: { type: 'string', default: '5178' } } });
const port = Number(values.port);
const root = new URL('..', import.meta.url);
const STATIC: Record<string, [string, string]> = {
  '/': ['web/index.html', 'text/html'], '/app.js': ['web/app.js', 'text/javascript'], '/api.js': ['web/api.js', 'text/javascript'], '/charts.js': ['web/charts.js', 'text/javascript'], '/planets.js': ['web/planets.js', 'text/javascript'], '/venus.js': ['web/venus.js', 'text/javascript'], '/giants.js': ['web/giants.js', 'text/javascript'], '/mercury.js': ['web/mercury.js', 'text/javascript'], '/far.js': ['web/far.js', 'text/javascript'], '/pair.js': ['web/pair.js', 'text/javascript'], '/earth.js': ['web/earth.js', 'text/javascript'], '/milky.js': ['web/milky.js', 'text/javascript'], '/mine.js': ['web/mine.js', 'text/javascript'], '/solar.js': ['web/solar.js', 'text/javascript'], '/style.css': ['web/style.css', 'text/css'],
};
// 牌面圖：只開放 00～77 這 78 個檔名
for (let i = 0; i < 78; i++) { const f = `tarot/${String(i).padStart(2, '0')}.jpg`; STATIC['/' + f] = ['web/' + f, 'image/jpeg']; }

for (const f of ['planets/mars-map.jpg', 'planets/mars-nasa.jpg', 'planets/venus-map.jpg', 'planets/venus-globe.jpg', 'planets/jupiter-map.jpg', 'planets/giants-globe.jpg', 'planets/mercury-map.jpg', 'planets/mercury-globe.jpg', 'planets/mars-small.jpg', 'planets/jupiter-small.jpg', 'planets/mercury-small.jpg', 'planets/pluto-map.jpg', 'planets/uranus-globe.jpg', 'planets/neptune-globe.jpg', 'planets/pluto-globe.jpg', 'planets/moon-map.jpg', 'planets/moon-small.jpg', 'planets/moon-globe.jpg', 'planets/sun-globe.jpg', 'planets/earth-map.jpg', 'planets/earth-small.jpg', 'planets/earth-globe.jpg', 'planets/milky-sky.jpg', 'planets/milky-core.jpg', 'planets/milky-face.jpg', 'planets/milky-globe.jpg']) STATIC['/' + f] = ['web/' + f, 'image/jpeg'];

async function body(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 64e3) throw new HttpError(413, '內容太長'); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw new HttpError(400, '格式錯誤'); }
}
const server = createServer(async (req, res) => {
  const send = (status: number, type: string, data: string | Buffer) => res.writeHead(status, {
    'content-type': type.startsWith('image/') ? type : `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  }).end(data);
  try {
    // 擋 DNS rebinding;自訂標頭讓其他網站的跨站請求過不了預檢。
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host ?? '')) return send(403, 'text/plain', 'forbidden');
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (path.startsWith('/api/')) {
      if (req.headers['x-destiny'] !== '1') return send(403, 'application/json', '{"error":"forbidden"}');
      return send(200, 'application/json', JSON.stringify(api(`${req.method} ${path}`, req.method === 'POST' ? await body(req) : {})));
    }
    const s = req.method === 'GET' ? STATIC[path] : undefined;
    return s && existsSync(new URL(s[0], root)) ? send(200, s[1], readFileSync(new URL(s[0], root))) : send(404, 'text/plain', 'not found');
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error((e as Error).stack);
    send(status, 'application/json', JSON.stringify({ error: status === 500 ? '內部錯誤' : (e as Error).message }));
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Destiny: http://localhost:${port}`));
