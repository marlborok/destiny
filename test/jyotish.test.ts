import test from 'node:test';
import assert from 'node:assert/strict';
import { J, ayanamsa, dashaYear, dashas, jyotish, nakshatraOf, sidereal, subPeriods } from '../src/jyotish.ts';
import type { Profile } from '../src/natal.ts';
import { portrait } from '../src/portrait.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: null, place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };
const near = (a: number, b: number, e: number) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`);
const Y = 365.25 * 864e5;

test('歲差值：官方定義 1956/3/21 為 23°15′，J2000 約 23.857°', () => {
  near(ayanamsa(new Date('1956-03-21T00:00:00Z')), 23.25, 0.006);
  near(ayanamsa(new Date('2000-01-01T12:00:00Z')), 23.8571, 0.0001);
});

test('月宿：27 宿等分、四足、主星輪替', () => {
  assert.deepEqual([J.nakshatras.length, new Set(J.nakshatras.map((n) => n[1])).size, J.lords.reduce((a, l) => a + l[1], 0)], [27, 27, 120]);
  const at = (x: number) => { const k = nakshatraOf(x); return [k.sanskrit, k.pada, k.lord]; };
  assert.deepEqual([at(0), at(13.34), at(53.4), at(359.99), at(120.1)], [['Ashvini', 1, '計都'], ['Bharani', 1, '金星'], ['Mrigashira', 1, '火星'], ['Revati', 4, '水星'], ['Magha', 1, '計都']]);
});

test('大運：起始餘額、總長與小運比例', () => {
  const d = dashas(360 / 27 / 2, 0); // 婁宿走到一半，計都 7 年剩 3.5 年
  assert.equal(d[0].lord, '計都'); near(d[0].end / Y, 3.5, 1e-6);
  assert.deepEqual(d.slice(1, 4).map((x) => [x.lord, Math.round((x.end - x.start) / Y)]), [['金星', 20], ['太陽', 6], ['月亮', 10]]);
  const s = subPeriods(d[1]);
  assert.equal(s[0].lord, '金星'); near((s[0].end - s[0].start) / Y, 20 * 20 / 120, 1e-6); near(s.at(-1)!.end, d[1].end, 1);
  for (const y of [1970, 1975, 2030]) { const now = dashaYear(d, 0, y); assert.ok(now.length && now.every((x) => x.subs.length && x.start >= 0)); }
});

test('命盤：與底色相連，時間不明時不硬排', () => {
  const j = portrait(p).jyotish;
  assert.equal(j.bodies.length, 9); near((j.bodies[8].lon - j.bodies[7].lon + 360) % 360, 180, 1e-6);
  assert.ok(j.moved > 0 && j.asc !== null && j.dashas!.length === 10);
  const u = portrait({ ...p, hour: null, minute: null }).jyotish;
  assert.ok(u.asc === null && u.dashas === null && u.bodies.every((b) => b.house === null) && u.statements.length >= 3 && !u.statements.some((s) => s.id.startsWith('JY-AS')));
  for (const s of [...j.statements, ...u.statements]) assert.ok(s.text && s.source && !/undefined|NaN/.test(s.title + s.basis + s.text));
});

test('角宿一（Chitra）附近是 Lahiri 的定錨：恆星黃經約 180 度', () => {
  // 太陽每年約 10 月 17 日進入恆星黃道的天秤，前後各差一天應跨過 180 度
  assert.ok(sidereal('太陽', new Date('2024-10-16T00:00:00Z')) < 180 && sidereal('太陽', new Date('2024-10-18T00:00:00Z')) > 180);
  assert.ok(jyotish({ utc: '2024-10-18T00:00:00Z', known: true }, 25, 121).bodies[0].sign === 6);
});

test('月宿的主神依《大集》97.4–5 的順序；古書形狀、《宿曜經》與近代象徵分開寫', () => {
  assert.deepEqual(J.nakshatras.map((n) => n[3]).slice(0, 5), ['雙馬醫神', '死神閻摩', '火神阿耆尼', '創造神梵天', '月神蘇摩']);
  assert.ok(J.nakshatras.every((n) => n.length === 7 && n.every(Boolean)));
  const of = (name: string) => J.nakshatras.find((n) => n[0] === name)!;
  assert.deepEqual([of('奎宿')[2], of('奎宿')[5], of('奎宿')[6]], ['鼓', '魚', '小艇']); assert.deepEqual([of('尾宿')[2], of('婁宿')[6]], ['獅尾', '馬頭']);
});
