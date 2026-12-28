import { angles, aspects, houseOf, longitudes, signOf } from './astro.ts';
import { chart, groupCounts } from './bazi.ts';
import { bone } from './bone.ts';
import { clockAt, toInstant } from './time.ts';
import { ziwei } from './ziwei.ts';

export type DayBoundary = '23:00' | '00:00';
export interface Profile {
  dayBoundary?: DayBoundary; // 未填為 23:00 換日；00:00 為夜子時派
  year: number; month: number; day: number;
  hour: number | null; minute: number | null; // null = 不知道時間
  gender?: 'male' | 'female' | null; // 只用於大運順逆
  place: string; lat: number; lon: number; tz: string;
}

export function validateProfile(p: Profile): void {
  const int = (n: unknown, a: number, b: number) => Number.isInteger(n) && (n as number) >= a && (n as number) <= b;
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  if (!int(p.year, 1900, 2100)) throw new Error('出生年份不正確（可用 1900 年到今天）');
  if (!int(p.month, 1, 12)) throw new Error('出生月份不正確（1 到 12）');
  if (d.getUTCMonth() + 1 !== p.month || d.getUTCDate() !== p.day) {
    const days = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
    throw new Error(`出生日期不正確：${p.year} 年 ${p.month} 月只有 ${days} 天`);
  }
  if ((p.hour === null) !== (p.minute === null)) throw new Error('時間要完整填寫，或選擇不知道');
  if (p.hour !== null && !(int(p.hour, 0, 23) && int(p.minute, 0, 59))) throw new Error('出生時間不正確');
  if (![undefined, null, 'male', 'female'].includes(p.gender)) throw new Error('性別欄位不正確');
  if (![undefined, '23:00', '00:00'].includes(p.dayBoundary)) throw new Error('換日方式不正確');
  if (!Number.isFinite(p.lat) || Math.abs(p.lat) > 66 || !Number.isFinite(p.lon) || Math.abs(p.lon) > 180) throw new Error('經緯度不正確（緯度限 ±66 度）');
  if (typeof p.place !== 'string' || p.place.length > 60) throw new Error('地點名稱不正確');
  try { new Intl.DateTimeFormat('en', { timeZone: p.tz }); } catch { throw new Error('時區不正確'); }
}

/** 還沒到的時間不能當生日。不知道時間時，只看出生地的那一天開始了沒有。 */
export function checkBorn(p: Profile, now: Date): void {
  const known = p.hour !== null, { utc } = toInstant({ year: p.year, month: p.month, day: p.day, hour: known ? p.hour! : 12, minute: known ? p.minute! : 0 }, p.tz);
  if (utc.getTime() - (known ? 0 : 432e5) > now.getTime()) throw new Error('這個出生日期還沒到，請檢查年、月、日');
}

/** 年、月柱依節氣的實際瞬間（曆法庫以 UTC+8 表示）；日、時柱依當地標準時間。 */
function pillarsAt(p: Profile, hour: number, minute: number): { pillars: string[]; dstMinutes: number; utc: Date; lateZi: boolean; local: ReturnType<typeof clockAt> } {
  const c = { year: p.year, month: p.month, day: p.day, hour, minute };
  const { utc, dstMinutes } = toInstant(c, p.tz);
  const cn = clockAt(utc.getTime() + 8 * 36e5);
  const local = clockAt(Date.UTC(c.year, c.month - 1, c.day, hour, minute) - dstMinutes * 6e4);
  const [dayPillar, hourPillar] = chart(local, local.hour, local.minute).slice(2);
  const lateZi = local.hour === 23;
  // 夜子時派：23 點後日柱仍屬當天，時柱天干照次日子時起，兩派時柱相同
  const used = lateZi && p.dayBoundary === '00:00' ? chart(local, 12, 0)[2] : dayPillar;
  return { pillars: [...chart(cn, cn.hour, cn.minute).slice(0, 2), used, hourPillar], dstMinutes, utc, lateZi, local };
}

/** 紫微與稱骨的農曆日跟著換日方式走；23 點出生屬子時。 */
function lunarParts(p: Profile, local: ReturnType<typeof clockAt>) {
  const next = local.hour === 23 && p.dayBoundary !== '00:00';
  const d = next ? clockAt(Date.UTC(local.year, local.month - 1, local.day + 1)) : local;
  return { date: d, hour: Math.floor((local.hour + 1) / 2) % 12 };
}

export function natal(p: Profile) {
  validateProfile(p);
  const known = p.hour !== null;
  const main = pillarsAt(p, known ? p.hour! : 12, known ? p.minute! : 0);
  const notes: string[] = [];
  let certainty = 1;
  let lonRange: [Record<string, number>, Record<string, number>] | null = null;
  if (main.dstMinutes) notes.push(`當時實施夏令時間，八字與紫微已扣回 ${main.dstMinutes} 分鐘。`);
  if (!known) {
    const [a, b] = [pillarsAt(p, 0, 0), pillarsAt(p, 23, 59)].map((x) => x);
    if (a.pillars[0] !== b.pillars[0] || a.pillars[1] !== b.pillars[1]) {
      certainty = 0.5;
      notes.push(`當天正好換節氣，年月柱可能是 ${a.pillars[0]}／${a.pillars[1]},也可能是 ${b.pillars[0]}／${b.pillars[1]}。`);
    }
    notes.push('沒有出生時間：八字只排三柱，占星不顯示上升與宮位，紫微無法排盤。' + (p.dayBoundary === '00:00' ? '' : '若在 23:00 後出生，日柱會是下一天。'));
    lonRange = [longitudes(a.utc), longitudes(b.utc)];
  }
  const pillars = known ? main.pillars : main.pillars.slice(0, 3);
  const lon = longitudes(main.utc);
  const ang = known ? angles(main.utc, p.lat, p.lon) : null;
  const bodies = Object.entries(lon).map(([name, l]) => ({
    name, lon: l, sign: signOf(l), house: ang ? houseOf(l, ang.asc) : null,
    // 時間不明而當天換座時，列出另一個可能
    signs: lonRange ? [...new Set([signOf(lonRange[0][name]), signOf(lonRange[1][name])])] : [signOf(l)],
  }));
  // 時間不明時月亮誤差可達 ±7 度，不拿來算相位
  const forAspects = known ? lon : Object.fromEntries(Object.entries(lon).filter(([k]) => k !== '月亮'));
  const L = known ? lunarParts(p, main.local) : null;
  return { known, notes, lateZi: known && main.lateZi, dayBoundary: p.dayBoundary ?? '23:00', utc: main.utc.toISOString(), ziwei: L && ziwei(L.date, L.hour, p.gender), bone: L && bone(L.date, L.hour), bazi: { pillars, certainty, groups: groupCounts(pillars) }, astro: { bodies, angles: ang, aspects: aspects(forAspects) } };
}
