import { readFileSync } from 'node:fs';
import { EarthBranch } from 'tyme4ts';
import { SIGNS } from './astro.ts';
import { groupOf, STEMS } from './bazi.ts';
import { BRANCHES, palaceTitle, starsOf, type Ziwei } from './ziwei.ts';

export const C: {
  books: Record<'stem' | 'month' | 'star' | 'palace', [string, string]>; edition: string; later: Record<'stem' | 'month' | 'star', string>;
  stems: Record<string, [string, string, string]>; months: Record<string, [string, string][]>; monthNotes: Record<string, string>;
  why: Record<string, Record<string, string>>; roles: Record<string, string>; stars: Record<string, [string, string, string[], string, string]>; place: Record<string, Record<string, string>>;
  palaces: Record<string, { ask: string; now: string; heed: Record<string, string>; lines: Record<string, [[string, string][], string, string]> }>;
} = JSON.parse(readFileSync(new URL('../rules/classics.json', import.meta.url), 'utf8'));

/** 一段典籍：原文、白話、這張盤有沒有書裡說的條件、提醒、哪些是後來加的。 */
export interface Classic { id: string; title: string; book: string; url: string; quote: string; lines?: [string, string][]; lang?: string; today?: string; plain: string; about: string; found: { name: string; state: string; note: string }[]; heed: string; later: string }

const EL = '木火土金水', el = (s: string) => EL[STEMS.indexOf(s) >> 1];
const MONTHS = '正 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ');
const list = (a: string[]) => a.join('、');

function monthClassic(pillars: string[], sure: boolean): Classic {
  const day = pillars[2][0], i = (BRANCHES.indexOf(pillars[1][1]) + 10) % 12, [quote, uses] = C.months[day][i];
  const open = pillars.filter((_, k) => k !== 2).map((p) => p[0]), hidden = pillars.flatMap((p) => EarthBranch.fromName(p[1]).getHideHeavenStems().map((x) => x.getName()));
  const role = (u: string) => C.roles[groupOf(day, u)];
  const found = [...uses].map((u) => ({ name: `${u}${el(u)}`, state: open.includes(u) ? '在天干' : hidden.includes(u) ? '藏在地支' : '沒有', note: `${C.why[el(day)][el(u)]}。換成生活，是${role(u)}` }));
  const first = found[0], r = role(uses[0]), gone = [...new Set([...uses].slice(1).filter((_, k) => found[k + 1].state === '沒有').map(role))].filter((x) => first.state !== '沒有' || x !== r);
  const heed = { 在天干: `書裡最看重的是${r}，你的盤裡看得見，先把它用好。`, 藏在地支: `書裡最看重的是${r}，你的盤裡有，但藏在底下，要主動拿出來用。`, 沒有: `書裡最看重的是${r}，你的盤裡沒有出現。這不是缺陷，是值得在生活裡刻意安排的東西。` }[first.state]!
    + (gone.length ? `另外，${list(gone)}沒有出現，可以多留意。` : '');
  return {
    id: 'month', title: `${day}${el(day)}生在${MONTHS[i]}月`, book: C.books.month[0], url: C.books.month[1], quote, about: '', found, heed,
    plain: `${el(day)}在不同季節需要的東西不一樣。${MONTHS[i]}月的${day}${el(day)}，書裡${uses.length > 1 ? '依序' : ''}看重${list(found.map((f) => f.name))}。`,
    later: [C.later.month, C.monthNotes[day + pillars[1][1]], pillars.length < 4 && '沒有出生時間，少看了時柱，「沒有」的部分可能其實有。', !sure && '當天正好換節氣，月份可能要換一個，這段也會跟著變。'].filter(Boolean).join(''),
  };
}

export function baziClassics(pillars: string[], sure = true): Classic[] {
  const d = pillars[2][0], [quote, plain, heed] = C.stems[d];
  return [{ id: 'stem', title: `你是${d}${el(d)}`, book: C.books.stem[0], url: C.books.stem[1], quote, plain, about: '', found: [], heed, later: C.later.stem }, monthClassic(pillars, sure)];
}

export function ziweiClassics(z: Ziwei): Classic[] {
  const { borrowed, stars } = starsOf(z, z.soul), near = [0, 6, 4, 8].map((o) => z.palaces[(z.soul + o) % 12]);
  return stars.map((s) => {
    const [quote, plain, want, heed, later] = C.stars[s], seat = BRANCHES[borrowed ? (z.soul + 6) % 12 : z.soul], spot = C.place[s]?.[seat];
    const found = want.map((w) => { const p = near.find((x) => x.main.includes(w) || x.minor.includes(w)); return { name: w, state: p ? (p.branch === z.soul ? '同在命宮' : `在${p.name}${p.name.endsWith('宮') ? '' : '宮'}`) : '沒有會到', note: '' }; });
    if (spot) found.unshift({ name: `${s}在${seat}`, state: spot, note: '' });
    return { id: `star-${s}`, title: `命宮${s}${borrowed ? '（借對宮）' : ''}`, book: C.books.star[0], url: C.books.star[1], quote, plain, about: '書裡提到、會影響這顆星的條件：', found, heed, later: `${later}${C.later.star}` };
  });
}

