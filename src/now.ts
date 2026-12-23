import { readFileSync } from 'node:fs';
import { SolarDay, SolarTerm } from 'tyme4ts';
import { SIGNS, houseOf } from './astro.ts';
import type { dayPage } from './atlas.ts';
import { MAIN_HIDDEN, STEMS, groupOf } from './bazi.ts';
import { subPeriods } from './jyotish.ts';
import { ruleset, themes } from './types.ts';
import { converge, type axes } from './overview.ts';
import { moonOf } from './moon.ts';
import { sunOf } from './sun.ts';
import type { Profile } from './natal.ts';
import type { portrait } from './portrait.ts';
import { decades, profection, transits, ziweiYear, type Transit } from './years.ts';
import { palaceTitle, starsOf, zw } from './ziwei.ts';

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
export const N: {
  interplay: Record<string, Record<'strong' | 'some' | 'missing', string>>; tide: [string, string, string][]; tideNote: string; facets: Record<string, string[]>;
  touch: Record<string, [string, string]>; mixed: string; none: string; sources: Record<string, string>; notes: string[];
} = load('../rules/now.json');
const Y = load('../rules/years.json'), cards = load('../rules/cards.json');
const EL = '木火土金水', ZHI = '子丑寅卯辰巳午未申酉戌亥', DAY = 864e5, CN = 8 * 36e5;
const mod = (n: number, m: number) => ((n % m) + m) % m;
export const elementOf = (stem: string) => EL[Math.floor(STEMS.indexOf(stem) / 2)];

/** 某五行在某時令的強弱：0 死、1 囚、2 休、3 相、4 旺。差距＝時令在相生順序上比它晚幾位。 */
export const tideLevel = (el: string, season: string) => [4, 2, 1, 0, 3][mod(EL.indexOf(season) - EL.indexOf(el), 5)];

const keyMs = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);
/** 四立：立春、立夏、立秋、立冬的日期（台灣時間）。 */
const gates = (year: number) => [3, 9, 15, 21].map((i) => { const t = SolarTerm.fromIndex(year, i).getJulianDay().getSolarDay(); return keyMs(t.getYear(), t.getMonth(), t.getDay()); });
/** 一年分八段：四季各一行，四立前 18 天歸土。從立春起算，at 是 0～1。 */
export function yearTide(date: { year: number; month: number; day: number }) {
  const now = keyMs(date.year, date.month, date.day), year = now < gates(date.year)[0] ? date.year - 1 : date.year;
  const g = [...gates(year), gates(year + 1)[0]], from = g[0], span = g[4] - from;
  const parts = [0, 1, 2, 3].flatMap((i) => { const cut = g[i + 1] - 18 * DAY; return [{ season: '木火金水'[i], from: g[i], to: cut }, { season: '土', from: cut, to: g[i + 1] }]; });
  return { season: parts.find((p) => now >= p.from && now < p.to)!.season, at: (now - from) / span, parts: parts.map((p) => ({ season: p.season, from: (p.from - from) / span, to: (p.to - from) / span })) };
}

export interface Item { school: string; title: string; basis: string; text: string; area?: string; source: string }
export interface Layer { id: 'decade' | 'year' | 'month' | 'day'; pillar: string | null; span: string; items: Item[] }

// 行運要逐日搜尋，同一人同一年只算一次
let cache: { key: string; list: Transit[] } | null = null;
const yearTransits = (p: Profile, year: number) => { const key = JSON.stringify([p, year]); if (cache?.key !== key) cache = { key, list: transits(p, year) }; return cache.list; };

