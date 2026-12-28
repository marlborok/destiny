/** 天王星、海王星、冥王星的故事。會轉的球、星空和版面共用 planets.js。 */
import { h } from './charts.js';
import { RAD, SERIF, beat, canvas, clamp, disc, fbm, globeParts, headOf, heroOf, mix3, small, smooth, sourcesOf, sphere, tonight } from './planets.js';

const SIGNS = '牡羊 金牛 雙子 巨蟹 獅子 處女 天秤 天蠍 射手 摩羯 水瓶 雙魚'.split(' '), INK = '#edebe1', COLORS = ['#a5dcd8', '#7db4ea', '#dfc09a'];
let first = 0; const IDS = ['uranus', 'neptune', 'pluto'];
/** 從入口圖點進來時，先看哪一顆。只放在這個變數裡。 */
export const lookFirst = (id) => { first = IDS.indexOf(id); };

/* ---- 會轉的星球：天王星、海王星是電腦畫的，冥王星用新視野號的全圖 ---- */
const skins = [];
function skinOf(i) {
  if (skins[i]) return skins[i];
  const w = 720, ht = 360, tex = new Uint8ClampedArray(w * ht * 3);
  for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
    const lat = (.5 - (y + .5) / ht) * 180, lon = (x + .5) / w * 360, c = Math.cos(lat * RAD), X = c * Math.sin(lon * RAD), Y = Math.sin(lat * RAD), Z = c * Math.cos(lon * RAD); let q;
    if (i === 0) q = mix3(mix3([150, 205, 208], [168, 218, 216], .5 + .5 * Math.sin(Y * 9 + fbm(X * 2, Y * 6, Z * 2, 3))), [214, 238, 234], smooth(.45, 1, Y) * .75);
    else { q = mix3([118, 176, 212], [146, 200, 224], .5 + .5 * Math.sin(Y * 12 + fbm(X * 2, Y * 7, Z * 2, 4) * 3)); q = mix3(q, [236, 246, 250], smooth(.63, .8, fbm(X * 3 + 9, Y * 20, Z * 3, 4)) * smooth(.75, .3, Math.abs(Y)) * .8); }
    const p = (y * w + x) * 3; tex[p] = q[0]; tex[p + 1] = q[1]; tex[p + 2] = q[2];
  }
  return skins[i] = { tex, w, ht };
}
/** 冥王星全圖：左緣是經度 0 度，不用再搬。原圖黑白，淡淡染上褐色；南邊沒拍到的地方鋪上斜線，不補假的地形。 */
let pluto; const plutoMap = () => pluto ??= (async () => {
  const w = 1024, ht = 512, img = new Image(); img.src = './planets/pluto-map.jpg'; await img.decode(); const flat = canvas(w, ht), g = flat.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, ht);
  const im = g.getImageData(0, 0, w, ht), d = im.data, tex = new Uint8ClampedArray(w * ht * 3);
  for (let x = 0; x < w; x++) { let end = ht; while (end > 0 && d[((end - 1) * w + x) * 4] < 14) end--; for (let y = 0; y < ht; y++) { const a = (y * w + x) * 4, v = Math.min(255, d[a] * 1.32 + 10), q = y < end - 1 ? [v, v * .91, v * .79] : (x + y) % 16 < 5 ? [62, 63, 59] : [38, 39, 37]; for (let n = 0; n < 3; n++) tex[(y * w + x) * 3 + n] = d[a + n] = q[n]; } }
  g.putImageData(im, 0, 0); return { tex, w, ht, flat };
})().catch((e) => { pluto = null; throw e; });
const SHAPE = [{ r: .243, pitch: .42, roll: -1.71, glow: '165,220,216', haze: 40 }, { r: .43, pitch: .3, roll: -.49, glow: '125,180,234', haze: 60 }, { r: .43, pitch: .22, roll: -.2, glow: '223,192,154', haze: 0 }];
async function showGlobe(S, box, i, flat) {
  const mine = box.now = {}, skin = i === 2 ? await plutoMap() : skinOf(i); if (box.now !== mine) return; // 等圖的時候又換了一顆，就不畫
  const parts = globeParts(), o = SHAPE[i], { stage } = parts; stage.setAttribute('aria-label', `會轉動的${S.stars[i][0]}，${i === 2 ? '新視野號拍的全圖' : '電腦畫的'}`);
  box.replaceChildren(h('div', { class: 'pn-stage' }, stage, parts.tagBox), parts.spin);
  const rings = (spot) => { const g = stage.getContext('2d'), N = stage.width, R = N * o.r; for (const front of [false, true]) { g.globalCompositeOperation = front ? 'source-over' : 'destination-over'; for (const [q, w, a] of [[1.98, 2.4, .62], [1.78, 1.1, .38], [1.68, 1.1, .32]]) { g.strokeStyle = `rgba(200,215,214,${a})`; g.lineWidth = w * N / 720; g.beginPath(); let pen = false; for (let d = 0; d <= 360; d += 3) { const [x, y, z] = spot(d, 0); if (front ? z < -.03 : z > .03) { pen = false; continue; } g[pen ? 'lineTo' : 'moveTo'](N / 2 + x * R * q, N / 2 - y * R * q); pen = true; } g.stroke(); } } g.globalCompositeOperation = 'source-over'; };
  const ball = sphere(parts, { r: o.r, pitch: o.pitch, roll: o.roll, light: (l, z) => (smooth(-.08, .95, l) * 1.1 + .015) * (.72 + .28 * z), haze: o.haze, glow: o.glow, speed: -.0000107, start: i === 2 ? .47 : 0, places: i === 2 ? S.places : [], left: [0], after: i ? undefined : rings }, { skin, names: 1 });
  if (i === 2) { flat.getContext('2d').drawImage(skin.flat, 0, 0); flat.onclick = (e) => { const q = flat.getBoundingClientRect(); ball.goTo((e.clientX - q.left) / q.width * 360); }; }
}
function hero(S) {
  const el = heroOf({ ...S, facts: [] }, 53, '', globeParts(), h('div', { class: 'pn-go' }), h('div', { class: 'pn-flat', hidden: true })), globe = el.querySelector('.pn-globe'), dl = el.querySelector('dl'), go = el.querySelector('.pn-go'), below = el.querySelector('.pn-flat');
  const flat = h('canvas', { width: 1024, height: 512, role: 'img', 'aria-label': '攤平的冥王星全圖，點一下可以轉到那裡' }), note = h('p', { class: 'soft vn-note', 'aria-live': 'polite' });
  below.append(flat, h('p', { class: 'soft' }, S.mapNote[0]), ...S.places.map(([, , name, text]) => h('p', { class: 'soft' }, h('strong', {}, `${name}：`), text)), h('p', { class: 'soft' }, S.mapNote[1]));
  const tabs = S.stars.map(([name], i) => h('button', { type: 'button', onclick: () => pick(i) }, name));
  function pick(i) {
    first = i; tabs.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i))); dl.replaceChildren(...S.stars[i][2].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))); note.textContent = S.stars[i][3]; below.hidden = i !== 2;
    showGlobe(S, globe, i, flat).catch(() => { if (first !== i) return; globe.replaceChildren(h('p', { class: 'soft' }, '冥王星的圖讀不到。請重新整理再試一次，下面的內容仍然可以看。')); below.hidden = true; });
  }
  go.append(h('div', { class: 'marks', role: 'group', 'aria-label': '看哪一顆' }, tabs), note); setTimeout(() => pick(first)); return el; // 先讓畫面出現，再畫星球
}

