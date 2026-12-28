/** 地球與七天的名字：順序要站在地球上才排得出來。會轉的球和版面共用 planets.js。 */
import { h } from './charts.js';
import { SERIF, beat, canvas, dice, disc, globeParts, headOf, heroOf, mapOf, mix, placeButtons, small, smooth, sourcesOf, sphere, still, tonight } from './planets.js';

const RED = '#ff6f66', INK = '#edebe1', SOFT = '#aeaea4', WEEK = '日月火水木金土';
const OLD = '土木火日金水月', HUES = { 土: '#f3dc9a', 木: '#f0ab72', 火: '#ee6a4c', 日: '#ffc24d', 金: '#fff0c0', 水: '#a9c4d8', 月: '#d9d6cc' };
const press = (list, i) => list.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
const marks = (label, names, go) => { const list = names.map((t, i) => h('button', { type: 'button', onclick: () => { press(list, i); go(i); } }, t)); return Object.assign(h('div', { class: 'marks', role: 'group', 'aria-label': label }, list), { set: (i) => press(list, i) }); };
const wide = (w, ht, label) => Object.assign(canvas(w, ht), { className: 'ea-wide', ariaLabel: label, role: 'img' });
const three = (rows) => h('div', { class: 'pn-three' }, rows.map(([a, b, x, y]) => h('div', {}, h('h4', {}, a), h('b', { class: 'vn-name' }, b), h('p', {}, x), y && h('p', { class: 'soft' }, y))));

/* ---- 開頭：會轉的地球 ---- */
async function globe(D, parts) {
  const skin = await mapOf('earth-map');
  // 邊緣一圈藍色的空氣
  const after = () => { const g = parts.stage.getContext('2d'), N = parts.stage.width, R = N * .44, c = N / 2, a = g.createRadialGradient(c, c, R * .8, c, c, R); a.addColorStop(0, 'rgba(90,160,255,0)'); a.addColorStop(1, 'rgba(120,185,255,.5)'); g.save(); g.globalCompositeOperation = 'source-atop'; g.beginPath(); g.arc(c, c, R, 0, 7); g.fillStyle = a; g.fill(); g.restore(); };
  const ball = sphere(parts, { r: .44, pitch: .45, roll: -.2, light: (l, z) => (smooth(-.16, .9, l) * 1.5 + .05) * (.8 + .2 * z), haze: 0, glow: '95,165,255', speed: -.0000107, start: 72 / 360, places: D.places, left: [0, 3], after }, { skin, names: 1 });
  placeButtons(parts.where, parts.about, D.places, (i) => { ball.choose(i); ball.goTo(D.places[i][0]); });
}

