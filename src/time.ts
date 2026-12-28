export interface Clock { year: number; month: number; day: number; hour: number; minute: number }

const wall = (c: Clock) => Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute);

/** 某一瞬間在該時區的偏移(毫秒),含歷史夏令時間。 */
export function offsetAt(ms: number, tz: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}

/** 當地鐘面時間 → 世界時。夏令時間重複的那一小時取較早者。 */
export function toInstant(c: Clock, tz: string): { utc: Date; dstMinutes: number } {
  const w = wall(c);
  const options = [offsetAt(w - 864e5, tz), offsetAt(w + 864e5, tz)].filter((o) => offsetAt(w - o, tz) === o);
  if (!options.length) throw new Error('這個出生時間不存在：當時正好撥快了時鐘，請確認時和分');
  const offset = Math.max(...options);
  // 標準時間取當年 1 月與 7 月偏移較小者,南北半球皆適用;二戰時英美全年撥快,這幾年會漏扣一小時。
  const standard = Math.min(offsetAt(Date.UTC(c.year, 0, 1), tz), offsetAt(Date.UTC(c.year, 6, 1), tz));
  return { utc: new Date(w - offset), dstMinutes: Math.max(0, (offset - standard) / 6e4) };
}

/** 將瞬間平移後拆成年月日時分。 */
export function clockAt(ms: number): Clock {
  const d = new Date(ms);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}

/** 本地日期 YYYY-MM-DD。 */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
