/** 行星的故事：會轉的星球、今晚的天空、軌道，以及火星那一頁。金星在 venus.js，共用這裡的畫法。 */
import { h } from './charts.js';

export const RAD = Math.PI / 180, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, small = () => innerWidth < 600;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const dice = (x) => () => (x = (x * 16807) % 2147483647) / 2147483647; // 固定的亂數，每次畫出來都一樣
export const canvas = (w, ht) => Object.assign(document.createElement('canvas'), { width: w, height: ht });
export const disc = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
export const SERIF = '"Noto Serif TC", "Source Han Serif TC", "Songti TC", "PMingLiU", serif';

/* 星球表面的紋理 */
const P = new Uint8Array(512); { const next = dice(7), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z), at = (a, b, c) => P[P[P[(X + a) & 255] + ((Y + b) & 255)] + ((Z + c) & 255)] / 255;
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z, n) => { let sum = 0, a = .5; for (let i = 0; i < n; i++) { sum += a * noise(x, y, z); x = x * 2.03 + 5; y = y * 2.03 + 9; z = z * 2.03 + 3; a *= .5; } return sum / (1 - a); };
export const LIGHT = (() => { const v = [-.46, .3, .83], n = Math.hypot(...v); return v.map((a) => a / n); })();

/** 讀一張星球全圖（原圖中央是經度 0 度），轉成左緣是 0 度的顏色表。每張只讀一次。 */
const maps = {};
export const mapOf = (name) => maps[name] ??= (async () => {
  const w = 2048, ht = 1024, img = new Image(); img.src = `./planets/${name}.jpg`; await img.decode();
  const g = canvas(w, ht).getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, ht);
  const d = g.getImageData(0, 0, w, ht).data, tex = new Uint8ClampedArray(w * ht * 3);
  for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) { const a = (y * w + (x + w / 2) % w) * 4, b = (y * w + x) * 3; tex[b] = d[a]; tex[b + 1] = d[a + 1]; tex[b + 2] = d[a + 2]; }
  return { img, tex, w, ht };
})().catch((e) => { delete maps[name]; throw e; });

/**
 * 會轉的星球。o：r 半徑比例、pitch／roll 傾角、light(l, z) 明暗、haze 大氣邊緣、glow 光暈、speed 每毫秒轉幾圈、places 地名、left 哪些地名放左邊、after 每畫一格後做的事。
 * look：{ skin: 現在的顏色表, next: 要換成的顏色表, blend: 換了多少, names: 地名的濃淡 }
 */
