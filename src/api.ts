import { readFileSync } from 'node:fs';
import { atlas, dayPage } from './atlas.ts';
import { bigfive, checkAnswers, score } from './bigfive.ts';
import { J, dashaYear } from './jyotish.ts';
import { mayaReturns } from './maya.ts';
import { checkBorn, validateProfile, type Profile } from './natal.ts';
import { portrait } from './portrait.ts';
import { read } from './iching.ts';
import { influence } from './now.ts';
import { axes, converge, overview } from './overview.ts';
import { dayIn, learn } from './learn.ts';
import { safety } from './safety.ts';
import { readCards } from './tarot.ts';
import { earthSky, farSky, giantsSky, marsSky, mercurySky, milkySky, pairSky, solar, solarMap, stories, venusSky } from './sky.ts';
import { METHODS, ask, trial, type Input } from './session.ts';
import { timeline, yearView } from './years.ts';
import { dayKey } from './time.ts';

const places = JSON.parse(readFileSync(new URL('../config/places.json', import.meta.url), 'utf8'));
export class HttpError extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status; } }

const text = (v: unknown, max: number): string => {
  if (typeof v !== 'string' || v.length > max) throw new HttpError(400, `文字不正確或超過 ${max} 字`);
  return v.trim();
};
/** 頁面送來的出生資料：只取需要的欄位並檢查。 */
function profileOf(b: any): Profile {
  if (!b || typeof b !== 'object') throw new HttpError(400, '請先填出生資料');
  const p: Profile = { year: b.year, month: b.month, day: b.day, hour: b.hour, minute: b.minute, gender: b.gender ?? null, dayBoundary: b.dayBoundary, place: b.place, lat: b.lat, lon: b.lon, tz: b.tz };
  attempt(() => { validateProfile(p); checkBorn(p, new Date()); });
  return p;
}
/** 日曆的一頁，加上這一天對本命的影響。 */
function daily(p: Profile | null, date: string, now: Date) {
  const day = dayPage(date, now);
  if (!p) return { day, me: null };
  const chart = portrait(p);
  return { day, me: influence(p, chart, day, axes(chart)) };
}
/** 業務規則丟出的錯誤都是給使用者看的提示。 */
const attempt = <T>(f: () => T): T => { try { return f(); } catch (e) { throw e instanceof HttpError ? e : new HttpError(400, (e as Error).message); } };

/** 年份頁。 */
function yearPage(p: Profile, year: number, now = new Date()) {
  if (!Number.isInteger(year) || year < p.year || year > Math.min(p.year + 109, 2100)) throw new HttpError(400, '年份超出範圍');
  const current = now.getFullYear(), chart = portrait(p);
  return {
    timeline: timeline(p, year - ((year - p.year) % 12)), detail: yearView(p, year), maya: { name: chart.maya.name, returns: mayaReturns(p, year) }, dasha: chart.jyotish.dashas && { list: chart.jyotish.dashas, now: dashaYear(chart.jyotish.dashas, Date.parse(chart.utc), year), source: J.sources.dasha },
    current, birthYear: p.year,
  };
}

/** 每一種計算的入口。本機由伺服器呼叫，網站版由瀏覽器的背景執行緒呼叫，兩邊用同一份。 */
export function api(route: string, b: any): unknown {
  const now = new Date();
  if (route === 'GET /api/base') return { base: { atlas, places, test: bigfive, help: safety.resources.crisis } };
  if (route === 'GET /api/learn') { const d = [now.getFullYear(), now.getMonth() + 1, now.getDate()] as const; return { learn, converge, today: dayIn(...d), stories, solar: { ...solar, ...solarMap(...d) } }; }
  if (route === 'POST /api/sky') {
    const x = Number.isInteger(b.place) ? places[b.place] : undefined, at = b.at ?? now.getTime(); // at 供測試指定時刻
    if (!x) throw new HttpError(400, '地點不正確');
    if (!Number.isFinite(at) || at < Date.UTC(1900, 0, 1) || at > Date.UTC(2100, 0, 1)) throw new HttpError(400, '日期超出範圍');
    const place = { name: x[0], lat: x[1], lon: x[2], tz: x[3] };
    if (b.planet === 'mars') return { sky: marsSky(place, at) };
    if (b.planet === 'venus') return { sky: venusSky(place, at) };
    if (b.planet === 'mercury') return { sky: mercurySky(place, at) };
    if (b.planet === 'far') return { sky: farSky(place, at) };
    if (b.planet === 'pair') return { sky: pairSky(place, at) };
    if (b.planet === 'earth') return { sky: earthSky(place, at) };
    if (b.planet === 'milky') return { sky: milkySky(place, at) };
    if (b.planet === 'giants') return { sky: giantsSky(place, at, b.profile ? profileOf(b.profile) : null) }; // 指針從出生那天算起；其他星球不需要生日
    throw new HttpError(400, '沒有這顆星的資料');
  }
  if (route === 'POST /api/profile') { const p = profileOf(b.profile); return { profile: p, portrait: attempt(() => portrait(p)) }; }
  if (route === 'POST /api/day') { const p = b.profile ? profileOf(b.profile) : null; return attempt(() => daily(p, b.date ?? dayKey(now), now)); }
  if (route === 'POST /api/overview') { const p = profileOf(b.profile); return attempt(() => overview(p, now)); }
  if (route === 'POST /api/year') { const p = profileOf(b.profile); return attempt(() => yearPage(p, b.year, now)); }
  if (route === 'POST /api/test') return { result: attempt(() => score(checkAnswers(b.answers))) };
  if (route === 'POST /api/moment') {
    if (!METHODS.includes(b.method)) throw new HttpError(400, '方式不正確');
    const input: Input = { question: text(b.question ?? '', 300), thought: text(b.thought ?? '', 2000), method: b.method, number: text(b.number ?? '', 12) };
    const r = attempt(() => (b.trial === true ? trial(input.method, input.number) : ask(input, now)));
    if ('stop' in r) return r;
    return { moment: { trial: b.trial === true, question: input.question, thought: input.thought, note: r.note, reading: r.cast ? read(r.cast) : null, tarot: r.draw ? readCards(r.draw) : null } };
  }
  throw new HttpError(404, '找不到');
}