/* ---- 時間軸 ---- */
/** 事件：[年（0 是現在）, 哪顆星, sky 天文／say 占星, 內容, 是不是二手]。 */
function timeline(D, NOW) {
  const EVENTS = D.events.map(([y, ...e]) => [y || NOW, ...e]), YEARS = [...new Set(EVENTS.map((e) => e[0]))].sort((a, b) => a - b), STARS = D.stars.map(([n, y], i) => ({ n, y, c: COLORS[i] }));
  const S = small(), W = S ? 820 : 1240, H = S ? 680 : 400, F = S ? 30 : 20, c = canvas(W, H), g = c.getContext('2d'), L = S ? 20 : 96, R = W - (S ? 24 : 30), cut = L + (R - L) * .16;
  const X = (y) => y < 1780 ? L + (y - 1600) / 180 * (cut - L) : cut + (y - 1780) / (NOW - 1780) * (R - cut), back = (x) => Math.round(clamp(x < cut ? 1600 + (x - L) / (cut - L) * 180 : 1780 + (x - cut) / (R - cut) * (NOW - 1780), 1600, NOW)), lane = (i) => F * (S ? 3.4 : 2.6) + (H - F * 3) * (i + .5) / 3;
  c.className = 'fa-line'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', '時間軸：圓點是天文的事，菱形是占星的說法');
  const range = h('input', { type: 'range', min: 1600, max: NOW, 'aria-label': '年份', oninput: () => draw(+range.value) }), big = h('b', { class: 'fa-year' }), sum = h('p', {}), cards = STARS.map((s) => { const sky = h('p', {}), say = h('p', {}), a = h('div', {}, h('h4', {}, '天文'), sky), b = h('div', {}, h('h4', {}, '占星'), say), el = h('div', { class: 'fa-card' }, h('h3', {}, s.n), a, b); el.style.setProperty('--c', s.c); return { el, sky, say, a, b }; });
  const step = (d) => { const y = +range.value, n = d > 0 ? YEARS.find((v) => v > y) : YEARS.findLast((v) => v < y); if (n) draw(n); }, prev = h('button', { type: 'button', onclick: () => step(-1) }, '上一件事'), next = h('button', { type: 'button', onclick: () => step(1) }, '下一件事');
  function draw(y) {
    range.value = y; range.setAttribute('aria-valuetext', `${y} 年`); g.fillStyle = '#050506'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.font = `500 ${F * .9}px ${SERIF}`;
    for (const t of S ? [1600, 1800, 1900, 2000] : [1600, 1700, 1800, 1850, 1900, 1950, 2000]) { g.strokeStyle = 'rgba(237,235,225,.16)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(t), F * 2); g.lineTo(X(t), H); g.stroke(); g.fillStyle = '#aeaea4'; g.textAlign = t === 1600 ? 'left' : 'center'; g.fillText(t, X(t), F * 1.1); }
    g.setLineDash([3, 7]); g.strokeStyle = 'rgba(237,235,225,.5)'; g.beginPath(); g.moveTo(cut, F * 2); g.lineTo(cut, H); g.stroke(); g.setLineDash([]);
    STARS.forEach((s, i) => {
      const v = lane(i), d = X(s.y); g.lineWidth = 3; g.globalAlpha = .55; g.strokeStyle = s.c; g.setLineDash([4, 10]); g.beginPath(); g.moveTo(X(1600), v); g.lineTo(d, v); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.lineWidth = 6; g.beginPath(); g.moveTo(d, v); g.lineTo(R, v); g.stroke();
      g.fillStyle = s.c; g.font = `900 ${F * 1.15}px ${SERIF}`; g.textAlign = 'left'; S ? g.fillText(s.n, X(1600), v - F * 2.45) : g.fillText(s.n, 14, v);
    });
    for (const [yy, i, kind] of EVENTS) { const x = X(yy), r = (S ? 11 : 8) * (yy === y ? 1.7 : 1), v = lane(i) + (kind === 'sky' ? -1 : 1) * (S ? 26 : 20); g.globalAlpha = yy <= y ? 1 : .32; g.fillStyle = kind === 'sky' ? INK : '#ff6f66'; g.beginPath(); kind === 'sky' ? g.arc(x, v, r, 0, 7) : (g.moveTo(x, v - r * 1.2), g.lineTo(x + r * 1.2, v), g.lineTo(x, v + r * 1.2), g.lineTo(x - r * 1.2, v)); g.fill(); g.globalAlpha = 1; }
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(y), F * 2); g.lineTo(X(y), H); g.stroke();
    big.textContent = `${y} 年`; const known = STARS.filter((s) => s.y <= y).length; sum.textContent = known ? `這一年，人們知道其中${['', '一', '兩', '三'][known]}顆。` : '這一年，人們知道的行星只到土星。';
    cards.forEach((k, i) => { const last = (kind) => EVENTS.findLast((e) => e[1] === i && e[2] === kind && e[0] <= y), a = last('sky'), b = last('say'), put = (el, box, e, none) => { el.textContent = e ? `${e[0] === y ? '' : e[0] === NOW ? '' : `${e[0]} 年，`}${e[3]}${e[4] ? '（二手資料）' : ''}` : none; box.className = e?.[0] === y ? 'now' : ''; }; put(k.sky, k.a, a, '沒有人知道它。'); put(k.say, k.b, b, y < STARS[i].y ? '沒有這顆星，也就沒有意義。' : '還沒有查到誰說它代表什麼。'); k.el.classList.toggle('known', y >= STARS[i].y); });
    prev.disabled = y <= YEARS[0]; next.disabled = y >= NOW;
  }
  c.style.touchAction = 'pan-y'; c.onpointerdown = (e) => { const go = (v) => { const q = c.getBoundingClientRect(); draw(back((v.clientX - q.left) / q.width * W)); }; go(e); c.setPointerCapture(e.pointerId); c.onpointermove = go; c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; }; };
  draw(1828);
  const key = h('div', { class: 'vn-key gap-s' }, h('span', {}, h('i', { class: 'fa-dot' }), '天文的事'), h('span', {}, h('i', { class: 'fa-dia' }), '占星的說法'), h('span', {}, '細虛線：還沒發現'), h('span', {}, '1780 年以前的一段壓縮過'));
  return [h('div', { class: 'fa-now', 'aria-live': 'polite' }, big, sum), c, h('div', { class: 'vn-ctl' }, range, h('div', { class: 'marks' }, prev, next)), h('div', { class: 'fa-cards' }, cards.map((k) => k.el)), key];
}

