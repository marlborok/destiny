/** 各門派的圖：每張圖都能點，點了就在旁邊說明。 */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
const s = (tag, at = {}, ...kids) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in at) if (at[k] !== null && at[k] !== undefined && at[k] !== false) e.setAttribute(k, at[k]);
  e.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false)); return e;
};
const rad = Math.PI / 180, mod = (n, m) => ((n % m) + m) % m;
export const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥', EL = '木火土金水';
export const BRANCH_EL = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水' };
const elementOf = (c) => BRANCH_EL[c] ?? EL[Math.floor(STEMS.indexOf(c) / 2)];
const GROUPS = ['peer', 'output', 'wealth', 'officer', 'resource'];
const groupOf = (self, c) => GROUPS[mod(EL.indexOf(elementOf(c)) - EL.indexOf(elementOf(self)), 5)];
export const deg = (l) => { const m = Math.floor((l % 30) * 60); return `${Math.floor(m / 60)}°${String(m % 60).padStart(2, '0')}′`; };

/** 說明欄與可點的部位。一張圖只佔一個 Tab 停留點，用方向鍵在部位之間移動。 */
function board() {
  const panel = h('aside', { class: 'explain', 'aria-live': 'polite' }), spots = [];
  const show = (i, user) => {
    spots.forEach((p, k) => { p.el.setAttribute('aria-pressed', String(k === i)); p.el.setAttribute('tabindex', k === i ? '0' : '-1'); });
    const t = spots[i].tell();
    panel.replaceChildren(...[t.kicker && h('div', { class: 'kicker' }, t.kicker), h('h3', {}, t.title), ...(t.body ?? []).map((b) => (typeof b === 'string' ? h('p', {}, b) : b))].filter(Boolean));
    if (user && innerWidth <= 860) panel.scrollIntoView({ block: 'nearest' });
  };
  const add = (el, label, tell) => {
    const i = spots.push({ el, tell }) - 1;
    el.classList.add('spot'); if (el.tagName !== 'BUTTON') el.setAttribute('role', 'button');
    el.setAttribute('aria-label', label);
    el.addEventListener('click', () => show(i, true));
    el.addEventListener('keydown', (e) => {
      if (el.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show(i, true); }
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); const n = mod(i + step, spots.length); show(n); spots[n].el.focus(); }
    });
    return el;
  };
  return { panel, add, show, count: () => spots.length };
}
const layout = (fig, B, extra) => h('div', { class: 'plate' }, h('div', { class: 'figure' }, fig), h('div', {}, B.panel, extra));
const line = (label, text) => h('p', {}, h('strong', {}, label), text);

/* ── 日曆的一張 ── */
const CN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const month = (n) => (n < 11 ? ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][n - 1] : n === 11 ? '十一' : '十二');
const count = (n) => (n < 10 ? CN[n] : `${n < 20 ? '' : CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`);
const weekday = (n) => `星期${'日一二三四五六'[n]}`;
/** 月相：亮的一側依太陽與月亮的夾角畫（北半球所見）。 */
export function moon(phase, size = 34) {
  const r = 46, k = Math.cos(phase * rad), waxing = phase < 180;
  const lit = `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${Math.abs(k) * r} ${r} 0 0 ${(k > 0) === waxing ? 0 : 1} 0 ${-r}`;
  return s('svg', { viewBox: '-50 -50 100 100', width: size, height: size, class: 'moon', 'aria-hidden': 'true' }, s('circle', { r, class: 'dark' }), s('path', { d: lit, class: 'lit' }), s('circle', { r, class: 'rim' }));
}
export function sheet(D, note) {
  const side = (cls, mark, x) => [h('b', { class: cls }, mark), h('p', {}, x.short.join('、') || '沒有列出')];
  return h('article', { class: 'sheet', 'aria-label': `${D.year} 年 ${D.month} 月 ${D.day} 日` },
    h('div', { class: 'top' }, h('span', {}, [...String(D.year)].map((c) => CN[c]).join('')), h('b', {}, `${month(D.month)}月`), h('span', {}, `${weekday(D.weekday)} ${['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][D.weekday]}`)),
    h('div', { class: 'mid-row' }, h('div', { class: 'v' }, `${D.pillars[0]}年　${D.pillars[1]}月　${D.pillars[2]}日`), h('div', { class: 'num' }, String(D.day)),
      h('div', { class: 'v' }, `農曆${D.lunar}`, h('span', { class: D.termDay === 0 ? 'red' : '' }, `　${D.term}${D.termDay ? `第${count(D.termDay + 1)}天` : ''}`))),
    note && h('p', { class: 'stamp' }, note),
    h('div', {}, h('div', { class: 'do' }, side('y', '宜', D.yi), side('n', '忌', D.ji)),
      h('div', { class: 'signals' }, h('span', { class: 'phase' }, moon(D.phase, 26), D.phaseName), h('span', {}, `印度月宿　${D.india.nakshatra.name}・${D.india.nakshatra.symbol}`), h('span', {}, `馬雅曆　${D.maya.name}・${D.maya.image}`))));
}

