import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { clockAt, offsetAt } from './time.ts';

type Story = { title: string; tease: string; places: [number, number, string, string][]; refs: [string, string][] } & Record<string, unknown>;
export const planets: {
  zodiac: Record<string, string>; stars: [number, number, number, string][]; lines: Record<string, number[][]>;
  mars: Story & { colors: string[][] }; venus: Story & { rows: [string, string, number[], number][] }; giants: Story & { meet: [string, number][] }; mercury: Story & { rows: [string, string, number][] };
  far: Story & { stars: [string, number, string[][], string][]; events: [number, number, 'sky' | 'say', string, 1?][]; nights: [number[][], number[], number][]; bands: [number, number][][] };
  pair: Story & { months: [string, string, number][]; kings: [string, string, string[], string[]][] };
  earth: Story & { names: string[][]; lodges: string[]; hours: string };
  milky: Omit<Story, 'places'> & { years: [number, string][] };
  solar: { stars: Record<string, string[]>; refs: [string, string][] } & Record<string, unknown>;
} = JSON.parse(readFileSync(new URL('../rules/planets.json', import.meta.url), 'utf8'));

const { stars, lines, zodiac, mars, venus, giants, mercury, far, pair, earth, milky, solar } = planets;
export const stories = { mars, venus, giants, mercury, far, pair, earth, milky };
export { solar };
const MIN = 6e4, DAY = 864e5, rad = Math.PI / 180, STEP = 8, SPAN = 104; // 軌道每 8 天一格，共 832 天；兩次火星衝最多隔約 811 天
const NAKED = { 水星: 'Mercury', 金星: 'Venus', 火星: 'Mars', 木星: 'Jupiter', 土星: 'Saturn' } as const;
const FAR = { 天王星: 'Uranus', 海王星: 'Neptune' } as const; // 肉眼看不清楚，只在自己那一頁的星空圖上畫
const DIRS = ['北邊', '東北邊', '東邊', '東南邊', '南邊', '西南邊', '西邊', '西北邊'], NUM = ['', '一', '兩', '三', '四', '五', '六', '七', '八', '九'];
const r1 = (n: number) => Math.round(n * 10) / 10, r3 = (n: number) => Math.round(n * 1000) / 1000;
export type Place = { name: string; lat: number; lon: number; tz: string };
type Spot = { az: number; alt: number };

/** 地平座標：方位角從北往東算，高度含大氣折射。 */
function look(body: A.Body, ms: number, at: A.Observer): Spot {
  const t = new Date(ms), q = A.Equator(body, t, at, true, true), h = A.Horizon(t, at, q.ra, q.dec, 'normal');
  return { az: h.azimuth, alt: h.altitude };
}
/** 天上兩點的夾角。 */
export const apart = (a: Spot, b: Spot) => Math.acos(Math.min(1, Math.max(-1, Math.sin(a.alt * rad) * Math.sin(b.alt * rad) + Math.cos(a.alt * rad) * Math.cos(b.alt * rad) * Math.cos((a.az - b.az) * rad)))) / rad;

/** 從某一刻起，天夠黑、星夠高的時候：天剛黑、快天亮，以及中間每 10 分鐘各看一次。 */
function night(body: A.Body, from: number, at: A.Observer, dark: number, high: number) {
  const seen: (Spot & { ms: number })[] = [], rise = A.SearchRiseSet(A.Body.Sun, at, +1, new Date(from), 2);
  if (!rise) return { end: from + DAY, seen }; // 永晝或永夜，不下判斷
  const end = rise.date.getTime(), dusk = A.SearchAltitude(A.Body.Sun, at, -1, new Date(end - DAY), 1, dark), dawn = dusk && A.SearchAltitude(A.Body.Sun, at, +1, dusk, 1, dark);
  if (!dawn) return { end, seen };
  const start = Math.ceil(Math.max(from, dusk.date.getTime()) / MIN) * MIN, stop = Math.floor(dawn.date.getTime() / MIN) * MIN, times = [start, stop];
  for (let ms = Math.ceil(start / (10 * MIN)) * 10 * MIN; ms < stop; ms += 10 * MIN) times.push(ms);
  for (const ms of [...new Set(times)].sort((a, b) => a - b)) { if (ms < start || ms > stop) continue; const p = look(body, ms, at); if (p.alt >= high) seen.push({ ...p, ms }); }
  return { end, seen };
}
const fists = (deg: number) => { const n = Math.round(deg / 10); return n < 1 ? '不到一個拳頭' : `約${NUM[n]}個拳頭`; };

const dir = (p: Spot) => DIRS[Math.round(p.az / 45) % 8];
const AU = A.KM_PER_AU / 1e8; // 一個天文單位是幾億公里

/** 某地的日曆說法：「今晚 9 點 51 分」「明天凌晨 2 點」「2027 年 2 月 19 日」。 */
function calendar(place: Place, now: number) {
  const clock = (ms: number) => clockAt(ms + offsetAt(ms, place.tz)), dayNo = (ms: number) => Math.floor((ms + offsetAt(ms, place.tz)) / DAY);
  const when = (ms: number) => {
    const c = clock(ms), d = dayNo(ms) - dayNo(now), part = c.hour < 5 ? '凌晨' : c.hour < 12 ? '早上' : c.hour < 18 ? '傍晚' : '晚上', h = c.hour % 12 || 12, m = c.minute ? ` ${c.minute} 分` : '';
    return `${d === 0 ? (part === '晚上' ? '今晚' : `今天${part}`) : d === 1 ? (part === '晚上' ? '明晚' : `明天${part}`) : `${c.month} 月 ${c.day} 日${part}`} ${h} 點${m}`;
  };
  const date = (ms: number) => { const c = clock(ms); return `${c.year} 年 ${c.month} 月 ${c.day} 日`; };
  return { clock, dayNo, when, date };
}

/** 今晚看得到就用今晚；看不到就往後找第一個看得到的晚上。離太陽不到 near 度時一定看不到，直接跳過。 */
function search(body: A.Body, now: number, at: A.Observer, dark: number, high: number, near: number) {
  let from = now, N = night(body, from, at, dark, high), tries = 0;
  while (!N.seen.length && tries < 260) { tries++; from = tries < 2 ? N.end + 60 * MIN : from + 2 * DAY; if (tries > 1 && A.AngleFromSun(body, new Date(from)) < near) continue; N = night(body, from, at, dark, high); }
  return { ...N, visible: tries < 2 && N.seen.length > 0 };
}

