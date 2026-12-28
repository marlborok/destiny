import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { farSky, solar, stories } from '../src/sky.ts';

const TAIPEI = { name: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' }, SYDNEY = { name: '雪梨', lat: -33.87, lon: 151.21, tz: 'Australia/Sydney' }, HELSINKI = { name: '赫爾辛基', lat: 60.17, lon: 24.94, tz: 'Europe/Helsinki' };
const at = (s: string) => Date.parse(s + '+08:00'), S = stories.far, DAY = 864e5, BODIES = [A.Body.Uranus, A.Body.Neptune, A.Body.Pluto], lon = (b: A.Body, ms: number) => A.Ecliptic(A.GeoVector(b, new Date(ms), true)).elon;

test('三顆遠的星：2026-12-28 台北', () => {
  const s = farSky(TAIPEI, at('2026-12-28T14:00')), [u, n, p] = s.each; assert.equal(s.year, 2026); assert.deepEqual(s.each.map((x) => x.name), S.stars.map((x) => x[0]));
  assert.ok(u.visible && u.chart && n.visible && n.chart); assert.equal(u.chart.home, '金牛座'); assert.equal(n.chart.home, '雙魚座'); assert.match(u.text, /亮度 5\.6 等/); assert.match(n.text, /亮度 7\.9 等.*一定要用望遠鏡.*今晚 11 點 3\d 分落下/);
  assert.ok(!p.visible && p.chart === null); assert.match(p.text, /摩羯座，亮度 14\.6 等/); for (const x of s.each) assert.match(x.next ?? '', /^下一次整夜都在天上，是 20\d\d 年/);
});
test('三顆遠的星：看得到時一定夠高；換日期與地點都說得通', () => {
  let seen = 0, hidden = 0;
  for (const p of [TAIPEI, SYDNEY, HELSINKI]) for (let d = 0; d < 400; d += 29) {
    const s = farSky(p, at('2026-12-28T03:00') + d * DAY), where = `${p.name} +${d}`;
    for (const x of s.each) { assert.doesNotMatch(x.title + x.text + (x.next ?? ''), /undefined|NaN|null/, where); if (x.name === '冥王星') continue; x.visible ? seen++ : hidden++; assert.equal(x.visible, !!x.chart, where); if (x.chart) assert.ok(x.chart.star.alt >= 19.9 && x.chart.star.mag > 5, where); }
  }
  assert.ok(seen > 40 && hidden > 5, `${seen} ${hidden}`);
});
test('伽利略那兩晚：木星的衛星與海王星的位置，和重新計算的相同', () => {
  const eq = (v: { x: number; y: number; z: number }) => [Math.atan2(v.y, v.x), Math.atan2(v.z, Math.hypot(v.x, v.y))], k = 180 / Math.PI * 60;
  ['1612-12-28T03:00:00Z', '1613-01-27T03:00:00Z'].forEach((iso, i) => {
    const t = new Date(iso), J = A.GeoVector(A.Body.Jupiter, t, true), m = A.JupiterMoons(new Date(+t - J.Length() * 499.004784 * 1000)), [ra, de] = eq(J), off = (v: { x: number; y: number; z: number }) => { const [a, d] = eq(v); return [(a - ra) * Math.cos(de) * k, (d - de) * k]; };
    const [moons, neptune, radius] = S.nights[i], real = [m.io, m.europa, m.ganymede, m.callisto].map((v) => off({ x: J.x + v.x, y: J.y + v.y, z: J.z + v.z }));
    [...moons, neptune].forEach((p, n) => p.forEach((v, c) => assert.ok(Math.abs(v - [...real, off(A.GeoVector(A.Body.Neptune, t, true))][n][c]) < .02, `${iso} ${n}`)));
    assert.equal(Math.round(Math.hypot(neptune[0], neptune[1])), [14, 9][i]); assert.ok(radius > .3 && radius < .35);
  });
});
test('每年在哪個星座：和重新計算的相同；冥王星走過 8 個，另外兩顆走完了', () => {
  S.bands.forEach((runs, i) => {
    assert.ok(runs.every((r, n) => !n || (r[0] > runs[n - 1][0] && r[1] !== runs[n - 1][1])));
    for (let ms = Date.UTC(S.stars[i][1], 11, 20); ms < Date.UTC(2060, 0, 1); ms += 97 * DAY) { const x = 1970 + ms / DAY / 365.2425, [start, sign] = runs.findLast((r) => r[0] <= x)!, end = runs.find((r) => r[0] > x)?.[0] ?? 9999; if (x - start > .02 && end - x > .02) assert.equal(Math.floor(lon(BODIES[i], ms) / 30), sign, `${i} ${x}`); }
    assert.equal(new Set(runs.filter((r) => r[0] < 2027).map((r) => r[1])).size, [12, 12, 8][i]);
  });
  // 頁面說：1990 年出生的人，三顆的位置都各在 5 度以內
  for (const b of BODIES) { const a = Array.from({ length: 366 }, (_, d) => lon(b, Date.UTC(1990, 0, 1) + d * DAY)); assert.ok(Math.max(...a) - Math.min(...a) < 5, b); }
});
test('發現後走完第一圈的年份（對著恆星看）', () => {
  const helio = (b: A.Body, ms: number) => { const v = A.HelioVector(b, new Date(ms)); return Math.atan2(v.y * .9174821 + v.z * .3977772, v.x) * 180 / Math.PI; }, found = [Date.UTC(1781, 2, 13), Date.UTC(1846, 8, 23)];
  [1865, 2011].forEach((year, i) => {
    let sum = 0, ms = found[i], last = helio(BODIES[i], ms); while (sum < 360) { ms += 5 * DAY; const x = helio(BODIES[i], ms); sum += ((x - last + 540) % 360) - 180; last = x; }
    assert.equal(new Date(ms).getUTCFullYear(), year); assert.ok(S.events.some((e) => e[0] === year && e[1] === i && /走完第一圈/.test(e[3])));
  });
});
test('時間軸照年份排，天文與占星分開；和本系統星盤用的詞相同', () => {
  const real = S.events.filter((e) => e[0]); real.forEach((e, i) => assert.ok(!i || e[0] >= real[i - 1][0])); for (const [y, i, kind, text] of S.events) assert.ok([0, 1, 2].includes(i) && ['sky', 'say'].includes(kind) && text && (!y || (y >= 1600 && y <= 2026)));
  for (const [, i, , text] of S.events.filter((e) => !e[0])) assert.ok(readFileSync(new URL('../rules/cards.json', import.meta.url), 'utf8').includes(text.match(/「(.+)」/)![1]), S.stars[i][0]);
  // 占星的說法都在發現之後
  for (const [y, i, kind] of real) if (kind === 'say') assert.ok(y >= S.stars[i][1]);
  for (const id of ['uranus', 'neptune', 'pluto']) assert.equal(solar.stars[id].length, 4);
});