export function sphere({ stage, tagBox, spin }, o, look) {
  const N = small() ? 440 : 720, R = N * o.r, cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), cr = Math.cos(o.roll), sr = Math.sin(o.roll); stage.width = stage.height = N;
  const g = stage.getContext('2d'), v = new Float32Array(N * N).fill(-1), u = new Float32Array(N * N), lit = new Float32Array(N * N), haze = new Float32Array(N * N), frame = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5 - N / 2) / R, y = (N / 2 - j - .5) / R, d = x * x + y * y, k = j * N + i; if (d >= 1) continue;
    const z = Math.sqrt(1 - d), X = x * cr + y * sr, y1 = y * cr - x * sr, Y = y1 * cp + z * sp, Z = z * cp - y1 * sp, l = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];
    v[k] = clamp(.5 - Math.asin(clamp(Y, -1, 1)) / Math.PI, 0, .99999); u[k] = Math.atan2(X, Z) / (2 * Math.PI) + 1; lit[k] = o.light(l, z); haze[k] = o.haze ? (1 - z) ** 4 * smooth(-.1, .7, l) * o.haze : 0; frame.data[k * 4 + 3] = 255 * clamp((1 - Math.sqrt(d)) * R + .5);
  }
  const glow = g.createRadialGradient(N * .48, N * .485, R * .96, N * .48, N * .485, R * 1.09); glow.addColorStop(0, `rgba(${o.glow},.32)`); glow.addColorStop(1, `rgba(${o.glow},0)`);
  let turn = o.start, on = !still(), seen = true, held = null, trip = 0, last = 0, cost = 0, picked = -1; // turn：正對我們的經度，單位是圈；cost：畫一格的毫秒數
  const tags = o.places.map((p) => h('span', {}, p[2])); tagBox.replaceChildren(...tags);
  /** 經緯度 → 球面上的位置；第三個值大於 0 才在正面。 */
  const spot = (lon, lat) => { const d = lon * RAD - turn * 2 * Math.PI, c = Math.cos(lat * RAD), X = c * Math.sin(d), Y = Math.sin(lat * RAD), Z = c * Math.cos(d), y1 = Y * cp - Z * sp; return [X * cr - y1 * sr, X * sr + y1 * cr, Y * sp + Z * cp]; };
  function paint({ tex, w, ht }, amount, fresh) {
    const out = frame.data, t = turn - Math.floor(turn);
    for (let k = 0; k < v.length; k++) {
      if (v[k] < 0) continue;
      let c = u[k] + t; c = (c - Math.floor(c)) * w; const a = Math.floor(c) % w, f = c - Math.floor(c), row = Math.floor(v[k] * ht) * w, p = (row + a) * 3, q = (row + (a + 1) % w) * 3, s = lit[k] * amount, z = haze[k] * amount, e = k * 4;
      const red = mix(tex[p], tex[q], f) * s + z, green = mix(tex[p + 1], tex[q + 1], f) * s + z * .8, blue = mix(tex[p + 2], tex[q + 2], f) * s + z * .7;
      if (fresh) { out[e] = red; out[e + 1] = green; out[e + 2] = blue; } else { out[e] += red; out[e + 1] += green; out[e + 2] += blue; }
    }
  }
  function draw() {
    const began = performance.now(), b = look.next ? look.blend : 0; if (b < 1) paint(look.skin, 1 - b, true); if (b > 0) paint(look.next, b, b >= 1);
    g.putImageData(frame, 0, 0); g.globalCompositeOperation = 'destination-over'; g.fillStyle = glow; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-over';
    o.places.forEach(([lon, lat], i) => { const [x, y, z] = spot(lon, lat), t = tags[i]; t.style.left = `${50 + x * R / N * 100}%`; t.style.top = `${50 - y * R / N * 100}%`; t.style.opacity = smooth(.12, .38, z) * look.names; t.className = `${i === picked ? 'me' : ''}${x > .35 || o.left?.includes(i) ? ' left' : ''}`; });
    o.after?.(spot, picked); cost = performance.now() - began;
  }
  const label = () => { spin.textContent = on ? '停止轉動' : '開始轉動'; };
  /** 慢慢變化；途中有新的動作就停。 */
  const ease = (ms, step) => { const id = ++trip, t0 = performance.now(), T = still() ? 1 : ms; return new Promise((done) => requestAnimationFrame(function f(t) { if (id !== trip || !stage.isConnected) return done(false); const k = clamp((t - t0) / T); step(k * k * (3 - 2 * k)); draw(); k < 1 ? requestAnimationFrame(f) : done(true); })); };
  /** 走最短的方向轉到某個經度。 */
  const goTo = (lon) => { on = false; label(); const from = turn; let d = lon / 360 - from; d -= Math.round(d); return ease(1100, (k) => { turn = from + d * k; }); };
  spin.onclick = () => { trip++; on = !on; label(); }; label(); spin.hidden = false;
  stage.onpointerdown = (e) => { held = e.clientX; stage.setPointerCapture(e.pointerId); };
  stage.onpointermove = (e) => { if (held === null) return; trip++; turn -= (e.clientX - held) / stage.clientWidth * N / R / (2 * Math.PI); held = e.clientX; o.settle?.(); draw(); };
  stage.onpointerup = stage.onpointercancel = () => { held = null; };
  const watch = new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; }); watch.observe(stage);
  draw();
  // 離開這一頁就停下來
  requestAnimationFrame(function tick(t) { if (!stage.isConnected) return watch.disconnect(); if (on && seen && held === null && t - last > Math.max(45, cost * 2.5)) { turn += Math.min(t - last, 200) * o.speed; last = t; draw(); } requestAnimationFrame(tick); });
  return { draw, ease, goTo, choose: (i) => { picked = i; }, facing: () => turn * 360 };
}
/** 地名按鈕：按了就轉過去，並說明。 */
export const placeButtons = (where, about, places, go) => where.replaceChildren(...places.map(([, , name, text], i) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => {
  for (const b of where.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); about.replaceChildren(h('strong', {}, name), text); go(i);
} }, name)));

