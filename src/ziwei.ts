import { readFileSync } from 'node:fs';
import { SolarDay } from 'tyme4ts';

const Z = JSON.parse(readFileSync(new URL('../rules/ziwei.json', import.meta.url), 'utf8'));
export const zw: {
  sources: Record<string, string>; stars: Record<string, [string, string, string, string, 1 | -1]>; minor: Record<string, string>;
  palaces: Record<string, [string, string]>; hua: Record<string, string>;
} = Z;

export const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const STEMS = '甲乙丙丁戊己庚辛壬癸';
export const PALACES = ['命宮', '兄弟', '夫妻', '子女', '財帛', '疾厄', '遷移', '交友', '官祿', '田宅', '福德', '父母'];
export const HUA = ['祿', '權', '科', '忌'];
const mod = (n: number, m = 12) => ((n % m) + m) % m;

/** 四化各派在戊、庚、壬等干略有不同；此處採通行的全書系版本。 */
const SIHUA = [
  ['廉貞', '破軍', '武曲', '太陽'], ['天機', '天梁', '紫微', '太陰'], ['天同', '天機', '文昌', '廉貞'], ['太陰', '天同', '天機', '巨門'], ['貪狼', '太陰', '右弼', '天機'],
  ['武曲', '貪狼', '天梁', '文曲'], ['太陽', '武曲', '太陰', '天同'], ['巨門', '太陽', '文曲', '文昌'], ['天梁', '紫微', '左輔', '武曲'], ['破軍', '巨門', '太陰', '貪狼'],
];
const NORTH = { 紫微: 0, 天機: -1, 太陽: -3, 武曲: -4, 天同: -5, 廉貞: -8 }, SOUTH = { 天府: 0, 太陰: 1, 貪狼: 2, 巨門: 3, 天相: 4, 天梁: 5, 七殺: 6, 破軍: 10 };
const KUI = [1, 0, 11, 11, 1, 0, 1, 6, 3, 3], YUE = [7, 8, 9, 9, 7, 8, 7, 2, 5, 5], LU = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
const FIRE: Record<number, [number, number]> = { 2: [1, 3], 0: [2, 10], 1: [3, 10], 3: [9, 10] }; // 年支除四取餘：寅午戌、申子辰、巳酉丑、亥卯未
const BUREAU = [['金四局', 4], ['水二局', 2], ['火六局', 6], ['土五局', 5], ['木三局', 3]] as const;

export interface Palace { branch: number; name: string; stem: string; main: string[]; minor: string[]; hua: { star: string; type: string }[]; body: boolean; ages: [number, number] | null }
export interface Ziwei { lunar: string; lunarYear: number; bureau: string; soul: number; body: number; palaces: Palace[] }

/** 當年天干引動的四化。 */
export const sihua = (stem: number) => SIHUA[mod(stem, 10)].map((star, i) => ({ star, type: HUA[i] }));

/** hour 為時支 0～11。date 需先依換日方式決定；年以正月初一為界，閏月十五日後算下個月。 */
export function ziwei(date: { year: number; month: number; day: number }, hour: number, gender?: 'male' | 'female' | null): Ziwei {
  const l = SolarDay.fromYmd(date.year, date.month, date.day).getLunarDay(), lm = l.getLunarMonth();
  const lunarYear = lm.getLunarYear().getYear(), d = l.getDay(), m = lm.getMonth() + (lm.isLeap() && d > 15 ? 1 : 0) - 1;
  const ys = mod(lunarYear - 4, 10), yb = mod(lunarYear - 4);
  const soul = mod(2 + m - hour), body = mod(2 + m + hour);
  const stemAt = (b: number) => ((ys % 5) * 2 + 2 + mod(b - 2)) % 10; // 五虎遁
  const [bureau, n] = BUREAU[((stemAt(soul) >> 1) + ((soul % 6) >> 1)) % 5]; // 命宮干支的納音
  const q = Math.ceil(d / n), r = q * n - d, zi = mod(1 + q + (r % 2 ? -r : r)), fu = mod(4 - zi);

  const main: Record<string, number> = {};
  for (const [s, o] of Object.entries(NORTH)) main[s] = mod(zi + o);
  for (const [s, o] of Object.entries(SOUTH)) main[s] = mod(fu + o);
  const [fire, bell] = FIRE[yb % 4];
  const minor: Record<string, number> = {
    左輔: mod(4 + m), 右弼: mod(10 - m), 文昌: mod(10 - hour), 文曲: mod(4 + hour), 天魁: KUI[ys], 天鉞: YUE[ys], 祿存: LU[ys],
    擎羊: mod(LU[ys] + 1), 陀羅: mod(LU[ys] - 1), 火星: mod(fire + hour), 鈴星: mod(bell + hour), 地空: mod(11 - hour), 地劫: mod(11 + hour),
  };
  const at = (o: Record<string, number>, b: number) => Object.keys(o).filter((s) => o[s] === b);
  const forward = gender ? (ys % 2 === 0) === (gender === 'male') : null; // 陽男陰女順行
  const palaces = Array.from({ length: 12 }, (_, branch): Palace => {
    const mains = at(main, branch), minors = at(minor, branch), step = forward === null ? null : mod(forward ? branch - soul : soul - branch);
    return {
      branch, name: PALACES[mod(soul - branch)], stem: STEMS[stemAt(branch)], main: mains, minor: minors, body: branch === body,
      hua: sihua(ys).filter((x) => mains.includes(x.star) || minors.includes(x.star)), ages: step === null ? null : [n + step * 10, n + step * 10 + 9],
    };
  });
  return { lunar: `${lm.getLunarYear().getSixtyCycle().getName()}年${lm.getName()}${l.getName()} ${BRANCHES[hour]}時`, lunarYear, bureau, soul, body, palaces };
}

/** 三方四正：本宮、對宮與兩個三合宮。 */
export const related = (b: number) => ({ opposite: mod(b + 6), trines: [mod(b + 4), mod(b + 8)] });

/** 空宮借對宮主星來看。 */
export function starsOf(z: Ziwei, b: number) {
  const own = z.palaces[b].main, borrowed = !own.length;
  return { borrowed, stars: borrowed ? z.palaces[mod(b + 6)].main : own };
}
const label = (z: Ziwei, b: number) => { const { borrowed, stars } = starsOf(z, b); return borrowed ? `無主星，借對宮${stars.join('、')}` : stars.join('、'); };
export const palaceTitle = (name: string) => (name.endsWith('宮') ? name : `${name}宮`);

/** 每一宮的白話：主星、輔星、四化與三方四正，給命盤點開時看。 */
export function readPalaces(z: Ziwei) {
  return z.palaces.map((p) => {
    const { borrowed, stars } = starsOf(z, p.branch), rel = related(p.branch);
    return {
      ...p, title: palaceTitle(p.name), domain: zw.palaces[p.name][0], borrowed,
      reading: stars.map((s) => ({ star: s, key: zw.stars[s][0], text: `${zw.stars[s][1]}。留意：${zw.stars[s][2]}。` })),
      extras: [...p.minor.map((s) => ({ name: s, text: zw.minor[s] })), ...p.hua.map((x) => ({ name: `${x.star}化${x.type}`, text: zw.hua[x.type] }))],
      related: [rel.opposite, ...rel.trines], links: [['對宮', rel.opposite], ['三合', rel.trines[0]], ['三合', rel.trines[1]]].map(([k, b]) => `${k} ${palaceTitle(z.palaces[b as number].name)}：${label(z, b as number)}`),
    };
  });
}
