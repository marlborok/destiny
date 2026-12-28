import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { api } from '../src/api.ts';
import { solar, solarMap, stories } from '../src/sky.ts';

const M = solarMap(2026, 12, 28), diff = (a: number, b: number) => ((a - b + 540) % 360 + 360) % 360 - 180, js = readFileSync(new URL('../web/solar.js', import.meta.url), 'utf8');
const list = (name: string) => js.match(new RegExp(`${name} = \\[([^\\]]+)\\]`))![1].replace(/['\s]/g, '').split(',');

test('太陽系圖：從今天起一年，每天一列；畫面與計算的星星順序相同', () => {
  assert.equal(M.start, Date.UTC(2026, 11, 28) / 864e5); assert.deepEqual([M.helio.length, M.geo.length], [366, 366]);
  const helio = list('HELIO'), geo = list('GEO'), body = (id: string) => A.Body[(id[0].toUpperCase() + id.slice(1)) as keyof typeof A.Body];
  for (const i of [0, 100, 365]) {
    assert.deepEqual([M.helio[i].length, M.geo[i].length], [helio.length, geo.length]);
    const t = new Date(2026, 11, 28 + i, 12); // 用程式庫的另一組函式再算一次
    helio.forEach((id, n) => assert.ok(Math.abs(diff(M.helio[i][n], A.EclipticLongitude(body(id), t))) < .5, `${id} ${i}`));
    assert.ok(Math.abs(diff(M.geo[i][0], A.SunPosition(t).elon)) < .1); assert.ok(Math.abs(diff(M.geo[i][1], A.EclipticGeoMoon(t).lon)) < .1);
    for (const id of geo.slice(2)) assert.ok(Math.abs(Math.abs(diff(M.geo[i][geo.indexOf(id)], M.geo[i][0])) - Math.abs(diff(A.PairLongitude(body(id), A.Body.Sun, t), 0))) < .3, `${id} ${i}`);
  }
  for (const row of [...M.helio, ...M.geo]) for (const v of row) assert.ok(v >= 0 && v < 360);
});

test('從太陽看，行星只往前走；從地球看，才會有倒著走的日子', () => {
  for (let n = 0; n < 9; n++) for (let i = 1; i < 366; i++) assert.ok(diff(M.helio[i][n], M.helio[i - 1][n]) >= -.1, `${n} ${i}`);
  const back = (n: number) => M.geo.slice(10).filter((r, i) => diff(r[n], M.geo[i][n]) < -.25).length;
  assert.deepEqual([0, 1].map(back), [0, 0]); for (const n of [2, 4, 5, 6]) assert.ok(back(n) > 15, `${n}`);
});

test('入口的每顆星都有介紹和一頁故事；跟著學習一起送出', () => {
  assert.deepEqual(Object.keys(solar.stars).sort(), ['moon', 'neptune', 'pluto', 'sun', 'uranus']);
  for (const [id, [title, text]] of Object.entries(solar.stars)) assert.ok(title && text, id);
  const ids = [...js.matchAll(/\{ id: '(\w+)'/g)].map((m) => m[1]), routes = Object.fromEntries([...readFileSync(new URL('../web/app.js', import.meta.url), 'utf8').match(/STORY_OF = \{([^}]+)\}/)![1].matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]])); assert.equal(ids.length, 11);
  for (const id of ids) assert.ok((stories as Record<string, unknown>)[routes[id]], id);
  for (const [name, url] of solar.refs) assert.ok(name && new URL(url).protocol === 'https:');
  const r = api('GET /api/learn', {}) as any, now = new Date(); assert.equal(r.solar.start, Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5); assert.equal(r.solar.views.length, 2);
  const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8'); for (const id of ['sun', 'moon']) assert.ok(app.includes(`h('h2', { id: '${id}' }`), id);
});