/* ── 八字：四條紙，加五行圖 ── */
export function bazi(P, A, D, day) {
  const B = board(), self = P.bazi.pillars[2][0], list = day ? D.pillars : P.bazi.pillars;
  const tell = (c, i, top) => () => {
    const g = groupOf(self, c), [name, how, text] = A.groups[g], me = !day && i === 2 && top, el = elementOf(c);
    return { kicker: day ? `${['年', '月', '日'][i]}柱・${D.month} 月 ${D.day} 日` : A.pillars[i][0], title: `${c}・${el}`, body: [
      `${el}：${A.elements[el]}。${top ? (STEMS.indexOf(c) % 2 ? '這是陰性的字，力量較柔。' : '這是陽性的字，力量較顯。') : `${A.branches[c]}。`}`,
      me ? h('p', {}, h('strong', {}, '這是日主，就是你。'), '其他字都以它為中心來看。') : line(`${name}　`, `${how}。${text}`),
      !day && h('p', { class: 'soft' }, `${A.pillars[i][0]}：${A.pillars[i][1]}。`), day && h('p', { class: 'soft' }, `以你的日主「${self}」來看這一天。這是主題，不是吉凶。`)].filter(Boolean) };
  };
  const strips = h('div', { class: 'slips', role: 'group', 'aria-label': '四柱' }, list.map((gz, i) => h('div', { class: 'slip' }, h('span', { class: 'soft' }, `${'年月日時'[i]}柱`),
    [...gz].map((c, k) => { const el = elementOf(c), me = !day && i === 2 && !k; return B.add(h('button', { type: 'button', class: `char wx${EL.indexOf(el)}${me ? ' me' : ''}` }, h('b', {}, c), h('span', {}, me ? '自己' : A.groups[groupOf(self, c)][0])), `${'年月日時'[i]}柱${k ? '地支' : '天干'}${c}，五行${el}`, tell(c, i, !k)); }))));
  // 五行：外圈相生，內線相剋；圓的大小是出現的字數
  const chars = list.join(''), count = [...EL].map((e) => [...chars].filter((c) => elementOf(c) === e).length), start = EL.indexOf(elementOf(self));
  const at = (i, r = 128) => { const t = (mod(i - start, 5) * 72 - 90) * rad; return [r * Math.cos(t), r * Math.sin(t)]; }, size = (n) => 20 + n * 6;
  const link = (a, b, cls) => { const [x1, y1] = at(a), [x2, y2] = at(b), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, p = size(count[a]) + 5, q = size(count[b]) + 12; return s('line', { x1: x1 + ux * p, y1: y1 + uy * p, x2: x2 - ux * q, y2: y2 - uy * q, class: cls, 'marker-end': `url(#${cls})` }); };
  // 標籤放在外側，避開箭頭
  const tagAt = (i, r) => { const [x, y] = at(i); return Math.abs(x) < 5 ? { y: -r - 15 } : y > 0 ? { y: r + 17 } : { x: Math.sign(x) * (r + 34) }; };
  const mark = (id) => s('marker', { id, viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' }, s('path', { d: 'M0 0L10 5L0 10z', class: `${id}-tip` }));
  const wheel = s('svg', { viewBox: '-250 -205 500 400', class: 'five', role: 'group', 'aria-label': '五行生剋圖' }, s('defs', {}, mark('gen'), mark('ctl')),
    [0, 1, 2, 3, 4].map((i) => [link(i, (i + 1) % 5, 'gen'), link(i, (i + 2) % 5, 'ctl')]),
    [0, 1, 2, 3, 4].map((i) => { const [x, y] = at(i), n = count[i], g = GROUPS[mod(i - start, 5)];
      return B.add(s('g', { class: `node wx${i}`, transform: `translate(${x} ${y})` }, s('circle', { r: size(n) }), s('text', { class: 'big', y: 1 }, EL[i]), s('text', { class: 'tag', ...tagAt(i, size(n)) }, `${A.groups[g][0]} ${n}`)), `五行${EL[i]}，出現 ${n} 次`,
        () => ({ kicker: i === start ? '你的五行' : A.groups[g][1], title: `${EL[i]}・${A.groups[g][0]}`, body: [`${EL[i]}：${A.elements[EL[i]]}。`, A.groups[g][2], n ? `在這${day ? '一天' : '張盤'}出現 ${n} 個字：${[...chars].filter((c) => elementOf(c) === EL[i]).join('、')}。` : '沒有出現。傳統認為這股力量較不明顯，不等於你做不到。'] })); }));
  B.show(4);
  return layout([strips, wheel, h('p', { class: 'key soft' }, h('i', { class: 'k-gen' }), '生（滋養）', h('i', { class: 'k-ctl' }), '剋（約束）　圓越大，字越多。多不代表好，少也不代表缺。')], B);
}

/* ── 五行潮汐：你的五行在一年裡的起落 ── */
export function tide(natal, T, label) {
  const B = board(), W = 800, base = 280, y = (n) => base - 40 - n * 42, x = (t) => t * W, soft = 9;
  const top = T.parts.map((p, i) => `${i ? 'L' : 'M'}${x(p.from) + (i ? soft : 0)} ${y(p.level)}L${x(p.to) - (i < 7 ? soft : 0)} ${y(p.level)}`).join('');
  const names = { 木: '春', 火: '夏', 金: '秋', 水: '冬', 土: '土' };
  const pin = (at, text, cls, row) => s('g', { class: `pin ${cls}`, 'pointer-events': 'none' }, s('line', { x1: x(at), x2: x(at), y1: row, y2: base }), s('text', { x: Math.min(Math.max(x(at), 46), W - 46), y: row - 14 }, text));
  // 標籤讓開「今天」與「你出生」的直線
  const near = (mid) => { const hit = [T.today, T.birth].map(x).find((v) => Math.abs(v - mid) < 40); return hit === undefined ? mid : mid + (hit > mid ? hit - mid - 44 : hit - mid + 44); };
  const fig = s('svg', { viewBox: `0 0 ${W} 320`, class: `tide wx${EL.indexOf(natal.element)}`, role: 'group', 'aria-label': `${natal.element}在一年四季的強弱` },
    s('path', { class: 'sea', d: `${top}L${W} ${base}L0 ${base}Z` }), s('path', { class: 'shore', d: top }),
    T.parts.map((p) => { const mid = (x(p.from) + x(p.to)) / 2, wide = p.season !== '土';
      return B.add(s('g', { class: 'reach' }, s('rect', { x: x(p.from), y: 44, width: x(p.to) - x(p.from), height: base - 44 }), wide && s('text', { x: near(mid), y: y(p.level) - 16 }, p.water), s('text', { x: mid, y: base + 20, class: 'season' }, names[p.season])), `${names[p.season]}：${p.water}`,
        () => ({ kicker: wide ? `${names[p.season]}天・${p.season}當令` : '換季前約 18 天・土當令', title: `${p.water}・${p.name}`, body: [p.text] })); }),
    pin(T.birth, '你出生', 'born', Math.abs(T.birth - T.today) < .13 ? 56 : 30), pin(T.today, label, 'today', 30));
  const i = T.parts.findIndex((p) => T.today >= p.from && T.today < p.to); B.show(i < 0 ? 0 : i);
  return layout([fig, h('p', { class: 'soft gap-s' }, T.note), h('details', { class: 'soft' }, h('summary', {}, '出處'), T.source)], B);
}

/* ── 同一個太陽，三把尺：外圈西洋、中圈八字的月、內圈印度 ── */
export function solar(S, A, label) {
  const B = board(), pt = polar(0), ay = S.ayanamsa, join = (l) => l.join('或');
  const g = s('svg', { viewBox: '-300 -300 600 600', class: 'sky solar', role: 'group', 'aria-label': '太陽的一圈，三把尺' });
  g.append(s('circle', { r: 296, class: 'band' }), s('circle', { r: 220, class: 'band-g' }), s('circle', { r: 182, class: 'face' }));
  const pin = (l, r, text, cls, kicker, x, about) => { const [x1, y1] = pt(l, 296), [cx, cy] = pt(l, r);
    return B.add(s('g', { class: `mark ${cls}` }, s('line', { x1: 0, y1: 0, x2: x1, y2: y1 }), s('circle', { cx, cy, r: 26 }), s('text', { x: cx, y: cy + 1 }, text)), `${kicker}的太陽`,
      () => ({ kicker, title: `太陽在 ${Math.floor(l)} 度`, body: [line('八字　', `${x[0]}月。`), line('西洋　', `${x[1]}${about ? '' : ` ${deg(l)}`}。`), line('印度　', `${x[2]}${about ? '' : ` ${deg(mod(l - ay, 360))}`}。`), h('p', { class: 'soft' }, about || '三把尺的讀數不同，是因為起點不同，量的是同一個太陽。')] })); };
  // 先畫底圈再畫指針，但指針排在鍵盤順序的最前面
  const birth = pin(S.birthLon, 56, '出生', 'was', '你出生時', [join(S.birth.months), join(S.birth.west), join(S.birth.india)], S.known ? '' : '沒有出生時間，位置以當天正午計，誤差約半度。');
  const today = pin(S.lon, 112, label, 'is', label, [S.now.month, S.now.west, S.now.india], '');
  const cell = (cls, a, r1, r2, text, name, tell) => { const [x, y] = pt(a + 15, (r1 + r2) / 2), [x1, y1] = pt(a, r1), [x2, y2] = pt(a, r2); g.append(B.add(s('g', { class: `zone ${cls}` }, s('path', { d: sector(pt, a, a + 30, r1, r2) }), s('text', along(x, y), text)), name, tell), s('line', { x1, y1, x2, y2, class: 'cut' })); };
  for (let i = 0; i < 12; i++) cell('west-r', i * 30, 258, 296, A.signs[i][0], `西洋的${A.signs[i][0]}`, () => ({ kicker: '西洋的尺', title: `${A.signs[i][0]}座`, body: [`${A.signs[i][1]}。`, h('p', { class: 'soft' }, `太陽走在 ${i * 30} 到 ${i * 30 + 30} 度。從春分開始量，跟著季節走。`)] }));
  S.months.forEach((m, i) => { const a = mod(315 + mod(i - 2, 12) * 30, 360); cell(`month-r wx${EL.indexOf(BRANCH_EL[m.branch])}`, a, 220, 258, m.branch, `八字的${m.branch}月`, () => ({ kicker: '八字的尺', title: `${m.branch}月・${BRANCH_EL[m.branch]}`, body: [`${A.branches[m.branch]}。從${m.span[0]}到${m.span[1]}。`, h('p', { class: 'soft' }, '八字的月從西洋星座的正中間起算，所以一個月會跨兩個星座。')] })); });
  for (let i = 0; i < 12; i++) cell('india-r', i * 30 + ay, 182, 220, A.signs[i][0], `印度的${A.signs[i][0]}`, () => ({ kicker: '印度的尺', title: `${A.signs[i][0]}座`, body: [`${A.signs[i][1]}。`, h('p', { class: 'soft' }, `從固定的星空開始量，現在和西洋的尺差 ${ay.toFixed(1)} 度。`)] }));
  for (let i = 0; i < 24; i += 3) { const near = [S.lon, S.birthLon].map((l) => mod(l - i * 15 + 180, 360) - 180).find((d) => Math.abs(d) < 8), [x, y] = pt(i * 15 + (near === undefined ? 0 : near > 0 ? near - 10 : near + 10), 158); // 節氣名讓開指針
    g.append(s('text', { x, y, class: 'term' }, S.terms[i])); }
  g.append(birth, today); B.show(0);
  return layout([g, h('p', { class: 'key soft' }, '外圈：西洋　中圈：八字的月，顏色是五行　內圈：印度')], B);
}

/* ── 月亮與海潮：一輪月相裡，你出生時和這一天各在哪裡 ── */
export function lunar(M, label) {
  const B = board(), W = 800, base = 300, x = (p) => mod(p + 22.5, 360) / 360 * W, y = (p) => base - 62 - 38 * Math.cos(2 * p * rad);
  const wave = Array.from({ length: 73 }, (_, i) => `${i ? 'L' : 'M'}${(i / 72 * W).toFixed(1)} ${y(i * 5 - 22.5).toFixed(1)}`).join(''), at = (p) => Math.floor(mod(p + 22.5, 360) / 45);
  const near = Math.abs(x(M.birthPhase) - x(M.phase)) < 110;
  const pin = (p, text, cls, row) => s('g', { class: `pin ${cls}`, 'pointer-events': 'none' }, s('line', { x1: x(p), x2: x(p), y1: row + 20, y2: base }), s('text', { x: Math.min(Math.max(x(p), 50), W - 50), y: row }, text));
  const fig = s('svg', { viewBox: `0 0 ${W} 345`, class: 'tide lunar wx4', role: 'group', 'aria-label': '一輪月相與海潮漲退差的大小' },
    s('path', { class: 'sea', d: `${wave}L${W} ${base}L0 ${base}Z` }), s('path', { class: 'shore', d: wave }),
    M.phases.map((p, i) => { const mid = (i + .5) * W / 8, disc = moon(i * 45 + (i ? 0 : 1), 52); disc.setAttribute('x', mid - 26); disc.setAttribute('y', 88);
      return B.add(s('g', { class: 'reach' }, s('rect', { x: i * W / 8, y: 78, width: W / 8, height: base - 78 }), disc, s('text', { x: mid, y: base + 28, class: 'season' }, p.name)), `${p.name}：${p.tide}`,
        () => ({ kicker: [M.birthPhases.includes(i) && '你出生時', i === at(M.phase) && label].filter(Boolean).join('・') || '月相', title: p.name, body: [line('海潮　', `${p.tide}。${p.why}`), line('生在這種月相　', `瓦倫斯的書說，${p.born}`), line('《素問》　', p.body)] })); }),
    pin(M.birthPhase, '你出生', 'born', near ? 62 : 30), pin(M.phase, label, 'today', 30));
  B.show(at(M.phase));
  return layout([fig, h('p', { class: 'key soft' }, '海面越高，那幾天的漲退差越大。')], B);
}

/* ── 紫微：十二宮方盤，三方四正連線 ── */
export function ziwei(P, pick, onPick) {
  const B = board(), Z = P.ziwei, inner = { 0: [62.5, 75], 1: [37.5, 75], 2: [25, 75], 3: [25, 62.5], 4: [25, 37.5], 5: [25, 25], 6: [37.5, 25], 7: [62.5, 25], 8: [75, 25], 9: [75, 37.5], 10: [75, 62.5], 11: [75, 75] };
  const lines = s('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', class: 'zw-lines', 'aria-hidden': 'true' });
  const cells = [];
  P.palaces.forEach((x) => cells.push(B.add(h('button', { type: 'button', class: `b${x.branch}` }, h('span', { class: 'soft' }, x.stem + BRANCHES[x.branch]), h('strong', {}, x.title + (x.body ? '・身' : '')),
    x.main.length ? h('span', { class: 'stars' }, x.main.map((q) => h('span', {}, q))) : h('span', { class: 'soft' }, '無主星'), h('span', { class: 'soft minor' }, x.minor.join(' ')),
    x.hua.length > 0 && h('span', { class: 'hua' }, x.hua.map((q) => h('span', {}, `${q.star[0]}${q.type}`))), x.ages && h('span', { class: 'soft ages' }, `${x.ages[0]}–${x.ages[1]}`)), `${x.title}，${x.main.join('、') || '無主星'}`, () => {
    onPick(x.branch);
    cells.forEach((c, i) => c.classList.toggle('tri', x.related.includes(i)));
    const [op, ...tri] = x.related, L = (a, b, cls) => s('line', { x1: inner[a][0], y1: inner[a][1], x2: inner[b][0], y2: inner[b][1], class: cls });
    lines.replaceChildren(L(x.branch, op, 'op'), L(x.branch, tri[0]), L(x.branch, tri[1]), L(tri[0], tri[1]));
    const book = x.book.items.flatMap((c) => [h('blockquote', {}, c.quote), h('p', {}, h('strong', {}, '白話　'), c.plain), h('p', {}, h('strong', {}, '想提醒你　'), c.heed)]);
    return { kicker: x.domain, title: x.title, body: [x.borrowed && h('p', { class: 'soft' }, '宮內沒有主星，傳統會借對宮的星來看。'), ...x.reading.map((q) => h('p', {}, h('strong', {}, `${q.star}・${q.key}`), h('br'), q.text)), ...book, x.book.now && h('p', { class: 'soft' }, x.book.now),
      x.extras.length > 0 && h('details', {}, h('summary', {}, '輔星與四化'), x.extras.map((q) => line(`${q.name}：`, q.text))), h('p', { class: 'soft' }, `紅線連到的，要一起看：${x.links.join('；')}。`)].filter(Boolean) };
  })));
  const fig = h('div', { class: 'zw-board', role: 'group', 'aria-label': '紫微十二宮' }, h('div', { class: 'mid' }, lines, h('div', {}, h('strong', {}, Z.lunar), h('span', {}, Z.bureau), h('span', { class: 'soft' }, P.palaces[0].ages ? '數字是大限的虛歲' : '未填性別，不排大限'))), cells);
  B.show(pick ?? Z.soul);
  return layout(fig, B);
}

/* ── 圓形天盤的共用工具 ── */
const SHORT = { 太陽: '日', 月亮: '月', 水星: '水', 金星: '金', 火星: '火', 木星: '木', 土星: '土', 天王星: '天', 海王星: '海', 冥王星: '冥', 羅睺: '羅', 計都: '計' };
const polar = (ref) => (l, r) => { const t = (180 + l - ref) * rad; return [r * Math.cos(t), -r * Math.sin(t)]; };
/** 沿著圓環排字，下半圈轉正才不會倒過來。 */
const along = (x, y) => { let t = Math.atan2(y, x) / rad + 90; t = mod(t + 180, 360) - 180; if (t > 90.01 || t < -90.01) t += 180; return { transform: `translate(${x} ${y}) rotate(${t})` }; };
function sector(pt, a, b, r1, r2) { const [x1, y1] = pt(a, r2), [x2, y2] = pt(b, r2), [x3, y3] = pt(b, r1), [x4, y4] = pt(a, r1); return `M${x1} ${y1}A${r2} ${r2} 0 0 0 ${x2} ${y2}L${x3} ${y3}A${r1} ${r1} 0 0 1 ${x4} ${y4}Z`; }
/** 星體太近時往兩旁推開，再用細線指回真正的位置。 */
function spread(list, gap) {
  const a = [...list].sort((x, y) => x.lon - y.lon).map((b) => ({ b, at: b.lon }));
  for (let k = 0; k < 200; k++) { let moved = false; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length], d = mod(q.at - p.at + 180, 360) - 180; if (d < gap - 0.01) { const m = (gap - d) / 2; p.at -= m; q.at += m; moved = true; } } if (!moved) break; }
  return a;
}
const planet = (pt, x, r, from, cls) => { const [cx, cy] = pt(x.at, r), [a, b] = pt(x.b.lon, from), [c, d] = pt(x.b.lon, from + (from > r ? -8 : 8)); return s('g', { class: `planet ${cls}` }, s('polyline', { points: `${a},${b} ${c},${d} ${cx},${cy}` }), s('circle', { cx, cy, r: 16 }), s('text', { x: cx, y: cy + 1 }, SHORT[x.b.name])); };

