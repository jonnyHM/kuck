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
// Where the moon stands and how much of it is lit: { alt, az, lit } (degrees as for the sun; lit 0..1). The usual
// low-precision formulas (as in the SunCalc library), good to a degree or so, enough to say which window it is in.
export function moonPos(date, lat, lon) {
  const d = date / 86400000 + 2440587.5 - 2451545,
    e = r * 23.4397;
  const L = r * (218.316 + 13.176396 * d),
    M = r * (134.963 + 13.064993 * d),
    F = r * (93.272 + 13.22935 * d);
  const l = L + r * 6.289 * Math.sin(M),
    b = r * 5.128 * Math.sin(F),
    km = 385001 - 20905 * Math.cos(M);
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)),
    dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  const H = r * (280.16 + 360.9856235 * d) + r * lon - ra,
    f = r * lat;
  let alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f)) + Math.PI;
  if (alt > 0) alt += 0.0002967 / Math.tan(alt + 0.00312536 / (alt + 0.08901179)); // refraction, lifts it near the horizon
  // lit part: from the angle between sun and moon seen from the earth
  const Ms = r * (357.5291 + 0.98560028 * d),
    Ls = Ms + r * (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms)) + r * 102.9372 + Math.PI,
    sdec = Math.asin(Math.sin(Ls) * Math.sin(e)),
    sra = Math.atan2(Math.sin(Ls) * Math.cos(e), Math.cos(Ls)),
    sd = 149598000;
  const phi = Math.acos(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra)),
    inc = Math.atan2(sd * Math.sin(phi), km - sd * Math.cos(phi));
  return { alt: alt / r, az: (((az / r) % 360) + 360) % 360, lit: (1 + Math.cos(inc)) / 2 };
}
