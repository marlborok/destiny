import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SolarTime } from 'tyme4ts';

/** 由下而上六爻：6 老陰、7 少陽、8 少陰、9 老陽；6 與 9 會變。 */
export type Lines = number[];
export type Method = 'coins' | 'number' | 'time';
export interface Cast { method: Method; lines: Lines; from?: string }

const TRI: Record<string, { bits: string; element: string; image: string }> = {
  乾: { bits: '111', element: '金', image: '天' }, 兌: { bits: '110', element: '金', image: '澤' }, 離: { bits: '101', element: '火', image: '火' }, 震: { bits: '100', element: '木', image: '雷' },
  巽: { bits: '011', element: '木', image: '風' }, 坎: { bits: '010', element: '水', image: '水' }, 艮: { bits: '001', element: '土', image: '山' }, 坤: { bits: '000', element: '土', image: '地' },
};
const XIANTIAN = Object.keys(TRI); // 先天數 1..8 的順序

export interface Hexagram { no: number; name: string; full: string; upper: string; lower: string; judgment: string; lines: string[]; situation: string; advice: string; all?: string; plain: string[] }
const rowsOf = (s: string) => s.split(/\r?\n/).filter((l) => l && !l.startsWith('#'));
/** 白話：卦序 → [卦辭, 初爻…上爻, 用九或用六]。 */
const PLAIN = new Map(rowsOf(readFileSync(new URL('../rules/iching-plain.txt', import.meta.url), 'utf8')).map((l) => { const f = l.split('|'); return [+f[0], f.slice(1)] as [number, string[]]; }));
const HEX = new Map<string, Hexagram>(rowsOf(readFileSync(new URL('../rules/iching.txt', import.meta.url), 'utf8')).map((l) => {
  const f = l.split('|'), [upper, lower] = f[2];
  const full = upper === lower ? `${f[1]}為${TRI[upper].image}` : `${TRI[upper].image}${TRI[lower].image}${f[1]}`;
  return [TRI[lower].bits + TRI[upper].bits, { no: +f[0], name: f[1], full, upper, lower, judgment: f[3], lines: f.slice(4, 10), situation: f[10], advice: f[11], all: f[12], plain: PLAIN.get(+f[0])! }];
}));
export const STAGE = ['剛起步，還在底層', '站穩內在，漸有基礎', '內外交界，容易不安', '靠近核心，需要謹慎', '位置成熟，能夠主導', '走到頂點，將要轉變'];
export const hexagrams = [...HEX.entries()].map(([bits, x]) => ({ ...x, bits }));

/** 三枚銅錢擲六次：字 2、背 3，和為 6～9。 */
export const castCoins = (): Cast => ({ method: 'coins', lines: Array.from({ length: 6 }, () => 6 + randomInt(2) + randomInt(2) + randomInt(2)) });

const mod = (n: number, m: number) => n % m || m;
/** 梅花：上卦數、下卦數除八取餘，總數除六取動爻。 */
export function castFromSums(upper: number, lower: number, moving: number, method: Method, from: string): Cast {
  const bits = TRI[XIANTIAN[mod(lower, 8) - 1]].bits + TRI[XIANTIAN[mod(upper, 8) - 1]].bits, m = mod(moving, 6) - 1;
  return { method, from, lines: [...bits].map((b, i) => (b === '1' ? (i === m ? 9 : 7) : i === m ? 6 : 8)) };
}
/** 數字起卦：位數少在前為上卦、多在後為下卦，各取數字和。 */
export function castNumber(input: string): Cast {
  const s = input.normalize('NFKC').trim();
  if (!/^\d{2,12}$/.test(s)) throw new Error('請輸入 2 到 12 位數字');
  const d = [...s].map(Number), cut = Math.floor(d.length / 2), sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  if (!sum(d)) throw new Error('全為 0 的數字無法起卦');
  return castFromSums(sum(d.slice(0, cut)), sum(d.slice(cut)), sum(d), 'number', s);
}
/** 時間起卦：農曆年支數＋月＋日為上卦，再加時支數為下卦與動爻。日期照日曆，不在 23:00 換日。 */
export function castTime(now: Date): Cast {
  const l = SolarTime.fromYmdHms(now.getFullYear(), now.getMonth() + 1, now.getDate(), 12, 0, 0).getSolarDay().getLunarDay();
  const month = l.getLunarMonth(), year = month.getLunarYear().getSixtyCycle().getEarthBranch();
  const hour = (Math.floor((now.getHours() + 1) / 2) % 12) + 1, up = year.getIndex() + 1 + month.getMonth() + l.getDay();
  return castFromSums(up, up + hour, up + hour, 'time', `農曆${year.getName()}年 ${month.getMonth()} 月 ${l.getDay()} 日 ${'子丑寅卯辰巳午未申酉戌亥'[hour - 1]}時`);
}