/* ── 西洋占星：星座、宮位、星體、相位 ── */
export function astro(P, A, D, day) {
  const B = board(), a = P.astro, asc = a.angles?.asc ?? null, ref = asc === null ? 0 : Math.floor(asc / 30) * 30, pt = polar(ref), sign = (l) => Math.floor(l / 30), house = (l) => (asc === null ? null : mod(sign(l) - sign(asc), 12) + 1);
  const g = s('svg', { viewBox: '-300 -300 600 600', class: 'sky', role: 'group', 'aria-label': '本命星盤' }), R = day ? 176 : 204, core = day ? 118 : 132;
  g.append(s('circle', { r: 296, class: 'band' }), s('circle', { r: 246, class: 'face' }));
  if (day) g.append(s('circle', { r: 202, class: 'ring' }));
  const parts = [], under = s('g'); g.append(under); // 宮位線墊在星體下面
  for (let i = 0; i < 12; i++) {
    const [x, y] = pt(i * 30 + 15, 271), [x1, y1] = pt(i * 30, 246), [x2, y2] = pt(i * 30, 296);
    parts.push(() => g.append(B.add(s('g', { class: 'zone' }, s('path', { d: sector(pt, i * 30, i * 30 + 30, 246, 296) }), s('text', along(x, y), A.signs[i][0])), `${A.signs[i][0]}座`, () => { const here = a.bodies.filter((b) => b.signs.length === 1 && b.sign === i).map((b) => b.name);
      return { kicker: `${'火土風水'[i % 4]}象星座`, title: `${A.signs[i][0]}座`, body: [`${A.signs[i][1]}。`, here.length ? `你有${here.join('、')}在這裡。` : '你沒有星體在這裡。每個人都有空的星座，不代表缺少什麼。'] }; }), s('line', { x1, y1, x2, y2, class: 'cut' })));
    if (asc !== null) { const n = mod(i - sign(asc), 12) + 1, [hx, hy] = pt(i * 30 + 15, core - 15), [p, q] = pt(i * 30, core - 30), [u, v] = pt(i * 30, 246);
      under.append(s('line', { x1: p, y1: q, x2: u, y2: v, class: 'cusp' })); parts.push(() => g.append(B.add(s('g', { class: 'house' }, s('circle', { cx: hx, cy: hy, r: 14 }), s('text', { x: hx, y: hy + 1 }, String(n))), `第 ${n} 宮`, () => { const here = a.bodies.filter((b) => b.house === n).map((b) => b.name);
        return { kicker: `${A.signs[i][0]}座的位置`, title: `第 ${n} 宮`, body: [`談的是：${A.houses[n - 1]}。`, here.length ? `你有${here.join('、')}在這裡，這個領域比較常被你注意到。` : '這一宮沒有星體，一樣會有這方面的生活。'] }; }))); }
  }
  g.append(s('circle', { r: core, class: 'ring' }), asc !== null && s('circle', { r: core - 30, class: 'ring' }) || '');
  const aspectR = asc === null ? core : core - 30, KIND = { 合相: 'same', 六分相: 'soft-a', 三分相: 'soft-a', 四分相: 'hard-a', 對分相: 'hard-a' }, lonOf = Object.fromEntries(a.bodies.map((b) => [b.name, b.lon]));
  const aspectText = (x) => ({ kicker: `誤差 ${x.orb.toFixed(1)} 度`, title: `${x.a}${x.type}${x.b}`, body: [`「${A.planets[x.a]}」和「${A.planets[x.b]}」。`, A.aspects[x.type]] });
  const shown = a.aspects.filter((x) => x.type !== '合相').slice(0, 9);
  for (const b of spread(a.bodies, (36 / R) / rad)) {
    const el = planet(pt, b, R, core, b.b.name === '太陽' || b.b.name === '月亮' ? 'key-star' : '');
    g.append(B.add(el, `${b.b.name}在${A.signs[b.b.sign][0]}`, () => { const x = b.b, near = a.aspects.filter((q) => q.a === x.name || q.b === x.name).slice(0, 3);
      return { kicker: `${A.planets[x.name]}${A.roles[x.name] ? `・${A.roles[x.name][0]}` : ''}`, title: `${x.name}在${x.signs.map((q) => A.signs[q][0]).join('或')}`, body: [
        x.signs.map((q) => `${A.signs[q][0]}：${A.signs[q][1]}。`).join(''), h('p', { class: 'soft' }, `${P.known ? '' : '約 '}${deg(x.lon)}${x.house ? `，第 ${x.house} 宮：${A.houses[x.house - 1]}` : ''}。`),
        ['天王星', '海王星', '冥王星'].includes(x.name) && h('p', { class: 'soft' }, '這顆星走得很慢，同一輩的人位置都差不多，不必當成你獨有的性格。'),
        near.length > 0 && h('div', { class: 'near' }, near.map((q) => h('p', {}, h('strong', {}, `${q.type}${q.a === x.name ? q.b : q.a}`), `　${A.aspects[q.type]}`)))].filter(Boolean) }; }));
  }
  if (day) for (const b of spread(D.sky, (36 / 224) / rad)) g.append(B.add(planet(pt, b, 224, 246, 'now'), `這天的${b.b.name}在${A.signs[b.b.sign][0]}`, () => {
    const x = b.b, n = house(x.lon), ANG = { 合相: 0, 六分相: 60, 四分相: 90, 三分相: 120, 對分相: 180 }, hits = a.bodies.filter((q) => P.known || q.name !== '月亮').flatMap((q) => { const d = Math.abs(mod(x.lon - q.lon + 180, 360) - 180); return Object.entries(ANG).filter(([, v]) => Math.abs(d - v) <= 2).map(([t]) => [t, q.name]); }).slice(0, 3);
    return { kicker: `${D.year}/${D.month}/${D.day} 的天空`, title: `${x.name}走到${A.signs[x.sign][0]}`, body: [`${x.name}談的是「${A.planets[x.name]}」。`, n && `正經過你的第 ${n} 宮：${A.houses[n - 1]}。`, ...hits.map(([t, q]) => line(`和你的${q}${t}　`, A.aspects[t])), h('p', { class: 'soft' }, '這是傳統的主題，不是事件預告。')].filter(Boolean) }; }));
  parts.forEach((f) => f());
  for (const x of shown) { const [x1, y1] = pt(lonOf[x.a], aspectR), [x2, y2] = pt(lonOf[x.b], aspectR); g.append(B.add(s('g', { class: `aspect ${KIND[x.type]}` }, s('line', { x1, y1, x2, y2, class: 'hit' }), s('line', { x1, y1, x2, y2 })), `${x.a}${x.type}${x.b}`, () => aspectText(x))); }
  if (asc !== null) { const [x1, y1] = pt(asc, aspectR), [x2, y2] = pt(asc, 246), [tx, ty] = pt(asc, R); const el = s('g', { class: 'asc' }, s('line', { x1, y1, x2, y2 }), s('text', { x: tx, y: ty + 1 }, '升')); g.append(B.add(el, `上升在${A.signs[sign(asc)][0]}`, () => ({ kicker: A.roles.上升[0], title: `上升在${A.signs[sign(asc)][0]}`, body: [`${A.signs[sign(asc)][1]}。`, `${A.roles.上升[1]}。`, h('p', { class: 'soft' }, '出生那一刻，從東方地平線升起的位置。十二宮由此排起。')] }))); }
  B.show(spread(a.bodies, (36 / R) / rad).findIndex((b) => b.b.name === '太陽'));
  return layout([g, h('p', { class: 'key soft' }, day ? h('span', {}, '內圈是你出生時，', h('strong', { class: 'green' }, '綠色外圈是日曆上這一天')) : [h('i', { class: 'k-soft' }), '較順的相位', h('i', { class: 'k-hard' }), '有拉扯的相位'])], B);
}