/* ---- 星期輪盤 ---- */
function wheel(D) {
  const N = 760, C = N / 2, c = canvas(N, N), g = c.getContext('2d'), box = h('div', { class: 'ea-dial' }, c); c.setAttribute('role', 'img');
  const at = (i) => { const r = C * (.87 - i * .097), a = (i / 7 - .25) * 2 * Math.PI; return [C + r * Math.cos(a), C + r * Math.sin(a), r]; };
  let order = OLD, days = [], hour = 0, now = 3, trip = 0, held = null, spots = {}; // now：正在當值的位置；held：等著對調的那顆
  const count = h('p', { class: 'ea-hour', 'aria-hidden': 'true' }), say = h('p', { class: 'ea-say', 'aria-live': 'polite' });
  const slots = [...WEEK].map((w) => ({ got: h('i', {}), w })), row = h('div', { class: 'ea-week' }, h('div', { class: 'ea-key' }, h('span', {}, '數出來的'), h('span', {}, '現在的星期')), slots.map((s) => h('div', {}, s.got, h('span', {}, s.w))));
  const stars = [...OLD].map((w) => h('button', { type: 'button', class: 'ea-star', onclick: () => swap(w) }, w)); box.append(...stars);
  const place = () => { stars.forEach((b) => { const [x, y] = spots[b.textContent]; b.style.left = `${x / N * 100}%`; b.style.top = `${y / N * 100}%`; b.style.background = HUES[b.textContent]; b.setAttribute('aria-label', `${b.textContent}，由外往裡第 ${order.indexOf(b.textContent) + 1} 圈`); b.classList.toggle('held', held === b.textContent); b.classList.toggle('now', order[now] === b.textContent); }); };
  function draw() {
    g.fillStyle = '#050506'; g.fillRect(0, 0, N, N); g.lineWidth = 2;
    for (let i = 0; i < 7; i++) { g.strokeStyle = 'rgba(237,235,225,.2)'; g.beginPath(); g.arc(C, C, at(i)[2], 0, 7); g.stroke(); }
    // 每天第一個小時的連線
    if (days.length > 1) { g.strokeStyle = 'rgba(255,111,102,.75)'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); days.forEach((w, i) => g[i ? 'lineTo' : 'moveTo'](...spots[w])); if (days.length === 7) g.closePath(); g.stroke(); }
    const e = g.createRadialGradient(C - 14, C - 16, 4, C, C, 46); e.addColorStop(0, '#9fd0ff'); e.addColorStop(.55, '#3f7fc4'); e.addColorStop(1, '#14335c'); disc(g, C, C, 44, e);
    g.fillStyle = '#fff'; g.font = `900 30px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('地球', C, C + 2);
    const [x, y] = spots[order[now]]; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 46, 0, 7); g.stroke();
    c.setAttribute('aria-label', `地球在中間，由外往裡是${[...order].join('、')}`); place();
  }
  const show = () => { slots.forEach((s, i) => { const w = days[i]; s.got.textContent = w ?? ''; s.got.style.background = w ? HUES[w] : ''; s.got.parentNode.className = w ? w === s.w ? 'ok' : 'no' : ''; }); count.textContent = days.length ? `第 ${days.length} 天，第 ${hour + 1} 個小時` : ''; draw(); };
  function reset(text) { trip++; days = []; hour = 0; now = order.indexOf('日'); held = null; say.textContent = text ?? '從太陽當值的那個小時開始數。'; show(); }
  /** 換排法：每顆星滑到新的位置。 */
  function setOrder(next, text) {
    const from = { ...spots }; order = next; reset(text); const id = trip, t0 = performance.now(), T = still() ? 1 : 700;
    requestAnimationFrame(function f(t) { if (id !== trip && days.length) for (const w of order) spots[w] = at(order.indexOf(w)); else { const k = smooth(0, 1, (t - t0) / T); for (const w of order) { const p = at(order.indexOf(w)); spots[w] = [mix(from[w][0], p[0], k), mix(from[w][1], p[1], k)]; } if (k < 1) requestAnimationFrame(f); } draw(); });
  }
  function swap(w) {
    if (held === null) { held = w; trip++; say.textContent = `選了${w}。再點一顆，兩顆就會對調。`; return draw(); }
    if (held === w) { held = null; say.textContent = '取消對調。'; return draw(); }
    const a = held; kind.set(-1); setOrder([...order].map((x) => x === a ? w : x === w ? a : x).join(''), `${a}和${w}對調了，再數一次看看。`);
  }
  const done = () => { const got = days.join(''); say.replaceChildren(...got === WEEK ? [h('b', {}, '和現在的星期一樣。'), '紅線是每天第一個小時的位置，每次都跳三格。'] : [h('b', {}, `變成${got}，對不上。`), '可以換回古人的順序再數一次。']); };
  /** 一個小時一個小時往前數，直到第 until 天的第一個小時。 */
  function run(until) {
    if (days.length >= 7) reset(); held = null; const id = ++trip, t0 = performance.now(), each = still() ? 0 : until - days.length > 1 ? 36 : 75; let step = 0; const all = (until - Math.max(days.length, 1)) * 24;
    if (!days.length) days.push(order[now]); say.textContent = '每小時往裡一圈，數到最裡面，再回到最外面。'; show();
    requestAnimationFrame(function f(t) { if (id !== trip || !c.isConnected) return; const to = each ? Math.min(all, Math.floor((t - t0) / each)) : all; while (step < to) { step++; now = (now + 1) % 7; hour = (hour + 1) % 24; if (!hour) days.push(order[now]); } show(); if (step < all) requestAnimationFrame(f); else if (days.length === 7) done(); else say.textContent = `數完 24 個小時，隔天的第一個小時輪到${order[now]}。`; });
  }
  const kind = marks('天上的順序', ['古人的順序', '水星和金星對調', '太陽和月亮放到最裡面'], (i) => setOrder([OLD, '土木火日水金月', '土木火金水日月'][i], i ? '順序換了，再數一次看看。' : undefined));
  for (const w of OLD) spots[w] = at(OLD.indexOf(w)); kind.set(0); reset();
  return h('div', { class: 'ea-wheel' }, box, h('div', {}, h('h4', {}, '天上的順序'), kind, h('p', { class: 'soft' }, '也可以在圖上點兩顆星，讓它們對調。'),
    h('div', { class: 'marks ea-run' }, h('button', { type: 'button', class: 'main', onclick: () => run(7) }, '數完七天'), h('button', { type: 'button', onclick: () => run(days.length >= 7 ? 2 : Math.max(days.length, 1) + 1) }, '只數一天'), h('button', { type: 'button', onclick: () => reset() }, '重來')), count, row, say));
}

/* ---- 傳過來的 ---- */
const nameTable = (D, today) => h('table', { class: 'pn-path ea-names' }, h('thead', {}, h('tr', {}, ['', '現在', '唐代的胡語', '拉丁文', '英文'].map((t) => t ? h('th', { scope: 'col' }, t) : h('td', {})))),
  h('tbody', {}, D.names.map(([w, now, hu, la, en], i) => h('tr', { class: i === today ? 'me' : null }, h('th', { scope: 'row' }, Object.assign(h('i', {}, w), { style: `background:${HUES[w]}` })), h('td', {}, now, i === today && h('small', {}, '今天')), h('td', { class: 'ea-hu' }, hu), h('td', { lang: 'la' }, la), h('td', { lang: 'en' }, en)))));
const hourStrip = (D) => h('div', { class: 'ea-hours', role: 'img', 'aria-label': '從日落算起的 24 小時：夜裡第一個小時是水，早上第一個小時是日' }, [0, 1].map((n) => h('div', { class: n ? 'day' : 'night' }, h('span', {}, n ? '白天' : '夜裡'), h('div', {}, [...D.hours.slice(n * 12, n * 12 + 12)].map((w, i) => h('i', { class: i ? null : 'me' }, w))))));
const lodges = (D, star) => h('table', { class: 'ea-lodge' }, h('thead', {}, h('tr', {}, [...'日一二三四五六'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, D.lodges.map((r) => h('tr', {}, [...r].map((w, i) => h('td', { class: w === star ? 'me' : i ? null : 'sun' }, w))))));
const cycles = (D) => h('div', { class: 'ea-cyc' }, D.cycles.map(([who, n, t]) => h('div', { class: n === 7 ? 'me' : null }, h('b', {}, who), h('span', { class: 'ea-dots', 'aria-hidden': 'true' }, Array.from({ length: n }, () => h('i', {}))), h('strong', {}, String(n)), h('p', {}, t))));

/* ---- 地的形狀 ---- */
function shapeIcon(kind) {
  const W = 480, H = 320, c = canvas(W, H), g = c.getContext('2d'), x = W / 2, sky = '#8fb0d8', land = '#c9a56a'; c.setAttribute('aria-hidden', 'true'); g.fillStyle = '#050506'; g.fillRect(0, 0, W, H); g.lineWidth = 5; g.lineCap = 'round';
  const star = (a, r, cx = x, cy = 160) => disc(g, cx + r * Math.cos(a), cy + r * Math.sin(a), 4, INK);
  if (kind === 'gai') { g.strokeStyle = sky; g.beginPath(); g.moveTo(50, 190); g.quadraticCurveTo(x, -50, W - 50, 190); g.stroke(); for (let i = 1; i < 8; i++) { const t = i / 8; disc(g, (1 - t) ** 2 * 50 + 2 * t * (1 - t) * x + t * t * (W - 50), (1 - t) ** 2 * 190 - 100 * t * (1 - t) + t * t * 190 + 14, 4, INK); } g.fillStyle = land; g.beginPath(); g.moveTo(80, 282); g.quadraticCurveTo(x, 150, W - 80, 282); g.closePath(); g.fill(); }
  if (kind === 'egg') { g.save(); g.beginPath(); g.ellipse(x, 160, 176, 132, 0, 0, 7); g.clip(); g.fillStyle = 'rgba(70,120,180,.5)'; g.fillRect(0, 168, W, H); g.restore(); g.strokeStyle = sky; g.beginPath(); g.ellipse(x, 160, 176, 132, 0, 0, 7); g.stroke(); disc(g, x, 164, 54, '#e9b84c'); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; disc(g, x + 156 * Math.cos(a), 160 + 113 * Math.sin(a), 4, INK); } }
  if (kind === 'ball') { const e = g.createRadialGradient(x - 40, 120, 10, x, 160, 110); e.addColorStop(0, '#a9d3ff'); e.addColorStop(.6, '#3f7fc4'); e.addColorStop(1, '#14335c'); disc(g, x, 160, 96, e); g.fillStyle = '#5f9a57'; for (const [u, v, a, b] of [[-34, -26, 34, 22], [30, 18, 28, 36], [-20, 48, 18, 12]]) { g.beginPath(); g.ellipse(x + u, 160 + v, a, b, .5, 0, 7); g.fill(); }
    // 四面八方都長著樹，樹根都朝著地心
    for (let i = 0; i < 9; i++) { g.save(); g.translate(x, 160); g.rotate(i / 9 * 2 * Math.PI); g.fillStyle = land; g.fillRect(-3, -108, 6, 14); g.fillStyle = '#7fb56f'; g.beginPath(); g.moveTo(-15, -106); g.lineTo(15, -106); g.lineTo(0, -142); g.fill(); g.restore(); } }
  if (kind === 'four') { const p = [[x, 60], [W - 50, 160], [x, 260], [50, 160]]; g.fillStyle = land; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); g.fill(); g.setLineDash([14, 10]); g.strokeStyle = INK; g.stroke(); g.setLineDash([]); p.forEach((q) => disc(g, ...q, 13, RED)); }
  return c;
}
function corner(D) {
  const N = 480, c = canvas(N, N), g = c.getContext('2d'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', '圓形蓋在一樣寬的正方形上，四個角露在外面'); g.fillStyle = '#050506'; g.fillRect(0, 0, N, N); g.fillStyle = RED; g.fillRect(60, 60, 360, 360); disc(g, 240, 240, 180, '#20304a'); g.strokeStyle = '#8fb0d8'; g.lineWidth = 5; g.beginPath(); g.arc(240, 240, 180, 0, 7); g.stroke();
  const n = dice(5); for (let i = 0; i < 60; i++) { const a = n() * 7, r = Math.sqrt(n()) * 165; disc(g, 240 + r * Math.cos(a), 240 + r * Math.sin(a), 1.5 + n() * 2, INK); }
  return h('div', { class: 'ea-corner' }, c, h('div', {}, h('blockquote', {}, D.corner), h('p', {}, D.cornerText), h('p', { class: 'soft' }, D.cornerSrc)));
}

/* ---- 同一艘船 ---- */
function boat(D) {
  const S = small(), W = S ? 820 : 1240, H = S ? 640 : 540, c = wide(W, H, '從船艙的窗戶往外看'), g = c.getContext('2d'), title = h('h3', {}), text = h('p', {}), vw = S ? 560 : 640, vh = S ? 330 : 300, vx = (W - vw) / 2, vy = S ? 70 : 56, n = dice(23);
  const stars = Array.from({ length: 90 }, () => [n(), n() * .92, .8 + n() ** 4 * 3]), trees = Array.from({ length: 16 }, (_, i) => [(i + n() * .7) / 16, 26 + n() * 46]), hill = (p, f, a) => Math.sin(p * f * 2 * Math.PI) * a + Math.sin(p * f * 4 * Math.PI + 2) * a * .4;
  let mode = 0, shut = 0, want = 0, x = 0, last = 0, seen = true, moving = !still();
  function view() {
    g.save(); g.beginPath(); g.rect(vx, vy, vw, vh); g.clip(); const base = vy + vh * .66;
    if (mode === 0) {
      const s = g.createLinearGradient(0, vy, 0, vy + vh); s.addColorStop(0, '#3b5f8c'); s.addColorStop(.66, '#e8b98a'); g.fillStyle = s; g.fillRect(vx, vy, vw, vh);
      const range = (speed, col, up, amp, f) => { g.fillStyle = col; g.beginPath(); g.moveTo(vx, base); for (let i = 0; i <= 80; i++) { const p = i / 80 - x * speed; g.lineTo(vx + i / 80 * vw, base - up - hill(p, f, amp)); } g.lineTo(vx + vw, base); g.fill(); }; range(.25, '#6d7f92', 40, 14, 1); range(.5, '#46624f', 16, 8, 2);
      const span = vw * 1.4; for (const [p, t] of trees) { const u = vx - vw * .2 + (((p + x) % 1) + 1) % 1 * span; g.fillStyle = '#1f3325'; g.fillRect(u - 3, base - t * .6, 6, t * .6 + 4); g.beginPath(); g.ellipse(u, base - t, t * .36, t * .56, 0, 0, 7); g.fill(); }
      g.fillStyle = '#2f5a76'; g.fillRect(vx, base, vw, vh); g.strokeStyle = 'rgba(230,240,250,.35)'; g.lineWidth = 2; for (let i = 0; i < 22; i++) { const y = base + 10 + (i % 7) * vh * .05, u = vx + ((((i * .137 + x * (1 + (i % 7) * .22)) % 1) + 1) % 1) * (vw + 80) - 80; g.beginPath(); g.moveTo(u, y); g.lineTo(u + 26 + (i % 7) * 7, y); g.stroke(); }
    } else {
      const s = g.createLinearGradient(0, vy, 0, vy + vh); s.addColorStop(0, '#060a18'); s.addColorStop(1, '#1b2a4a'); g.fillStyle = s; g.fillRect(vx, vy, vw, vh);
      for (const [p, q, r] of stars) { const u = (((p + x * .45) % 1) + 1) % 1; disc(g, vx + u * vw, vy + q * vh + (u - .5) ** 2 * vh * .3, r, `rgba(240,240,255,${.45 + r * .15})`); }
      g.fillStyle = '#050608'; g.beginPath(); g.moveTo(vx, vy + vh); for (let i = 0; i <= 80; i++) g.lineTo(vx + i / 80 * vw, vy + vh * .9 - hill(i / 80, 1, 12)); g.lineTo(vx + vw, vy + vh); g.fill();
      g.fillStyle = SOFT; g.font = `700 ${S ? 30 : 20}px ${SERIF}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('東', vx + 16, vy + vh - 18); g.textAlign = 'right'; g.fillText('西', vx + vw - 16, vy + vh - 18); g.textAlign = 'center'; g.fillText('南', vx + vw / 2, vy + vh - 18);
    }
    // 兩扇窗板
    if (shut > 0) for (const k of [0, 1]) { const w = vw / 2 * shut, a = k ? vx + vw - w : vx; g.fillStyle = '#5b4029'; g.fillRect(a, vy, w, vh); g.strokeStyle = '#38261a'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { const u = k ? vx + vw - w + i * vw / 10 : vx + w - i * vw / 10; g.beginPath(); g.moveTo(u, vy); g.lineTo(u, vy + vh); g.stroke(); } }
    g.restore();
  }
  function draw() {
    g.fillStyle = '#2a1d14'; g.fillRect(0, 0, W, H); g.strokeStyle = '#1b120c'; g.lineWidth = 4; for (let y = 0; y < H; y += H / 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    view(); g.strokeStyle = '#8a6238'; g.lineWidth = 18; g.strokeRect(vx - 9, vy - 9, vw + 18, vh + 18);
    // 桌子、杯子和坐著的人，一直都不動
    const ty = vy + vh + (S ? 118 : 92), px = vx + vw * .2; g.fillStyle = '#7b5530'; g.fillRect(vx + vw * .42, ty, vw * .5, 16); g.fillStyle = '#5b3e23'; g.fillRect(vx + vw * .47, ty + 16, 16, H); g.fillRect(vx + vw * .84, ty + 16, 16, H);
    const cx = vx + vw * .66; g.fillStyle = '#d9d3c2'; g.beginPath(); g.moveTo(cx - 26, ty - 44); g.lineTo(cx + 26, ty - 44); g.lineTo(cx + 19, ty); g.lineTo(cx - 19, ty); g.fill(); g.fillStyle = '#6fa8cf'; g.beginPath(); g.ellipse(cx, ty - 44, 26, 6, 0, 0, 7); g.fill();
    g.fillStyle = '#0c0907'; disc(g, px, ty - 92, 38, '#0c0907'); g.beginPath(); g.moveTo(px - 84, H); g.quadraticCurveTo(px - 74, ty - 52, px, ty - 52); g.quadraticCurveTo(px + 74, ty - 52, px + 84, H); g.fill();
  }
  const tell = () => { const [a, b] = D.ship[mode * 2 + want]; title.textContent = a; text.textContent = b; };
  const where = marks('你在哪裡', ['坐在船上', '站在地球上'], (i) => { mode = i; tell(); draw(); }), pane = marks('窗戶', ['打開窗', '關上窗'], (i) => { want = i; tell(); if (!moving) { shut = i; draw(); } }), stop = h('button', { type: 'button', onclick: () => { moving = !moving; stop.textContent = moving ? '停下來' : '動起來'; } }, moving ? '停下來' : '動起來');
  where.set(0); pane.set(0); tell(); draw(); const watch = new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; }); watch.observe(c); let born = false;
  requestAnimationFrame(function tick(t) { if (c.isConnected) born = true; else if (born) return watch.disconnect(); const dt = Math.min(60, t - last); if (seen && dt >= 30) { last = t; if (moving || shut !== want) { if (moving) x += dt * .00006; shut = want ? Math.min(1, shut + dt / 500) : Math.max(0, shut - dt / 500); draw(); } } requestAnimationFrame(tick); });
  return [h('div', { class: 'ea-tabs' }, where, pane, h('div', { class: 'marks' }, stop)), c, h('div', { class: 'ea-tell', 'aria-live': 'polite' }, title, text)];
}

