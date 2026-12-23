import test from 'node:test';
import assert from 'node:assert/strict';
import { B, bone, weigh } from '../src/bone.ts';
import { natal, type Profile } from '../src/natal.ts';

const p: Profile = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, gender: 'male', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei' };

test('重量表齊全，每個總和都有歌訣', () => {
  assert.deepEqual([Object.keys(B.year).length, B.month.length, B.day.length, B.hour.length], [60, 12, 30, 12]);
  const all = [Object.values(B.year), B.month, B.day, B.hour], lo = all.reduce((a, x) => a + Math.min(...x), 0), hi = all.reduce((a, x) => a + Math.max(...x), 0);
  assert.deepEqual([lo, hi, Object.keys(B.verses).length], [21, 71, 51]);
  for (let q = lo; q <= hi; q++) { assert.match(B.verses[q][0], /^.{7}，.{7}；.{7}，.{7}。$/, String(q)); assert.ok(B.verses[q][1]); }
});

test('加總與寫法', () => {
  const b = natal(p).bone!; // 庚午 9、四月 9、廿三 8、未時 8
  assert.deepEqual([b.parts.map((x) => x.value).join(' '), b.qian, b.total], ['庚午年 四月 廿三 未時', 34, '三兩四錢']);
  assert.deepEqual([weigh(9), weigh(30), weigh(71)], ['九錢', '三兩', '七兩一錢']);
});

test('年以正月初一為界；閏月有說明；換日與時間不明', () => {
  assert.equal(bone({ year: 2024, month: 2, day: 9 }, 0).parts[0].value, '癸卯年');
  assert.equal(bone({ year: 2024, month: 2, day: 10 }, 0).parts[0].value, '甲辰年');
  const leap = bone({ year: 2023, month: 4, day: 1 }, 0); assert.equal(leap.parts[1].value, '閏二月'); assert.equal(leap.notes.length, 4);
  const late = { ...p, hour: 23 }; assert.deepEqual([natal(late).bone!.parts[2].value, natal({ ...late, dayBoundary: '00:00' }).bone!.parts[2].value], ['廿四', '廿三']);
  assert.equal(natal({ ...p, hour: null, minute: null }).bone, null);
});

test('查核過的重量：己丑年七錢；癸亥年各版不一，要說明', () => {
  assert.equal(B.year['己丑'], 7);
  assert.match(bone({ year: 1983, month: 6, day: 1 }, 0).notes.join(''), /癸亥年各版寫法不同/); assert.doesNotMatch(bone({ year: 1984, month: 6, day: 1 }, 0).notes.join(''), /癸亥/);
});
