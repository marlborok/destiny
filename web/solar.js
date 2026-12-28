/** 學習裡的太陽系：同一批星，從外面看和從地球看。點一顆星，進到它的故事。 */
import { h } from './charts.js';
import { RAD, SERIF, canvas, clamp, dice, disc, fbm, mix, mix3, phrases, small, smooth, still } from './planets.js';

/* 一顆星：名字、半徑、軌道遠近（示意；第二個數字給窄螢幕）、光點顏色 */
const STARS = [
  { id: 'sun', name: '太陽', r: 27, hue: '255,214,130' }, { id: 'mercury', name: '水星', r: 10, orbit: [.125, .135], hue: '225,215,200' }, { id: 'venus', name: '金星', r: 15, orbit: [.19, .22], hue: '255,244,205' },
  { id: 'earth', name: '地球', r: 16, orbit: [.26, .31], hue: '120,170,235' }, { id: 'moon', name: '月亮', r: 6, hue: '235,238,245' }, { id: 'mars', name: '火星', r: 13, orbit: [.335, .4], hue: '255,130,85' },
  { id: 'jupiter', name: '木星', r: 40, orbit: [.47, .515], hue: '255,214,160' }, { id: 'saturn', name: '土星', r: 27, orbit: [.615, .63], hue: '243,220,154' },
  { id: 'uranus', name: '天王星', r: 20, orbit: [.79, .79], hue: '170,215,220', far: true }, { id: 'neptune', name: '海王星', r: 19, orbit: [.88, .88], hue: '150,190,225', far: true }, { id: 'pluto', name: '冥王星', r: 7, orbit: [.96, .96], hue: '215,195,170', far: true },
];
const HELIO = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'], GEO = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'], FIVE = GEO.slice(2), EDGE = .705, RING = .84; // 前兩列的順序和 src/sky.ts 的 solarMap 相同
const NAME = Object.fromEntries(STARS.map((s) => [s.id, s.name])), NEAR = 12;
const turnTo = (a, b, k) => a + gap(b, a) * k, gap = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
/** 離開再回來時，留在同一個看法、同一天、同一顆星。只放在這個變數裡。 */
const keep = { mode: 0, day: 0, picked: null };

