import { readFileSync } from 'node:fs';
import { ChildLimit, Gender, SixtyCycle, SolarTerm, SolarTime } from 'tyme4ts';
import { SIGNS, longitude, signOf } from './astro.ts';
import { MAIN_HIDDEN, groupOf } from './bazi.ts';
import { natal, type Profile } from './natal.ts';
import { SCHOOLS, type Statement } from './portrait.ts';
import { clockAt } from './time.ts';
import { palaceTitle, sihua, starsOf, zw, type Ziwei } from './ziwei.ts';

const R = JSON.parse(readFileSync(new URL('../rules/years.json', import.meta.url), 'utf8'));
const DAY = 864e5, CN = 8 * 36e5;
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const mod = (n: number, m: number) => ((n % m) + m) % m;
const wrap = (x: number) => mod(x + 180, 360) - 180;
type SolarT = ReturnType<typeof SolarTime.fromYmdHms>;
const toMs = (t: SolarT) => Date.UTC(t.getYear(), t.getMonth() - 1, t.getDay(), t.getHour(), t.getMinute(), t.getSecond()) - CN;

export interface YearStatement extends Statement { area?: string }
export interface Decade { pillar: string; start: string; end: string }
export interface Transit { planet: string; aspect: string; target: string; dates: string[]; approx: boolean }

export const yearPillar = (year: number) => SixtyCycle.fromIndex(mod(year - 4, 60)).getName();
/** 立春瞬間;流年以此為界。 */
export const lichun = (year: number) => new Date(toMs(SolarTerm.fromIndex(year, 3).getJulianDay().getSolarTime()));

/** 大運。起運以出生到前後節氣的時間折算;沒填性別就不排。 */
export function decades(p: Profile, count = 11): Decade[] {
  if (!p.gender) return [];
  const c = clockAt(new Date(natal(p).utc).getTime() + CN);
  const limit = ChildLimit.fromSolarTime(SolarTime.fromYmdHms(c.year, c.month, c.day, c.hour, c.minute, 0), p.gender === 'male' ? Gender.MAN : Gender.WOMAN);
  const s = new Date(toMs(limit.getEndTime()));
  const at = (i: number) => { const d = new Date(s); d.setUTCFullYear(d.getUTCFullYear() + i * 10); return d.toISOString(); };
  let f = limit.getStartDecadeFortune();
  return Array.from({ length: count }, (_, i) => { const d = { pillar: f.getName(), start: at(i), end: at(i + 1) }; f = f.next(1); return d; });
}

/** 小限:每年生日換一宮,十二年一輪。 */
export function profection(p: Profile, year: number, asc: number) {
  const age = year - p.year, house = mod(age, 12) + 1, sign = mod(signOf(asc) + age, 12);
  return { age, house, sign, ruler: R.rulers[sign] as string };
}

const HARD = [['合相', [0]], ['四分相', [90, -90]], ['對分相', [180]]] as const;

/** 找出 [from, to) 內行運行星與本命點成硬相位的時刻;逆行可能重複三次。 */
export function crossings(planet: string, natalLon: number, angles: readonly number[], from: number, to: number): number[] {
  const f = (ms: number, a: number) => wrap(longitude(planet, new Date(ms)) - natalLon - a);
  const out: number[] = [];
  for (const a of angles) {
    let t0 = from, y0 = f(t0, a);
    while (t0 < to) {
      const t1 = Math.min(t0 + 2 * DAY, to), y1 = f(t1, a);
      if (Math.abs(y0) < 20 && Math.abs(y1) < 20 && (y0 < 0) !== (y1 < 0)) {
        let [lo, hi] = [t0, t1];
        while (hi - lo > 6e4) { const m = (lo + hi) / 2; if ((f(m, a) < 0) === (y0 < 0)) lo = m; else hi = m; }
        out.push(hi);
      }
      t0 = t1; y0 = y1;
    }
  }
  return out.sort((x, y) => x - y);
}

