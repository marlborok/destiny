import { readFileSync } from 'node:fs';
import type { Profile } from './natal.ts';
import { portrait } from './portrait.ts';
import { themes } from './types.ts';

export const converge: {
  axes: Record<string, [string, string, string]>; lordAreas: Record<string, string>; answer: string;
  meetings: { title: string; voices: [string, string][]; differ: string; tab?: string; use?: string }[]; apart: [string, string][];
} = JSON.parse(readFileSync(new URL('../rules/converge.json', import.meta.url), 'utf8'));

type Pole = 1 | 0 | -1;
export interface Voice { id: string; school: string; title: string; pole: 1 | -1 }

/** 五派共用一個生日，合起來只算一種來源：全部同向才有方向，否則就是說法不一。 */
export const birthSide = (v: Voice[]): Pole | null => { const s = new Set(v.map((x) => x.pole)); return !s.size ? null : s.size > 1 ? 0 : [...s][0]; };

/** 十個面向：各派怎麼說，合起來偏哪一邊。converge.json 的第一欄是舊小測驗的題目，現在不顯示。 */
export function axes(chart: ReturnType<typeof portrait>) {
  const voices = [...chart.statements, ...chart.jyotish.statements.map((s) => ({ ...s, school: 'jyotish' })), { ...chart.maya.statement, school: 'maya' }]
    .filter((s) => s.theme && s.pole).map((s) => ({ id: s.id, school: s.school as string, title: s.title, pole: s.pole as 1 | -1, theme: s.theme! }));
  return Object.entries(converge.axes).map(([theme, [, left, right]]) => {
    const birth: Voice[] = voices.filter((v) => v.theme === theme).map(({ theme: _, ...v }) => v);
    return { theme, poles: themes.axes[theme], options: [left, right], birth, side: birthSide(birth) };
  });
}

export function overview(p: Profile, now: Date) {
  const steps = [
    { tab: 'essence', name: '認識自己', status: '你的屬性、特色，和原書的說法' },
    { tab: 'time', name: '看時機', status: `看 ${now.getFullYear()} 年各派怎麼說` },
    { tab: 'moment', name: '問此刻', status: '有一件事想問，就起卦或抽牌' },
  ];
  return { overview: { axes: axes(portrait(p)), steps } };
}