/** 某一刻的星空：這顆行星、其他行星、恆星、月亮。 */
function skyAt(name: keyof typeof NAKED | keyof typeof FAR, spot: Spot & { ms: number }, at: A.Observer) {
  const body = A.Body[{ ...NAKED, ...FAR }[name]], t = new Date(spot.ms), moon = look(A.Body.Moon, spot.ms, at), sun = look(A.Body.Sun, spot.ms, at), mag = A.Illumination(body, t).mag, turn = A.Rotation_EQJ_HOR(A.MakeTime(t), at);
  const sky = stars.map(([ra, dec, m, n]) => { const v = A.RotateVector(turn, A.VectorFromSphere(new A.Spherical(dec, ra, 1), t)), h = A.HorizonFromVector(v, 'normal'); return { az: r1(h.lon), alt: r1(h.lat), mag: m, name: n }; });
  const others = Object.entries(NAKED).filter(([n]) => n !== name).map(([n, en]) => { const p = look(A.Body[en], spot.ms, at); return { name: n, az: r1(p.az), alt: r1(p.alt), mag: r1(A.Illumination(A.Body[en], t).mag) }; }).filter((p) => p.alt > 0);
  // 月亮亮的那一側朝向太陽：給出從月亮往太陽方向 3 度的點
  const k = 3 / apart(moon, sun), slerp = (a: Spot, b: Spot): Spot => { const c = (p: Spot) => [Math.cos(p.alt * rad) * Math.sin(p.az * rad), Math.cos(p.alt * rad) * Math.cos(p.az * rad), Math.sin(p.alt * rad)], w = apart(a, b) * rad, x = c(a).map((v, i) => (Math.sin((1 - k) * w) * v + Math.sin(k * w) * c(b)[i]) / Math.sin(w)); return { az: r1(Math.atan2(x[0], x[1]) / rad), alt: r1(Math.asin(x[2]) / rad) }; };
  const q = A.Equator(body, t, at, true, true), gap = apart(moon, spot);
  return {
    mag, near: moon.alt > 0 && gap < 30 ? (gap < 8 ? '月亮就在它旁邊，很好找。' : `月亮離它${fists(gap)}。`) : '',
    chart: { home: zodiac[A.Constellation(q.ra, q.dec).symbol] ?? null, star: { name, az: r1(spot.az), alt: r1(spot.alt), mag: r1(mag) }, others, stars: sky, lines,
      moon: moon.alt > -2 ? { az: r1(moon.az), alt: r1(moon.alt), lit: Math.round(A.Illumination(A.Body.Moon, t).phase_fraction * 100) / 100, sun: slerp(moon, sun) } : null },
  };
}
const whereTo = (p: Spot) => p.alt >= 65 ? `抬頭看，它幾乎在頭頂，稍微偏${dir(p)}` : `面向${dir(p)}，它在地平線上${fists(p.alt)}高（伸直手臂量）`;
const helio = (b: A.Body, ms: number) => { const v = A.Ecliptic(A.HelioVector(b, new Date(ms))); return [r1(v.elon), r3(Math.hypot(v.vec.x, v.vec.y))]; };

/** 今晚怎麼出現：天黑時已經在天上，就說它在哪裡、什麼時候落下；否則說什麼時候升起。dark 是天夠黑時太陽的高度。 */
function arrive(body: A.Body, N: { end: number; seen: (Spot & { ms: number })[] }, now: number, at: A.Observer, { dayNo, when }: ReturnType<typeof calendar>, dark: number) {
  const first = N.seen[0], rising = A.SearchRiseSet(body, at, +1, new Date(N.end - DAY), 1)?.date.getTime(), setting = A.SearchRiseSet(body, at, -1, new Date(first.ms), 1)?.date.getTime();
  const upAtDusk = !rising || rising < now || look(A.Body.Sun, rising, at).alt > dark;
  return {
    title: !upAtDusk ? `${when(rising!)}，它從${dir(look(body, rising!, at))}升起` : first.ms - now < 20 * MIN ? `現在它就在${dir(first)}的天空` : `${dayNo(first.ms) === dayNo(now) ? '今晚' : '明晚'}天黑後，它已經在${dir(first)}的天空`,
    leave: upAtDusk && setting && setting < N.end ? `${when(setting)}落下。` : '',
  };
}

export function marsSky(place: Place, now: number) {
  const at = new A.Observer(place.lat, place.lon, 0), M = A.Body.Mars, cal = calendar(place, now), { clock, when, date } = cal;
  const km = (ms: number) => A.GeoVector(M, new Date(ms), true).Length() * AU, yi = (x: number) => x.toFixed(2);
  const N = search(M, now, at, -9, 10, 14), first = N.seen[0], best = N.seen.find((p) => p.alt >= 20) ?? N.seen.reduce((a, b) => (b.alt > a.alt ? b : a), first);

  // 距離與下一次「衝」
  const opp = A.SearchRelativeLongitude(M, 0, new Date(now)).date.getTime(), far = km(now), closer = km(now + 5 * DAY) < far, days = Array.from({ length: SPAN + 1 }, (_, i) => now + i * STEP * DAY);
  const orbit = { step: STEP, start: days.map(date), km: days.map((ms) => +yi(km(ms))), opposition: Math.round((opp - now) / DAY / STEP), bodies: (['Mercury', 'Venus', 'Earth', 'Mars'] as const).map((b) => days.map((ms) => helio(A.Body[b], ms))) };
  const trend = { title: closer ? '它正在越來越近' : '它正在越來越遠', text: closer ? '地球在內圈跑得比較快，正在追上它。拉動日期，看兩顆星怎麼靠近，又怎麼分開。' : '地球在內圈跑得比較快，已經超過它。拉動日期，看下一次什麼時候追上。',
    next: `下一次「衝」在 ${date(opp)}，相距約 ${yi(km(opp))} 億公里：太陽和火星分在地球兩邊，整夜都看得見，也是前後這段時間最亮的時候。`, today: `今天相距約 ${yi(far)} 億公里。` };
  const base = { planet: 'mars', place: place.name, visible: N.visible, trend, orbit };
  if (!first) return { ...base, title: '這裡最近看不到火星', text: '這個地點近期沒有夠黑的夜晚，或火星一直太低。', chart: null };
  if (!N.visible) return { ...base, title: '最近看不到火星', text: `它和太陽靠得太近，被陽光蓋住了。以${place.name}為例，大約從 ${date(first.ms)}起，才會在${clock(first.ms).hour < 12 ? '天亮前' : '天黑後'}的${dir(first)}出現。`, chart: null };

  const { title, leave } = arrive(M, N, now, at, cal, -9);

  // 旁邊有什麼：月亮、更亮的行星、同樣偏紅的恆星
  const { mag, near, chart } = skyAt('火星', best, at), brighter = chart.others.filter((p) => p.mag < mag - .5 && apart(p, best) < 35);
  const beside = [near, brighter.length > 0 && `附近更亮、沒那麼紅的是${brighter.map((p) => p.name).join('和')}。`,
    ...chart.stars.filter((x) => ['心宿二', '畢宿五', '參宿四'].includes(x.name) && x.alt > 5 && apart(x, best) < 35).map((x) => `${x.name}也偏紅，但恆星會閃爍，火星的光比較穩。`)].filter(Boolean);
  const bright = mag < -1 ? '現在非常亮，一眼就認得出來。' : mag < 1 ? '現在很亮，顏色偏橘紅。' : '現在不算亮，要在光害少的地方找偏橘紅的一點。';
  const text = `以${place.name}為例，${when(best.ms)}${whereTo(best)}。${beside.join('')}${bright}${leave}`;
  return { ...base, title, text, chart: { at: when(best.ms), ...chart } };
}

