import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { SolarDay } from 'tyme4ts';
import { atlas, dayPage, trad } from '../src/atlas.ts';

const now = new Date(2026, 11, 23, 12);

test('日曆頁：同一天的多種曆法與天象', () => {
  const d = dayPage('2026-12-22', now);
  assert.deepEqual([d.lunar, d.pillars.join(' '), d.term, d.termDay, d.weekday, d.maya.name, d.today], ['十一月十四', '丙午 庚子 庚午', '冬至', 0, 2, '9 Ix', '2026-12-23']);
  assert.equal(d.sky.length, 10); assert.equal(d.india.bodies.length, 9);
  for (const b of d.india.bodies) assert.ok(Math.abs(((b.west - b.lon - d.india.ayanamsa + 540) % 360) - 180) < 0.02, b.name);
});

test('月相：已知的新月與滿月', () => {
  assert.equal(dayPage('2024-04-09', now).phaseName, '新月'); // 2024/4/8 日全食
  assert.equal(dayPage('2025-09-08', now).phaseName, '滿月'); // 2025/9/8 月全食
});

test('日期不正確時拒絕', () => { for (const x of ['', '2026-02-30', '1899-12-31', '2101-01-01', '2026-1-1']) assert.throws(() => dayPage(x, now), x); });

test('曆法用語都是繁體；正面不放喪葬項目', () => {
  const simple = /[馀饰坟银历类习业护帐归宁医针办灵龙门开关时节过连铺杂处谷满种惊蛰闰腊马绘发厕猎殓启钻桥纳动进扫结网会亲丧采订竖产仓补教车机盖涂学庙船经络斋坏诸词讼问挂断蚁墙渔艺筑谢货财养寿]/;
  const allowed = new Set([...'采教船']); // 這幾個字繁簡相同
  for (let i = 0, d = SolarDay.fromYmd(2024, 1, 1); i < 1500; i++, d = d.next(1)) {
    const l = d.getLunarDay(), words = [...l.getRecommends(), ...l.getAvoids()].map((t) => trad(t.getName())).concat(trad(d.getTerm().getName()), trad(l.getLunarMonth().getName()));
    for (const w of words) assert.ok(![...w].some((c) => simple.test(c) && !allowed.has(c)), w);
  }
  const p = dayPage('2026-12-23', now);
  assert.ok(p.yi.all.includes('入殮') && !p.yi.short.some((t) => /殮|墳|柩/.test(t)) && p.yi.short.length <= 4);
});

test('圖頁內容齊全', () => {
  assert.deepEqual([atlas.hexagrams.length, new Set(atlas.hexagrams.map((x) => x.bits)).size, atlas.stages.length, atlas.tarot.length, atlas.nakshatras.length, atlas.maya.signs.length, atlas.signs.length, atlas.houses.length], [64, 64, 6, 78, 27, 20, 12, 12]);
  for (const c of atlas.tarot) assert.ok(existsSync(new URL(`../web/${c.image}`, import.meta.url)), c.image);
  for (const [k, s] of Object.entries<any>(atlas.schools)) { assert.ok(s.name && s.era && s.lead, k); if (s.day) assert.ok(s.day.lead && s.day.steps.length === 3, k); }
});