/* ── 印度占星：兩把錯開的尺，和二十七個月宿 ── */
export function jyotish(P, A, D, day) {
  const B = board(), J = day ? { ...D.india, asc: null } : P.jyotish, ay = J.ayanamsa, pt = polar(0), sign = (l) => Math.floor(mod(l, 360) / 30), SPAN = 360 / 27;
  const moonLon = J.bodies.find((b) => b.name === '月亮').lon, mansion = Math.floor(moonLon / SPAN), sure = day || P.known;
  const g = s('svg', { viewBox: '-300 -300 600 600', class: 'sky india-sky', role: 'group', 'aria-label': '兩種黃道與二十七月宿' });
  g.append(s('circle', { r: 296, class: 'band' }), s('circle', { r: 258, class: 'band-g' }), s('circle', { r: 220, class: 'face' }));
  const tellBody = (b) => () => { const w = sign(b.west), n = sign(b.lon), house = b.house;
    return { kicker: w === n ? '兩把尺讀數相同' : '換尺之後，換了星座', title: `${b.name}：${w === n ? A.signs[n][0] : `${A.signs[w][0]} → ${A.signs[n][0]}`}`, body: [line('西洋　', `${A.signs[w][0]} ${deg(b.west)}：${A.signs[w][1]}。`), line('印度　', `${A.signs[n][0]} ${deg(b.lon)}：${A.signs[n][1]}。`), house && h('p', { class: 'soft' }, `印度盤的第 ${house} 宮。`), (b.name === '羅睺' || b.name === '計都') && h('p', { class: 'soft' }, '這不是星體，是月亮與太陽兩條路徑的交點，日月食發生在附近。')].filter(Boolean) }; };
  const planets = spread(J.bodies, (36 / 128) / rad);
  for (const b of planets) { const [x1, y1] = pt(b.b.lon, 168), [x2, y2] = pt(b.b.lon, 296); if (b.b.name === '月亮') g.append(s('line', { x1, y1, x2, y2, class: 'moonline' })); }
  for (const b of planets) g.append(B.add(planet(pt, b, 128, 164, b.b.name === '月亮' ? 'key-star' : ''), `${b.b.name}，印度${A.signs[sign(b.b.lon)][0]}`, tellBody(b.b)));
  A.nakshatras.forEach(([name, sk, symbol, deity, text, modern, sutra], i) => { const at = (i + .5) * SPAN, [x, y] = pt(at, 194), on = i === mansion; g.append(B.add(s('g', { class: `cell${on ? ' on' : ''}` }, s('path', { d: sector(pt, i * SPAN, (i + 1) * SPAN, 168, 220) }), s('text', { x, y: y + 1 }, name[0])), `月宿${name}${on ? '，月亮在這裡' : ''}`, () => ({ kicker: on ? (sure ? (day ? '這天的月亮住在這裡' : '你的月亮住在這裡') : '你的月亮大約在這裡（時間不明）') : `第 ${i + 1} 宿`, title: `${name}・${symbol}`, body: [text, h('p', { class: 'soft' }, `${sk}，主神是${deity}。主星是${A.lords[i % 9][0]}。`), h('p', { class: 'soft' }, `印度古書畫成：${symbol}。唐代《宿曜經》：形如${sutra}。近代常見的象徵：${modern}。`)] }))); });
  const ring = (cls, r1, r2, shift, name) => { for (let i = 0; i < 12; i++) { const a = i * 30 - shift, [x, y] = pt(a + 15, (r1 + r2) / 2), [x1, y1] = pt(a, r1), [x2, y2] = pt(a, r2); g.append(B.add(s('g', { class: `zone ${cls}` }, s('path', { d: sector(pt, a, a + 30, r1, r2) }), s('text', along(x, y), A.signs[i][0])), `${name}的${A.signs[i][0]}`, () => ({ kicker: `${name}的尺`, title: `${A.signs[i][0]}座`, body: [`${A.signs[i][1]}。`, shift ? '西洋從春分點開始量，跟著季節走。' : '印度從固定的星空開始量，跟著星星走。', h('p', { class: 'soft' }, `地軸緩慢擺動，兩個起點現在差了 ${ay.toFixed(1)} 度。`)] })), s('line', { x1, y1, x2, y2, class: 'cut' })); } };
  ring('west-r', 258, 296, ay, '西洋'); ring('india-r', 220, 258, 0, '印度');
  g.append(s('circle', { r: 164, class: 'ring' }));
  g.append(s('text', { class: 'center', y: -16 }, '相差'), s('text', { class: 'center-n', y: 20 }, `${ay.toFixed(1)}°`));
  B.show(planets.length + mansion);
  return layout([g, h('p', { class: 'key soft' }, h('i', { class: 'k-ink' }), '西洋：從春分量', h('i', { class: 'k-green' }), '印度：從星空量')], B);
}