const V = A.Body.Venus, LOOP = 4, ROSE = 5; // 一輪每 4 天一格；八年的路徑每 5 天一點

/** 金星這一輪：從清晨第一次看得到，到下一次清晨看得到。看得到的標準是太陽在地平線下 6 度時，金星高過 3 度。 */
function venusCycle(place: Place, now: number, at: A.Observer) {
  const { dayNo, date, clock } = calendar(place, now), noon = (n: number) => { const ms = n * DAY + DAY / 2; return ms - offsetAt(ms, place.tz); }; // 當地第 n 天的正午
  const height = (n: number, side: 1 | -1) => { const t = A.SearchAltitude(A.Body.Sun, at, side, new Date(noon(n - (side > 0 ? 1 : 0))), 1.5, -6); return t ? look(V, t.date.getTime(), at).alt : -90; };
  const inner = (ms: number) => A.SearchRelativeLongitude(V, 0, new Date(ms)).date.getTime();
  /** 從第 n 天起逐日找，直到這一側看得到。 */
  const until = (n: number, step: 1 | -1, side: 1 | -1) => { for (let i = 0; i < 200; i++, n += step) if (height(n, side) >= 3) return n; return n; };
  let c0 = inner(now - 640 * DAY); for (let next = inner(c0 + 30 * DAY); next <= now; next = inner(c0 + 30 * DAY)) c0 = next;
  let first = until(dayNo(c0) + 1, 1, 1); if (dayNo(now) < first) { c0 = inner(c0 - 640 * DAY); while (inner(c0 + 30 * DAY) < now - 60 * DAY) c0 = inner(c0 + 30 * DAY); first = until(dayNo(c0) + 1, 1, 1); }
  const outer = dayNo(A.SearchRelativeLongitude(V, 180, new Date(c0)).date.getTime()), c1 = inner(c0 + 30 * DAY), end = until(dayNo(c1) + 1, 1, 1);
  const amEnd = until(outer, -1, 1), pmStart = until(outer, 1, -1), pmEnd = Math.min(end - 1, until(dayNo(c1), -1, -1)), segs = [amEnd - first + 1, pmStart - amEnd - 1, pmEnd - pmStart + 1, end - pmEnd - 1];
  const today = dayNo(now) - first, off = today % LOOP, loop = [];
  for (let n = first + off; n < end; n += LOOP) {
    const ms = noon(n), t = new Date(ms), tag = n <= amEnd ? 'am' : n < pmStart ? 'off' : n <= pmEnd ? 'pm' : 'off';
    loop.push([date(ms), helio(A.Body.Earth, ms), helio(V, ms), Math.round(A.Illumination(V, t).phase_fraction * 100), r3(A.GeoVector(V, t, true).Length()), tag === 'off' ? 0 : r1(height(n, tag === 'am' ? 1 : -1)), tag]);
  }
  // 八年：從地球看，金星走過的路；五次從地球和太陽中間經過
  const rose = [], meet = []; for (let d = 0; d <= 2925; d += ROSE) { const g = A.Ecliptic(A.GeoVector(V, new Date(c0 + d * DAY), true)).vec; rose.push(r3(g.x), r3(g.y)); }
  for (let i = 0, ms = c0; i < 5; i++, ms = inner(ms + 30 * DAY)) meet.push([Math.round((ms - c0) / DAY / ROSE), date(ms)]);
  const years = [first, end].map((n) => clock(noon(n)).year), sum = end - first;
  return { loop, step: LOOP, off, today: (today - off) / LOOP, real: ['實際', `${years[0]} 到 ${years[1]} 年這一輪`, segs, sum], rose, meet };
}

