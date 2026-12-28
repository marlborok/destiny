/** 太陽和月亮：看起來一樣大的兩顆。會轉的球和版面共用 planets.js。 */
import { h } from './charts.js';
import { RAD, SERIF, beat, canvas, clamp, disc, dustOf, fbm, globeParts, headOf, mapOf, mix, mix3, phrases, small, smooth, sourcesOf, sphere, still, tonight } from './planets.js';

const RED = '#ff6f66', INK = '#edebe1', SOFT = '#aeaea4', MONTH = 29.530588, TIMES = 400.6, FAR = 389; // 平均一個月幾天；太陽比月亮大幾倍、遠幾倍
const press = (list, i) => list.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
const marks = (label, names, go) => { const list = names.map((t, i) => h('button', { type: 'button', onclick: () => { press(list, i); go(i); } }, t)); return Object.assign(h('div', { class: 'marks', role: 'group', 'aria-label': label }, list), { set: (i) => press(list, i) }); };
const wide = (w, ht, label) => Object.assign(canvas(w, ht), { className: 'sm-wide', ariaLabel: label, role: 'img' });

/* ---- 月亮的全圖與太陽的表面 ---- */
const moonMap = () => mapOf('moon-map');
let sun; // 第一次打開才畫
function sunSkin() {
  if (sun) return sun;
  const w = 1080, ht = 540, tex = new Uint8ClampedArray(w * ht * 3), spots = [[62, 14, 2.9], [67.5, 12.5, 1.7], [71, 13, 1.1], [150, -18, 2.5], [155, -16, 1.4], [238, 21, 2], [300, -12, 3], [306, -10.5, 1.8]].map(([a, b, r]) => { const c = Math.cos(b * RAD); return [c * Math.sin(a * RAD), Math.sin(b * RAD), c * Math.cos(a * RAD), r * RAD]; });
  for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
    const lat = (.5 - (y + .5) / ht) * 180 * RAD, lon = (x + .5) / w * 2 * Math.PI, c = Math.cos(lat), X = c * Math.sin(lon), Y = Math.sin(lat), Z = c * Math.cos(lon);
    let q = mix3([255, 176, 66], [255, 226, 142], smooth(.3, .7, fbm(X * 38, Y * 38, Z * 38, 3)) * .6 + fbm(X * 3, Y * 3, Z * 3, 3) * .4);
    for (const [a, b, e, r] of spots) { const d = Math.hypot(X - a, Y - b, Z - e) / r + (fbm(X * 30, Y * 30, Z * 30, 2) - .5) * .5; if (d < 1.1) q = mix3(d < .55 ? [70, 26, 10] : [176, 92, 30], q, smooth(d < .55 ? .5 : .95, d < .55 ? .56 : 1.1, d)); }
    const p = (y * w + x) * 3; tex[p] = q[0]; tex[p + 1] = q[1]; tex[p + 2] = q[2];
  }
  return sun = { tex, w, ht };
}
/** 月亮朝著我們的那一面，正圓；tone 調明暗。 */
async function nearSide(R, tone) {
  const { tex, w, ht } = await moonMap(), N = R * 2, f = canvas(N, N), q = f.getContext('2d'), im = q.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5 - R) / R, y = (R - j - .5) / R, d = x * x + y * y, k = (j * N + i) * 4; if (d >= 1) continue;
    const u = (Math.atan2(x, Math.sqrt(1 - d)) / (2 * Math.PI) + 1) % 1, p = (Math.floor((.5 - Math.asin(y) / Math.PI) * ht) * w + Math.floor(u * w)) * 3; for (let n = 0; n < 3; n++) im.data[k + n] = tone(tex[p + n]); im.data[k + 3] = 255 * clamp((1 - Math.sqrt(d)) * R + .5);
  }
  q.putImageData(im, 0, 0); return f;
}
function hero(D, at) {
  const day = globeParts(), night = globeParts(); day.stage.setAttribute('aria-label', '會轉動的太陽，電腦畫的'); night.stage.setAttribute('aria-label', '會轉動的月亮，真實的月亮全圖');
  const spin = h('button', { type: 'button' }, '停止轉動'), note = h('p', { class: 'soft vn-note', 'aria-live': 'polite' }, D.heroNote);
  const box = (p, name, c) => h('div', { class: `pn-globe ${c}` }, h('div', { class: 'pn-stage' }, p.stage, p.tagBox), h('b', {}, name), h('span', { class: 'sm-hush' }, p.spin));
  let ball; const label = () => { spin.textContent = day.spin.textContent; }, side = marks('看月亮的哪一面', ['我們看到的這一面', '看不到的那一面'], (i) => { ball?.goTo(i * 180); note.textContent = D.sides[i]; });
  spin.onclick = () => { day.spin.click(); if (night.spin.textContent !== day.spin.textContent) night.spin.click(); label(); };
  setTimeout(() => {
    sphere(day, { r: .4, pitch: .12, roll: -.12, light: (l, z) => .5 + .62 * z ** .55, haze: 0, glow: '255,190,90', speed: -.0000107, start: .17, places: [] }, { skin: sunSkin(), names: 0 }); label();
    moonMap().then((skin) => { ball = sphere(night, { r: .4, pitch: 0, roll: 0, light: (l, z) => 1.02 + .12 * z, haze: 0, glow: '225,225,215', speed: -.0000107, start: 0, places: [] }, { skin, names: 0 }); }).catch(() => { note.textContent = '月亮的圖讀不到，下面的內容仍然可以看。'; });
  });
  return h('section', { class: 'pn-hero' }, dustOf(41), box(day, '太陽', 'sm-day'), box(night, '月亮', ''),
    h('div', { class: 'pn-cap' }, h('p', { class: 'pn-title' }, phrases(D.title)), h('p', {}, D.intro)),
    h('div', { class: 'pn-go' }, h('div', { class: 'sm-tabs' }, side, h('div', { class: 'marks' }, spin)), note, h('div', { class: 'marks sm-today' }, [['sun', '看「今日」裡的太陽'], ['moon', '看「今日」裡的月亮']].map(([id, t]) => h('button', { type: 'button', onclick: () => at.today(id) }, t)))));
}

