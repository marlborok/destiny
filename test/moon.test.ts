import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from 'astronomy-engine';
import { PHASES, dayPage } from '../src/atlas.ts';
import { L, moonOf, nextAt, phaseIndex, signsOfDay } from '../src/moon.ts';
import type { Profile } from '../src/natal.ts';
import { portrait } from '../src/portrait.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'female', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };
const see = (q: Profile, date: string) => moonOf(portrait(q), dayPage(date, new Date()), date >= `${q.year}-${String(q.month).padStart(2, '0')}-${String(q.day).padStart(2, '0')}`);

test('規則檔齊全：八種月相、十二個位置、每段都有出處', () => {
  assert.equal(L.phases.length, 8); assert.equal(L.gocara.places.length, 12); assert.ok(L.gocara.places.every((x) => x.length === 3 && x.every(Boolean)));
  assert.deepEqual(L.gocara.smooth, [1, 3, 6, 7, 10, 11]); assert.ok([...L.quotes.map((q) => q.url), ...L.refs.map((r) => r[1]), L.gocara.url].every((u) => u.startsWith('https://')));
  // 新月、滿月是大潮，上下弦是小潮
  assert.deepEqual(L.phases.map((x) => x.tide.startsWith('接近') ? x.tide[2] : '-').join(''), '大-小-大-小-'); assert.equal(phaseIndex(359), 0); assert.equal(PHASES[phaseIndex(180)], '滿月');
});

test('換座時刻與下一次回歸：用簡單的等速月亮驗算', () => {
  const H = 36e5, start = Date.UTC(2026, 0, 1) - 8 * H, f = (ms: number) => (25 + (ms - start) / H * .5) % 360;
  assert.deepEqual(signsOfDay(start, f), [{ sign: 0, when: '10:00 以前' }, { sign: 1, when: '10:00 以後' }]);
  assert.deepEqual(signsOfDay(start, () => 40), [{ sign: 1, when: '' }]);
  assert.ok(Math.abs(nextAt(start, 20, f) - start - 710 * H) < 6e4); // 355 度，每小時半度
  // 真實的滿月與新月，和天文庫自己的搜尋結果一致
  for (const deg of [0, 180]) assert.ok(Math.abs(nextAt(start, deg, (ms) => A.MoonPhase(new Date(ms))) - A.SearchMoonPhase(deg, new Date(start), 40)!.date.getTime()) < 12e4);
});

test('從出生的月亮數到今天：出生那天是第 1 個，27 天多回到原位', () => {
  const born = see(p, '1990-05-17'); assert.ok(born.india.some((c) => c.title.includes('第 1 個'))); assert.match(born.returns.join(), /就在這一天/);
  const seen = new Set<string>(); for (let i = 0; i < 28; i++) { const d = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10); see(p, d).india.forEach((c) => seen.add(/第 (\d+) 個/.exec(c.title)![1])); }
  assert.equal(seen.size, 12);
});

test('時間不明、還沒出生、隨機盤都不出錯；八字與馬雅不硬連月亮', () => {
  const u = see({ ...p, hour: null, minute: null, gender: null }, '2026-12-23'); assert.equal(u.west.length, 0); assert.ok(u.india.length > 0 && !u.natal.some((x) => x.school === '紫微'));
  assert.equal(see(p, '1990-05-16').india.length, 0); assert.match(u.without, /八字.*馬雅/);
  for (let i = 0; i < 40; i++) {
    const m = see({ ...p, year: 1930 + i * 2, month: (i * 5) % 12 + 1, day: (i * 7) % 28 + 1, hour: i % 5 ? (i * 11) % 24 : null, minute: i % 5 ? 0 : null }, `2026-${String(i % 12 + 1).padStart(2, '0')}-${String((i * 3) % 28 + 1).padStart(2, '0')}`);
    assert.ok(!/undefined|NaN|null/.test(JSON.stringify([m.natal, m.today, m.india, m.west, m.returns])), String(i)); if (m.india.length) assert.ok(m.returns.length === 2);
  }
});
