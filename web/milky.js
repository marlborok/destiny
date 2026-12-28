/** 銀河：從裡面看、從外面看。座標用銀河座標，單位千秒差距；中心在原點，太陽在 (-8.15, 0)。 */
import { h } from './charts.js';
import { RAD, SERIF, beat, canvas, clamp, dice, disc, headOf, mix, phrases, small, smooth, sourcesOf, still, tonight } from './planets.js';

const SKY = './planets/milky-sky.jpg', CORE_MAP = './planets/milky-core.jpg', FACE = './planets/milky-face.jpg'; // 全天照片、中央的細圖、從外面看的盤面
const LY = 3261.56, R0 = 8.15, HALF = 20;
const unit = (l, b) => [Math.cos(b * RAD) * Math.cos(l * RAD), Math.cos(b * RAD) * Math.sin(l * RAD), Math.sin(b * RAD)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** 赤經、赤緯（J2000，度）→ 銀經、銀緯 */
const POLE = unit(192.85948, 27.12825), CORE = unit(266.40499, -28.93617), SIDE = [POLE[1] * CORE[2] - POLE[2] * CORE[1], POLE[2] * CORE[0] - POLE[0] * CORE[2], POLE[0] * CORE[1] - POLE[1] * CORE[0]];
export const galactic = (ra, de) => { const v = unit(ra, de); return [Math.atan2(dot(v, SIDE), dot(v, CORE)) / RAD, Math.asin(clamp(dot(v, POLE), -1, 1)) / RAD]; };
/** 黃經 → 銀經、銀緯（黃緯 0） */
const ecliptic = (lon) => { const e = 23.4392911 * RAD, l = lon * RAD; return galactic(Math.atan2(Math.sin(l) * Math.cos(e), Math.cos(l)) / RAD, Math.asin(Math.sin(l) * Math.sin(e)) / RAD); };
const got = {}, picture = (src) => got[src] ??= (async () => { const i = new Image(); i.src = src; try { await i.decode(); return i; } catch (e) { delete got[src]; throw e; } })(); // 同一張只下載一次
const loop = (el, step, end) => { let seen = true, last = 0, born = false; const w = new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; }); w.observe(el); requestAnimationFrame(function f(t) { if (el.isConnected) born = true; else if (born) { w.disconnect(); return end?.(); } if (seen) step(t, Math.min(t - last, 100)); last = t; requestAnimationFrame(f); }); };

/* ---- 開頭 ---- */
const VERT = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
const SKYF = 'precision highp float;varying vec2 q;uniform sampler2D t;uniform vec3 R,U,F;uniform vec2 s;uniform float a;void main(){vec3 d=normalize(F+R*q.x*s.x+U*q.y*s.y);float l=atan(d.y,d.x),b=asin(clamp(d.z,-1.,1.));vec3 c=texture2D(t,vec2(.5-l/6.2831853,.5-b/3.14159265)).rgb;gl_FragColor=vec4(c*a,1.);}';
const CAM = 'uniform vec3 R,U,F,C;uniform vec2 s;vec4 cam(vec3 p,float w){vec3 v=p-C*w;return vec4(dot(v,R)/s.x,dot(v,U)/s.y,0.,dot(v,F));}';
const DISCV = `attribute vec2 p;varying vec2 q;${CAM}void main(){q=p;gl_Position=cam(vec3(p*${HALF}.,0.),1.);}`;
const DISCF = 'precision mediump float;varying vec2 q;uniform sampler2D t;uniform float a;void main(){gl_FragColor=vec4(texture2D(t,vec2(q.x*.5+.5,.5-q.y*.5)).rgb*a,1.);}';
const DOTV = `attribute vec3 p;attribute vec4 c;varying vec4 k;uniform float a,w,z;${CAM}void main(){gl_Position=cam(p,w);k=vec4(c.rgb*a,1.);gl_PointSize=c.a*z*mix(1.,clamp(30./max(gl_Position.w,.5),.6,3.),w);}`;
const DOTF = 'precision mediump float;varying vec4 k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k.rgb*exp(-d*d*3.2)*step(d,1.),1.);}';

