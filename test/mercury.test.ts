import test from 'node:test';
import assert from 'node:assert/strict';
import { mercurySky, stories } from '../src/sky.ts';

const TAIPEI = { name: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' }, TOKYO = { name: '東京', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo' }, SINGAPORE = { name: '新加坡', lat: 1.35, lon: 103.82, tz: 'Asia/Singapore' };
const at = (s: string) => Date.parse(s + '+08:00');

test('水星：2026-12-28 台北看不到，說出下一段；看得到時說時間', () => {
  const s = mercurySky(TAIPEI, at('2026-12-28T14:00')); assert.ok(!s.visible && s.chart); assert.equal(s.title, '今天看不到水星，這是 2 月 3 日的天空'); assert.match(s.text, /下一段好時機是 2027 年 1 月 20 日到 2 月 11 日的傍晚。最高的一天，2 月 3 日.*面向西邊/); assert.equal(s.year.days[s.year.today][4], 0);
  assert.deepEqual(s.year.seasons.map((x) => x[0]), ['冬', '春', '夏', '秋']); assert.equal(new Date(s.year.start * 864e5).toISOString().slice(0, 10), '2026-11-07'); // 立冬
  const e = mercurySky(TAIPEI, at('2027-02-03T15:00')); assert.ok(e.visible); assert.match(e.title, /^今晚 6 點 \d+ 分，它在西邊的低空$/); assert.match((e as { next: string }).next, /到 2027 年 2 月 11 日為止/);
  const m = mercurySky(TAIPEI, at('2027-03-20T14:00')); assert.ok(m.visible); assert.match(m.title, /^明天早上 5 點 \d+ 分，它在東邊的低空$/); assert.match(m.text, /日出/);
  // 傍晚看完就說明晚；早上看完就說明天
  assert.match(mercurySky(TAIPEI, at('2027-02-03T19:30')).title, /^明晚/); assert.match(mercurySky(TAIPEI, at('2027-03-20T04:00')).title, /^今天早上/);
});
test('水星的一年：四季接得上、今天在第一季、標準一致', () => {
  for (const p of [TAIPEI, TOKYO, SINGAPORE]) for (let d = 0; d < 800; d += 47) {
    const s = mercurySky(p, at('2026-12-28T11:00') + d * 864e5), Y = s.year, where = `${p.name} +${d}`; assert.doesNotMatch(s.title + s.text, /undefined|NaN|null/, where);
    assert.ok(Y.today >= 0 && Y.today < Y.cuts[1], where); assert.equal(Y.days.length, Y.cuts[4]); assert.equal(Y.cuts[0], 0); Y.cuts.slice(1).forEach((c, i) => assert.ok(c - Y.cuts[i] >= 87 && c - Y.cuts[i] <= 96, where));
    for (const x of Y.days) { assert.ok(x.every(Number.isFinite)); if (x[4] & 1) assert.ok(x[0] >= 5, where); if (x[4] & 2) assert.ok(x[2] >= 5, where); }
    for (const i of [1, 2]) assert.equal(Y.seasons.reduce((a, q) => a + (q[i] as number), 0), Y.days.filter((x) => x[4] & i).length, where);
    assert.ok(s.chart && s.chart.star.alt >= 4.5, where); assert.equal(s.visible, [Y.today, Y.today + 1].some((i, n) => (Y.days[i][4] & 1 && n === 1) || (Y.days[i][4] & 2 && n === 0)), where); // 早上 11 點：只剩今天傍晚和明天清晨
  }
});
test('水星：每個交節日前後都算得出四季', () => { for (const day of ['02-03', '02-04', '02-05', '05-05', '05-06', '08-07', '08-08', '11-07', '11-08']) for (const y of [2027, 2028, 2060]) for (const h of ['00:01', '23:59']) { const Y = mercurySky(TAIPEI, at(`${y}-${day}T${h}`)).year; assert.ok(Y.today >= 0 && Y.today < Y.cuts[1], `${y}-${day}`); } });
test('水星：書上的「四時不出」在長安不會發生；古書的一輪和實際相差不到一小時', () => {
  const CHANGAN = { name: '長安', lat: 34.3, lon: 108.9, tz: 'Asia/Shanghai' }; let least = 99; for (let y = 1990; y <= 2003; y++) for (const q of mercurySky(CHANGAN, Date.UTC(y - 1, 10, 20)).year.seasons) least = Math.min(least, (q[1] as number) + (q[2] as number)); assert.ok(least >= 20 && least <= 22, String(least)); assert.match((stories.mercury.omen as string[])[2], /至少有 21 天/);
  const real = 1 / (1 / 87.96926 - 1 / 365.25636); assert.deepEqual(stories.mercury.rows.map((r) => Math.round((r[2] - real) * 1440)), [47, 5, 1, -11]);
  for (const [v, x] of [[9216 * 365.2502 / 29041, 115.9101], [2 * (57 + 44805 / 47632), 115.8813], [1577917828 / (17937060 - 4320000), 115.878], [46 * 365.2425 / 145, 115.87]]) assert.ok(Math.abs(v - x) < 1e-3, String(v));
});