/* ---- 一樣大是巧合 ---- */
function sameSize(D) {
  const S = small(), W = S ? 820 : 1240, H = S ? 560 : 480, R = S ? 92 : 74, c = wide(W, H, '左邊是月亮，右邊是太陽；拉動太陽的距離，看它變大變小'), g = c.getContext('2d'), say = h('p', { class: 'sm-say', 'aria-live': 'polite' }), max = Math.log(1000);
  const range = h('input', { type: 'range', min: 0, max: 1000, 'aria-label': '太陽的距離', oninput: () => draw(Math.exp(range.value / 1000 * max)) }); let face, trip = 0, at = FAR;
  nearSide(R, (v) => v * 1.1).then((f) => { face = f; draw(at); }).catch(() => {});
  function draw(d) {
    at = d; if (document.activeElement !== range || trip) range.value = Math.log(d) / max * 1000; const r = R * TIMES / d, gap = S ? 40 : 60, edge = W / 2 + gap / 2, x = edge + r, y = H / 2 - 10, F = S ? 32 : 22;
    g.fillStyle = '#050506'; g.fillRect(0, 0, W, H); const glow = g.createRadialGradient(x, y, r * .9, x, y, r + 40); glow.addColorStop(0, 'rgba(255,190,90,.7)'); glow.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    const body = g.createRadialGradient(x, y, 0, x, y, r); body.addColorStop(0, '#ffe6a4'); body.addColorStop(.8, '#ffc766'); body.addColorStop(1, '#f08a2c'); disc(g, x, y, r, body);
    const mx = W / 2 - gap / 2 - R; face ? g.drawImage(face, mx - R, y - R) : disc(g, mx, y, R, '#cfccc2');
    g.font = `700 ${F}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText('月亮', mx, H - F * 1.3); if (r < W / 3) { g.fillStyle = '#ffc766'; g.fillText('太陽', x, H - F * 1.3); }
    const n = TIMES / d, same = Math.abs(n - 1) < .06, far = d < 10 ? d.toFixed(1) : Math.round(d); range.setAttribute('aria-valuetext', `月亮的 ${far} 倍遠`);
    say.replaceChildren('太陽放在月亮的 ', h('b', {}, String(far)), ' 倍遠：看起來', same ? h('b', {}, '和月亮一樣大') : n > 1 ? h('b', {}, `是月亮的 ${n < 10 ? n.toFixed(1) : Math.round(n)} 倍寬`) : h('b', {}, `只有月亮的 ${n.toFixed(1)} 倍寬`), '。', Math.abs(d - FAR) < 6 ? '這就是真正的距離。' : '');
  }
  const move = (to) => { const id = ++trip, from = Math.log(at), end = Math.log(to), t0 = performance.now(), T = still() ? 1 : 1600; requestAnimationFrame(function f(t) { if (id !== trip || !c.isConnected) return; const k = smooth(0, 1, (t - t0) / T); draw(Math.exp(mix(from, end, k))); k < 1 ? requestAnimationFrame(f) : trip = 0; }); };
  range.onpointerdown = () => { trip = 0; }; draw(20);
  return [h('p', {}, D.sizeLead), c, h('div', { class: 'vn-ctl' }, range, say, h('div', { class: 'marks' }, h('button', { type: 'button', onclick: () => move(FAR) }, '放到真正的距離'), h('button', { type: 'button', onclick: () => move(1.5) }, '拉到月亮附近')))];
}

/* ---- 月亮上看到什麼 ---- */
const SHAPES = {
  兔子: [[[.86, -.16], [.87, .02], [.75, .15], [.64, .26], [.5, .36], [.42, .54], [.27, .65], [.1, .6], [-.05, .7], [-.3, .76], [-.52, .69], [-.74, .52], [-.88, .26], [-.91, 0], [-.8, -.2], [-.6, -.14], [-.48, .02], [-.28, .06], [-.1, .06], [.06, .14], [.22, .22], [.3, .06], [.4, -.05], [.47, -.14], [.49, -.33], [.58, -.37], [.62, -.2], [.55, -.03], [.66, 0], [.69, -.17], [.77, -.3]]],
  蟾蜍: [[[.46, .52], [.3, .68], [.1, .62], [.06, .78], [-.1, .9], [-.18, .78], [-.34, .78], [-.6, .66], [-.84, .36], [-.92, 0], [-.84, -.22], [-.7, -.3], [-.7, -.46], [-.54, -.52], [-.46, -.38], [-.5, -.2], [-.36, -.18], [-.34, -.44], [-.16, -.48], [-.1, -.3], [-.2, -.08], [-.06, .06], [.12, .16], [.3, .1], [.42, -.03], [.6, .02], [.72, -.22], [.84, -.1], [.82, .06], [.66, .22], [.48, .32]]],
  臉: [[[-.02, .54], [-.1, .72], [-.28, .77], [-.45, .68], [-.5, .5], [-.4, .36], [-.22, .3], [-.07, .38]], [[.44, .47], [.38, .61], [.25, .64], [.13, .57], [.12, .43], [.2, .33], [.33, .32]], [[-.62, -.3], [-.4, -.2], [-.14, -.2], [-.1, -.36], [-.24, -.48], [-.46, -.42], [-.6, -.46]], [[.02, .3], [.12, .24], [.14, .14], [.02, .1], [-.12, .1], [-.08, .16], [-.01, .18]]],
};
/** 月亮的正面。北邊往左斜幾度由 sky.tilt 給：依地點和下一次滿月計算。 */
function lookMoon(D, sky) {
  const N = 720, R = 340, c = canvas(N, N), g = c.getContext('2d'), names = ['只看月亮', '兔子', '蟾蜍', '臉'], SKY = ['剛升起', '最高的時候', '快落下'], where = h('h4', {}), text = h('p', { class: 'sm-say', 'aria-live': 'polite' }); c.setAttribute('role', 'img');
  let face, pick = 1, tilt = sky.tilt, turn = tilt[0] * RAD, id = 0, spot = 0; const tell = D.looks;
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N); g.translate(N / 2, N / 2); g.rotate(-turn); face ? g.drawImage(face, -R, -R) : disc(g, 0, 0, R, '#cfccc2');
    for (const p of SHAPES[names[pick]] ?? []) { const q = p.map(([x, y]) => [x * R, -y * R]), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.beginPath(); g.moveTo(...m(q.at(-1), q[0])); q.forEach((v, i) => g.quadraticCurveTo(...v, ...m(v, q[(i + 1) % q.length]))); g.closePath(); g.fillStyle = 'rgba(226,59,51,.2)'; g.fill(); g.lineWidth = 9; g.strokeStyle = 'rgba(5,5,6,.6)'; g.stroke(); g.lineWidth = 5; g.strokeStyle = RED; g.stroke(); }
    c.setAttribute('aria-label', `月亮的正面，${pick ? `用紅線描出${names[pick]}` : '沒有描線'}`);
  }
  nearSide(R, (v) => (v - 40) * 1.28).then((f) => { face = f; draw(); }).catch(() => { text.textContent = '月亮的圖讀不到。'; });
  const spinTo = (to) => { const my = ++id, from = turn, t0 = performance.now(), T = still() ? 1 : 900; requestAnimationFrame(function f(t) { if (my !== id || !c.isConnected) return; const k = smooth(0, 1, (t - t0) / T); turn = mix(from, to, k); draw(); if (k < 1) requestAnimationFrame(f); }); };
  const what = marks('描出什麼', names, (i) => { pick = i; text.textContent = tell[i]; draw(); }), when = marks('月亮在天上的哪裡', SKY, (i) => { spot = i; spinTo(tilt[i] * RAD); }), move = (s) => { tilt = s.tilt; where.textContent = `在${s.place}看，月亮會轉方向`; spinTo(tilt[spot] * RAD); }; what.set(1); when.set(0); text.textContent = tell[1]; where.textContent = `在${sky.place}看，月亮會轉方向`; draw();
  const el = h('div', { class: 'sm-look' }, c, h('div', {}, h('h4', {}, '看成什麼'), what, text, where, when, h('p', { class: 'soft gap-s' }, D.lookNote)));
  return { el, move };
}

/* ---- 81 個月 ---- */
function count81(D) {
  const S = small(), W = S ? 820 : 1240, H = S ? 420 : 300, c = wide(W, H, '每個月數和最接近的整天差多少'), g = c.getContext('2d'), F = S ? 28 : 19, L = S ? 122 : 90, B = H - F * 2.4, X = (n) => L + (n - .5) / 81 * (W - L - 16), Y = (v) => B - v / 12 * (B - F * 1.6), off = (n) => { const d = n * MONTH; return Math.abs(d - Math.round(d)) * 24; };
  const cells = Array.from({ length: 81 }, () => h('i')), days = h('p', { class: 'sm-days' }), say = h('p', { class: 'sm-say', 'aria-live': 'polite' }), range = h('input', { type: 'range', min: 1, max: 81, 'aria-label': '數到第幾個月', oninput: () => { trip++; draw(+range.value); } }); let trip = 0;
  const card = (t, sum, src, why) => h('div', {}, h('h3', {}, t), h('b', {}, sum), h('p', { class: 'soft' }, src), h('p', {}, why)), both = h('div', { class: 'sm-both' }, D.counts.map((c) => card(...c)));
  function draw(n) {
    range.value = n; const d = n * MONTH, whole = Math.round(d), hours = off(n), gap = hours < 1 ? `${Math.round(hours * 60)} 分鐘` : `${hours.toFixed(1)} 小時`; cells.forEach((e, i) => { e.className = i < n ? i === n - 1 ? 'on now' : 'on' : ''; }); range.setAttribute('aria-valuetext', `${n} 個月`);
    days.replaceChildren(d.toFixed(2), h('small', {}, ' 天')); say.replaceChildren(`${n} 個月，最接近 `, h('b', {}, whole.toLocaleString('en-US')), ` 個整天，差 ${gap}。`, n === 81 ? '兩邊都走到這裡。' : n === 49 ? '其實 49 個月更準，但兩邊都沒有選它。' : ''); both.classList.toggle('met', n === 81);
    g.fillStyle = '#050506'; g.fillRect(0, 0, W, H); g.font = `500 ${F}px ${SERIF}`; g.textBaseline = 'middle'; for (const v of [0, 6, 12]) { g.strokeStyle = 'rgba(237,235,225,.2)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - 16, Y(v)); g.stroke(); g.fillStyle = SOFT; g.textAlign = 'right'; g.fillText(v ? `${v} 小時` : '剛好', L - 12, Y(v)); }
    for (let k = 1; k <= 81; k++) disc(g, X(k), Y(off(k)), k === n ? (S ? 13 : 10) : S ? 5 : 5, k === n ? RED : k < n ? INK : '#5b5c56'); g.textAlign = 'center'; for (const k of [1, 17, 32, 49, 64, 81]) { g.fillStyle = k === n ? RED : SOFT; g.fillText(String(k), Math.min(X(k), W - F), H - F); }
  }
  const go = (to, from) => { const id = ++trip, T = still() ? 1 : 4200, t0 = performance.now(); let last = 0; requestAnimationFrame(function f(t) { if (id !== trip || !c.isConnected) return; const n = Math.round(mix(from, to, clamp((t - t0) / T))); if (n !== last) draw(last = n); if (n !== to) requestAnimationFrame(f); }); };
  c.onclick = (e) => { const q = c.getBoundingClientRect(); trip++; draw(clamp(Math.round(((e.clientX - q.left) / q.width * W - L) / (W - L - 16) * 81 + .5), 1, 81)); }; c.style.cursor = 'pointer'; draw(12);
  return [h('div', { class: 'sm-count' }, h('div', { class: 'sm-grid', 'aria-hidden': 'true' }, cells), h('div', {}, days, say, range, h('div', { class: 'marks' }, h('button', { type: 'button', class: 'sm-go', onclick: () => go(81, 1) }, '從 1 數到 81'), h('button', { type: 'button', onclick: () => { trip++; draw(49); } }, '看 49 個月')))), both,
    h('h3', { class: 'sm-sub' }, '每個月數，離整天差多少'), c, h('p', { class: 'soft gap-s' }, D.countNote)];
}
function monthRows(D) {
  return h('div', { class: 'hg-rows' }, D.months.map(([a, b, v]) => { const s = (v - MONTH) * 86400, i = h('i'); i.style.left = `${50 + s / 30 * 48}%`; return h('div', { class: 'hg-row' }, h('div', { class: 'vn-who' }, h('b', {}, a), h('span', { class: 'soft' }, b)), h('b', {}, v.toFixed(4)), h('div', { class: 'hg-axis', 'aria-hidden': 'true' }, i), h('span', { class: 'hg-off' }, Math.abs(s) < .1 ? '幾乎沒差' : s < 1 ? '多約半秒' : `多約 ${Math.round(s)} 秒`)); }));
}

/* ---- 日月食 ---- */
function shadows() {
  const S = small(), W = S ? 820 : 1240, H = S ? 560 : 500, c = wide(W, H, '太陽、地球和月亮的位置，以及影子落在哪裡'), g = c.getContext('2d'), F = S ? 30 : 22, eye = canvas(300, 300), q = eye.getContext('2d'), title = h('h3', {}), text = h('p', {}), E = [W * .6, H * .5], RX = S ? 250 : 330, RY = S ? 84 : 78, re = S ? 46 : 44, rm = 15; eye.setAttribute('aria-hidden', 'true');
  const range = h('input', { type: 'range', min: 0, max: 200, 'aria-label': '月亮繞到哪裡', oninput: () => draw(+range.value) }); let line = true;
  function draw(v) {
    range.value = v; const a = Math.PI + v / 200 * 2 * Math.PI, lift = line ? 0 : (S ? 88 : 80), x = E[0] + Math.cos(a) * RX, y = E[1] + Math.sin(a) * -RY + Math.cos(a) * lift, near = v < 100 ? v : 200 - v, full = Math.abs(v - 100), sun = near <= 3, dark = full <= 5, behind = Math.sin(a) > 0;
    g.fillStyle = '#050506'; g.fillRect(0, 0, W, H); const glow = g.createRadialGradient(-60, E[1], 60, -60, E[1], 330); glow.addColorStop(0, 'rgba(255,224,150,1)'); glow.addColorStop(.42, 'rgba(255,196,96,.95)'); glow.addColorStop(.5, 'rgba(255,160,60,.35)'); glow.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = glow; g.fillRect(0, 0, 300, H);
    const cone = (cx, cy, r, len, end, o) => { const k = g.createLinearGradient(cx, 0, cx + len, 0); k.addColorStop(0, `rgba(120,140,190,${o})`); k.addColorStop(1, `rgba(120,140,190,${o * .55})`); g.fillStyle = k; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + len, cy - r * end); g.lineTo(cx + len, cy + r * end); g.lineTo(cx, cy + r); g.fill(); };
    cone(E[0], E[1], re, W - E[0], .5, .42); g.strokeStyle = 'rgba(237,235,225,.4)'; g.lineWidth = 2; g.setLineDash([6, 8]); g.beginPath(); for (let k = 0; k <= 72; k++) { const t = k / 36 * Math.PI, X = E[0] + Math.cos(t) * RX, Y = E[1] - Math.sin(t) * RY + Math.cos(t) * lift; g[k ? 'lineTo' : 'moveTo'](X, Y); } g.stroke(); g.setLineDash([]);
    const ball = (cx, cy, r, lit, shade) => { const k = g.createLinearGradient(cx - r, 0, cx + r, 0); k.addColorStop(0, lit); k.addColorStop(.45, lit); k.addColorStop(.62, shade); k.addColorStop(1, shade); disc(g, cx, cy, r, k); }, earth = () => ball(E[0], E[1], re, '#5fa0e6', '#17263e'), body = () => { if (!(dark && line)) cone(x, y, rm, Math.max(0, RX - (sun && line ? re * .9 : 20)), .22, .5); ball(x, y, rm, dark && line ? '#b4472f' : '#eceadf', dark && line ? '#7c2c1e' : '#43453f'); };
    if (behind) { body(); earth(); } else { earth(); body(); }
    if (sun && line) disc(g, E[0] - re * .93, E[1] + (y - E[1]) * .3, 6, '#050506');
    g.font = `700 ${F}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffc766'; g.fillText('太陽', S ? 60 : 56, H - F * 1.4); g.fillStyle = '#8fc0f4'; g.fillText('地球', E[0], E[1] + re + F); g.fillStyle = INK; g.fillText('月亮', x, y - rm - F * .9);
    // 從地球看
    q.clearRect(0, 0, 300, 300); q.fillStyle = '#050506'; q.fillRect(0, 0, 300, 300); const lit = (1 - Math.cos(v / 200 * 2 * Math.PI)) / 2;
    if (near < 9) { const dx = (v < 100 ? near : -near) * 26, dy = line ? 0 : -118, k = q.createRadialGradient(150, 160, 60, 150, 160, 140); k.addColorStop(0, 'rgba(255,214,130,.8)'); k.addColorStop(1, 'rgba(255,170,70,0)'); q.fillStyle = k; q.fillRect(0, 0, 300, 300); disc(q, 150, 160, 70, '#ffd987'); if (line) disc(q, 150 + dx, 160 + dy, 71, '#0b0c10'); else { q.setLineDash([6, 6]); q.strokeStyle = SOFT; q.lineWidth = 2; q.beginPath(); q.arc(150 + dx, 160 + dy, 70, 0, 7); q.stroke(); q.setLineDash([]); } }
    else { disc(q, 150, 150, 84, '#24262b'); q.fillStyle = dark && line ? '#a8432c' : '#eceadf'; q.save(); q.translate(150, 150); if (v > 100) q.scale(-1, 1); q.beginPath(); q.arc(0, 0, 84, -Math.PI / 2, Math.PI / 2); q.ellipse(0, 0, 84 * Math.abs(2 * lit - 1), 84, 0, Math.PI / 2, -Math.PI / 2, lit < .5); q.fill(); q.restore(); }
    const [t, p] = near < 9 ? line ? sun ? ['日食', '月亮擋住太陽，影子落在地球上。只有影子經過的地方看得到，所以同一個地方很少遇到。'] : ['新月', '月亮快要走到太陽前面了。'] : ['新月，沒有日食', '月亮從太陽的上方經過，影子沒有碰到地球。平常就是這樣。'] : dark ? line ? ['月食', '月亮走進地球的影子，變成暗紅色。那一刻只要看得到月亮的地方，都看得到。'] : ['滿月，沒有月食', '月亮從地球影子的下方經過，照樣很亮。平常就是這樣。'] : [v < 48 ? '眉月' : v < 53 ? '上弦' : v < 100 ? '快要滿月' : v < 148 ? '滿月過後' : v < 153 ? '下弦' : '殘月', '月光是太陽照出來的，所以走到不同的位置，亮的部分就不同。'];
    if (title.textContent !== t) title.textContent = t; if (text.textContent !== p) text.textContent = p; range.setAttribute('aria-valuetext', t);
  }
  const kind = marks('哪一種月份', ['三個排成一線的月份', '平常的月份'], (i) => { line = i === 0; draw(+range.value); }), jump = marks('跳到', ['新月', '滿月'], (i) => { draw(i * 100); }); kind.set(0); draw(100);
  for (const b of jump.children) b.removeAttribute('aria-pressed'); jump.onclick = () => { for (const b of jump.children) b.removeAttribute('aria-pressed'); };
  return [h('div', { class: 'sm-tabs' }, kind, jump), c, h('div', { class: 'vn-ctl' }, range), h('div', { class: 'sm-see', 'aria-live': 'polite' }, eye, h('div', {}, title, text)), h('p', { class: 'soft gap-s' }, '左邊的小圖是從地球看到的樣子。大小和距離沒有照比例，月亮軌道的斜度也畫得比實際大。')];
}
function chances() {
  const S = small(), W = S ? 820 : 1240, F = S ? 28 : 19, H = S ? 300 : 210, c = wide(W, H, '中國 135 個月有 23 次機會，重複三次，等於馬雅 405 個月的 69 次'), g = c.getContext('2d'), L = S ? 100 : 100, R = W - 20, X = (m) => L + m / 405 * (R - L), hue = ['#f3b562', '#e98d6a', '#f3dc9a']; g.fillStyle = '#050506'; g.fillRect(0, 0, W, H); g.font = `700 ${F}px ${SERIF}`; g.textBaseline = 'middle';
  [[0, '中國'], [1, '馬雅']].forEach(([i, name]) => { const y = H * (.27 + i * .42), t = S ? 26 : 20; g.fillStyle = INK; g.textAlign = 'right'; g.fillText(name, L - 18, y); for (let b = 0; b < 3; b++) { g.fillStyle = i ? 'rgba(237,235,225,.1)' : b ? 'rgba(237,235,225,.06)' : 'rgba(255,111,102,.24)'; g.fillRect(X(b * 135) + (i ? 0 : 2), y - t - 6, X(135) - X(0) - (i ? 0 : 4), t * 2 + 12); } for (let k = 1; k <= 69; k++) { g.fillStyle = i ? INK : k <= 23 ? RED : '#7d5a55'; g.fillRect(X(k * 135 / 23) - 2, y - t, S ? 4 : 5, t * 2); } });
  g.fillStyle = SOFT; g.font = `500 ${F}px ${SERIF}`; for (const m of [0, 135, 270, 405]) { g.textAlign = m ? m === 405 ? 'right' : 'center' : 'left'; g.fillText(`${m}${m ? '' : ' 個月'}`, X(m), H - F * .9); } return c;
}