async function galaxy(D, { view, tagBox, inside, outside, range, far, about, spin, plain }) {
  const [sky, face] = await Promise.all([picture(SKY), picture(FACE)]);
  const gl = view.getContext('webgl', { alpha: false, antialias: false }); if (!gl) throw new Error('webgl');
  const make = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader'); return { p, u: (n) => gl.getUniformLocation(p, n), a: (n) => gl.getAttribLocation(p, n) }; };
  const skyP = make(VERT, SKYF), discP = make(DISCV, DISCF), dotP = make(DOTV, DOTF);
  const tex = (img) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const skyT = tex(sky), discT = tex(face), buf = (a) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return b; };
  const quad = buf([-1, -1, 1, -1, -1, 1, 1, 1]);
  // 盤面上的星：照盤面圖的亮度撒點，給它厚度
  const n = 256, fg = canvas(n, n).getContext('2d', { willReadFrequently: true }); fg.drawImage(face, 0, 0, n, n); const px = fg.getImageData(0, 0, n, n).data, next = dice(11), dots = [];
  while (dots.length < (small() ? 12000 : 26000) * 7) { const x = next() * 2 - 1, y = next() * 2 - 1, k = (Math.floor((.5 - y / 2) * n) * n + Math.floor((x / 2 + .5) * n)) * 4, v = (px[k] + px[k + 1] + px[k + 2]) / 765; if (next() > v * 1.6) continue; const r = Math.hypot(x, y) * HALF, z = (next() < .5 ? -1 : 1) * -Math.log(1 - next() * .98) * (r < 3 ? .42 - r * .09 : .13), g = .3 + next() ** 6 * .9, m = 255 * Math.max(.25, v); dots.push(x * HALF, y * HALF, z, px[k] / m * g * .5, px[k + 1] / m * g * .5, px[k + 2] / m * g * .5, 1.5 + next() * 1.3); }
  const dotB = buf(dots), lit = D.tags.filter((t) => t.star), starB = buf(lit.flatMap(({ star: [ra, de, mag, tint] }) => { const g = clamp(1.1 - mag * .16, .4, 1.2), c = { b: [.8, .9, 1.15], r: [1.2, .75, .5], y: [1.1, 1, .8] }[tint ?? 'b']; return [...unit(...galactic(ra, de)), c[0] * g, c[1] * g, c[2] * g, 9.5 - mag * 1.7]; }));
  // s：0 在地球，1 在外面。轉頭的方向 yaw 兩邊共用
  let s = 0, yaw = 0, tip = 1, lift = 52, drift = !still(), W = 0, H = 0, dirty = true, trip = 0; const DPR = Math.min(devicePixelRatio || 1, 2);
  const labels = D.tags.map((t) => { const el = h('span', { class: t.me ? 'me' : null }, t.name); return { ...t, el, at: t.star ? unit(...galactic(t.star[0], t.star[1])) : t.at }; }); tagBox.replaceChildren(...labels.map((x) => x.el));
  function draw() {
    const w = Math.round(view.clientWidth * DPR), ht = Math.round(view.clientHeight * DPR); if (w !== W || ht !== H) { view.width = W = w; view.height = H = ht; }
    const out = smooth(.28, .96, s), pitch = mix(tip, -lift, out), d = .05 * (Math.exp(6.9 * s) - 1), aim = R0 * (smooth(.3, 1, s) - 1), F = unit(yaw, pitch), Rr = [Math.sin(yaw * RAD), -Math.cos(yaw * RAD), 0], U = [Rr[1] * F[2] - Rr[2] * F[1], Rr[2] * F[0] - Rr[0] * F[2], Rr[0] * F[1] - Rr[1] * F[0]], C = [aim - F[0] * d, -F[1] * d, -F[2] * d];
    const wide = W / H, tx = Math.tan(mix(wide > 1.3 ? 52 : 40, wide > 1.3 ? 30 : 20.5, out) * RAD), size = [tx, tx / wide], away = Math.hypot(C[0] + R0, C[1], C[2]);
    const use = (P) => { gl.useProgram(P.p); gl.uniform3fv(P.u('R'), Rr); gl.uniform3fv(P.u('U'), U); gl.uniform3fv(P.u('F'), F); gl.uniform2fv(P.u('s'), size); if (P !== skyP) gl.uniform3fv(P.u('C'), C); };
    gl.viewport(0, 0, W, H); gl.clearColor(.012, .012, .016, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const near = 1 - smooth(.1, 1.8, away), plate = smooth(.25, 2.4, away), grains = smooth(.1, 1.2, away);
    const flat = (P, t, a) => { use(P); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1f(P.u('a'), a); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(P.a('p')); gl.vertexAttribPointer(P.a('p'), 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const points = (b, count, a, moved) => { use(dotP); gl.uniform1f(dotP.u('a'), a); gl.uniform1f(dotP.u('w'), moved); gl.uniform1f(dotP.u('z'), DPR * (moved ? W / DPR / 900 * .6 + .5 : 1)); gl.bindBuffer(gl.ARRAY_BUFFER, b); const p = dotP.a('p'), c = dotP.a('c'); gl.enableVertexAttribArray(p); gl.enableVertexAttribArray(c); gl.vertexAttribPointer(p, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(c, 4, gl.FLOAT, false, 28, 12); gl.drawArrays(gl.POINTS, 0, count); gl.disableVertexAttribArray(c); };
    if (near > 0) { flat(skyP, skyT, near); points(starB, lit.length, near, 0); }
    if (plate > 0) flat(discP, discT, plate); if (grains > 0) points(dotB, dots.length / 7, grains * .75, 1);
    for (const t of labels) { const v = t.star || t.sky ? t.at : [t.at[0] - C[0], t.at[1] - C[1], t.at[2] - C[2]], z = dot(v, F), x = dot(v, Rr) / size[0] / z, y = dot(v, U) / size[1] / z, show = z > 0 && Math.abs(x) < .97 && Math.abs(y) < .94 ? (t.star || t.sky ? 1 - smooth(.08, .25, s) : smooth(.7, .95, s)) : 0; t.el.style.opacity = show; t.el.style.left = `${50 + x * 50}%`; t.el.style.top = `${50 - y * 50}%`; t.el.classList.toggle('left', t.left ?? x > .55); }
    const ly = away * LY; far.textContent = s < .01 ? '你在地球上' : `離地球約 ${ly < 10000 ? `${(ly < 1000 ? Math.round(ly / 10) * 10 : Math.round(ly / 100) * 100).toLocaleString()} ` : `${(ly / 10000).toFixed(1)} 萬`}光年`;
    range.value = s; inside.setAttribute('aria-pressed', String(s < .02)); outside.setAttribute('aria-pressed', String(s > .98)); spin.hidden = s < .9; spin.textContent = drift ? '停止轉動' : '開始轉動';
  }
  const say = () => { about.textContent = s < .5 ? D.inside : D.outside; };
  const fly = (to) => { const id = ++trip, from = s, y0 = yaw, home = Math.round(yaw / 360) * 360, t0 = performance.now(), T = still() ? 1 : 5200 * Math.max(.3, Math.abs(to - from)); requestAnimationFrame(function f(t) { if (id !== trip || !view.isConnected) return; const k = clamp((t - t0) / T), e = k * k * (3 - 2 * k); s = mix(from, to, e); yaw = mix(y0, home, smooth(0, .5, k)); tip = to ? tip : mix(tip, 1, e); dirty = true; if (k < 1) requestAnimationFrame(f); else say(); }); };
  inside.onclick = () => { fly(0); }; outside.onclick = () => { fly(1); }; range.oninput = () => { trip++; s = +range.value; say(); dirty = true; }; spin.onclick = () => { drift = !drift; dirty = true; };
  let held = null; view.onpointerdown = (e) => { held = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); }; view.onpointerup = view.onpointercancel = () => { held = null; };
  view.onpointermove = (e) => { if (!held) return; const dx = e.clientX - held[0], dy = e.clientY - held[1], k = 90 / view.clientWidth; held = [e.clientX, e.clientY]; yaw += dx * k; if (e.pointerType === 'mouse') { if (s < .5) tip = clamp(tip + dy * k, -70, 70); else lift = clamp(lift + dy * k, 8, 88); } dirty = true; };
  new ResizeObserver(() => { dirty = true; }).observe(view); say(); view.dataset.ready = '1';
  loop(view, (t, dt) => { if (s > .9 && drift && !held) { yaw += dt * .0022; dirty = true; } if (dirty) { dirty = false; draw(); } }, () => gl.getExtension('WEBGL_lose_context')?.loseContext());
  view.addEventListener('webglcontextlost', () => { if (view.isConnected) plain(); });
}

/* ---- 天空的一塊：左邊是銀經增加的方向；細圖只有中央那一塊 ---- */
const patch = (g, sky, l0, b0, wide, light = 1) => { const { width: w, height: ht } = g.canvas, k = w / wide, at = (l, b) => [w / 2 - ((((l - l0 + 180) % 360) + 360) % 360 - 180) * k, ht / 2 - (b - b0) * k]; const L = l0 > 180 ? l0 - 360 : l0, fine = sky.width < 1600, p = fine ? 25 : sky.width / 360; g.globalAlpha = light; g.imageSmoothingQuality = 'high'; g.drawImage(sky, ((fine ? 30 : 180) - L - wide / 2) * p, ((fine ? 18 : 90) - b0 - ht / k / 2) * p, wide * p, ht / k * p, 0, 0, w, ht); g.globalAlpha = 1; return { at, k }; };
const words = (g, text, x, y, size, fill = '#edebe1', align = 'center') => { g.font = `700 ${size}px ${SERIF}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineWidth = size / 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,5,6,.85)'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); };
const spark = (g, x, y, r, c = '#fff') => { const q = g.createRadialGradient(x, y, 0, x, y, r * 4); q.addColorStop(0, c); q.addColorStop(.2, c); q.addColorStop(.32, 'rgba(200,215,255,.25)'); q.addColorStop(1, 'rgba(200,215,255,0)'); g.fillStyle = q; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); };

/* ---- 一條光帶，幾個名字 ---- */
function names(D) {
  const c = h('canvas', { class: 'mw-strip', width: 1400, height: 460, role: 'img', 'aria-label': '同一段銀河，選一種說法會換一種畫法' }), g = c.getContext('2d'), say = h('div', { class: 'mw-say', 'aria-live': 'polite' });
  let mode = 0, base = null, lens = [560, 250], old = -1; const next = dice(23), walkers = Array.from({ length: 70 }, () => [next(), next() * 2 - 1, .5 + next()]), tiny = Array.from({ length: 1500 }, () => [next(), next(), next()]);
  const tabs = D.names.map(([key, name], i) => h('button', { type: 'button', onclick: () => pick(i) }, name));
  function pick(i) { mode = i; old = -1; c.style.objectPosition = D.names[i][0] === 'dark' ? '90% 50%' : ''; tabs.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); say.replaceChildren(h('strong', {}, D.names[i][2]), h('ul', { class: 'plain' }, D.names[i][3].map(([who, t]) => h('li', {}, h('b', {}, who), t)))); }
  const tint = (color, how) => { g.globalCompositeOperation = how; g.fillStyle = color; g.fillRect(0, 0, 1400, 460); g.globalCompositeOperation = 'source-over'; };
  function draw(t) {
    const key = D.names[mode][0], at = base.at; g.drawImage(base.c, 0, 0);
    if (key === 'river' || key === 'road') {
      tint(key === 'river' ? 'rgb(70,140,210)' : 'rgb(225,170,95)', 'color'); g.globalCompositeOperation = 'lighter';
      for (const [a, b, v] of walkers) { const f = (a + (still() ? 0 : t * (key === 'river' ? .000022 : .000009)) * v) % 1, x = f * 1400, y = 235 + b * (key === 'river' ? 62 : 26) + Math.sin(f * 9 + a * 6) * 14, e = Math.sin(f * Math.PI); if (key === 'river') { g.strokeStyle = `rgba(150,215,255,${.55 * e})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 22 * v, y + 2); g.quadraticCurveTo(x, y - 3, x + 22 * v, y); g.stroke(); } else { const q = g.createRadialGradient(x, y, 0, x, y, 13); q.addColorStop(0, `rgba(255,236,190,${.95 * e})`); q.addColorStop(.25, `rgba(255,190,100,${.5 * e})`); q.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = q; g.fillRect(x - 13, y - 13, 26, 26); } }
      g.globalCompositeOperation = 'source-over';
    } else if (key === 'milk') { g.save(); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(14px) grayscale(1)'; g.globalAlpha = .95; g.drawImage(c, 0, 0); g.restore(); tint('rgba(255,248,236,1)', 'multiply'); }
    else if (key === 'star') {
      const [x, y] = lens, r = 128; tint('rgba(110,110,120,1)', 'multiply'); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = '#07080c'; g.fillRect(x - r, y - r, 2 * r, 2 * r); const rich = Math.exp(-(((y - 230) / 105) ** 2)); g.globalAlpha = .35; g.drawImage(c, x - 30, y - 30, 60, 60, x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1;
      for (let i = 0; i < 160 + 1340 * rich; i++) { const [a, b, m] = tiny[i], X = x - r + ((a * 2 * r - x * 2.2) % (2 * r) + 2 * r) % (2 * r), Y = y - r + ((b * 2 * r - y * 2.2) % (2 * r) + 2 * r) % (2 * r), s = .5 + m ** 7 * 2.6; g.fillStyle = m > .93 ? '#ffd9b0' : m > .8 ? '#cfe0ff' : `rgba(235,235,245,${.35 + m * .6})`; g.beginPath(); g.arc(X, Y, s, 0, 7); g.fill(); }
      g.restore(); g.strokeStyle = '#edebe1'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    } else if (key === 'dark') {
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .4; g.drawImage(c, 0, 0); g.restore(); g.strokeStyle = 'rgba(255,111,102,.95)'; g.lineWidth = 4; g.lineJoin = g.lineCap = 'round';
      for (const line of D.emu) { g.beginPath(); line.forEach(([l, b], i) => { const [x, y] = at(l, b); if (!i) return g.moveTo(x, y); const [px, py] = at(...line[i - 1]); g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); if (i === line.length - 1) g.lineTo(x, y); }); g.stroke(); }
      for (const [ra, de] of D.eyes) { const [x, y] = at(...galactic(ra, de)); spark(g, x, y, 5); for (const [color, wide] of [['rgba(5,5,6,.85)', 8], ['#ffd166', 4]]) { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke(); } }
      const e = at(...galactic(...D.eyes[0])); words(g, '駱馬的眼睛', e[0] + 18, e[1] - 66, 28, '#ffd166'); const q = at(346, 0); words(g, '鴯鶓', q[0], q[1] + 118, 32, '#ff8a80');
    }
  }
  const move = (e) => { if (D.names[mode][0] !== 'star') return; const q = c.getBoundingClientRect(), k = 460 / q.height; lens = [clamp(700 + (e.clientX - q.left - q.width / 2) * k, 130, 1270), clamp((e.clientY - q.top) * k, 60, 400)]; old = -1; }; c.onpointermove = move; c.onpointerdown = move;
  pick(0); picture(SKY).then((i) => { const b = canvas(1400, 460); base = { c: b, at: patch(b.getContext('2d'), i, 5, 0, 150).at }; /* 大照片只縮一次 */ loop(c, (t) => { const moving = mode < 2 && !still(); if (moving ? t - old > 30 : old < 0) { old = t; draw(t); } }); }, () => {});
  return [h('div', { class: 'marks', role: 'group', 'aria-label': '選一種說法' }, tabs), c, say];
}

