import test from 'node:test';
import assert from 'node:assert/strict';
import type { Profile } from '../src/natal.ts';
import { decades, lichun, profection, timeline, transits, yearPillar, yearView } from '../src/years.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'male', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };

test('流年干支與立春', () => {
  assert.deepEqual([1984, 2026, 2027].map(yearPillar), ['甲子', '丙午', '丁未']);
  assert.equal(lichun(2027).toISOString().slice(0, 16), '2027-02-04T01:46');
});

test('大運：陽年男順、女逆，未填性別不排', () => {
  assert.deepEqual(decades(p, 2).map((d) => d.pillar), ['壬午', '癸未']);
  assert.deepEqual(decades({ ...p, gender: 'female' }, 2).map((d) => d.pillar), ['庚辰', '己卯']);
  assert.equal(decades(p, 1)[0].start.slice(0, 7), '1996-12');
  assert.deepEqual(decades({ ...p, gender: undefined }), []);
});

test('小限：出生年第 1 宮，十二年一輪', () => {
  assert.equal(profection(p, 1990, 181).house, 1);
  assert.deepEqual([profection(p, 2002, 181).house, profection(p, 2027, 181).house], [1, 2]);
  assert.equal(profection(p, 2027, 181).ruler, '火星'); // 上升天秤,第 2 宮為天蠍,傳統主星火星
});

test('土星回歸約在 29 歲；出生年不把自己算成行運', () => {
  const years = Array.from({ length: 5 }, (_, i) => 2017 + i).filter((y) => transits(p, y).some((t) => t.planet === '土星' && t.target === '土星' && t.aspect === '合相'));
  assert.ok(years.length >= 1 && years.every((y) => y >= 2019 && y <= 2020), String(years));
  assert.ok(!transits(p, 1990).some((t) => t.planet === t.target));
});

test('年度頁：每張卡有出處，缺資料時降階並說明', () => {
  for (const y of [1990, 1996, 2027, 2099]) {
    const v = yearView(p, y);
    assert.ok(v.statements.every((s) => s.source && s.basis && s.text && !/undefined|NaN/.test(JSON.stringify(s))), String(y));
    assert.equal(new Set(v.statements.map((s) => s.id)).size, v.statements.length);
  }
  const v = yearView({ ...p, hour: null, minute: null, gender: null }, 2027);
  assert.equal(v.notes.length, 2);
  assert.ok(!v.statements.some((s) => s.id.startsWith('PF') || s.id.startsWith('DY') || /月亮|上升/.test(s.title)));
  assert.ok(timeline({ ...p, hour: null, minute: null, gender: null }, 1990).every((c) => c.house === null && c.decade === null));
});
