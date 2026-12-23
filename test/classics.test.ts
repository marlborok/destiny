import test from 'node:test';
import assert from 'node:assert/strict';
import { astroClassics, baziClassics, C, O, palaceBook, ziweiClassics } from '../src/classics.ts';
import { portrait } from '../src/portrait.ts';
import { PALACES, ziwei, zw } from '../src/ziwei.ts';
import type { Profile } from '../src/natal.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: null, place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };
const STEMS = [...'甲乙丙丁戊己庚辛壬癸'];

test('十天干、一百二十個月份與十四主星都齊全', () => {
  assert.deepEqual(Object.keys(C.stems), STEMS); assert.deepEqual(Object.keys(C.months), STEMS);
  for (const s of STEMS) { assert.equal(C.stems[s].length, 3); assert.ok(C.stems[s][0].startsWith(s)); assert.equal(C.months[s].length, 12); }
  for (const [s, rows] of Object.entries(C.months)) for (const [q, uses] of rows) for (const u of uses) assert.ok(q.includes(u), `${s} ${q} ${u}`);
  assert.deepEqual(Object.keys(C.stars).sort(), Object.keys(zw.stars).sort());
});

test('書中條件對照命盤：天干、地支藏干、沒有', () => {
  const [stem, month] = baziClassics(['甲子', '辛未', '庚午', '丙子']);
  assert.equal(stem.title, '你是庚金'); assert.equal(month.title, '庚金生在六月');
  assert.deepEqual(month.found.map((f) => [f.name, f.state]), [['丁火', '藏在地支'], ['甲木', '在天干']]);
  assert.match(month.heed, /規則與磨練.*藏在底下/);
  const none = baziClassics(['庚申', '戊子', '庚子', '庚辰'])[1];
  assert.equal(none.title, '庚金生在十一月'); assert.deepEqual(none.found.map((f) => f.state), ['沒有', '沒有', '沒有']);
  assert.equal(baziClassics(['庚午', '庚寅', '甲子'])[1].title, '甲木生在正月'); assert.match(baziClassics(['庚午', '庚寅', '甲子'])[1].later, /少看了時柱/);
});

test('命宮主星逐一引用；沒有主星時借對宮；時間不明不列紫微', () => {
  for (let d = 1; d <= 28; d++) for (let h = 0; h < 12; h++) {
    const list = ziweiClassics(ziwei({ year: 1990, month: 5, day: d }, h));
    assert.ok(list.length === 1 || list.length === 2);
    for (const c of list) { assert.ok(c.quote && c.plain && c.heed && c.later); assert.ok(c.found.every((f) => f.state)); }
  }
  assert.equal(portrait({ ...p, hour: null, minute: null }).classics.ziwei.length, 0);
  assert.equal(portrait({ ...p, hour: 23 }).compare!.length, 2);
  assert.ok(portrait({ ...p, hour: 23 }).compare!.every((x) => x.classics.length === 2));
});

test('十一宮都能讀：引文、白話與提醒齊全，漏寫的只有原書五處', () => {
  assert.deepEqual(Object.keys(C.palaces), PALACES.slice(1));
  const gaps = new Set<string>(), stars = Object.keys(C.stars);
  for (const [name, b] of Object.entries(C.palaces)) {
    assert.deepEqual(Object.keys(b.heed), ['a', 'b', 'c', 'd']); assert.ok(b.ask && b.now);
    for (const s of stars) if (!b.lines[s]) gaps.add(name + s);
    for (const [q, plain, tone] of Object.values(b.lines)) { assert.ok(q.length && q.every(([s, t]) => stars.includes(s) && t) && plain && b.heed[tone]); }
  }
  assert.deepEqual([...gaps].sort(), ['疾厄天梁', '疾厄貪狼', '福德天梁', '田宅七殺', '財帛七殺'].sort());
  for (let d = 1; d <= 30; d++) for (let h = 0; h < 12; h++) {
    const z = ziwei({ year: 1990, month: 6, day: d }, h);
    for (const x of z.palaces) if (x.name !== '命宮') { const k = palaceBook(z, x.branch); assert.ok(k.items.length + k.missing.length >= 1); for (const c of k.items) assert.ok(c.heed && c.plain && c.lines!.length); }
  }
});

