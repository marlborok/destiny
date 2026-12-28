import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { moonTilt, pairSky, solar, stories } from '../src/sky.ts';

const TAIPEI = { name: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' }, SINGAPORE = { name: '新加坡', lat: 1.35, lon: 103.82, tz: 'Asia/Singapore' }, TOKYO = { name: '東京', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo' }, SYDNEY = { name: '雪梨', lat: -33.87, lon: 151.21, tz: 'Australia/Sydney' }, HELSINKI = { name: '赫爾辛基', lat: 60.17, lon: 24.94, tz: 'Europe/Helsinki' };
const at = (s: string) => Date.parse(s + '+08:00'), S = stories.pair, DAY = 864e5, MONTH = 29.530588, js = readFileSync(new URL('../web/pair.js', import.meta.url), 'utf8');

test('太陽和月亮：2026-12-28 台北，下一次滿月與接下來的日月食', () => {
  const s = pairSky(TAIPEI, at('2026-12-28T14:00')); assert.equal(s.title, '1 月 22 日傍晚，去看站著的兔子'); assert.match(s.text, /傍晚 5:17 從東邊升起，5:30 日落.*今晚 9 點 54 分升起/);
  assert.deepEqual(s.eclipses.map((e) => [e.date, e.kind, e.total]), [['2028 年 7 月 7 日', '月偏食', false], ['2029 年 1 月 1 日', '月全食', true], ['2029 年 12 月 21 日', '月全食', true], ['2030 年 6 月 1 日', '日偏食', false], ['2031 年 5 月 21 日', '日偏食', false]]);
  assert.match(s.eclipses[1].text, /^前一天晚上 11:07 到凌晨 2:36，其中凌晨 12:15 到 1:28 整個變成暗紅色/); assert.match(s.eclipses[2].text, /還沒結束，月亮就落下/);
});
test('太陽和月亮：和 NASA 的日月食時刻相同（世界時，差兩分鐘以內）', () => {
  const s = pairSky(SYDNEY, at('2026-12-28T14:00')), near = (ms: number, iso: string) => assert.ok(Math.abs(ms - Date.parse(iso)) < 2 * 6e4, iso);
  near(s.eclipses.find((e) => e.kind === '月偏食')!.ms, '2028-07-06T18:20:00Z'); near(s.eclipses.find((e) => e.kind === '月全食')!.ms, '2028-12-31T16:52:00Z');
  // 2028 年 7 月 22 日的日全食經過雪梨
  assert.match(s.eclipses.find((e) => e.kind === '日全食')!.text, /其中下午 1:59 到 2:03 整個遮住/);
});
test('太陽和月亮：換地點、換日期都說得通', () => {
  for (const p of [TAIPEI, SINGAPORE, TOKYO, SYDNEY, HELSINKI]) for (let d = 0; d < 800; d += 61) {
    const now = at('2026-12-28T03:00') + d * DAY, s = pairSky(p, now), where = `${p.name} +${d}`, all = s.title + s.text + s.eclipses.map((e) => e.text).join('');
    assert.doesNotMatch(all, /undefined|NaN|null|約成|到 [凌清上中下傍晚]/, where); assert.equal(s.chart, null); assert.equal(s.tilt.length, 3); assert.ok(s.eclipses.length >= 4, where);
    s.eclipses.forEach((e, i) => { assert.ok(e.ms > now - DAY && (!i || e.ms > s.eclipses[i - 1].ms), where); assert.equal(e.kind.startsWith('日'), e.text.includes('濾光鏡'), where); });
    assert.equal(/站著/.test(s.title), /耳朵朝上/.test(s.text), where);
  }
});
test('月亮轉的方向：北半球升起時往左斜、落下時往右斜；南半球在天頂附近是倒過來的', () => {
  for (const [p, sign] of [[TAIPEI, 1], [TOKYO, 1]] as const) for (let d = 0; d < 360; d += 30) { const [rise, top, set] = pairSky(p, at('2026-12-28T14:00') + d * DAY).tilt; assert.ok(rise * sign > 20 && rise < 110, `${p.name} ${rise}`); assert.ok(set * sign < -20 && set > -110, `${p.name} ${set}`); assert.ok(Math.abs(top) < 35, `${p.name} ${top}`); }
  assert.ok(Math.abs(pairSky(SYDNEY, at('2026-12-28T14:00')).tilt[1]) > 140);
  // 用另一個方法核對：月亮的北極點和月亮中心，換成地平座標再比方向
  const o = new A.Observer(25.04, 121.56, 0), ms = at('2027-01-22T20:00'), t = new Date(ms), q = A.Equator(A.Body.Moon, t, o, false, true), n = A.RotationAxis(A.Body.Moon, t).north, c = A.VectorFromSphere(new A.Spherical(q.dec, q.ra * 15, 1), A.MakeTime(t));
  const hor = (k: number) => A.HorizonFromVector(A.RotateVector(A.Rotation_EQJ_HOR(A.MakeTime(t), o), new A.Vector(c.x + n.x * k, c.y + n.y * k, c.z + n.z * k, A.MakeTime(t))), null as unknown as string), a = hor(0), b = hor(.004);
  const left = -(((b.lon - a.lon + 540) % 360) - 180) * Math.cos(a.lat * Math.PI / 180); assert.ok(Math.abs(Math.atan2(left, b.lat - a.lat) * 180 / Math.PI - moonTilt(ms, o)) < 1.5);
});
test('頁面上的數字：81 個月、一個月幾天、日月食的機會、看起來的大小', () => {
  assert.deepEqual([Math.round(81 * MONTH), 81 * 5, 2392 * 5, 46 * 260, 135 * 3, 23 * 3], [2392, 405, 11960, 11960, 405, 69]); assert.ok(Math.abs(49 * MONTH - 1447) < Math.abs(81 * MONTH - 2392));
  const real = [2392 / 81, 29 + 499 / 940, 2392 / 81, 29 + 31 / 60 + 50 / 3600 + 8 / 216000 + 20 / 12960000, 1577917828 / 53433336]; S.months.forEach(([name, , v], i) => assert.ok(Math.abs(v - real[i]) < 1e-6, name));
  assert.match(js, /MONTH = 29\.530588, TIMES = 400\.6, FAR = 389/); assert.equal(Math.round(A.KM_PER_AU / 384400), 389); assert.equal((135 / 23).toFixed(2), '5.87');
  let sun = [9, 0], moon = [9, 0]; const wide = (r: number, km: number) => 2 * Math.asin(r / km) * 180 / Math.PI, grow = (x: number[], v: number) => [Math.min(x[0], v), Math.max(x[1], v)];
  for (let ms = Date.UTC(2020, 0, 1); ms < Date.UTC(2039, 0, 1); ms += DAY / 2) { const t = new Date(ms); sun = grow(sun, wide(696000, A.GeoVector(A.Body.Sun, t, true).Length() * A.KM_PER_AU)); moon = grow(moon, wide(1737.4, A.GeoMoon(t).Length() * A.KM_PER_AU)); }
  assert.deepEqual([...sun, ...moon].map((v) => v.toFixed(2)), ['0.52', '0.54', '0.49', '0.56']);
});
test('太陽和月亮的內容：入口有兩個去處；六個傳統的欄位齊全', () => {
  for (const id of ['sun', 'moon']) { assert.equal(solar.stars[id].length, 5); assert.match(solar.stars[id][4], /今日/); }
  assert.equal(S.kings.length, 6); for (const [name, src, sun, moon] of S.kings) { assert.ok(name && src); for (const c of [sun, moon]) assert.ok(['king', 'she', 'he', 'none'].includes(c[0]) && c.length === 3); }
  // 頁面用到的每一段文字都有
  for (const [, key] of js.matchAll(/\b[DS]\.([a-z]\w+)/g)) assert.ok(key in S, key);
});
