import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { SIGNS, houseOf, longitude, signOf } from './astro.ts';
import type { dayPage } from './atlas.ts';
import type { Classic } from './classics.ts';
import { ayanamsa, sidereal } from './jyotish.ts';
import { L as MOON, clock, cn, nextAt, signsOfDay, type Line } from './moon.ts';
import type { Profile } from './natal.ts';
import type { portrait } from './portrait.ts';
import { BRANCHES } from './ziwei.ts';

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
export const S: {
  terms: string[]; seasons: { name: string; word: string; text: string; quote: string }[]; west: [string, string][];
  gocara: { smooth: number[]; later: string; places: [string, string, string][] };
  quotes: { title: string; book: string; url: string; lang?: string; quote: string; plain: string }[]; suwen: [string, string, string];
  without: string; differ: string; kinds: [string, string][]; refs: [string, string][]; sources: Record<string, string>;
} = load('../rules/sun.json');
const Y = load('../rules/years.json'), traits: string[][] = load('../rules/cards.json').signs;
const HOUR = 36e5, DAY = 24 * HOUR, CN = 8 * HOUR;
const mod = (n: number, m: number) => ((n % m) + m) % m;
export const sunAt = (ms: number) => longitude('太陽', new Date(ms));
/** 太陽黃經換成八字的月支：立春（315 度）起為寅月，每 30 度一個月。 */
export const monthOf = (lon: number) => BRANCHES[(Math.floor(mod(lon - 315, 360) / 30) + 2) % 12];
/** 某個月支從哪個節氣到哪個節氣。 */
export const spanOf = (branch: string) => { const i = (21 + mod(BRANCHES.indexOf(branch) - 2, 12) * 2) % 24; return [S.terms[i], S.terms[(i + 2) % 24]]; };

/** 某地某日的白天長度（毫秒）；永晝或永夜時為 null。 */
export function daylight(y: number, m: number, d: number, lat: number, lon: number): number | null {
  const noon = Date.UTC(y, m - 1, d, 12) - lon / 15 * HOUR, at = new A.Observer(lat, lon, 0);
  const rise = A.SearchRiseSet(A.Body.Sun, at, +1, new Date(noon - DAY / 2), .5), set = A.SearchRiseSet(A.Body.Sun, at, -1, new Date(noon), .5);
  return rise && set ? set.date.getTime() - rise.date.getTime() : null;
}

