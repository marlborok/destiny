import test from 'node:test';
import assert from 'node:assert/strict';
import { M, mayaBirth, mayaDay, mayaReturns } from '../src/maya.ts';
import { portrait } from '../src/portrait.ts';

test('換算：2012/12/21 與三次有報導的 8 B’atz’ 慶典', () => {
  const m = mayaDay(2012, 12, 21);
  assert.deepEqual([m.name, m.haab, m.long], ['4 Ajaw', '3 K’ank’in', '13.0.0.0.0']);
  for (const [y, mo, d] of [[2025, 1, 18], [2026, 6, 22], [2027, 3, 9]]) assert.equal(mayaDay(y, mo, d).kiche, '8 B’atz’');
});

test('長曆元日是 4 Ajaw 8 Kumk’u；260 天內不重複，閏日照算', () => {
  const zero = mayaDay(-3113, 8, 11);
  assert.deepEqual([zero.name, zero.haab, zero.long], ['4 Ajaw', '8 Kumk’u', '0.0.0.0.0']);
  const names = Array.from({ length: 260 }, (_, i) => mayaDay(2024, 1, 1 + i).name);
  assert.equal(new Set(names).size, 260);
  assert.equal(mayaDay(2024, 2, 29).n + 1, mayaDay(2024, 3, 1).n);
});

test('二十日名與十九個月齊全不重複', () => {
  assert.deepEqual([M.signs.length, M.months.length], [20, 19]);
  for (const k of [0, 1, 4]) assert.equal(new Set(M.signs.map((s) => s[k])).size, 20);
});

test('回歸日：同名同數、隔 260 天，第 73 次滿 52 年大輪', () => {
  const p = { year: 1990, month: 5, day: 17 }, birth = mayaDay(1990, 5, 17);
  const all = Array.from({ length: 60 }, (_, i) => mayaReturns(p, 1990 + i)).flat();
  assert.deepEqual(all.map((r) => r.count), all.map((_, i) => i + 1));
  assert.ok(all.every((r) => mayaDay(r.year, r.month, r.day).name === birth.name));
  const round = all.filter((r) => r.round);
  assert.deepEqual([round.length, round[0].count, mayaDay(round[0].year, round[0].month, round[0].day).haab], [1, 73, birth.haab]);
  assert.equal(mayaReturns(p, 1989).length, 0);
});

test('底色：馬雅曆獨立呈現，不混進其他派的對照', () => {
  const P = portrait({ year: 1990, month: 5, day: 17, hour: null, minute: null, gender: null, place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' });
  assert.ok(P.maya.statement.text && P.maya.statement.source && !P.statements.some((s) => s.id === P.maya.statement.id));
  assert.equal(mayaBirth({ year: 1990, month: 5, day: 17, hour: null }).name, P.maya.name);
});