/* ── 馬雅曆：兩個咬合的齒輪 ── */
const dots = (n, x, y, k = 1) => { const bars = Math.floor(n / 5), d = n % 5, H = (d ? 6 : 0) + bars * 6, out = []; let top = y - (H * k) / 2; if (d) { for (let i = 0; i < d; i++) out.push(s('circle', { cx: x + (i - (d - 1) / 2) * 6.4 * k, cy: top + 2.4 * k, r: 2.4 * k })); top += 6 * k; } for (let i = 0; i < bars; i++) out.push(s('rect', { x: x - 13 * k, y: top + i * 6 * k, width: 26 * k, height: 4.2 * k })); return out; };
function cog(n, r, phase) { const st = 360 / n, p = []; for (let i = 0; i < n; i++) for (const [o, q] of [[-.27, -8], [-.17, 9], [.17, 9], [.27, -8]]) { const t = (i * st + phase + o * st) * rad; p.push(`${((r + q) * Math.cos(t)).toFixed(1)} ${((r + q) * Math.sin(t)).toFixed(1)}`); } return `M${p.join('L')}Z`; }
export function maya(P, A, D, day) {
  const B = board(), Y = day ? D.maya : P.maya, g = s('svg', { viewBox: '0 0 660 420', class: 'gears', role: 'group', 'aria-label': '馬雅曆的兩個齒輪' }), r20 = 176, r13 = 114.4, bx = 462, by = 210, sx = bx - r20 - r13, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const big = s('g', { transform: `translate(${bx} ${by})` }), small = s('g', { transform: `translate(${sx} ${by})` }), bigBody = s('path', { class: 'cog red-c' }), smallBody = s('path', { class: 'cog ink-c' });
  const hub = s('text', { class: 'hub', y: -10 }), hubNo = s('text', { class: 'hub-no', y: 30 });
  big.append(bigBody, s('circle', { r: 84, class: 'hole' }), hub, hubNo); small.append(smallBody, s('circle', { r: 46, class: 'hole' }));
  const caption = h('p', { class: 'gear-name' }); let n = Y.n, frame = 0;
  const info = (v) => { const num = mod(v + 3, 13) + 1, sg = mod(v + 19, 20); return { num, sg, sign: A.maya.signs[sg] }; };
  const signs = A.maya.signs.map((m, i) => { const el = s('g', { class: 'tooth' }, s('circle', { r: 21 }), s('text', { y: 1 }, m[2].split('、')[0])); big.append(B.add(el, `${m[0]}，${m[2]}`, () => ({ kicker: `K’iche’ 語：${m[1]}`, title: `${m[0]}・${m[2]}`, body: [m[4], h('p', { class: 'soft' }, `關鍵詞：${m[3]}。`), i === Y.sign ? h('p', {}, h('strong', {}, day ? `日曆上這天是 ${Y.name}。` : `你出生那天是 ${Y.name}。`), ` 365 日曆：${Y.haab}；長曆：${Y.long}。`) : null].filter(Boolean) }))); return el; });
  const nums = Array.from({ length: 13 }, (_, i) => { const el = s('g', { class: 'mnum' }, dots(i + 1, 0, 0)); small.append(el); return el; });
  function draw(v) {
    const a13 = 360 / 13, a20 = 18;
    smallBody.setAttribute('d', cog(13, r13, -mod(v + 3, 13) * a13)); bigBody.setAttribute('d', cog(20, r20, 180 + mod(v + 19, 20) * a20 + a20 / 2));
    nums.forEach((el, i) => { const t = (i - (v + 3)) * a13 * rad; el.setAttribute('transform', `translate(${80 * Math.cos(t)} ${80 * Math.sin(t)})`); });
    signs.forEach((el, i) => { const t = (180 - (i - (v + 19)) * a20) * rad; el.setAttribute('transform', `translate(${132 * Math.cos(t)} ${132 * Math.sin(t)})`); });
  }
  const settle = () => { const x = info(n); signs.forEach((el, i) => el.classList.toggle('on', i === x.sg)); nums.forEach((el, i) => el.classList.toggle('on', i + 1 === x.num)); const off = n - Y.n; hub.textContent = x.sign[2].split('、')[0]; hubNo.textContent = String(x.num); caption.replaceChildren(h('strong', {}, `${x.num} ${x.sign[0]}`), h('span', {}, off ? `往後 ${off} 天` : day ? '日曆上這一天' : '你出生那天')); };
  const turn = (k) => { cancelAnimationFrame(frame); const from = n, t0 = performance.now(), ms = still ? 0 : Math.min(1800, 420 + k * 60); n += k; settle(); const step = (t) => { const p = ms ? Math.min(1, (t - t0) / ms) : 1, e = 1 - (1 - p) ** 3; draw(from + k * e); if (p < 1) frame = requestAnimationFrame(step); }; step(t0); B.show(info(n).sg); };
  g.append(small, big);
  draw(n); settle(); B.show(Y.sign);
  const back = h('button', { type: 'button', onclick: () => { cancelAnimationFrame(frame); n = Y.n; draw(n); settle(); B.show(Y.sign); } }, day ? '回到這天' : '回到出生日');
  return layout([g, caption, h('div', { class: 'marks' }, h('button', { type: 'button', class: 'main', onclick: () => turn(1) }, '轉一天'), h('button', { type: 'button', onclick: () => turn(13) }, '轉十三天'), back)], B);
}

