/** 金星的故事：雲與雲底下、584 天的一輪、八年的五瓣花。星球和星空的畫法在 planets.js。 */
import { h } from './charts.js';
import { RAD, SERIF, beat, canvas, clamp, dice, disc, fbm, globeParts, headOf, heroOf, mapOf, mix3, placeButtons, small, smooth, sourcesOf, sphere, still, tonight } from './planets.js';

const C = { am: '#f3dc9a', pm: '#ee7a4c' }; // 早上、傍晚

/* 電腦畫的雲：越靠兩極越往後拖，像橫倒的 V */
let sky0 = null;
function cloudSkin() {
  if (sky0) return sky0;
  const w = 768, ht = 384, tex = new Uint8ClampedArray(w * ht * 3);
  for (let j = 0; j < ht; j++) for (let i = 0; i < w; i++) {
    const a = i / w * 2 * Math.PI, b = (.5 - (j + .5) / ht) * Math.PI, x = Math.cos(b) * Math.sin(a), y = Math.sin(b), z = Math.cos(b) * Math.cos(a), t = Math.abs(y) * 1.5, c = Math.cos(t), s = Math.sin(t), X = x * c - z * s, Z = x * s + z * c;
    tex.set(mix3([252, 243, 217], [214, 178, 118], smooth(.36, .72, fbm(X * 1.7 + 4, y * 6.5, Z * 1.7, 5)) * .72), (j * w + i) * 3);
  }
  return sky0 = { tex, w, ht };
}

/** 會轉的金星。看到的是雲；按「看雲底下」換成雷達地形。回傳 goTo(i)：轉到第 i 個地方。 */
function venusGlobe(S, parts, clouds, ground, note) {
  const { where, about } = parts, look = { skin: cloudSkin(), next: null, blend: 0, names: 0 }; let want = 0;
  const ball = sphere(parts, { r: .44, pitch: .42, roll: .05, light: (l, z) => (smooth(-.2, .9, l) * .97 + .012) * (.76 + .24 * z), glow: '255,236,190', speed: .0000105, start: .02, places: S.places, left: [2], settle: () => { look.blend = look.names = want; } }, look);
  const press = (to) => { clouds.setAttribute('aria-pressed', String(!to)); ground.setAttribute('aria-pressed', String(!!to)); where.hidden = !to; note.textContent = S.mapNote[to]; };
  async function show(to) {
    want = to;
    if (to && !look.next) { try { look.next = await mapOf('venus-map'); } catch { want = 0; about.textContent = '金星的地圖讀不到。請重新整理再試一次，下面的內容仍然可以看。'; return false; } if (want !== to) return false; }
    press(to); ball.choose(-1); for (const b of where.children) b.setAttribute('aria-pressed', 'false'); about.textContent = to ? '選一個地方，它會轉過去。' : '';
    const from = look.blend; await ball.ease(700, (k) => { look.blend = look.names = from + (to - from) * k; }); if (want === to) { look.blend = look.names = to; ball.draw(); }
    return want === to;
  }
  placeButtons(where, about, S.places, (i) => { ball.choose(i); ball.goTo(S.places[i][0]); }); press(0); about.textContent = '';
  clouds.onclick = () => show(0); ground.onclick = () => show(1);
  return async (i) => { if (await show(1)) where.children[i].click(); };
}

