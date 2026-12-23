import { readFileSync } from 'node:fs';
import { ELEMENTS, SIGNS, signOf } from './astro.ts';
import { groupRules } from './bazi.ts';
import { astroClassics, baziClassics, C, jyotishClassics, mayaClassics, palaceBook, ziweiClassics } from './classics.ts';
import { jyotish } from './jyotish.ts';
import { mayaBirth } from './maya.ts';
import { natal, type Profile } from './natal.ts';
import { themes } from './types.ts';
import { BRANCHES, palaceTitle, readPalaces, starsOf, zw } from './ziwei.ts';

const cards = JSON.parse(readFileSync(new URL('../rules/cards.json', import.meta.url), 'utf8'));

export const SCHOOLS = ['bazi', 'ziwei', 'astro'] as const;
export type School = (typeof SCHOOLS)[number];
export interface Statement {
  id: string; school: School; title: string; basis: string; text: string; source: string;
  theme?: string; pole?: 1 | -1; uncertain?: boolean;
}
export interface Relation { theme: string; poles: [string, string]; type: '相近' | '相反' | '說法分歧' | '只有一派談到'; by: Record<School, string[]> }

function statements(n: ReturnType<typeof natal>): Statement[] {
  const out: Statement[] = [];
  const day = n.bazi.pillars[2][0];
  const [quote, text, theme, pole] = cards.stems[day];
  out.push({ id: `BZ-DM-${day}`, school: 'bazi', title: `日主${day}`, basis: `日柱 ${n.bazi.pillars[2]}，「${quote}」`, text, source: cards.sources.stem, theme, pole });
  const total = Object.values(n.bazi.groups).reduce((a, b) => a + b, 0);
  for (const r of groupRules(n.bazi.pillars)) {
    const [title, body] = cards.groups[r.ruleId], c = n.bazi.groups[r.group];
    out.push({ id: r.ruleId, school: 'bazi', title, basis: c ? `占 ${c}/${total}（月支加重計算）` : '四柱中沒有出現（只計天干與地支主氣）', text: body, source: cards.sources.group,
      theme: r.theme, pole: r.pole, uncertain: n.bazi.certainty < 1 });
  }

  if (n.ziwei) {
    const z = n.ziwei, find = (name: string) => z.palaces.find((x) => x.name === name)!;
    const at = (b: number) => { const { borrowed, stars } = starsOf(z, b); return { stars, note: borrowed ? '；宮內無主星，借對宮來看' : '' }; };
    const soul = at(z.soul);
    for (const s of soul.stars) {
      const [key, trait, care, th, po] = zw.stars[s];
      out.push({ id: `ZW-命宮-${s}`, school: 'ziwei', title: `命宮${s}：${key}`, basis: `命宮在${BRANCHES[z.soul]}${soul.note}`, text: `${trait}。留意：${care}。`, source: zw.sources.star, theme: th, pole: po });
    }
    const body = z.palaces[z.body];
    out.push({ id: `ZW-身宮-${body.name}`, school: 'ziwei', title: `身宮在${palaceTitle(body.name)}`, basis: '傳統認為身宮偏向後天與中年以後的重心', text: body.name === '命宮' ? '命宮與身宮在同一處，傳統認為先天性格與後天重心較一致。' : `容易把心力放在${zw.palaces[body.name][0]}。`, source: zw.sources.star });
    for (const name of ['官祿', '財帛', '夫妻', '福德']) {
      const { stars, note } = at(find(name).branch);
      out.push({ id: `ZW-${name}-${stars.join('')}`, school: 'ziwei', title: `${palaceTitle(name)}${stars.join('、')}`, basis: `看${zw.palaces[name][0]}${note}`,
        text: `在這個領域：${stars.map((s) => zw.stars[s][1]).join('；')}。`, source: zw.sources.star });
    }
    for (const p of z.palaces) for (const x of p.hua) if (x.type === '祿' || x.type === '忌')
      out.push({ id: `ZW-化${x.type}-${x.star}-${p.name}`, school: 'ziwei', title: `${x.star}化${x.type}在${palaceTitle(p.name)}`, basis: '生年天干引動的四化', text: `${zw.palaces[p.name][0]}：${zw.hua[x.type]}。`, source: zw.sources.hua });
  }

  const placed = [...n.astro.bodies.slice(0, 2).map((b) => ({ name: b.name, signs: b.signs })), ...(n.astro.angles ? [{ name: '上升', signs: [signOf(n.astro.angles.asc)] }] : [])];
  for (const { name, signs } of placed) for (const s of signs) {
    const [sign, trait, th, po] = cards.signs[s];
    const [role, how] = cards.roles[name];
    out.push({ id: `AS-${name}-${sign}`, school: 'astro', title: `${name}${sign}`, basis: `${role}${signs.length > 1 ? '；當天換座，兩者擇一' : ''}`,
      text: `${trait}。${how}。`, source: cards.sources.sign, theme: th, pole: po, uncertain: signs.length > 1 });
  }
  // 元素：只計日月與水金火五星，外行星同世代的人都相同
  const inner = n.astro.bodies.slice(0, 5);
  if (inner.every((b) => b.signs.length === 1)) {
    const count = ELEMENTS.map((_, i) => inner.filter((b) => b.sign % 4 === i).length);
    const max = Math.max(...count);
    if (max >= 3) {
      const e = ELEMENTS[count.indexOf(max)];
      out.push({ id: `AS-EL-${e}`, school: 'astro', title: `${e}元素偏多`, basis: `日月水金火五星中有 ${max} 顆`, text: `整體重心偏向${cards.elements[e]}。`, source: cards.sources.element });
    }
  }
  for (const a of n.astro.aspects.filter((x) => x.a === '太陽' || x.a === '月亮').slice(0, 3))
    out.push({ id: `AS-${a.a}-${a.type}-${a.b}`, school: 'astro', title: `${a.a}${a.type}${a.b}`, basis: `誤差 ${a.orb.toFixed(1)} 度`,
      text: `「${cards.planets[a.a]}」與「${cards.planets[a.b]}」：${cards.aspects[a.type]}`, source: cards.sources.aspect });
  return out;
}

