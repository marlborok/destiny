import test from 'node:test';
import assert from 'node:assert/strict';
import { natal, type Profile } from '../src/natal.ts';
import { portrait } from '../src/portrait.ts';
import { ziweiYear, timeline, yearView } from '../src/years.ts';
import { PALACES, ziwei, zw } from '../src/ziwei.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'male', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };

test('排盤不變量：十四主星與十三輔星各出現一次，四化齊全', () => {
  for (let i = 0; i < 600; i++) {
    const z = ziwei({ year: 1900 + (i % 200), month: 1 + (i % 12), day: 1 + (i % 28) }, i % 12, i % 2 ? 'male' : 'female');
    assert.deepEqual(z.palaces.flatMap((x) => x.main).sort(), Object.keys(zw.stars).sort());
    assert.deepEqual(z.palaces.flatMap((x) => x.minor).sort(), Object.keys(zw.minor).sort());
    assert.equal(z.palaces.flatMap((x) => x.hua).length, 4);
    assert.deepEqual(z.palaces.map((x) => x.name).sort(), [...PALACES].sort());
    assert.equal(z.palaces[z.soul].name, '命宮');
  }
});

test('固定盤：以 iztro 2.7.1 核對過的演算法，留作防止改壞', () => {
  const z = natal(p).ziwei!;
  // 庚午年四月廿三未時：寅起正月順數到巳，再逆數未時得戌
  assert.equal(z.lunar, '庚午年四月廿三 未時');
  assert.deepEqual([z.soul, z.bureau], [10, '土五局']);
  assert.deepEqual(z.palaces[10].ages, [5, 14]);
  assert.deepEqual(z.palaces[11].ages, [15, 24]); // 陽男順行
});

test('23 點換日影響農曆日；夏令時間扣回；時間不明不排', () => {
  const late = { ...p, hour: 23, minute: 30 };
  assert.match(natal(late).ziwei!.lunar, /四月廿四 子時/);
  assert.match(natal({ ...late, dayBoundary: '00:00' }).ziwei!.lunar, /四月廿三 子時/);
  assert.match(natal({ ...late, year: 1975, month: 6, day: 1 }).ziwei!.lunar, /亥時/);
  assert.equal(portrait({ ...p, hour: null, minute: null }).palaces, null);
});

test('大限與流年：虛歲、太歲宮，未填性別不排大限', () => {
  const z = natal(p).ziwei!;
  assert.deepEqual([ziweiYear(z, 1990).age, ziweiYear(z, 1990).limit, ziweiYear(z, 1994).limit!.name], [1, null, '命宮']);
  assert.equal(ziweiYear(z, 2026).palace.branch, 6); // 午年看午宮
  const v = yearView(p, 2026).statements.filter((s) => s.school === 'ziwei');
  assert.equal(v.length, 4);
  assert.equal(yearView({ ...p, gender: null }, 2026).statements.filter((s) => s.school === 'ziwei').length, 3);
  assert.equal(timeline(p, 1990)[0].limit, '未起限');
});

test('所有卡片與各宮解讀都有內容；農曆年前出生者也能看出生年', () => {
  for (let i = 0; i < 120; i++) {
    const q = { ...p, year: 1940 + (i % 70), month: 1 + (i % 12), hour: i % 24 }, P = portrait(q), cards = P.statements.filter((s) => s.school === 'ziwei');
    assert.ok(cards.length >= 8 && P.palaces!.every((x) => x.reading.length && x.links.length === 3));
    assert.ok(!/undefined|NaN/.test(JSON.stringify([cards, P.palaces, yearView(q, q.year)])));
  }
});
