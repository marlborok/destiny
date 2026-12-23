import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { SIGNS, houseOf, longitude, signOf } from './astro.ts';
import { PHASES, trad, type dayPage } from './atlas.ts';
import { C, type Classic } from './classics.ts';
import { sidereal } from './jyotish.ts';
import type { portrait } from './portrait.ts';
import { BRANCHES, palaceTitle, zw } from './ziwei.ts';

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
export const L: {
  phases: { tide: string; why: string; born: string; body: string }[]; quarters: [string, string][];
  gocara: { book: string; url: string; smooth: number[]; later: string; places: [string, string, string][] };
  quotes: { title: string; book: string; url: string; lang?: string; quote: string; plain: string }[];
  without: string; differ: string; kinds: [string, string][]; refs: [string, string][]; sources: Record<string, string>;
} = load('../rules/moon.json');
const Y = load('../rules/years.json');
const HOUR = 36e5, DAY = 24 * HOUR, CN = 8 * HOUR;
const west = (ms: number) => longitude('月亮', new Date(ms)), india = (ms: number) => sidereal('月亮', new Date(ms)), phaseAt = (ms: number) => A.MoonPhase(new Date(ms));
export const phaseIndex = (deg: number) => Math.floor(((deg + 22.5) % 360) / 45);
const gap = (a: number, b: number) => ((a - b + 540) % 360) - 180;
/** 台灣時間的日期物件（用 getUTC… 讀）與時刻。 */
export const cn = (ms: number) => new Date(ms + CN);
const pad = (n: number) => String(n).padStart(2, '0');
export const clock = (ms: number) => `${pad(cn(ms).getUTCHours())}:${pad(cn(ms).getUTCMinutes())}`;

/** 兩分法找轉折點，準到一分鐘內。 */
function pinpoint(lo: number, hi: number, passed: (t: number) => boolean) { while (hi - lo > 3e4) { const mid = (lo + hi) / 2; if (passed(mid)) hi = mid; else lo = mid; } return hi; }

/** 一天裡月亮（或太陽）待過的星座；一天最多換一次。 */
export function signsOfDay(start: number, lon: (ms: number) => number): { sign: number; when: string }[] {
  const a = signOf(lon(start)), b = signOf(lon(start + DAY - 1));
  if (a === b) return [{ sign: a, when: '' }];
  const at = clock(pinpoint(start, start + DAY - 1, (t) => signOf(lon(t)) !== a));
  return [{ sign: a, when: `${at} 以前` }, { sign: b, when: `${at} 以後` }];
}

/** 從某時刻起，下一次走到指定角度的時刻。 */
export function nextAt(from: number, target: number, f: (ms: number) => number): number {
  for (let t = from, prev = gap(f(t), target); ; t += 6 * HOUR) { const cur = gap(f(t + 6 * HOUR), target); if (prev <= 0 && cur > 0 && cur - prev < 90) return pinpoint(t, t + 6 * HOUR, (x) => gap(f(x), target) > 0); prev = cur; }
}

export interface Line { school: string; title: string; text: string; basis: string; source: string }