export function venusSky(place: Place, now: number) {
  const at = new A.Observer(place.lat, place.lon, 0), { dayNo, when, date } = calendar(place, now), N = search(V, now, at, -6, 5, 6);
  const base = { planet: 'venus', place: place.name, visible: N.visible, ...venusCycle(place, now, at) };
  // 傍晚在西邊，清晨在東邊：傍晚取天剛黑，清晨取天快亮
  const evening = N.seen.filter((p) => p.az > 180), dusk = evening.length > 0, best = dusk ? evening[0] : N.seen.at(-1);
  if (!best) return { ...base, title: '這裡最近看不到金星', text: '這個地點近期沒有夠黑的夜晚，或金星一直太低。', chart: null };
  if (!N.visible) return { ...base, title: '最近看不到金星', text: `它和太陽靠得太近，被陽光蓋住了。以${place.name}為例，大約從 ${date(best.ms)}起，才會在${dusk ? '天黑後' : '天亮前'}的${dir(best)}出現。`, chart: null };
  const first = N.seen[0], { near, chart } = skyAt('金星', best, at), rising = A.SearchRiseSet(V, at, +1, new Date(N.end - DAY), 1)?.date.getTime(), setting = A.SearchRiseSet(V, at, -1, new Date(best.ms), 1)?.date.getTime();
  const title = first.ms - now < 20 * MIN ? `現在它就在${dir(first)}的天空` : dusk ? `${dayNo(best.ms) === dayNo(now) ? '今晚' : '明晚'}天黑後，它已經在${dir(best)}的天空` : rising && rising > now ? `${when(rising)}，它從${dir(look(V, rising, at))}升起` : `${when(first.ms)}，它在${dir(first)}的天空`;
  const text = `以${place.name}為例，${when(best.ms)}${whereTo(best)}。除了月亮，它是夜空裡最亮的一顆。${near}${dusk ? (setting ? `${when(setting)}落下。` : '') : `${when(N.end)}日出，之後就被陽光蓋住。`}`;
  return { ...base, title, text, chart: { at: when(best.ms), ...chart } };
}

const H = A.Body.Mercury, SEASONS = [['冬', 225], ['春', 315], ['夏', 45], ['秋', 135]] as const; // 立冬、立春、立夏、立秋時太陽的黃經
/** 水星這一年：從這一季的第一天起，連續四季，每天天亮前與天黑後它在哪裡。看得到的標準是太陽在地平線下 6 度時，水星高過 5 度、亮度 1.5 等以內。 */
function mercuryYear(place: Place, now: number, at: A.Observer) {
  const { dayNo } = calendar(place, now), midnight = (n: number) => { const ms = n * DAY; return ms - offsetAt(ms, place.tz); }, today = dayNo(now);
  // 先由太陽現在的黃經估出大約哪一天，再在前後五天內細找；一次找一整年會漏掉
  const late = midnight(today + 1), sun = A.SunPosition(new Date(late)).elon, turn = (deg: number, ahead: boolean) => dayNo(A.SearchSunLongitude(deg, new Date(late + ((ahead ? (deg - sun + 360) % 360 : -((sun - deg + 360) % 360)) * 365.25 / 360 - 5) * DAY), 10)!.date.getTime());
  const next = SEASONS.map(([name, deg]) => ({ name, deg, n: turn(deg, true) })).sort((a, b) => a.n - b.n), first = turn(next[3].deg, false), cuts = [first, ...next.map((x) => x.n)], count = cuts[4] - first;
  const one = (n: number, side: 1 | -1) => {
    const t = A.SearchAltitude(A.Body.Sun, at, side, new Date(midnight(n) + (side > 0 ? 0 : DAY / 2)), .5, -6); if (!t) return null; // 高緯度的夏天整夜不夠黑
    const ms = t.date.getTime(), p = look(H, ms, at), sun = look(A.Body.Sun, ms, at); return { ...p, ms, side: r1((p.az - sun.az + 540) % 360 - 180), ok: p.alt >= 5 && A.Illumination(H, t).mag <= 1.5 };
  };
  // 多算 60 天，才知道最後一段到哪一天結束
  const all = Array.from({ length: count + 60 }, (_, i) => ({ am: one(first + i, 1), pm: one(first + i, -1) })), runs: { from: number; to: number; pm: boolean }[] = [];
  for (const pm of [false, true]) for (let i = 0, from = -1; i <= all.length; i++) { const ok = !!(i < all.length && all[i][pm ? 'pm' : 'am']?.ok); if (ok && from < 0) from = i; if (!ok && from >= 0) { runs.push({ from, to: i - 1, pm }); from = -1; } }
  const days = all.slice(0, count).map(({ am, pm }) => [r1(am?.alt ?? -90), am?.side ?? 0, r1(pm?.alt ?? -90), pm?.side ?? 0, (am?.ok ? 1 : 0) + (pm?.ok ? 2 : 0)]);
  const seasons = [next[3], ...next.slice(0, 3)].map(({ name }, i) => { const L = days.slice(cuts[i] - first, cuts[i + 1] - first); return [name, L.filter((x) => x[4] & 1).length, L.filter((x) => x[4] & 2).length]; });
  return { all, runs: runs.sort((a, b) => a.from - b.from), year: { start: first, today: today - first, cuts: cuts.map((n) => n - first), days, seasons } };
}

/** 水星：24 小時內看得到就說時間；看不到就說下一段在哪幾天，並畫出那段最高的一天。 */
export function mercurySky(place: Place, now: number) {
  const at = new A.Observer(place.lat, place.lon, 0), { dayNo, when, date } = calendar(place, now), { all, runs, year } = mercuryYear(place, now, at), base = { planet: 'mercury', place: place.name, year };
  const day = (i: number, after?: number) => { const d = new Date((year.start + i) * DAY), y = d.getUTCFullYear(); return `${after !== undefined && new Date((year.start + after) * DAY).getUTCFullYear() === y ? '' : `${y} 年 `}${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`; };
  const soon = [year.today, year.today + 1].flatMap((i) => [all[i].am, all[i].pm]).filter((x) => x?.ok && x.ms > now - 15 * MIN && x.ms < now + DAY).sort((a, b) => a!.ms - b!.ms)[0];
  const run = soon ? runs.find((r) => r.pm === soon.az > 180 && r.from <= dayNo(soon.ms) - year.start && r.to >= dayNo(soon.ms) - year.start)! : runs.find((r) => r.from > year.today);
  if (!run) return { ...base, visible: false, title: '這裡最近看不到水星', text: '這個地點近期沒有夠黑的時候，或水星一直太低。', chart: null };
  const span = Array.from({ length: run.to - run.from + 1 }, (_, i) => all[run.from + i][run.pm ? 'pm' : 'am']!), top = span.reduce((a, b) => (b.alt > a.alt ? b : a)), ms = Math.round((soon ?? top).ms / MIN) * MIN, best = { ...look(H, ms, at), ms };
  const { near, chart } = skyAt('水星', best, at), side = run.pm ? '傍晚' : '清晨', edge = A.SearchRiseSet(run.pm ? H : A.Body.Sun, at, run.pm ? -1 : 1, new Date(ms), 1)?.date.getTime();
  const then = edge && (soon ? when(edge) : when(edge).replace(/^\d+ 月 \d+ 日/, '當天')), text = `${when(ms)}，${whereTo(best)}。${near}${then ? (run.pm ? `${then}落下。` : `${then}日出，之後就被陽光蓋住。`) : ''}要找${run.pm ? '西' : '東'}邊沒有遮擋的地方。`, shown = { at: when(ms), ...chart };
  if (soon) return { ...base, visible: true, title: `${when(ms)}，它在${dir(best)}的低空`, text: `以${place.name}為例，${text}`, next: `這一段${side}到 ${day(run.to)}為止。最高的一天是 ${date(top.ms)}。`, chart: shown };
  return { ...base, visible: false, title: `今天看不到水星，這是 ${when(ms).match(/^\d+ 月 \d+ 日/)?.[0] ?? '下一次'}的天空`, text: `它離太陽太近，不夠高或不夠亮。以${place.name}為例，下一段好時機是 ${day(run.from)}到 ${day(run.to, run.from)}的${side}。最高的一天，${text}`, chart: shown };
}