/** 火星：地名、拖動、點攤平的全圖都能轉。 */
async function marsGlobe(S, parts) {
  const { where, about, map } = parts, skin = await mapOf('mars-map'), flat = canvas(1024, 512); flat.getContext('2d').drawImage(skin.img, 0, 0, 1024, 512);
  const veil = canvas(128, 64), vg = veil.getContext('2d'), vi = vg.createImageData(128, 64), pg = map.getContext('2d');
  const after = (spot, picked) => {
    for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) vi.data[(j * 128 + i) * 4 + 3] = 165 * (1 - smooth(-.03, .1, spot((i + .5) * 360 / 128 - 180, 90 - (j + .5) * 180 / 64)[2]));
    vg.putImageData(vi, 0, 0); pg.imageSmoothingQuality = 'high'; pg.drawImage(flat, 0, 0); pg.drawImage(veil, 0, 0, 1024, 512);
    S.places.forEach(([lon, lat], i) => { pg.strokeStyle = '#17181a'; pg.lineWidth = 3; disc(pg, ((lon + 180) % 360) / 360 * 1024, Math.max(16, (90 - lat) / 180 * 512), i === picked ? 13 : 8, i === picked ? '#e23b33' : '#edebe1'); pg.stroke(); });
  };
  const ball = sphere(parts, { r: .453, pitch: .36, roll: -.42, light: (l, z) => (smooth(-.12, .95, l) * 1.14 + .02) * (.74 + .26 * z), haze: 90, glow: '240,150,105', speed: -.0000107, start: 292 / 360, places: S.places, after }, { skin, names: 1 });
  placeButtons(where, about, S.places, (i) => { ball.choose(i); ball.goTo(S.places[i][1] > 80 ? ball.facing() : S.places[i][0]); });
  map.onclick = (e) => { const q = map.getBoundingClientRect(); ball.goTo((e.clientX - q.left) / q.width * 360 + 180); };
}

/** 其他行星的小圖：電腦畫的示意。 */
function planetIcon(c, name, skin) {
  const { tex, w: TW, ht: TH } = skin ?? {};
  const g = c.getContext('2d'), size = 140, m = size / 2, img = new ImageData(size, size);
  const craters = () => { const next = dice(31), pits = Array.from({ length: 85 }, () => { const a = next() * 6.283, b = next() * 2 - 1, r = Math.sqrt(1 - b * b); return [r * Math.cos(a), b, Math.abs(r * Math.sin(a)), .03 + next() ** 3 * .17]; }); return (x, y, z) => { let v = 128 + (fbm(x * 5, y * 5, z * 5, 5) - .5) * 110; for (const [a, b, e, r] of pits) { const q = Math.hypot(x - a, y - b, z - e) / r; if (q < 1.25) v += q < .9 ? (x - a - y + b) / r * 34 - 12 : 20 * (1 - Math.abs(q - 1.05) * 5); } return [v * 1.03, v, v * .95]; }; };
  const [r, tilt, paint] = {
    mars: [56, -.42, tex && ((x, y, z) => { const u = ((Math.floor(Math.atan2(x, z) / (2 * Math.PI) * TW + TW / 6) % TW) + TW) % TW, v = Math.min(TH - 1, Math.floor((.5 - Math.asin(clamp(y, -1, 1)) / Math.PI) * TH)), k = (v * TW + u) * 3; return [tex[k], tex[k + 1], tex[k + 2]]; })],
    jupiter: [62, -.06, (x, y, z) => { const b = Math.sin((y + (fbm(x * 4, y * 14, z * 4, 4) - .5) * .13) * 21) * .5 + .5, c1 = mix3([236, 222, 196], [176, 122, 84], smooth(.45, .95, b) * (.55 + fbm(x * 6, y * 30, z * 6, 3) * .6) * smooth(.95, .5, Math.abs(y))); return mix3(c1, [190, 88, 58], smooth(1.3, .5, ((x - .34) / .19) ** 2 + ((y + .36) / .1) ** 2)); }],
    saturn: [38, -.3, (x, y, z) => mix3([232, 208, 156], [196, 162, 108], (Math.sin(y * 17 + fbm(x * 3, y * 9, z * 3, 3)) * .5 + .5) * .7)],
    venus: [58, -.05, (x, y, z) => mix3([250, 238, 206], [214, 180, 122], smooth(.35, .75, fbm(x * 2 + Math.abs(y) * 2.4, y * 7, z * 2, 5)) * .75)],
    mercury: [44, 0, craters()],
  }[name];
  if (!paint) return;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + .5 - m) / r, y = (m - j - .5) / r, d = x * x + y * y, k = (j * size + i) * 4; if (d >= 1.03) continue;
    const z = Math.sqrt(Math.max(0, 1 - d)), l = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2], b = (smooth(-.12, .95, l) * 1.12 + .025) * (.72 + .28 * z), q = paint(x * ct + y * st, y * ct - x * st, z);
    img.data[k] = q[0] * b; img.data[k + 1] = q[1] * b; img.data[k + 2] = q[2] * b; img.data[k + 3] = 255 * clamp((1 - Math.sqrt(d)) * r + .5);
  }
  const ball = canvas(size, size); ball.getContext('2d').putImageData(img, 0, 0);
  const ring = (a, b) => { for (const [q, w, o] of [[2.2, 9, .75], [1.86, 11, .95], [1.5, 6, .4]]) { g.strokeStyle = `rgba(214,190,146,${o})`; g.lineWidth = w; g.beginPath(); g.ellipse(100, 70, r * q, r * q * .3, .3, a, b); g.stroke(); } };
  g.clearRect(0, 0, 200, size); if (name === 'saturn') ring(Math.PI, 2 * Math.PI); g.drawImage(ball, 30, 0); if (name === 'saturn') ring(0, Math.PI);
}

