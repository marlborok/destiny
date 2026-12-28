import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';
import { milkySky, stories } from '../src/sky.ts';
import { galactic, solstice } from '../web/milky.js';

type Row = [string, number, number, string];
const read = (f: string) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), places = (JSON.parse(read('config/places.json')) as Row[]).map(([name, lat, lon, tz]) => ({ name, lat, lon, tz }));
const TAIPEI = places[0], at = (s: string) => Date.parse(s + '+08:00'), S = stories.milky as any, DAY = 864e5, js = read('web/milky.js'), near = (a: number, b: number, d: number, s = '') => assert.ok(Math.abs(a - b) <= d, `${s} ${a} ${b}`);

test('銀河：冬天看不到中心，夏天晚上看得到', () => {
  const s = milkySky(TAIPEI, at('2026-12-29T14:00')); assert.ok(!s.visible); assert.equal(s.title, '今晚看不到銀河中心'); assert.match(s.text, /2027 年 1 月 26 日起，天亮前往東南邊看/);
  assert.match(s.more[0][1], /6 月到 9 月，往南邊看/); assert.match(s.more[1][1], /2027 年 8 月 2 日.*晚上 9 點左右最高，離地平線約 36 度/);
  const t = milkySky(TAIPEI, at('2027-08-02T14:00')); assert.ok(t.visible); assert.equal(t.title, '今晚看得到銀河中心'); assert.match(t.text, /今晚 9 點最高，在南邊，離地平線約 36 度。那時沒有明顯的月光/);
  assert.match(milkySky(TAIPEI, at('2027-06-18T14:00')).text, /那時有月光/); assert.match(milkySky(TAIPEI, at('2027-01-26T14:00')).text, /只有明天早上 5 點 19 分前後看得到/);
});
test('銀河：不同地點、一整年都說得通；看不到時，太陽真的在那個方向；最好的一晚真的沒有月光', () => {
  for (const p of [TAIPEI, ...['東京', '新加坡', '上海'].map((n) => places.find((x) => x.name === n)!)]) for (let d = 0; d < 365; d += 12) {
    const now = at('2026-12-29T12:00') + d * DAY, s = milkySky(p, now), where = `${p.name} +${d}`; assert.doesNotMatch(JSON.stringify(s), /undefined|NaN|null 月/, where);
    A.DefineStar(A.Body.Star1, 266.405 / 15, -28.936, 26000); if (!s.visible) assert.ok(A.AngleFromSun(A.Body.Star1, new Date(now)) < 60, where);
    const [, y, m, day, , deg] = s.more[1][1].match(/^(\d+) 年 (\d+) 月 (\d+) 日，.*晚上 (\d+) 點左右最高，離地平線約 (\d+) 度/)!, best = Date.UTC(+y, +m - 1, +day, 13); assert.ok(best > now && best < now + 400 * DAY, where); assert.ok(A.Illumination(A.Body.Moon, new Date(best)).phase_fraction < .02, where);
    assert.ok(+deg <= 90 - (p.lat + 28.94) + 1.5 && +deg > 90 - (p.lat + 28.94) - 6, `${where} ${deg}`); // 上限是它過正南方的高度
  }
});
test('銀河座標和 2012 年：畫面的算法與天文程式庫相同，文字上的度數對得上', () => {
  const R = A.Rotation_EQJ_GAL(), t = new Date(0);
  for (const [ra, de] of [[279.235, 38.784], [297.696, 8.868], [247.352, -26.432], [101.287, -16.716], [10, 80]]) { const g = A.SphereFromVector(A.RotateVector(R, A.VectorFromSphere(new A.Spherical(de, ra, 1), A.MakeTime(t)))), [l, b] = galactic(ra, de); near(((l - g.lon + 540) % 360 + 360) % 360 - 180, 0, .02, 'l'); near(b, g.lat, .02, 'b'); }
  const core = A.VectorFromSphere(new A.Spherical(-28.936, 266.405, 1), A.MakeTime(t));
  for (const y of [1998, 2012, 2060]) near(solstice(y).apart, A.AngleBetween(core, A.GeoVector(A.Body.Sun, A.Seasons(y).dec_solstice, false)), .05, String(y)); // 用程式庫算那一年冬至真正的太陽
  assert.deepEqual([solstice(2012).apart.toFixed(1), solstice(2226).apart.toFixed(1)], ['6.3', '5.5']); assert.match(S.align[0][1], /6\.3 度/); assert.match(S.align[2][2], /5\.5 度/); assert.ok(6.3 / .53 > 10); // 中間放得下十個以上的太陽
  const years = Array.from({ length: 2001 }, (_, i) => 1000 + i), least = (f: (y: number) => number) => years.reduce((a, b) => (f(b) < f(a) ? b : a)); near(least((y) => solstice(y).apart), 2226, 1); near(least((y) => solstice(y).plane), 1998, 1); const touch = years.filter((y) => solstice(y).plane < .2666), [, from, to] = S.align[1][2].match(/(\d{4}) 到 (\d{4}) 年/); near(touch[0], +from, 1); near(touch.at(-1)!, +to, 1);
});
test('銀河頁的內容：七夕的距離、星星位置、每個欄位都在', () => {
  const v = (ra: number, de: number, r: number) => A.VectorFromSphere(new A.Spherical(de, ra, r), A.MakeTime(new Date(0))), a = v(279.235, 38.784, 25.04), b = v(297.696, 8.868, 16.73); near(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), 14.6, .05); assert.equal(S.seven[4][1], '相隔 14.6 光年');
  // 銀河中心在尾宿和箕宿之間；尾、箕各有星在它兩側
  const lon = (name: string) => S.lodges.find((l: any[]) => l[0] === name)[1].map(([ra, de]: number[]) => galactic(ra, de)[0]); assert.ok(lon('尾').every((l: number) => l < 0)); assert.ok(lon('斗').every((l: number) => l > 0)); assert.ok(Math.max(...lon('箕')) > 0 && Math.min(...lon('箕')) < 3);
  assert.deepEqual(S.names.map((n: string[]) => n[0]), ['river', 'road', 'milk', 'star', 'dark']); assert.match(S.drawn, /ESO\/S\. Brunier，CC BY 4\.0/); assert.ok(S.refs.some((r: string[]) => r[1].includes('eso0932a')) && S.refs.some((r: string[]) => r[1].includes('licenses/by/4.0')));
  for (const [, key] of js.matchAll(/\bD\.([a-z]\w+)/g)) assert.ok(key in S, key); for (const key of Object.keys(S)) if (!['tease', 'refs'].includes(key)) assert.ok(js.includes(`D.${key}`), `沒有用到 ${key}`);
  assert.match(read('web/app.js'), /milky: \[milkyView, 'milky-globe\.jpg', '[^']+', '照片：ESO\/S\. Brunier'\]/); assert.match(read('web/solar.js'), /beyond\(door\('milky'\)\)/);
});
