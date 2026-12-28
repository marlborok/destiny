import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), port = 5187;
const files = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => (e.name === 'node_modules' ? [] : e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
const snapshot = () => files('.').sort().map((f) => { const s = statSync(join(root, f)); return `${f}|${s.size}|${s.mtimeMs}`; });

test('程式碼沒有任何寫入檔案或瀏覽器儲存的動作', () => {
  for (const f of files('src')) assert.doesNotMatch(readFileSync(join(root, f), 'utf8'), /writeFile|appendFile|createWriteStream|mkdir|rename|openSync|copyFile|node:sqlite/, f);
  for (const f of ['web/app.js', 'web/charts.js', 'web/planets.js', 'web/venus.js', 'web/giants.js', 'web/mercury.js', 'web/far.js', 'web/pair.js', 'web/earth.js', 'web/milky.js', 'web/mine.js', 'web/solar.js', 'web/api.js', 'web/hosted/api.js', 'web/hosted/worker.js', 'web/index.html']) assert.doesNotMatch(readFileSync(join(root, f), 'utf8'), /localStorage|sessionStorage|indexedDB|document\.cookie|serviceWorker|caches\./, f);
  // 瀏覽紀錄只准放編號，不准帶網址或其他內容
  const app = readFileSync(join(root, 'web/app.js'), 'utf8'), calls = app.match(/(push|replace)State.*?;/g) ?? [];
  assert.equal(calls.length, 3); for (const c of calls) assert.match(c, /^(push|replace)State\(\{ run: RUN, at \}, ''\);$/);
  for (const f of ['web/charts.js', 'web/planets.js', 'web/venus.js', 'web/giants.js', 'web/mercury.js', 'web/far.js', 'web/pair.js', 'web/earth.js', 'web/milky.js', 'web/mine.js', 'web/solar.js', 'web/api.js', 'web/hosted/api.js', 'web/hosted/worker.js']) assert.doesNotMatch(readFileSync(join(root, f), 'utf8'), /(push|replace)State/, f);
});

test('實際跑一輪：不產生檔案、不設 cookie，也不記得上一次的資料', async () => {
  const before = snapshot(), child = spawn(process.execPath, ['src/server.ts', '--port', String(port)], { cwd: root });
  let log = ''; child.stdout.on('data', (d) => (log += d)); child.stderr.on('data', (d) => (log += d));
  try {
    for (let i = 0; i < 100 && !log.includes('Destiny:'); i++) await new Promise((r) => setTimeout(r, 100));
    const call = async (path: string, data?: unknown) => { const r = await fetch(`http://localhost:${port}/api/${path}`, { method: data ? 'POST' : 'GET', headers: { 'x-destiny': '1' }, body: data ? JSON.stringify(data) : undefined }); assert.equal(r.headers.get('set-cookie'), null); assert.equal(r.headers.get('cache-control'), 'no-store'); return { status: r.status, body: await r.json() }; };
    const profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'female', place: '測試之城', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };
    for (const [path, data] of [['profile', {}], ['day', {}], ['day', { date: '2026-06-10' }], ['overview', {}], ['year', { year: 2026 }], ['moment', { question: '測試問題甲', thought: '', method: 'both' }], ['moment', { trial: true, method: 'tarot1' }], ['test', { answers: Array(50).fill(4) }], ['sky', { planet: 'mars', place: 0 }], ['sky', { planet: 'venus', place: 0 }], ['sky', { planet: 'giants', place: 0 }], ['sky', { planet: 'mercury', place: 0 }], ['sky', { planet: 'far', place: 0 }], ['sky', { planet: 'pair', place: 0 }], ['sky', { planet: 'earth', place: 0 }], ['sky', { planet: 'milky', place: 0 }]] as [string, object][]) assert.equal((await call(path, { profile, ...data })).status, 200, path);
    // 頁面用到的程式和圖，本機版都要拿得到
    for (const f of [...readdirSync(join(root, 'web')).filter((f) => f.endsWith('.js')), ...readdirSync(join(root, 'web/planets')).map((f) => 'planets/' + f)]) { const r = await fetch(`http://localhost:${port}/${f}`); assert.equal(r.status, 200, f); await r.arrayBuffer(); }
    assert.ok((await call('moment', { question: '我不想活了', method: 'coins' })).body.stop);
    // 沒有附上資料就算不出來，代表伺服器沒有留著
    for (const path of ['profile', 'overview', 'year']) assert.deepEqual(await call(path, { year: 2026 }), { status: 400, body: { error: '請先填出生資料' } });
    assert.equal((await call('day', { date: '2026-06-10' })).body.me, null); assert.equal((await call('sky', { planet: 'giants', place: 0 })).body.sky.hands, null);
    assert.equal((await call('profile', { profile: { ...profile, month: 13 } })).status, 400);
    for (const path of ['base', 'learn']) assert.doesNotMatch(JSON.stringify((await call(path)).body), /測試之城|測試問題甲/);
    for (const path of ['view', 'status', 'recap', 'atlas']) assert.equal((await call(path)).status, 404);
    assert.doesNotMatch(log, /測試之城|測試問題甲|不想活/);
  } finally { child.kill(); }
  assert.deepEqual(snapshot(), before);
});