/** 今晚的天空：以這顆行星的方向為中心，用球面投影畫出星星與地平線。 */
const HUE = { 水星: ['#e6dcc6', '235,225,205', .5], 木星: ['#ffd9a8', '255,214,160', .7], 土星: ['#f3dc9a', '243,220,154', .5], 火星: ['#ff8a63', '255,110,70', .65], 天王星: ['#a5dcd8', '165,220,216', .2], 海王星: ['#7db4ea', '125,180,234', .2], 金星: ['#fff3c8', '255,244,205', .8] };
export function skyChart(K) {
  const [hue, halo, strong] = HUE[K.star.name];
  const W = small() ? 820 : 1240, H = small() ? 900 : 860, c = canvas(W, H), g = c.getContext('2d'), F = small() ? 40 : 25, M = K.star, a0 = M.az, h0 = Math.max(25, M.alt / 2 + 9), half = Math.max(31, M.alt / 2 + 13), k = H / 2 / (2 * Math.tan(half / 2 * RAD));
  c.className = 'pn-chart'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${K.at}的星空，${M.name}${K.home ? `在${K.home}` : ''}`);
  const at = (az, alt) => { const d = (az - a0) * RAD, s = Math.sin(alt * RAD), co = Math.cos(alt * RAD), s0 = Math.sin(h0 * RAD), c0 = Math.cos(h0 * RAD), z = s0 * s + c0 * co * Math.cos(d), q = 2 / (1 + z) * k; return [W / 2 + co * Math.sin(d) * q, H / 2 - (c0 * s - s0 * co * Math.cos(d)) * q, z > -.2]; };
  const inside = ([x, y, ok], e = 0) => ok && x > e && x < W - e && y > e && y < H - e;
  const back = g.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#05070f'); back.addColorStop(.75, '#0d1526'); back.addColorStop(1, '#1d2536'); g.fillStyle = back; g.fillRect(0, 0, W, H);
  const glow = (x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  g.strokeStyle = 'rgba(190,205,240,.36)'; g.lineWidth = 2;
  const shown = [];
  for (const [name, list] of Object.entries(K.lines)) {
    const pts = [...new Set(list.flat())].map((i) => at(K.stars[i].az, K.stars[i].alt)); if (pts.filter((p) => inside(p)).length < pts.length * .6) continue;
    for (const l of list) { g.beginPath(); l.forEach((i, n) => { const [x, y] = at(K.stars[i].az, K.stars[i].alt); g[n ? 'lineTo' : 'moveTo'](x, y); }); g.stroke(); }
    // 星座大半在地平線下時，不寫名字
    if (at(a0, 5)[1] > pts.reduce((n, p) => n + p[1], 0) / pts.length) shown.push([name, pts]);
  }
  // 文字避開星體與彼此
  const taken = [], hit = (b) => taken.reduce((n, t) => n + Math.max(0, Math.min(b[2], t[2]) - Math.max(b[0], t[0])) * Math.max(0, Math.min(b[3], t[3]) - Math.max(b[1], t[1])), 0) + (b[0] < 6 || b[2] > W - 6 || b[1] < 6 || b[3] > H - 6 ? 1e6 : 0);
  const say = (text, x, y, gap, color, size = 1, must = true) => {
    const f = F * size; g.font = `${size > 1 ? 900 : 500} ${f}px ${SERIF}`; const w = g.measureText(text).width, box = (cx, cy) => [cx - w / 2 - 4, cy - f * .6, cx + w / 2 + 4, cy + f * .6];
    const best = [[x + gap + w / 2, y], [x - gap - w / 2, y], [x, y + gap + f * .55], [x, y - gap - f * .55]].map(([cx, cy]) => ({ cx, cy, cost: hit(box(cx, cy)) })).sort((a, b) => a.cost - b.cost)[0];
    if (!must && best.cost > 0) return; taken.push(box(best.cx, best.cy)); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, best.cx, best.cy);
  };
  const stars = K.stars.map((s) => ({ ...s, p: at(s.az, s.alt), r: clamp(6.8 - s.mag * 1.25, 2, 9) })).filter((s) => s.alt > 0 && inside(s.p));
  for (const s of stars) { glow(s.p[0], s.p[1], s.r * 4, '200,215,255', .35); disc(g, s.p[0], s.p[1], s.r, '#eef2ff'); taken.push([s.p[0] - s.r, s.p[1] - s.r, s.p[0] + s.r, s.p[1] + s.r]); }
  const others = K.others.map((o) => ({ ...o, p: at(o.az, o.alt), r: clamp(9 - o.mag * 1.7, 6, 14) })).filter((o) => inside(o.p)), mp = at(M.az, M.alt), mr = clamp(11 - M.mag * 1.3, 8, 14), moon = K.moon && { ...K.moon, p: at(K.moon.az, K.moon.alt) }, moonIn = moon && inside(moon.p);
  if (moonIn) { const [x, y] = moon.p, [sx, sy] = at(moon.sun.az, moon.sun.alt), r = 32; glow(x, y, 140, '230,232,240', .12 + .25 * moon.lit); g.save(); g.translate(x, y); g.rotate(Math.atan2(sy - y, sx - x) - Math.PI / 2); disc(g, 0, 0, r, '#2a2d36'); g.fillStyle = '#eceadf'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.ellipse(0, 0, r, r * Math.abs(2 * moon.lit - 1), 0, Math.PI, moon.lit > .5 ? 2 * Math.PI : 0, moon.lit <= .5); g.fill(); g.restore(); taken.push([x - r, y - r, x + r, y + r]); }
  for (const o of others) { glow(o.p[0], o.p[1], o.r * 6, '255,244,220', .5); disc(g, o.p[0], o.p[1], o.r, '#fffaf0'); taken.push([o.p[0] - o.r, o.p[1] - o.r, o.p[0] + o.r, o.p[1] + o.r]); }
  glow(mp[0], mp[1], 80, halo, strong);
  if (M.mag > 5) { disc(g, mp[0], mp[1], 3, hue); g.strokeStyle = hue; g.lineWidth = 3; g.beginPath(); g.arc(mp[0], mp[1], mr * 1.6, 0, 7); g.stroke(); } else disc(g, mp[0], mp[1], mr, hue); // 肉眼看不清楚的，只圈出位置
   taken.push([mp[0] - mr, mp[1] - mr, mp[0] + mr, mp[1] + mr]);
  // 地平線與屋頂的剪影
  const next = dice(5); g.fillStyle = '#050606'; g.beginPath(); let first = true; for (let az = a0 - 100; az < a0 + 100;) { const w = 1.6 + next() * 3.6, top = .8 + next() * 2.4; for (const q of [az, az + w]) { const [x, y] = at(q, top); g[first ? 'moveTo' : 'lineTo'](x, y); first = false; } az += w; } g.lineTo(W + 900, H + 900); g.lineTo(-900, H + 900); g.fill();
  ['北', '東北', '東', '東南', '南', '西南', '西', '西北'].forEach((n, i) => { const p = at(i * 45, -2.6); if (!inside(p, F) || Math.cos((i * 45 - a0) * RAD) < 0) return; g.font = `700 ${F}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c9c6ba'; g.fillText(n, p[0], p[1]); taken.push([p[0] - F, p[1] - F, p[0] + F, p[1] + F]); });
  say(M.name, mp[0], mp[1], mr * (M.mag > 5 ? 1.6 : 1) + 8, hue, 1.45); if (moonIn) say('月亮', moon.p[0], moon.p[1], 42, '#eceadf', 1.1); for (const o of others) say(o.name, o.p[0], o.p[1], o.r + 8, '#fff6e2', 1.2);
  for (const [name, pts] of shown) say(name, pts.reduce((n, p) => n + p[0], 0) / pts.length, pts.reduce((n, p) => n + p[1], 0) / pts.length, 0, '#8f9dbd', 1, false);
  for (const s of stars.filter((x) => x.name && x.mag < 1.7).sort((a, b) => a.mag - b.mag)) say(s.name, s.p[0], s.p[1], s.r + 6, '#b9c4de', 1, false);
  return c;
}

