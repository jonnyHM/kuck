// Where to look, and where the sun stands, seen from the seat. All of it is computed on the phone from the track's
// own points: no request. Angles in degrees; "rel" is measured from the direction of travel, positive to the right.
import { sunPos, moonPos, DARK_ALT } from './sun.js';
const r = Math.PI / 180,
  norm = a => ((((a + 180) % 360) + 360) % 360) - 180; // into -180..180
// compass bearing from one point to another (0 = north, 90 = east)
export function bearing(lat1, lon1, lat2, lon2) {
  const y = Math.sin((lon2 - lon1) * r) * Math.cos(lat2 * r),
    x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lon2 - lon1) * r);
  return (((Math.atan2(y, x) / r) % 360) + 360) % 360;
}
// the direction of travel at s metres along the route, over about 200 m (single points of a track wobble)
export function heading(route, s) {
  const i = Math.max(0, Math.min(route.n - 1, Math.round(s / route.step))),
    w = Math.max(1, Math.round(100 / route.step)),
    a = Math.max(0, i - w),
    b = Math.min(route.n - 1, i + w);
  return a === b ? null : bearing(route.lat[a], route.lon[a], route.lat[b], route.lon[b]);
}
const here = (route, s) => {
  const i = Math.max(0, Math.min(route.n - 1, Math.round(s / route.step)));
  return [route.lat[i], route.lon[i]];
};
// Where a sight (a point) lies when its view begins: 'ahead', 'level' or 'behind', seen by someone facing the direction
// of travel, or with their back to it (back). null for sights that are no single point, or too close to say.
const AHEAD = 60; // within this of straight ahead (or straight behind) it counts as ahead (behind)
export function lookWhere(route, x, s, back = false) {
  if (x.lat == null || x.kind !== 'point' || !(x.dmin > 150)) return null;
  const h = heading(route, s);
  if (h == null) return null;
  const [la, lo] = here(route, s),
    rel = Math.abs(norm(bearing(la, lo, x.lat, x.lon) - h));
  const w = rel < AHEAD ? 'ahead' : rel > 180 - AHEAD ? 'behind' : 'level';
  return back && w !== 'level' ? (w === 'ahead' ? 'behind' : 'ahead') : w;
}
// Which side the sun shines in from at s, at that time: 'L', 'R', or '' (down, high overhead, or nearly ahead or behind).
const SUN_LOW = 3, // below this it is behind hills and houses
  SUN_HIGH = 65, // above this it hardly comes in through a side window
  SIDE = 25; // closer than this to straight ahead or behind: neither side
export function sunSide(route, s, when) {
  const h = heading(route, s);
  if (h == null) return '';
  const [la, lo] = here(route, s),
    p = sunPos(when, la, lo);
  if (p.alt < SUN_LOW || p.alt > SUN_HIGH) return '';
  const rel = norm(p.az - h);
  return Math.abs(rel) < SIDE || Math.abs(rel) > 180 - SIDE ? '' : rel > 0 ? 'R' : 'L';
}
// The share of the ride with the sun on the left and on the right: { L, R } (0..1 of the ride's time). timeAt(s) gives
// when the train is at s. o.a, o.b: only this stretch (one train of a trip); o.seat(side, s): the side as seen from a
// seat kept for the whole stretch (a train that changes direction turns the sides round).
export function legSun(route, timeAt, o = {}) {
  const n = o.n || 40,
    a = o.a ?? 0,
    b = o.b ?? route.len,
    pts = [];
  for (let k = 0; k <= n; k++) {
    const s = a + ((b - a) * k) / n,
      side = sunSide(route, s, timeAt(s));
    pts.push({ t: timeAt(s), side: side && o.seat ? o.seat(side, s) : side });
  }
  const out = { L: 0, R: 0 },
    total = pts[n].t - pts[0].t;
  if (!(total > 0)) return out;
  for (let k = 0; k < n; k++) if (pts[k].side) out[pts[k].side] += (pts[k + 1].t - pts[k].t) / total;
  return out;
}
// Is the sight seen against a low sun (within 30 degrees of it, the sun under 25 degrees)? Then it is a dark outline
// and the eyes are dazzled.
export function againstSun(route, x, s, when) {
  if (x.lat == null || x.kind !== 'point') return false;
  const [la, lo] = here(route, s),
    p = sunPos(when, la, lo);
  return p.alt > 0 && p.alt < 25 && Math.abs(norm(bearing(la, lo, x.lat, x.lon) - p.az)) < 30;
}

// At night: which side the moon is on at s ('L', 'R' or ''): the sun well down, the moon up over the hills, not too high
// for a side window, and lit enough to be worth a look.
const MOON_LIT = 0.25;
export function moonSide(route, s, when) {
  const h = heading(route, s);
  if (h == null) return '';
  const [la, lo] = here(route, s);
  if (sunPos(when, la, lo).alt > DARK_ALT) return '';
  const m = moonPos(when, la, lo);
  if (m.alt < SUN_LOW || m.alt > SUN_HIGH || m.lit < MOON_LIT) return '';
  const rel = norm(m.az - h);
  return Math.abs(rel) < SIDE || Math.abs(rel) > 180 - SIDE ? '' : rel > 0 ? 'R' : 'L';
}
// The night part of a ride: { dark, L, R, lit } - the share of the ride's time in the dark, the shares of that dark time
// with the moon on the left and on the right, and how much of the moon is lit (mid-ride). Options as legSun.
export function legMoon(route, timeAt, o = {}) {
  const n = o.n || 40,
    a = o.a ?? 0,
    b = o.b ?? route.len,
    pts = [];
  for (let k = 0; k <= n; k++) {
    const s = a + ((b - a) * k) / n,
      w = timeAt(s),
      [la, lo] = here(route, s),
      side = moonSide(route, s, w);
    pts.push({ t: w, dark: sunPos(w, la, lo).alt <= DARK_ALT, side: side && o.seat ? o.seat(side, s) : side });
  }
  const out = { dark: 0, L: 0, R: 0, lit: 0 },
    total = pts[n].t - pts[0].t;
  if (!(total > 0)) return out;
  let night = 0;
  for (let k = 0; k < n; k++) {
    const dt = pts[k + 1].t - pts[k].t;
    if (pts[k].dark) night += dt;
    if (pts[k].side) out[pts[k].side] += dt;
  }
  out.dark = night / total;
  if (night > 0) ((out.L /= night), (out.R /= night));
  const [la, lo] = here(route, (a + b) / 2);
  out.lit = moonPos(pts[n >> 1].t, la, lo).lit;
  return out;
}
