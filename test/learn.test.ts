import test from 'node:test';
import assert from 'node:assert/strict';
import { dayIn, learn } from '../src/learn.ts';

test('門派卡欄位齊全，關係與課程都指向存在的卡', () => {
  const ids = new Set(learn.cards.map((c) => c.id));
  assert.equal(ids.size, learn.cards.length);
  for (const c of learn.cards) { assert.ok(c.region && learn.questions[c.question], c.id); for (const f of Object.keys(learn.fields)) assert.ok(c[f], `${c.id}.${f}`); }
  for (const q of Object.keys(learn.questions)) assert.ok(learn.cards.some((c) => c.question === q), q);
  for (const [a, b, type, text] of learn.relations) assert.ok(ids.has(a) && ids.has(b) && learn.relationTypes[type] && text, `${a}-${b}`);
  for (const l of learn.lessons) assert.ok(l.ask && l.cards.every((c) => ids.has(c)));
});

test('六個問題都有課；每張卡都有查證來源', () => {
  for (const q of Object.keys(learn.questions)) assert.ok(learn.lessons.some((l) => l.title.endsWith(learn.questions[q])), q);
  for (const id of ['ru', 'chan', 'kanyu']) assert.ok(learn.lessons.some((l) => l.cards.includes(id)) && learn.relations.some((r) => r.slice(0, 2).includes(id)), id);
  for (const c of learn.cards) { assert.ok(c.refs.length, c.id); for (const [name, url] of c.refs) assert.ok(name && new URL(url).protocol === 'https:', c.id); }
});

test('關係圖：每張卡一個位置，同一列不重疊；關係不重複', () => {
  const { lanes, at } = learn.map;
  assert.deepEqual(Object.keys(at).sort(), learn.cards.map((c) => c.id).sort());
  for (const [id, [lane, row, year, short, basis]] of Object.entries(at)) assert.ok(row < lanes[lane][1] && short && basis && (year === null || (year >= -2500 && year <= 2000)), id);
  assert.equal(new Set(Object.values(at).map(([lane, row, year]) => `${lane}|${row}|${year}`)).size, learn.cards.length);
  assert.equal(new Set(learn.relations.map(([a, b]) => [a, b].sort().join('|'))).size, learn.relations.length);
});

test('同一天的多種曆法', () => {
  assert.match(dayIn(2012, 12, 21).maya, /^4 Ajaw・3 K’ank’in（長曆 13\.0\.0\.0\.0）$/);
  const d = dayIn(2026, 12, 22);
  assert.deepEqual([d.lunar, d.pillars, d.term, d.sun], ['十一月十四', '丙午年 庚子月 庚午日', '冬至', '太陽在摩羯座']);
  assert.match(d.maya, /^9 Ix・.+（長曆 13\.0\.14\.3\.14）$/);
});