/* ---- 七夕 ---- */
function seventh(D) {
  const c = h('canvas', { class: 'mw-seven', width: 1000, height: 620, role: 'img', 'aria-label': '織女星和牛郎星隔著銀河；選年代，會加上那時的說法' }), g = c.getContext('2d'), side = h('div', { class: 'mw-tale', 'aria-live': 'polite' }); let sky = null, now = 0;
  const [vega, altair] = [galactic(279.2347, 38.7837), galactic(297.6958, 8.8683)], tabs = D.seven.map(([t], i) => h('button', { type: 'button', onclick: () => pick(i) }, t));
  function draw() {
    if (!sky) return; g.fillStyle = '#050506'; g.fillRect(0, 0, 1000, 620);
    if (now === 4) { // 三個點的真實距離，照比例畫
      const k = 19, e = [130, 520], turn = -52 * RAD, a = [e[0] + 16.73 * k * Math.cos(turn + 34.2 * RAD), e[1] + 16.73 * k * Math.sin(turn + 34.2 * RAD)], v = [e[0] + 25.04 * k * Math.cos(turn), e[1] + 25.04 * k * Math.sin(turn)];
      for (const [p, q, col, dash] of [[e, a, '#aeaea4', []], [e, v, '#aeaea4', []], [a, v, '#ff6f66', [12, 9]]]) { g.strokeStyle = col; g.lineWidth = col === '#ff6f66' ? 5 : 2; g.setLineDash(dash); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); } g.setLineDash([]);
      spark(g, ...v, 14); spark(g, ...a, 12); disc(g, ...e, 9, '#6fa8dc'); words(g, '地球', e[0], e[1] + 36, 30); words(g, '織女星', v[0] + 28, v[1] - 6, 34, '#edebe1', 'left'); words(g, '牛郎星', a[0] + 28, a[1] + 8, 34, '#edebe1', 'left');
      words(g, '25 光年', (e[0] + v[0]) / 2 - 78, (e[1] + v[1]) / 2 - 10, 28, '#aeaea4'); words(g, '16.7 光年', (e[0] + a[0]) / 2 + 24, (e[1] + a[1]) / 2 + 36, 28, '#aeaea4'); words(g, '14.6 光年', (a[0] + v[0]) / 2 + 88, (a[1] + v[1]) / 2, 34, '#ff8a80'); return;
    }
    const { at } = patch(g, sky, 57, 5, 78), v = at(...vega), a = at(...altair), m = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)]; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .8; g.drawImage(c, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (now === 1) { g.strokeStyle = '#edebe1'; g.lineWidth = 3; g.setLineDash([3, 13]); g.lineCap = 'round'; for (const [p, q] of [[v, m(v, a, .4)], [a, m(a, v, .24)]]) { g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); } g.setLineDash([]); }
    if (now === 2) { const q = g.createLinearGradient(...v, ...a); q.addColorStop(0, '#fff'); q.addColorStop(.5, '#ff6f66'); q.addColorStop(1, '#fff'); g.strokeStyle = q; g.lineWidth = 5; g.beginPath(); g.moveTo(...v); g.lineTo(...a); g.stroke(); const p = m(v, a, .55); spark(g, p[0] - 9, p[1], 8); spark(g, p[0] + 9, p[1], 8); words(g, '七月七日', p[0] + 34, p[1] - 26, 34, '#ff8a80', 'left'); }
    if (now === 3) { const [x, y] = at(36, -1.6); g.strokeStyle = '#ffd08a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 46, y); g.lineTo(x + 46, y); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(x - 6, y - 4); g.lineTo(x - 6, y - 40); g.stroke(); disc(g, x - 6, y - 48, 8, '#ffd08a'); g.setLineDash([2, 12]); g.beginPath(); g.moveTo(x - 60, y); g.quadraticCurveTo((x + a[0]) / 2, y + 40, a[0] + 26, a[1] + 14); g.stroke(); g.setLineDash([]); words(g, '木筏', x + 4, y + 36, 30, '#ffd08a'); }
    spark(g, ...v, 15); spark(g, ...a, 13); words(g, '織女', v[0], v[1] - 44, 38); words(g, '牽牛', a[0], a[1] + 46, 38);
  }
  function pick(i) { now = i; tabs.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); const [, title, quote, text, src] = D.seven[i]; side.replaceChildren(h('h3', {}, title), quote && h('blockquote', { class: 'mw-quote' }, quote), h('p', {}, text), h('p', { class: 'soft' }, src)); draw(); }
  pick(0); picture(SKY).then((x) => { sky = x; draw(); }, () => {});
  return [h('div', { class: 'marks', role: 'group', 'aria-label': '選年代' }, tabs), h('div', { class: 'mw-pair' }, c, side)];
}

