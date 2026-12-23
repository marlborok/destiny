import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** 牌以 0～77 編號：大牌 22 張，之後是權杖、聖杯、寶劍、錢幣各 14 張。 */
export interface Drawn { card: number; reversed: boolean }
const SUITS: Record<string, string> = { 權杖: '行動與熱情（火）', 聖杯: '情感與關係（水）', 寶劍: '想法與溝通（風）', 錢幣: '身體、工作與現實（土）' };
const SPREADS: Record<number, string[]> = { 1: ['這件事的一面鏡子'], 3: ['現在的處境', '我可能忽略的', '可以試的一步'] };
export const deck = readFileSync(new URL('../rules/tarot.txt', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => {
  const [suit, no, name, scene, upright, reversed, theme] = l.split('|');
  return { suit, no: +no, name, scene, upright, reversed, theme };
});

const W: { source: string; url: string; tags: Record<string, string>; cards: string[][] } = JSON.parse(readFileSync(new URL('../rules/waite.json', import.meta.url), 'utf8'));
/** 偉特 1910 年原書的占卜含義：原文、白話，以及和現代讀法的關係。 */
const waite = (card: number, reversed: boolean) => { const [quote, text, tag] = W.cards[card].slice(reversed ? 3 : 0); return { quote, text, note: W.tags[tag] }; };
export const waiteSource = { source: W.source, url: W.url };

/** 全部的牌，給圖頁翻看。 */
export const deckCards = deck.map((c, i) => ({ ...c, waite: { upright: waite(i, false), reversed: waite(i, true) }, image: `tarot/${String(i).padStart(2, '0')}.jpg`, topic: c.theme ? `人生主題：${c.theme}` : `生活領域：${SUITS[c.suit]}` }));

/** 不重複抽牌，每張正逆位各半。 */
export function drawCards(n: 1 | 3): Drawn[] {
  const pool = deck.map((_, i) => i);
  return Array.from({ length: n }, () => ({ card: pool.splice(randomInt(pool.length), 1)[0], reversed: randomInt(2) === 1 }));
}

export function readCards(drawn: Drawn[]) {
  const spread = SPREADS[drawn.length];
  if (!spread || !drawn.every((d) => deck[d.card])) throw new Error('牌陣資料不正確');
  const cards = drawn.map((d, i) => { const c = deck[d.card]; return { position: spread[i], image: `tarot/${String(d.card).padStart(2, '0')}.jpg`, name: c.name, suit: c.suit, no: c.no, topic: c.theme ? `人生主題：${c.theme}` : `生活領域：${SUITS[c.suit]}`, scene: c.scene, reversed: d.reversed, text: d.reversed ? c.reversed : c.upright, waite: waite(d.card, d.reversed) }; });
  const majors = cards.filter((c) => c.suit === '大'), common = Object.keys(SUITS).find((s) => cards.filter((c) => c.suit === s).length >= 2);
  return { cards, waite: waiteSource, pattern: majors.length >= 2 ? `這次有 ${majors.length} 張大牌。大牌談反覆出現的人生主題，不是預告大事。可以想想：這件事背後，有沒有一個我常遇到的主題？`
    : common ? `有兩張以上${common}，傳統會多留意${SUITS[common]}。` : null };
}