/* ── 易經：六十四卦方圖 ── */
const hexMini = (bits) => s('svg', { viewBox: '0 0 30 30', class: 'mini', 'aria-hidden': 'true' }, [...bits].map((b, i) => { const y = 26 - i * 5; return b === '1' ? s('rect', { x: 2, y, width: 26, height: 3 }) : [s('rect', { x: 2, y, width: 11, height: 3 }), s('rect', { x: 17, y, width: 11, height: 3 })]; }));
const TRI = [['乾', '天'], ['兌', '澤'], ['離', '火'], ['震', '雷'], ['巽', '風'], ['坎', '水'], ['艮', '山'], ['坤', '地']];
export function yijing(A) {
  const B = board(), at = (lower, upper) => A.hexagrams.find((x) => x.lower === lower && x.upper === upper), lines = h('div', { class: 'lines' });
  const tell = (x) => () => {
    const say = h('p', { class: 'soft', 'aria-live': 'polite' }, '點一條線，看走到那一步的話。最下面是開始。');
    const rows = [...x.bits].map((b, i) => h('button', { type: 'button', class: b === '1' ? 'yang' : 'yin', 'aria-pressed': 'false', 'aria-label': `第 ${i + 1} 爻，${b === '1' ? '陽' : '陰'}`, onclick: (e) => { rows.forEach((r) => r.setAttribute('aria-pressed', String(r === e.currentTarget))); say.className = ''; say.replaceChildren(h('strong', {}, `第 ${i + 1} 條線：${A.stages[i]}`), h('br'), h('span', { class: 'classic-s' }, x.lines[i]), h('br'), x.plain[i + 1]); } }, h('i'), b === '1' ? null : h('i')));
    return { kicker: `第 ${x.no} 卦・上${x.upper}下${x.lower}`, title: x.full, body: [h('p', {}, h('strong', {}, `${x.situation}。`), h('br'), `${x.advice}。`), h('div', { class: 'biglines' }, [...rows].reverse()), say, h('p', { class: 'soft' }, `卦辭：${x.judgment}`), h('p', {}, x.plain[0]), x.all && h('p', { class: 'soft' }, `六爻全變：${x.all}`), x.all && h('p', {}, x.plain[7]), h('p', { class: 'soft' }, '最上面兩句是大意。卦辭和爻辭的白話由本專案翻譯，解讀參照朱熹《周易本義》，沒有請專家看過。')] };
  };
  const cells = TRI.flatMap(([lo]) => [h('div', { class: 'tri-h', 'aria-hidden': 'true' }, h('b', {}, lo), h('span', {}, TRI.find((t) => t[0] === lo)[1])), ...TRI.map(([up]) => { const x = at(lo, up), i = B.count(); return B.add(h('button', { type: 'button', }, hexMini(x.bits), h('span', {}, x.name)), `${x.full}，${x.situation}`, tell(x)); })]);
  const fig = h('div', { class: 'hex64', role: 'group', 'aria-label': '六十四卦方圖' }, h('div', { class: 'tri-h' }, h('span', {}, '下＼上')), TRI.map(([up, im]) => h('div', { class: 'tri-h', 'aria-hidden': 'true' }, h('b', {}, up), h('span', {}, im))), cells);
  B.show(0);
  return layout(fig, B, lines);
}