/* ---- 伽利略的望遠鏡 ---- */
function galileo(D) {
  const N = 800, K = N / 34, c = canvas(N, N), g = c.getContext('2d'), names = ['木衛一', '木衛二', '木衛三', '木衛四'], say = h('p', { class: 'fa-say', 'aria-live': 'polite' }); let night = 0, open = false, hit = -1;
  c.className = 'fa-tele'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', '望遠鏡裡的木星，旁邊有五個光點，其中一個是海王星');
  const dots = () => { const n = D.nights[night]; return [...n[0].map((p, i) => [p, names[i]]), [n[1], '海王星']].map(([[x, y], t]) => ({ x: N / 2 - x * K, y: N / 2 - y * K, t })); };
  function draw() {
    const n = D.nights[night]; g.fillStyle = '#17181a'; g.clearRect(0, 0, N, N); const sky = g.createRadialGradient(400, 400, 100, 400, 400, 398); sky.addColorStop(0, '#0a0d18'); sky.addColorStop(1, '#030408'); g.fillStyle = sky; g.beginPath(); g.arc(400, 400, 396, 0, 7); g.fill();
    const z = g.createRadialGradient(400, 400, 0, 400, 400, 60); z.addColorStop(0, 'rgba(255,232,190,.55)'); z.addColorStop(1, 'rgba(255,232,190,0)'); g.fillStyle = z; g.fillRect(340, 340, 120, 120); disc(g, 400, 400, n[2] * K, '#f6dfb6');
    g.font = `500 26px ${SERIF}`; g.textBaseline = 'middle';
    dots().forEach((p, i) => { disc(g, p.x, p.y, i === 4 ? 4.2 : 5, i === 4 ? '#c4d6ea' : '#fff4dd'); if (open || hit === i) { g.strokeStyle = i === 4 ? '#ff6f66' : 'rgba(237,235,225,.6)'; g.lineWidth = i === 4 ? 4 : 2; g.beginPath(); g.arc(p.x, p.y, i === 4 ? 24 : 13, 0, 7); g.stroke(); } if (i === 4 && (open || hit === 4)) { g.fillStyle = '#ff9a92'; g.textAlign = p.x < 160 ? 'left' : 'center'; g.fillText('海王星', Math.max(p.x, 70), p.y + 46); } });
    g.fillStyle = '#aeaea4'; g.textAlign = 'center'; g.fillText('北', 400, 40); g.textAlign = 'left'; g.fillText('東', 30, 400); g.textAlign = 'right'; g.fillText('西', 770, 400); g.strokeStyle = '#5a5c54'; g.lineWidth = 6; g.beginPath(); g.arc(400, 400, 396, 0, 7); g.stroke();
  }
  const ask = '大的是木星。旁邊五個光點，四個是木星的衛星，一個是海王星。點點看，哪一個是它？', reveal = h('button', { type: 'button', onclick: () => { open = true; hit = 4; draw(); say.textContent = far(); } }, '告訴我'), far = () => { const [x, y] = D.nights[night][1], d = Math.hypot(x, y); return `就是它。離木星約 ${d.toFixed(0)} 角分，大約是月亮寬度的${d > 12 ? '一半' : '三分之一'}。伽利略把它當成恆星畫下來，海王星要再等 ${D.stars[1][1] - (night ? 1613 : 1612)} 年才被發現。`; };
  c.onclick = (e) => { const q = c.getBoundingClientRect(), x = (e.clientX - q.left) / q.width * N, y = (e.clientY - q.top) / q.height * N, near = dots().map((p, i) => [Math.hypot(p.x - x, p.y - y), i]).sort((a, b) => a[0] - b[0])[0]; if (near[0] > 60) return; hit = near[1]; if (hit === 4) open = true; draw(); say.textContent = hit === 4 ? far() : `這是${names[hit]}，木星的衛星。再找找看。`; };
  const tabs = ['1612 年 12 月 28 日', '1613 年 1 月 27 日'].map((t, i) => h('button', { type: 'button', onclick: () => pick(i) }, t)), pick = (i) => { night = i; open = false; hit = -1; tabs.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i))); say.textContent = ask + (i ? '這一晚有一個光點幾乎貼著木星。' : ''); draw(); }; pick(0);
  return h('div', { class: 'fa-gal' }, c, h('div', {}, h('div', { class: 'marks', role: 'group', 'aria-label': '哪一晚' }, tabs), say, h('div', { class: 'marks' }, reveal), h('p', { class: 'soft gap-s' }, D.nightNote)));
}