/* ---- 一對什麼 ---- */
function kings(D) {
  const cell = ([k, b, t]) => h('td', { class: k }, b && h('b', {}, b), t); return h('table', { class: 'pn-path sm-king' }, h('thead', {}, h('tr', {}, h('td', {}), ['太陽', '月亮'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, D.kings.map(([n, s, a, b]) => h('tr', {}, h('th', { scope: 'row' }, n, h('div', { class: 'soft' }, s)), cell(a), cell(b)))));
}
const three = (rows) => h('div', { class: 'pn-three' }, rows.map(([a, b, x, y]) => h('div', {}, h('h4', {}, a), h('b', { class: 'vn-name' }, b), h('p', {}, x), y && h('p', { class: 'soft' }, y))));

/** 太陽和月亮一頁。at 是 { places, place, change(i) 換地點重算, back, today(id) 回到「今日」 }。 */
export function pairView(S, sky, at) {
  const look = lookMoon(S, sky), [gift, hurt] = S.tales, tale = (cls, [word, who, text, src]) => h('div', { class: cls }, h('div', { class: 'vn-word' }, word), h('h4', {}, who), h('p', {}, text), h('p', { class: 'soft' }, src));
  return h('div', { class: 'pn vn sm' },
    headOf('太陽和月亮', at.back),
    hero(S, at),
    beat('先看大小', '一樣大，是剛好', sameSize(S), three(S.sizes), h('p', { class: 'gap-s' }, S.sizeNote)),
    beat('同一幅圖', '你看到兔子了嗎', look.el, h('div', { class: 'vn-two sm-tales' }, tale('sm-gift', gift), tale('sm-hurt', hurt)), h('p', { class: 'gap-s' }, S.doubt), h('p', { class: 'soft' }, S.lookEnd)),
    beat('同一個數字', '81 個月，2,392 天', h('p', {}, S.countLead), count81(S), h('h3', { class: 'sm-sub' }, '換算成一個月，差多少'), monthRows(S), h('p', { class: 'soft gap-s' }, S.monthNote)),
    beat('光不見了', '讓影子對齊', shadows(), h('h3', { class: 'sm-sub' }, '多久有一次機會'), chances(), h('p', { class: 'gap-s' }, S.chance), h('p', { class: 'soft' }, S.chanceNote), h('h3', { class: 'sm-sub' }, '有人說對，有人猜錯'), three(S.causes), h('p', { class: 'gap-s' }, S.causeEnd)),
    beat('一對什麼', '月亮不一定是女的', kings(S), h('p', { class: 'gap-s' }, S.kingEnd), h('p', { class: 'soft' }, S.kingNote)),
    beat('太陽裡面', '有一隻烏鴉', three(S.crow), h('p', { class: 'gap-s' }, S.crowEnd), h('p', { class: 'sm-safe' }, h('strong', {}, '絕對不要直接看太陽。'), '日落前也一樣，眼睛受傷時不會痛。')),
    // 換地點時，上面月亮轉的方向也跟著換
    tonight(sky, { ...at, change: async (i) => { const next = await at.change(i); look.move(next); return next; } }, (K) => h('div', {}, h('h4', {}, `${K.place}接下來看得清楚的日月食`),
      h('table', { class: 'sm-next' }, h('tbody', {}, K.eclipses.map((e) => h('tr', { class: e.total ? 'me' : null }, h('th', { scope: 'row' }, e.date.split(/(?<=年 )/).map((t) => h('span', {}, t))), h('td', {}, e.kind), h('td', {}, e.text))))), h('p', { class: 'soft gap-s' }, '時間由程式計算，沒有考慮雲和山。遮得很少的、很淡的「半影月食」沒有列。'))),
    beat('想一想', null, h('p', { class: 'pn-ask' }, S.ask)),
    sourcesOf(S, '太陽和月亮的位置、日月食由天文程式庫計算。月亮全圖：NASA。'),
    h('button', { class: 'main gap', onclick: at.back }, '回到學習'));
}
