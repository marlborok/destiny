import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SolarDay } from 'tyme4ts';
import { earthSky, stories } from '../src/sky.ts';

const TAIPEI = { name: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' }, SINGAPORE = { name: '新加坡', lat: 1.35, lon: 103.82, tz: 'Asia/Singapore' }, TOKYO = { name: '東京', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo' };
const at = (s: string) => Date.parse(s + '+08:00'), S = stories.earth as any, DAY = 864e5, WEEK = '日月火水木金土', OLD = '土木火日金水月', js = readFileSync(new URL('../web/earth.js', import.meta.url), 'utf8');
const LODGES = '角亢氐房心尾箕斗牛女虛危室壁奎婁胃昴畢觜參井鬼柳星張翼軫'; // 程式庫有幾個字是簡體，所以比對次序
const every = (s: string, step: number) => Array.from({ length: 7 }, (_, k) => s[(s.indexOf('日') + step * k) % 7]).join('');

test('地球：2026-12-28 台北', () => {
  const s = earthSky(TAIPEI, at('2026-12-28T14:00')); assert.deepEqual(s.today, { week: 1, lodge: '畢' }); assert.equal(s.title, '天狼星，每天早 4 分鐘'); assert.match(s.text, /今晚 6 點 42 分，天狼星從東邊升起/);
  assert.deepEqual(s.rises.map((r) => r.slice(0, 2)), [['12 月 28 日', '晚上 6:42'], ['12 月 29 日', '晚上 6:38'], ['12 月 30 日', '晚上 6:34'], ['1 月 4 日', '晚上 6:14'], ['1 月 27 日', '下午 4:44']]); assert.match(s.rises[4][2], /已經在天上/);
  assert.equal(s.speed, 1517); assert.match(s.more[1][1], /2028 年 7 月 7 日的月偏食/);
});
test('地球：星期和星宿照選的地點算；和農曆程式庫每一天都相同', () => {
  for (let d = 0; d < 400; d += 13) { const t = at('2026-12-28T12:00') + d * DAY, u = new Date(t), day = SolarDay.fromYmd(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate()), T = earthSky(TAIPEI, t).today; assert.equal(T.week, day.getWeek().getIndex()); assert.equal(LODGES.indexOf(T.lodge), day.getLunarDay().getTwentyEightStar().getIndex()); }
  // 同一刻，東京已經是隔天
  const late = at('2026-12-28T23:30'); assert.equal(earthSky(TAIPEI, late).today.week, 1); assert.equal(earthSky(TOKYO, late).today.week, 2);
});
test('地球：一年四季、不同地點，都說得通，而且每天早約 4 分鐘', () => {
  const minutes = (s: string) => { const [, p, h, m] = s.match(/(\S+) (\d+):(\d+)/)!; return (+h % 12 + (p === '凌晨' ? 0 : 12)) * 60 + +m; }; let none = 0, all = 0;
  for (const p of [TAIPEI, SINGAPORE, TOKYO]) for (let d = 0; d < 365; d += 15) {
    const s = earthSky(p, at('2026-12-28T12:00') + d * DAY), where = `${p.name} +${d}`; all++; assert.doesNotMatch(JSON.stringify(s), /undefined|NaN/, where); assert.match(s.more[0][1], /日落/); if (!s.star) { none++; continue; }
    const m = s.rises.map((r) => minutes(r[1])); [1, 2, 7, 30].forEach((n, i) => assert.ok(Math.abs(m[0] - m[i + 1] - n * 3.93) < 2, `${where} ${n}`)); assert.equal(s.rises[0][2], '', where);
  }
  assert.ok(none < all * .1, `${none}/${all}`);
});
test('星期的順序：每小時輪一顆、每天跳三格；換了排法就對不上', () => {
  assert.equal(every(OLD, 24 % 7), WEEK); assert.equal(every('土木火日水金月', 3), '日月火金木水土'); assert.equal(every('土木火金水日月', 3), '日木水土金月火');
  const all = (s: string): string[] => (s ? [...s].flatMap((c, i) => all(s.slice(0, i) + s.slice(i + 1)).map((t) => c + t)) : ['']), good = all(WEEK).filter((o) => every(o, 3) === WEEK);
  assert.equal(good.length, 7); for (const o of good) assert.ok((OLD + OLD).includes(o), o); // 同一圈，只是起頭不同
  assert.match(js, /OLD = '土木火日金水月'/); assert.match(js, /WEEK = '日月火水木金土'/);
  // 瓦倫斯的例子：夜裡從水星數起，早上第一個小時是太陽
  assert.equal(S.hours, Array.from({ length: 24 }, (_, i) => OLD[(OLD.indexOf('水') + i) % 7]).join('')); assert.equal(S.hours[12], '日');
});
test('地球頁上的日期與內容', () => {
  const week = (y: number, m: number, d: number) => { const n = Math.floor((14 - m) / 12), Y = y + 4800 - n, M = m + 12 * n - 3; return (d + Math.floor((153 * M + 2) / 5) + 365 * Y + Math.floor(Y / 4) - 32083 + 1) % 7; }; // 儒略曆
  assert.deepEqual([week(60, 2, 6), week(120, 2, 8), week(484, 6, 21), week(1004, 3, 12)], [3, 3, 4, 0]);
  assert.equal(new Set(S.lodges.join('')).size, 28); assert.ok(S.lodges.every((r: string) => r.length === 7)); assert.deepEqual(S.lodges.map((r: string) => r[0]), ['房', '虛', '昴', '星']);
  assert.deepEqual(S.names.map((r: string[]) => r[0]).join(''), WEEK); assert.doesNotMatch(JSON.stringify(S), /只有一種排法/); assert.equal(S.places.length, 5);
  for (const [name, url] of S.refs) assert.ok(name && new URL(url).protocol.startsWith('http'));
  for (const [, key] of js.matchAll(/\bD\.([a-z]\w+)/g)) assert.ok(key in S, key);
});