const HARD = ['擎羊', '陀羅', '火星', '鈴星', '地空', '地劫'], KIND = ['左輔', '右弼', '文昌', '文曲', '天魁', '天鉞', '祿存'];
const ORDER = Object.keys(C.stars);
export interface PalaceBook { ask: string; now: string; items: Classic[]; missing: string[] }

/** 命宮以外的十一宮：原書卷二逐宮談各星。兩顆主星同宮時引用同宮的句子，沒寫到就各引各的。 */
export function palaceBook(z: Ziwei, branch: number): PalaceBook {
  const p = z.palaces[branch], b = C.palaces[p.name], { borrowed, stars } = starsOf(z, branch), key = [...stars].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
  const keys = stars.length > 1 && b.lines[key.join('')] ? [key] : key.map((s) => [s]);
  const found = p.minor.filter((m) => HARD.includes(m) || KIND.includes(m)).map((name) => ({ name, state: '同宮', note: HARD.includes(name) ? '原書多半寫：遇到它，好的部分會打折' : '原書多半寫：遇到它，會更順一些' }));
  const items = keys.filter((k) => b.lines[k.join('')]).map((k): Classic => {
    const [lines, plain, tone] = b.lines[k.join('')], graded = lines.some(([, t]) => /廟|旺[地宮]|陷/.test(t));
    return { id: `palace-${p.name}-${k.join('')}`, title: `${palaceTitle(p.name)}${k.join('、')}${borrowed ? '（借對宮）' : ''}`, book: C.books.palace[0], url: C.books.palace[1], quote: lines.map(([, t]) => t).join('……'), lines, plain, about: '同宮的輔星：', found, heed: b.heed[tone],
      later: `「想提醒你」是本專案照今天的生活改寫的。${graded ? '原文的「廟旺」是星的位置好，「陷」是位置不好；各派算法不同，這裡不替你判定，兩種說法都留著。' : ''}` };
  });
  return { ask: b.ask, now: b.now, items, missing: keys.filter((k) => !b.lines[k.join('')]).map((k) => k[0]) };
}

type Origin = 'sun' | 'mind' | 'nak' | 'moon' | 'maya';
export const O: { books: Record<Origin, [string, string]>; later: Record<Origin, string>; nak: [string, string, string, string][] } & Record<Exclude<Origin, 'nak'>, [string, string, string][]> =
  JSON.parse(readFileSync(new URL('../rules/origins.json', import.meta.url), 'utf8'));
const LANG: Record<Origin, string> = { sun: 'la', mind: 'en', nak: 'sa-Latn', moon: 'sa-Latn', maya: 'yua' };
const origin = (kind: Origin, i: number, title: string, unsure = '', url = O.books[kind][1]): Classic => {
  const [quote, plain, heed] = O[kind][i].slice(-3);
  return { id: `${kind}-${i}`, title, book: O.books[kind][0], url, quote, lang: LANG[kind], plain, about: '', found: [], heed, later: `${unsure}${O.later[kind]}` };
};
const EITHER = '沒有出生時間，當天有變動，可能是這個，也可能是並列的另一個。';

/** 占星：太陽星座引馬尼利烏斯；月亮與水星的星座性質引托勒密。 */
export function astroClassics(bodies: { name: string; signs: number[] }[]): Classic[] {
  const of = (name: string) => bodies.find((b) => b.name === name)!.signs, MODE = ['啟動', '固定', '變動'], suns = of('太陽');
  const by = [0, 1, 2].map((m) => ['月亮', '水星'].flatMap((name) => of(name).filter((s) => s % 3 === m).map((s) => ({ text: `${name}${SIGNS[s]}`, sure: of(name).length === 1 }))));
  return [...suns.map((s) => origin('sun', s, `太陽${SIGNS[s]}`, suns.length > 1 ? EITHER : '')),
    ...by.flatMap((x, m) => (x.length ? [origin('mind', m, `${x.map((t) => t.text).join('、')}：${MODE[m]}星座`, x.every((t) => t.sure) ? '' : EITHER)] : []))];
}

/** 印度占星：月宿與月亮星座，各引原書該節的網址。 */
export function jyotishClassics(naks: { index: number; name: string }[], signs: number[]): Classic[] {
  return [...naks.map((k) => origin('nak', k.index, `月宿在${k.name}`, naks.length > 1 ? EITHER : '', `${O.books.nak[1]}${1501778 + Number(O.nak[k.index][0])}.html`)),
    ...signs.map((s) => origin('moon', s, `月亮在${SIGNS[s]}（恆星黃道）`, signs.length > 1 ? EITHER : '', `${O.books.moon[1]}${1501793 + s}.html`))];
}

/** 馬雅：抄本只看二十日名；同時附上今天守日人的讀法，因為兩邊常常不同。 */
export const mayaClassics = (sign: number, name: string, today: string): Classic[] => [{ ...origin('maya', sign, `生在 ${name} 這一天`), today: `${today}（瓜地馬拉守日人的說法，和這份抄本常常不同）` }];
