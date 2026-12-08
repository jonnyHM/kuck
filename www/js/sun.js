// Sun position, computed on the phone (standard low-precision solar formulas, no network).
const r = Math.PI / 180;
export function sunAlt(date, lat, lon) {
  const d = date / 86400000 + 2440587.5 - 2451545;
  const M = r * (357.5291 + 0.98560028 * d);
  const C = r * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + r * 102.9372 + Math.PI,
    e = r * 23.4397;
  const dec = Math.asin(Math.sin(L) * Math.sin(e)),
    ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
  const H = r * (280.16 + 360.9856235 * d) + r * lon - ra;
  return Math.asin(Math.sin(r * lat) * Math.sin(dec) + Math.cos(r * lat) * Math.cos(dec) * Math.cos(H)) / r;
}
// Where the sun stands: { alt, az } in degrees, az from north over east (90 = east, 180 = south).
export function sunPos(date, lat, lon) {
  const d = date / 86400000 + 2440587.5 - 2451545;
  const M = r * (357.5291 + 0.98560028 * d);
  const C = r * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + r * 102.9372 + Math.PI,
    e = r * 23.4397;
  const dec = Math.asin(Math.sin(L) * Math.sin(e)),
    ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
  const H = r * (280.16 + 360.9856235 * d) + r * lon - ra,
    f = r * lat;
  const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H)),
    az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f)) + Math.PI; // from south, turned to north
  return { alt: alt / r, az: (((az / r) % 360) + 360) % 360 };
}
// Sunrise and sunset of the local day that contains `date` (null in polar day/night).
export function sunTimes(date, lat, lon) {
  const d0 = new Date(date);
  d0.setHours(0, 0, 0, 0);
  let rise = null,
    set = null,
    prev = sunAlt(d0, lat, lon);
  for (let m = 2; m <= 1440; m += 2) {
    const t = new Date(+d0 + m * 60000),
      a = sunAlt(t, lat, lon);
    if (prev < -0.833 && a >= -0.833 && !rise) rise = t;
    if (prev >= -0.833 && a < -0.833) set = t;
    prev = a;
  }
  return { rise, set };
}
export const DARK_ALT = -4; // below this the landscape is too dark to see unlit sights