/** 同一條軸上並排，不計分。各派都用同一個生日，說法相近不算互相佐證。 */
export function relate(list: Statement[]): Relation[] {
  return Object.keys(themes.axes).flatMap((theme): Relation[] => {
    const on = list.filter((s) => s.theme === theme);
    if (!on.length) return [];
    const by = Object.fromEntries(SCHOOLS.map((k) => [k, on.filter((s) => s.school === k)])) as Record<School, Statement[]>;
    const poles = SCHOOLS.map((k) => new Set(by[k].map((s) => s.pole))).filter((x) => x.size);
    const type = poles.length < 2 ? '只有一派談到' : poles.some((x) => x.size > 1) ? '說法分歧' : new Set(poles.flatMap((x) => [...x])).size === 1 ? '相近' : '相反';
    return [{ theme, poles: themes.axes[theme], type, by: Object.fromEntries(SCHOOLS.map((k) => [k, by[k].map((s) => s.id)])) as Record<School, string[]> }];
  }).sort((x, y) => Number(x.type === '只有一派談到') - Number(y.type === '只有一派談到'));
}

/** 23 點出生時，兩種換日方式的八字與紫微並排；其他時間兩派相同，不需比較。 */
function compareBoundaries(p: Profile) {
  return (['23:00', '00:00'] as const).map((boundary) => {
    const n = natal({ ...p, dayBoundary: boundary });
    return { boundary, pillars: n.bazi.pillars, classics: baziClassics(n.bazi.pillars, n.bazi.certainty === 1), cards: statements(n).filter((s) => s.school === 'bazi' || s.id.startsWith('ZW-命宮')).map(({ title, text }) => ({ title, text })) };
  });
}

export function portrait(p: Profile) {
  const n = natal(p);
  const list = statements(n);
  const maya = mayaBirth(p), jy = jyotish(n, p.lat, p.lon);
  const classics = { astro: astroClassics(n.astro.bodies), jyotish: jyotishClassics(jy.naks, jy.moonSigns), maya: mayaClassics(maya.sign, maya.name, maya.text), bazi: baziClassics(n.bazi.pillars, n.bazi.certainty === 1), ziwei: n.ziwei ? ziweiClassics(n.ziwei) : [], edition: C.edition };
  return { ...n, classics, maya, jyotish: jy, palaces: n.ziwei ? readPalaces(n.ziwei).map((x) => ({ ...x, book: x.name === '命宮' ? { ask: '', now: '', items: classics.ziwei, missing: [] } : palaceBook(n.ziwei!, x.branch) })) : null, compare: n.lateZi ? compareBoundaries(p) : null, signs: SIGNS, statements: list, relations: relate(list) };
}
