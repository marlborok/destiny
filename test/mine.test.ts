import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { api } from '../src/api.ts';
import { angles, longitude } from '../src/astro.ts';
import { atlas } from '../src/atlas.ts';
import { solar } from '../src/sky.ts';

// 只夠把畫面變成文字的假網頁
class El { kids: any[] = []; style: Record<string, string> = {}; attrs: Record<string, string> = {}; tag: string; constructor(tag: string) { this.tag = tag; } setAttribute(k: string, v: string) { this.attrs[k] = v; } addEventListener() {} append(...x: any[]) { this.kids.push(...x); } get text(): string { return this.kids.map((k) => (k instanceof El ? k.text : String(k))).join(' '); } all(tag: string): El[] { return this.kids.flatMap((k) => (k instanceof El ? [...(k.tag === tag ? [k] : []), ...k.all(tag)] : [])); } }
(globalThis as any).document = { createElement: (t: string) => new El(t) };
const { STAR, mineView, storyIn } = await import(new URL('../web/mine.js', import.meta.url).href), T = (solar as any).mine, app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
const person = (x: object) => ({ year: 1990, month: 11, day: 5, hour: 14, minute: 20, gender: 'female', dayBoundary: '23:00', place: '台北', lat: 25.04, lon: 121.56, tz: 'Asia/Taipei', ...x });
const PAGES = [['sun', 'moon'], ['mercury'], ['venus'], ['mars'], ['jupiter', 'saturn'], ['uranus', 'neptune', 'pluto'], ['earth']];
const load = (p: any, date?: string) => ({ P: (api('POST /api/profile', { profile: p }) as any).portrait, me: (api('POST /api/day', { profile: p, date }) as any).me, born: p.year });
const view = (ids: string[], x: any): El => mineView(ids, { ...x, A: atlas, T, today: true });

test('只有占星和印度占星會連到星球的故事；紫微的火星、五行的火都不會', () => {
  for (const [school, title, id] of [['astro', '木星四分相本命太陽', 'jupiter'], ['astro', '太陽四分相木星', 'jupiter'], ['astro', '月亮經過你的本命太陽', 'moon'], ['astro', '太陽天蠍', 'sun'], ['astro', '上升雙魚', 'earth'], ['astro', '海王星合相本命月亮', 'neptune'], ['jyotish', '土星大運', 'saturn'], ['jyotish', '羅睺大運', null], ['astro', '水元素偏多', null], ['astro', '小限第 1 宮（雙魚）', null], ['ziwei', '命宮火星', null], ['ziwei', '太陽化祿在命宮', null], ['bazi', '大運丙午：火', null], ['maya', '太陽', null]] as const) assert.equal(storyIn({ school, title }), id, title);
  assert.equal(storyIn({ id: 'JY-NK-Rohini', title: '月宿在畢宿：車、廟' }), 'moon'); assert.equal(storyIn({ id: 'JY-AS-水瓶', title: '上升在水瓶（恆星黃道）' }), 'earth'); assert.equal(storyIn({ id: 'MY-1', title: '太陽' }), null);
  // 連得到的星都有故事和按鈕文字
  const story = app.match(/const STORY = \{([^}]+)\}/)![1]; for (const id of Object.keys(STAR)) assert.match(story, new RegExp(`\\b${id}: '`), id);
});
test('在你的盤裡：虛構的 1990-11-05，兩把尺讀出不同的星座', () => {
  const x = load(person({}), '2026-12-28'), mars = view(['mars'], x).text, two = view(['jupiter', 'saturn'], x).text, far = view(['uranus', 'neptune', 'pluto'], x).text, sm = view(['sun', 'moon'], x).text, earth = view(['earth'], x).text;
  assert.match(mars, /火星在第 72 度/); assert.match(mars, /西洋占星 雙子[\s\S]*印度占星 金牛/); assert.match(mars, /1991 到 1998 年輪到它/);
  assert.match(two, /在「本命」 太陽四分相木星/); assert.match(two, /這十年：木星大運/); assert.match(two, /今年：木星回歸/); assert.doesNotMatch(two, /就在這個月/);
  assert.equal(far.match(/傳統上沒有這一顆/g)!.length, 3); assert.match(sm, /月宿在畢宿/); assert.match(earth, /西洋占星 雙魚[\s\S]*印度占星 水瓶/);
});
test('在你的盤裡：每一頁、不同的人、時間不明，都寫得出來', () => {
  for (const p of [person({}), person({ hour: null, minute: null, gender: null }), person({ year: 1961, month: 2, day: 4, hour: 0, minute: 5 }), person({ year: 1984, month: 7, day: 22, hour: 23, minute: 50 }), person({ year: 2012, month: 3, day: 20, hour: null, minute: null }), person({ year: 1975, month: 4, day: 14, hour: 6, minute: 0, gender: 'male' })]) {
    const x = load(p); for (const ids of PAGES) {
      const v = view(ids, x), where = `${p.year} ${ids}`; assert.doesNotMatch(v.text, /undefined|NaN|null|Infinity|false/, where);
      if (ids[0] === 'earth' && p.hour === null) { assert.match(v.text, /沒有填出生時間/); continue; }
      const marks = v.all('i'); assert.equal(marks.length, ids.length, where); for (const m of marks) assert.ok(parseFloat(m.style.left) >= 0 && parseFloat(m.style.left) < 100, where);
      // 兩排都剛好鋪滿一圈
      for (const row of v.all('div').filter((d) => d.attrs.class?.startsWith('mi-row'))) assert.ok(Math.abs(row.kids.reduce((n, k) => n + parseFloat(k.style.width), 0) - 100) < 1e-6, where);
    }
  }
});
test('頁面上的說法：在一個星座停多久、上升多久換一次', () => {
  const stay = (name: string, years: number) => { const step = 5 * 864e5, from = Date.UTC(1900, 0, 1), n = years * 73, lon = (i: number) => longitude(name, new Date(from + i * step)); let sum = 0; for (let i = 1, a = lon(0); i <= n; i++) { const b = lon(i); sum += ((b - a + 540) % 360) - 180; a = b; } return (years / sum) * 30; };
  for (const [name, years, want, off] of [['木星', 83, 1, .1], ['土星', 88, 2.5, .15], ['天王星', 84, 7, .2], ['海王星', 165, 14, .4]] as const) assert.ok(Math.abs(stay(name, years) - want) < off, name);
  let last = -1; const spans: number[] = [], start = Date.UTC(1900, 0, 1); for (let d = 0, a = -1; d < 200 * 365.25; d += 10) { const s = Math.floor(longitude('冥王星', new Date(start + d * 864e5)) / 30); if (s !== a && s === (a + 1) % 12) { if (last >= 0) spans.push((d - last) / 365.25); last = d; a = s; } if (a < 0) a = s; } assert.ok(spans.every((y) => y > 11 && y < 32), spans.join());
  const t0 = Date.UTC(1990, 10, 5), seen = Array.from({ length: 1436 }, (_, i) => Math.floor(angles(new Date(t0 + i * 6e4), 25.04, 121.56).asc / 30)); assert.equal(seen.filter((s, i) => i && s !== seen[i - 1]).length, 12);
});
