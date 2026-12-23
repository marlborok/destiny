import * as A from 'astronomy-engine';

export const SIGNS = ['牡羊', '金牛', '雙子', '巨蟹', '獅子', '處女', '天秤', '天蠍', '射手', '摩羯', '水瓶', '雙魚'];
export const ELEMENTS = ['火', '土', '風', '水']; // 依星座順序循環
const BODIES = [['太陽', 'Sun'], ['月亮', 'Moon'], ['水星', 'Mercury'], ['金星', 'Venus'], ['火星', 'Mars'], ['木星', 'Jupiter'], ['土星', 'Saturn'], ['天王星', 'Uranus'], ['海王星', 'Neptune'], ['冥王星', 'Pluto']] as const;
const ASPECTS = [['合相', 0, 6], ['六分相', 60, 4], ['四分相', 90, 6], ['三分相', 120, 6], ['對分相', 180, 6]] as const;
const rad = Math.PI / 180;
const norm = (x: number) => ((x % 360) + 360) % 360;

const EN: Record<string, (typeof BODIES)[number][1]> = Object.fromEntries(BODIES);

/** 地心視黃經，當日真黃道與春分點（回歸黃道）。 */
export function longitude(name: string, utc: Date): number {
  const t = A.MakeTime(utc), en = EN[name];
  if (en === 'Sun') return A.SunPosition(t).elon;
  if (en === 'Moon') return norm(A.EclipticGeoMoon(t).lon);
  return A.Ecliptic(A.GeoVector(A.Body[en], t, true)).elon;
}
export const longitudes = (utc: Date): Record<string, number> => Object.fromEntries(BODIES.map(([zh]) => [zh, longitude(zh, utc)]));

export function angles(utc: Date, lat: number, lon: number): { asc: number; mc: number } {
  if (Math.abs(lat) > 66) throw new Error('極圈內無法可靠計算上升點');
  const t = A.MakeTime(utc);
  const ramc = norm(A.SiderealTime(t) * 15 + lon) * rad, e = A.e_tilt(t).tobl * rad;
  return {
    asc: norm(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(e) + Math.tan(lat * rad) * Math.sin(e))) / rad),
    mc: norm(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(e)) / rad),
  };
}

export const signOf = (l: number) => Math.floor(norm(l) / 30);
/** 整宮制:上升星座整個是第一宮。 */
export const houseOf = (l: number, asc: number) => ((signOf(l) - signOf(asc) + 12) % 12) + 1;

export function aspects(lon: Record<string, number>) {
  const names = Object.keys(lon);
  return names.flatMap((a, i) => names.slice(i + 1).flatMap((b) => {
    const d = Math.abs(((lon[a] - lon[b] + 540) % 360) - 180);
    return ASPECTS.filter(([, deg, orb]) => Math.abs(d - deg) <= orb).map(([type, deg]) => ({ a, b, type: type as string, orb: Math.abs(d - deg) }));
  })).sort((x, y) => x.orb - y.orb);
}
