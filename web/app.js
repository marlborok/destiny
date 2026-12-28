import { h, deg, sheet, sides, bazi, ziwei, astro, jyotish, maya, yijing, tarot, waiteView, tide, solar, lunar, kinship, EL, STEMS, BRANCH_EL } from './charts.js';
import { api, HOSTED, FAILED } from './api.js';
import { marsView, phrases } from './planets.js';
import { giantsView } from './giants.js';
import { mercuryView } from './mercury.js';
import { farView, lookFirst } from './far.js';
import { pairView } from './pair.js';
import { earthView } from './earth.js';
import { milkyView } from './milky.js';
import { mineView, storyIn } from './mine.js';
import { solarView } from './solar.js';
import { venusView } from './venus.js';
const app = document.getElementById('app'), statusEl = document.getElementById('status');
/** 出生資料與所有結果只放在這些變數裡，不寫進電腦或瀏覽器；重新整理就清空。 */
let state = { profile: null }, page = '', tab = 'overview', base = null, overviewData = null, yearData = null, momentData = null, learnData = null, quiz = null, quizResult = null, reask = null, stop = null, timer;
let skyData = null, skyPlace = 0; // 看星星的地點，只記在這個變數裡
let atlas = null, day = null, me = null, school = 'bazi', mode = 'birth', suit = '大', palacePick = null;
const railEl = document.getElementById('rail'), bindEl = document.getElementById('bind-date');

const say = (m) => { clearTimeout(timer); statusEl.textContent = m; timer = setTimeout(() => (statusEl.textContent = ''), 4000); };

/** 需要出生資料的計算：每次連同資料送去計算，算完就丟。 */
const post = (path, data) => api('POST', path, { profile: state.profile, ...data });
/** 執行動作並更新畫面；安全檢查命中時改顯示求助資訊。 */
async function act(fn, done) {
  try {
    const r = await fn();
    if (r.stop) { stop = r.stop; page = 'stop'; }
    if (r.portrait) { state = r; me = yearData = null; await ready(); }
    if (r.overview) overviewData = r.overview;
    if (r.timeline) yearData = r;
    if (r.learn) learnData = r;
    if (r.sky) skyData = r.sky;
    if (r.moment) momentData = r.moment;
    if (r.result) quizResult = r.result;
    const y = scrollY; render(); scrollTo(0, y);
    if (done) say(done);
  } catch (e) { say(e.message || FAILED); }
}

function stopView(s) {
  return h('section', { class: 'panel narrow stop' }, h('h1', {}, '先停一下'), s.abroad && h('p', {}, s.abroad), h('p', {}, s.message),
    s.resources.map((r) => h('p', {}, h('a', { href: 'tel:' + r.phone.split('／')[0] }, r.phone), ` ${r.name}（${r.note}）`)),
    h('p', {}, s.elsewhere.text, h('a', { class: 'away', href: s.elsewhere.url, target: '_blank', rel: 'noreferrer' }, new URL(s.elsewhere.url).host)),
    h('p', { class: 'soft' }, '這裡不會存下任何文字。如果是系統誤會了，回去換個說法就可以繼續。'), h('button', { onclick: () => { page = ''; render(); scrollTo(0, 0); } }, '回到畫面'));
}

function profileView() {
  const p = state.profile;
  const num = (v, min, max, step = 1) => h('input', { type: 'number', min, max, step, required: true, value: v ?? '' });
  const y = num(p?.year, 1900, 2100), m = num(p?.month, 1, 12), d = num(p?.day, 1, 31);
  const hr = num(p?.hour, 0, 23), mi = num(p?.minute, 0, 59);
  const unknown = h('input', { type: 'checkbox', checked: p ? p.hour === null : false, onchange: sync });
  const known = p && base.places.findIndex((x) => x[0] === p.place);
  const place = h('select', { onchange: sync }, base.places.map((x, i) => h('option', { value: i }, x[0])), h('option', { value: 'custom' }, '其他地點'));
  if (p) place.value = known >= 0 ? known : 'custom';
  const name = h('input', { maxlength: 60, value: p?.place ?? '' }), lat = num(p?.lat, -66, 66, 'any'), lon = num(p?.lon, -180, 180, 'any');
  const tz = h('select', {}, Intl.supportedValuesOf('timeZone').map((z) => h('option', { value: z }, z)));
  tz.value = p?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const gender = h('select', { required: true }, [['', '請選擇'], ['male', '男'], ['female', '女'], ['none', '不指定（不排大運與大限）']].map(([v, t]) => h('option', { value: v }, t)));
  gender.value = p?.gender ?? ''; // 以前沒填的，修改資料時請使用者選一次
  const time = h('div', { class: 'row' }, h('label', {}, '時(0–23)', hr), h('label', {}, '分', mi));
  const custom = h('div', {}, h('label', {}, '地點名稱', name), h('div', { class: 'row' }, h('label', {}, '緯度（南緯為負）', lat), h('label', {}, '經度（西經為負）', lon)), h('label', {}, '時區', tz));
  function sync() {
    time.hidden = unknown.checked; hr.disabled = mi.disabled = unknown.checked;
    const c = place.value === 'custom'; custom.hidden = !c; for (const x of [name, lat, lon, tz]) x.disabled = !c;
  }
  sync();
  // 錯誤寫在出錯的欄位下面，直到重新填寫才消失
  const problem = h('p', { class: 'wrong', id: 'wrong', role: 'alert' });
  const clear = () => { problem.remove(); for (const x of [y, m, d, hr, lat, tz]) { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); } };
  function wrong(text) {
    clear();
    const box = [[/年份|還沒到/, y], [/月份/, m], [/出生日期/, d], [/時間/, hr], [/經緯度/, lat], [/時區/, tz]].find(([re]) => re.test(text))?.[1];
    problem.textContent = text;
    if (!box || box.disabled) return submit.before(problem);
    (box.closest('.row') ?? box.closest('label')).after(problem); box.setAttribute('aria-invalid', 'true'); box.setAttribute('aria-describedby', 'wrong'); box.focus();
  }
  const submit = h('div', { class: 'marks' }, h('button', { class: 'main' }, '排出命盤'), p && h('button', { type: 'button', onclick: () => { page = ''; render(); } }, '取消'));
  return h('form', { class: 'panel narrow', autocomplete: 'off', oninput: clear, onsubmit: (e) => {
    e.preventDefault(); clear();
    const x = base.places[place.value];
    const loc = x ? { place: x[0], lat: x[1], lon: x[2], tz: x[3] } : { place: name.value, lat: +lat.value, lon: +lon.value, tz: tz.value };
    api('POST', 'profile', { profile: { dayBoundary: p?.dayBoundary, year: +y.value, month: +m.value, day: +d.value, hour: unknown.checked ? null : +hr.value, minute: unknown.checked ? null : +mi.value, gender: gender.value === 'none' ? null : gender.value, ...loc } })
      .then((r) => act(async () => { page = ''; palacePick = null; tab = 'essence'; scrollTo(0, 0); return r; }), (err) => wrong(err.message || FAILED));
  } }, p ? h('h1', {}, '出生資料') : [h('h1', {}, '本命使用說明書'), h('p', { class: 'cover' }, '各家版本不同，僅供參考。'), h('h2', {}, '出生資料')], h('p', {}, '這裡不會存下任何資料。重新整理或關掉頁面後，要再輸入一次。'), HOSTED && h('p', { class: 'soft' }, '計算都在你的瀏覽器裡進行，出生資料不會傳出去。這個網站放在 GitHub，它會記錄訪客的 IP 位址。'), h('p', { class: 'soft' }, '請填國曆與當時鐘面上的時間，夏令時間會自動換算。這裡照鐘面時間排盤，沒有換算成「真太陽時」。'),
    h('div', { class: 'row' }, h('label', {}, '西元年', y), h('label', {}, '月', m), h('label', {}, '日', d)),
    h('label', {}, '性別', gender), h('p', { class: 'soft' }, '八字與紫微用性別和出生年，決定十年一段的大運、大限往前排還是往後排。'),
    h('label', {}, unknown, '不知道出生時間'), time, h('label', {}, '出生地', place), custom,
    submit);
}

function card(s) {
  return h('article', { class: 'panel card' }, h('h3', {}, s.title), h('div', { class: 'soft' }, s.basis + (s.uncertain ? '(不確定)' : '')),
    h('p', {}, s.text), toStory(s), h('details', { class: 'soft' }, h('summary', {}, '出處'), s.source));
}

const SCHOOLS = [['bazi', '八字', 'bz'], ['ziwei', '紫微', 'zw'], ['astro', '占星', 'as']];
const EXPLAIN = { 相近: '說法相近。但都來自同一個生日，不算互相佐證；八字和紫微還共用干支，更不算。', 相反: '說法相反。兩派看的位置不同，兩種說法都保留。', 說法分歧: '同一派裡就有不同方向。不同情境下可能不一樣。' };
const bySchool = (by, title) => SCHOOLS.map(([k, name, cls]) => by[k].length > 0 && h('span', { class: cls }, `${name}：${by[k].map(title).join('、')} `));
function relation(r) {
  const find = (id) => state.portrait.statements.find((s) => s.id === id);
  const on = (pole) => SCHOOLS.map(([k, name]) => ({ school: name, title: r.by[k].map(find).filter((s) => s.pole === pole).map((s) => s.title).join('、') })).filter((x) => x.title);
  return h('div', { class: 'relation' }, sides(r.poles, on(-1), on(1)), h('p', { class: 'soft' }, SCHOOLS.map(([k, name]) => r.by[k].length > 0 && `${name}：${r.by[k].map((id) => find(id).title).join('、')}。`).filter(Boolean).join('') + (EXPLAIN[r.type] ?? '')));
}