test('占星、印度、馬雅：每一格都有原文、白話與提醒，對到自己的星座、月宿與日名', () => {
  assert.deepEqual([O.sun, O.mind, O.nak, O.moon, O.maya].map((x) => x.length), [12, 3, 27, 12, 20]);
  // 馬雅原文：照 1868 年抄本的影像抄錄，每段開頭都有自己的日名，不沿用 Bolles 的校訂文字
  ['Ymix', 'Yk', 'Akbal', 'Kaan', 'Chicchan', 'Cymi', 'Mannik', 'Lamat', 'Muluc', 'Ôc', 'Chuen', 'eb', 'been', 'Hyx', 'Meen', 'Cib', 'Caban', 'Eɔnab', 'Cauac', 'Ahau'].forEach((n, i) => assert.ok(O.maya[i][0].slice(0, 18).includes(n), n));
  assert.match(O.books.maya[1], /library\.upenn\.edu/); assert.doesNotMatch(O.maya.map((x) => x[0]).join(), /nicte u che|numya, ah otzil/);
  // 和 1789 年原書影像核對後改正的字，不要退回抄本的誤抄；只剩一個字看不準；沒請專家看過要照實寫
  assert.match(O.maya[6][0], /ah xop,/); assert.match(O.maya[7][0], /chi ach loe/); assert.match(O.maya[17][0], /tok cħacuil/);
  assert.equal(O.maya.map((x) => x[0]).join().split('[?]').length - 1, 1); assert.match(O.later.maya, /還沒有請懂猶加敦馬雅文的專家看過/);
  for (const list of [O.sun, O.mind, O.nak, O.moon, O.maya]) for (const row of list) assert.ok(row.every(Boolean) && !row.join('').includes('undefined'));
  const P = portrait(p);
  assert.equal(P.classics.jyotish[0].title, `月宿在${P.jyotish.naks[0].name}`);
  assert.equal(P.classics.jyotish[0].quote, O.nak[P.jyotish.naks[0].index][1]);
  assert.equal(P.classics.maya[0].quote, O.maya[P.maya.sign][0]);
  assert.equal(P.classics.astro[0].quote, O.sun[P.astro.bodies[0].signs[0]][0]);
  // 托勒密的三類：牡羊啟動、金牛固定、雙子變動；同一類合成一段
  const a = astroClassics([{ name: '太陽', signs: [0] }, { name: '月亮', signs: [1] }, { name: '水星', signs: [4] }]);
  assert.equal(a.length, 2); assert.equal(a[1].title, '月亮金牛、水星獅子：固定星座'); assert.match(a[1].quote, /^Fixed signs/);
});
test('時間不明：會變動的月宿與星座都列出，並說明只有一個成立', () => {
  for (let day = 1; day <= 28; day++) {
    const P = portrait({ ...p, day, hour: null, minute: null });
    assert.equal(P.classics.jyotish.length, P.jyotish.naks.length + P.jyotish.moonSigns.length);
    if (P.jyotish.naks.length > 1) assert.ok(P.classics.jyotish.slice(0, P.jyotish.naks.length).every((c) => c.later.startsWith('沒有出生時間')));
  }
});

test('白話逐段對讀過：月令各有自己的翻譯，不好聽的原文沒有被略掉', () => {
  for (const [s, rows] of Object.entries(C.months)) for (const [q, uses, plain] of rows) { assert.ok(plain && plain.endsWith('。'), s + q); for (const u of uses) assert.ok(plain.includes(u), `${s} ${q} ${u}`); }
  assert.match(C.stems['癸'][1], /辰（龍）/); assert.match(C.stars['太陰'][1], /凶險/); assert.match(C.stars['巨門'][0], /面是背非/);
  assert.match(C.palaces['財帛'].lines['廉貞破軍'][1], /極貧窮/); assert.match(C.palaces['官祿'].lines['武曲貪狼'][1], /貪污/);
  assert.match(O.sun[7][0], /gaudentem sanguine/); assert.match(O.sun[7][1], /流血/); assert.match(O.sun[11][1], /子女多/);
  assert.match(O.moon[9][0], /santyakta lajjo/); assert.match(O.moon[9][1], /不知羞恥/); assert.match(O.mind[2][0], /duplicity/);
});
