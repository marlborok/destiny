import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ask, type Input } from '../src/session.ts';
import { deck, deckCards, drawCards, readCards } from '../src/tarot.ts';

test('78 張牌：大牌 22、四花色各 14，欄位齊全不重複', () => {
  assert.equal(new Set(deck.map((c) => c.name)).size, 78);
  assert.ok(deck.every((c) => c.scene && c.upright && c.reversed && c.upright !== c.reversed));
  assert.deepEqual(deck.slice(0, 22).map((c) => c.no), Array.from({ length: 22 }, (_, i) => i));
  for (const [k, s] of ['權杖', '聖杯', '寶劍', '錢幣'].entries()) assert.deepEqual(deck.slice(22 + k * 14, 36 + k * 14).map((c) => `${c.suit}${c.no}`), Array.from({ length: 14 }, (_, i) => s + (i + 1)));
});

test('78 張牌面圖都在，而且是各不相同的 JPEG', () => {
  const seen = new Set(deck.map((_, card) => {
    const b = readFileSync(new URL('../web/' + readCards([{ card, reversed: false }]).cards[0].image, import.meta.url));
    assert.equal(b.subarray(0, 3).toString('hex'), 'ffd8ff'); return b.toString('base64');
  }));
  assert.equal(seen.size, 78);
});

test('抽牌：不重複、每張與正逆位機率均勻', () => {
  const n = Array<number>(78).fill(0); let rev = 0;
  for (let i = 0; i < 26000; i++) { const d = drawCards(3); assert.equal(new Set(d.map((x) => x.card)).size, 3); for (const x of d) { n[x.card]++; if (x.reversed) rev++; } }
  assert.ok(n.every((x) => Math.abs(x - 1000) < 180), String([Math.min(...n), Math.max(...n)]));
  assert.ok(Math.abs(rev / 78000 - 0.5) < 0.015);
});

test('讀牌：位置、逆位文字與同花色提示', () => {
  const r = readCards([{ card: 0, reversed: false }, { card: 13, reversed: true }, { card: 22, reversed: false }]);
  assert.deepEqual(r.cards.map((c) => c.position), ['現在的處境', '我可能忽略的', '可以試的一步']);
  assert.equal(r.cards[1].text, deck[13].reversed);
  assert.match(r.pattern!, /2 張大牌/);
  assert.deepEqual([r.cards[0].topic, r.cards[2].topic], ['人生主題：開始與信任', '生活領域：行動與熱情（火）']);
  assert.equal(new Set(deck.filter((c) => c.theme).map((c) => c.theme)).size, 22);
  assert.throws(() => readCards([])); assert.throws(() => readCards([{ card: 78, reversed: false }]));
});

test('提問：各種方式給出對應的卦與牌', () => {
  const kinds = (method: Input['method']) => { const r = ask({ question: '換工作前我該看清什麼', thought: '', method }); assert.ok(!('stop' in r)); return [!!r.cast, r.draw?.length ?? 0]; };
  assert.deepEqual([kinds('tarot3'), kinds('coins'), kinds('both'), kinds('tarot1')], [[false, 3], [true, 0], [true, 3], [false, 1]]);
});

test('偉特原書：78 張正逆位都有原文與白話，只有聖杯二沒寫逆位', () => {
  const both = deckCards.flatMap((c) => [[c.name + '正', c.waite.upright], [c.name + '逆', c.waite.reversed]] as const);
  assert.ok(both.every(([, w]) => w.text && w.note)); assert.deepEqual(both.filter(([, w]) => !w.quote).map(([n]) => n), ['聖杯二逆']);
  const of = (name: string) => deckCards.find((c) => c.name === name)!.waite;
  assert.match(of('愚者').upright.quote, /^Folly, mania/); assert.match(of('世界').reversed.quote, /^Inertia, fixity/);
  assert.match(of('權杖國王').upright.quote, /^Dark man/); assert.match(of('錢幣一').upright.quote, /^Perfect contentment/);
  const r = readCards([{ card: 13, reversed: true }]); assert.equal(r.cards[0].waite.text, of('死神').reversed.text); assert.match(r.waite.url, /wikisource/);
});