const collectQuiz = () => { for (const x of document.querySelectorAll('.quiz input:checked')) quiz.answers[+x.name.slice(1)] = +x.value; };
/** 問卷：五頁、每頁十題。答案只留在這個頁面。 */
function quizView() {
  const T = base.test, { answers, step } = quiz, from = step * 10;
  const turn = (to) => { collectQuiz(); quiz.step = to; render(); scrollTo(0, 0); };
  const toTest = () => document.getElementById('test')?.scrollIntoView();
  return h('form', { class: 'quiz', autocomplete: 'off', onsubmit: (e) => {
    e.preventDefault();
    if (step < 4) return turn(step + 1);
    collectQuiz(); act(async () => { const r = await api('POST', 'test', { answers }); quiz = null; page = ''; return r; }).then(toTest);
  } }, h('h1', {}, '五大人格問卷'), h('p', { class: 'soft' }, `第 ${from + 1}～${from + 10} 題，共 50 題。答案不會存下，重新整理就要重答。`),
    step === 0 && h('p', {}, '請描述現在平常的自己，不是希望成為的樣子。可以和你認識、同性別且年紀相近的人比一比。沒有好壞，也不必想太久。'),
    T.items.slice(from, from + 10).map(([t], k) => { const i = from + k; return h('fieldset', {}, h('legend', {}, `${i + 1}. ${t}`), h('div', { class: 'scale' }, T.scale.map((l, v) =>
      h('label', {}, h('input', { type: 'radio', name: `q${i}`, value: v + 1, required: true, checked: answers[i] === v + 1 }), h('span', {}, l))))); }),
    h('div', { class: 'marks' }, h('button', { class: 'main' }, step < 4 ? '下一頁' : '看結果'), step > 0 && h('button', { type: 'button', onclick: () => turn(step - 1) }, '上一頁'),
      h('button', { type: 'button', onclick: () => { collectQuiz(); page = ''; render(); toTest(); } }, '先離開')));
}

function testView() {
  const T = base.test, R = quizResult;
  const open = () => { quiz ??= { answers: Array(50).fill(0), step: 0 }; page = 'quiz'; render(); scrollTo(0, 0); };
  const start = h('div', { class: 'marks' }, h('button', { class: quiz ? 'main' : null, onclick: open }, quiz ? `接著作答（已答 ${quiz.answers.filter(Boolean).length} 題）` : R ? '重新作答' : '開始作答'));
  const dot = (mean) => { const d = h('i', {}); d.style.left = `${(mean - 1) * 25}%`; return d; };
  return h('section', { id: 'test' }, h('p', {}, '心理學家整理大量描述性格的詞，發現多半可以歸成五個方向。每個方向都是一條連續的線，多數人落在中間，兩端各有長處。'),
    h('div', { class: 'gap-s' }, T.factors.map((F) => h('div', { class: 'rel' }, h('strong', {}, F.name), h('div', {}, h('p', {}, h('strong', {}, `${F.ends[1]}　`), F.high), h('p', {}, h('strong', {}, `${F.ends[0]}　`), F.low))))),
    h('p', { class: 'soft gap-s' }, '它是目前研究較多的性格架構，但仍是自評，不是診斷。它不看生日，所以不和命盤比對。'),
    h('h2', {}, R ? '你的作答' : '想試試看的話'), !R && h('p', {}, '共 50 題，做不做都可以，不影響其他頁面。'),
    R && [
      R.careless && h('p', {}, '幾乎每題都選了同一個答案，這次結果的參考價值較低。'),
      h('div', { class: 'cols three' }, R.scores.map((s, k) => { const F = T.factors[k]; return h('article', { class: 'panel' }, h('h3', {}, F.name),
        h('div', { class: 'track', role: 'img', 'aria-label': `${F.ends[0]} 1 分到 ${F.ends[1]} 5 分，這次 ${s.mean.toFixed(1)} 分` }, dot(s.mean)),
        h('div', { class: 'ends soft' }, h('span', {}, F.ends[0]), h('strong', {}, s.mean.toFixed(1)), h('span', {}, F.ends[1])), h('p', {}, s.text)); })),
      h('p', { class: 'soft gap-s' }, '分數是 1～5 的平均，不是贏過多少人。結果不會存下，重新整理就會消失。'),
    ], start,
    h('details', { class: 'soft' }, h('summary', {}, '出處'), h('p', {}, `題目：${T.source}`), h('p', {}, `${T.textSource}。`)));
}

const METHODS = { coins: '三枚銅錢', number: '梅花：數字', time: '梅花：現在時間', tarot1: '塔羅：一張牌', tarot3: '塔羅：三張牌', both: '銅錢與塔羅三張，一起看' };

const field = (label, el) => h('label', {}, label, el);
const area = (rows, max, value = '', required = true) => h('textarea', { rows, maxlength: max, required, value });

/** 卦由下往上畫；會變的爻標出 ○（老陽）或 ×（老陰）。 */
function hexagram(title, H, lines, marks) {
  return h('figure', {}, h('figcaption', {}, h('span', { class: 'soft' }, title), h('br'), h('strong', { class: 'hexname' }, H.full)),
    h('div', { class: 'hex', role: 'img', 'aria-label': `${H.full}，由下而上：${lines.map((v) => (v % 2 ? '陽' : '陰')).join('')}` },
      [...lines].reverse().map((v) => h('div', { class: (v % 2 ? 'yang' : 'yin') + (marks && (v === 6 || v === 9) ? ' moving' : '') }, h('i'), v % 2 ? null : h('i'), marks && h('b', {}, v === 9 ? '○' : v === 6 ? '×' : '')))));
}

function readingView(R) {
  const after = R.lines.map((v) => (v === 6 ? 7 : v === 9 ? 8 : v));
  const about = (H, t) => h('p', {}, h('strong', {}, `${t}：${H.situation}。`), h('br'), `${H.advice}。`);
  return h('section', { class: 'panel' }, h('div', { class: 'soft' }, METHODS[R.method] + (R.from ? `，${R.from}` : '')),
    h('div', { class: 'hexes' }, hexagram('本卦：現在的局面', R.primary, R.lines, true), R.changed && hexagram('之卦：可能的走向', R.changed, after, false)),
    about(R.primary, '現在'), R.changed && about(R.changed, '可能走向'), R.changed && h('p', { class: 'soft' }, '走向是一種可能，不是注定的結果。'),
    h('h3', { class: 'gap' }, '這次讀哪一段'), h('p', { class: 'soft' }, R.rule),
    R.focus.map((f) => h('blockquote', {}, h('div', { class: 'classic' }, f.text), h('p', {}, h('span', { class: 'soft' }, '白話：'), f.plain), h('div', { class: 'soft' }, f.from + (f.stage ? `，這個位置：${f.stage}` : '')))),
    R.focus.some((f) => /[凶厲災眚]/.test(f.text)) && h('p', { class: 'soft' }, '「凶」「厲」「災」是古人提醒「這樣走下去要當心」的用語，不是預告會出事。'),
    R.tiyong && h('p', {}, h('strong', {}, `體用：${R.tiyong.relation}。`), `體是你，${R.tiyong.ti}；用是這件事，${R.tiyong.yong}。${R.tiyong.text}`),
    h('details', { class: 'soft' }, h('summary', {}, '出處與說明'), h('p', {}, `本卦卦辭：${R.primary.judgment}`), R.changed && h('p', {}, `之卦卦辭：${R.changed.judgment}`),
      h('p', {}, '原文為《周易》通行本；選讀規則依朱熹《易學啟蒙》；體用依《梅花易數》。卦名下面的短句是本專案寫的大意，不是逐字翻譯；原文下面的白話由本專案翻譯，解讀參照朱熹《周易本義》，沒有請專家看過；別家的解法可能不同。爻位說明是本專案的整理。卦沒有被證實能預測事實。')));
}