/** 出生時的月亮（本命）× 日曆這一天的月亮（變化）。沒有出生時間時，列出所有可能。 */
export function moonOf(chart: ReturnType<typeof portrait>, D: ReturnType<typeof dayPage>, born: boolean) {
  const birth = Date.parse(chart.utc), start = Date.UTC(D.year, D.month - 1, D.day) - CN, known = chart.known;
  const phases = [...new Set((known ? [0] : [-12, 0, 11.98]).map((h) => phaseIndex(phaseAt(birth + h * HOUR))))], z = chart.ziwei;
  const pick = (list: { id: string; title: string; text: string; basis: string; source: string }[], start: string, school: string): Line[] => list.filter((s) => s.id.startsWith(start)).map(({ title, text, basis, source }) => ({ school, title, text, basis, source }));
  const yin = z?.palaces.find((x) => x.main.includes('太陰')), seat = yin && C.place['太陰'][BRANCHES[yin.branch]];
  const natal: Line[] = [
    ...pick(chart.statements.filter((s) => !s.basis.startsWith('誤差')), 'AS-月亮', '西洋占星'), // 只取星座，不取相位
    ...phases.map((i) => ({ school: '西洋占星', title: `出生在${PHASES[i]}`, text: `古書說這種月相${L.phases[i].born}`, basis: phases.length > 1 ? '沒有出生時間，當天有變動，擇一' : known ? '依出生那一刻太陽與月亮的夾角' : '沒有出生時間，但當天整天都是這個月相', source: L.sources.valens })),
    ...pick(chart.jyotish.statements, 'JY-NK', '印度占星'), ...pick(chart.jyotish.statements, 'JY-MO', '印度占星'),
    ...(yin ? [{ school: '紫微', title: `太陰在${palaceTitle(yin.name)}`, text: `太陰就是月亮，${zw.stars['太陰'][1]}。它落在你的${palaceTitle(yin.name)}，談${zw.palaces[yin.name][0]}。`, basis: `農曆${trad(z!.lunar.split('年')[1].split(' ')[0])}出生，紫微由這一天排盤${seat ? `；《全書》說太陰在${BRANCHES[yin.branch]}是「${seat}」` : ''}`, source: L.sources.ziwei }] : []),
  ];

  const i = phaseIndex(D.phase), signs = signsOfDay(start, west), rashi = signsOfDay(start, india), P = L.phases[i], quarter = L.quarters[Math.floor(D.phase / 90) % 4];
  const say = (list: { sign: number; when: string }[]) => list.map((x) => `${x.when}${x.when && '在'}${SIGNS[x.sign]}`).join('，');
  const today: Line[] = [
    { school: '海潮', title: P.tide, text: P.why, basis: `${D.phaseName}；實際時刻各地不同`, source: '' },
    { school: '位置', title: `月宿在${D.india.nakshatra.name}`, text: `西洋的尺：${say(signs)}。印度的尺：${say(rashi)}。`, basis: '台灣時間；月宿以正午計', source: '' },
    { school: '中醫', title: '《素問》看氣血', text: P.body, basis: '每個人都一樣，不看生日', source: L.quotes[2].book },
    { school: '托勒密', title: `${quarter[0]}，主「${quarter[1]}」`, text: '他把月亮分成四段，各帶濕、熱、乾、冷。', basis: '每個人都一樣，不看生日', source: L.sources.heat },
  ];
  const base = { natal, today, birthPhases: phases, birthPhase: phaseAt(birth), phase: D.phase, phases: PHASES.map((name, k) => ({ name, ...L.phases[k] })), quotes: L.quotes, without: L.without, kinds: L.kinds, refs: L.refs };
  if (!born) return { ...base, india: [] as Classic[], west: [] as Line[], returns: [] as string[], differ: '' };

  // 印度：從出生的月亮星座（算第 1 個）數到今天的月亮
  const mine = chart.jyotish.moonSigns, G = L.gocara;
  const meets: Classic[] = mine.flatMap((m) => rashi.map((r): Classic => {
    const n = ((r.sign - m + 12) % 12) + 1, [quote, plain, heed] = G.places[n - 1];
    return { id: `gocara-${m}-${r.sign}`, title: `月亮走到你的第 ${n} 個星座${r.when ? `（${r.when}）` : ''}`, book: G.book, url: G.url, quote, lang: 'sa-Latn', plain: `${plain}書裡把這個位置算作${G.smooth.includes(n) ? '順' : '不順'}。`, about: '', heed,
      found: [{ name: '你的月亮', state: SIGNS[m], note: mine.length > 1 ? '沒有出生時間，可能是這個，也可能是並列的另一個' : '出生時，恆星黃道' }, { name: '現在的月亮', state: SIGNS[r.sign], note: `從${SIGNS[m]}數過來是第 ${n} 個` }], later: '' };
  }));
  meets[meets.length - 1].later = G.later; // 同一段說明只放一次

  // 西洋：走到第幾宮，以及和出生時的月亮成什麼角度
  const asc = chart.astro.angles?.asc ?? null, moon = chart.astro.bodies[1].lon, d = Math.abs(gap(west(start + DAY / 2), moon));
  const angle = known ? ([['合相', 0], ['四分相', 90], ['對分相', 180]] as const).find(([, x]) => Math.abs(d - x) <= 6) : undefined;
  const lines: Line[] = [
    ...(asc === null ? [] : signs.map((x) => { const n = houseOf(x.sign * 30, asc); return { school: '西洋占星', title: `月亮走到你的第 ${n} 宮${x.when ? `（${x.when}）` : ''}`, text: `心情較容易落在${Y.houses[n - 1][1]}。`, basis: `${SIGNS[x.sign]}；約兩天半換一宮`, source: L.sources.west }; })),
    ...(angle ? [{ school: '西洋占星', title: angle[0] === '合相' ? '月亮回到出生時的位置' : `月亮和出生時的月亮成${angle[0]}`, text: `${Y.targets['月亮']}${Y.aspects[angle[0]]}。`, basis: '以台灣正午計，前後約半天', source: L.sources.west }] : []),
  ];
  const date = (ms: number) => { const x = cn(ms); return ms < start + DAY ? '就在這一天' : `${known ? '' : '約 '}${x.getUTCFullYear()}/${x.getUTCMonth() + 1}/${x.getUTCDate()}`; };
  const returns = [`回到你出生時的位置：${date(nextAt(start, moon, west))}（約 27.3 天一次）`, `回到你出生時的月相：${date(nextAt(start, phaseAt(birth), phaseAt))}（約 29.5 天一次）`];
  return { ...base, india: meets, west: lines, returns, differ: L.differ };
}
