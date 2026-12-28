/** 木星與土星的故事：天上的兩根指針。星球和星空的畫法在 planets.js。 */
import { h } from './charts.js';
import { LIGHT, RAD, SERIF, beat, canvas, clamp, dice, disc, dustOf, fbm, globeParts, headOf, mapOf, mix, mix3, phrases, small, smooth, sourcesOf, sphere, still, tonight } from './planets.js';

const TAN = '#ee9a5c', GOLD = '#f3dc9a', INK = '#edebe1';

/* 木星的全圖用「從中心量的緯度」，木星是扁的，所以每一列要換算 */
const FLAT = .935; // 木星高和寬的比例
let jove0 = null;
async function joveSkin() {
  if (jove0) return jove0;
  const { img, tex: from, w, ht } = await mapOf('jupiter-map'), tex = new Uint8ClampedArray(from.length);
  for (let y = 0; y < ht; y++) {
    const la = Math.atan(FLAT * Math.tan((90 - (y + .5) * 180 / ht) * RAD)) / RAD, f = clamp((90 - la) / 180 * ht - .5, 0, ht - 1), r0 = Math.floor(f), r1 = Math.min(ht - 1, r0 + 1), k = f - r0;
    for (let c = 0; c < w * 3; c++) tex[y * w * 3 + c] = mix(from[r0 * w * 3 + c], from[r1 * w * 3 + c], k);
  }
  return jove0 = { img, tex, w, ht };
}
let paper = null;
function saturnSkin() {
  if (paper) return paper;
  const w = 512, ht = 256, tex = new Uint8ClampedArray(w * ht * 3);
  for (let j = 0; j < ht; j++) { const la = 90 - (j + .5) * 180 / ht; for (let i = 0; i < w; i++) { const a = i / w * 2 * Math.PI, r = Math.cos(la * RAD), n = fbm(r * Math.sin(a) * 2, la * .12, r * Math.cos(a) * 2, 3) - .5, s = Math.sin(la * .21 + n * 1.2) * .5 + .5, t = Math.sin(la * .62 + n) * .5 + .5, c = mix3(mix3([236, 214, 164], [204, 170, 114], s * .75), [248, 234, 198], t * .22 + (Math.abs(la) < 6 ? .3 : 0)), d = 1 - smooth(55, 88, Math.abs(la)) * .3; tex.set(c.map((v) => v * d), (j * w + i) * 3); } }
  return paper = { tex, w, ht };
}
/* 土星環：離中心多遠（以土星半徑為單位）→ 遮住多少、多亮 */
function ringAt(r) {
  const n = fbm(r * 34, 3, 7, 4) - .5, m = fbm(r * 9, 8, 2, 3) - .5, on = (a, b, w = .012) => smooth(a - w, a + w, r) * (1 - smooth(b - w, b + w, r));
  const C = on(1.24, 1.53, .03), B = on(1.53, 1.95), A = on(2.025, 2.27) * (1 - on(2.208, 2.22, .004) * .85);
  return [clamp(C * (.2 + n * .25) + B * (.93 + n * .3) + on(1.95, 2.025) * .1 + A * (.72 + n * .2)), C * .55 + B * (.92 + n * .7 + m * .5) + A * (.74 + n * .3) + on(1.95, 2.025) * .3];
}
const PITCH = .36, ROLL = .3;
/* 光環分前後兩半，加上互相的影子；只算一次 */
function ringLayers(N, R) {
  const cp = Math.cos(PITCH), sp = Math.sin(PITCH), cr = Math.cos(ROLL), sr = Math.sin(ROLL), [lx, ly, lz] = LIGHT, layer = () => { const c = canvas(N, N), g = c.getContext('2d'); return { c, g, im: g.createImageData(N, N) }; }, back = layer(), front = layer(), shade = layer(), LY = (ly * cr - lx * sr) * cp + lz * sp;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5 - N / 2) / R, y = (N / 2 - j - .5) / R, X = x * cr + y * sr, v = y * cr - x * sr, k = (j * N + i) * 4, r = Math.hypot(X, v / sp);
    if (r > 1.2 && r < 2.3) { const [o, b] = ringAt(r), z = -v * cp / sp, t = x * lx + y * ly + z * lz, far = Math.hypot(x - t * lx, y - t * ly, z - t * lz), dark = t < 0 ? smooth(1.0, .95, far) : 0, s = b * (1 - dark * .93), im = (z > 0 ? front : back).im.data; im[k] = 232 * s; im[k + 1] = 210 * s; im[k + 2] = 168 * s; im[k + 3] = 255 * o; }
    // 光環落在土星上的影子
    const d = x * x + (v / .91) ** 2 + X * X - x * x, e = X * X + (v / .91) ** 2; if (e < 1) { const w = v / .91, z = Math.sqrt(1 - e), Y = w * cp + z * sp, s = -Y / LY; if (s > 0) { const px = x + s * lx, py = (w * cr + X * sr) + s * ly, pz = z + s * lz, q = Math.hypot(px, py, pz); if (q > 1.2 && q < 2.3) shade.im.data[k + 3] = 205 * ringAt(q)[0]; } }
  }
  for (const l of [back, front, shade]) l.g.putImageData(l.im, 0, 0); return { back: back.c, front: front.c, shade: shade.c };
}
async function globes(S, jove, saturn, map) {
  const light = (l, z) => (smooth(-.1, .95, l) * 1.08 + .012) * (.62 + .38 * z), flat = (p, k, roll) => { const c = canvas(1, 1); return (paint) => { const s = p.stage, g = s.getContext('2d'), N = s.width; if (c.width !== N) c.width = c.height = N; const q = c.getContext('2d'); q.clearRect(0, 0, N, N); q.drawImage(s, 0, 0); g.clearRect(0, 0, N, N); paint(g, N, () => { g.save(); g.translate(N / 2, N / 2); g.rotate(-roll); g.scale(1, k); g.rotate(roll); g.drawImage(c, -N / 2, -N / 2); g.restore(); }); }; };
  const j = flat(jove, FLAT, .054), s = flat(saturn, .91, ROLL); let rings;
  const b = sphere(saturn, { r: .208, pitch: PITCH, roll: ROLL, light, glow: '255,232,180', speed: -.000015, start: 0, places: [], after: () => s((g, N, ball) => { rings ??= ringLayers(N, N * .208); g.drawImage(rings.back, 0, 0); ball(); g.drawImage(rings.shade, 0, 0); g.drawImage(rings.front, 0, 0); }) }, { skin: saturnSkin(), names: 0 });
  const skin = await joveSkin(), red = S.places[0][0], pg = map.getContext('2d'), wide = canvas(1024, 512), veil = canvas(128, 64), vg = veil.getContext('2d'), vi = vg.createImageData(128, 64); wide.getContext('2d').drawImage(skin.img, 0, 0, 1024, 512);
  const after = (spot) => {
    j((g, N, ball) => ball());
    for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) vi.data[(y * 128 + x) * 4 + 3] = 165 * (1 - smooth(-.03, .1, spot((x + .5) * 360 / 128 - 180, 90 - (y + .5) * 180 / 64)[2]));
    vg.putImageData(vi, 0, 0); pg.drawImage(wide, 0, 0); pg.drawImage(veil, 0, 0, 1024, 512);
  };
  const a = sphere(jove, { r: .452, pitch: .05, roll: .054, light, glow: '225,222,214', speed: -.000016, start: red / 360 + .04, places: [], after }, { skin, names: 0 });
  return [a, b];
}