/** 從北邊往下看的內圈太陽系；拉動日期看地球追火星。 */
function orbitView({ orbit: O, trend: T }) {
  const c = canvas(1000, 1000), g = c.getContext('2d'), Q = 268, F = small() ? 44 : 32, day = h('strong', {}), far = h('p', { 'aria-live': 'polite' });
  c.className = 'pn-orbit'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', '從北邊往下看的太陽系內圈：水星、金星、地球、火星繞著太陽');
  const xy = (deg, r) => [500 + Math.cos(deg * RAD) * r * Q, 500 - Math.sin(deg * RAD) * r * Q], next = dice(77), dust = Array.from({ length: 160 }, () => [next() * 1000, next() * 1000, .15 + next() * .4]);
  const range = h('input', { type: 'range', min: 0, max: O.km.length - 1, value: '0', oninput: () => draw(+range.value) });
  function draw(i) {
    g.fillStyle = '#050506'; g.fillRect(0, 0, 1000, 1000); for (const [x, y, a] of dust) { g.fillStyle = `rgba(220,228,255,${a})`; g.fillRect(x, y, 2, 2); }
    // 真實的橢圓：近日點經度、離心率、半長軸
    g.strokeStyle = 'rgba(237,235,225,.3)'; g.lineWidth = 2;
    for (const [w, e, a] of [[77.5, .206, .387], [131.6, .007, .723], [102.9, .017, 1], [336.1, .093, 1.524]]) { g.beginPath(); for (let k = 0; k <= 360; k += 2) { const [x, y] = xy(k, a * (1 - e * e) / (1 + e * Math.cos((k - w) * RAD))); g[k ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); }
    const sun = g.createRadialGradient(500, 500, 0, 500, 500, 90); sun.addColorStop(0, 'rgba(255,214,120,1)'); sun.addColorStop(.22, 'rgba(255,190,80,.95)'); sun.addColorStop(.3, 'rgba(255,160,60,.35)'); sun.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = sun; g.fillRect(400, 400, 200, 200);
    const at = O.bodies.map((b) => xy(...b[i])); g.setLineDash([8, 8]); g.strokeStyle = '#ee6a4c'; g.lineWidth = 3; g.beginPath(); g.moveTo(...at[2]); g.lineTo(...at[3]); g.stroke(); g.setLineDash([]);
    [['水星', '#a9a59e', 7], ['金星', '#f0dcae', 12], ['地球', '#5fa0e6', 15], ['火星', '#ee6a4c', 12]].forEach(([name, color, r], n) => {
      const [x, y] = at[n], d = Math.hypot(x - 500, y - 500), off = (r + F * 1.1) * (n === 2 ? -1 : 1); disc(g, x, y, r, color);
      g.font = `700 ${F}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, clamp(x + (x - 500) / d * off, F * 1.1, 1000 - F * 1.1), clamp(y + (y - 500) / d * off, F, 1000 - F));
    });
    day.textContent = O.start[i]; range.setAttribute('aria-valuetext', O.start[i]); far.textContent = `地球和火星相距約 ${O.km[i].toFixed(2)} 億公里${i === O.opposition ? '，差不多是這一輪最近的時候' : ''}`;
  }
  draw(0);
  return h('div', { class: 'pn-orbits' }, h('h4', {}, T.title), h('p', {}, T.text), c, h('label', {}, day, range), far,
    h('div', { class: 'marks' }, h('button', { type: 'button', onclick: () => { range.value = 0; draw(0); } }, '回到今天'), h('button', { type: 'button', onclick: () => { range.value = O.opposition; draw(O.opposition); } }, '看下一次最近的時候')), h('p', { class: 'soft gap-s' }, T.next));
}

/** 標題在逗號後換行，不拆開詞。 */
export const phrases = (title) => title.split('，').map((t, i, all) => h('span', {}, i < all.length - 1 ? t + '，' : t));
/** 星空背景。 */
export function dustOf(seed) {
  const dust = canvas(1400, 900), g = dust.getContext('2d'), next = dice(seed); dust.className = 'pn-dust'; dust.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 420; i++) { const b = next() ** 5; disc(g, next() * 1400, next() * 900, .5 + b * 1.6, `rgba(${next() > .7 ? '255,226,200' : '220,230,255'},${.25 + b * .7})`); }
  return dust;
}
/** 開頭那一塊：星空背景、會轉的星球、標題與數據。 */
export function heroOf(S, seed, label, { stage, tagBox, spin }, ...below) {
  stage.setAttribute('aria-label', label);
  return h('section', { class: 'pn-hero' }, dustOf(seed), h('div', { class: 'pn-globe' }, h('div', { class: 'pn-stage' }, stage, tagBox), spin),
    h('div', { class: 'pn-cap' }, h('p', { class: 'pn-title' }, phrases(S.title)), h('p', {}, S.intro), h('dl', {}, S.facts.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))), below);
}
export const globeParts = () => ({ stage: h('canvas', { width: 720, height: 720, role: 'img' }), tagBox: h('div', { class: 'pn-tags', 'aria-hidden': 'true' }), spin: h('button', { type: 'button', class: 'pn-spin', hidden: true }),
  where: h('div', { class: 'marks', role: 'group', 'aria-label': '轉到星球上的地方' }), about: h('p', { class: 'pn-about', 'aria-live': 'polite' }) });
export const beat = (kicker, title, ...body) => h('section', { class: 'pn-beat' }, h('div', { class: 'kicker' }, kicker), title && h('h2', {}, title), body);
/** 自己看看：選地點，重算今晚。more 是星空下面的內容。一頁有兩顆星時，sky.each 各放一份，用按鈕切換。mine 是前面那段「在你的盤裡」。 */
export function tonight(sky, { places, place, change, mine }, more) {
  const box = h('div', {}), select = h('select', { onchange: () => change(+select.value).then(fill) }, places.map((p, i) => h('option', { value: i }, p[0]))); select.value = place;
  let now = sky, pick = 0; const tabs = (sky.each ?? []).map((K, i) => h('button', { type: 'button', onclick: () => { pick = i; fill(now); } }, K.name));
  function fill(all) { now = all; const K = all.each ? all.each[pick] : all; tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === pick))); box.replaceChildren(h('h3', {}, K.title), K.chart ? skyChart(K.chart) : '', h('p', {}, K.text), K.chart ? h('p', { class: 'soft' }, '星星的位置是算出來的，月亮和行星畫得比實際大。沒有考慮雲、光害，以及山或房子的遮擋。') : '', K.next ? h('p', {}, K.next) : '', more?.(K) ?? ''); }
  fill(sky);
  return [mine, h('section', { class: 'pn-tonight' }, h('div', { class: 'pn-place' }, h('div', { class: 'kicker' }, '自己看看'), h('label', {}, '你在哪裡看', select)), tabs.length > 0 && h('div', { class: 'marks', role: 'group', 'aria-label': '看哪一顆' }, tabs), box)];
}
export const headOf = (name, back) => h('header', {}, h('div', {}, h('h1', {}, name), h('div', { class: 'soft' }, '學習・各派在哪裡交會')), h('button', { onclick: back }, '回到學習'));
export const sourcesOf = (S, how = '恆星位置取自依巴谷星表（經維基百科），行星與月亮由天文程式庫計算。') => h('p', { class: 'soft gap refs' }, '出處：', S.refs.map(([t, url], i) => [i > 0 && '、', h('a', { href: url, target: '_blank', rel: 'noreferrer' }, t)]), `。${how}白話與歸納是本專案整理的。`);

/** 火星的故事。sky 是今晚的計算結果；at 是 { places, place, change(i) 換地點重算, back }。 */
export function marsView(S, sky, at) {
  const parts = globeParts(), { about } = parts, map = h('canvas', { width: 1024, height: 512, role: 'img', 'aria-label': '攤平的火星全圖，亮的部分是現在看得到的那一面' }); about.textContent = '拖動火星，或選一個地方，它會轉過去。';
  const icons = S.colors.map(([, key]) => h('canvas', { class: 'pn-icon', width: 200, height: 140, 'aria-hidden': 'true' }));
  const swatch = (name, color) => { const i = h('i', { class: color === 'mix' ? 'mix' : null }); if (color !== 'mix') i.style.background = color; return h('td', {}, i, name); };
  // 先讓畫面出現，再做比較花時間的星球
  setTimeout(() => {
    S.colors.forEach(([, key], i) => key !== 'mars' && planetIcon(icons[i], key));
    marsGlobe(S, { ...parts, map }).then(() => mapOf('mars-map')).then((skin) => planetIcon(icons[S.colors.findIndex((c) => c[1] === 'mars')], 'mars', skin)).catch(() => { about.textContent = '火星的圖讀不到。請重新整理再試一次，下面的內容仍然可以看。'; });
  });
  return h('div', { class: 'pn' },
    headOf('火星', at.back),
    heroOf(S, 99, '會轉動的火星，表面是真實的火星全圖', parts, h('div', { class: 'pn-go' }, parts.where, about), h('div', { class: 'pn-flat' }, map, S.mapNote.map((t) => h('p', { class: 'soft' }, t)))),
    beat('他們看見什麼', '三本書，寫的是同一種顏色', h('div', { class: 'pn-three' }, S.voices.map(([who, word, text, book]) => h('div', {}, h('h4', {}, who), h('b', {}, word), h('p', {}, text), h('p', { class: 'soft' }, book))))),
    beat('從看見到相信', '都連到紅與火，再走向不同的地方', h('table', { class: 'pn-path' }, h('thead', {}, h('tr', {}, h('td', {}), ['看見', '聯想到', '再推到'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, S.path.map(([who, to]) => h('tr', {}, h('th', { scope: 'row' }, who), h('td', { class: 'all' }, '紅'), h('td', { class: 'all' }, '火'), h('td', {}, to))))), h('p', { class: 'soft gap-s' }, S.pathNote)),
    beat('換成別的星呢？', '其他四顆，沒有一顆三派都同意', h('table', { class: 'pn-colors' }, h('thead', {}, h('tr', {}, h('td', {}), ['中國', '印度', '希臘化'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, S.colors.map(([name, key, ...c], i) => h('tr', { class: key === 'mars' ? 'same' : null }, h('th', { scope: 'row' }, icons[i], name), swatch(c[0], c[1]), swatch(c[2], c[3]), swatch(c[4], c[5]))))), h('p', { class: 'gap-s' }, S.colorText), h('p', { class: 'soft' }, S.colorNote)),
    beat('現在知道的', '它紅，是因為生鏽', h('div', { class: 'pn-near' }, h('figure', {}, h('div', { class: 'pn-disc' }, h('img', { src: './planets/mars-nasa.jpg', width: 1080, height: 1080, loading: 'lazy', alt: '火星的影像：橘褐色的地表、白色的北極冠、左邊的火山和下方的長峽谷' }),
      S.marks.map(([x, y], i) => { const e = h('i', { 'aria-hidden': 'true' }, String(i + 1)); e.style.left = `${x}%`; e.style.top = `${y}%`; return e; })), h('figcaption', { class: 'soft' }, S.photoNote)),
    h('div', {}, h('p', {}, S.rust), h('ol', {}, S.marks.map(([, , name, text]) => h('li', {}, h('strong', {}, name), h('span', {}, text))))))),
    tonight(sky, at, orbitView),
    beat('想一想', null, h('p', { class: 'pn-ask' }, S.ask), h('p', { class: 'soft' }, S.askNote)),
    sourcesOf(S),
    h('button', { class: 'main gap', onclick: at.back }, '回到學習'));
}