const YEARS = 100; // 指針畫到幾歲
/** 從出生那天起，每個月一格：木星與土星離出生時的方向多遠（度，一圈 360），以及回到原點的年齡。只用到日期，兩顆都走得慢，時辰不影響。 */
function hands(born: Born, today: Born) {
  const { year, month, day } = born, lon = (b: A.Body, ms: number) => A.Ecliptic(A.GeoVector(b, new Date(ms), true)).elon;
  const days = Array.from({ length: YEARS * 12 + 1 }, (_, i) => Date.UTC(year, month - 1 + i, Math.min(day, new Date(Date.UTC(year, month + i, 0)).getUTCDate()), 4));
  const [jupiter, saturn] = [A.Body.Jupiter, A.Body.Saturn].map((b) => {
    const start = lon(b, days[0]), path = [0], laps: [number, number][] = [];
    for (let i = 1, before = start, sum = 0; i < days.length; i++) { const x = lon(b, days[i]); sum += ((x - before + 540) % 360) - 180; before = x; path.push(r1(sum)); }
    // 行星有時倒退，同一圈可能經過原點三次：記第一次和最後一次的年齡
    for (let k = 360; ; k += 360) { const hit: number[] = []; for (let i = 1; i < path.length; i++) if (path[i] !== path[i - 1] && (path[i - 1] - k) * (path[i] - k) <= 0) hit.push((i - 1 + (k - path[i - 1]) / (path[i] - path[i - 1])) / 12); if (!hit.length) break; laps.push([r3(hit[0]), r3(hit.at(-1)!)]); }
    return { start: r1(start), path, laps };
  });
  const age = (today.year - year) * 12 + today.month - month - (today.day < day ? 1 : 0);
  return { born: [year, month, day], now: Math.min(YEARS * 12, Math.max(0, age)), jupiter, saturn };
}
type Born = { year: number; month: number; day: number };

/** 木星與土星：今晚各在哪裡；有生日時，加上兩根指針。 */
export function giantsSky(place: Place, now: number, born: Born | null) {
  const at = new A.Observer(place.lat, place.lon, 0), cal = calendar(place, now), { when, date, clock } = cal, today = clock(now);
  const each = ([['木星', A.Body.Jupiter, -6, 12], ['土星', A.Body.Saturn, -9, 14]] as const).map(([name, body, dark, near]) => {
    const N = search(body, now, at, dark, 10, near), first = N.seen[0]; if (!first) return { name, visible: false, title: `這裡最近看不到${name}`, text: `這個地點近期沒有夠黑的夜晚，或${name}一直太低。`, chart: null };
    if (!N.visible) return { name, visible: false, title: `最近看不到${name}`, text: `它和太陽靠得太近，被陽光蓋住了。以${place.name}為例，大約從 ${date(first.ms)}起，才會在${clock(first.ms).hour < 12 ? '天亮前' : '天黑後'}的${dir(first)}出現。`, chart: null };
    const best = N.seen.find((p) => p.alt >= 20) ?? N.seen.reduce((a, b) => (b.alt > a.alt ? b : a), first), { title, leave } = arrive(body, N, now, at, cal, dark), { near: moon, chart } = skyAt(name, best, at);
    const about = name === '木星' ? '它的光偏白、很穩，除了月亮和金星，通常是夜空裡最亮的一顆。' : `它的光偏黃、很穩，不太閃。光環要用望遠鏡才看得到，現在斜 ${Math.round(Math.abs(A.Illumination(body, new Date(best.ms)).ring_tilt!))} 度。`;
    return { name, visible: true, title, text: `以${place.name}為例，${when(best.ms)}${whereTo(best)}。${moon}${about}${leave}`, next: `下一次整夜都看得到，是 ${date(A.SearchRelativeLongitude(body, 0, new Date(now)).date.getTime())}前後。`, chart: { at: when(best.ms), ...chart } };
  });
  return { planet: 'giants', place: place.name, today: [today.year, today.month, today.day].map((n) => String(n).padStart(2, '0')).join('-'), each, hands: born && hands(born, today) };
}