function numbers(S) {
  const MAX = 32, { real, rows } = S;
  const bar = (v, c) => { const b = h('div', { class: `gi-bar ${c}` }, h('span', {}, String(v))); b.style.width = `${v / MAX * 100}%`; return b; };
  return h('div', { class: 'gi-rows' }, h('div', { class: 'gi-row gi-real' }, h('div', { class: 'vn-who' }, h('b', {}, '實際'), h('span', { class: 'soft' }, '年')), h('div', { class: 'gi-bars' }, bar(real[0], 'jo'), bar(real[1], 'sa'))),
    rows.map(([who, note, a, b]) => h('div', { class: 'gi-row' }, h('div', { class: 'vn-who' }, h('b', {}, who), h('span', { class: 'soft' }, note)), h('div', { class: 'gi-bars' }, bar(a, 'jo'), bar(b, 'sa'), real.map((v) => { const l = h('i', { 'aria-hidden': 'true' }); l.style.left = `${v / MAX * 100}%`; return l; })))));
}

/* 兩根指針：從出生那天起，每個月一格 */
function hands(S, K) {
  const T = S.turns, N = K.jupiter.path.length - 1, YEARS = N / 12, born = Date.UTC(K.born[0], K.born[1] - 1, K.born[2]), F = small() ? 40 : 30, c = h('canvas', { width: 900, height: 900, role: 'img', 'aria-label': '地球在中間，木星和土星像兩根指針繞著它轉' }), g = c.getContext('2d');
  const age = h('p', { class: 'gi-age' }), when = h('p', { class: 'soft' }), jl = h('p', {}), sl = h('p', {}), note = h('div', { class: 'gi-note', 'aria-live': 'polite' }), cur = h('i', { class: 'gi-cur' });
  const range = h('input', { type: 'range', min: 0, max: N, value: K.now, 'aria-label': '年齡', oninput: () => { stop(); draw(+range.value); } }), play = h('button', { type: 'button', onclick: () => (timer ? stop() : start()) }, '從出生開始轉');
  let timer = 0; const stop = () => { clearInterval(timer); timer = 0; play.textContent = '從出生開始轉'; }, start = () => { let n = +range.value >= N ? 0 : +range.value; play.textContent = '停下來'; timer = setInterval(() => { n += 2; if (n > N || !range.isConnected) return stop(); range.value = n; draw(n); }, 50); }, jump = (y) => { stop(); range.value = Math.round(y * 12); draw(+range.value); };
  const mid = ([a, b]) => (a + b) / 2, J = K.jupiter.laps, Q = K.saturn.laps, X = S.meet.map(([d]) => [(Date.parse(d) - born) / 864e5 / 365.25, d]).filter(([y]) => y > 0 && y <= YEARS), sixty = [Math.min(mid(J[4]), mid(Q[1])), Math.max(mid(J[4]), mid(Q[1]))];
  const pt = (deg, r) => [450 + Math.cos(deg * RAD) * r, 450 - Math.sin(deg * RAD) * r], RJ = 235, RS = 365, ORD = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const words = (y) => {
    const near = (L) => L.findIndex(([a, b]) => y >= a - .4 && y <= b + .4), j = near(J), s = near(Q), x = X.findIndex(([v]) => Math.abs(v - y) <= .5);
    if (y >= sixty[0] - .3 && y <= sixty[1] + .3) return T.sixty;
    if (j === 0) return T.jupiter;
    if (s === 0) return T.saturn;
    if (x >= 0) return [T.meet[0], `${X[x][1].slice(0, 4)} 年，${T.meet[1]}`, T.meet[2]];
    if (j > 0) return [`木星第${ORD[j + 1]}次回到原點`, '又過了一個十二年左右。', ''];
    if (s > 0) return [`土星第${ORD[s + 1]}次回到原點`, '又過了一個二十九年左右。', ''];
    return T.none;
  };
  function draw(i) {
    const y = i / 12, jp = K.jupiter.path[i], sp = K.saturn.path[i], j0 = K.jupiter.start, s0 = K.saturn.start; g.fillStyle = '#050506'; g.fillRect(0, 0, 900, 900);
    const next = dice(77); for (let k = 0; k < 130; k++) { g.fillStyle = `rgba(220,228,255,${.1 + next() * .3})`; g.fillRect(next() * 900, next() * 900, 2, 2); }
    for (let k = 0; k < 12; k++) { g.strokeStyle = 'rgba(237,235,225,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(...pt(k * 30, 418)); g.lineTo(...pt(k * 30, 436)); g.stroke(); }
    for (const [r, from, go, col] of [[RJ, j0, jp, TAN], [RS, s0, sp, GOLD]]) {
      g.strokeStyle = 'rgba(237,235,225,.22)'; g.lineWidth = 3; g.beginPath(); g.arc(450, 450, r, 0, 7); g.stroke();
      const part = ((go % 360) + 360) % 360; g.strokeStyle = col; g.globalAlpha = .55; g.lineWidth = 9; g.beginPath(); g.arc(450, 450, r, -from * RAD, -(from + part) * RAD, true); g.stroke(); g.globalAlpha = 1;
      const m = pt(from, r); g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(...m, 15, 0, 7); g.stroke();
      const e = pt(from + go, r); g.strokeStyle = col; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(450, 450); g.lineTo(...e); g.stroke(); g.lineCap = 'butt';
    }
    const J1 = pt(j0 + jp, RJ), S1 = pt(s0 + sp, RS), body = (x, y0, r, a, b) => { g.save(); g.beginPath(); g.arc(x, y0, r, 0, 7); g.clip(); g.fillStyle = a; g.fillRect(x - r, y0 - r, 2 * r, 2 * r); g.fillStyle = b; for (const q of [-.55, -.12, .38]) g.fillRect(x - r, y0 + r * q, 2 * r, r * .2); g.restore(); };
    body(...J1, 27, '#ecd6b4', '#b4774c'); g.lineWidth = 6; g.strokeStyle = '#d8bf8a'; g.beginPath(); g.ellipse(...S1, 38, 11, -.3, Math.PI, 2 * Math.PI); g.stroke(); body(...S1, 20, '#ecd6a4', '#cfae74'); g.beginPath(); g.ellipse(...S1, 38, 11, -.3, 0, Math.PI); g.stroke();
    disc(g, 450, 450, 17, '#5fa0e6'); g.font = `700 ${F}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    // 字放在指針旁邊：指針偏直就放左右，偏橫就放上下，才不會壓到線
    const say = (t, [x, y0], col) => { const dx = x - 450, dy = y0 - 450, side = Math.abs(dy) > Math.abs(dx), xx = clamp(x + (side ? (dx < 0 ? -1 : 1) * (46 + F) : 0), F * 1.2, 900 - F * 1.2), yy = y0 + (side ? 0 : (dy < 0 ? -1 : 1) * (32 + F * .7)); g.lineWidth = 8; g.strokeStyle = '#050506'; g.strokeText(t, xx, yy); g.fillStyle = col; g.fillText(t, xx, yy); };
    say('木星', J1, TAN); say('土星', S1, GOLD);
    const gap = (a) => Math.min(...[j0 + jp, s0 + sp].map((b) => Math.abs(((a - b) % 360 + 540) % 360 - 180))), [free] = [270, 90, 0, 180].sort((a, b) => gap(b) - gap(a)), e0 = pt(free, free % 180 ? 20 + F * .7 : 26 + F); g.fillStyle = '#5fa0e6'; g.fillText('地球', ...e0);
    const m0 = K.born[1] - 1 + i, txt = `${Math.floor(i / 12)} 歲`; age.textContent = txt; when.textContent = `${K.born[0] + Math.floor(m0 / 12)} 年 ${m0 % 12 + 1} 月${i === K.now && K.now < N ? '，現在' : ''}`; range.setAttribute('aria-valuetext', txt);
    const lap = (v) => { const n = Math.max(0, Math.floor(v / 360 + .005)), r = Math.round(((v / 360) - n) * 100); return n ? (r > 0 ? `走完 ${n} 圈，又走了 ${r}%` : `走完 ${n} 圈`) : `這一圈走了 ${Math.max(0, r)}%`; };
    jl.replaceChildren(h('b', { class: 'jo' }, '木星'), lap(jp)); sl.replaceChildren(h('b', { class: 'sa' }, '土星'), lap(sp)); const [a, b, d] = words(y); note.replaceChildren(a && h('h3', {}, a), h('p', {}, b), d && h('p', { class: 'soft' }, d)); cur.style.left = `${i / N * 100}%`;
  }
  const dots = (L, cls) => L.map((y) => { const d = h('i', { class: cls }); d.style.left = `${y / YEARS * 100}%`; return d; });
  draw(K.now);
  const ahead = X.find(([, d]) => d > K.today);
  return [h('div', { class: 'gi-clock' }, c, h('div', {}, age, when, jl, sl, note)),
    h('div', { class: 'vn-ctl gi-ctl' }, range, h('div', { class: 'gi-line' }, h('div', {}, h('span', {}, '木星回來'), h('div', {}, dots(J.map(mid), 'jo'))), h('div', {}, h('span', {}, '土星回來'), h('div', {}, dots(Q.map(mid), 'sa'))), h('div', {}, h('span', {}, '兩根重疊'), h('div', {}, dots(X.map((x) => x[0]), 'xx'))), h('div', { class: 'gi-curbox', 'aria-hidden': 'true' }, cur)),
      h('div', { class: 'marks' }, play, [['回到現在', K.now / 12], ['木星第一圈', mid(J[0])], ['土星第一圈', mid(Q[0])], ahead && ['下一次重疊', ahead[0]], ['六十歲前後', (sixty[0] + sixty[1]) / 2]].filter(Boolean).map(([t, y]) => h('button', { type: 'button', onclick: () => jump(y) }, t))))];
}

/* 二十年會合一次：把每一次的位置連起來 */
function meetings(S, today) {
  const c = h('canvas', { width: 1000, height: 1000, class: 'vn-rose', role: 'img', 'aria-label': '兩顆星每次會合的位置，連起來是一個慢慢轉動的三角形' }), g = c.getContext('2d'), F = small() ? 38 : 28, P = S.meet, last = P.findLastIndex(([d]) => d <= today), say = (d) => { const [y, m, n] = d.split('-').map(Number); return `${y} 年 ${m} 月 ${n} 日`; }, text = h('p', { 'aria-live': 'polite' }), btn = h('button', { type: 'button', onclick: () => run() }, '重畫一次'); let id = 0;
  const at = (lon, r = 390) => [500 + Math.cos(lon * RAD) * r, 500 - Math.sin(lon * RAD) * r];
  function draw(k) {
    g.fillStyle = '#050506'; g.fillRect(0, 0, 1000, 1000); g.strokeStyle = 'rgba(237,235,225,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(500, 500, 390, 0, 7); g.stroke(); g.lineWidth = 4;
    const n = Math.floor(k); for (let i = 1; i < P.length && i <= k; i++) { g.strokeStyle = mix3([238, 154, 92], [143, 176, 216], (i - 1) / (P.length - 2)).reduce((s, v) => s + Math.round(v) + ',', 'rgba(') + '.9)'; g.beginPath(); g.moveTo(...at(P[i - 1][1])); g.lineTo(...at(P[i][1])); g.stroke(); }
    if (n < P.length - 1) { const a = at(P[n][1]), b = at(P[n + 1][1]), f = k - n; g.strokeStyle = INK; g.beginPath(); g.moveTo(...a); g.lineTo(mix(a[0], b[0], f), mix(a[1], b[1], f)); g.stroke(); }
    g.font = `700 ${F}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; P.forEach(([d, lon], i) => { if (i > k) return; const now = i === last || i === last + 1; disc(g, ...at(lon), now ? 13 : 8, now ? '#e23b33' : INK); g.fillStyle = now ? '#ff7a6c' : INK; const [x, y] = at(lon, 390 + F * 1.75), [nx, ny] = { 2020: [1.6, -.3], 2080: [1.1, -.7], 2060: [-.4, -.5] }[d.slice(0, 4)] ?? [0, 0]; g.fillText(d.slice(0, 4), clamp(x + nx * F, F * 1.2, 1000 - F * 1.2), y + ny * F); });
    text.textContent = k >= P.length - 1 ? `上一次在 ${say(P[last][0])}，下一次在 ${say(P[last + 1][0])}。` : `${P[n][0].slice(0, 4)} 年`;
  }
  function run() { const me = ++id, t0 = performance.now(), M = P.length - 1; if (still()) return draw(M); requestAnimationFrame(function f(t) { if (me !== id) return; const k = clamp((t - t0) / 8000) * M; draw(k); if (k < M) requestAnimationFrame(f); }); }
  draw(P.length - 1); const watch = new IntersectionObserver((e) => { if (e.at(-1).isIntersecting) { watch.disconnect(); run(); } }, { threshold: .5 }); watch.observe(c);
  return h('div', { class: 'vn-eight' }, c, h('div', {}, h('p', { class: 'vn-big' }, S.meetText[0]), h('p', {}, S.meetText[1]), text, btn, h('p', { class: 'soft gap-s' }, S.meetText[2])));
}
function drift() { const box = h('div', { class: 'gi-drift', role: 'img', 'aria-label': '木星每走完十二年，就多走約四度，累積約八十六年多走一整段' }); for (let i = 0; i <= 7; i++) { const e = h('span', {}, h('i', {}), h('b', {}, i ? `${i * 12} 年` : '起點')); e.style.left = `${i * 4.18 / 30 * 100}%`; box.append(e); } return box; }

/** at 是 { places, place, change(i) 換地點重算, back }。 */
export function giantsView(S, sky, at) {
  const jove = globeParts(), saturn = globeParts(), map = h('canvas', { width: 1024, height: 512, role: 'img', 'aria-label': '攤平的木星全圖，點一下可以轉到那裡' }), red = h('button', { type: 'button' }, `看${S.places[0][2]}`), about = h('p', { class: 'soft' }), spin = h('button', { type: 'button', class: 'pn-spin', hidden: true }), same = () => { spin.textContent = jove.spin.textContent; };
  jove.stage.setAttribute('aria-label', '會轉動的木星，表面是卡西尼號拍的全圖'); saturn.stage.setAttribute('aria-label', '會轉動的土星和光環，電腦畫的');
  spin.onclick = () => { jove.spin.click(); saturn.spin.click(); same(); };
  setTimeout(() => globes(S, jove, saturn, map).then(([a]) => { // 先讓畫面出現，再畫星球
    spin.hidden = false; same(); const turnTo = (lon) => { if (saturn.spin.textContent === '停止轉動') saturn.spin.click(); a.goTo(lon); same(); };
    red.onclick = () => { turnTo(S.places[0][0]); if (jove.stage.getBoundingClientRect().bottom < 160) jove.stage.scrollIntoView({ block: 'center', behavior: still() ? 'instant' : 'smooth' }); };
    map.onclick = (e) => { const q = map.getBoundingClientRect(); turnTo((e.clientX - q.left) / q.width * 360 + 180); };
  }).catch(() => { about.textContent = '木星的圖讀不到。請重新整理再試一次，下面的內容仍然可以看。'; }));
  const says = (list) => list.map(([who, text]) => h('div', {}, h('h4', {}, who), h('p', {}, text))), three = (list) => h('div', { class: 'pn-three gi-three' }, list.map(([who, word, text, book]) => h('div', {}, h('h4', {}, who), h('b', { class: 'vn-name' }, word), h('p', {}, text), book && h('p', { class: 'soft' }, book))));
  return h('div', { class: 'pn vn gi' },
    headOf('木星與土星', at.back),
    h('section', { class: 'pn-hero gi-hero' }, dustOf(53), h('div', { class: 'gi-pair' }, h('div', { class: 'pn-stage gi-jove' }, jove.stage), h('div', { class: 'pn-stage gi-sat' }, saturn.stage), spin),
      h('div', { class: 'pn-cap' }, h('p', { class: 'pn-title' }, phrases(S.title)), h('p', {}, S.intro), h('div', { class: 'gi-facts' }, S.facts.map(([name, list], i) => h('div', {}, h('h3', { class: i ? 'sa' : 'jo' }, name), h('dl', {}, list.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))))), h('p', { class: 'soft gap-s' }, S.factNote)),
      h('div', { class: 'pn-flat' }, h('div', { class: 'marks' }, red), map, about, S.mapNote.map((t) => h('p', { class: 'soft' }, t)))),
    beat('他們數到什麼', '走一圈要幾年', numbers(S), h('p', { class: 'soft gap-s' }, S.rowNote)),
    sky.hands && beat('拉動年齡', '星星走一圈，人長大一次', h('p', {}, '地球在中間，圓圈是你出生那天的位置。'), hands(S, { ...sky.hands, today: sky.today }), h('p', { class: 'soft gap-s' }, S.handNote)),
    beat('兩根重疊的時候', '二十年會合一次', meetings(S, sky.today), three(S.omens), h('p', { class: 'soft gap-s' }, S.omenNote)),
    beat('他們相信什麼', '同樣走得慢，有人說是福，有人說是苦', h('div', { class: 'vn-two gi-two' }, h('div', { class: 'gi-luck' }, h('p', { class: 'vn-word' }, '福'), says(S.luck)), h('div', { class: 'gi-woe' }, h('p', { class: 'vn-word' }, '苦'), says(S.woe))),
      h('div', { class: 'vn-both gi-both' }, h('div', { class: 'soft' }, S.both[0]), h('p', { class: 'vn-word' }, S.both[1]), h('p', {}, S.both[2])), h('p', { class: 'soft gap-s' }, S.bothNote)),
    beat('對不上，怎麼辦', '先當成凶兆，後來變成更準的數字', h('p', {}, S.drift), drift(), three(S.fixes)),
    beat('現在知道的', '離太陽越遠，走得越慢', S.known.map((t) => h('p', {}, t))),
    tonight(sky, at),
    beat('想一想', null, h('p', { class: 'pn-ask' }, S.ask)),
    sourcesOf(S),
    h('button', { class: 'main gap', onclick: at.back }, '回到學習'));
}
