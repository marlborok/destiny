import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { api } from '../src/api.ts';
// @ts-ignore 建置程式是純 JavaScript
import { build } from '../scripts/build.mjs';

const home = mkdtempSync(join(tmpdir(), 'destiny-')), out: string = build(join(home, 'site')), read = (f: string) => readFileSync(join(out, f), 'utf8');
after(() => rmSync(home, { recursive: true, force: true }));
const load = (f: string) => import(pathToFileURL(join(out, f)).href);

test('網站版沒有 Node 專屬模組、沒有任何對外連線，路徑都是相對的', () => {
  const own = ['app.js', 'charts.js', 'planets.js', 'venus.js', 'giants.js', 'mercury.js', 'far.js', 'pair.js', 'earth.js', 'milky.js', 'mine.js', 'solar.js', 'api.js', 'worker.js', ...readdirSync(join(out, 'calc')).map((f) => 'calc/' + f)];
  for (const f of own) assert.doesNotMatch(read(f), /from\s+['"](node:|(?!\.\/)[\w@])|\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|import\(/, f);
  for (const f of ['app.js', 'charts.js', 'planets.js', 'venus.js', 'giants.js', 'mercury.js', 'far.js', 'pair.js', 'earth.js', 'milky.js', 'mine.js', 'solar.js', 'api.js', 'worker.js', 'index.html']) assert.doesNotMatch(read(f), /(from |src=|href=|src: |href: )['"`]\/|['"`]\/(tarot|api|calc)\//, f);
  for (const f of readdirSync(join(out, 'calc'))) assert.doesNotMatch(read('calc/' + f), /['"`]\/(tarot|api|calc)\/(?!\w+['"])|['"`]\/tarot/, f);
  const page = read('index.html'); assert.match(page, /connect-src 'none'/); assert.match(page, /default-src 'none'/); assert.match(read('api.js'), /HOSTED = true/);
  assert.equal(readdirSync(join(out, 'tarot')).length, 78); assert.deepEqual(readdirSync(join(out, 'planets')).sort(), ['earth-globe.jpg', 'earth-map.jpg', 'earth-small.jpg', 'giants-globe.jpg', 'jupiter-map.jpg', 'jupiter-small.jpg', 'mars-map.jpg', 'mars-nasa.jpg', 'mars-small.jpg', 'mercury-globe.jpg', 'mercury-map.jpg', 'mercury-small.jpg', 'milky-core.jpg', 'milky-face.jpg', 'milky-globe.jpg', 'milky-sky.jpg', 'moon-globe.jpg', 'moon-map.jpg', 'moon-small.jpg', 'neptune-globe.jpg', 'pluto-globe.jpg', 'pluto-map.jpg', 'sun-globe.jpg', 'uranus-globe.jpg', 'venus-globe.jpg', 'venus-map.jpg']); assert.match(read('licenses.txt'), /NASA\/JPL\/USGS/); assert.match(read('licenses.txt'), /NASA\/JPL\/Space Science Institute/); assert.match(read('licenses.txt'), /NASA\/JHUAPL\/ASU/); assert.match(read('licenses.txt'), /NASA\/JHUAPL\/SwRI/); assert.match(read('licenses.txt'), /CGI Moon Kit/); assert.match(read('licenses.txt'), /Blue Marble/); assert.match(read('licenses.txt'), /ESO\/S\. Brunier[\s\S]*CC BY 4\.0/); assert.match(read('licenses.txt'), /Don Cross[\s\S]*MIT|MIT[\s\S]*Don Cross/); assert.match(read('licenses.txt'), /tyme4ts[\s\S]*Permission is hereby granted/);
});

test('同樣的資料，網站版和本機版的結果完全相同', async () => {
  const site = await load('calc/api.js'), full = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'female', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' }, bare = { ...full, year: 1961, month: 2, day: 4, hour: null, minute: null, gender: null };
  const same = (route: string, body: object = {}) => assert.equal(JSON.stringify(site.api(route, body)), JSON.stringify(api(route, body)), route);
  same('GET /api/base'); same('GET /api/learn'); for (const place of [0, 23]) for (const planet of ['mars', 'venus', 'giants', 'mercury', 'far', 'pair', 'earth', 'milky']) same('POST /api/sky', { planet, place, at: Date.UTC(2026, 11, 28, 6), profile: planet === 'giants' ? bare : undefined }); same('POST /api/test', { answers: Array(50).fill(4) });
  for (const profile of [full, bare]) { same('POST /api/profile', { profile }); same('POST /api/day', { profile, date: '2026-12-23' }); same('POST /api/overview', { profile }); same('POST /api/year', { profile, year: 2026 }); }
  for (const c of site.api('POST /api/moment', { trial: true, method: 'tarot3' }).moment.tarot.cards ?? site.api('GET /api/base').base.atlas.tarot) assert.ok(readdirSync(join(out, 'tarot')).includes(c.image.replace('tarot/', '')), c.image);
  assert.throws(() => site.api('POST /api/profile', {}), (e: Error) => e instanceof site.HttpError && e.message === '請先填出生資料');
  assert.ok(site.api('POST /api/moment', { question: '我不想活了', method: 'coins' }).stop); assert.equal(site.api('POST /api/moment', { trial: true, method: 'tarot3' }).moment.tarot.length ?? 3, 3);
});

test('網站版的亂數：範圍正確，每個數字都抽得到', async () => {
  const { randomInt } = await load('calc/random.js'), n = Array(78).fill(0); for (let i = 0; i < 78000; i++) n[randomInt(78)]++;
  assert.ok(n.every((x) => x > 800 && x < 1200), n.join()); for (let i = 0; i < 200; i++) assert.ok([2, 3].includes(randomInt(2, 4)));
});

test('固定深色：裝置設成淺色也不變', () => {
  assert.doesNotMatch(read('style.css'), /prefers-color-scheme/); assert.match(read('style.css'), /color-scheme: dark/);
  assert.match(read('index.html'), /name="color-scheme" content="dark"/);
});

test('名字：分頁標題、橫條與首頁一致', () => {
  assert.match(read('index.html'), /<title>本命使用說明書<\/title>/); assert.match(read('index.html'), /class="bind"><span>本命使用說明書/);
  assert.match(read('app.js'), /'本命使用說明書'/); assert.match(read('app.js'), /各家版本不同，僅供參考。/);
});
