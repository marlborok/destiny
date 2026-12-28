import { castCoins, castNumber, castTime, type Cast } from './iching.ts';
import { drawCards, type Drawn } from './tarot.ts';
import { safety, screen, spoken, topicOf } from './safety.ts';

export const METHODS = ['coins', 'number', 'time', 'tarot1', 'tarot3', 'both'] as const;
export interface Input { question: string; thought: string; method: (typeof METHODS)[number]; number?: string }
export interface Stop { stop: { message: string; abroad: string | null; elsewhere: { text: string; url: string }; resources: { name: string; phone: string; note: string }[] } }
export interface Reading { note: string | null; cast?: Cast; draw?: Drawn[] }

/** 唯一會中斷的情況：寫到傷害自己、正被人傷害，或想傷害別人。先給求助資源，不鎖住後續使用。 */
export function guard(texts: (string | undefined)[]): Stop | null {
  const risk = screen(...texts), said = spoken(texts.join(' '));
  return risk && safety.stop.includes(risk) ? { stop: { message: safety.messages[risk], abroad: said === 'zh' ? null : safety.messages[said], elsewhere: safety.elsewhere, resources: safety.resources[risk] } } : null;
}

/** 起卦或抽牌。算完就交回頁面，這裡什麼都不留。 */
export function ask(i: Input, now = new Date()): Stop | Reading {
  if (!i.question.trim()) throw new Error('請寫下問題');
  return guard([i.question, i.thought]) ?? { note: noteFor(i), ...make(i.method, i.number, now) };
}

function make(method: Input['method'], number: string | undefined, now: Date): Pick<Reading, 'cast' | 'draw'> {
  if (method === 'tarot1' || method === 'tarot3') return { draw: drawCards(method === 'tarot1' ? 1 : 3) };
  if (method === 'both') return { cast: castCoins(), draw: drawCards(3) };
  return { cast: method === 'number' ? castNumber(number ?? '') : method === 'time' ? castTime(now) : castCoins() };
}

/** 解讀旁的一句提醒，不影響解讀。 */
export function noteFor(i: Pick<Input, 'question' | 'thought'>): string | null {
  if (screen(i.question, i.thought) === 'reference') return safety.notes.reference;
  if (screen(i.question) === 'third_party') return safety.notes.third_party;
  return topicOf(i.question)?.note ?? null;
}

/** 試用：沒有問題，只看一次示範。 */
export const trial = (method: Input['method'], number?: string, now = new Date()): Reading => ({ note: null, ...make(method, number || '123', now) });
