import { readFileSync } from 'node:fs';

export interface Factor { id: string; name: string; ends: [string, string]; high: string; low: string }
export const bigfive: { source: string; textSource: string; scale: string[]; factors: Factor[]; items: [string, 1 | -1][] } =
  JSON.parse(readFileSync(new URL('../rules/bigfive.json', import.meta.url), 'utf8'));

export function checkAnswers(a: unknown): number[] {
  if (!Array.isArray(a) || a.length !== 50 || !a.every((v) => Number.isInteger(v) && v >= 1 && v <= 5)) throw new Error('請回答全部五十題');
  return a;
}

export interface Score { id: string; mean: number; lean: 1 | 0 | -1; text: string }

/** 題目依外向、親和、嚴謹、情緒穩定、智性循環排列。沒有可靠常模，只看 1～5 分的平均，不換算百分位。 */
export function score(answers: number[]): { scores: Score[]; careless: boolean } {
  const scores = bigfive.factors.map((f, k) => {
    const sum = answers.reduce((t, v, i) => (i % 5 === k ? t + (bigfive.items[i][1] === 1 ? v : 6 - v) : t), 0);
    const lean = sum >= 35 ? 1 : sum <= 25 ? -1 : 0;
    return { id: f.id, mean: sum / 10, lean, text: lean === 1 ? f.high : lean === -1 ? f.low : '落在中間，常看情境而定。' } as Score;
  });
  return { scores, careless: Math.max(...[1, 2, 3, 4, 5].map((v) => answers.filter((x) => x === v).length)) >= 45 };
}
