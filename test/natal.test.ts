import test from 'node:test';
import assert from 'node:assert/strict';
import { angles, longitudes } from '../src/astro.ts';
import { checkBorn, natal, type Profile } from '../src/natal.ts';
import { portrait, relate, type Statement } from '../src/portrait.ts';
import { toInstant } from '../src/time.ts';

const taipei = { place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };
const at = (year: number, month: number, day: number, hour: number | null, minute: number | null = hour === null ? null : 0): Profile => ({ year, month, day, hour, minute, ...taipei });

test('J2000 太陽、火星視黃經', () => {
  const l = longitudes(new Date('2000-01-01T12:00:00Z'));
  assert.ok(Math.abs(l['太陽'] - 280.369) < 0.01 && Math.abs(l['火星'] - 327.963) < 0.01);
});

test('上升點:日出時約等於太陽位置', () => {
  // 2024-03-20 台北日出約 05:59,上升點與太陽應同在雙魚末/牡羊初
  const utc = new Date('2024-03-19T21:59:00Z');
  const d = Math.abs(((angles(utc, 25.04, 121.56).asc - longitudes(utc)['太陽'] + 540) % 360) - 180);
  assert.ok(d < 2, String(d));
});

test('台灣歷史夏令時間會扣回,八字時柱隨之改變', () => {
  assert.equal(toInstant({ year: 1975, month: 6, day: 1, hour: 11, minute: 30 }, 'Asia/Taipei').dstMinutes, 60);
  assert.equal(toInstant({ year: 1982, month: 6, day: 1, hour: 11, minute: 30 }, 'Asia/Taipei').dstMinutes, 0);
  assert.equal(natal(at(1975, 6, 1, 11, 30)).bazi.pillars[3][1], '巳');
  assert.equal(natal(at(1982, 6, 1, 11, 30)).bazi.pillars[3][1], '午');
});

test('不存在的日期說明原因；還沒到的生日不能排盤', () => {
  assert.throws(() => natal(at(1990, 2, 30, 10)), /1990 年 2 月只有 28 天/); assert.throws(() => natal(at(2000, 2, 30, 10)), /只有 29 天/);
  assert.throws(() => natal(at(1990, 13, 1, 10)), /月份/); assert.throws(() => natal(at(1899, 1, 1, 10)), /年份/);
  const now = new Date('2026-12-24T04:00:00Z'); // 台北中午 12 點
  for (const p of [at(2026, 12, 24, 11, 59), at(2026, 12, 24, null), at(1990, 11, 5, 10)]) checkBorn(p, now);
  for (const p of [at(2026, 12, 24, 12, 1), at(2026, 12, 25, null), at(2090, 1, 1, 0)]) assert.throws(() => checkBorn(p, now), /還沒到/);
});

test('時間不明:三柱、無上升宮位、月亮換座列出兩者', () => {
  const p = portrait(at(1982, 8, 4, null));
  assert.deepEqual(p.bazi.pillars, ['壬戌', '丁未', '己未']);
  assert.equal(p.astro.angles, null);
  assert.ok(p.astro.bodies.every((b) => b.house === null) && !p.statements.some((s) => s.id.startsWith('AS-上升')));
  assert.ok(!p.astro.aspects.some((a) => a.a === '月亮'));
  const days = Array.from({ length: 5 }, (_, i) => natal(at(1982, 8, 1 + i, null)).astro.bodies[1].signs.length);
  assert.ok(days.includes(2) && days.includes(1));
  assert.equal(natal(at(1982, 2, 4, null)).bazi.certainty, 0.5);
});

test('不合理的資料會被拒絕', () => {
  for (const bad of [at(1982, 2, 30, 1), at(1899, 1, 1, 1), at(1982, 1, 1, 24), { ...at(1982, 1, 1, 1), lat: 80 }, { ...at(1982, 1, 1, 1), tz: 'X/Y' }, { ...at(1982, 1, 1, 1), minute: null }]) assert.throws(() => natal(bad));
});

test('每張卡都有出處與依據,編號不重複', () => {
  for (let i = 0; i < 300; i++) {
    const { statements: s } = portrait(at(1940 + (i % 80), 1 + (i % 12), 1 + (i % 28), i % 24, 30));
    assert.ok(s.every((x) => x.source && x.basis && x.text && !/undefined/.test(JSON.stringify(x))));
    assert.equal(new Set(s.map((x) => x.id)).size, s.length);
    assert.ok(s.some((x) => x.school === 'bazi') && s.some((x) => x.school === 'astro'));
  }
});

test('對照:相近、相反、分歧、單方', () => {
  const s = (id: string, school: 'bazi' | 'ziwei' | 'astro', theme: string, pole: 1 | -1) => ({ id, school, theme, pole }) as Statement;
  const r = relate([s('1', 'bazi', 'change', 1), s('2', 'astro', 'change', 1), s('3', 'bazi', 'order', 1), s('4', 'astro', 'order', -1),
    s('5', 'bazi', 'action', 1), s('6', 'bazi', 'action', -1), s('7', 'astro', 'action', 1), s('8', 'astro', 'boundary', -1), s('9', 'ziwei', 'change', 1), s('10', 'ziwei', 'resource', 1), s('11', 'bazi', 'resource', -1)]);
  assert.deepEqual(Object.fromEntries(r.map((x) => [x.theme, x.type])), { change: '相近', order: '相反', action: '說法分歧', boundary: '只有一派談到', resource: '相反' });
});

test('換日切換：只有 23 點出生受影響，且只改日柱', () => {
  const late = at(1990, 5, 17, 23, 30), pair = (p: Profile) => [natal(p), natal({ ...p, dayBoundary: '00:00' })].map((n) => n.bazi.pillars);
  assert.deepEqual(pair(late), [['庚午', '辛巳', '癸未', '壬子'], ['庚午', '辛巳', '壬午', '壬子']]);
  for (const p of [at(1990, 5, 17, 22, 59), at(1990, 5, 18, 0, 0)]) { const [a, b] = pair(p); assert.deepEqual(a, b); }
  const c = portrait(late).compare!;
  assert.deepEqual(c.map((x) => x.pillars[2]), ['癸未', '壬午']);
  assert.equal(portrait(at(1990, 5, 17, 14)).compare, null);
  // 夏令時間：鐘面 23:30 實為 22:30，不屬子時
  assert.equal(portrait(at(1975, 6, 1, 23, 30)).compare, null);
  assert.throws(() => natal({ ...late, dayBoundary: 'x' as never }));
});
