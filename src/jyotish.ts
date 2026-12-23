import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { SIGNS, angles, houseOf, longitude, signOf } from './astro.ts';

export const J: {
  /** 宿名、梵名、古書的形狀、主神、短句、近代常見的象徵、《宿曜經》的形狀。 */
  nakshatras: [string, string, string, string, string, string, string][]; lords: [string, number, string][];
  /** 各月宿對應的共用面向；對不上的留空。 */
  axes: ([string, 1 | -1] | null)[];
  sources: { nakshatra: string; sign: string; dasha: string }; notes: string[];
} = JSON.parse(readFileSync(new URL('../rules/jyotish.json', import.meta.url), 'utf8'));
const traits: [string, string, string, 1 | -1][] = JSON.parse(readFileSync(new URL('../rules/cards.json', import.meta.url), 'utf8')).signs;

const link = (a: readonly [string, 1 | -1] | null) => (a ? { theme: a[0], pole: a[1] } : {}) as { theme?: string; pole?: 1 | -1 };
const norm = (x: number) => ((x % 360) + 360) % 360, SPAN = 360 / 27, DAY = 864e5, YEAR = 365.25 * DAY;
const GRAHA = ['太陽', '月亮', '火星', '水星', '木星', '金星', '土星'];

/** Lahiri 歲差值（度）：J2000 為 23.85709°，之後依黃經總歲差推算。 */
export function ayanamsa(utc: Date): number {
  const T = A.MakeTime(utc).tt / 36525;
  return 23.857092 + (5028.796195 * T + 1.1054348 * T * T) / 3600;
}
/** 視黃經（含章動）換成恆星黃經。 */
const toSidereal = (lon: number, utc: Date) => norm(lon - ayanamsa(utc) - A.e_tilt(A.MakeTime(utc)).dpsi / 3600);
export const sidereal = (name: string, utc: Date) => toSidereal(longitude(name, utc), utc);
/** 平均升交點（羅睺）的回歸黃經。 */
export function meanNode(utc: Date): number { const T = A.MakeTime(utc).tt / 36525; return norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T); }

export function nakshatraOf(sid: number) {
  const x = norm(sid) / SPAN, i = Math.floor(x) % 27, [name, sanskrit, symbol, deity, text, modern] = J.nakshatras[i];
  return { index: i, name, sanskrit, symbol, deity, text, modern, pada: Math.floor((x % 1) * 4) + 1, passed: x % 1, lord: J.lords[i % 9][0] };
}

export interface Period { lord: string; theme: string; start: number; end: number }
/** Vimshottari 大運：從出生時月宿的主星起，第一段只算剩下的部分。 */
export function dashas(moon: number, birth: number): Period[] {
  const { index, passed } = nakshatraOf(moon);
  let t = birth - passed * J.lords[index % 9][1] * YEAR;
  return Array.from({ length: 10 }, (_, k) => { const [lord, years, theme] = J.lords[(index + k) % 9], start = t; t += years * YEAR; return { lord, theme, start, end: t }; });
}
/** 大運裡的九段小運，從大運主星自己開始，長度依同一比例。 */
export function subPeriods(p: Period): Period[] {
  const i = J.lords.findIndex((l) => l[0] === p.lord); let t = p.start;
  return J.lords.map((_, k) => { const [lord, years, theme] = J.lords[(i + k) % 9], start = t; t += (p.end - p.start) * years / 120; return { lord, theme, start, end: t }; });
}

/** 印度占星本命盤。時間不明時不排上升、宮位與大運，月亮列出當天所有可能。 */
export function jyotish(n: { utc: string; known: boolean }, lat: number, lon: number) {
  const utc = new Date(n.utc), node = meanNode(utc), asc = n.known ? toSidereal(angles(utc, lat, lon).asc, utc) : null;
  const west: Record<string, number> = { ...Object.fromEntries(GRAHA.map((g) => [g, longitude(g, utc)])), 羅睺: node, 計都: norm(node + 180) };
  const mean = (x: number) => norm(x - ayanamsa(utc)); // 平均交點不含章動
  const bodies = Object.entries(west).map(([name, w]) => { const s = name === '羅睺' || name === '計都' ? mean(w) : toSidereal(w, utc);
    return { name, west: w, westSign: signOf(w), lon: s, sign: signOf(s), house: asc === null ? null : houseOf(s, asc) }; });
  const moons = (n.known ? [0] : [-12, 0, 11.98]).map((h) => sidereal('月亮', new Date(utc.getTime() + h * 36e5)));
  const naks = [...new Map(moons.map((m) => { const k = nakshatraOf(m); return [k.index, k]; })).values()], signs = [...new Set(moons.map(signOf))];
  const maybe = (list: unknown[]) => (list.length > 1 ? '；當天有變動，擇一' : '');
  const statements = [
    ...naks.map((k) => ({ id: `JY-NK-${k.sanskrit}`, title: `月宿在${k.name}：${k.symbol}`, basis: `${k.sanskrit}，主神是${k.deity}；古書畫成${k.symbol}，近代常說${k.modern}${n.known ? `；第 ${k.pada} 足` : ''}${maybe(naks)}`, text: k.text, source: J.sources.nakshatra, ...link(J.axes[k.index]) })),
    ...signs.map((s) => ({ id: `JY-MO-${SIGNS[s]}`, title: `月亮在${SIGNS[s]}（恆星黃道）`, basis: `印度占星把月亮看得比太陽重，代表心${maybe(signs)}`, text: `${traits[s][1]}。`, source: J.sources.sign, ...link([traits[s][2], traits[s][3]]) })),
    ...(asc === null ? [] : [{ id: `JY-AS-${SIGNS[signOf(asc)]}`, title: `上升在${SIGNS[signOf(asc)]}（恆星黃道）`, basis: '代表身體與人生的起點，十二宮由此排起', text: `${traits[signOf(asc)][1]}。`, source: J.sources.sign, ...link([traits[signOf(asc)][2], traits[signOf(asc)][3]]) }]),
  ];
  return { asc, naks: naks.map((k) => ({ index: k.index, name: k.name })), moonSigns: signs, ayanamsa: ayanamsa(utc), bodies, moved: bodies.filter((b) => b.sign !== b.westSign).length, statements, notes: J.notes, dashas: n.known ? dashas(moons[0], utc.getTime()) : null };
}

/** 某一年經過的大運與小運。 */
export function dashaYear(ds: Period[], birth: number, year: number) {
  const from = Date.UTC(year, 0, 1) - 8 * 36e5, to = Date.UTC(year + 1, 0, 1) - 8 * 36e5, on = (p: Period) => p.end > Math.max(from, birth) && p.start < to;
  return ds.filter(on).map((d) => ({ ...d, start: Math.max(d.start, birth), subs: subPeriods(d).filter(on).map((s) => ({ ...s, start: Math.max(s.start, birth) })) }));
}
