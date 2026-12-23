import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from 'astronomy-engine';
import { SolarTerm } from 'tyme4ts';
import { dayPage, trad } from '../src/atlas.ts';
import { cn, nextAt } from '../src/moon.ts';
import type { Profile } from '../src/natal.ts';
import { portrait } from '../src/portrait.ts';
import { S, daylight, monthOf, spanOf, sunAt, sunOf } from '../src/sun.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'female', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };
const iso = (q: Profile) => `${q.year}-${String(q.month).padStart(2, '0')}-${String(q.day).padStart(2, '0')}`;
const see = (q: Profile, date: string) => sunOf(q, portrait(q), dayPage(date, new Date()), date >= iso(q), { name: '囚', water: '低潮' });

test('規則檔齊全：二十四節氣、四季、十二個位置、出處', () => {
  assert.equal(new Set(S.terms).size, 24); assert.equal(S.seasons.length, 4); assert.equal(S.gocara.places.length, 12); assert.ok(S.gocara.places.every((x) => x.length === 3 && x.every(Boolean)));
  assert.deepEqual(S.gocara.smooth, [3, 6, 10, 11]); assert.ok([...S.quotes.map((q) => q.url), ...S.refs.map((r) => r[1]), S.suwen[1]].every((u) => u.startsWith('https://')));
  assert.deepEqual([spanOf('寅'), spanOf('巳'), spanOf('子')], [['立春', '驚蟄'], ['立夏', '芒種'], ['大雪', '小寒']]);
});

test('太陽黃經換出的節氣時刻與月支，和曆法庫獨立算出的一致', () => {
  for (let i = 0; i < 24; i++) { // tyme4ts 的 0 是前一年冬至
    const t = SolarTerm.fromIndex(2026, i), at = t.getJulianDay().getSolarTime(), utc = Date.UTC(at.getYear(), at.getMonth() - 1, at.getDay(), at.getHour(), at.getMinute(), at.getSecond()) - 288e5, name = trad(t.getName());
    assert.ok(Math.abs(nextAt(utc - 5 * 864e5, S.terms.indexOf(name) * 15, sunAt) - utc) < 12e4, name);
  }
  for (let i = 0; i < 60; i++) { const c = portrait({ ...p, year: 1930 + i, month: (i * 5) % 12 + 1, day: (i * 7) % 28 + 1, hour: (i * 11) % 24 }); assert.equal(monthOf(sunAt(Date.parse(c.utc))), c.bazi.pillars[1][1], String(i)); }
});

test('白天長度：台北夏至約 13 小時 40 分、冬至約 10 小時 35 分；極區為空', () => {
  const m = (a: number, b: number) => daylight(2026, a, b, 25.04, 121.56)! / 6e4;
  assert.ok(Math.abs(m(6, 21) - 821) < 5, String(m(6, 21))); assert.ok(Math.abs(m(12, 22) - 635) < 5, String(m(12, 22))); assert.ok(Math.abs(m(3, 20) - 727) < 5);
  assert.equal(daylight(2026, 6, 21, 75, 20), null); assert.ok(daylight(2026, 12, 22, -33.9, 151.2)! > 14 * 36e5);
});

test('三把尺讀同一個太陽；太陽回歸就在生日前後', () => {
  const r = see(p, '2026-12-23'); assert.deepEqual(r.birth, { months: ['巳'], west: ['金牛'], india: ['金牛'] }); assert.deepEqual(r.now, { month: '子', west: '摩羯', india: '射手' });
  assert.match(r.returns[0], /2027\/5\/1[78] \d\d:\d\d/); assert.match(r.returns[1], /立夏，2027\/5\/6/); assert.match(see(p, '1990-05-17').returns[0], /就在這一天 14:\d\d/);
  const back = nextAt(Date.parse('2027-01-01T00:00:00Z'), r.birthLon, sunAt); assert.ok(Math.abs(A.SearchSunLongitude(r.birthLon, new Date('2027-05-01T00:00:00Z'), 40)!.date.getTime() - back) < 12e4, cn(back).toISOString());
  assert.match(r.today.find((x) => x.school === '托勒密')!.text, /剛好一致/); assert.match(see(p, '2026-11-20').today.find((x) => x.school === '托勒密')!.text, /一邊是冬天，一邊還是秋天/);
});

test('時間不明、換節氣當天、南半球、還沒出生與隨機盤都不出錯', () => {
  const none = { hour: null, minute: null, gender: null }, u = see({ ...p, ...none }, '2026-12-23'); assert.equal(u.west.length, 0); assert.match(u.returns[0], /約 2027/);
  assert.deepEqual(see({ ...p, ...none, year: 2000, month: 2, day: 4 }, '2026-12-23').birth.months, ['丑', '寅']);
  assert.ok(see({ ...p, ...none, year: 2000, month: 2, day: 4 }, '2026-12-23').natal.slice(0, 2).every((x) => /換節氣/.test(x.text) && !/低潮/.test(x.text))); assert.match(see(p, '2026-12-23').natal[0].text, /低潮/);
  assert.match(see({ ...p, place: '雪梨', lat: -33.9, lon: 151.2, tz: 'Australia/Sydney' }, '2026-12-23').south, /南半球/); assert.equal(see(p, '1990-05-16').india.length, 0);
  const seen = new Set<string>(); for (let i = 0; i < 12; i++) see(p, `2026-${String(i + 1).padStart(2, '0')}-05`).india.forEach((c) => seen.add(/第 (\d+) 個/.exec(c.title)![1])); assert.equal(seen.size, 12);
  for (let i = 0; i < 40; i++) { const r = see({ ...p, year: 1930 + i * 2, month: (i * 5) % 12 + 1, day: (i * 7) % 28 + 1, ...(i % 5 ? { hour: (i * 11) % 24 } : none) }, `2026-${String(i % 12 + 1).padStart(2, '0')}-${String((i * 3) % 28 + 1).padStart(2, '0')}`); assert.ok(!/undefined|NaN|null/.test(JSON.stringify([r.natal, r.today, r.india, r.west, r.returns, r.quotes])), String(i)); }
});