const TIYONG: Record<string, string> = {
  用生體: '外在條件對你有滋養，可以接受幫忙。', 體生用: '你在付出，留意別耗損太多。', 用剋體: '外在有壓力，先護住自己。', 體剋用: '你能掌握，但需要費力。', 比和: '內外步調相近，較容易協調。',
};
const NEXT: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

function tiyong(p: Hexagram, moving: number) {
  const [ti, yong] = moving < 3 ? [p.upper, p.lower] : [p.lower, p.upper]; // 動爻所在為用，另一卦為體
  const [a, b] = [TRI[ti].element, TRI[yong].element];
  const key = a === b ? '比和' : NEXT[b] === a ? '用生體' : NEXT[a] === b ? '體生用' : NEXT[NEXT[b]] === a ? '用剋體' : '體剋用';
  return { ti: `${ti}（${a}）`, yong: `${yong}（${b}）`, relation: key, text: TIYONG[key] };
}

const bitsOf = (l: Lines) => l.map((v) => (v % 2 ? '1' : '0')).join('');
const flip = (l: Lines) => l.map((v) => (v === 6 ? 7 : v === 9 ? 8 : v));
const lineName = (i: number, yang: boolean) => { const n = yang ? '九' : '六'; return i === 0 ? `初${n}` : i === 5 ? `上${n}` : n + '一二三四五'[i]; };

/** 讀法依朱熹《易學啟蒙》：由變爻的數目決定看哪一段。 */
export function read(cast: Cast) {
  const { lines } = cast;
  if (lines.length !== 6 || !lines.every((v) => [6, 7, 8, 9].includes(v))) throw new Error('卦象資料不正確');
  const primary = HEX.get(bitsOf(lines))!, after = flip(lines), changed = HEX.get(bitsOf(after))!;
  const moving = lines.flatMap((v, i) => (v === 6 || v === 9 ? [i] : [])), still = [0, 1, 2, 3, 4, 5].filter((i) => !moving.includes(i));
  const at = (h: Hexagram, l: Lines, label: string) => (i: number) => ({ from: `${label}${h.name}・${lineName(i, l[i] % 2 === 1)}`, text: h.lines[i], plain: h.plain[i + 1], stage: STAGE[i] });
  const p = at(primary, lines, '本卦'), c = at(changed, after, '之卦');
  const judge = (h: Hexagram, label: string) => ({ from: `${label}${h.name}・卦辭`, text: h.judgment, plain: h.plain[0], stage: null as string | null });
  const [rule, focus] = [
    () => ['沒有變爻：局面還算穩定，看本卦卦辭。', [judge(primary, '本卦')]],
    () => ['一個變爻：看本卦那一爻。', [p(moving[0])]],
    () => ['兩個變爻：看本卦這兩爻，以上面的為主。', [p(moving[1]), p(moving[0])]],
    () => ['三個變爻：本卦與之卦的卦辭一起看。', [judge(primary, '本卦'), judge(changed, '之卦')]],
    () => ['四個變爻：看之卦沒變的兩爻，以下面的為主。', [c(still[0]), c(still[1])]],
    () => ['五個變爻：看之卦唯一沒變的那一爻。', [c(still[0])]],
    () => primary.all ? ['六爻全變：乾坤兩卦另有專屬的一句。', [{ from: `${primary.name}・用${primary.name === '乾' ? '九' : '六'}`, text: primary.all, plain: primary.plain[7], stage: null }]] : ['六爻全變：看之卦卦辭。', [judge(changed, '之卦')]],
  ][moving.length]() as [string, ReturnType<typeof judge>[]];
  const brief = ({ no, name, full, judgment, situation, advice }: Hexagram) => ({ no, name, full, judgment, situation, advice });
  return { ...cast, moving, primary: brief(primary), changed: moving.length ? brief(changed) : null, rule, focus, tiyong: cast.method === 'coins' ? null : tiyong(primary, moving[0]) };
}
