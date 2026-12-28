/** 本命、今日和星球故事之間的橋：一句話談到哪顆星；以及故事頁裡的「在你的盤裡」。只整理已經算好的結果，不另外下結論。 */
import { h } from './charts.js';

export const STAR = { sun: '太陽', moon: '月亮', mercury: '水星', venus: '金星', mars: '火星', jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', pluto: '冥王星', earth: '上升' };
const ID = { ...Object.fromEntries(Object.entries(STAR).map(([id, name]) => [name, id])), 月宿: 'moon' }, WORD = new RegExp(Object.keys(ID).join('|'), 'g'), LIGHTS = ['sun', 'moon', 'earth'];
/** 只有占星和印度占星說的是天上的星。紫微也有「火星」，八字的金木水火土是五行，都不是行星。 */
const skyward = (x) => (x.school ? ['astro', 'jyotish'].includes(x.school) : /^JY-/.test(x.id ?? ''));
const named = (x) => (skyward(x) ? [...x.title.matchAll(WORD)].map((m) => ID[m[0]]) : []);
/** 這句話該連到哪顆星的故事。同時談到兩顆時，選太陽、月亮、上升以外的那一顆。 */
export const storyIn = (x) => { const ids = named(x); return ids.find((id) => !LIGHTS.includes(id)) ?? ids[0] ?? null; };

const pct = (lon) => `${(((lon % 360) + 360) % 360) / 3.6}%`;
/** 兩把尺：上排從春分點量起，下排對著恆星量。紅線是出生時的位置。 */
function rulers(A, ay, spots) {
  const row = (cls, name, from, on) => h('div', { class: `mi-row ${cls}` }, A.signs.flatMap(([sign], i) => {
    const a = (i * 30 + from) % 360, cut = Math.max(0, a + 30 - 360), piece = (left, width, text) => { const e = h('span', { class: on.has(i) ? 'on' : null }, text); e.style.left = pct(left); e.style.width = `${width / 3.6}%`; return e; };
    return cut ? [piece(a, 30 - cut, cut < 15 ? sign : ''), piece(0, cut, cut < 15 ? '' : sign)] : [piece(a, 30, sign)];
  }));
  // 靠得太近的名字往上疊
  const level = [], tags = [...spots].sort((a, b) => a.lon - b.lon).map((s) => { let n = 0; while (level[n] !== undefined && s.lon - level[n] < 62) n++; level[n] = s.lon; return { ...s, n }; }), top = level.length * 26;
  const box = h('div', { class: 'mi-sky', role: 'img', 'aria-label': `出生時的位置：${spots.map((s) => `${s.name}在西洋占星的${s.west.map((i) => A.signs[i][0]).join('或')}${s.india ? `、印度占星的${s.india.map((i) => A.signs[i][0]).join('或')}` : ''}`).join('；')}` },
    row('west', '西洋', 0, new Set(spots.flatMap((s) => s.west))), row('india', '印度', ay, new Set(spots.flatMap((s) => s.india ?? []))),
    tags.map((s) => { const e = h('i', { class: s.lon < 25 ? 'first' : s.lon > 335 ? 'last' : null }, h('b', {}, s.name)); e.style.left = pct(s.lon); e.style.top = `${top - (s.n + 1) * 26}px`; return e; }));
  box.style.paddingTop = `${top}px`; return box;
}

/** 故事頁裡的一段：這顆星在你的盤裡。P 是本命盤，me 是這一天的影響，T 是固定文字，A 是圖譜的固定內容。 */
export function mineView(ids, { P, me, A, T, born, today, toEssence, toToday, edit }) {
  const said = [...P.statements, ...P.jyotish.statements], when = today ? { decade: '這十年', year: '今年', month: '這個月', day: '今天' } : { decade: '那十年', year: '那一年', month: '那個月', day: '那一天' };
  const names = (list) => list.map((i) => A.signs[i][0]).join('或'), edge = (lon) => !P.known && Math.min(lon % 30, 30 - (lon % 30)) < 1.2; // 沒有出生時間，又靠近交界
  const line = (k, big, ...text) => h('div', {}, h('dt', {}, k), h('dd', {}, big && h('b', {}, big), text));
  /** 本命和今日裡提到這顆星的地方。 */
  const others = (id) => {
    const natal = said.filter((s) => named(s).includes(id)), now = (me?.layers ?? []).flatMap((l) => l.items.filter((x) => named(x).includes(id) && !x.title.endsWith('，就在這個月')).map((x) => [when[l.id], x]));
    return [line('在「本命」', null, natal.length ? h('ul', {}, natal.map((s) => h('li', {}, s.title))) : h('p', { class: 'soft' }, T.quiet)),
      line('在「今日」', null, now.length ? h('ul', {}, now.map(([t, x]) => h('li', {}, `${t}：${x.title}`, h('span', { class: 'soft' }, x.basis)))) : h('p', { class: 'soft' }, T.slow.includes(STAR[id]) ? T.rare : T.quiet))];
  };
  const wrap = (title, lead, ...kids) => h('section', { class: 'pn-beat mi' }, h('div', { class: 'kicker' }, '在你的盤裡'), h('h2', {}, title), h('p', {}, lead), kids,
    h('div', { class: 'marks' }, h('button', { type: 'button', onclick: toEssence }, '到「本命」看'), h('button', { type: 'button', onclick: () => toToday(ids) }, '到「今日」看')),
    h('p', { class: 'soft gap-s' }, T.claim), h('details', { class: 'soft' }, h('summary', {}, '出處'), [...new Set([...said.filter((s) => /^(AS-太陽|JY-MO)/.test(s.id)).map((s) => s.source), T.source])].map((t) => h('p', {}, t))));

  // 地球：盤上沒有這顆星，它的自轉決定了「上升」
  if (ids[0] === 'earth') {
    if (!P.known) return wrap(T.rising[0], T.rising[1], h('p', {}, '你沒有填出生時間，所以算不出來。', h('button', { type: 'button', class: 'link', onclick: edit }, '補上出生時間')));
    const asc = P.astro.angles.asc, find = (start) => said.find((s) => s.id.startsWith(start)), [w, i] = [find('AS-上升'), find('JY-AS')], signs = [asc, P.jyotish.asc].map((x) => Math.floor(x / 30));
    return wrap(T.rising[0], T.rising[1], rulers(A, P.jyotish.ayanamsa, [{ name: '上升', lon: asc, west: [signs[0]], india: [signs[1]] }]), h('p', { class: 'soft' }, T.rulers),
      h('div', { class: 'mi-list one' }, h('dl', {}, line('西洋占星', names([signs[0]]), h('p', {}, `${w.basis}。${w.text}`)), line('印度占星', names([signs[1]]), h('p', {}, `${i.basis}。${i.text}`)), others('earth'))));
  }
  const spots = ids.map((id) => { const name = STAR[id], w = P.astro.bodies.find((b) => b.name === name), i = P.jyotish.bodies.find((b) => b.name === name); return { id, name, lon: w.lon, west: w.signs, india: i && (id === 'moon' ? P.jyotish.moonSigns : [i.sign]), vague: w.signs.length > 1 || edge(w.lon) || (i && edge(i.lon)) }; });
  const period = (name) => { const d = P.jyotish.dashas?.find((x) => x.lord === name); if (!d) return ''; const [a, b] = [Math.max(d.start, Date.parse(P.utc)), d.end].map((t) => new Date(t).getFullYear()); return a - born > 100 ? '依這一派的算法，你輪到它要在 100 歲以後。' : `依這一派的算法，${a} 到 ${b} 年輪到它。`; };
  return wrap(ids.length > 1 ? '你出生那天，它們在哪裡' : `你出生那天，${spots[0].name}在哪裡`, `從春分點量起，${spots.map((s) => `${s.name}在第 ${Math.floor(s.lon)} 度`).join('，')}。${T.fact}`, rulers(A, P.jyotish.ayanamsa, spots), h('p', { class: 'soft' }, spots.some((s) => s.india) ? T.rulers : T.outer),
    h('div', { class: ids.length > 1 ? 'mi-list' : 'mi-list one' }, spots.map(({ id, name, west, india, vague }) => h('div', {}, ids.length > 1 && h('h3', {}, name), vague && h('p', { class: 'soft' }, T.vague), h('dl', {},
      line('西洋占星', names(west), h('p', {}, `這一派用${name}看「${A.planets[name]}」。${west.map((i) => `${A.signs[i][0]}的特色是「${A.signs[i][1]}」。`).join('')}`), T.stay[name] && h('p', { class: 'soft' }, T.stay[name])),
      line('印度占星', india ? names(india) : null, india ? h('p', {}, `這一派說${name}管「${A.lords.find((l) => l[0] === name)[2]}」。${period(name)}`) : h('p', { class: 'soft' }, T.none)), others(id))))));
}
