import { readFileSync } from 'node:fs';
import { SolarDay, SolarTime } from 'tyme4ts';
import { SIGNS, longitude, signOf } from './astro.ts';
import { nakshatraOf, sidereal } from './jyotish.ts';
import { mayaDay } from './maya.ts';

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
export const learn: {
  questions: Record<string, string>; fields: Record<string, string>; relationTypes: Record<string, string>;
  cards: ({ id: string; name: string; question: string; region: string; refs: [string, string][] } & Record<string, unknown>)[];
  /** 兩派、類型、理由；第五欄 true 表示學者仍有爭論 */
  relations: [string, string, string, string, true?][];
  /** 關係圖：at＝[地區, 第幾列, 年份（負數為西元前，null 為不明）, 圖上短名, 位置依據] */
  map: { note: string; lanes: [string, number][]; at: Record<string, [number, number, number | null, string, string]> };
  lessons: { id: string; title: string; cards: string[]; parts: [string, string][]; ask: string; today?: boolean }[];
} = load('../rules/learn.json');

/** 同一天在不同曆法裡的寫法。*/
export function dayIn(year: number, month: number, day: number) {
  const m = mayaDay(year, month, day), noon = new Date(Date.UTC(year, month - 1, day, 4)), k = nakshatraOf(sidereal('月亮', noon));
  const d = SolarDay.fromYmd(year, month, day), l = d.getLunarDay();
  const pillars = SolarTime.fromYmdHms(year, month, day, 12, 0, 0).getLunarHour().getEightChar().toString().split(' ');
  return {
    date: `${year}/${month}/${day}`, lunar: `${l.getLunarMonth().getName()}${l.getName()}`, pillars: `${pillars[0]}年 ${pillars[1]}月 ${pillars[2]}日`,
    term: d.getTerm().getName(), sun: `太陽在${SIGNS[signOf(longitude('太陽', new Date(Date.UTC(year, month - 1, day, 4))))]}座`,
    maya: `${m.name}・${m.haab}（長曆 ${m.long}）`, nakshatra: `正午月亮在${k.name}（${k.sanskrit}），古書畫成${k.symbol}`, mayaText: `${m.image}：${m.keywords}`,
  };
}
