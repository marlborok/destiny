import { readFileSync } from 'node:fs';

/** signs 依 Imix 到 Ajaw：[猶加敦語名, K'iche' 名, 象徵, 關鍵詞, 白話]。 */
export const M: { signs: [string, string, string, string, string][]; months: string[]; source: string; notes: string[]; dreamspell: string; axes: ([string, 1 | -1] | null)[] } =
  JSON.parse(readFileSync(new URL('../rules/maya.json', import.meta.url), 'utf8'));

const mod = (n: number, m: number) => ((n % m) + m) % m;
const GMT = 584283, DAY = 864e5;
const dayNumber = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / DAY + 2440588 - GMT;
const dateOf = (n: number) => { const d = new Date((n - 2440588 + GMT) * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }; };

/** 西曆日期換成馬雅曆。採 GMT 對應常數 584283，以當地午夜換日。 */
export function mayaDay(y: number, m: number, d: number) {
  const n = dayNumber(y, m, d), number = mod(n + 3, 13) + 1, sign = mod(n + 19, 20), h = mod(n + 348, 365);
  let rest = n;
  const long = [144000, 7200, 360, 20, 1].map((u) => { const q = Math.floor(rest / u); rest -= q * u; return q; }).join('.');
  const [yucatec, kiche, image, keywords, text] = M.signs[sign];
  return { n, number, sign, name: `${number} ${yucatec}`, kiche: `${number} ${kiche}`, image, keywords, text, haab: `${h % 20} ${M.months[Math.floor(h / 20)]}`, long };
}

/** 出生日的馬雅寫法。單獨呈現，不放進其他派的對照軸。 */
export function mayaBirth(p: { year: number; month: number; day: number; hour: number | null }) {
  const b = mayaDay(p.year, p.month, p.day);
  const axis = M.axes[b.sign];
  return { ...b, source: M.source, notes: M.notes, dreamspell: M.dreamspell,
    statement: { id: `MY-${M.signs[b.sign][1]}`, title: `${b.name}：${b.image}`, basis: `出生日的 260 日曆；K’iche’ 語寫作 ${b.kiche}`, text: b.text, source: M.source, theme: axis?.[0], pole: axis?.[1] } };
}

/** 某一西元年裡，出生日名與數字再次相遇的日子：每 260 天一次；第 73 次同時對上 365 日曆，滿一個 52 年大輪。 */
export function mayaReturns(p: { year: number; month: number; day: number }, year: number) {
  const n0 = dayNumber(p.year, p.month, p.day), from = dayNumber(year, 1, 1), to = dayNumber(year + 1, 1, 1), out = [];
  for (let k = Math.max(1, Math.ceil((from - n0) / 260)); n0 + k * 260 < to; k++) out.push({ ...dateOf(n0 + k * 260), count: k, round: k % 73 === 0 });
  return out;
}