/* ---- 走了多遠 ---- */
function walked(D, NOW) {
  const range = h('input', { type: 'range', min: D.stars[0][1], max: NOW, 'aria-label': '年份', oninput: () => draw(+range.value) }), big = h('b', { class: 'fa-year' });
  const rows = D.stars.map(([name], i) => { const cells = SIGNS.map((n) => h('i', {}, h('span', {}, n[0]), n[1])), text = h('p', {}), el = h('div', { class: 'fa-walk' }, h('h3', {}, name), h('div', { class: 'fa-cells' }, cells), text); el.style.setProperty('--c', COLORS[i]); return { el, cells, text }; });
  function draw(y) {
    range.value = y; big.textContent = `${y} 年`; range.setAttribute('aria-valuetext', `${y} 年`);
    rows.forEach((r, i) => {
      const runs = D.bands[i], t = y + .5, k = runs.findLastIndex((v) => v[0] <= t), s = runs[k]?.[1]; r.cells.forEach((c, n) => { c.className = k < 0 ? '' : n === s ? 'me' : runs.slice(0, k + 1).some((v) => v[1] === n) ? 'been' : ''; });
      if (k < 0) { r.text.textContent = `還沒發現。要等到 ${D.stars[i][1]} 年。`; return; }
      let a = k, b = k; for (let n = k; n >= 0 && runs[k][0] - runs[n][0] < 40; n--) if (runs[n][1] === s && (n === k || runs[a][0] - (runs[n + 1]?.[0] ?? 0) < 2.5)) a = n; for (let n = k; n < runs.length && runs[n][0] - runs[k][0] < 40; n++) if (runs[n][1] === s && (n === k || runs[n][0] - runs[b + 1][0] < 2.5)) b = n;
      const from = Math.floor(runs[a][0]), to = runs[b + 1] && Math.floor(runs[b + 1][0]), left = 12 - new Set(runs.slice(0, k + 1).map((v) => v[1])).size; r.text.textContent = `年中在${SIGNS[s]}。${to ? (a ? `大約 ${from} 到 ${to} 年` : `到 ${to} 年左右為止`) : `大約從 ${from} 年起`}出生的人，多半也是。${left ? `發現以後，還有 ${left} 個星座沒去過。` : '十二個星座都去過了。'}`;
    });
  }
  draw(1990); return [h('div', { class: 'fa-now' }, big), rows.map((r) => r.el), h('div', { class: 'vn-ctl' }, range), h('div', { class: 'vn-key' }, h('span', {}, h('i', { class: 'fa-me' }), '這一年在這裡'), h('span', {}, h('i', { class: 'fa-been' }), '發現以後去過'), h('span', {}, h('i', { class: 'fa-not' }), '發現以後還沒去過'))];
}
const three = (rows) => h('div', { class: 'pn-three' }, rows.map(([a, b, x, y]) => h('div', {}, h('h4', {}, a), h('b', { class: 'vn-name' }, b), h('p', {}, x), y && h('p', { class: 'soft' }, y))));
const word = (i, text, who) => { const el = h('div', { class: 'fa-word' }, h('b', {}, text), h('p', { class: 'soft' }, who)); el.style.setProperty('--c', COLORS[i]); return el; };

