/** 水星的故事：最難看到的一顆。星球和星空的畫法在 planets.js。 */
import { h } from './charts.js';
import { SERIF, beat, canvas, clamp, disc, globeParts, headOf, heroOf, mapOf, placeButtons, small, smooth, sourcesOf, sphere, tonight } from './planets.js';

const PM = '#ee7a4c', AM = '#f3dc9a', INK = '#edebe1'; // 傍晚、清晨
/* 每天一格：[清晨高度, 清晨離太陽的方位, 傍晚高度, 傍晚離太陽的方位, 看得到嗎]；最後一格 1 是清晨，2 是傍晚。i 是 0（清晨）或 2（傍晚） */
const seen = (x, i) => (x[4] & (i ? 2 : 1)) > 0, sideOf = (x) => seen(x, 2) ? 2 : seen(x, 0) ? 0 : -1;
const dateOf = (Y, i) => { const d = new Date((Y.start + i) * 864e5); return `${d.getUTCFullYear()} 年 ${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`; };
const fist = (a) => a < 7.5 ? '不到一個拳頭' : a < 12.5 ? '約一個拳頭' : a < 17.5 ? '約一個半拳頭' : '約兩個拳頭';

/** 一整年：拖動日期，看水星在清晨的東邊，還是傍晚的西邊。 */
function yearStrip(Y) {
  const N = Y.days.length, S = small(), W = S ? 820 : 1240, H = S ? 620 : 420, F = S ? 34 : 21, L = S ? 6 : 8, chart = canvas(W, H), g = chart.getContext('2d'), X = (i) => L + i / (N - 1) * (W - 2 * L), top = F * 1.9, mid = top + (H - top) / 2, k = ((H - top) / 2 - F * 1.3) / 17;
  chart.className = 'hg-year'; chart.setAttribute('role', 'img'); chart.setAttribute('aria-label', '一整年水星的高度，往上是傍晚，往下是清晨');
  const panes = [0, 2].map((i) => { const c = canvas(600, 380), cap = h('figcaption', {}); return { i, c, cap, box: h('figure', {}, c, cap) }; });
  const range = h('input', { type: 'range', min: 0, max: N - 1, 'aria-label': '日期', oninput: () => { stop(); draw(+range.value); } }), play = h('button', { type: 'button', onclick: () => timer ? stop() : start() }), date = h('b', {}), text = h('p', {});
  let timer = 0; const stop = () => { cancelAnimationFrame(timer); timer = 0; play.textContent = '播放一年'; }, start = () => { let n = +range.value >= N - 1 ? 0 : +range.value, last = performance.now(); play.textContent = '停止'; timer = requestAnimationFrame(function f(t) { if (!chart.isConnected) return stop(); n += Math.min(t - last, 200) / 1000 * 18; last = t; if (n >= N - 1) { draw(N - 1); return stop(); } draw(Math.floor(n)); timer = requestAnimationFrame(f); }); };
  stop();
  function scene({ i, c, cap, box }, n) {
    const q = c.getContext('2d'), P = 11, ox = 300, oy = 306, at = (x) => [ox + x[i + 1] * P, oy - x[i] * P], x = Y.days[n], on = seen(x, i), back = q.createLinearGradient(0, 0, 0, oy);
    back.addColorStop(0, '#101a33'); back.addColorStop(.6, '#33405f'); back.addColorStop(1, i ? '#a8623f' : '#a98a5c'); q.fillStyle = back; q.fillRect(0, 0, 600, oy);
    const sun = q.createRadialGradient(ox, oy + 6 * P, 10, ox, oy + 6 * P, 300); sun.addColorStop(0, 'rgba(255,214,150,.75)'); sun.addColorStop(1, 'rgba(255,190,120,0)'); q.fillStyle = sun; q.fillRect(0, 0, 600, oy);
    // 這一次出現的整段路線
    let a = n, b = n; if (on) { while (a > 0 && seen(Y.days[a - 1], i)) a--; while (b < N - 1 && seen(Y.days[b + 1], i)) b++; q.fillStyle = 'rgba(255,255,255,.38)'; for (let d = a; d <= b; d++) { q.beginPath(); q.arc(...at(Y.days[d]), 2.6, 0, 7); q.fill(); } }
    if (x[i] > -1) { const [px, py] = at(x); if (on) { const z = q.createRadialGradient(px, py, 0, px, py, 30); z.addColorStop(0, 'rgba(255,248,230,.95)'); z.addColorStop(1, 'rgba(255,248,230,0)'); q.fillStyle = z; q.fillRect(px - 30, py - 30, 60, 60); disc(q, px, py, 8, '#fffaf0'); } else { q.strokeStyle = 'rgba(255,255,255,.7)'; q.lineWidth = 2; q.setLineDash([4, 4]); q.beginPath(); q.arc(px, py, 8, 0, 7); q.stroke(); q.setLineDash([]); } }
    q.fillStyle = '#0b0d0c'; q.fillRect(0, oy, 600, 74); q.strokeStyle = 'rgba(255,220,160,.8)'; q.lineWidth = 2; q.setLineDash([5, 5]); q.beginPath(); q.arc(ox, oy + 40, 17, 0, 7); q.stroke(); q.setLineDash([]);
    q.font = `500 ${S ? 36 : 23}px ${SERIF}`; q.fillStyle = '#d9cdb4'; q.textBaseline = 'middle'; q.textAlign = 'left'; q.fillText('太陽在地平線下', ox + 30, oy + 41);
    q.strokeStyle = 'rgba(255,255,255,.55)'; q.beginPath(); q.moveTo(28, oy); q.lineTo(28, oy - 10 * P); q.moveTo(20, oy - 10 * P); q.lineTo(36, oy - 10 * P); q.stroke(); q.fillStyle = 'rgba(255,255,255,.8)'; q.fillText('一個拳頭', 42, oy - 5 * P);
    box.className = on ? 'on' : ''; cap.textContent = `${i ? '傍晚，西邊' : '清晨，東邊'}${on ? '：看得到' : ''}`;
  }
  function area(i, up) {
    // 同樣顏色的日子連成一塊再上色，才不會有細縫
    const y = (a) => mid - up * Math.max(0, a) * k; for (let d = 0; d < N - 1;) { const on = seen(Y.days[d], i) && seen(Y.days[d + 1], i); let e = d + 1; while (e < N - 1 && (seen(Y.days[e], i) && seen(Y.days[e + 1], i)) === on) e++; g.fillStyle = on ? (i ? PM : AM) : '#3a3b37'; g.beginPath(); g.moveTo(X(d), mid); for (let q = d; q <= e; q++) g.lineTo(X(q), y(Y.days[q][i])); g.lineTo(X(e), mid); g.fill(); d = e; }
  }
  function draw(n) {
    range.value = n; g.clearRect(0, 0, W, H); g.fillStyle = '#050506'; g.fillRect(0, top, W, H - top); area(2, 1); area(0, -1);
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, mid); g.lineTo(W, mid); g.stroke(); g.font = `700 ${F}px ${SERIF}`; g.textBaseline = 'middle';
    Y.seasons.forEach(([s], i) => { const a = X(Y.cuts[i]), b = X(Y.cuts[i + 1]); if (i) { g.strokeStyle = 'rgba(237,235,225,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, top); g.lineTo(a, H); g.stroke(); } g.fillStyle = INK; g.textAlign = 'center'; g.fillText(s, (a + b) / 2, top / 2); });
    g.textAlign = 'left'; g.font = `500 ${F * .9}px ${SERIF}`; g.fillStyle = PM; g.fillText('↑ 傍晚', 14, top + F); g.fillStyle = AM; g.fillText('↓ 清晨', 14, H - F);
    const line = (i, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(X(i), top); g.lineTo(X(i), H); g.stroke(); }; g.setLineDash([6, 6]); line(Y.today, '#ff6f66', 3); g.setLineDash([]); g.fillStyle = '#ff6f66'; g.fillText('今天', X(Y.today) + 10, top + F); line(n, '#fff', 4);
    const x = Y.days[n], s = sideOf(x); panes.forEach((p) => scene(p, n)); date.textContent = dateOf(Y, n);
    range.setAttribute('aria-valuetext', date.textContent); text.textContent = s < 0 ? (Math.max(x[0], x[2]) > 0 ? '看不到。它離太陽太近，不夠高或不夠亮。' : '看不到。它和太陽一起升落，被陽光蓋住。') : `${s ? '天黑後在西邊' : '天亮前在東邊'}，離地平線 ${Math.round(x[s])} 度，${fist(x[s])}高。`;
  }
  chart.style.cursor = 'pointer'; chart.onpointerdown = (e) => { stop(); const go = (v) => { const q = chart.getBoundingClientRect(); draw(Math.round(clamp((v.clientX - q.left) / q.width) * (N - 1))); }; go(e); chart.setPointerCapture(e.pointerId); chart.onpointermove = go; chart.onpointerup = chart.onpointercancel = () => { chart.onpointermove = null; }; }; chart.style.touchAction = 'pan-y';
  draw(Y.today);
  const count = [2, 0, -1].map((s) => Y.days.filter((x) => sideOf(x) === s).length);
  return [h('div', { class: 'hg-date' }, date, text), h('div', { class: 'hg-scenes' }, panes.map((p) => p.box)), chart, h('div', { class: 'vn-ctl' }, range, h('div', { class: 'marks' }, play, h('button', { type: 'button', onclick: () => { stop(); draw(Y.today); } }, '回到今天'))),
    h('div', { class: 'vn-key' }, h('span', {}, h('i', { class: 'vn-pm' }), `傍晚看得到 ${count[0]} 天`), h('span', {}, h('i', { class: 'vn-am' }), `清晨看得到 ${count[1]} 天`), h('span', {}, h('i', { class: 'hg-gray' }), `看不到 ${count[2]} 天`)),
    h('div', { class: 'hg-seasons' }, Y.seasons.map(([s, am, pm]) => h('div', {}, h('b', {}, s), h('p', {}, `傍晚 ${pm} 天`), h('p', {}, `清晨 ${am} 天`))))];
}
/** 一輪的天數差幾分鐘。 */
function numbers(rows) {
  const real = 1 / (1 / 87.96926 - 1 / 365.25636);
  const row = ([a, b, v], cls = '') => { const m = Math.round((v - real) * 1440), dot = h('i', {}); dot.style.left = `${50 + m / 60 * 50}%`; return h('div', { class: `hg-row ${cls}` }, h('div', { class: 'vn-who' }, h('b', {}, a), h('span', { class: 'soft' }, b)), h('b', {}, v.toFixed(2)), h('div', { class: 'hg-axis' }, !cls && dot), h('div', { class: 'hg-off' }, cls ? '' : m === 0 ? '不到 1 分鐘' : `${m > 0 ? '多' : '少'} ${Math.abs(m)} 分鐘`)); };
  return h('div', { class: 'hg-rows' }, row(['實際平均', '現在算的', real], 'real'), rows.map((r) => row(r)));
}
/** 水星的一天：太陽升起到下一次升起，它已經繞太陽兩圈。 */
function oneDay() {
  const T = 175.94, c = canvas(900, 800), g = c.getContext('2d'), e = .2056, A0 = 300, big = h('p', { class: 'vn-big' }), title = h('h3', {}), laps = h('p', {}), range = h('input', { type: 'range', min: 0, max: 1760, value: 0, 'aria-label': '過了幾天', oninput: () => { stop(); draw(+range.value / 10); } }), play = h('button', { type: 'button', onclick: () => timer ? stop() : start() });
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', '水星一邊自轉一邊繞太陽，紅點是站在水星上的人');
  let timer = 0; const stop = () => { cancelAnimationFrame(timer); timer = 0; play.textContent = '過一天看看'; }, start = () => { let n = +range.value >= 1759 ? 0 : +range.value / 10, last = performance.now(); play.textContent = '停止'; timer = requestAnimationFrame(function f(t) { if (!c.isConnected) return stop(); n += Math.min(t - last, 200) / 1000 * 12; last = t; if (n >= T) { draw(T); return stop(); } draw(n); timer = requestAnimationFrame(f); }); }; stop();
  const where = (t) => { const M = 2 * Math.PI * t / 87.969; let E = M; for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return [Math.cos(E) - e, Math.sqrt(1 - e * e) * Math.sin(E)]; }, sx = 450 + A0 * e, sy = 400, pt = ([x, y]) => [sx + x * A0, sy - y * A0];
  function draw(t) {
    range.value = Math.round(t * 10); g.fillStyle = '#050506'; g.fillRect(0, 0, 900, 800); g.strokeStyle = 'rgba(237,235,225,.35)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 120; i++) g[i ? 'lineTo' : 'moveTo'](...pt(where(i / 120 * 87.969))); g.stroke();
    const z = g.createRadialGradient(sx, sy, 0, sx, sy, 130); z.addColorStop(0, 'rgba(255,220,130,.9)'); z.addColorStop(.3, 'rgba(255,190,90,.45)'); z.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = z; g.fillRect(sx - 130, sy - 130, 260, 260); disc(g, sx, sy, 34, '#ffe6a6');
    const p = where(t), [x, y] = pt(p), sun = Math.atan2(sy - y, sx - x), R = 52, spin = Math.PI + 2 * Math.PI * t / 58.646, diff = ((spin - Math.atan2(p[1], p[0]) - Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    disc(g, x, y, R, '#34332f'); g.fillStyle = '#b9b2a4'; g.beginPath(); g.arc(x, y, R, sun - Math.PI / 2, sun + Math.PI / 2); g.fill();
    g.strokeStyle = '#ff6f66'; g.lineWidth = 7; g.beginPath(); g.moveTo(x + Math.cos(spin) * R, y - Math.sin(spin) * R); g.lineTo(x + Math.cos(spin) * (R + 26), y - Math.sin(spin) * (R + 26)); g.stroke(); disc(g, x + Math.cos(spin) * (R + 30), y - Math.sin(spin) * (R + 30), 11, '#ff6f66');
    const d = diff / Math.PI * 180; title.textContent = d < 12 || d > 348 ? '正午' : d < 78 ? '下午，太陽慢慢落下' : d < 102 ? '日落' : d < 168 ? '入夜' : d < 192 ? '半夜' : d < 258 ? '天還沒亮' : d < 282 ? '日出' : '上午，太陽慢慢升高';
    big.textContent = `第 ${Math.round(t)} 天`; laps.textContent = `水星已經繞太陽 ${(t / 87.969).toFixed(1)} 圈。`;
  }
  draw(0); return h('div', { class: 'hg-day' }, c, h('div', {}, big, title, laps, h('div', { class: 'vn-ctl' }, range, h('div', { class: 'marks' }, play)), h('p', { class: 'soft' }, '紅點是站在水星上的你。大小沒有照比例。')));
}
/** 會轉的水星，和攤平的全圖。 */
async function mercuryGlobe(S, parts, map) {
  const skin = await mapOf('mercury-map'), flat = canvas(1024, 512); flat.getContext('2d').drawImage(skin.img, 0, 0, 1024, 512);
  const veil = canvas(128, 64), vg = veil.getContext('2d'), vi = vg.createImageData(128, 64), pg = map.getContext('2d');
  const after = (spot, picked) => {
    for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) vi.data[(j * 128 + i) * 4 + 3] = 165 * (1 - smooth(-.03, .1, spot((i + .5) * 360 / 128 - 180, 90 - (j + .5) * 180 / 64)[2]));
    vg.putImageData(vi, 0, 0); pg.imageSmoothingQuality = 'high'; pg.drawImage(flat, 0, 0); pg.drawImage(veil, 0, 0, 1024, 512);
    S.places.forEach(([lon, lat], i) => { pg.strokeStyle = '#17181a'; pg.lineWidth = 3; disc(pg, ((lon + 180) % 360) / 360 * 1024, (90 - lat) / 180 * 512, i === picked ? 13 : 7, i === picked ? '#e23b33' : '#edebe1'); pg.stroke(); });
  };
  const ball = sphere(parts, { r: .453, pitch: 0, roll: 0, light: (l, z) => (smooth(-.03, .8, l) * 1.12 + .012) * (.78 + .22 * z), glow: '200,200,205', speed: -.0000107, start: -40 / 360, places: S.places, left: [0, 6], after }, { skin, names: 1 });
  placeButtons(parts.where, parts.about, S.places, (i) => { ball.choose(i); ball.goTo(S.places[i][0]); }); map.onclick = (e) => { const q = map.getBoundingClientRect(); ball.goTo((e.clientX - q.left) / q.width * 360 - 180); };
}

/** 水星的故事。sky 是這一年與最近一次看得到的計算結果；at 是 { places, place, change(i) 換地點重算, back }。 */
export function mercuryView(S, sky, at) {
  const parts = globeParts(), map = h('canvas', { width: 1024, height: 512, role: 'img', 'aria-label': '攤平的水星全圖，點一下可以轉到那裡' }), says = (L) => L.map(([who, text, book]) => h('div', {}, h('h4', {}, who), h('p', {}, text), h('p', { class: 'soft' }, book)));
  const strip = h('div', {}), fill = (K) => strip.replaceChildren(h('p', {}, `以${K.place}為例。彩色是看得到的日子，越高，離地平線越遠。`), ...yearStrip(K.year), h('p', { class: 'soft gap-s' }, S.seenNote)); fill(sky);
  // 先讓畫面出現，再畫星球
  setTimeout(() => mercuryGlobe(S, parts, map).catch(() => { parts.stage.replaceWith(h('p', { class: 'soft' }, '水星的圖讀不到。請重新整理再試一次，下面的內容仍然可以看。')); }));
  const change = async (i) => { const next = await at.change(i); fill(next); return next; }; // 換地點時，這一年的長條也跟著換
  return h('div', { class: 'pn vn hg' },
    headOf('水星', at.back),
    heroOf(S, 41, '會轉動的水星，表面是信使號拍的全圖', parts, h('div', { class: 'pn-go' }, h('p', {}, S.placeNote), parts.where, parts.about), h('div', { class: 'pn-flat' }, map, S.mapNote.map((t) => h('p', { class: 'soft' }, t)))),
    beat('拉動日期', '一整年，只有這些日子看得到', strip, h('div', { class: 'hg-verdict' }, h('p', { class: 'soft' }, S.omen[0]), h('p', { class: 'vn-word' }, S.omen[1]), h('p', {}, S.omen[2]))),
    beat('他們數到什麼', '最難看到，還是數得很準', h('p', {}, S.rowIntro), numbers(S.rows), h('p', { class: 'soft gap-s' }, S.rowNote)),
    beat('他們相信什麼', '都把它連到智慧、說話或文字', h('div', { class: 'hg-wise' }, S.wise.map(([a, b, x, y]) => h('div', {}, h('h4', {}, a), h('b', { class: 'vn-name' }, b), h('p', {}, x), h('p', { class: 'hg-way' }, h('b', {}, '怎麼來的　'), y)))), h('p', { class: 'gap-s' }, S.wiseNote[0]), h('p', { class: 'soft' }, S.wiseNote[1])),
    beat('方向相反', '看到它會下雨，還是看不到才會', h('div', { class: 'vn-two' }, h('div', { class: 'hg-see' }, h('p', { class: 'vn-word' }, '看到了'), says(S.rain)), h('div', { class: 'hg-miss' }, h('p', { class: 'vn-word' }, '看不到'), says(S.dry))),
      h('div', { class: 'vn-both' }, h('div', { class: 'soft' }, S.now[0]), h('p', { class: 'vn-word' }, S.now[1]), h('p', {}, S.now[2])), h('p', { class: 'soft gap-s' }, S.rainNote)),
    beat('最多變的一顆', '快，而且沒有固定的好壞', h('div', { class: 'pn-three' }, S.shift.map(([a, b, x]) => h('div', {}, h('h4', {}, a), h('b', { class: 'vn-name' }, b), h('p', {}, x)))), h('p', { class: 'soft gap-s' }, S.shiftNote)),
    beat('如果你站在水星上', '過完一天，已經兩歲', h('p', {}, S.oneDay), oneDay()),
    tonight(sky, { ...at, change }, () => h('p', {}, h('strong', {}, S.care[0]), S.care[1])),
    beat('想一想', null, h('p', { class: 'pn-ask' }, S.ask)),
    sourcesOf(S),
    h('button', { class: 'main gap', onclick: at.back }, '回到學習'));
}