/* 表面：地球、月亮、火星、木星、水星是縮小的真實全圖，其他是電腦畫的 */
const paintTex = (f) => { const w = 192, ht = 96, tex = new Uint8ClampedArray(w * ht * 3); for (let j = 0; j < ht; j++) for (let i = 0; i < w; i++) { const a = i / w * 2 * Math.PI, b = (.5 - (j + .5) / ht) * Math.PI; tex.set(f(Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)), (j * w + i) * 3); } return { tex, w, ht }; };
async function photo(id) { const img = new Image(); img.src = `./planets/${id}-small.jpg`; await img.decode(); const w = 384, ht = 192, g = canvas(w, ht).getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, w, ht).data, tex = new Uint8ClampedArray(w * ht * 3); for (let k = 0; k < w * ht; k++) for (let c = 0; c < 3; c++) tex[k * 3 + c] = d[k * 4 + c]; return { tex, w, ht }; }
let SKIN; // 第一次打開才畫
const skins = () => SKIN ??= {
  venus: paintTex((x, y, z) => mix3([252, 243, 217], [214, 178, 118], smooth(.36, .72, fbm(x * 1.7 + 4, y * 6.5, z * 1.7, 4)) * .72)),
  saturn: paintTex((x, y, z) => mix3([238, 214, 160], [196, 162, 108], (Math.sin(y * 17 + fbm(x * 3, y * 9, z * 3, 3)) * .5 + .5) * .7)),
  uranus: paintTex((x, y) => mix3([190, 226, 228], [160, 208, 214], y * .5 + .5)),
  neptune: paintTex((x, y, z) => mix3([160, 200, 228], [128, 172, 212], fbm(x * 1.5, y * 7, z * 1.5, 3))),
  pluto: paintTex((x, y, z) => mix3([226, 206, 180], [128, 96, 74], smooth(.42, .62, fbm(x * 1.6 + 2, y * 1.6, z * 1.6, 4)))),
};
const buffer = {};
/** 畫一顆有光影的小球。sun 是太陽的方向；混入一點正面的光，背光的也看得見。 */
function ball(g, s, x, y, r, sun, spin, alpha) {
  const skin = SKIN[s.id]; if (!skin || alpha <= .01) return; const N = Math.ceil(r * 2) + 2, key = s.id + N, B = buffer[key] ??= (() => { const c = canvas(N, N); return { c, g: c.getContext('2d'), im: new ImageData(N, N) }; })(), out = B.im.data, { tex, w, ht } = skin;
  let [lx, ly, lz] = [sun[0] * .82, sun[1] * .82, sun[2] * .7 + .68]; const n = Math.hypot(lx, ly, lz); lx /= n; ly /= n; lz /= n;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = (i + .5 - N / 2) / r, b = (N / 2 - j - .5) / r, d = a * a + b * b, k = (j * N + i) * 4; if (d >= 1.08) { out[k + 3] = 0; continue; }
    const z = Math.sqrt(Math.max(0, 1 - d)), u = ((Math.atan2(a, z) / (2 * Math.PI) + spin) % 1 + 1) % 1, v = Math.min(ht - 1, Math.floor((.5 - Math.asin(clamp(b, -1, 1)) / Math.PI) * ht)), p = (v * w + Math.floor(u * w) % w) * 3, l = .1 + 1.1 * smooth(-.12, .95, a * lx + b * ly + z * lz);
    out[k] = tex[p] * l; out[k + 1] = tex[p + 1] * l; out[k + 2] = tex[p + 2] * l; out[k + 3] = 255 * clamp((1 - Math.sqrt(d)) * r + .5);
  }
  B.g.putImageData(B.im, 0, 0); g.globalAlpha = alpha; g.drawImage(B.c, x - N / 2, y - N / 2); g.globalAlpha = 1;
}
const glow = (g, x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(.25, `rgba(${rgb},${a * .4})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };

function sky(D, edge) {
  const S = small(), W = S ? 820 : 1240, H = S ? 880 : 770, CX = W / 2, CY = S ? 440 : 385, R = S ? 398 : 604, TILT = S ? .98 : .56, F = S ? 31 : 24, SIZE = S ? .92 : 1, lean = Math.sqrt(1 - TILT * TILT), ringOf = (s) => s.orbit[+S];
  const c = canvas(W, H), g = c.getContext('2d'), N = D.helio.length - 1, back = canvas(W, H); { const b = back.getContext('2d'), next = dice(61); b.fillStyle = '#050506'; b.fillRect(0, 0, W, H); for (let i = 0; i < 380; i++) { const v = next() ** 5; disc(b, next() * W, next() * H, .5 + v * 1.5, `rgba(${next() > .7 ? '255,226,200' : '220,230,255'},${.18 + v * .6})`); } }
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', '太陽系的圖。下面的按鈕可以選每一顆星');
  let day = keep.day, view = keep.mode, want = keep.mode, picked = keep.picked, seen = true, last = 0, playing = false; const spots = new Map(), sideWas = {};
  const at = (list, names, id) => { const i = names.indexOf(id), a = Math.floor(day), b = Math.min(N, a + 1); return turnTo(list[a][i], list[b][i], day - a) * RAD; };
  /** 平面上的位置：t = 0 從外面看，t = 1 從地球看。 */
  function place(s, t) {
    const helio = (id) => { const o = ringOf(STARS.find((x) => x.id === id)), a = at(D.helio, HELIO, id); return [Math.cos(a) * o, Math.sin(a) * o]; };
    let A = [0, 0], B = [0, 0]; if (HELIO.includes(s.id)) A = helio(s.id); if (s.id === 'moon') { const e = helio('earth'), a = at(D.geo, GEO, 'moon'), m = S ? .058 : .043; A = [e[0] + Math.cos(a) * m, e[1] + Math.sin(a) * m]; }
    if (GEO.includes(s.id)) { const a = at(D.geo, GEO, s.id); B = [Math.cos(a) * RING, Math.sin(a) * RING]; } else if (s.far) B = [A[0] * 1.35, A[1] * 1.35];
    return [mix(A[0], B[0], t), mix(A[1], B[1], t)];
  }
  const xy = ([x, y]) => [CX + x * R, CY - y * R * TILT];
  const oval = (r, color, w, dash = []) => { g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.ellipse(CX, CY, r * R, r * R * TILT, 0, 0, 7); g.stroke(); g.setLineDash([]); };
  function draw(now) {
    const t = view * view * (3 - 2 * view), out = 1 - t; g.drawImage(back, 0, 0);
    if (out > .01) { for (const s of STARS) if (s.orbit) oval(ringOf(s), `rgba(237,235,225,${(s.id === picked ? .75 : s.far ? .16 : .3) * out})`, s.id === picked ? 2.5 : 1.5); oval(EDGE, `rgba(255,111,102,${.85 * out})`, 2.5, [10, 9]); }
    const pos = STARS.map((s) => { const p = place(s, t); return { s, p, q: xy(p) }; }), sunP = pos[0].p, earth = pos.find((x) => x.s.id === 'earth');
    if (t > .01) { oval(RING, `rgba(237,235,225,${.45 * t})`, 2); const a = Math.atan2(sunP[1], sunP[0]); for (const [span, o, w] of [[12, .16, 40], [12, .3, 14]]) { g.strokeStyle = `rgba(255,205,110,${o * t})`; g.lineWidth = w; g.beginPath(); for (let d = -span; d <= span; d += 2) { const [x, y] = xy([Math.cos(a + d * RAD) * RING, Math.sin(a + d * RAD) * RING]); g[d > -span ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); }
      g.lineWidth = 1.5; for (const x of pos) if (GEO.includes(x.s.id)) { g.strokeStyle = `rgba(${x.s.hue},${(x.s.id === picked ? .8 : .2) * t})`; g.beginPath(); g.moveTo(...earth.q); g.lineTo(...x.q); g.stroke(); } }
    spots.clear(); const boxes = [];
    // 遠的先畫，近的蓋在上面
    for (const { s, p, q: [x, y] } of [...pos].sort((a, b) => b.p[1] - a.p[1])) {
      const moonBig = s.id === 'moon' ? mix(1, 2.6, t) : s.id === 'earth' ? mix(1, 1.7, t) : 1, r = s.r * SIZE * moonBig, show = s.far ? out : 1; if (show < .02) continue;
      if (s.id === 'sun') { glow(g, x, y, r * 4.2, '255,180,80', .8); const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#fff6d8'); q.addColorStop(.7, '#ffd678'); q.addColorStop(1, '#ffae4a'); disc(g, x, y, r, q); }
      else {
        const v = [sunP[0] - p[0], sunP[1] - p[1]], n = Math.hypot(...v) || 1, sun = [v[0] / n, v[1] / n * TILT, -v[1] / n * lean], point = GEO.includes(s.id) && s.id !== 'moon' ? t : 0, body = show * (1 - point), spin = still() ? .1 : now / (s.r > 25 ? 26000 : 40000);
        // 從地球看，行星只是一個光點
        if (point > .01) { const e = { venus: 1.5, jupiter: 1.25, mars: 1, saturn: .9, mercury: .8 }[s.id] * (S ? 1.25 : 1); glow(g, x, y, 34 * e, s.hue, .85 * point); g.globalAlpha = point; disc(g, x, y, 5.5 * e, `rgb(${s.hue})`); g.globalAlpha = 1; }
        const ring = (a, b) => { if (s.id !== 'saturn' || body < .01) return; g.globalAlpha = body; for (const [k, w, o] of [[2.12, .2, .7], [1.78, .3, .95], [1.42, .15, .4]]) { g.strokeStyle = `rgba(222,198,150,${o})`; g.lineWidth = r * w; g.beginPath(); g.ellipse(x, y, r * k, r * k * .32, -.32, a, b); g.stroke(); } g.globalAlpha = 1; };
        ring(Math.PI, 2 * Math.PI); ball(g, s, x, y, r, sun, spin, body); ring(0, Math.PI);
      }
      if (s.id === picked) { g.strokeStyle = '#ff6f66'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, (s.id === 'saturn' && t < .5 ? r * 2.4 : mix(r, Math.min(r, 16), GEO.includes(s.id) && !['sun', 'moon'].includes(s.id) ? t : 0)) + 9, 0, 7); g.stroke(); }
      const shape = point(s, t) ? 14 : r; spots.set(s.id, [x, y, shape]); boxes.push([x - shape, y - shape, x + shape, y + shape, s.id]);
    }
    // 名字：避開星球和別的名字；盡量留在上一格的那一側，才不會跳來跳去
    g.textAlign = 'center'; g.textBaseline = 'middle'; const taken = [];
    for (const s of STARS) {
      if (!spots.has(s.id)) continue; const [x, y, r] = spots.get(s.id), f = F, w = s.name.length * f, wide = s.id === 'saturn' && t < .5 ? r * 2.1 : r, options = [[x, y + r + f * .85], [x + wide + w / 2 + 9, y], [x - wide - w / 2 - 9, y], [x, y - r - f * .85]];
      const cost = options.map(([a, b], i) => { const q = [a - w / 2 - 3, b - f * .62, a + w / 2 + 3, b + f * .62], hit = (o) => Math.max(0, Math.min(q[2], o[2]) - Math.max(q[0], o[0])) * Math.max(0, Math.min(q[3], o[3]) - Math.max(q[1], o[1])); return { a, b, q, i, v: taken.reduce((m, o) => m + hit(o) * 3, 0) + boxes.reduce((m, o) => m + (o[4] === s.id ? 0 : hit(o) * 6), 0) + (q[0] < 4 || q[2] > W - 4 || q[1] < 4 || q[3] > H - 4 ? 1e5 : 0) + (sideWas[s.id] === i ? 0 : 90) + i }; }).sort((a, b) => a.v - b.v)[0];
      sideWas[s.id] = cost.i; taken.push(cost.q); g.globalAlpha = s.far ? out : 1; g.font = `${s.id === picked ? 900 : 700} ${f}px ${SERIF}`; g.lineWidth = 5; g.strokeStyle = 'rgba(5,5,6,.85)'; g.lineJoin = 'round'; g.strokeText(s.name, cost.a, cost.b); g.fillStyle = s.id === picked ? '#ff8a80' : '#edebe1'; g.fillText(s.name, cost.a, cost.b); g.globalAlpha = 1;
    }
    if (out > .01) { g.globalAlpha = out; g.font = `700 ${F * .84}px ${SERIF}`; g.fillStyle = '#ff8a80'; g.lineWidth = 6; const text = edge, y = CY + EDGE * R * TILT; let hit = 0; for (const b of boxes) if (Math.abs(y - (b[1] + b[3]) / 2) < 60 && Math.abs(CX - (b[0] + b[2]) / 2) < 190) hit++; const yy = hit ? CY - EDGE * R * TILT : y; g.strokeStyle = '#050506'; g.lineWidth = 12; g.strokeText(text, CX, yy); g.fillText(text, CX, yy); g.globalAlpha = 1; }
  }
  const point = (s, t) => t > .5 && GEO.includes(s.id) && !['sun', 'moon'].includes(s.id);
  requestAnimationFrame(function tick(now) {
    if (!c.isConnected) return; const dt = Math.min(200, now - last);
    if (seen && (dt > 40 || !last)) { last = now; if (view !== want) view = still() ? want : clamp(view + Math.sign(want - view) * dt / 1500); if (playing) { day = Math.min(N, day + dt / 1000 * 14); onDay(day); if (day >= N) play(false); } draw(now); }
    requestAnimationFrame(tick);
  });
  const watch = new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; }); watch.observe(c);
  let onDay = () => {}, onPlay = () => {}, onPick = () => {}; const play = (v) => { playing = v; onPlay(v); };
  c.onclick = (e) => { const q = c.getBoundingClientRect(), k = W / q.width, x = (e.clientX - q.left) * k, y = (e.clientY - q.top) * k, near = [...spots].map(([id, [a, b, r]]) => [id, Math.hypot(a - x, b - y) - r]).sort((a, b) => a[1] - b[1])[0]; if (near && near[1] < 24 * k) onPick(near[0]); };
  return { c, N, look: (v) => { want = v; }, set: (d) => { day = d; }, day: () => day, pick: (id) => { picked = id; }, play, playing: () => playing, on: (a, b, p) => { onDay = a; onPlay = b; onPick = p; } };
}

/** 太陽系外面：銀河。不是一顆星，所以不畫在圖上，另外放一格。 */
const beyond = (K) => h('div', { class: 'so-card so-out' }, h('img', { src: K.img, width: 400, height: 400, alt: '' }), h('div', {}, h('div', { class: 'soft' }, `再往外：銀河・${K.note}`), h('h3', {}, phrases(K.title)), h('p', {}, K.text), h('button', { type: 'button', class: 'main', onclick: K.open }, K.label)));

/** 學習頁裡的太陽系。D 是一年份的位置和文字；door(id) 給出那顆星的介紹與入口。 */
export function solarView(D, door) {
  skins(); for (const id of ['mercury', 'earth', 'moon', 'mars', 'jupiter']) if (!SKIN[id]) photo(id).then((t) => { SKIN[id] = t; }, () => {}); // 讀不到圖時，名字和按鈕仍然可用
  const map = sky(D, D.edge), card = h('div', { 'aria-live': 'polite' }), date = h('strong', {}), hint = h('p', { class: 'soft' }), says = h('p', { 'aria-live': 'polite' });
  const range = h('input', { type: 'range', min: 0, max: map.N, value: 0, 'aria-label': '日期', oninput: () => { map.play(false); go(+range.value); } }), go = (d) => { map.set(d); tell(d); };
  const playBtn = h('button', { type: 'button', onclick: () => { if (!map.playing() && map.day() >= map.N) map.set(0); map.play(!map.playing()); } }, '播放一年');
  function tell(d) {
    const i = Math.round(d), t = new Date((D.start + i) * 864e5), g = D.geo[i], a = Math.max(0, i - 5), b = Math.min(map.N, i + 5), pick = (f) => FIVE.filter((id) => f(GEO.indexOf(id))).map((id) => NAME[id]).join('、');
    keep.day = d; range.value = i; date.textContent = `${t.getUTCFullYear()} 年 ${t.getUTCMonth() + 1} 月 ${t.getUTCDate()} 日`; range.setAttribute('aria-valuetext', date.textContent);
    const hid = pick((n) => Math.abs(gap(g[n], g[0])) < NEAR), back = pick((n) => gap(D.geo[b][n], D.geo[a][n]) < -.25);
    hint.textContent = keep.mode ? (hid ? `離太陽不到 ${NEAR} 度、多半看不到的：${hid}。` : `五顆行星離太陽都超過 ${NEAR} 度。`) + (back ? `這幾天看起來在倒著走的：${back}。` : '') : D.views[0][2];
  }
  const views = D.views.map(([name], i) => h('button', { type: 'button', onclick: () => look(i) }, name));
  function look(i) {
    keep.mode = i; map.look(i); views.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i))); says.textContent = D.views[i][1]; tell(map.day());
    for (const [s, b] of names) b.disabled = i > 0 && !!s.far; // 肉眼看不到的，從地球看時不能選
    choose(i && STARS.find((s) => s.id === keep.picked)?.far ? null : keep.picked);
  }
  const names = STARS.map((s) => [s, h('button', { type: 'button', onclick: () => choose(s.id) }, s.name)]);
  function choose(id) {
    keep.picked = id; map.pick(id); for (const [s, b] of names) b.setAttribute('aria-pressed', String(s.id === id));
    const K = id && door(id), other = 1 - keep.mode; card.className = K ? 'so-card' : 'so-card bare';
    // 地球多一個按鈕，用來換一個位置看
    const turn = id === 'earth' && h('button', { type: 'button', onclick: () => { look(other); card.querySelector('button:last-child').focus(); } }, D.views[other][0]);
    card.replaceChildren(...(K ? [h('img', { src: K.img, width: 400, height: 400, alt: '' }), h('div', {}, h('div', { class: 'soft' }, NAME[id], K.note && `・${K.note}`), h('h3', {}, phrases(K.title)), h('p', {}, K.text), h('button', { type: 'button', class: 'main', onclick: K.open }, K.label), turn, K.also && h('button', { type: 'button', onclick: K.also[1] }, K.also[0]))] : [h('div', {}, h('h3', {}, '點一顆星'), h('p', {}, '點圖上的星，或上面的名字。'))]).filter(Boolean));
  }
  map.on(tell, (v) => { playBtn.textContent = v ? '停止' : '播放一年'; }, (id) => { choose(id); card.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); }); look(keep.mode);
  return h('section', { class: 'so' }, h('p', {}, D.lead), h('div', { class: 'so-view' }, h('div', { class: 'marks', role: 'group', 'aria-label': '從哪裡看' }, views), says), h('div', { class: 'so-sky' }, map.c),
    // 緊跟在圖下面：窄螢幕上按播放或拉日期時，圖還在畫面裡
    h('div', { class: 'so-time' }, date, h('div', { class: 'marks' }, playBtn, h('button', { type: 'button', onclick: () => { map.play(false); go(0); } }, '回到今天')), range, hint),
    h('div', { class: 'so-names', role: 'group', 'aria-label': '選一顆星' }, names.map(([, b]) => b)), card,
    beyond(door('milky')),
    h('details', { class: 'soft gap-s' }, h('summary', {}, '這張圖怎麼看、出處'), h('p', {}, D.scale), h('p', {}, D.art), h('p', { class: 'refs' }, '發現的年份：', D.refs.map(([t, url], i) => [i > 0 && '、', h('a', { href: url, target: '_blank', rel: 'noreferrer' }, t)]), '。位置由天文程式庫計算。文字是本專案整理的。')));
}
