import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { SolarDay, SolarTime } from 'tyme4ts';
import { longitudes, signOf } from './astro.ts';
import { STAGE, hexagrams } from './iching.ts';
import { J, ayanamsa, meanNode, nakshatraOf, sidereal } from './jyotish.ts';
import { M, mayaDay } from './maya.ts';
import { deckCards, waiteSource } from './tarot.ts';

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const text = load('../rules/atlas.json'), cards = load('../rules/cards.json'), years = load('../rules/years.json');

// 曆法庫用簡體字，換成繁體。字表是「簡繁簡繁……」成對排列
const MAP = new Map<string, string>(); { const c = [...(text.simplified as string)]; for (let i = 0; i < c.length; i += 2) MAP.set(c[i], c[i + 1]); }
export const trad = (s: string) => [...s].map((x) => MAP.get(x) ?? x).join('');

const { simplified: _, ...shown } = text;
/** 各派圖頁用的固定內容：和個人資料無關。 */
export const atlas = {
  ...shown,
  signs: cards.signs.map((s: string[]) => s.slice(0, 2)), planets: cards.planets, roles: cards.roles, aspects: cards.aspects,
  houses: years.houses.map((x: string[]) => x[1]), nakshatras: J.nakshatras, lords: J.lords,
  maya: { signs: M.signs, notes: M.notes, dreamspell: M.dreamspell, source: M.source },
  hexagrams, stages: STAGE, tarot: deckCards, waite: waiteSource,
};

export const PHASES = ['新月', '眉月', '上弦月', '盈凸月', '滿月', '虧凸月', '下弦月', '殘月'];
// 喪葬用語照列在完整清單，但不放在日曆正面
const HEAVY = /葬|殮|柩|墳|服|喪|破土|啟鑽|立碑|壽木|歸岫/;

/** 現代還看得懂的項目先排。 */
const DAILY = '諸事不宜 餘事勿取 會親友 出行 祈福 祭祀 掃舍 入學 習藝 理髮 沐浴 嫁娶 訂盟 移徙 入宅 交易 開市 納財 栽種 裁衣 安床 乘船 酬神 立券 修造 動土 安門 作灶'.split(' ');

/** 日曆的一頁：同一天在各派裡的樣子。未指定時刻時以台灣正午計。 */
export function dayPage(date: string, now: Date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error('日期格式不正確');
  const [year, month, day] = m.slice(1).map(Number), check = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || year > 2100 || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) throw new Error('日期超出範圍（1900–2100 年）');
  const d = SolarDay.fromYmd(year, month, day), l = d.getLunarDay(), noon = new Date(Date.UTC(year, month - 1, day, 4)), lon = longitudes(noon), node = meanNode(noon);
  const phase = A.MoonPhase(noon), term = d.getTermDay(), names = (x: { getName(): string }[]) => x.map((t) => trad(t.getName()));
  const rank = (t: string) => { const i = DAILY.indexOf(t); return i < 0 ? DAILY.length : i; };
  const side = (all: string[]) => ({ short: all.filter((t) => !HEAVY.test(t)).sort((a, b) => rank(a) - rank(b)).slice(0, 4), all });
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  return {
    date, today, year, month, day, weekday: check.getUTCDay(),
    lunar: trad(`${l.getLunarMonth().getName()}${l.getName()}`), pillars: SolarTime.fromYmdHms(year, month, day, 12, 0, 0).getLunarHour().getEightChar().toString().split(' ').slice(0, 3),
    term: trad(term.getSolarTerm().getName()), termDay: term.getDayIndex(), phase, phaseName: PHASES[Math.floor(((phase + 22.5) % 360) / 45)],
    sky: Object.entries(lon).map(([name, x]) => ({ name, lon: x, sign: signOf(x) })),
    india: { ayanamsa: ayanamsa(noon), bodies: [...['太陽', '月亮', '火星', '水星', '木星', '金星', '土星'].map((name) => ({ name, west: lon[name], lon: sidereal(name, noon) })), ...[['羅睺', 0], ['計都', 180]].map(([name, o]) => { const w = (node + (o as number)) % 360; return { name: name as string, west: w, lon: (w - ayanamsa(noon) + 360) % 360 }; })], nakshatra: nakshatraOf(sidereal('月亮', noon)) },
    maya: mayaDay(year, month, day), yi: side(names(l.getRecommends())), ji: side(names(l.getAvoids())),
  };
}