/** 天王星、海王星、冥王星：要等天很黑、星夠高。前兩顆畫出位置，冥王星太暗，只說它在哪個星座。 */
export function farSky(place: Place, now: number) {
  const at = new A.Observer(place.lat, place.lon, 0), cal = calendar(place, now), { when, date, clock } = cal, DARK = -12;
  const home = (b: A.Body) => { const q = A.Equator(b, new Date(now), at, false, true); return zodiac[A.Constellation(q.ra, q.dec).symbol]; }, bright = (b: A.Body, ms: number) => A.Illumination(b, new Date(ms)).mag.toFixed(1);
  const full = (b: A.Body) => date(A.SearchRelativeLongitude(b, 0, new Date(now)).date.getTime());
  const each = ([['天王星', A.Body.Uranus, 18], ['海王星', A.Body.Neptune, 22]] as const).map(([name, body, near]) => {
    const N = search(body, now, at, DARK, 20, near), first = N.seen[0]; if (!first) return { name, visible: false, title: `這裡最近看不到${name}`, text: `這個地點近期沒有夠黑的夜晚，或${name}一直太低。`, chart: null };
    if (!N.visible) return { name, visible: false, title: `最近看不到${name}`, text: `它和太陽靠得太近，或天黑後太低。以${place.name}為例，大約從 ${date(first.ms)}起，才會在${clock(first.ms).hour < 12 ? '天亮前' : '天黑後'}的${dir(first)}出現。`, chart: null };
    const best = N.seen.find((p) => p.alt >= 40) ?? N.seen.reduce((a, b) => (b.alt > a.alt ? b : a), first), { title, leave } = arrive(body, N, now, at, cal, DARK), { chart } = skyAt(name, best, at);
    const moon = chart.moon && chart.moon.alt > 0 && chart.moon.lit > .3 ? '這時月亮也在天上，月光會讓它更難找。' : '', how = name === '天王星' ? '在很黑的地方，眼力好才勉強看得到，用雙筒望遠鏡比較容易。' : '肉眼看不到，一定要用望遠鏡。';
    return { name, visible: true, title, text: `以${place.name}為例，${when(best.ms)}${whereTo(best)}。亮度 ${bright(body, best.ms)} 等，數字越大越暗。${how}圖上的圓圈標出它的位置。${moon}${leave}`, next: `下一次整夜都在天上，是 ${full(body)}前後。`, chart: { at: when(best.ms), ...chart } };
  });
  const P = A.Body.Pluto, where = home(P);
  return { planet: 'far', place: place.name, year: clock(now).year, each: [...each, { name: '冥王星', visible: false, title: '冥王星太暗，一般的望遠鏡也看不到', text: `${where ? `它現在在${where}，` : ''}亮度 ${bright(P, now)} 等，數字越大越暗。人在很黑的地方，肉眼大約只看得到 6 等。`, next: `下一次整夜都在天上，是 ${full(P)}前後。`, chart: null }] };
}

/** 月亮的北邊在畫面上往左斜幾度（0 是朝上），面對月亮看。 */
export function moonTilt(ms: number, at: A.Observer) {
  const t = A.MakeTime(new Date(ms)), turn = A.Rotation_EQJ_HOR(t, at), unit = (v: A.Vector) => { const w = A.RotateVector(turn, v), n = Math.hypot(w.x, w.y, w.z); return [w.x / n, w.y / n, w.z / n]; };
  const q = A.Equator(A.Body.Moon, t, at, false, true), m = unit(A.VectorFromSphere(new A.Spherical(q.dec, q.ra * 15, 1), t)), n = unit(A.RotationAxis(A.Body.Moon, t).north);
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], up = [-m[2] * m[0], -m[2] * m[1], 1 - m[2] * m[2]], right = [m[1] * up[2] - m[2] * up[1], m[2] * up[0] - m[0] * up[2], m[0] * up[1] - m[1] * up[0]];
  return Math.round(Math.atan2(-dot(n, right), dot(n, up)) / rad);
}
/** 太陽和月亮：下一次滿月傍晚、今天的月亮，以及這裡接下來看得清楚的日月食。 */
export function pairSky(place: Place, now: number) {
  const at = new A.Observer(place.lat, place.lon, 0), { clock, dayNo, when, date } = calendar(place, now), MOON = A.Body.Moon, SUN = A.Body.Sun;
  const part = (h: number) => (h < 5 ? '凌晨' : h < 8 ? '清晨' : h < 12 ? '上午' : h < 13 ? '中午' : h < 17 ? '下午' : h < 19 ? '傍晚' : '晚上');
  /** 一串時刻寫成「晚上 11:07」；同一段時間只寫一次，日期不同時寫前一晚。 */
  const teller = (day: number) => { let last = ''; return (ms: number) => { const c = clock(ms), p = `${dayNo(ms) < day ? '前一天' : dayNo(ms) > day ? '隔天' : ''}${part(c.hour)}`, out = `${p === last ? '' : p} ${c.hour % 12 || 12}:${String(c.minute).padStart(2, '0')}`; last = p; return out; }; };
  const tenths = (x: number) => { const n = Math.round(x * 10); return n === 5 ? '約一半' : n > 9 ? '九成以上' : `約${n === 2 ? '兩' : NUM[n]}成`; };
  /** 從 a 到 b，這顆星在地平線上的那一段。 */
  const span = (body: A.Body, a: number, b: number) => { const up: (Spot & { ms: number })[] = []; for (let ms = a; ms <= b; ms += MIN) { const p = look(body, ms, at); if (p.alt > 0) up.push({ ...p, ms }); } return up; };

  type Row = { ms: number; date: string; kind: string; text: string; total: boolean }; const moons: Row[] = [], suns: Row[] = [];
  let L = A.SearchLunarEclipse(new Date(now - DAY)); for (let i = 0; i < 60 && moons.length < 3; i++, L = A.NextLunarEclipse(L.peak)) {
    if (L.kind === A.EclipseKind.Penumbral || L.obscuration < .1) continue; const mid = L.peak.date.getTime(), a = mid - L.sd_partial * MIN, b = mid + L.sd_partial * MIN; if (b < now) continue;
    const up = span(MOON, a, b), best = Math.max(...up.map((p) => p.alt)); if (!up.length || best < 5) continue;
    const from = up[0].ms, to = up.at(-1)!.ms, late = from - a > 2 * MIN, early = b - to > 2 * MIN, say = teller(dayNo(mid)), total = L.kind === A.EclipseKind.Total, ta = Math.max(from, mid - L.sd_total * MIN), tb = Math.min(to, mid + L.sd_total * MIN), whole = total && tb - ta > 5 * MIN, high = look(MOON, Math.min(to, Math.max(from, mid)), at).alt;
    const inner = teller(dayNo(mid)), text = `${say(from)} 到${say(to)}${whole ? `，其中${inner(ta)} 到${inner(tb)} 整個變成暗紅色` : total ? '，看不到整個變紅的時候' : mid >= from && mid <= to ? `，最多遮住${tenths(L.obscuration)}` : ''}。${late ? '月亮升起時已經開始。' : ''}${early ? '還沒結束，月亮就落下。' : ''}${high > 65 ? '最深的時候，月亮就在頭頂附近。' : high < 12 ? '最深的時候月亮很低，要找沒有遮擋的地方。' : ''}`;
    moons.push({ ms: mid, date: date(mid), kind: total ? '月全食' : '月偏食', text, total: whole });
  }
  let E = A.SearchLocalSolarEclipse(new Date(now - DAY), at); for (let i = 0; i < 40 && suns.length < 2; i++, E = A.NextLocalSolarEclipse(E.peak.time, at)) {
    const mid = E.peak.time.date.getTime(), up = span(SUN, E.partial_begin.time.date.getTime(), E.partial_end.time.date.getTime()); if (E.partial_end.time.date.getTime() < now || E.peak.altitude < 3 || E.obscuration < .1 || !up.length) continue;
    const say = teller(dayNo(mid)), inner = teller(dayNo(mid)), kind = { partial: '日偏食', annular: '日環食', total: '日全食', penumbral: '日偏食' }[E.kind], [ta, tb] = [E.total_begin, E.total_end].map((x) => x?.time.date.getTime());
    suns.push({ ms: mid, date: date(mid), kind, total: false, text: `${say(up[0].ms)} 到${say(up.at(-1)!.ms)}，${ta && tb ? `其中${inner(ta)} 到${inner(tb)} ${kind === '日全食' ? '整個遮住' : '只剩一圈光'}` : `最多遮住${tenths(E.obscuration)}`}。要用合格的濾光鏡。` });
  }

  // 下一次滿月：前後三天裡，月亮升起和日落最接近的那個傍晚
  const full = A.SearchMoonPhase(180, new Date(now - DAY), 45)!.date.getTime(), evening = (f: number) => [-1, 0, 1].flatMap((d) => {
    const noon = (dayNo(f) + d) * DAY + DAY / 2, start = noon - offsetAt(noon, place.tz), set = A.SearchRiseSet(SUN, at, -1, new Date(start), 1)?.date.getTime(), rise = A.SearchRiseSet(MOON, at, +1, new Date(start - 2 * 60 * MIN), 1)?.date.getTime(); return set && rise ? [{ set, rise, gap: Math.abs(rise - set) }] : []; }).sort((a, b) => a.gap - b.gap)[0];
  let E1 = evening(full); if (!E1 || E1.rise < now) E1 = evening(A.SearchMoonPhase(180, new Date(full + 5 * DAY), 45)!.date.getTime());
  const t = new Date(now), lit = A.Illumination(MOON, t).phase_fraction, more = A.MoonPhase(t) < 180, high = look(MOON, now, at).alt > 0, rise = A.SearchRiseSet(MOON, at, +1, t, 2)!.date.getTime(), set = A.SearchRiseSet(MOON, at, -1, new Date(high ? now : rise), 2)!.date.getTime();
  const today = `今天的月亮${lit < .03 ? '幾乎看不到，正是新月前後' : lit > .97 ? '差不多是圓的' : `亮了${tenths(lit)}，${more ? '一天比一天圓' : '一天比一天缺'}`}。${high ? `現在就在天上，${when(set)}落下。` : `${when(rise)}升起。`}`;
  if (!E1) return { planet: 'pair', place: place.name, tilt: [0, 0, 0], title: '接下來的月亮', text: today, chart: null, eclipses: [...moons, ...suns].sort((a, b) => a.ms - b.ms) };
  const down = A.SearchRiseSet(MOON, at, -1, new Date(E1.rise), 2)!.date.getTime(), top = A.SearchHourAngle(MOON, at, 0, new Date(E1.rise)), flip = (d: number) => (Math.abs(d) > 90 && top.hor.altitude > 75 ? d - 180 * Math.sign(d) : d); // 幾乎在頭頂時，轉個身就能讓北邊朝上
  const tilt = [moonTilt(E1.rise + 45 * MIN, at), flip(moonTilt(top.time.date.getTime(), at)), moonTilt(down - 45 * MIN, at)], c = clock(E1.rise), standing = tilt[0] > 40 && tilt[0] < 130, say = teller(dayNo(E1.rise));
  return {
    planet: 'pair', place: place.name, tilt, title: `${c.month} 月 ${c.day} 日${part(c.hour)}，去${standing ? '看站著的兔子' : '找月亮上的兔子'}`,
    text: `以${place.name}為例，${date(E1.rise)}前後是滿月。月亮${say(E1.rise)} 從東邊升起，${say(E1.set).trim()} 日落，兩個時間很接近。${standing ? '剛升起時，兔子的耳朵朝上。' : ''}${today}`, chart: null, eclipses: [...moons, ...suns].sort((a, b) => a.ms - b.ms),
  };
}

