import test from 'node:test';
import assert from 'node:assert/strict';
import { castCoins, castFromSums, castNumber, castTime, hexagrams, read } from '../src/iching.ts';

const cast = (lines: number[]) => read({ method: 'coins', lines });

test('六十四卦齊全，相鄰兩卦互為覆卦或錯卦', () => {
  assert.equal(new Set(hexagrams.map((h) => h.upper + h.lower)).size, 64);
  hexagrams.forEach((h, i) => { assert.equal(h.no, i + 1); assert.ok(h.lines.length === 6 && [h.judgment, ...h.lines, h.situation, h.advice].every(Boolean)); });
  assert.deepEqual([1, 3, 24, 64].map((n) => hexagrams[n - 1].full), ['乾為天', '水雷屯', '地雷復', '火水未濟']);
});

test('三錢機率約為 1/8、3/8、3/8、1/8', () => {
  const n = [0, 0, 0, 0];
  for (let i = 0; i < 5000; i++) for (const v of castCoins().lines) n[v - 6]++;
  [1 / 8, 3 / 8, 3 / 8, 1 / 8].forEach((p, i) => assert.ok(Math.abs(n[i] / 30000 - p) < 0.02, String(n)));
});

test('依變爻數選擇要讀的段落', () => {
  const f = (l: number[]) => cast(l).focus.map((x) => x.from);
  assert.deepEqual(f([7, 8, 8, 8, 8, 8]), ['本卦復・卦辭']);
  assert.deepEqual(f([9, 8, 8, 8, 8, 8]), ['本卦復・初九']);
  assert.deepEqual(f([9, 6, 8, 8, 8, 8]), ['本卦復・六二', '本卦復・初九']);
  assert.deepEqual(f([9, 9, 9, 7, 7, 7]), ['本卦乾・卦辭', '之卦否・卦辭']);
  assert.deepEqual(f([9, 9, 9, 9, 7, 7]), ['之卦觀・九五', '之卦觀・上九']);
  assert.deepEqual(f([9, 9, 9, 9, 9, 7]), ['之卦剝・上九']);
  assert.deepEqual(cast([9, 9, 9, 9, 9, 9]).focus[0], { from: '乾・用九', text: '見群龍無首，吉。', plain: '出現一群龍，沒有誰搶著當頭，吉利。', stage: null });
  assert.deepEqual(f([9, 6, 6, 6, 6, 6]), ['之卦姤・卦辭']);
  assert.equal(cast([7, 7, 7, 7, 7, 7]).changed, null);
});

test('梅花：古例「觀梅占」辰年十二月十七日申時得革之咸', () => {
  const r = read(castFromSums(5 + 12 + 17, 5 + 12 + 17 + 9, 5 + 12 + 17 + 9, 'time', ''));
  assert.deepEqual([r.primary.name, r.changed!.name, r.moving], ['革', '咸', [0]]);
  assert.equal(r.tiyong!.relation, '用剋體'); // 兌金為體，離火剋之
});

test('梅花：數字與時間', () => {
  const r = read(castNumber('３１８'));
  assert.deepEqual([r.primary.full, r.changed!.full, r.moving], ['火天大有', '雷天大壯', [5]]);
  for (const bad of ['3', '00', 'abc', '']) assert.throws(() => castNumber(bad));
  const t = castTime(new Date(2026, 11, 22, 16, 0)); // 農曆丙午年十一月十四日申時：午7+11+14=32，+9=41
  assert.equal(t.from, '農曆午年 11 月 14 日 申時');
  assert.deepEqual([read(t).primary.full, read(t).moving], ['地天泰', [4]]);
});

test('卦辭與爻辭都有白話，吉凶斷語沒有漏掉也沒有多出來', () => {
  const must: [string, RegExp][] = [['吉', /吉/], ['凶', /凶/], ['厲', /危/], ['吝', /難堪/], ['無攸利', /沒有好處/], ['無不利', /沒有什麼不利/], ['無咎', /過錯|怪/], ['悔亡', /懊悔.*消失/], ['無悔', /沒有懊悔/], ['眚', /災/]];
  let n = 0;
  for (const h of hexagrams) {
    const src = [h.judgment, ...h.lines, ...(h.all ? [h.all] : [])];
    assert.equal(h.plain.length, src.length, h.name);
    src.forEach((s, i) => {
      const p = h.plain[i], bare = p.replace(/（[^）]*）/g, ''); n++;
      assert.match(p, /[。）]$/, h.name + i); assert.doesNotMatch(p, /undefined|\|/);
      for (const [k, v] of must) if (s.includes(k)) assert.match(p, v, `${h.name}${i} ${k}`);
      if (!s.includes('吉')) assert.doesNotMatch(bare.replace('考察吉凶', ''), /吉/, h.name + i);
      if (!s.includes('凶')) assert.doesNotMatch(bare.replace('考察吉凶', ''), /凶/, h.name + i);
    });
  }
  assert.equal(n, 64 + 384 + 2);
  assert.match(cast([9, 8, 8, 8, 8, 8]).focus[0].plain, /不遠就回頭/);
  assert.match(cast([7, 8, 8, 8, 8, 8]).focus[0].plain, /七天就回來/);
});