/* ---- 天河的源頭：尾和箕之間 ---- */
function source(D) {
  const c = h('canvas', { class: 'mw-local', width: 1000, height: 560, role: 'img', 'aria-label': '尾宿、箕宿、斗宿和銀河中心的位置' }), g = c.getContext('2d');
  picture(CORE_MAP).then((sky) => {
    const { at } = patch(g, sky, 358, -3.5, 50); g.fillStyle = 'rgba(5,5,6,.2)'; g.fillRect(0, 0, 1000, 560);
    for (const [name, stars, [dx, dy]] of D.lodges) { const p = stars.map(([ra, de]) => at(...galactic(ra, de))); g.strokeStyle = 'rgba(237,235,225,.75)'; g.lineWidth = 3; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); p.forEach((q) => disc(g, ...q, 6, '#fff')); const m = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]); words(g, name, m[0] + dx, m[1] + dy, 44); }
    const [x, y] = at(0, 0); g.strokeStyle = '#ff6f66'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 20, 0, 7); g.stroke(); disc(g, x, y, 5, '#ff6f66'); words(g, '銀河中心', x, y - 46, 32, '#ff8a80');
  }, () => {});
  return c;
}

/* ---- 2012 年對齊了嗎 ---- */
export const solstice = (year) => { const lon = 270 - (year - 2000) * 50.29 / 3600, [l, b] = ecliptic(lon), core = [266.8395, -5.5361]; return { l, b, along: Math.abs(lon - core[0]), apart: Math.acos(clamp(dot(unit(l, b), CORE_G), -1, 1)) / RAD, plane: Math.abs(b) }; }, CORE_G = [1, 0, 0];
function aligned(D) {
  const c = h('canvas', { class: 'mw-local', width: 1000, height: 520, role: 'img', 'aria-label': '冬至的太陽和銀河中心相對的位置' }), g = c.getContext('2d'), year = h('strong', {}), read = h('dl', { class: 'mw-read' }), range = h('input', { type: 'range', min: 1000, max: 3000, step: 1, value: 2012, 'aria-label': '年份' }); let sky = null;
  const quick = D.years.map(([y, t]) => h('button', { type: 'button', onclick: () => { range.value = y; draw(); } }, t));
  function draw() {
    const y = +range.value, S = solstice(y); year.textContent = `${y} 年冬至`; quick.forEach((b, i) => b.setAttribute('aria-pressed', String(D.years[i][0] === y)));
    read.replaceChildren(...[['離銀河中心', `${S.apart.toFixed(1)} 度`], ['離盤面的中線', S.plane < .27 ? '壓在線上' : `${S.plane.toFixed(1)} 度`]].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))); range.setAttribute('aria-valuetext', `${y} 年，離銀河中心 ${S.apart.toFixed(1)} 度`); if (!sky) return;
    const { at, k } = patch(g, sky, 4.5, 1, 40); g.fillStyle = 'rgba(5,5,6,.2)'; g.fillRect(0, 0, 1000, 520);
    g.strokeStyle = 'rgba(237,235,225,.8)'; g.lineWidth = 2; g.setLineDash([10, 9]); g.beginPath(); g.moveTo(...at(24.5, 0)); g.lineTo(...at(-15.5, 0)); g.stroke(); g.setLineDash([]); words(g, '盤面的中線', 190, at(0, 0)[1] + 28, 26);
    g.strokeStyle = 'rgba(255,205,110,.7)'; g.lineWidth = 2; g.beginPath(); for (let Y = 1000; Y <= 3000; Y += 100) { const p = solstice(Y); Y === 1000 ? g.moveTo(...at(p.l, p.b)) : g.lineTo(...at(p.l, p.b)); } g.stroke();
    const a = at(S.l, S.b), z = at(0, 0); g.strokeStyle = '#ff6f66'; g.lineWidth = 3; g.setLineDash([4, 8]); g.beginPath(); g.moveTo(...a); g.lineTo(...z); g.stroke(); g.setLineDash([]); g.lineWidth = 5; g.beginPath(); g.arc(...z, 16, 0, 7); g.stroke(); disc(g, ...z, 4, '#ff6f66'); words(g, '銀河中心', z[0] + 30, z[1] + 38, 30, '#ff8a80');
    const q = g.createRadialGradient(...a, 0, ...a, 46); q.addColorStop(0, 'rgba(255,220,130,.8)'); q.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = q; g.fillRect(a[0] - 46, a[1] - 46, 92, 92); disc(g, ...a, .266 * k, '#fff3c8'); words(g, '太陽', a[0], a[1] - 38, 30, '#ffe2a0');
  }
  range.oninput = draw; draw(); picture(CORE_MAP).then((x) => { sky = x; draw(); }, () => {});
  return h('div', { class: 'mw-align' }, c, h('div', { class: 'so-time' }, year, h('div', { class: 'marks', role: 'group', 'aria-label': '選年份' }, quick), range), read);
}