/* 一輪 584 天：左邊從上往下看，右邊是站在地上看到的，下面是各派的長條 */
function cycle(S, K) {
  const L = K.loop, STEP = K.step, F = small() ? 44 : 34, top = h('canvas', { width: 900, height: 900, role: 'img', 'aria-label': '從北邊往下看：地球固定在下面，金星繞著太陽' }), land = h('canvas', { width: 900, height: 560, role: 'img', 'aria-label': '站在地上看：左邊是傍晚的西方，右邊是清晨的東方' }), disc2 = h('canvas', { width: 320, height: 320, role: 'img', 'aria-label': '用望遠鏡看金星的形狀和大小' });
  const day = h('strong', {}), say = h('p', { 'aria-live': 'polite' }), shape = h('p', { class: 'soft' }), range = h('input', { type: 'range', min: 0, max: L.length - 1, value: 0, 'aria-label': '這一輪的第幾天', oninput: () => { stop(); draw(+range.value); } }), play = h('button', { type: 'button', onclick: () => (timer ? stop() : start()) }, '播放這一輪');
  let timer = 0; const stop = () => { clearInterval(timer); timer = 0; play.textContent = '播放這一輪'; }, start = () => { if (+range.value >= L.length - 1) range.value = 0; play.textContent = '停下來'; timer = setInterval(() => { const n = +range.value + 1; if (n >= L.length || !range.isConnected) return stop(); range.value = n; draw(n); }, 70); };
  const MAX = 640, cursor = [], rows = [K.real, ...S.rows].map(([who, note, segs, total]) => { const line = h('i', { class: 'vn-now' }); line.style.left = '0'; cursor.push(line); const bar = h('div', { class: 'vn-bar', role: 'img', 'aria-label': `${who}：早上 ${segs[0]} 天，看不見 ${segs[1]} 天，傍晚 ${segs[2]} 天，看不見 ${segs[3]} 天，共 ${total} 天` }, segs.map((n, i) => { const s = h('span', { class: i === 0 ? 'vn-am' : i === 2 ? 'vn-pm' : 'vn-off' }, n > 30 ? String(n) : ''); s.style.width = `${n / MAX * 100}%`; return s; }), line); return h('div', { class: `vn-row${who === '實際' ? ' vn-real' : ''}` }, h('div', { class: 'vn-who' }, h('b', {}, who), h('span', { class: 'soft' }, who === '實際' ? `${K.place}，${note}` : note)), bar, h('div', { class: 'vn-sum' }, total)); });
  function draw(i) {
    const [date, [le, re], [lv, rv], phase, dist, alt, tag] = L[i], unit = 285, c = 450, cy = 400; let g = top.getContext('2d');
    g.fillStyle = '#050506'; g.fillRect(0, 0, 900, 900); const next = dice(77); for (let k = 0; k < 130; k++) { g.fillStyle = `rgba(220,228,255,${.12 + next() * .35})`; g.fillRect(next() * 900, next() * 900, 2, 2); }
    // 地球永遠放在下面；逆時針轉
    const a = (lv - le - 90) * RAD, V = [c + Math.cos(a) * rv * unit * 1.15, cy - Math.sin(a) * rv * unit * 1.15], E = [c, cy + re * unit * 1.3];
    g.lineWidth = 2; g.strokeStyle = 'rgba(237,235,225,.35)'; g.beginPath(); g.arc(c, cy, .7233 * unit * 1.15, 0, 7); g.stroke();
    const sun = g.createRadialGradient(c, cy, 0, c, cy, 100); sun.addColorStop(0, '#ffd678'); sun.addColorStop(.25, 'rgba(255,190,80,.95)'); sun.addColorStop(.33, 'rgba(255,160,60,.3)'); sun.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = sun; g.fillRect(c - 100, cy - 100, 200, 200);
    g.setLineDash([9, 9]); g.lineWidth = 3; g.strokeStyle = tag === 'am' ? C.am : tag === 'pm' ? C.pm : '#77796f'; g.beginPath(); g.moveTo(...E); g.lineTo(...V); g.stroke(); g.setLineDash([]);
    disc(g, E[0], E[1], 20, '#5fa0e6'); disc(g, V[0], V[1], 15, '#f6e6b8'); g.save(); g.beginPath(); g.arc(V[0], V[1], 15.5, 0, 7); g.clip(); const dx = V[0] - c, dy = V[1] - cy, dl = Math.hypot(dx, dy); g.translate(V[0], V[1]); g.rotate(Math.atan2(dy, dx)); g.fillStyle = 'rgba(5,5,6,.78)'; g.fillRect(0, -20, 30, 40); g.restore();
    g.font = `700 ${F}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5fa0e6'; g.fillText('地球', c, Math.min(870, E[1] + 24 + F * .7)); g.fillStyle = '#f6e6b8'; g.fillText('金星', clamp(V[0] + dx / dl * (30 + F * .9), F * 1.2, 900 - F * 1.2), V[1] + dy / dl * (24 + F * .7)); g.fillStyle = C.pm; g.fillText('傍晚看得到', F * 3, 40); g.fillStyle = C.am; g.fillText('早上看得到', 900 - F * 3, 40);
    // 站在地上看
    g = land.getContext('2d'); const W = 900, H = 560, base = 440; for (const [x, rgb, live] of [[0, '238,122,76', tag === 'pm'], [450, '243,220,154', tag === 'am']]) { const q = g.createLinearGradient(0, 0, 0, base); q.addColorStop(0, '#0a1020'); q.addColorStop(.6, '#1a2338'); q.addColorStop(1, `rgb(${rgb.split(',').map((v) => Math.round(v * (live ? .72 : .36))).join(',')})`); g.fillStyle = q; g.fillRect(x, 0, 450, base); }
    const hill = dice(9); g.fillStyle = '#050606'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 30) { const y = base - 6 - hill() * 24; g.lineTo(x, y); g.lineTo(x + 30, y); } g.lineTo(W, H); g.fill(); g.fillStyle = '#3c3e38'; g.fillRect(449, 0, 2, H);
    const star = (x, ok) => { if (!ok) return; const y = base - 8 - alt * 8.6, q = g.createRadialGradient(x, y, 0, x, y, 70); q.addColorStop(0, 'rgba(255,248,220,.9)'); q.addColorStop(.2, 'rgba(255,240,200,.4)'); q.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = q; g.fillRect(x - 70, y - 70, 140, 140); disc(g, x, y, 9, '#fffdf2'); };
    star(225, tag === 'pm'); star(675, tag === 'am'); g.font = `700 ${F}px ${SERIF}`; g.fillStyle = '#c9c6ba'; g.fillText('傍晚・西方', 225, 502); g.fillText('清晨・東方', 675, 502);
    // 望遠鏡裡的形狀：亮的一側朝向太陽（地平線下）
    g = disc2.getContext('2d'); g.fillStyle = '#050506'; g.fillRect(0, 0, 320, 320); const r = 36 / dist, p = phase / 100; g.save(); g.translate(160, 160); disc(g, 0, 0, r, '#24251f'); g.fillStyle = '#f8ecc9'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.ellipse(0, 0, r, Math.max(.01, r * Math.abs(2 * p - 1)), 0, Math.PI, p > .5 ? 2 * Math.PI : 0, p <= .5); g.fill(); g.restore();
    day.textContent = date; range.setAttribute('aria-valuetext', date);
    say.textContent = tag === 'am' ? `天亮前在東邊，離地平線約 ${Math.round(alt)} 度。` : tag === 'pm' ? `天黑後在西邊，離地平線約 ${Math.round(alt)} 度。` : phase < 50 ? '看不見：它正從地球和太陽中間經過。' : '看不見：它躲在太陽的另一邊。';
    shape.textContent = `望遠鏡裡：亮的部分占 ${phase}%，離地球 ${(dist * 1.496).toFixed(1)} 億公里。`; for (const l of cursor) l.style.left = `${(i * STEP + K.off) / MAX * 100}%`;
  }
  draw(K.today); range.value = K.today;
  return [h('div', { class: 'vn-cycle' }, top, h('div', { class: 'vn-side' }, land, h('div', { class: 'vn-tele' }, disc2, h('div', {}, day, say, shape)))),
    h('div', { class: 'vn-ctl' }, range, h('div', { class: 'marks' }, play, h('button', { type: 'button', onclick: () => { stop(); range.value = K.today; draw(K.today); } }, '回到今天'))),
    h('div', { class: 'vn-key' }, h('span', {}, h('i', { class: 'vn-am' }), '早上看得到'), h('span', {}, h('i', { class: 'vn-pm' }), '傍晚看得到'), h('span', {}, h('i', { class: 'vn-off' }), '看不見')), h('div', { class: 'vn-rows' }, rows)];
}

/* 八年：從地球看，金星走過的路 */
function rose(S, K, play) {
  const c = h('canvas', { width: 1000, height: 1000, class: 'vn-rose', role: 'img', 'aria-label': '從地球看，金星八年走過的路，形狀像五瓣的花' }), g = c.getContext('2d'), P = K.rose, n = P.length / 2, F = small() ? 40 : 28, unit = 262, at = (i) => [500 + P[i * 2] * unit, 500 - P[i * 2 + 1] * unit], text = h('p', { 'aria-live': 'polite' }), btn = h('button', { type: 'button', onclick: () => run() }, '重畫一次'); let id = 0;
  function draw(m) {
    g.fillStyle = '#050506'; g.fillRect(0, 0, 1000, 1000); g.lineWidth = 3; g.lineJoin = 'round';
    for (let i = 1; i < m; i++) { const y = Math.floor((i - 1) * 5 / 584) % 5; g.strokeStyle = ['#f3dc9a', '#ee9a5c', '#d8705a', '#b98bb0', '#8fb0d8'][y]; g.beginPath(); g.moveTo(...at(i - 1)); g.lineTo(...at(i)); g.stroke(); }
    const done = K.meet.filter(([n]) => n <= m); g.font = `700 ${F}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    done.forEach(([d], i) => { const [x, y] = at(d); disc(g, x, y, F * .62, '#edebe1'); g.fillStyle = '#17181a'; g.fillText(String(i + 1), x, y + 1); });
    disc(g, 500, 500, 13, '#5fa0e6'); if (m < n) { const [x, y] = at(m - 1); disc(g, x, y, 13, '#fffdf2'); } text.textContent = m >= n ? '八年後，它回到幾乎一樣的位置，只差 2 度多。' : `第 ${Math.floor(m * 5 / 365.25) + 1} 年`;
  }
  function run() { const me = ++id, t0 = performance.now(); if (still()) return draw(n); requestAnimationFrame(function step(t) { if (me !== id || !c.isConnected) return; const k = clamp((t - t0) / 9000); draw(Math.max(2, Math.round(n * k))); if (k < 1) requestAnimationFrame(step); }); }
  draw(n); if (play) { const watch = new IntersectionObserver((e) => { if (e.at(-1).isIntersecting) { watch.disconnect(); run(); } }, { threshold: .5 }); watch.observe(c); }
  return h('div', { class: 'vn-eight' }, c, h('div', {}, h('p', { class: 'vn-big' }, '5 輪 ＝ 8 年'), h('p', {}, S.eight[0]), h('ol', {}, K.meet.map((x, i) => h('li', {}, h('b', {}, String(i + 1)), x[1]))), text, btn, h('p', { class: 'soft gap-s' }, S.eight[1])));
}

