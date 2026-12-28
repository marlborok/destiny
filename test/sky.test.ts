import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { api } from '../src/api.ts';
import { apart, giantsSky, marsSky, planets, stories, venusSky } from '../src/sky.ts';

const TAIPEI = { name: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' }, SYDNEY = { name: '雪梨', lat: -33.87, lon: 151.21, tz: 'Australia/Sydney' };
const at = (s: string) => Date.parse(s + '+08:00');

test('2026-12-28 台北：升起時間、旁邊的月亮與木星、位置', () => {
  const s = marsSky(TAIPEI, at('2026-12-28T14:00'));
  assert.ok(s.visible && s.chart); assert.equal(s.title, '今晚 9 點 51 分，它從東邊升起'); assert.match(s.text, /今晚 11 點 30 分面向東邊，它在地平線上約兩個拳頭高.*月亮就在它旁邊.*木星/); assert.equal(s.chart.home, '獅子座');
  // 軒轅十四的地平座標：由赤經赤緯與恆星時另外算
  const reg = s.chart.stars.find((x) => x.name === '軒轅十四')!; assert.ok(Math.abs(reg.az - 90.9) < .2 && Math.abs(reg.alt - 30.9) < .2, `${reg.az} ${reg.alt}`);
  // 月亮亮面那一側的點，離月亮 3 度
  assert.ok(Math.abs(apart(s.chart.moon!, s.chart.moon!.sun) - 3) < .2);
});

test('衝的日期與已知的相同；軌道資料一定涵蓋下一次衝', () => {
  const s = marsSky(TAIPEI, at('2026-12-28T14:00')); assert.match(s.trend.next, /2027 年 2 月 19 日，相距約 1\.01 億公里/); assert.equal(s.trend.title, '它正在越來越近');
  const l = marsSky(TAIPEI, at('2027-06-10T12:00')); assert.match(l.trend.next, /2029 年 3 月 25 日/); assert.equal(l.trend.title, '它正在越來越遠');
  for (let y = 2026; y < 2036; y++) for (const m of ['01', '05', '09']) {
    const o = marsSky(TAIPEI, at(`${y}-${m}-20T12:00`)).orbit, i = o.opposition; assert.ok(i >= 0 && i < o.km.length, `${y}-${m}`);
    const near = o.km.slice(Math.max(0, i - 6), i + 7); assert.ok(o.km[i] - Math.min(...near) < .05, `${y}-${m}：衝的前後應該是最近的時候`);
  }
});

test('看不到的時候說什麼時候再看得到；看得到的時候一定夠高、夠暗', () => {
  const s = marsSky(TAIPEI, at('2028-03-20T12:00')); assert.ok(!s.visible && s.chart === null); assert.equal(s.title, '最近看不到火星'); assert.match(s.text, /大約從 2028 年 \d+ 月 \d+ 日起，才會在天亮前的東/);
  let seen = 0, hidden = 0;
  for (const p of [TAIPEI, SYDNEY]) for (let d = 0; d < 800; d += 23) {
    const r = marsSky(p, at('2026-12-28T03:00') + d * 864e5); assert.doesNotMatch(r.title + r.text, /undefined|NaN|null/); r.visible ? seen++ : hidden++;
    if (r.chart) assert.ok(r.chart.star.alt >= 10 && r.chart.star.az >= 0 && r.chart.star.az < 360, r.title); if (r.chart?.moon) assert.ok(Number.isFinite(r.chart.moon.sun.az) && Number.isFinite(r.chart.moon.sun.alt));
  }
  assert.ok(seen > 40 && hidden > 10, `${seen} ${hidden}`);
  // 合日前後只有一段連續的看不到，不會忽有忽無
  for (const p of [TAIPEI, SYDNEY]) { let turns = 0, last = true; for (let d = 300; d < 640; d += 2) { const v = marsSky(p, at('2026-12-28T12:00') + d * 864e5).visible; if (v !== last) turns++; last = v; } assert.equal(turns, 2, p.name); }
});

test('金星：下合日期與已知的相同，八年五次', () => {
  const s = venusSky(TAIPEI, at('2026-12-28T14:00')); assert.ok(s.visible && s.chart); assert.match(s.title, /^明天凌晨 3 點 \d+ 分，它從東邊升起$/); assert.match(s.text, /面向東南邊/);
  assert.deepEqual(s.meet.map((m) => m[1]), ['2026 年 10 月 24 日', '2028 年 6 月 1 日', '2030 年 1 月 6 日', '2031 年 8 月 11 日', '2033 年 3 月 21 日']);
  // 八年後回到幾乎一樣的位置
  const n = s.rose.length; assert.ok(Math.hypot(s.rose[n - 2] - s.rose[0], s.rose[n - 1] - s.rose[1]) < .06);
});

test('金星的一輪：天數相加正確、今天在裡面、早晚分得對', () => {
  for (const p of [TAIPEI, SYDNEY]) for (let d = 0; d < 1200; d += 41) {
    const now = at('2026-12-28T12:00') + d * 864e5, s = venusSky(p, now), [, , segs, sum] = s.real as [string, string, number[], number], where = `${p.name} +${d}`;
    assert.doesNotMatch(s.title + s.text, /undefined|NaN|null/); assert.equal(segs.reduce((a, b) => a + b), sum, where); assert.ok(segs.every((x) => x > 0) && sum > 565 && sum < 605, `${where} ${segs} ${sum}`);
    const c = new Date(now + (p === SYDNEY ? 11 : 8) * 36e5), today = `${c.getUTCFullYear()} 年 ${c.getUTCMonth() + 1} 月 ${c.getUTCDate()} 日`;
    if (p === TAIPEI) assert.equal(s.loop[s.today]?.[0], today, where); else assert.ok(s.loop[s.today], where);
    const tag = s.loop[s.today][6]; if (s.chart) { assert.ok(s.chart.star.alt >= 5, where); assert.equal(s.chart.star.az > 180 ? 'pm' : 'am', tag, where); }
    for (const l of s.loop) assert.ok(l.flat().every((x) => typeof x === 'string' || Number.isFinite(x)), where);
  }
});

test('恆星與連線資料完整；故事的圖與出處都在', () => {
  for (const [ra, dec, mag] of planets.stars) assert.ok(ra >= 0 && ra < 360 && Math.abs(dec) < 90 && mag > -2 && mag < 5);
  for (const list of Object.values(planets.lines)) for (const i of list.flat()) assert.ok(planets.stars[i]);
  for (const { places, refs, title, tease } of Object.values(stories) as any[]) {
    assert.ok(title && tease); for (const [lon, lat, name, text] of places ?? []) assert.ok(lon >= 0 && lon < 360 && Math.abs(lat) <= 90 && name && text);
    for (const [name, url] of refs) assert.ok(name && /^https?:$/.test(new URL(url).protocol));
  }
  assert.equal(stories.mars.colors.length, 5); for (const f of ['mars-map.jpg', 'mars-nasa.jpg', 'venus-map.jpg', 'venus-globe.jpg', 'jupiter-map.jpg', 'giants-globe.jpg', 'mercury-map.jpg', 'mercury-globe.jpg', 'pluto-map.jpg', 'pluto-globe.jpg', 'uranus-globe.jpg', 'neptune-globe.jpg', 'moon-map.jpg', 'moon-globe.jpg', 'moon-small.jpg', 'sun-globe.jpg', 'milky-sky.jpg', 'milky-core.jpg', 'milky-face.jpg', 'milky-globe.jpg']) assert.ok(existsSync(new URL(`../web/planets/${f}`, import.meta.url)), f);
});

test('地點與日期都要檢查', () => {
  for (const place of [-1, 999, '0', undefined, null, {}]) assert.throws(() => api('POST /api/sky', { planet: 'venus', place }), /地點不正確/);
  for (const when of ['2026', 1e18, {}]) assert.throws(() => api('POST /api/sky', { planet: 'venus', place: 0, at: when }), /日期超出範圍/);
  for (const planet of [undefined, 'pluto', '__proto__', 1]) assert.throws(() => api('POST /api/sky', { planet, place: 0 }), /沒有這顆星/);
});

const BORN = { year: 1990, month: 11, day: 5 };
test('木星與土星：2026-12-28 台北兩顆都看得到', () => {
  const s = giantsSky(TAIPEI, at('2026-12-28T14:00'), null), [j, t] = s.each; assert.equal(s.hands, null); assert.equal(s.today, '2026-12-28');
  assert.equal(j.title, '今晚 8 點 54 分，它從東邊升起'); assert.equal(j.chart!.home, '獅子座'); assert.match(j.next!, /2027 年 2 月 11 日/);
  assert.match(t.title, /^今晚天黑後，它已經在/); assert.match(t.text, /斜 6 度.*落下/); assert.match(t.next!, /2027 年 10 月 18 日/);
});
test('木星與土星：整年都給得出說法，看得到時高過 10 度', () => {
  for (let d = 0; d < 760; d += 38) for (const x of giantsSky(d % 76 ? TAIPEI : SYDNEY, at('2026-12-28T12:00') + d * 864e5, null).each) { assert.ok(x.title && x.text, `${x.name} +${d}`); assert.equal(!!x.chart, x.visible); if (x.chart) assert.ok(x.chart.star.alt >= 10); }
});
test('兩根指針：回到原點的年齡、方向，和天文程式庫直接算的一致', () => {
  const now = at('2026-12-28T14:00'), H = giantsSky(TAIPEI, now, BORN).hands!; assert.equal(H.now, 36 * 12 + 1); assert.equal(H.jupiter.path.length, 1201);
  const lon = (b: A.Body, ms: number) => A.Ecliptic(A.GeoVector(b, new Date(ms), true)).elon, off = (a: number, b: number) => Math.abs(((a - b + 540) % 360 + 360) % 360 - 180);
  for (const [K, body, low, high, laps] of [[H.jupiter, A.Body.Jupiter, 11.3, 12.6, 8], [H.saturn, A.Body.Saturn, 28.3, 30, 3]] as const) {
    assert.equal(K.laps.length, laps); assert.ok(K.laps[0][0] >= low && K.laps[0][1] <= high, String(K.laps[0]));
    for (const y of [12, 36, 60, 99]) assert.ok(off(K.start + K.path[y * 12], lon(body, Date.UTC(1990 + y, 10, 5, 4))) < .2);
    for (const [a, b] of K.laps) for (const y of [a, b]) assert.ok(off(lon(body, Date.UTC(1990, 10, 5, 4) + y * 365.2425 * 864e5), K.start) < .6);
  }
  // 各種生日：第一圈都落在該有的年齡，31 日與閏日也算得出來；過了生日才加一歲
  for (const [year, month, day] of [[1900, 1, 1], [1924, 2, 29], [1961, 2, 4], [1988, 1, 31], [2015, 8, 31], [2026, 12, 28]]) { const K = giantsSky(TAIPEI, now, { year, month, day }).hands!; assert.ok(K.jupiter.laps[0][0] > 11 && K.jupiter.laps[0][1] < 13); assert.ok(K.saturn.laps[0][0] > 28 && K.saturn.laps[0][1] < 30.5); assert.ok(K.jupiter.laps.length >= 5 && K.saturn.laps.length >= 2 && K.now >= 0 && K.now <= 1200); }
  assert.equal(giantsSky(TAIPEI, now, { year: 2000, month: 12, day: 28 }).hands!.now, 312); assert.equal(giantsSky(TAIPEI, now, { year: 2000, month: 12, day: 29 }).hands!.now, 311);
});
test('木星與土星的會合：每個日期都對得上，大約二十年一次', () => {
  const lon = (b: A.Body, ms: number) => A.Ecliptic(A.GeoVector(b, new Date(ms), true)).elon, { meet } = stories.giants; assert.equal(meet.length, 12);
  meet.forEach(([d, x], i) => { const ms = Date.parse(d + 'T12:00Z'), j = lon(A.Body.Jupiter, ms); assert.ok(Math.abs(j - lon(A.Body.Saturn, ms)) < .15, d); assert.ok(Math.abs(j - x) < .3, d); if (i) assert.ok(Math.abs((ms - Date.parse(meet[i - 1][0])) / 864e5 / 365.25 - 19.86) < 1.3, d); });
});
test('生日不正確時不計算指針', () => { assert.throws(() => api('POST /api/sky', { planet: 'giants', place: 0, profile: { year: 1990, month: 13 } }), /出生/); });