const TURN = 86164.0905e3, WATCH = ['天狼星', '大角星', '織女星', '五車二', '南河三', '參宿四', '牛郎星', '畢宿五', '心宿二', '角宿一', '北落師門', '軒轅十四', '婁宿三']; // 地球對著星星轉一圈的毫秒數；一年四季輪流在晚上升起的亮星
/** 地球：當地今天是星期幾、輪到哪一宿；一顆晚上升起的亮星，看它每天早 4 分鐘。 */
export function earthSky(place: Place, now: number) {
  const at = new A.Observer(place.lat, place.lon, 0), { clock, dayNo, when, date } = calendar(place, now), n = dayNo(now), week = (n + 4) % 7; // 1970-01-01 是星期四
  const today = { week, lodge: earth.lodges.join('')[(n + 4) % 28] };
  const rise = (from: number) => A.SearchRiseSet(A.Body.Star1, at, +1, new Date(from), 1.1)?.date.getTime(), dark = (ms: number) => look(A.Body.Sun, ms, at).alt < -9;
  const list = stars.filter((s) => WATCH.includes(s[3])).flatMap(([ra, dec, mag, name]) => {
    A.DefineStar(A.Body.Star1, ra / 15, dec, 100); const ms = rise(now); if (!ms || !dark(ms) || clock(ms).hour < 16) return []; const c = clock(ms); return [{ name, ra, dec, ms, score: mag + (c.hour + c.minute / 60 - 18) * .5 }]; // 越亮、越早升起的越好
  }).sort((a, b) => a.score - b.score);
  const speed = Math.round(2 * Math.PI * 6378.137 * Math.cos(place.lat * rad) / (TURN / 36e5)), set = A.SearchRiseSet(A.Body.Sun, at, -1, new Date(now), 1)?.date.getTime(), moon = pairSky(place, now).eclipses.find((e) => e.kind.startsWith('月'));
  const more = [['地球的影子', `${set ? `${when(set)}日落。` : ''}晴天的話，日落後背對太陽看東邊。貼著地平線有一條暗藍色的帶子，慢慢往上升。`], ['地球是圓的', `月食時，看月亮上的影子，邊緣是彎的。${moon ? `在${place.name}，下一次看得清楚的是 ${moon.date}的${moon.kind}。` : ''}`]];
  const base = { planet: 'earth', place: place.name, today, speed, more, chart: null }, star = list[0];
  if (!star) return { ...base, star: '', rises: [], title: '同一顆星，每天早 4 分鐘', text: '地球一邊自轉，一邊繞著太陽往前走，所以同一顆星每天會早約 4 分鐘升起。' };
  A.DefineStar(A.Body.Star1, star.ra / 15, star.dec, 100); const from = dir(look(A.Body.Star1, star.ms, at));
  const rises = [0, 1, 2, 7, 30].map((d) => { const ms = d ? rise(star.ms + d * TURN - 10 * MIN)! : star.ms, c = clock(ms); return [`${c.month} 月 ${c.day} 日`, `${c.hour < 17 ? '下午' : c.hour < 18 ? '傍晚' : '晚上'} ${c.hour % 12 || 12}:${String(c.minute).padStart(2, '0')}`, dark(ms) ? '' : '天黑時，它已經在天上']; });
  return { ...base, star: star.name, rises, title: `${star.name}，每天早 4 分鐘`, text: `以${place.name}為例，${when(star.ms)}，${star.name}從${from}升起。記下時間，過幾天再看一次。地球一邊自轉，一邊繞著太陽往前走，所以同一顆星每天會早約 4 分鐘升起。` };
}