/* ── 塔羅：設計者偉特自己寫的含義，和現代讀法並排 ── */
export const waiteView = (W, sides) => h('details', { class: 'waite' }, h('summary', {}, '1910 年偉特原書怎麼寫'),
  sides.map(([name, x]) => h('div', { class: 'gap-s' }, h('p', {}, h('strong', {}, `${name}　`), x.text), x.quote && h('p', { class: 'soft', lang: 'en' }, x.quote), h('p', { class: 'soft' }, x.note))),
  h('p', { class: 'soft' }, W.source, h('a', { href: W.url, target: '_blank', rel: 'noopener noreferrer' }, '看原書')), h('p', { class: 'soft' }, '原書照當時的算命習慣寫，常有疾病、死亡、災難這類重話。它沒有被證實能預測事實，不是在預告你的事。'));

/* ── 塔羅：攤開的牌 ── */
export function tarot(A, suit, setSuit) {
  const B = board(), list = A.tarot.filter((c) => c.suit === suit), name = { 大: '大牌' };
  const fig = h('div', { class: 'deck', role: 'group', 'aria-label': '塔羅牌' }, list.map((c) => B.add(h('button', { type: 'button', }, h('img', { src: c.image, alt: '', width: 220, height: 380, loading: 'lazy' }), h('span', {}, c.name)), c.name, () => ({ kicker: c.topic, title: c.name, body: [h('img', { class: 'tarot-big', src: c.image, alt: '', width: 220, height: 380 }), h('p', { class: 'soft' }, `畫面：${c.scene}`), line('正位　', c.upright), line('逆位　', c.reversed), waiteView(A.waite, [['正位', c.waite.upright], ['逆位', c.waite.reversed]])] }))));
  B.show(0);
  return h('div', {}, h('div', { class: 'marks', role: 'group', 'aria-label': '選一組牌' }, ['大', '權杖', '聖杯', '寶劍', '錢幣'].map((x) => h('button', { type: 'button', 'aria-pressed': String(x === suit), onclick: () => setSuit(x) }, name[x] ?? x))), layout(fig, B));
}

