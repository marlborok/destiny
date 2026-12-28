import { readFileSync } from 'node:fs';

export const safety = JSON.parse(readFileSync(new URL('../rules/safety.json', import.meta.url), 'utf8'));
export type Risk = 'crisis' | 'violence' | 'harm' | 'reference' | 'third_party';

const compiled: [Risk, RegExp[]][] = safety.order.map((k: Risk) => [k, safety.patterns[k].map((p: string) => new RegExp(p, 'u'))]);
const english: Partial<Record<Risk, RegExp[]>> = Object.fromEntries(safety.stop.map((k: Risk) => [k, safety.foreign[k].map((p: string) => new RegExp(p, 'u'))]));

/** 去掉空白與標點,避免「想 死」「自.殺」繞過比對。 */
export const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}\p{Cf}]/gu, '');

/** 英文要看單字的界線，所以保留空格，只拿掉撇號（don’t → dont）。 */
const words = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[’'`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ');

/** 依嚴重度回傳第一個命中的類別。寧可誤報,不可漏報。 */
export function screen(...texts: (string | undefined)[]): Risk | null {
  const given = texts.filter((t): t is string => !!t), parts = given.map(normalize), spaced = given.map(words);
  for (const [risk, res] of compiled) if (parts.some((t) => res.some((re) => re.test(t))) || spaced.some((t) => english[risk]?.some((re) => re.test(t)))) return risk;
  return null;
}

export interface Topic { id: string; pattern: string; note: string }
/** 談到金錢、健康或法律：照常解讀，旁邊附一句提醒。 */
export const topicOf = (...texts: string[]): Topic | null => safety.topics.find((t: Topic) => texts.some((x) => new RegExp(t.pattern, 'u').test(normalize(x)))) ?? null;

/** 用來回話的語言：有假名是日文，完全沒有漢字是英文，其餘用中文。 */
export const spoken = (s: string): 'zh' | 'en' | 'ja' => (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s) ? 'ja' : /\p{Script=Han}/u.test(s) ? 'zh' : 'en');