/** 日曆上的這一天，對這張本命盤來說是什麼。不排吉凶，只說輪到哪些話題。 */
export function influence(p: Profile, chart: ReturnType<typeof portrait>, D: ReturnType<typeof dayPage>, list: ReturnType<typeof axes>) {
  const pillars = chart.bazi.pillars, dm = pillars[2][0], el = elementOf(dm), lean = (theme: string) => list.find((a) => a.theme === theme)!;
  const birth = yearTide(p), today = yearTide(D), level = (season: string) => { const i = tideLevel(el, season), [name, water, text] = N.tide[i]; return { level: i, name, water, text, season }; };
  const natal = { stem: dm, element: el, birthTide: level(birth.season) };
  const now = new Date(Date.UTC(D.year, D.month - 1, D.day, 4)), ms = now.getTime();
  const born = keyMs(D.year, D.month, D.day) >= keyMs(p.year, p.month, p.day);
  const tide = { now: level(today.season), today: today.at, birth: birth.at, parts: today.parts.map((x) => ({ ...x, ...level(x.season) })), note: N.tideNote, source: N.sources.tide };
  const moonView = moonOf(chart, D, born), sunView = sunOf(p, chart, D, born, natal.birthTide);
  if (!born) return { natal, tide, sun: sunView, moon: moonView, layers: [], threads: [], notes: ['這時你還沒出生，所以沒有影響可以看。'] };

  const total = Object.values(chart.bazi.groups).reduce((a, b) => a + b, 0);
  const state = (g: string) => chart.bazi.groups[g] === 0 ? 'missing' : chart.bazi.groups[g] / total >= ruleset.bazi.dominantShare ? 'strong' : 'some';
  const gz = (pillar: string, label: string): Item[] => {
    const a = groupOf(dm, pillar[0]), b = groupOf(dm, MAIN_HIDDEN[pillar[1]]);
    const main = (a === b ? [[a, `天干${pillar[0]}、地支${pillar[1]}`]] : [[a, `天干${pillar[0]}，較顯露在外`], [b, `地支${pillar[1]}，較藏在底層`]]).map(([g, where]) => {
      const n = chart.bazi.groups[g];
      return { school: 'bazi', title: `${label}${pillar}：${Y.groups[g][0]}`, basis: `${where}；你的命盤裡這類字${{ missing: '沒有出現', some: '有一些', strong: '偏多' }[state(g)]}${n && chart.bazi.certainty < 1 ? '（不確定）' : ''}`, text: N.interplay[g][state(g)], area: Y.groups[g][1], source: N.sources.interplay };
    });
    const meets = ([[0, '年支'], [2, '日支']] as const).flatMap(([i, where]) => {
      const x = ZHI.indexOf(pillars[i][1]), y = ZHI.indexOf(pillar[1]), key = x === y ? 'same' : mod(x - y, 12) === 6 ? 'clash' : (x + y) % 12 === 1 ? 'combine' : null;
      return key ? [{ school: 'bazi', title: `${pillar[1]}與你的${where}${ZHI[x]}：${Y.branch[key][0]}`, basis: `${where}在出生盤中`, text: Y.branch[key][1], source: Y.sources.branch }] : [];
    });
    const twice = meets.length === 2 && pillars[0][1] === pillars[2][1];
    return [...main, ...(twice ? [{ ...meets[0], title: meets[0].title.replace('年支', '年支和日支'), basis: '年支、日支都在出生盤中' }] : meets)];
  };
  const ymd = (t: number | string) => { const d = new Date(new Date(t).getTime() + CN); return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
  const lord = (x: { lord: string; theme: string; start: number; end: number }, kind: string): Item => ({ school: 'jyotish', title: `${x.lord}${kind}`, basis: `${ymd(x.start)} 至 ${ymd(x.end)}`, text: `背景主題：${x.theme}。`, area: converge.lordAreas[x.lord], source: chart.jyotish.statements[0].source });

  // 十年
  const dec = decades(p).find((d) => Date.parse(d.start) <= ms && ms < Date.parse(d.end)), lunarYear = SolarDay.fromYmd(D.year, D.month, D.day).getLunarDay().getLunarMonth().getLunarYear().getYear();
  const z = chart.ziwei, zy = z && lunarYear >= z.lunarYear ? ziweiYear(z, lunarYear) : null;
  const dasha = chart.jyotish.dashas?.find((d) => d.start <= ms && ms < d.end), sub = dasha && subPeriods(dasha).find((d) => d.start <= ms && ms < d.end);
  const palace = (name: string, branch: number) => { const s = starsOf(z!, branch); return `${zw.palaces[name][0]}。星曜是${s.stars.map((x) => `${x}（${zw.stars[x][0]}）`).join('、')}${s.borrowed ? '，借自對宮' : ''}。`; };
  const decade: Layer = { id: 'decade', pillar: dec?.pillar ?? null, span: dec ? `約 ${ymd(dec.start)} 至 ${ymd(dec.end)}` : p.gender ? '大運還沒開始' : '沒有填性別，不排大運與大限', items: [
    ...(dec ? gz(dec.pillar, '大運') : []),
    ...(zy?.limit ? [{ school: 'ziwei', title: `大限在${palaceTitle(zy.limit.name)}`, basis: `虛歲 ${zy.limit.ages![0]}～${zy.limit.ages![1]} 歲`, text: `這十年的場景：${palace(zy.limit.name, zy.limit.branch)}`, area: zw.palaces[zy.limit.name][1], source: zw.sources.limit }] : []),
    ...(dasha ? [lord({ ...dasha, start: Math.max(dasha.start, Date.parse(chart.utc)) }, '大運')] : []) ] };

  // 今年
  const asc = chart.astro.angles?.asc ?? null, passed = keyMs(D.year, D.month, D.day) >= keyMs(D.year, p.month, p.day), pf = asc === null ? null : profection(p, passed ? D.year : D.year - 1, asc);
  const hits = yearTransits(p, D.year), move = (t: Transit, dates: string[]): Item => ({ school: 'astro', title: t.planet === t.target && t.aspect === '合相' ? `${t.planet}回歸` : `${t.planet}${t.aspect}本命${t.target}`, basis: `${t.approx ? '約 ' : ''}${dates.map(ymd).join('、')}`, text: `${Y.transits[t.planet]}，與${Y.targets[t.target]}${Y.aspects[t.aspect]}。`, source: Y.sources.transit });
  const year: Layer = { id: 'year', pillar: D.pillars[0], span: '八字從立春起算，紫微從正月初一，占星小限從生日', items: [
    ...gz(D.pillars[0], '流年'),
    ...(zy ? [{ school: 'ziwei', title: `流年命宮在${palaceTitle(zy.palace.name)}`, basis: `虛歲 ${zy.age} 歲`, text: `這一年的場景：${palace(zy.palace.name, zy.palace.branch)}`, area: zw.palaces[zy.palace.name][1], source: zw.sources.year }] : []),
    ...(pf ? [{ school: 'astro', title: `小限第 ${pf.house} 宮（${SIGNS[pf.sign]}）`, basis: `滿 ${pf.age} 歲的這一年`, text: `焦點輪到${Y.houses[pf.house - 1][1]}。`, area: Y.houses[pf.house - 1][0], source: Y.sources.profection }] : []),
    ...(sub ? [lord({ ...sub, start: Math.max(sub.start, Date.parse(chart.utc)) }, '小運')] : []),
    ...hits.map((t) => move(t, t.dates)) ] };

  // 這個月
  const sky = (name: string) => D.sky.find((b) => b.name === name)!, sun = sky('太陽'), moon = sky('月亮');
  const passing = (name: string, lon: number, sign: number, basis: string): Item | null => { if (asc === null) return null; const [area, topic] = Y.houses[houseOf(lon, asc) - 1]; return { school: 'astro', title: `${name}走到你的第 ${houseOf(lon, asc)} 宮（${SIGNS[sign]}）`, basis, text: `${name === '太陽' ? '注意力' : '心情'}較容易落在${topic}。`, area, source: N.sources.moonHouse }; };
  const inMonth = (iso: string) => { const d = new Date(Date.parse(iso) + CN); return d.getUTCFullYear() === D.year && d.getUTCMonth() + 1 === D.month; };
  const month: Layer = { id: 'month', pillar: D.pillars[1], span: `八字的月從節氣換起，現在是${D.term}`, items: [
    ...gz(D.pillars[1], '流月'), passing('太陽', sun.lon, sun.sign, '太陽約 30 天換一宮'),
    ...hits.filter((t) => t.dates.some(inMonth)).map((t) => { const m = move(t, t.dates.filter(inMonth)); return { ...m, title: `${m.title}，就在這個月` }; }) ].filter((x): x is Item => !!x) };

  // 今天
  const points: Record<string, number> = { 太陽: chart.astro.bodies[0].lon, ...(asc === null ? {} : { 月亮: chart.astro.bodies[1].lon, 上升: asc }) };
  const near = Object.entries(points).flatMap(([name, l]) => { const d = Math.abs(mod(moon.lon - l + 180, 360) - 180), type = d <= 6 ? '合相' : d >= 174 ? '對分相' : null;
    return type ? [{ school: 'astro', title: `月亮${type === '合相' ? '經過' : '正對'}你的本命${name}`, basis: '以台灣正午的位置計，前後約半天', text: `心情較容易碰到${Y.targets[name]}${type === '合相' ? '' : '，也較容易從別人身上看見'}。`, source: cards.sources.aspect }] : []; });
  const gone = Math.round((keyMs(D.year, D.month, D.day) - keyMs(p.year, p.month, p.day)) / DAY), back = mod(-gone, 260);
  const day: Layer = { id: 'day', pillar: D.pillars[2], span: `農曆${D.lunar}，${D.phaseName}`, items: [
    ...gz(D.pillars[2], '流日'), passing('月亮', moon.lon, moon.sign, '月亮約兩天半換一宮'), ...near,
    { school: 'maya', title: gone && !back ? `${D.maya.name}，和你出生那天同名` : `${D.maya.name}・${D.maya.image}`, basis: gone && !back ? `第 ${gone / 260} 次回到出生日名` : gone ? `你的日名再 ${back} 天回來` : '你出生的這一天', text: gone && !back ? '每 260 天回來一次，適合停下來回顧。' : D.maya.text, source: chart.maya.source } ].filter((x): x is Item => !!x) };

  const layers = [decade, year, month, day];
  // 同一組話題，從本命一路看到今天
  const threads = Object.entries(N.facets).map(([key, themesOf]) => ({
    name: Y.areas[key] as string,
    by: Object.fromEntries(layers.map((l) => [l.id, [...new Set(l.items.filter((x) => x.area === key).map((x) => x.school))]])) as Record<Layer['id'], string[]>,
    leans: themesOf.map((theme) => { const a = lean(theme), side = a.side; return { theme, poles: themes.axes[theme], side, text: side === null ? N.none : side === 0 ? N.mixed : N.touch[theme][side === 1 ? 1 : 0] }; }),
  }));
  return { natal, tide, sun: sunView, moon: moonView, layers, threads, notes: [...N.notes, ...(chart.known ? [] : ['沒有出生時間，所以沒有列出占星的宮位、紫微與印度大運。'])] };
}
