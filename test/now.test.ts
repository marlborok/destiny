import test from 'node:test';
import assert from 'node:assert/strict';
import { dayPage } from '../src/atlas.ts';
import type { Profile } from '../src/natal.ts';
import { N, influence, tideLevel, yearTide } from '../src/now.ts';
import { axes } from '../src/overview.ts';
import { portrait } from '../src/portrait.ts';
import { themes } from '../src/types.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'male', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };
const see = (q: Profile, date: string) => { const c = portrait(q); return influence(q, c, dayPage(date, new Date()), axes(c)); };
const titles = (r: ReturnType<typeof see>, id: string) => r.layers.find((l) => l.id === id)!.items.map((x) => x.title).join('|');

test('規則檔齊全：每個面向剛好出現一次', () => {
  assert.deepEqual(Object.values(N.facets).flat().sort(), Object.keys(themes.axes).sort());
  assert.deepEqual(Object.keys(N.touch).sort(), Object.keys(themes.axes).sort());
  for (const g of Object.values(N.interplay)) assert.equal(Object.values(g).filter(Boolean).length, 3);
});

test('旺相休囚死：以春天為例，木旺火相水休金囚土死', () => {
  assert.equal([...'木火水金土'].map((e) => N.tide[tideLevel(e, '木')][0]).join(''), '旺相休囚死');
  assert.equal([...'水木金土火'].map((e) => N.tide[tideLevel(e, '水')][0]).join(''), '旺相休囚死');
});

test('四季與四立前 18 天的土', () => {
  const s = (y: number, m: number, d: number) => yearTide({ year: y, month: m, day: d }).season;
  assert.deepEqual([s(2026, 2, 3), s(2026, 2, 4), s(2026, 4, 1), s(2026, 5, 1), s(2026, 5, 5), s(2026, 12, 23), s(2026, 1, 10)], ['土', '木', '木', '土', '火', '水', '水']);
  const t = yearTide({ year: 2026, month: 12, day: 23 }); assert.equal(t.parts.length, 8); assert.ok(t.at > 0.85 && t.at < 0.9); assert.ok(Math.abs(t.parts[7].to - 1) < 1e-9);
});

test('換年的界線各派分開：立春、正月初一、生日', () => {
  // 2026 立春 2/4、正月初一 2/17、生日 5/17
  assert.match(titles(see(p, '2026-02-03'), 'year'), /流年乙巳/); assert.match(titles(see(p, '2026-02-05'), 'year'), /流年丙午/);
  const age = (d: string, s: string) => see(p, d).layers[1].items.find((x) => x.school === s)!.basis;
  assert.deepEqual([age('2026-02-16', 'ziwei'), age('2026-02-17', 'ziwei')], ['虛歲 36 歲', '虛歲 37 歲']);
  assert.deepEqual([age('2026-05-16', 'astro'), age('2026-05-17', 'astro')], ['滿 35 歲的這一年', '滿 36 歲的這一年']);
});

test('同一天對不同命盤給不同的話；馬雅日名滿 260 天回來', () => {
  const a = see(p, '2026-12-23'), b = see({ ...p, year: 1975, month: 11, day: 2 }, '2026-12-23');
  assert.notDeepEqual(a.layers[3].items.slice(0, 2).map((x) => x.text), b.layers[3].items.slice(0, 2).map((x) => x.text));
  assert.match(titles(see(p, '1991-02-01'), 'day'), /和你出生那天同名/);
});

test('出生前、出生當天、時間與性別不明，以及隨機盤都不會出錯', () => {
  assert.equal(see(p, '1990-05-16').layers.length, 0); assert.equal(see(p, '1990-05-17').layers.length, 4);
  const u = see({ ...p, hour: null, minute: null, gender: null }, '2026-12-23');
  assert.ok(u.layers.every((l) => l.items.every((x) => x.school !== 'ziwei' && x.school !== 'jyotish')) && u.layers[0].items.length === 0);
  for (let i = 0; i < 60; i++) {
    const q = { ...p, year: 1930 + i, month: (i * 5) % 12 + 1, day: (i * 7) % 28 + 1, hour: (i * 11) % 24, gender: i % 2 ? 'male' as const : 'female' as const };
    const r = see(q, `2026-${String(i % 12 + 1).padStart(2, '0')}-${String((i * 3) % 28 + 1).padStart(2, '0')}`);
    assert.ok(!/undefined|NaN|null年/.test(JSON.stringify(r.layers) + JSON.stringify(r.threads)), JSON.stringify(q)); assert.equal(r.threads.length, 7);
  }
});
