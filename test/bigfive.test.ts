import test from 'node:test';
import assert from 'node:assert/strict';
import { bigfive, checkAnswers, score } from '../src/bigfive.ts';

const fill = (v: number) => Array<number>(50).fill(v);

test('正反向題數與 IPIP 官方計分表相同', () => {
  assert.equal(new Set(bigfive.items.map((x) => x[0])).size, 50);
  assert.deepEqual([0, 1, 2, 3, 4].map((k) => bigfive.items.filter((x, i) => i % 5 === k && x[1] === 1).length), [5, 6, 6, 2, 7]);
});

test('計分：極端、中間與亂填', () => {
  const high = bigfive.items.map((x) => (x[1] === 1 ? 5 : 1)), low = high.map((v) => 6 - v);
  assert.ok(score(high).scores.every((s) => s.mean === 5 && s.lean === 1) && score(low).scores.every((s) => s.mean === 1 && s.lean === -1));
  assert.ok(score(fill(3)).scores.every((s) => s.lean === 0));
  assert.deepEqual([score(fill(3)).careless, score(high).careless], [true, false]);
  // 只有第 4 題（容易感到壓力過大）從普通改為非常貼切：情緒穩定降 0.2
  const one = fill(3); one[3] = 5;
  assert.deepEqual(score(one).scores.map((s) => s.mean), [3, 3, 3, 2.8, 3]);
});

test('作答檢查：缺題、超出範圍都拒絕', () => {
  for (const bad of [null, [], fill(0), fill(6), fill(2.5), Array(49).fill(3)]) assert.throws(() => checkAnswers(bad));
  assert.equal(checkAnswers(fill(3)).length, 50);
});