/** 金星的故事。sky 是今晚與這一輪的計算結果；at 是 { places, place, change(i) 換地點重算, back }。 */
export function venusView(S, sky, at) {
  const parts = globeParts(), { where, about } = parts, button = (t) => h('button', { type: 'button', 'aria-pressed': 'false' }, t), clouds = button('看到的雲'), ground = button('看雲底下'), note = h('p', { class: 'soft vn-note' });
  const loop = h('div', {}, cycle(S, sky)), flower = h('div', {}, rose(S, sky, true)), says = (list) => list.map(([who, text]) => h('div', {}, h('h4', {}, who), h('p', {}, text)));
  let goTo; setTimeout(() => { goTo = venusGlobe(S, parts, clouds, ground, note); }); // 先讓畫面出現，再畫星球
  const hero = heroOf(S, 41, '會轉動的金星', parts, h('div', { class: 'pn-go' }, h('div', { class: 'marks vn-switch', role: 'group', 'aria-label': '金星的樣子' }, clouds, ground), where, about, note));
  // 換地點時，這一輪的天數也跟著換
  const change = async (i) => { const next = await at.change(i); loop.replaceChildren(...cycle(S, next)); flower.replaceChildren(rose(S, next, false)); return next; };
  return h('div', { class: 'pn vn' },
    headOf('金星', at.back), hero,
    beat('兩個名字', '早上和傍晚，是同一顆星', h('div', { class: 'pn-three' }, S.names.map(([who, name, text, book]) => h('div', {}, h('h4', {}, who), h('b', { class: 'vn-name' }, name), h('p', {}, text), h('p', { class: 'soft' }, book))))),
    beat('他們數到什麼', '584 天，走完一輪', h('p', {}, '拉動日期，看金星怎麼從早上消失，再從傍晚出現。下面是各派寫的天數，白線是你現在拉到的日子。'), loop, S.rowNote.map((t) => h('p', { class: 'soft gap-s' }, t))),
    beat('再數久一點', '八年，走出一朵五瓣的花', flower, h('p', { class: 'soft gap-s' }, S.eight[2])),
    beat('他們相信什麼', '有人看見戰爭，有人看見愛', h('div', { class: 'vn-two' }, h('div', { class: 'vn-war' }, h('p', { class: 'vn-word' }, '戰爭'), says(S.war)), h('div', { class: 'vn-love' }, h('p', { class: 'vn-word' }, '愛與生養'), says(S.love))),
      h('div', { class: 'vn-both' }, h('div', { class: 'soft' }, S.both[0]), h('p', { class: 'vn-word' }, S.both[1]), h('p', {}, S.both[2]), h('p', {}, S.both[3]), h('button', { type: 'button', onclick: () => { hero.scrollIntoView({ block: 'start' }); goTo?.(0); } }, '在金星上找到她')),
      h('p', { class: 'soft gap-s' }, S.bothNote)),
    beat('現在知道的', '它最亮，因為包著一層雲', S.known.map((t) => h('p', {}, t))),
    tonight(sky, { ...at, change }),
    beat('想一想', null, h('p', { class: 'pn-ask' }, S.ask)),
    sourcesOf(S),
    h('button', { class: 'main gap', onclick: at.back }, '回到學習'));
}