export function transits(p: Profile, year: number): Transit[] {
  const n = natal(p);
  const lon = Object.fromEntries(n.astro.bodies.map((b) => [b.name, b.lon]));
  const points: Record<string, number> = { 太陽: lon['太陽'], ...(n.known ? { 月亮: lon['月亮'], 上升: n.astro.angles!.asc } : {}) };
  const [from, to] = [Date.UTC(year, 0, 1) - CN, Date.UTC(year + 1, 0, 1) - CN];
  const out: Transit[] = [];
  for (const planet of Object.keys(R.transits)) {
    const targets = { ...points };
    if (planet === '土星' || planet === '木星') targets[planet] = lon[planet]; // 回歸週期
    else delete targets['上升']; // 外行星只看日月,避免清單過長
    for (const [target, l] of Object.entries(targets)) for (const [aspect, angles] of HARD) {
      if (planet === '木星' && target === planet && aspect !== '合相') continue;
      // 出生後不久的逆行會再經過原位，那不是一輪回歸
      const hits = crossings(planet, l, angles, from, to).filter((ms) => ms > new Date(n.utc).getTime() + (planet === target ? 3 * 365 * DAY : 0));
      if (hits.length) out.push({ planet, aspect, target, dates: hits.map((ms) => new Date(ms).toISOString()), approx: !n.known });
    }
  }
  return out.sort((a, b) => a.dates[0].localeCompare(b.dates[0]));
}

const day = (iso: string | Date) => { const c = clockAt(new Date(iso).getTime() + CN); return `${c.year}/${c.month}/${c.day}`; };

/** 紫微的一年：大限為十年背景，流年命宮與流年四化落在本命哪一宮。虛歲與正月初一換年。 */
export function ziweiYear(z: Ziwei, year: number) {
  const age = year - z.lunarYear + 1;
  return { age, limit: z.palaces.find((x) => x.ages && x.ages[0] <= age && age <= x.ages[1]) ?? null, palace: z.palaces[mod(year - 4, 12)], hua: sihua(year - 4) };
}