/** 出生時的太陽（本命）× 日曆這一天的太陽（變化）。沒有出生時間時，列出所有可能。 */
export function sunOf(p: Profile, chart: ReturnType<typeof portrait>, D: ReturnType<typeof dayPage>, born: boolean, birthTide: { name: string; water: string }) {
  const birth = Date.parse(chart.utc), start = Date.UTC(D.year, D.month - 1, D.day) - CN, noon = start + DAY / 2, known = chart.known;
  const range = <T>(f: (ms: number) => T): T[] => [...new Set((known ? [0] : [-12, 0, 11.98]).map((h) => f(birth + h * HOUR)))];
  const months = range((t) => monthOf(sunAt(t))), rashis = range((t) => signOf(sidereal('太陽', new Date(t)))), either = '沒有出生時間，當天有變動，擇一';
  const dm = chart.bazi.pillars[2][0], el = '木火土金水'['甲乙丙丁戊己庚辛壬癸'.indexOf(dm) >> 1];
  const turning = monthOf(sunAt(birth - DAY / 2)) !== monthOf(sunAt(birth + DAY / 2)); // 潮汐以整天計，換節氣前後半天不下定論
  const natal: Line[] = [
    ...months.map((b) => ({ school: '八字', title: `生在${b}月：${spanOf(b).join('到')}`, text: `月份決定你的日主遇到什麼季節。${turning ? `你出生前後剛好換節氣，${dm}${el}的強弱可能跟著變。` : `你是${dm}${el}，這時在「${birthTide.name}」的位置，像${birthTide.water}。`}`, basis: months.length > 1 ? either : '看節氣，不看農曆幾月', source: S.sources.month })),
    ...chart.statements.filter((s) => s.id.startsWith('AS-太陽') && !s.basis.startsWith('誤差')).map(({ title, text, basis, source }) => ({ school: '西洋占星', title, text, basis, source })),
    ...rashis.map((s) => ({ school: '印度占星', title: `太陽在${SIGNS[s]}（恆星黃道）`, text: `${traits[s][1]}。`, basis: rashis.length > 1 ? either : '印度占星較看重月亮，太陽放在其次', source: chart.jyotish.statements.find((x) => x.id.startsWith('JY-MO'))!.source })),
  ];

  const lon = sunAt(noon), next = (Math.floor(sunAt(start + DAY - 1) / 15) + 1) % 24, when = nextAt(start + DAY - 1, next * 15, sunAt), nd = cn(when);
  const season = S.seasons[Math.floor(mod(lon - 315, 360) / 90)], west = S.west[Math.floor(lon / 90)], south = p.lat < 0;
  const light = daylight(D.year, D.month, D.day, p.lat, p.lon), tomorrow = daylight(D.year, D.month, D.day + 1, p.lat, p.lon);
  const change = light !== null && tomorrow !== null ? tomorrow - light : 0, mins = light === null ? 0 : Math.round(light / 6e4);
  const signs = signsOfDay(start, sunAt), rashi = signsOfDay(start, (t) => sidereal('太陽', new Date(t)));
  const say = (list: { sign: number; when: string }[]) => list.map((x) => `${x.when}${x.when && '在'}${SIGNS[x.sign]}`).join('，');
  const today: Line[] = [
    { school: '節氣', title: `${D.term}，第 ${D.termDay + 1} 天`, text: `下一個是${S.terms[next]}，${nd.getUTCFullYear()}/${nd.getUTCMonth() + 1}/${nd.getUTCDate()} ${clock(when)}。`, basis: `太陽在 ${Math.floor(lon)} 度，每 15 度換一個節氣；台灣時間`, source: '' },
    { school: '位置', title: `八字的${monthOf(lon)}月`, text: `西洋的尺：${say(signs)}。印度的尺：${say(rashi)}。`, basis: '同一個太陽，三種讀法；八字以正午計', source: '' },
    { school: '白天', title: light === null ? '太陽整天不升或不落' : `約 ${Math.floor(mins / 60)} 小時 ${mins % 60} 分`, text: light === null ? '你的出生地靠近極區，這時沒有日出日落。' : Math.abs(change) < 1e4 ? '這幾天的長度幾乎不變。' : `白天正在一天天變${change > 0 ? '長' : '短'}。`, basis: `以你的出生地${p.place}計`, source: '' },
    { school: '中醫', title: `${season.name}天，${season.word}`, text: season.text, basis: '季節從立春、立夏、立秋、立冬起算；每個人都一樣', source: S.suwen[0] },
    { school: '托勒密', title: `${west[0]}天，主「${west[1]}」`, text: season.name === west[0] ? '他的季節從春分、夏至、秋分、冬至起算，現在和中國的季節剛好一致。' : `他的季節從春分、夏至、秋分、冬至起算，比中國的晚一個半月，所以現在一邊是${season.name}天，一邊還是${west[0]}天。`, basis: '每個人都一樣，不看生日', source: S.sources.season },
  ];
  const base = {
    natal, today, birthLon: sunAt(birth), lon, ayanamsa: ayanamsa(new Date(noon)), months: [...BRANCHES].map((b) => ({ branch: b, span: spanOf(b) })), terms: S.terms, known,
    birth: { months, west: chart.astro.bodies[0].signs.map((s) => SIGNS[s]), india: rashis.map((s) => SIGNS[s]) }, now: { month: monthOf(lon), west: SIGNS[signOf(lon)], india: SIGNS[signOf(sidereal('太陽', new Date(noon)))] },
    south: south ? '這裡的季節都照北半球說。你的出生地在南半球，實際的冷暖剛好相反。' : '',
    quotes: [{ title: `${season.name}天怎麼過`, book: S.suwen[0], url: S.suwen[1], quote: season.quote, plain: `${season.text}${S.suwen[2]}` }, ...S.quotes], without: S.without, kinds: S.kinds, refs: S.refs,
  };
  if (!born) return { ...base, india: [] as Classic[], west: [] as Line[], returns: [] as string[], differ: '' };

  // 印度：《廣集》從出生的月亮星座（算第 1 個）數到今天的太陽
  const mine = chart.jyotish.moonSigns, G = S.gocara;
  const india: Classic[] = mine.flatMap((m) => rashi.map((r): Classic => {
    const n = ((r.sign - m + 12) % 12) + 1, [quote, plain, heed] = G.places[n - 1];
    return { id: `sun-${m}-${r.sign}`, title: `太陽走到你的第 ${n} 個星座${r.when ? `（${r.when}）` : ''}`, book: MOON.gocara.book, url: MOON.gocara.url, quote, lang: 'sa-Latn', plain: `${plain}書裡把這個位置算作${G.smooth.includes(n) ? '順' : '不順'}。`, about: '', heed,
      found: [{ name: '你的月亮', state: SIGNS[m], note: mine.length > 1 ? '沒有出生時間，可能是這個，也可能是並列的另一個' : '出生時，恆星黃道' }, { name: '現在的太陽', state: SIGNS[r.sign], note: `從${SIGNS[m]}數過來是第 ${n} 個` }], later: '' };
  }));
  india[india.length - 1].later = G.later; // 同一段說明只放一次

  const asc = chart.astro.angles?.asc ?? null;
  const lines: Line[] = asc === null ? [] : signs.map((x) => { const n = houseOf(x.sign * 30, asc); return { school: '西洋占星', title: `太陽走到你的第 ${n} 宮${x.when ? `（${x.when}）` : ''}`, text: `注意力較容易落在${Y.houses[n - 1][1]}。`, basis: `${SIGNS[x.sign]}；約 30 天換一宮`, source: S.sources.west }; });
  const date = (ms: number, exact: boolean) => { const x = cn(ms), t = exact ? ` ${clock(ms)}` : ''; return ms < start + DAY ? `就在這一天${t}` : `${exact ? '' : '約 '}${x.getUTCFullYear()}/${x.getUTCMonth() + 1}/${x.getUTCDate()}${t}`; };
  const gate = spanOf(months[0])[0];
  const returns = [`回到你出生時的位置：${date(nextAt(start, sunAt(birth), sunAt), known)}。西洋占星叫它「太陽回歸」，當成新一歲的開始。`,
    ...(months.length > 1 ? [] : [`${monthOf(lon) === months[0] ? '下一次進入' : '進入'}你出生的${months[0]}月：${gate}，${date(nextAt(start, S.terms.indexOf(gate) * 15, sunAt), true)}。`])];
  return { ...base, india, west: lines, returns, differ: S.differ };
}