const three3 = (rows) => h('div', { class: 'pn-three' }, rows.map(([a, b, x, y]) => h('div', {}, h('h4', {}, a), h('b', { class: 'vn-name' }, b), h('p', {}, x), y && h('p', { class: 'soft' }, y))));

/** 銀河一頁。sky 是今天的計算結果；at 是 { places, place, change(i) 換地點重算, back }。 */
export function milkyView(D, sky, at) {
  const view = h('canvas', { role: 'img', 'aria-label': '銀河：可以從地球看，也可以飛到外面看。拖動可以轉頭' }), tagBox = h('div', { class: 'pn-tags', 'aria-hidden': 'true' }), button = (t, c) => h('button', { type: 'button', class: c }, t);
  const parts = { view, tagBox, inside: button('從裡面看'), outside: button('從外面看', 'main'), range: h('input', { type: 'range', min: 0, max: 1, step: .002, value: 0, 'aria-label': '往外退' }), far: h('strong', {}), about: h('p', { class: 'mw-about', 'aria-live': 'polite' }, '正在畫銀河……'), spin: h('button', { type: 'button', class: 'pn-spin', hidden: true }) };
  parts.plain = () => { view.replaceWith(h('img', { src: SKY, alt: '從地球看出去的銀河，一條橫過天空的光帶' }), h('img', { src: FACE, alt: '從外面看的銀河盤面' })); tagBox.remove(); parts.range.parentElement.remove(); parts.about.textContent = '這台裝置不能轉動畫面，先放兩張圖：上面是從裡面看，下面是從外面看。'; };
  setTimeout(() => galaxy(D, parts).catch(parts.plain));
  return h('div', { class: 'pn vn mw' },
    headOf('銀河', at.back),
    h('section', { class: 'mw-hero' }, h('div', { class: 'mw-view' }, view, tagBox, parts.spin), h('div', { class: 'mw-ctl' }, h('div', { class: 'marks' }, parts.inside, parts.outside), parts.far, parts.range), h('div', { class: 'mw-cap' }, h('div', {}, h('p', { class: 'pn-title' }, phrases(D.title)), parts.about), h('dl', {}, D.facts.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))), h('p', { class: 'soft mw-drawn' }, D.drawn)),
    beat('同一條光帶', '有人看見河，有人看見路', names(D), h('p', { class: 'ea-both' }, D.namesEnd), h('p', { class: 'soft' }, D.namesNote)),
    beat('它是什麼', '推理對了，答案還是錯了', h('p', {}, D.guessIntro), h('table', { class: 'pn-path mw-guess' }, h('thead', {}, h('tr', {}, ['誰', '怎麼說', '今天看'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, D.guesses.map(([a, b, x]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b), h('td', {}, x))))), h('p', { class: 'gap-s' }, D.guessEnd), h('p', { class: 'soft' }, D.guessNote)),
    beat('怎麼知道的', '住在屋子裡，畫出屋子的樣子', h('ol', { class: 'mw-steps' }, D.steps.map(([y, t, x]) => h('li', {}, h('b', {}, y), h('div', {}, h('h4', {}, t), h('p', {}, x))))), h('p', { class: 'ea-both' }, D.stepsEnd)),
    beat('七夕', '一條河，兩顆星', seventh(D), h('p', { class: 'soft gap-s' }, D.sevenNote)),
    beat('天河的源頭', '在尾和箕之間', h('blockquote', { class: 'ea-sutra' }, D.sutra), h('p', {}, D.sutraText), source(D), h('p', { class: 'gap-s' }, D.sourceText), h('p', {}, h('b', {}, D.sourceEnd)), h('p', { class: 'soft' }, D.sourceNote)),
    beat('流傳的說法', '2012 年，對齊了嗎', h('p', {}, D.alignIntro), aligned(D), three3(D.align), h('p', { class: 'soft gap-s' }, D.alignNote)),
    beat('各派的盤裡', '沒有銀河', h('table', { class: 'pn-path ea-chart' }, h('tbody', {}, D.charts.map(([a, b, t]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', { class: 'all' }, b), h('td', {}, t))))), h('p', { class: 'soft gap-s' }, D.chartNote)),
    tonight(sky, at, (K) => h('div', { class: 'vn-two ea-more' }, K.more.map(([a, b]) => h('div', {}, h('h4', {}, a), h('p', {}, b))))),
    beat('想一想', null, h('p', { class: 'pn-ask' }, D.ask)),
    sourcesOf(D, '星星的位置、距離、日期和角度由程式計算；星星的座標取自依巴谷星表。夜空照片：ESO/S. Brunier，CC BY 4.0，經本專案轉正、縮小並調亮。從外面看的盤面由程式畫成。'),
    h('button', { class: 'main gap', onclick: at.back }, '回到學習'));
}