export function yearView(p: Profile, year: number) {
  const n = natal(p), dm = n.bazi.pillars[2][0], out: YearStatement[] = [];
  const [from, to] = [lichun(year), lichun(year + 1)];

  for (const d of decades(p).filter((x) => Date.parse(x.start) < to.getTime() && Date.parse(x.end) > from.getTime())) {
    const g = groupOf(dm, d.pillar[0]), [name, area, text] = R.groups[g];
    out.push({ id: `DY-${d.pillar}`, school: 'bazi', title: `大運${d.pillar}：${name}`, basis: `約 ${day(d.start)} 至 ${day(d.end)}，十年的背景`, text, source: R.sources.dayun, area, uncertain: !n.known });
  }
  const gz = yearPillar(year);
  const [gs, gb] = [groupOf(dm, gz[0]), groupOf(dm, MAIN_HIDDEN[gz[1]])];
  for (const [g, where] of gs === gb ? [[gs, `天干${gz[0]}與地支${gz[1]}`]] : [[gs, `天干${gz[0]}，較顯露在外`], [gb, `地支${gz[1]}，較藏在底層`]]) {
    const [name, area, text] = R.groups[g];
    out.push({ id: `LN-${g}`, school: 'bazi', title: `流年${gz}：${name}`, basis: `${where}；${day(from)} 立春起算`, text, source: R.sources.liunian, area });
  }
  for (const [i, label] of [[0, '年支'], [2, '日支']] as const) {
    const a = ZHI.indexOf(n.bazi.pillars[i][1]), b = ZHI.indexOf(gz[1]);
    const key = a === b ? 'same' : mod(a - b, 12) === 6 ? 'clash' : (a + b) % 12 === 1 ? 'combine' : null;
    if (key) out.push({ id: `LN-${key}-${i}`, school: 'bazi', title: `流年${gz[1]}與${label}${ZHI[a]}：${R.branch[key][0]}`, basis: `${label}在出生盤中`, text: R.branch[key][1], source: R.sources.branch });
  }

  const prof = n.astro.angles && year >= p.year ? profection(p, year, n.astro.angles.asc) : null;
  if (prof) {
    const [area, topic] = R.houses[prof.house - 1];
    const rulerHouse = n.astro.bodies.find((b) => b.name === prof.ruler)!.house;
    out.push({ id: `PF-${prof.house}`, school: 'astro', title: `小限第 ${prof.house} 宮（${SIGNS[prof.sign]}）`, basis: `滿 ${prof.age} 歲，${year}/${p.month}/${p.day} 生日起算一年`,
      text: `焦點輪到${topic}。年主星是${prof.ruler}，它在你的第 ${rulerHouse} 宮，那裡的主題也會被帶進來。`, source: R.sources.profection, area });
  }
  for (const t of transits(p, year)) {
    const back = t.planet === t.target && t.aspect === '合相';
    out.push({ id: `TR-${t.planet}-${t.aspect}-${t.target}`, school: 'astro', title: back ? `${t.planet}回歸` : `行運${t.planet}${t.aspect}本命${t.target}`,
      basis: `${t.approx ? '約 ' : ''}${t.dates.map(day).join('、')}`, text: `${R.transits[t.planet]}，與${R.targets[t.target]}${R.aspects[t.aspect]}。`, source: R.sources.transit, uncertain: t.approx });
  }

  if (n.ziwei && year >= n.ziwei.lunarYear) {
    const z = n.ziwei, { age, limit, palace, hua } = ziweiYear(z, year), topic = (name: string) => zw.palaces[name][0];
    const stars = (b: number) => { const x = starsOf(z, b); return `${x.borrowed ? '宮內無主星，借對宮' : ''}${x.stars.map((s) => `${s}（${zw.stars[s][0]}）`).join('、')}`; };
    if (limit) out.push({ id: `ZL-${limit.name}`, school: 'ziwei', title: `大限走到本命${palaceTitle(limit.name)}`, basis: `虛歲 ${limit.ages![0]}～${limit.ages![1]} 歲，十年的背景`, text: `這十年的底色帶著${topic(limit.name)}的主題，星曜是${stars(limit.branch)}。`, source: zw.sources.limit, area: zw.palaces[limit.name][1] });
    out.push({ id: `ZY-${palace.name}`, school: 'ziwei', title: `流年命宮在本命${palaceTitle(palace.name)}`, basis: `虛歲 ${age} 歲；農曆正月初一起算`, text: `這一年的焦點輪到${topic(palace.name)}，星曜是${stars(palace.branch)}。`, source: zw.sources.year, area: zw.palaces[palace.name][1] });
    for (const x of hua.filter((h) => h.type === '祿' || h.type === '忌')) {
      const at = z.palaces.find((q) => q.main.includes(x.star) || q.minor.includes(x.star))!;
      out.push({ id: `ZH-${x.type}`, school: 'ziwei', title: `流年${x.star}化${x.type}，在本命${palaceTitle(at.name)}`, basis: `流年天干${gz[0]}引動`, text: `${topic(at.name)}：${zw.hua[x.type]}。`, source: zw.sources.hua, area: zw.palaces[at.name][1] });
    }
  }

  const areas = Object.entries(R.areas).map(([key, name]) => {
    const on = (s: string) => out.filter((x) => x.area === key && x.school === s).map((x) => x.id);
    return { name, by: Object.fromEntries(SCHOOLS.map((k) => [k, on(k)])) };
  }).filter((a) => SCHOOLS.some((k) => a.by[k].length));
  const notes = [
    !p.gender && '沒有填性別，無法判斷大運順逆，所以不顯示大運與紫微大限。可在出生資料補上。',
    !n.known && '沒有出生時間：小限與紫微無法計算，行運不看月亮與上升，日期可能差幾天；大運起始可能差約兩個月。',
    n.bazi.certainty < 1 && p.gender && '出生當天換節氣，大運的順逆或干支可能不同。',
  ].filter((x): x is string => !!x);
  return { year, statements: out, areas, notes };
}

/** 時間軸:十二年一頁,正好是小限與地支的一輪。 */
export function timeline(p: Profile, first: number, count = 12) {
  const n = natal(p), ds = decades(p);
  return Array.from({ length: count }, (_, i) => first + i).map((year) => {
    const mid = Date.UTC(year, 6, 1);
    const d = ds.find((x) => Date.parse(x.start) <= mid && mid < Date.parse(x.end));
    const pf = n.astro.angles ? profection(p, year, n.astro.angles.asc) : null;
    const zy = n.ziwei && year >= n.ziwei.lunarYear ? ziweiYear(n.ziwei, year) : null;
    return { year, age: year - p.year, pillar: yearPillar(year), decade: d?.pillar ?? (p.gender ? '未起運' : null), house: pf?.house ?? null, sign: pf ? SIGNS[pf.sign] : null,
      limit: zy ? zy.limit?.name ?? (p.gender ? '未起限' : null) : null, palace: zy?.palace.name ?? null };
  });
}
