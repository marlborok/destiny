/** 產生可放在任何靜態網站的版本：node scripts/build.mjs → site/。計算程式和本機版是同一份，只去掉型別、換掉兩個 Node 專屬模組。 */
import { stripTypeScriptTypes } from 'node:module';
import { copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url)), read = (f) => readFileSync(join(root, f), 'utf8');
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'";

export function build(out = join(root, 'site')) {
  const put = (f, text) => writeFileSync(join(out, f), text), once = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('找不到要替換的內容：' + a); return s.replace(a, () => b); };
  rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'calc'), { recursive: true });

  // 規則檔包成一個模組，讓原本的 readFileSync 照常使用
  const sources = readdirSync(join(root, 'src')).filter((f) => f.endsWith('.ts') && f !== 'server.ts'), code = Object.fromEntries(sources.map((f) => [f, read('src/' + f)]));
  const wanted = new Set(Object.values(code).flatMap((s) => [...s.matchAll(/'\.\.\/((?:rules|config)\/[\w.-]+)'/g)].map((m) => m[1])));
  const files = Object.fromEntries([...wanted].sort().map((f) => [f, f.endsWith('.json') ? JSON.stringify(JSON.parse(read(f))) : read(f)]));
  put('calc/files.js', `const F = ${JSON.stringify(files)};\nexport const readFileSync = (u) => { const k = String(u).split('/').slice(-2).join('/'); if (!(k in F)) throw new Error('缺少檔案 ' + k); return F[k]; };\n`);
  // 和 node:crypto 的 randomInt 一樣：不可預測，且每個數字機率相同
  put('calc/random.js', 'export const randomInt = (a, b) => { if (b === undefined) { b = a; a = 0; } const n = b - a, top = Math.floor(2 ** 32 / n) * n, x = new Uint32Array(1); do crypto.getRandomValues(x); while (x[0] >= top); return a + x[0] % n; };\n');
  copyFileSync(join(root, 'node_modules/astronomy-engine/esm/astronomy.js'), join(out, 'calc/astronomy.js'));
  copyFileSync(join(root, 'node_modules/tyme4ts/dist/lib/index.mjs'), join(out, 'calc/tyme.js'));
  const swap = { 'node:fs': './files.js', 'node:crypto': './random.js', 'astronomy-engine': './astronomy.js', tyme4ts: './tyme.js' };
  for (const [f, s] of Object.entries(code)) put('calc/' + f.replace('.ts', '.js'), stripTypeScriptTypes(s).replace(/(from\s+)'([^']+)'/g, (_, a, m) => {
    const to = swap[m] ?? (/^\.\/\w+\.ts$/.test(m) ? m.replace('.ts', '.js') : null); if (!to) throw new Error(`${f} 用了瀏覽器沒有的模組：${m}`); return `${a}'${to}'`; }));

  for (const f of ['app.js', 'charts.js', 'planets.js', 'venus.js', 'giants.js', 'mercury.js', 'far.js', 'pair.js', 'earth.js', 'milky.js', 'mine.js', 'solar.js', 'style.css']) copyFileSync(join(root, 'web', f), join(out, f));
  for (const f of ['api.js', 'worker.js']) copyFileSync(join(root, 'web/hosted', f), join(out, f));
  cpSync(join(root, 'web/tarot'), join(out, 'tarot'), { recursive: true });
  cpSync(join(root, 'web/planets'), join(out, 'planets'), { recursive: true });
  let page = once(read('web/index.html'), '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">\n<meta name="referrer" content="no-referrer">\n<meta name="description" content="八字、紫微、占星、印度占星、馬雅曆、易經與塔羅，並排看各派怎麼說。計算都在你的瀏覽器裡進行。">`);
  page = once(page, '<main id="app"></main>', '<main id="app"><p>載入中…</p><noscript>這個網站的計算都在你的瀏覽器裡進行，需要開啟 JavaScript。</noscript></main>');
  put('index.html', page);
  const mit = /\/\*\*([\s\S]*?)\*\//.exec(read('node_modules/astronomy-engine/esm/astronomy.js'))[1].replace('@preserve', '').trim();
  put('licenses.txt', `這個網站使用以下程式庫：\n\n===== astronomy-engine =====\n${mit}\n\n===== tyme4ts =====\nhttps://github.com/6tail/tyme4ts\n\n${read('node_modules/tyme4ts/LICENSE')}\n\n===== 牌面圖 =====\n1909 年萊德偉特塔羅，Pamela Colman Smith 繪，公領域，取自 Wikimedia Commons。\n\n===== 火星影像 =====\n火星全圖：NASA/JPL/USGS，Mars Viking Colorized Global Mosaic，公領域，本專案調過顏色並放大。\n火星影像：NASA/JPL/USGS，PIA00407，本專案縮小。\n\n===== 金星影像 =====\n雲底下的地形：NASA/JPL/USGS，Venus Magellan Global C3-MDIR Colorized Topographic Mosaic，公領域，本專案換過顏色、放大並銳化；入口的小圖也是用它畫的。\n\n===== 木星影像 =====\n木星全圖：NASA/JPL/Space Science Institute，PIA07782，本專案縮小。\n\n===== 水星影像 =====\n水星全圖：NASA/JHUAPL/ASU/Carnegie Science/USGS，MESSENGER MDIS Global Basemap BDR，本專案調亮並填補兩極；入口的小圖也是用它畫的。\n\n===== 冥王星影像 =====\n冥王星全圖：NASA/JHUAPL/SwRI/USGS，New Horizons LORRI MVIC Global Mosaic，本專案縮小；入口的小圖也是用它畫的，顏色是本專案後加的。\n\n===== 月亮影像 =====\n月亮全圖：NASA's Scientific Visualization Studio，CGI Moon Kit（Ernie Wright；月球勘測軌道飛行器相機團隊的資料），入口的小圖也是用它縮小的。\n\n===== 地球影像 =====\n地球全圖：NASA Earth Observatory，Blue Marble: Next Generation（2004 年 12 月，含海底地形），本專案縮小；入口的小圖也是用它畫的。\n\n===== 銀河影像 =====\n全天銀河：ESO/S. Brunier，The Milky Way panorama（eso0932a，https://www.eso.org/public/images/eso0932a/），CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），本專案轉正、縮小並調亮；入口的小圖也是用它裁的。\n`);
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('已產生 ' + build());