/** 牌面用本機的圖片，逆位時整張倒過來；圖片讀不到時改用文字牌。畫面另有文字描述，所以圖片不重複朗讀。 */
function tarotView(T) {
  const SIGN = { 權杖: '杖', 聖杯: '杯', 寶劍: '劍', 錢幣: '幣' }, COURT = { 11: '侍者', 12: '騎士', 13: '皇后', 14: '國王' };
  const roman = (n) => { let r = ''; for (const [v, s] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { r += s; n -= v; } return r || '0'; };
  const textCard = (c) => h('div', { class: `tarot${c.reversed ? ' reversed' : ''}`, 'aria-hidden': 'true' }, h('span', {}, COURT[c.no] && c.suit !== '大' ? COURT[c.no] : roman(c.no)), h('strong', {}, c.name), h('span', {}, SIGN[c.suit] ?? '大牌'));
  const picture = (c) => h('img', { class: `tarot-img${c.reversed ? ' reversed' : ''}`, src: c.image, alt: '', width: 220, height: 380, onerror: (ev) => ev.target.replaceWith(textCard(c)) });
  return h('section', { class: 'panel west' }, h('h3', {}, T.cards.length === 1 ? '塔羅：一張牌' : '塔羅：三張牌'), h('div', { class: 'cols three gap-s' }, T.cards.map((c) => h('article', {}, h('h4', {}, c.position),
    picture(c),
    h('p', {}, h('strong', {}, c.name + (c.reversed ? '（逆位）' : '（正位）'))), h('p', {}, c.text), h('p', { class: 'soft' }, `畫面：${c.scene}`), h('p', { class: 'soft' }, c.topic), waiteView(T.waite, [[c.reversed ? '逆位' : '正位', c.waite]])))),
    T.pattern && h('p', {}, T.pattern),
    h('details', { class: 'soft' }, h('summary', {}, '出處與說明'), h('p', {}, '牌面是 1909 年萊德偉特塔羅，Pamela Colman Smith 繪，圖片取自 Wikimedia Commons（標示為公領域），存在這台電腦。牌義短句是現代常見的讀法，由本專案整理；和設計者偉特 1910 年原書的寫法常常不同，可以在每張牌下面展開對照。三個位置是本專案設計的牌陣。抽牌是隨機的，沒有被證實能預測事實；死神、高塔等牌也不是壞事預告。')));
}

function readingPage(m) {
  const again = () => { momentData = null; render(); scrollTo(0, 0); };
  return [h('header', {}, h('div', {}, h('h1', {}, m.trial ? '試試看' : m.question), h('div', { class: 'soft' }, m.trial ? '這次沒有寫問題，結果只是示範。' : '看完就好，這裡不會存下來。')), h('button', { onclick: again }, m.trial ? '回到提問' : '再問一件事')),
    m.thought && h('p', { class: 'pre' }, h('strong', {}, '解讀前的想法：'), m.thought), m.note && h('p', { class: 'panel', role: 'note' }, m.note), m.reading && readingView(m.reading), m.tarot && tarotView(m.tarot),
    m.reading && m.tarot && h('p', { class: 'soft' }, '兩邊說的是同一件事，還是不同的面向？相同不代表比較準，因為兩套象徵都很寬。'),
    !m.trial && h('section', {}, h('h2', {}, '它提醒了我什麼'), h('p', {}, '看到結果的那一刻，你是鬆一口氣，還是失望？有沒有一件自己就能做的小事？')), helpLine()];
}

function momentView() {
  if (momentData) return readingPage(momentData);
  const q = h('input', { maxlength: 300, required: true, placeholder: '面對這件事，我該留意什麼？', value: reask?.q ?? '' }), t = area(3, 2000, reask?.t ?? '', false);
  const num = h('input', { inputmode: 'numeric', pattern: '[0-9０-９]{2,12}', maxlength: 12, title: '2 到 12 位數字' }), numField = field('看到的數字（2 到 12 位）', num);
  const method = h('select', { onchange: sync }, Object.entries(METHODS).map(([v, x]) => h('option', { value: v }, x)));
  if (reask) method.value = reask.m;
  function sync() { const on = method.value === 'number'; numField.hidden = !on; num.required = on; num.disabled = !on; }
  sync();
  const cast = (trial) => act(async () => { reask = { q: q.value, t: t.value, m: method.value }; const r = await api('POST', 'moment', { trial, question: q.value, thought: t.value, method: method.value, number: num.disabled ? '' : num.value }); if (r.moment && !trial) reask = null; return r; }).then(() => (momentData || page === 'stop') && scrollTo(0, 0));
  return [
    h('header', {}, h('div', {}, h('h1', {}, '此刻'), h('div', { class: 'soft' }, '卦和牌給的是一個角度，不是答案。'))),
    h('form', { class: 'ask', autocomplete: 'off', onsubmit: (e) => { e.preventDefault(); cast(false); } },
      field('我想問的一件事', q), h('details', { class: 'soft' }, h('summary', {}, '怎麼問比較有用'), h('p', {}, '問「我該留意什麼」「我忽略了什麼」「現在宜進還是宜等」。少問「會不會」，也不問別人心裡在想什麼。已經有答案的事，就不必問。')),
      field('解讀前，我自己目前的想法（選填）', t), field('方式', method), numField,
      h('div', { class: 'marks' }, h('button', { class: 'main' }, '開始'), h('button', { type: 'button', onclick: () => cast(true) }, '不寫問題，先試試看')),
      h('p', { class: 'soft gap-s' }, '問題和結果都不會存下。')),
    helpLine(),
  ];
}
/** 字句偵測抓不到含蓄的說法，所以網站版在提問頁與結果頁都固定附上求助電話。 */
const helpLine = () => HOSTED && h('p', { class: 'soft gap refs' }, '如果你正處在難熬的時候，不必一個人撐。可以打', base.help.map((r, i) => [i > 0 && '、', h('a', { href: 'tel:' + r.phone.split('／')[0] }, `${r.name} ${r.phone}`), `（${r.note}）`]), '，也可以找一個信任的人陪你。台灣以外，請撥打當地的求助電話。');

let compareField = 'cause';
const tieShown = new Set(['root', 'passed']);
function learnView() {
  const { learn: K, converge: V } = learnData, name = (id) => K.cards.find((c) => c.id === id).name;
  const fold = (id, summary, ...body) => h('details', { class: 'panel fold', id: `fold-${id}`, open: unfolded.has(id), ontoggle: (e) => { e.target.open ? unfolded.add(id) : unfolded.delete(id); } }, h('summary', {}, summary), body);
  const jump = (id) => h('button', { class: 'link', type: 'button', onclick: () => { const d = document.getElementById(`fold-${id}`); d.open = true; d.scrollIntoView({ block: 'start' }); } }, name(id));
  const card = (c) => fold(c.id, [h('strong', {}, c.name), h('span', { class: 'soft' }, `　${c.region}・${c.line}`)],
    h('dl', {}, Object.entries(K.fields).filter(([f]) => f !== 'line').map(([f, t]) => [h('dt', {}, t), h('dd', {}, c[f])])),
    K.relations.filter((x) => x[0] === c.id || x[1] === c.id).map(([a, b, type, text]) => h('p', {}, h('strong', {}, `${K.relationTypes[type]}：`), jump(a === c.id ? b : a), ` ${text}`)),
    CARD_PAGE[c.id] && h('p', {}, h('button', { onclick: () => openSchool(CARD_PAGE[c.id]) }, '看圖')),
    h('p', { class: 'soft refs' }, '年代查證：', c.refs.map(([t, url], i) => [i > 0 && '、', h('a', { href: url, target: '_blank', rel: 'noreferrer' }, t)])));
  // 換勾選時只重畫這張圖，不動其他已展開的卡
  const map = h('div', {}), openFold = (id) => { const d = document.getElementById(`fold-${id}`); d.open = true; d.scrollIntoView({ block: 'start' }); d.querySelector('summary').focus({ preventScroll: true }); };
  const drawMap = (t) => { map.replaceChildren(kinship(K, tieShown, openFold, drawMap)); if (t) map.querySelector(`.tie-key.${t}`).focus(); };
  drawMap();
  const table = h('tbody', {}), select = h('select', { onchange: fill }, ['cause', 'time', 'looks', 'can', 'cannot', 'origin'].map((f) => h('option', { value: f }, K.fields[f])));
  select.value = compareField;
  function fill() { compareField = select.value; table.replaceChildren(...K.cards.map((c) => h('tr', {}, h('th', { scope: 'row' }, c.name), h('td', {}, c[compareField])))); }
  fill();
  return [
    h('header', {}, h('div', {}, h('h1', {}, '學習'), h('div', { class: 'soft' }, '它們指向同一件事，還是同一件事的不同面向？'))),
    h('h2', {}, '課程'), h('div', { class: 'cards' }, K.lessons.map((l) => fold(l.id, h('strong', {}, l.title), l.parts.map(([a, b]) => [h('h3', {}, a), h('p', {}, b)]), h('p', {}, '相關門派：', l.cards.map((c) => [jump(c), ' '])), h('p', {}, h('strong', {}, '想一想：'), l.ask)))),
    h('h2', {}, '各派有沒有關聯？'), h('p', {}, '點一個門派，看它和誰有關；點一條線，看理由。「平行」是想法相近，但沒有往來的證據。'), map,
    h('h2', {}, '各派在哪裡交會'), h('p', {}, V.answer),
    solarView(learnData.solar, door),
    h('div', { class: 'cards' }, V.meetings.map((m) => h('details', { class: 'panel fold' }, h('summary', {}, h('strong', {}, m.title)),
      h('dl', {}, m.voices.map(([id, t]) => [h('dt', {}, jump(id)), h('dd', {}, t)])), h('p', {}, h('strong', {}, '不同之處：'), m.differ), m.tab && h('button', { onclick: () => goTab(m.tab) }, m.use)))),
    h('h3', { class: 'gap' }, '合不起來的地方'), h('p', { class: 'soft' }, '這些差異保留下來，不替你選邊。'), h('dl', { class: 'apart' }, V.apart.map(([q, t]) => [h('dt', {}, q), h('dd', {}, t)])),
    h('h2', {}, '門派卡'), Object.entries(K.questions).map(([q, t]) => [h('h3', { class: 'gap' }, t), h('div', { class: 'cards' }, K.cards.filter((c) => c.question === q).map(card))]),
    h('h2', {}, '橫著比一比'), h('p', { class: 'soft' }, '相同的可以留下，不同的也留下，不硬湊成一個答案。'), h('div', { class: 'ask' }, field('比較哪一項', select)), h('table', { class: 'compare' }, table),
    h('p', { class: 'soft gap' }, '內容是本專案的整理，年代多為學界的約略看法。'),
  ];
}
const unfolded = new Set();
const PLANETS = { mars: [marsView, 'mars-nasa.jpg', '看火星的故事'], venus: [venusView, 'venus-globe.jpg', '看金星的故事', '圖是雷達量出的地形'], giants: [giantsView, 'giants-globe.jpg', '看木星與土星的故事', '圖裡的土星是電腦畫的'], mercury: [mercuryView, 'mercury-globe.jpg', '看水星的故事'], far: [farView], pair: [pairView], earth: [earthView, 'earth-globe.jpg', '看地球的故事', '真實的全圖'], milky: [milkyView, 'milky-globe.jpg', '看銀河的故事', '照片：ESO/S. Brunier'] };
const STORY_OF = { sun: 'pair', moon: 'pair', mercury: 'mercury', venus: 'venus', mars: 'mars', jupiter: 'giants', saturn: 'giants', uranus: 'far', neptune: 'far', pluto: 'far', earth: 'earth' };
/** 銀河不是一顆星，不在 STORY_OF 裡，直接用自己的名字。 */
const openStory = async (id) => { const k = STORY_OF[id] ?? id; if (k === 'far') lookFirst(id); await openTab('learn', k); scrollTo(0, 0); };
/** 占星或印度占星談到某顆星時，附上那顆星的故事。 */
const toStory = (x) => { const id = storyIn(x), S = id && STORY[id]; return S && h('button', { type: 'button', class: 'link', onclick: () => openStory(id) }, S); };
const STORY = { sun: '太陽的故事', moon: '月亮的故事', mercury: '水星的故事', venus: '金星的故事', mars: '火星的故事', jupiter: '木星的故事', saturn: '土星的故事', uranus: '天王星的故事', neptune: '海王星的故事', pluto: '冥王星的故事', earth: '上升和地球的故事' };
/** 太陽系圖裡，點一顆星之後要說什麼、通到哪裡。太陽和月亮除了自己的一頁，也能回到「今日」裡的那一段。 */
function door(id) {
  const k = STORY_OF[id] ?? id, own = learnData.solar.stars[id], [, img, label, note] = PLANETS[k], S = learnData.stories[k];
  // 同一頁裡的星各有自己的介紹和圖；三顆遠的星，點哪顆就先看哪顆
  if (own) return { title: own[0], text: own[1], label: own[2], note: own[3], img: `./planets/${id}-globe.jpg`, open: () => openStory(id), also: own[4] && [own[4], () => toToday(id)] };
  return { title: S.title, text: S.tease, img: `./planets/${img}`, note, label, open: () => openStory(id) };
}
/** 到「今日」裡的太陽或月亮那一段。 */
const toToday = async (id) => { await openTab('overview'); document.getElementById(id)?.scrollIntoView({ block: 'start' }); };
const toPair = () => h('button', { onclick: async () => { await openTab('learn', 'pair'); scrollTo(0, 0); } }, '看太陽和月亮的故事');
/** 只有木星與土星要從出生那天算起，其他星球不送生日。 */
const skyOf = (planet, place) => api('POST', 'sky', { planet, place, ...(planet === 'giants' && { profile: state.profile }) });
/** 行星的故事。換地點時只重算今晚的天空，不重畫整頁。 */
const planetPage = () => PLANETS[page][0](learnData.stories[page], skyData, {
  places: base.places, place: skyPlace, change: async (i) => { try { ({ sky: skyData } = await skyOf(skyData.planet, i)); skyPlace = i; } catch (e) { say(e.message || FAILED); } return skyData; },
  today: toToday, mine: page !== 'milky' && mineView(Object.keys(STORY_OF).filter((id) => STORY_OF[id] === page), { P: state.portrait, me, A: atlas, T: learnData.solar.mine, born: state.profile.year, today: day.date === day.today, edit: editProfile,
    toEssence: () => goTab('essence'), toToday: (ids) => toToday(['sun', 'moon'].includes(ids[0]) ? ids[0] : 'flow') }),
  back: () => { const last = seen[at - 1]; last?.tab === 'learn' && last.page === '' ? history.back() : goTab('learn'); },
});

const FIVE = [...SCHOOLS, ['jyotish', '印度占星', 'jy'], ['maya', '馬雅曆', 'my']];
/** 日曆翻頁。撕下的那張會掉下去，露出下一天。 */
async function flip(date, tear) {
  const old = document.querySelector('.sheet');
  try { ({ day, me } = await post('day', { date })); } catch (e) { return say(e.message); }
  render(); scrollTo(0, 0);
  if (!tear || !old || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const g = old.cloneNode(true); g.classList.add('torn'); g.setAttribute('aria-hidden', 'true');
  document.querySelector('.front').append(g); g.addEventListener('animationend', () => g.remove());
}
const shift = (date, n) => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const birthKey = () => { const p = state.profile; return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`; };
function frontView() {
  const D = day, birth = birthKey();
  const note = D.date === birth ? '你出生的那一天' : D.date === D.today ? null : D.date > D.today ? '還沒到的一天' : '已經過去的一天';
  return h('div', { class: 'front' }, h('h1', { class: 'sr' }, '今日'), sheet(D, note),
    h('div', { class: 'turns' }, h('button', { class: 'main', onclick: () => flip(shift(D.date, 1), true) }, '撕下這一張'), h('button', { onclick: () => flip(shift(D.date, -1)) }, '往回翻'),
      D.date !== birth && h('button', { onclick: () => flip(birth) }, '翻到出生那天'), D.date !== D.today && h('button', { onclick: () => flip(D.today) }, '回到今天'),
      h('button', { onclick: () => { mode = 'day'; school = 'astro'; goTab('portrait'); } }, '看這天的天空')),
    me.layers.length > 0 && h('p', { class: 'touch' }, h('strong', {}, `${D.date === D.today ? '今天' : '這一天'}對你　`), me.layers[3].items[0].text, ' ', h('button', { class: 'link', onclick: () => document.getElementById('flow').scrollIntoView({ block: 'start' }) }, '往下看原因')),
    h('details', { class: 'soft almanac' }, h('summary', {}, '宜忌是什麼？'), h('p', {}, atlas.almanac), h('p', {}, `宜：${D.yi.all.join('、') || '沒有列出'}`), h('p', {}, `忌：${D.ji.all.join('、') || '沒有列出'}`)));
}
const byFive = (pick) => FIVE.map(([k, name, cls]) => { const t = pick(k); return t.length > 0 && h('div', { class: cls }, `${name}：${t.join('、')}`); });
const goTab = async (t) => { await openTab(t); scrollTo(0, 0); };
const openCard = async (id) => { unfolded.add(id); await openTab('learn'); document.getElementById(`fold-${id}`)?.scrollIntoView({ block: 'start' }); };
const editProfile = () => { page = 'profile'; render(); scrollTo(0, 0); };
const needGender = () => h('p', { class: 'gap-s' }, '還沒有填性別，所以八字大運和紫微大限排不出來。', h('button', { class: 'link', onclick: editProfile }, '補上性別'));
/** 本命：先看你是什麼樣的人，再往下走到今天。 */
const SCHOOL = Object.fromEntries(FIVE.map(([k, name]) => [k, name]));
const wxOf = (c) => `wx${EL.indexOf(BRANCH_EL[c] ?? EL[Math.floor(STEMS.indexOf(c) / 2)])}`;
function essenceView() {
  const O = overviewData, P = state.portrait, p = state.profile, T = me.natal, all = [...P.statements, ...P.jyotish.statements, P.maya.statement];
  const pick = (...starts) => all.filter((s) => starts.some((x) => s.id.startsWith(x))), core = pick('BZ-DM')[0];
  const lean = (v) => O.axes.filter((a) => a.side === v || (v === 1 && a.side === -1)), word = (a) => a.poles[a.side === 1 ? 1 : 0];
  const clear = lean(1), mixed = O.axes.filter((a) => a.side === 0);
  const parts = [
    ['你的核心', '不管在哪裡，都比較不會變的部分。', pick('AS-太陽', 'ZW-命宮')],
    ['心裡需要什麼', '放鬆或不安時，比較容易出現的一面。', pick('AS-月亮', 'JY-NK')],
    ['別人先看到什麼', '初次見面、面對外界時的樣子。', pick('AS-上升', 'JY-AS')],
    ['力氣用在哪', '命盤裡偏多或沒有出現的力量，以及後天的重心。', pick('BZ-0', 'AS-EL', 'ZW-身宮')],
    ['出生那天的名字', '馬雅曆替每一天取名，這是你的那一天。', pick('MY-')],
  ];
  const born = `${p.year} 年 ${p.month} 月 ${p.day} 日 ${p.hour === null ? '時間不明' : `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`}`;
  return [
    h('header', { class: 'top' }, h('span', {}, born), h('h1', {}, '本命'), h('span', {}, p.place)),
    h('section', { class: 'essence' }, h('div', { class: `seal wx${EL.indexOf(T.element)}` }, h('b', {}, T.stem), h('span', {}, T.element)),
      h('div', {}, h('div', { class: 'kicker' }, '你的屬性'), h('p', { class: 'lead flush' }, `${T.stem}${T.element}，生在${atlas.branches[P.bazi.pillars[1][1]].split('・')[1]}`), h('p', {}, core.text),
        h('p', {}, `你出生的季節，${T.element}正在「${T.birthTide.name}」的位置，像${T.birthTide.water}。${T.birthTide.text.split('。')[0]}。`),
        h('p', { class: 'soft' }, T.birthTide.name === '死' ? me.tide.note : me.tide.note.split('「死」')[0]))),
    P.compare && h('p', { class: 'gap-s' }, `你在 23 點後出生，屬性會隨換日方式改變：${P.compare.map((c) => `${BOUNDARY[c.boundary][0]}是${c.pillars[2][0]}${EL[Math.floor(STEMS.indexOf(c.pillars[2][0]) / 2)]}`).join('，')}。目前採用${BOUNDARY[P.dayBoundary][0]}。`, h('button', { class: 'link', onclick: () => openSchool('bazi') }, '比較或切換')),
    !p.gender && needGender(),
    P.notes.map((n) => h('p', { class: 'soft gap-s' }, n)),
    h('h2', {}, '你的特色'),
    clear.length ? [h('p', { class: 'soft' }, '這些面向沒有互相矛盾的說法，小字是談到它的門派。各派看的是同一個生日，合起來只算一種來源。'), h('ul', { class: 'traits' }, clear.map((a) => h('li', {}, h('strong', {}, word(a)), h('div', {}, a.options[a.side === 1 ? 1 : 0]), h('span', { class: 'soft' }, [...new Set(a.birth.map((v) => SCHOOL[v.school]))].join('、')))))] : h('p', {}, '各派對你的說法不一，沒有哪個面向是一致的。'),
    mixed.length > 0 && h('p', { class: 'gap-s' }, h('strong', {}, '兩面都有：'), mixed.map((a) => `${a.poles[0]}與${a.poles[1]}`).join('、'), '。各派說法不同，可能是不同情境下的你。'),
    outline(O),
    h('div', { class: 'marks gap-s' }, h('button', { class: 'main', onclick: () => goTab('overview') }, '時間走到今天，對你有什麼影響'), h('button', { onclick: () => openSchool('bazi') }, '看命盤的圖')),
    classicsView(P),
    h('h2', {}, '從不同位置看你'), h('p', { class: 'soft' }, '每一張都引用一個門派的說法，點「出處」可以看來源。'),
    parts.filter(([, , list]) => list.length).map(([t, about, list]) => h('section', { class: 'view' }, h('div', {}, h('h3', {}, t), h('p', { class: 'soft' }, about)), h('div', { class: 'cols' }, list.map(card)))),
    P.bone && h('p', { class: 'soft gap' }, `民間的稱骨算法，你是${P.bone.total}。`, h('button', { class: 'link', onclick: () => openSchool('bazi') }, '到八字圖頁看詩與說明')),
  ];
}

/** 一段典籍：原文、白話、你的盤、提醒，最後說明哪些是後來加的。 */
function classic(c) {
  return h('article', { class: 'book' }, h('div', {}, h('h3', {}, c.title), h('a', { href: c.url, target: '_blank', rel: 'noreferrer', class: 'soft' }, c.book)),
    h('div', {}, (c.lines || c.quote) && h('blockquote', { class: 'classic', lang: c.lang ?? null }, c.lines ? c.lines.map(([s, t]) => h('p', {}, c.lines.length > 1 && h('span', { class: 'soft' }, `${s}條`), t)) : c.quote),
      h('dl', {}, h('dt', {}, '白話'), h('dd', {}, c.plain),
        c.found.length > 0 && [h('dt', {}, '你的盤'), h('dd', {}, c.about && h('p', { class: 'soft' }, c.about), h('ul', { class: 'found' }, c.found.map((f) => h('li', { class: f.state.startsWith('沒有') ? 'none' : null }, h('strong', {}, f.name), h('span', {}, f.state), f.note && h('span', { class: 'soft' }, f.note)))))],
        c.today && [h('dt', {}, '今天的讀法'), h('dd', {}, c.today)],
        h('dt', {}, '想提醒你'), h('dd', {}, h('strong', {}, c.heed)), c.later ? [h('dt', {}, '後來加的'), h('dd', { class: 'soft' }, c.later)] : null)));
}
function classicsView(P) {
  const other = P.compare?.find((c) => c.boundary !== P.dayBoundary);
  return [h('h2', { id: 'books' }, '原書想告訴你什麼'), h('p', { class: 'soft' }, '八字與紫微多半在說「遇到什麼會怎樣」；占星、印度和馬雅的古書說得很直，好壞都照寫。它們寫的是古人看重的事，不是對你的判決。'),
    h('h3', { class: 'gap-s' }, '八字與紫微'),
    P.classics.bazi.map(classic), P.classics.ziwei.length ? P.classics.ziwei.map(classic) : h('p', { class: 'gap-s' }, '紫微要有出生時間才能排盤，所以這裡只有八字。'),
    P.palaces && palaceBooks(P),
    other && h('details', { class: 'gap-s' }, h('summary', {}, `如果改用${BOUNDARY[other.boundary][0]}，八字的兩段會變成`), other.classics.map(classic)),
    h('p', { class: 'soft gap-s' }, P.classics.edition),
    [['astro', '占星'], ['jyotish', '印度占星'], ['maya', '馬雅曆']].map(([k, t]) => [h('h3', { class: 'gap', id: `books-${k}` }, t), P.classics[k].map(classic)])];
}

/** 命宮以外的十一宮，照生活裡常問的順序收成可以點開的清單。 */
const PALACE_ORDER = ['官祿', '財帛', '夫妻', '福德', '遷移', '交友', '田宅', '父母', '兄弟', '子女', '疾厄'];
function palaceBooks(P) {
  const one = (name) => { const x = P.palaces.find((q) => q.name === name), b = x.book;
    return h('details', { class: 'fold room' }, h('summary', {}, h('strong', {}, x.title), h('span', { class: 'who-in' }, x.reading.map((r) => r.star).join('、'), x.borrowed && '（借）'), h('span', {}, b.items.map((c) => c.plain).join(' ') || '這一版原書沒有寫')),
      h('p', {}, h('strong', {}, '原書在問：'), `${b.ask}。`), h('p', { class: 'soft' }, b.now), b.items.map(classic),
      b.missing.length > 0 && h('p', { class: 'soft' }, `這一版原書沒有寫${b.missing.join('、')}在${x.title}的情形。`)); };
  return [h('h3', { class: 'gap', id: 'rooms' }, '紫微的其他十一宮'), h('p', { class: 'soft' }, '每一宮是生活的一塊。點開看原文。標「借」的，是宮裡沒有主星，照傳統看對面那一宮的星。'), h('div', { class: 'cards' }, PALACE_ORDER.map(one))];
}

/** 十個面向：各派怎麼說並排，沒有談到的也照寫。 */
function outline(O) {
  const side = (a, v) => a.poles[v === 1 ? 1 : 0];
  return h('details', { class: 'gap', id: 'outline' }, h('summary', {}, '看十個面向，各派分別怎麼說'), h('div', { class: 'gap-s' }, O.axes.map((a) => h('div', { class: 'rel' }, h('strong', {}, `${a.poles[0]} ↔ ${a.poles[1]}`),
    h('div', {}, a.birth.length ? byFive((k) => a.birth.filter((v) => v.school === k).map((v) => `${v.title.split('：')[0]}→${side(a, v.pole)}`)) : h('div', { class: 'soft' }, '沒有談到'))))));
}

/** 太陽與月亮共用的版面：一行說法、依門派分組、出處、左標題右內容、古文、事實與說法。 */
const sayLine = (x) => h('div', { class: 'item' }, h('strong', {}, x.title), h('p', {}, x.text), h('div', { class: 'soft' }, x.basis), toStory(x));
const grouped = (list) => [...new Set(list.map((x) => x.school))].map((k) => h('div', { class: 'also' }, h('h4', {}, k), h('div', {}, list.filter((x) => x.school === k).map(sayLine))));
const fromBooks = (list) => { const t = [...new Set(list.map((x) => x.source).filter(Boolean))]; return t.length > 0 && h('details', { class: 'soft' }, h('summary', {}, '出處'), t.map((x) => h('p', {}, x))); };
const part = (title, about, ...kids) => h('section', { class: 'layer' }, h('div', { class: 'when' }, h('h3', {}, title), h('p', { class: 'soft' }, about)), h('div', {}, kids));
const oldTexts = (title, list) => [h('h3', { class: 'gap' }, title), list.map((q) => h('article', { class: 'book' }, h('div', {}, h('h3', {}, q.title), h('a', { href: q.url, target: '_blank', rel: 'noreferrer', class: 'soft' }, q.book)), h('div', {}, h('blockquote', { class: 'classic', lang: q.lang ?? null }, q.quote), h('p', {}, q.plain))))];
const factOrClaim = (X) => [h('h3', { class: 'gap' }, '哪些是事實，哪些是說法'), h('dl', { class: 'kinds' }, X.kinds.map(([t, d]) => [h('dt', {}, t), h('dd', {}, d)])),
  h('p', { class: 'soft refs' }, '現代資料：', X.refs.map(([t, u], i) => [i > 0 && '、', h('a', { href: u, target: '_blank', rel: 'noreferrer' }, t)]))];
const meeting = (title, X) => part(title, '這一段每個人不同。', X.west.length > 0 ? [grouped(X.west), fromBooks(X.west)] : h('p', { class: 'soft' }, '沒有出生時間，西洋占星排不出宮位。'), h('ul', { class: 'gap-s' }, X.returns.map((t) => h('li', {}, t))));

/** 太陽：三把尺、出生時與這一天、日主遇到的季節，以及各派怎麼說兩者相遇。 */
function sunView(S, T, tideData, label) {
  return [
    h('h2', { id: 'sun' }, '節氣與太陽'), h('p', { class: 'soft' }, '八字的月、西洋的星座、印度的星座，量的都是太陽走到哪裡，只是起點不同。這張圖把三把尺疊在一起。'),
    solar(S, atlas, label), S.south && h('p', { class: 'gap-s' }, S.south),
    part('你出生時的太陽', '這一刻不會變，各派用它認識你。', grouped(S.natal), fromBooks(S.natal), h('p', { class: 'soft gap-s' }, S.without)),
    part(`${label}的太陽`, '太陽約 365 天走一圈。', grouped(S.today), fromBooks(S.today)),
    meeting('兩者相遇', S),
    h('h3', { class: 'gap' }, `八字：${T.element}在一年裡的潮汐`), h('p', { class: 'soft' }, `你的日主是${T.stem}${T.element}，在四季裡有起有落。這裡的潮汐是比喻，不是海的潮汐。`), tide(T, tideData, label),
    h('h3', { class: 'gap' }, '印度：從你的月亮數到太陽'), S.india.map(classic), h('p', { class: 'soft gap-s' }, S.differ),
    oldTexts('三段古文，看著同一個太陽', S.quotes), factOrClaim(S), toPair(),
  ];
}

/** 月亮：你出生時的、這一天的，以及各派怎麼說兩者相遇。 */
function moonView(M, label) {
  return [
    h('h2', { id: 'moon' }, '月亮'), h('p', { class: 'soft' }, '你出生時的月亮不會變，天上的月亮每天在走。先看兩個月亮各在哪裡，再看各派怎麼說它們相遇。'),
    lunar(M, label),
    part('你出生時的月亮', '各派用它談你的心。', grouped(M.natal), fromBooks(M.natal), h('p', { class: 'soft gap-s' }, M.without)),
    part(`${label}的月亮`, '這一段每個人都一樣。', grouped(M.today), fromBooks(M.today)),
    meeting('兩個月亮相遇', M), M.india.map(classic), h('p', { class: 'soft gap-s' }, M.differ),
    oldTexts('三段古文，看著同一個月亮', M.quotes), factOrClaim(M), toPair(),
  ];
}

/** 今日：日曆，接著是時間一層層走到今天，對這張本命盤的影響。 */
function overviewView() {
  const O = overviewData, D = day, T = me.natal, now = D.date === D.today;
  const when = now ? { decade: '這十年', year: '今年', month: '這個月', day: '今天' } : { decade: '那十年', year: '那一年', month: '那個月', day: '那一天' };
  const layer = (l) => {
    const own = l.items.filter((x) => x.school === 'bazi'), rest = FIVE.slice(1).map(([k, name]) => [name, l.items.filter((x) => x.school === k)]).filter(([, x]) => x.length);
    return h('section', { class: 'layer' }, h('div', { class: 'when' }, h('h3', {}, when[l.id]), l.pillar && h('div', { class: 'gz' }, [...l.pillar].map((c) => h('b', { class: wxOf(c) }, c))), h('p', { class: 'soft' }, l.span), l.id === 'decade' && !state.profile.gender && h('button', { class: 'link', onclick: editProfile }, '補上性別')),
      h('div', {}, own.length > 0 && h('div', { class: 'own' }, own.map(sayLine)), rest.map(([name, list]) => h('div', { class: 'also' }, h('h4', {}, name), h('div', {}, list.slice(0, 2).map(sayLine), list.length > 2 && h('details', {}, h('summary', {}, `還有 ${list.length - 2} 項`), list.slice(2).map(sayLine))))),
        l.items.length > 0 && h('details', { class: 'soft' }, h('summary', {}, '出處'), [...new Set(l.items.map((x) => x.source))].map((t) => h('p', {}, t)))));
  };
  const cell = (list) => h('td', { class: list.length ? 'hit' : null }, list.length ? list.map((k) => h('span', {}, { jyotish: '印度', maya: '馬雅' }[k] ?? SCHOOL[k])) : h('span', { class: 'sr' }, '沒有談到'));
  const thread = (t) => { const on = Object.values(t.by).some((x) => x.length), say = t.leans.filter((l) => l.side !== null);
    return h('tbody', { class: on ? null : 'quiet' }, h('tr', {}, h('th', { scope: 'row' }, t.name), ['decade', 'year', 'month', 'day'].map((k) => cell(t.by[k]))),
      h('tr', { class: 'say' }, h('td', { colspan: 5 }, say.length ? say.map((l) => h('p', {}, h('strong', {}, l.side ? l.poles[l.side === 1 ? 1 : 0] : `${l.poles[0]}與${l.poles[1]}都有`), '　', l.text)) : h('p', { class: 'soft' }, t.leans[0].text)))); };
  return [
    frontView(),
    h('h2', { id: 'flow' }, `時間走到${now ? '今天' : `${D.year}/${D.month}/${D.day}`}，對你的影響`),
    h('p', {}, '你是', h('button', { class: 'link who', onclick: () => goTab('essence') }, `${T.stem}${T.element}`), '。同一天對每個人不同，這裡拿這段時間和你的本命比，看輪到哪些話題。'),
    me.layers.length ? [
      h('p', { class: 'soft' }, '紅格表示那一派在那段時間談到這個話題，下面一行是依你的本命傾向寫的做法。'),
      h('table', { class: 'threads' }, h('thead', {}, h('tr', {}, h('th', {}, '話題'), ['decade', 'year', 'month', 'day'].map((k) => h('th', { scope: 'col' }, when[k])))), me.threads.map(thread)),
      h('h2', {}, '一層一層看'), h('p', { class: 'soft' }, '從最長的時間走到最短的。每一項下面的小字，是它怎麼算出來的。'), me.layers.map(layer),
      sunView(me.sun, T, me.tide, now ? '今天' : `${D.month}/${D.day}`), moonView(me.moon, now ? '今天' : `${D.month}/${D.day}`),
    ] : null,
    me.notes.map((n) => h('p', { class: 'soft gap-s' }, n)),
    h('h2', {}, '看完之後'), h('p', { class: 'soft' }, '各派提供說法，怎麼用由你決定。'),
    h('ol', { class: 'loop' }, O.steps.map((s) => h('li', {}, h('button', { onclick: () => goTab(s.tab) }, h('strong', {}, s.name), h('span', { class: 'soft' }, s.status))))),
  ];
}

const openTab = (t, p = '') => act(async () => {
  tab = t; page = p;
  // 重新取得當天：隔夜沒關頁面會換成新的一天
  if (t === 'overview' || t === 'essence') { ({ day, me } = await post('day', day.date === day.today ? {} : { date: day.date })); return post('overview'); }
  if (t === 'learn') { const [k, s] = await Promise.all([api('GET', t), PLANETS[p] ? skyOf(p, skyPlace) : {}]); return { ...k, ...s }; }
  return t === 'time' ? post('year', { year: yearData?.detail.year ?? Math.max(new Date().getFullYear(), state.profile.year) }) : {};
});
const tabs = () => h('nav', { 'aria-label': '畫面' }, [['essence', '本命'], ['overview', '今日'], ['time', '時間'], ['portrait', '圖譜'], ['moment', '此刻'], ['learn', '學習']].map(([k, t]) =>
  h('button', { 'aria-current': tab === k ? 'page' : null, onclick: () => goTab(k) }, t)));

function timeView() {
  const { timeline: T, detail: D, current, birthYear, maya, dasha } = yearData, year = D.year;
  const go = (y) => act(() => post('year', { year: y }));
  const row = (label, cls, f) => h('tr', { class: cls }, h('th', { scope: 'row' }, label), T.map((c) => h('td', { class: c.year === year ? 'on' : null }, f(c))));
  // 相鄰且相同的大運、大限合併成一格
  const span = (label, cls, key) => {
    const list = []; for (const c of T) { const l = list.at(-1); if (l && l.v === c[key]) l.n++; else list.push({ v: c[key], n: 1 }); }
    return h('tr', { class: cls }, h('th', { scope: 'row' }, label), list.map((d) => h('td', { colspan: d.n, class: 'span' }, d.v ?? '未填性別')));
  };
  const hasZiwei = D.statements.some((s) => s.school === 'ziwei');
  const card = (s) => h('article', { class: 'panel card' }, h('h3', {}, s.title), h('div', { class: 'soft' }, s.basis + (s.uncertain ? '（不確定）' : '')), h('p', {}, s.text), toStory(s), h('details', { class: 'soft' }, h('summary', {}, '出處'), s.source));
  const col = (k, name, empty) => { const list = D.statements.filter((s) => s.school === k); return h('section', { class: { bazi: 'east', ziwei: 'star', astro: 'west' }[k] }, h('h3', {}, name), h('div', { class: 'cards' }, list.length ? list.map(card) : h('p', { class: 'soft' }, empty))); };
  const title = (id) => D.statements.find((s) => s.id === id).title;
  const when = (iso) => new Date(iso).toLocaleDateString('zh-TW');
  const first = T[0].year;
  return [
    h('header', {}, h('div', {}, h('h1', {}, '時間'), h('div', { class: 'soft' }, '十二年一頁，正好是地支與小限的一輪。')), h('div', { class: 'marks' }, year !== current && h('button', { onclick: () => go(current) }, '回到今年'))),
    h('div', { class: 'scroll panel', tabindex: 0, role: 'region', 'aria-label': '時間軸，可左右捲動' }, h('table', { class: 'time' }, h('tbody', {},
      h('tr', {}, h('th', { scope: 'row' }, '年'), T.map((c) => h('td', { class: c.year === year ? 'on' : null }, h('button', { 'aria-current': c.year === year ? 'date' : null, onclick: () => go(c.year) }, String(c.year))))),
      row('滿歲', '', (c) => String(c.age)),
      span('大運', 'east', 'decade'), row('流年', 'east', (c) => c.pillar),
      hasZiwei && [span('大限', 'star', 'limit'), row('流年宮', 'star', (c) => c.palace ?? '—')],
      row('小限', 'west', (c) => c.house ? `${c.house} 宮` : '—'), row('星座', 'west', (c) => c.sign ?? '—')))),
    h('div', { class: 'marks' }, h('button', { disabled: first <= birthYear, onclick: () => go(first - 12) }, '前 12 年'), h('button', { disabled: first + 12 > Math.min(birthYear + 109, 2100), onclick: () => go(first + 12) }, '後 12 年')),
    h('h2', {}, `${year} 年怎麼看`), h('p', { class: 'soft' }, '以下是傳統的主題，不是事件預告。換年的日子不同：八字流年在立春，紫微在正月初一，小限在生日，行運看實際日期。'),
    D.notes.map((n) => h('p', { class: 'soft' }, n)),
    h('div', { class: 'cols three' }, col('bazi', '八字：背景季節', '沒有資料'), hasZiwei && col('ziwei', '紫微：輪到的場景', ''), col('astro', '占星：輪到的焦點', '這一年沒有主要的行運。')),
    h('h2', {}, '各派把焦點放在哪'), h('p', { class: 'soft' }, '領域分類是本專案的整理。重疊只代表話題相同，不代表更可能發生。'),
    D.areas.map((a) => { const n = SCHOOLS.filter(([k]) => a.by[k].length).length; return h('div', { class: 'rel' }, h('strong', {}, n > 1 ? `${n} 派談到` : '一派談到'), h('div', {}, a.name, h('br'), bySchool(a.by, title))); }),
    dasha && h('section', { class: 'india' }, h('h2', {}, '印度占星：行星大運'), h('p', { class: 'soft' }, '九個主星輪流當背景，共 120 年。看的是主題輪替，不是事件預告。這裡單獨呈現，不列入上面的比較。'),
      h('div', { class: 'cols' }, dasha.now.map((d) => h('article', { class: 'panel' }, h('h3', {}, `${d.lord}大運`), h('div', { class: 'soft' }, `${when(d.start)} 至 ${when(d.end)}`), h('p', {}, `背景主題：${d.theme}。`),
        h('div', { class: 'soft' }, `${year} 年經過的小運`), h('ul', { class: 'plain' }, d.subs.map((s) => h('li', {}, h('strong', {}, s.lord), `　${when(s.start)} 至 ${when(s.end)}`, h('br'), h('span', { class: 'soft' }, s.theme)))))),
        h('details', { class: 'panel' }, h('summary', {}, '一生的九段大運'), h('table', {}, h('tbody', {}, dasha.list.filter((d) => new Date(d.start).getFullYear() < birthYear + 110).map((d, i) => h('tr', {}, h('th', { scope: 'row' }, d.lord), h('td', {}, `${i ? new Date(d.start).getFullYear() : birthYear}～${new Date(d.end).getFullYear()}`), h('td', {}, d.theme))))), h('p', { class: 'soft gap-s' }, dasha.source)))),
    maya.returns.length > 0 && h('section', { class: 'maya' }, h('h2', {}, '馬雅曆：這一年的回歸日'), h('p', { class: 'soft' }, `出生日「${maya.name}」每 260 天回來一次，可以當成停下來回顧的日子。它不說這一年是好是壞。`),
      h('ul', {}, maya.returns.map((r) => h('li', {}, h('div', {}, h('strong', {}, `${r.year}/${r.month}/${r.day}`), `　第 ${r.count} 次回來`, r.round && h('p', {}, '這次 365 日曆也同時回到出生時的位置，剛好走完 52 年的大輪，中美洲古文明很重視這個週期。')))))),
  ];
}

const BOUNDARY = { '23:00': ['23:00 換日', '子時一到就算新的一天。'], '00:00': ['午夜換日（夜子時）', '過了午夜才算新的一天。'] };
function boundaryView(P) {
  return h('section', {}, h('h2', {}, '你在 23 點出生：兩種排法'),
    h('p', { class: 'soft' }, '各派對「哪一刻換日」看法不同，日柱因此不同，十神與流年也跟著變。紫微的農曆日也會差一天，星曜位置跟著移動。沒有公認的標準答案；讀起來像自己，也不能證明那一派才對。占星不受影響。'),
    h('div', { class: 'cols' }, P.compare.map((c) => {
      const on = c.boundary === P.dayBoundary, [name, why] = BOUNDARY[c.boundary];
      return h('div', { class: 'panel east' }, h('h3', {}, `${name}：日主${c.pillars[2][0]}`), h('div', { class: 'soft' }, `日柱 ${c.pillars[2]}。${why}`),
        c.cards.map((s) => h('p', {}, h('strong', {}, s.title), h('br'), s.text)),
        h('button', { 'aria-pressed': String(on), disabled: on, onclick: () => { palacePick = null; act(() => api('POST', 'profile', { profile: { ...state.profile, dayBoundary: c.boundary } }), '已切換'); } }, on ? '目前採用' : '改用這種'));
    })));
}

/** 圖譜：一派一頁，左邊是圖，右邊是點到的說明。 */
const ATLAS = ['bazi', 'ziwei', 'astro', 'jyotish', 'maya', 'yijing', 'tarot', 'bigfive', 'compare'];
const CARD_PAGE = { bazi: 'bazi', ziwei: 'ziwei', astrology: 'astro', jyotish: 'jyotish', maya: 'maya', yijing: 'yijing', tarot: 'tarot', bigfive: 'bigfive' };
const openSchool = (k) => { school = k; goTab('portrait'); };
function atlasView() {
  const P = state.portrait, p = state.profile, A = atlas, D = day, S = A.schools[school];
  const go = (k) => { school = k; render(); scrollTo(0, 0); document.querySelector('.index [aria-current]')?.focus({ preventScroll: true }); };
  const dated = ['bazi', 'astro', 'jyotish', 'maya'].includes(school), birthBased = dated || school === 'ziwei', onDay = dated && mode === 'day', W = onDay ? S.day : S;
  const born = `${p.year} 年 ${p.month} 月 ${p.day} 日 ${p.hour === null ? '時間不明' : `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`}`;
  const set = (m) => { mode = m; const y = scrollY; render(); scrollTo(0, y); };
  const cards = { bazi: P.statements.filter((s) => s.school === 'bazi'), ziwei: P.statements.filter((s) => s.school === 'ziwei'), astro: P.statements.filter((s) => s.school === 'astro'), jyotish: P.jyotish.statements, maya: [P.maya.statement] }[school] ?? [];
  const fig = {
    bazi: () => bazi(P, A, D, onDay), astro: () => astro(P, A, D, onDay), jyotish: () => jyotish(P, A, D, onDay), maya: () => maya(P, A, D, onDay),
    ziwei: () => P.palaces ? ziwei(P, palacePick, (b) => { palacePick = b; }) : h('p', {}, '紫微要有出生時間才能排盤。知道時間後，可以在最下面「修改出生資料」補上。'),
    yijing: () => yijing(A), tarot: () => tarot(A, suit, (x) => { suit = x; set(mode); }), bigfive: testView, compare: compareView,
  }[school]();
  const more = {
    bazi: () => [h('details', {}, h('summary', {}, '十神的數量'), h('table', { class: 'mini-t' }, h('tbody', {}, Object.entries(P.bazi.groups).map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, A.groups[k][0]), h('td', {}, String(v)))))), h('p', { class: 'soft' }, '這裡月支會加重計算，日主自己不算，所以和圖上的字數不同。')), solarNote(P), P.compare && boundaryView(P), boneView(P)],
    ziwei: () => [P.palaces && solarNote(P), P.compare && boundaryView(P)],
    astro: () => h('details', {}, h('summary', {}, '星體位置表'), h('table', { class: 'mini-t' }, h('tbody', {}, P.astro.angles && h('tr', {}, h('th', { scope: 'row' }, '上升'), h('td', {}, P.signs[Math.floor(P.astro.angles.asc / 30)]), h('td', {}, deg(P.astro.angles.asc)), h('td', {}, '第 1 宮')),
      P.astro.bodies.map((b) => h('tr', {}, h('th', { scope: 'row' }, b.name), h('td', {}, b.signs.map((x) => P.signs[x]).join('或')), h('td', {}, P.known ? deg(b.lon) : '約 ' + deg(b.lon)), h('td', {}, b.house ? `第 ${b.house} 宮` : '')))))),
    jyotish: () => [h('p', { class: 'gap-s' }, `你的 9 個星體與交點裡，有 ${P.jyotish.moved} 個換了星座。`), h('details', {}, h('summary', {}, '哪一邊才對？'), P.jyotish.notes.map((n) => h('p', {}, n)))],
    maya: () => [h('details', {}, h('summary', {}, '讀之前先知道'), P.maya.notes.map((n) => h('p', {}, n))), h('details', {}, h('summary', {}, '為什麼和我查過的「星系印記」不一樣？'), h('p', {}, P.maya.dreamspell))],
  }[school]?.();
  return [
    h('nav', { class: 'index', 'aria-label': '門派' }, ATLAS.map((k) => h('button', { 'aria-current': k === school ? 'page' : null, onclick: () => go(k) }, { astro: '占星', ziwei: '紫微', compare: '對照' }[k] ?? A.schools[k].name))),
    h('header', { class: 'top' }, h('span', {}, onDay ? `${D.year} 年 ${D.month} 月 ${D.day} 日` : birthBased ? born : ''), h('h1', {}, S.name), h('span', {}, S.era)),
    h('p', { class: 'lead' }, W.lead),
    dated && h('div', { class: 'marks', role: 'group', 'aria-label': '看哪一天' }, h('button', { 'aria-pressed': String(!onDay), onclick: () => set('birth') }, '我出生那天'), h('button', { 'aria-pressed': String(onDay), onclick: () => set('day') }, D.date === D.today ? '今天' : `日曆上的 ${D.month}/${D.day}`)),
    W.steps.length > 0 && h('ol', { class: 'steps' }, W.steps.map((t, i) => h('li', {}, school === 'astro' && !onDay && !P.known && i === 1 ? '沒有出生時間，所以不畫十二宮與上升。' : t))),
    fig,
    birthBased && !onDay && P.notes.map((n) => h('p', { class: 'soft gap-s' }, n)),
    more && !(onDay && school !== 'maya') && h('div', { class: 'more' }, more),
    cards.length > 0 && [h('h2', {}, `${S.name}怎麼說你`), h('div', { class: 'cols' }, cards.map(card))],
    birthBased && !onDay && P.classics[school]?.length > 0 && [h('h2', {}, '原書怎麼寫'), P.classics[school].map(classic)],
    school === 'yijing' && h('button', { class: 'main gap', onclick: () => goTab('moment') }, '問一件事'), school === 'tarot' && h('button', { class: 'main gap', onclick: () => goTab('moment') }, '抽一張牌'),
    h('p', { class: 'soft gap' }, S.source, S.card && h('button', { class: 'link', onclick: () => openCard(S.card) }, `認識${S.name}的來歷與限制`)),
  ];
}

/** 時辰採用鐘面時間，說清楚沒有換算真太陽時，以及誰會受影響。 */
const solarNote = (P) => P.known && h('details', {}, h('summary', {}, '時辰用的是哪一種時間？'),
  h('p', {}, '用出生地當時的鐘面時間；如果當時實施夏令時間，會先扣回來。沒有再換算成「真太陽時」。'),
  h('p', {}, '真太陽時以太陽實際走到的位置為準，太陽在正南或正北最高點時是中午 12 點。它和鐘面時間的差距來自兩個地方：出生地和時區標準經線每差 1 度，差 4 分鐘；地球繞太陽的速度與傾斜，一年之中再差最多約 16 分鐘。在台灣，兩者合計最多差二十多分鐘。'),
  h('p', {}, '有些排法會換算，有些不會。如果你出生在時辰交界附近（單數整點前後，例如 9 點、11 點），換算後時柱與紫微的命宮可能不同，可以兩種都對照看看。占星與印度占星直接用出生的那一刻計算，不受影響。'));

/** 稱骨：只列數字、原詩與白話，不用圖形表示輕重。 */
function boneView({ bone: B }) {
  if (!B) return h('section', {}, h('h2', {}, '稱骨'), h('p', {}, '稱骨要有出生時辰才能算。'));
  return h('section', {}, h('h2', {}, '稱骨：民間說的「幾兩重」'), h('p', {}, B.notes[0]),
    h('table', { class: 'mini-t' }, h('tbody', {}, B.parts.map((x) => h('tr', {}, h('th', { scope: 'row' }, x.name), h('td', {}, x.value), h('td', {}, x.weight))), h('tr', {}, h('th', { scope: 'row' }, '合計'), h('td', {}), h('td', {}, h('strong', {}, B.total))))),
    h('blockquote', { class: 'gap-s' }, h('div', { class: 'classic-s' }, B.verse)), h('p', {}, h('strong', {}, '白話　'), B.plain),
    B.notes.slice(1).map((n) => h('p', { class: 'soft' }, n)), h('details', { class: 'soft' }, h('summary', {}, '出處'), B.source));
}

function compareView() {
  const { portrait: P } = state, both = P.relations.filter((r) => r.type !== '只有一派談到'), one = P.relations.filter((r) => r.type === '只有一派談到');
  return h('div', {}, h('p', { class: 'soft' }, '比較八字、紫微與占星。軸線的對應是本專案的整理，不是古籍原有的換算。'),
    both.length ? both.map(relation) : h('p', {}, '這張盤裡，各派談的是不同面向，沒有重疊。'),
    one.length > 0 && h('details', {}, h('summary', {}, `互補：只有一派談到的 ${one.length} 個面向`), one.map(relation)));
}

const footer = () => h('footer', { class: 'soft' }, h('p', {}, '資料只留在這個頁面，不會存下。重新整理就會清空。'), h('div', { class: 'marks' },
  h('button', { class: 'link', onclick: editProfile }, '修改出生資料'), h('button', { class: 'link', onclick: () => location.reload() }, '清空，重新輸入')), HOSTED && h('p', { class: 'soft refs' }, h('a', { href: './licenses.txt' }, '使用的程式庫與授權')));

/**
 * 「上一頁」回到前一個畫面。走過的畫面只記在這個變數裡；瀏覽器的紀錄只放編號，不放出生資料、問題或結果。
 * RUN 用來認出重新整理以前留下的舊紀錄，遇到就跳過。
 */
const RUN = Math.random(), seen = [];
let at = -1, going = 0;
const nowView = () => ({ page: state.profile ? page : 'profile', tab, school: tab === 'portrait' ? school : null, step: page === 'quiz' ? quiz?.step : null, momentData: tab === 'moment' ? momentData : null });
function remember() {
  const v = nowView(), last = seen[at];
  if (last && Object.keys(v).every((k) => v[k] === last[k])) return;
  if (last && history.state?.run !== RUN) history.replaceState({ run: RUN, at }, ''); // 停在舊紀錄上時，先換成這一次的
  at += 1; seen.length = at; seen.push(v);
  if (at === 0) history.replaceState({ run: RUN, at }, ''); else history.pushState({ run: RUN, at }, '');
}
addEventListener('popstate', async (e) => {
  if (!e.state) return;
  if (e.state.run !== RUN) return history.back();
  if (page === 'quiz' && quiz) collectQuiz();
  at = e.state.at;
  if (seen[at].page === 'quiz' && !quiz) Object.assign(seen[at], { page: '', step: null }); // 問卷已經交出去了
  const v = seen[at], turn = ++going;
  if (v.tab === 'portrait') school = v.school;
  if (v.tab === 'moment') momentData = v.momentData;
  if (v.step !== null && quiz) quiz.step = v.step;
  await openTab(v.tab, v.page);
  if (turn === going) scrollTo(0, v.y ?? 0);
});
history.scrollRestoration = 'manual';
// 換畫面時舊內容已經不在，所以平常就記下捲到哪裡
addEventListener('scroll', () => { if (seen[at]) seen[at].y = scrollY; }, { passive: true });

function render() {
  remember();
  const form = page === 'stop' && stop ? stopView(stop) : page === 'quiz' && quiz ? quizView() : !state.profile || page === 'profile' ? profileView() : null;
  const view = form ?? [tab === 'essence' && overviewData ? essenceView() : tab === 'overview' && overviewData ? overviewView() : tab === 'learn' && PLANETS[page] && learnData && skyData?.planet === page ? planetPage() : tab === 'learn' && learnData ? learnView() : tab === 'moment' ? momentView() : tab === 'time' && yearData ? timeView() : atlasView(), footer()];
  app.replaceChildren(...[view].flat(Infinity).filter(Boolean));
  railEl.replaceChildren(...(form ? [] : [tabs(), h('p', { class: 'motto', 'aria-hidden': 'true' }, '命運不是一本厚書，', h('br'), '一天撕一張。')]));
  const on = app.querySelector('.index [aria-current]'); if (on) on.parentElement.scrollLeft = on.offsetLeft - 60; // 窄螢幕時讓目前的門派露出來
  bindEl.textContent = day ? `${day.today.replaceAll('-', '/')}` : '';
}
async function start() {
  try { ({ base } = await api('GET', 'base')); atlas = base.atlas; await ready(); render(); }
  catch { app.replaceChildren(h('p', {}, FAILED)); }
}
/** 每個畫面都要用到的日曆與總覽，只在缺少時才算。 */
async function ready() {
  if (!day || (state.profile && !me)) ({ day, me } = await post('day', day && day.date !== day.today ? { date: day.date } : {}));
  if ((tab === 'overview' || tab === 'essence') && state.profile) overviewData = (await post('overview')).overview;
}
// 按「上一頁」回來時，瀏覽器可能把整頁連同資料復原；一律重新開始
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
start();
