import { SolarTime } from 'tyme4ts';
import { rules, ruleset } from './types.ts';

const c = ruleset.calendar;
// 目前只實作這一組曆法;設定被改成別的值時要報錯,不能默默算錯。
if (c.yearBoundary !== 'lichun' || c.dayBoundary !== '23:00' || c.trueSolarTime)
  throw new Error('尚未支援的曆法設定');

export const STEMS = '甲乙丙丁戊己庚辛壬癸';
export const MAIN_HIDDEN: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙', 午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const GROUPS = ['peer', 'output', 'wealth', 'officer', 'resource'];
/** 五行依相生順序排列,差距即十神大類:同我、我生、我剋、剋我、生我。 */
export const groupOf = (dayStem: string, stem: string) =>
  GROUPS[(Math.floor(STEMS.indexOf(stem) / 2) - Math.floor(STEMS.indexOf(dayStem) / 2) + 5) % 5];

export const chart = (b: { year: number; month: number; day: number }, h: number, m: number) =>
  SolarTime.fromYmdHms(b.year, b.month, b.day, h, m, 0).getLunarHour().getEightChar().toString().split(' ');

/** 十神大類分布:天干與地支主氣各計 1,月支加重;日主本身不計。 */
export function groupCounts(p: string[]): Record<string, number> {
  const count: Record<string, number> = Object.fromEntries(GROUPS.map((g) => [g, 0]));
  p.forEach((gz, i) => {
    if (i !== 2) count[groupOf(p[2][0], gz[0])] += 1;
    count[groupOf(p[2][0], MAIN_HIDDEN[gz[1]])] += i === 1 ? ruleset.bazi.monthBranchWeight : 1;
  });
  return count;
}

/** 觸發的十神規則：某類偏多，或完全沒有出現。 */
export function groupRules(p: string[]) {
  const count = groupCounts(p);
  const total = Object.values(count).reduce((a, x) => a + x, 0);
  return rules.bazi.filter((r) => (r.when === 'missing' ? count[r.group] === 0 : count[r.group] / total >= ruleset.bazi.dominantShare));
}
