import test from 'node:test';
import assert from 'node:assert/strict';
import { J } from '../src/jyotish.ts';
import { learn } from '../src/learn.ts';
import { M } from '../src/maya.ts';
import type { Profile } from '../src/natal.ts';
import { axes, birthSide, converge, overview } from '../src/overview.ts';
import { portrait } from '../src/portrait.ts';
import { themes } from '../src/types.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'male', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };
const now = new Date(2026, 5, 10, 12);

test('規則檔：面向、門派卡、分頁都對得上', () => {
  assert.deepEqual(Object.keys(converge.axes).sort(), Object.keys(themes.axes).sort());
  assert.deepEqual([J.axes.length, M.axes.length], [27, 20]);
  for (const a of [...J.axes, ...M.axes]) if (a) assert.ok(themes.axes[a[0]] && Math.abs(a[1]) === 1);
  const ids = new Set(learn.cards.map((c: { id: string }) => c.id));
  for (const m of converge.meetings) { assert.ok(!m.tab === !m.use && [undefined, 'essence', 'time', 'moment'].includes(m.tab)); for (const [id] of m.voices) assert.ok(ids.has(id), id); }
  for (const l of Object.keys(converge.lordAreas)) assert.ok(J.lords.some((x) => x[0] === l));
});

test('同一生日再多派也只有一個方向，不因數量變成更可信', () => {
  const v = (pole: 1 | -1) => ({ id: '', school: 'bazi', title: '', pole });
  assert.deepEqual([birthSide([]), birthSide([v(1)]), birthSide([v(1), v(1), v(1)]), birthSide([v(1), v(-1)])], [null, 1, 1, 0]);
});

test('面向：五派都接上，只列各派的說法', () => {
  const all = axes(portrait(p));
  assert.equal(all.length, 10); assert.ok(all.flatMap((a) => a.birth).some((v) => v.school === 'jyotish'));
  for (const a of all) { assert.deepEqual(Object.keys(a), ['theme', 'poles', 'options', 'birth', 'side']); assert.ok(a.options.length === 2); }
});

test('總覽：三步都有，看時機寫今年；沒有出生時間、沒有性別也能看', () => {
  for (const x of [p, { ...p, hour: null, minute: null, gender: null }]) {
    const o = overview(x, now).overview;
    assert.equal(o.axes.length, 10); assert.deepEqual(o.steps.map((s) => s.tab), ['essence', 'time', 'moment']); assert.match(o.steps[1].status, /2026/);
  }
});