/** 銀河中心什麼時候看得到：天全黑（太陽在地平線下 18 度），中心高過 10 度。 */
export function milkySky(place: Place, now: number) {
  A.DefineStar(A.Body.Star1, 266.405 / 15, -28.936, 26000);
  const core = A.Body.Star1, at = new A.Observer(place.lat, place.lon, 0), { clock, when, date } = calendar(place, now), DARK = -18, HIGH = 10;
  const top = (seen: (Spot & { ms: number })[]) => seen.reduce((a, b) => (b.alt > a.alt ? b : a)), local = (y: number, m: number, d: number, h: number) => { const w = Date.UTC(y, m, d, h); return w - offsetAt(w - offsetAt(w, place.tz), place.tz); };
  const N = search(core, now, at, DARK, HIGH, 30), base = { planet: 'milky', place: place.name, chart: null }, c = clock(now);
  // 晚上 9 點就看得到的月份：每個月 15 日各看一次
  const early = Array.from({ length: 12 }, (_, i) => { const ms = local(c.year, i, 15, 21); return look(A.Body.Sun, ms, at).alt < DARK && look(core, ms, at).alt >= HIGH; }), first = early.findIndex((v, i) => v && !early[(i + 11) % 12]), count = early.filter(Boolean).length;
  // 最好的一晚：接下來一年的新月裡，中心最高、又不必等到太晚的
  let best: (Spot & { ms: number }) | null = null, score = 0;
  for (let t = A.SearchMoonPhase(0, new Date(now), 40), i = 0; t && i < 13; t = A.SearchMoonPhase(0, new Date(t.date.getTime() + 20 * DAY), 40), i++) {
    const d = clock(t.date.getTime()), from = local(d.year, d.month - 1, d.day, 12), seen = night(core, from, at, DARK, HIGH).seen.filter((p) => p.ms > now && p.ms - from < 12 * 36e5); if (!seen.length) continue;
    const p = top(seen), v = p.alt - Math.max(0, (p.ms - from) / 36e5 - 9) * 3; if (!best || v > score + .5) { best = p; score = v; }
  }
  const b = best!, hour = clock(b.ms), more = [['晚上就看得到的月份', `在${place.name}，晚上 9 點就看得到的是 ${first + 1} 月到 ${(first + count - 1) % 12 + 1} 月，往${dir(b)}看。`], ['最好的一晚', `${date(b.ms)}，沒有月光。晚上 ${hour.hour % 12 || 12} 點左右最高，離地平線約 ${Math.round(b.alt)} 度。要找沒有燈光的地方。`]];
  if (N.visible) {
    const p = top(N.seen), t = new Date(p.ms), bright = look(A.Body.Moon, p.ms, at).alt > 0 && A.Illumination(A.Body.Moon, t).phase_fraction > .25, [a, z] = [N.seen[0], N.seen.at(-1)!];
    return { ...base, visible: true, title: `${clock(a.ms).hour < 12 ? '天亮前' : '今晚'}看得到銀河中心`, text: `${z.ms - a.ms < 20 * MIN ? `只有${when(z.ms)}前後看得到。那時它在` : `${when(a.ms)}到${when(z.ms)}，天夠黑，它也夠高。${when(p.ms)}最高，在`}${dir(p)}，離地平線約 ${Math.round(p.alt)} 度。${bright ? '那時有月光，銀河會變淡。' : '那時沒有明顯的月光。'}`, more };
  }
  const p = N.seen[0], h = clock(p.ms).hour;
  return { ...base, visible: false, title: '今晚看不到銀河中心', text: `現在的太陽和銀河中心在差不多的方向，太陽下山，它也跟著下山。半夜在天上的是另一側，也就是往盤子外面看的方向，比較淡。大約從 ${date(p.ms)}起，${h < 12 ? '天亮前' : '天黑後'}往${dir(p)}看，才看得到。`, more };
}

const ORBITS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] as const, SEEN = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const;
/** 太陽系入口圖：從今天起一年，每天中午各星的黃經。helio 從太陽看，geo 從地球看，順序同上面兩列。 */
export function solarMap(year: number, month: number, day: number) {
  const noon = Array.from({ length: 366 }, (_, i) => new Date(year, month - 1, day + i, 12)), lon = (v: A.Vector) => r1(A.Ecliptic(v).elon) % 360;
  return {
    start: Date.UTC(year, month - 1, day) / DAY,
    helio: noon.map((t) => ORBITS.map((b) => lon(A.HelioVector(A.Body[b], t)))),
    geo: noon.map((t) => SEEN.map((b) => lon(A.GeoVector(A.Body[b], t, true)))),
  };
}
