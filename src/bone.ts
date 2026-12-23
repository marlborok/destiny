import { readFileSync } from 'node:fs';
import { SolarDay } from 'tyme4ts';

export const B: { year: Record<string, number>; month: number[]; day: number[]; hour: number[]; notes: string[]; source: string; verses: Record<string, [string, string]> } =
  JSON.parse(readFileSync(new URL('../rules/bone.json', import.meta.url), 'utf8'));

const N = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** 重量以「錢」為單位；十錢是一兩。 */
export const weigh = (q: number) => [Math.floor(q / 10) && `${N[Math.floor(q / 10)]}兩`, q % 10 && `${N[q % 10]}錢`].filter(Boolean).join('');

/** 稱骨：農曆年、月、日與時辰的數字相加。年以正月初一為界；閏月照該月計。date 需先依換日方式決定。 */
export function bone(date: { year: number; month: number; day: number }, hour: number) {
  const l = SolarDay.fromYmd(date.year, date.month, date.day).getLunarDay(), m = l.getLunarMonth(), leap = m.isLeap();
  const year = m.getLunarYear().getSixtyCycle().getName(), parts = [
    ['年', `${year}年`, B.year[year]], ['月', `${leap ? '閏' : ''}${'正 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ')[m.getMonth() - 1]}月`, B.month[m.getMonth() - 1]],
    ['日', l.getName(), B.day[l.getDay() - 1]], ['時', `${'子丑寅卯辰巳午未申酉戌亥'[hour]}時`, B.hour[hour]],
  ] as [string, string, number][];
  const total = parts.reduce((a, p) => a + p[2], 0), [verse, plain] = B.verses[total];
  return { parts: parts.map(([name, value, q]) => ({ name, value, weight: weigh(q) })), total: weigh(total), qian: total, verse, plain, notes: [...B.notes, ...(year === '癸亥' ? ['癸亥年各版寫法不同：這裡用七錢，也有版本寫六錢，合計會少一錢，對到另一首詩。'] : []), ...(leap ? ['你生在閏月。這裡照該月的數字算，也有人算成下個月，結果會不同。'] : [])], source: B.source };
}