/** 地球的故事。sky 是今天的計算結果；at 是 { places, place, change(i) 換地點重算, back }。 */
export function earthView(D, sky, at) {
  const week = h('div', {}), lodge = h('div', {});
  /** 標出選的地點今天是星期幾、輪到哪一宿。 */
  const mark = ({ today: T }) => { week.replaceChildren(nameTable(D, T.week)); lodge.replaceChildren(lodges(D, T.lodge), h('p', { class: 'gap-s' }, D.lodgeText, `今天是${T.lodge}宿。`)); }; mark(sky);
  const parts = globeParts(); parts.about.textContent = '拖動地球，或照順序點一個地方。';
  setTimeout(() => globe(D, parts).catch(() => { parts.about.textContent = '地球的圖讀不到，下面的內容仍然可以看。'; }));
  return h('div', { class: 'pn vn ea' }, headOf('地球', at.back),
    heroOf(D, 57, '會轉動的地球，表面是真實的全圖', parts, h('div', { class: 'pn-go' }, parts.where, parts.about, h('p', { class: 'soft ea-map' }, D.mapNote))),
    beat('順序怎麼來', '地球在中間，數 24 小時', h('p', {}, D.how), wheel(D), h('p', { class: 'soft' }, D.wheelNote), h('p', { class: 'gap-s' }, D.why), h('p', { class: 'soft' }, D.whyNote), h('h3', { class: 'ea-sub' }, '三個人寫過這個算法'), three(D.voices)),
    beat('傳過來的', '忘了星期幾，就去問外國人', h('blockquote', { class: 'ea-sutra' }, D.sutra), h('p', {}, D.sutraNote), week, h('p', { class: 'soft gap-s' }, D.namesNote), h('p', { class: 'ea-both' }, D.learned),
      h('h3', { class: 'ea-sub' }, '同一天，兩個名字'), hourStrip(D), h('p', { class: 'gap-s' }, D.twoNames),
      h('div', { class: 'ea-pair' }, h('div', {}, h('h3', { class: 'ea-sub' }, '二十八宿也跟著七天走'), lodge), h('div', {}, h('h3', { class: 'ea-sub' }, '不是每個地方都是七天'), cycles(D), h('p', { class: 'soft gap-s' }, D.cycleNote)))),
    beat('地的形狀', '圓的天，蓋不住四個角', corner(D), h('div', { class: 'ea-four ea-shapes' }, D.shapes.map(([k, name, t, src]) => h('div', {}, shapeIcon(k), h('h4', {}, name), h('p', {}, t), h('p', { class: 'soft' }, src)))), h('p', { class: 'gap-s' }, D.shapeNote)),
    beat('誰在動', '同一艘船', boat(D), h('div', { class: 'ea-four' }, D.boats.map(([who, q, t, src]) => h('div', {}, h('h4', {}, who), h('p', { class: 'ea-q' }, q), h('p', {}, t), h('p', { class: 'soft' }, src)))), h('p', { class: 'gap-s' }, D.boatNote), h('h3', { class: 'ea-sub' }, '多數人不相信'), three(D.against)),
    beat('各派的盤裡', '地球在哪裡', h('table', { class: 'pn-path ea-chart' }, h('tbody', {}, D.charts.map(([a, b, t]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', { class: 'all' }, b), h('td', {}, t))))), h('p', { class: 'gap-s' }, D.chartEnd), h('p', { class: 'soft' }, D.chartNote)),
    tonight(sky, { ...at, change: async (i) => { const K = await at.change(i); mark(K); return K; } }, (K) => h('div', {}, K.star && [h('h4', {}, `${K.star}在${K.place}升起的時間`), h('table', { class: 'ea-rise' }, h('tbody', {}, K.rises.map(([a, b, note], i) => h('tr', { class: i ? null : 'me' }, h('th', { scope: 'row' }, a), h('td', {}, b, note && `，${note}`)))))], h('p', { class: 'gap-s' }, `在${K.place}，地球自轉帶著你走的速度，是每小時約 ${K.speed.toLocaleString()} 公里。`), h('div', { class: 'vn-two ea-more' }, K.more.map(([a, b]) => h('div', {}, h('h4', {}, a), h('p', {}, b)))))),
    beat('想一想', null, h('p', { class: 'pn-ask' }, D.ask)),
    sourcesOf(D, '日期、星期和升起的時間由程式計算。地球全圖：NASA Blue Marble。'),
    h('button', { class: 'main gap', onclick: at.back }, '回到學習'));
}