/** 天王星、海王星、冥王星一頁。at 是 { places, place, change(i) 換地點重算, back }。 */
export function farView(S, sky, at) {
  return h('div', { class: 'pn vn fa' },
    headOf(S.stars.map(([name], i) => h('span', {}, i < 2 ? `${name}、` : name)), at.back),
    hero(S),
    beat('拉動年份', '意義是這樣加上去的', h('p', {}, S.eventLead), timeline(S, sky.year), h('p', { class: 'soft gap-s' }, S.eventNote)),
    beat('差一點看到', '伽利略畫過海王星', galileo(S)),
    beat('名字也是人給的', '三個名字的來歷', three(S.names)),
    beat('意義從哪裡來', '大約有四種來源', h('div', { class: 'fa-from' }, S.from.map(([title, list]) => h('div', {}, h('h3', {}, title), list.map(([i, text, who]) => word(i, text, `${S.stars[i][0]}・${who}`))))), h('p', { class: 'soft gap-s' }, S.fromNote)),
    beat('同一輩的人', '位置幾乎都一樣', h('p', {}, S.bandLead), walked(S, sky.year), h('p', { class: 'soft gap-s' }, S.bandNote)),
    beat('誰在用', '不是每一派都有它們', three(S.users), h('p', { class: 'gap-s' }, S.userNote)),
    tonight(sky, at, () => h('p', { class: 'soft' }, S.signNote)),
    beat('想一想', null, h('p', { class: 'pn-ask' }, S.ask)),
    sourcesOf(S),
    h('button', { class: 'main gap', onclick: at.back }, '回到學習'));
}