/* ── 門派關係圖：橫軸年代、縱軸地區，線是同根、有傳播、平行 ── */
const ERAS = [[-2500, 62], [-1000, 158], [-600, 214], [0, 424], [1000, 552], [1500, 600], [2000, 668]];
const eraX = (y) => { const i = Math.max(1, ERAS.findIndex(([v]) => y <= v)), [a, p] = ERAS[i - 1], [b, q] = ERAS[i]; return p + (q - p) * (y - a) / (b - a); };
const TIES = ['root', 'passed', 'parallel'];
export function kinship(K, shown, openCard, redraw) {
  const B = board(), M = K.map, name = (id) => K.cards.find((c) => c.id === id).name, ROW = 40, HEAD = 30, tops = [];
  let bottom = 34; for (const [, rows] of M.lanes) { tops.push(bottom); bottom += HEAD + rows * ROW + 6; }
  const place = Object.fromEntries(Object.entries(M.at).map(([id, [lane, row, year, short]]) => {
    const w = [...short].reduce((n, c) => n + (c.charCodeAt(0) < 0x2e80 ? 10 : 17), 14);
    return [id, { x: year === null ? 365 : Math.min(eraX(year), 696 - w / 2), y: tops[lane] + HEAD + row * ROW + 14, w, short, year }];
  }));
  const ties = K.relations.filter((r) => shown.has(r[2])), links = [], nodes = {};
  const light = (ids, on) => { links.forEach(({ el, r }) => el.classList.toggle('dim', !on(r))); for (const id in nodes) nodes[id].classList.toggle('dim', !ids.has(id)); };
  const kind = (r) => `${K.relationTypes[r[2]]}${r[4] ? '・學者仍有爭論' : ''}`, cardLink = (id) => h('button', { type: 'button', onclick: () => openCard(id) }, `看「${name(id)}」的卡`);
  for (const r of ties) {
    const a = place[r[0]], b = place[r[1]], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bend = Math.abs(dy) < 8 ? 24 + Math.abs(dx) * .11 : r[2] === 'parallel' ? -26 : 14; // 同一列的線拱高一點，繞過中間的門派；平行線彎向另一邊，才不會疊在一起
    const d = `M${a.x} ${a.y}Q${(a.x + b.x) / 2 + dy / len * bend} ${(a.y + b.y) / 2 - Math.abs(dx) / len * bend} ${b.x} ${b.y}`;
    links.push({ r, len, el: s('g', { class: `tie ${r[2]}` }, s('path', { class: 'hit', d }), s('path', { d })) });
  }
  const order = Object.keys(place).sort((a, b) => (place[a].year ?? 9999) - (place[b].year ?? 9999));
  for (const id of order) {
    const p = place[id], c = K.cards.find((x) => x.id === id), mine = ties.filter((r) => r[0] === id || r[1] === id);
    nodes[id] = B.add(s('g', { class: `school${p.year === null ? ' unknown' : ''}`, transform: `translate(${p.x} ${p.y})` }, s('rect', { x: -p.w / 2, y: -14, width: p.w, height: 28 }), s('text', { y: 1 }, p.short)), `${c.name}，${M.at[id][4]}`, () => {
      light(new Set([id, ...mine.flatMap((r) => [r[0], r[1]])]), (r) => mine.includes(r));
      return { kicker: M.at[id][4], title: c.name, body: [c.line, mine.length ? h('ul', { class: 'kin' }, mine.map((r) => h('li', {}, h('strong', {}, `${K.relationTypes[r[2]]}：${name(r[0] === id ? r[1] : r[0])}`), h('br'), r[3]))) : '目前勾選的關係裡，沒有連到其他門派。', cardLink(id)] };
    });
  }
  for (const { el, r } of links) B.add(el, `${name(r[0])}與${name(r[1])}，${kind(r)}`, () => { light(new Set([r[0], r[1]]), (x) => x === r); return { kicker: kind(r), title: `${name(r[0])}與${name(r[1])}`, body: [r[3], h('div', { class: 'marks' }, cardLink(r[0]), cardLink(r[1]))] }; });
  const ticks = [[-2000, '前 2000'], [-1000, '前 1000'], [-500, '前 500'], [0, '西元元年'], [1000, '1000'], [2000, '2000']];
  const fig = s('svg', { viewBox: `0 0 700 ${bottom}`, class: 'kinship', role: 'group', 'aria-label': '門派關係圖' },
    ticks.map(([y, t]) => [s('line', { class: 'era', x1: eraX(y), x2: eraX(y), y1: 26, y2: bottom }), s('text', { class: 'era-t', x: eraX(y), y: 12 }, t)]),
    M.lanes.map(([t], i) => [s('line', { class: 'lane', x1: 0, x2: 700, y1: tops[i], y2: tops[i] }), s('text', { class: 'lane-t', x: 0, y: tops[i] + 14 }, t)]),
    [...links].sort((a, b) => b.len - a.len).map((l) => l.el), order.map((id) => nodes[id]));
  B.show(order.indexOf('ru'));
  const pick = h('div', { class: 'marks', role: 'group', 'aria-label': '要看哪些關係' }, TIES.map((t) => h('button', { type: 'button', class: `tie-key ${t}`, 'aria-pressed': String(shown.has(t)), onclick: () => { shown.has(t) ? shown.delete(t) : shown.add(t); redraw(t); } }, h('i', { 'aria-hidden': 'true' }), `${K.relationTypes[t]} ${K.relations.filter((r) => r[2] === t).length}`)));
  return h('div', { class: 'kin-map' }, pick, layout([h('div', { class: 'kin-scroll' }, fig), h('p', { class: 'soft gap-s' }, M.note)], B));
}

/** 一條軸兩端：各派站在哪一邊。 */
export function sides(poles, left, right) {
  const names = (list) => list.map((x) => h('span', { title: x.title }, x.school));
  return h('div', { class: 'sides' }, h('div', { class: left.length ? 'has' : '' }, h('strong', {}, poles[0]), h('div', {}, names(left))), h('i', { 'aria-hidden': 'true' }), h('div', { class: right.length ? 'has' : '' }, h('strong', {}, poles[1]), h('div', {}, names(right))));
}
