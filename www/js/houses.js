// Sights hidden behind houses: for low sights within 2.5 km, building outlines are asked once per trip. A sight is
// kept only where it shows from at least MIN_RUN track points in a row (one clear point alone, a 50 m gap between two
// houses, is not a view), and its stretch is narrowed to where such runs begin and end.
// MIN_RUN is 2 on purpose. Buildings without a mapped height count as HOUSE = 8 m (5 m before): checked on site, the
// Grand Ducal Palace (from the 608 bus) and the castles of Walferdange, Dommeldange and Mamer are hidden, and only 8 m
// says so. On 22 real routes (tests/housefill.mjs) 8 m hides 32 of 197 judged sights, 5 m 23; the median of the mapped
// heights nearby (8-17 m, mostly the tall buildings in town) hides 44, too many.
import { CATS } from './sights.js';

const KINDS = new Set(['castles', 'churches', 'monuments', 'towers', 'bridges', 'stadiums', 'nature']),
  MAX_D = 2500,
  MAX_UP = 5,
  HOUSE = 8,
  MIN_RUN = 2,
  LOW_PAD = 3, // m of margin on the height below which a building without a mapped height could hide a sight
  NEAR_PAD = 60, // m added to the near part of a fan
  EYE = 3;
const hgtOf = x => x.fx?.h || CATS[x.cat]?.h || 12;

// Raised when the rule or the asked area changes: what the phone has stored from earlier checks (bstore.js) is then
// dropped.
export const houseDataV = 2; // 2: unmapped buildings 8 m; what was learned with 5 m is dropped
// the chosen sights the rule can judge: [{ x, i0, i1 }]
export function houseCands(leg, ele, skip = new Set()) {
  const r = leg.route,
    out = [];
  for (const x of leg.sights) {
    if (!KINDS.has(x.cat) || x.kind !== 'point' || x.lat == null || !(x.dmin <= MAX_D) || skip.has(x.id)) continue;
    const i0 = Math.max(0, Math.round(x.s0 / r.step)),
      i1 = Math.min(r.n - 1, Math.round(x.s1 / r.step)),
      im = (i0 + i1) >> 1;
    const pe = ele(x.lat, x.lon),
      e0 = ele(r.lat[im], r.lon[im]);
    if (pe == null || e0 == null || i1 <= i0) continue;
    if ((Math.atan2(pe + hgtOf(x) - e0 - EYE, x.dmin) * 180) / Math.PI >= MAX_UP) continue; // seen from below: the terrain check decides
    out.push({ x, i0, i1 });
  }
  return out;
}
// One Overpass query: the buildings inside each fan (the sight and its stretch of track), widened by 60 m. Outlines
// come without their tags and point numbers; heights and floors, where mapped, in a second small list.
// With ele: a building without a mapped height counts as HOUSE high, so it can only hide the sight where the sight
// line runs lower than that above the ground, which is near the track. Beyond that part of the fan only buildings with
// a mapped height or floor count are asked for.
export const houseQuery = (leg, cands, ele = null) => houseQueryOf([housePolys(leg, cands, ele)]);
// Several legs in one query. The server looks up the buildings of each fan once (.f); from those, the ones in the near
// parts and the ones with a mapped height are sent.
export function houseQueryOf(parts) {
  const fans = parts.flatMap(p => p.fans),
    near = parts.flatMap(p => p.near);
  const q = (set, P) => P.map(p => `way${set}(poly:"${p}");`).join('');
  const pick = near.some((p, i) => p !== fans[i])
    ? `(${q('[building]', fans)})->.f;(${q('.f', near)}way.f[height];way.f["building:levels"];)->.a;`
    : `(${q('[building]', fans)})->.a;`;
  return `[out:json][timeout:20];${pick}.a out ids geom;(way.a[height];way.a["building:levels"];);out tags;`;
}
// the areas of one leg, one pair per sight: { fans: [polygon, …], near: [polygon, …] (the fan itself when not split) }
export function housePolys(leg, cands, ele = null) {
  const r = leg.route,
    f = v => v.toFixed(5),
    str = P => P.map(p => f(p[0]) + ' ' + f(p[1])).join(' ');
  const wide = P => {
    const c = [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length],
      kx = Math.cos((c[0] * Math.PI) / 180);
    return P.map(p => {
      const dy = (p[0] - c[0]) * 110540,
        dx = (p[1] - c[1]) * 111320 * kx,
        d = Math.hypot(dx, dy) || 1,
        k = (d + 60) / d;
      return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k];
    });
  };
  const fans = [],
    near = [];
  for (const c of cands) {
    const { x, i0, i1 } = c,
      stepI = Math.max(1, Math.ceil((i1 - i0) / 12)),
      at = [];
    for (let i = i0; i < i1; i += stepI) at.push(i);
    at.push(i1);
    const fan = str(wide([[x.lat, x.lon], ...at.map(i => [r.lat[i], r.lon[i]])]));
    const far = ele ? lowPart(r, c, ele) : null; // per track point: how far out a HOUSE-high building could still hide the sight (m), null = all the way
    fans.push(fan);
    if (!far) {
      near.push(fan);
      continue;
    }
    // the near part: the track points, then back along the points that far out on each sight line
    const back = at.map((i, k) => {
      let d = 0;
      for (let j = at[k - 1] ?? i; j <= (at[k + 1] ?? i); j++) d = Math.max(d, far.d[j - i0]);
      const t = Math.min(1, (d + NEAR_PAD) / far.D[i - i0]);
      return [r.lat[i] + (x.lat - r.lat[i]) * t, r.lon[i] + (x.lon - r.lon[i]) * t];
    });
    near.push(str(wide([...at.map(i => [r.lat[i], r.lon[i]]), ...back.reverse()])));
  }
  return { fans, near };
}
// For each point of the stretch: its distance to the sight (D) and the farthest distance at which the sight line is
// still less than HOUSE + LOW_PAD above the ground (d). null when that is nearly the whole way for the stretch, or when
// terrain is missing: then the whole fan is asked.
function lowPart(route, c, ele) {
  const { x, i0, i1 } = c,
    kx = 111320 * Math.cos((x.lat * Math.PI) / 180),
    ky = 110540,
    pe = ele(x.lat, x.lon),
    D = [],
    d = [];
  if (pe == null) return null;
  let sum = 0;
  for (let i = i0; i <= i1; i++) {
    const aLat = route.lat[i],
      aLon = route.lon[i],
      e0 = ele(aLat, aLon),
      Di = Math.hypot((x.lon - aLon) * kx, (x.lat - aLat) * ky);
    if (e0 == null || !(Di > 0)) return null;
    const need = (pe + hgtOf(x) - e0 - EYE) / Di;
    let far = 0;
    for (let s = 25; s <= Di - 50; s += 25) {
      const g = ele(aLat + ((x.lat - aLat) * s) / Di, aLon + ((x.lon - aLon) * s) / Di);
      if (g == null) return null;
      if (e0 + EYE + need * s - g < HOUSE + LOW_PAD) far = s;
    }
    D.push(Di);
    d.push(far);
    sum += Math.min(1, (far + NEAR_PAD) / Di);
  }
  return sum / D.length > 0.8 ? null : { D, d };
}
// Overpass elements -> [{ g: [lat, lon, lat, lon, …], h: metres or 0 when not mapped, s n w o: its box }]
export function houseList(els) {
  const out = [],
    tags = new Map();
  for (const e of els || []) if (e.tags) tags.set(e.id, e.tags);
  for (const e of els || []) {
    if (!e.geometry || e.geometry.length < 3) continue;
    const g = [],
      t = tags.get(e.id) || {};
    let s = 90,
      n = -90,
      w = 180,
      o = -180;
    for (const p of e.geometry) {
      g.push(p.lat, p.lon);
      s = Math.min(s, p.lat);
      n = Math.max(n, p.lat);
      w = Math.min(w, p.lon);
      o = Math.max(o, p.lon);
    }
    out.push({
      g,
      h: parseFloat(t.height) || (parseFloat(t['building:levels']) ? parseFloat(t['building:levels']) * 3 + 2 : 0),
      s,
      n,
      w,
      o,
    });
  }
  return out;
}
// From how many points of its stretch is the sight clear of buildings?
export const clearPoints = (route, c, B, ele) => clearMask(route, c, B, ele).filter(Boolean).length;
// Where the sight shows: from the first to the last run of MIN_RUN clear points in a row ({ i0, i1 }), or null.
export const clearRun = (route, c, B, ele) => longRun(clearMask(route, c, B, ele), c.i0);
// From a list of flags that starts at track point i0: where the runs of at least MIN_RUN true in a row begin and end
// ({ i0, i1 }), or null when there is none.
export function longRun(m, i0) {
  let out = null,
    a = -1;
  for (let k = 0; k <= m.length; k++) {
    if (m[k]) {
      if (a < 0) a = k;
    } else if (a >= 0) {
      if (k - a >= MIN_RUN) out = { i0: out ? out.i0 : i0 + a, i1: i0 + k - 1 };
      a = -1;
    }
  }
  return out;
}
// one flag per point of the stretch: is the sight clear of buildings from there?
export function clearMask(route, c, B, ele) {
  const { x, i0, i1 } = c,
    r = route,
    kx = 111320 * Math.cos((x.lat * Math.PI) / 180),
    ky = 110540,
    hgt = hgtOf(x),
    pe = ele(x.lat, x.lon);
  const clear = [];
  for (let i = i0; i <= i1; i++) {
    const aLat = r.lat[i],
      aLon = r.lon[i],
      e0 = ele(aLat, aLon);
    if (e0 == null) {
      clear.push(true);
      continue;
    }
    const dx = (x.lon - aLon) * kx,
      dy = (x.lat - aLat) * ky,
      D = Math.hypot(dx, dy),
      need = (pe + hgt - e0 - EYE) / D;
    const s = Math.min(aLat, x.lat),
      n = Math.max(aLat, x.lat),
      w = Math.min(aLon, x.lon),
      o = Math.max(aLon, x.lon);
    let blocked = false;
    for (const b of B) {
      if (b.n < s || b.s > n || b.o < w || b.w > o) continue;
      let tmin = 2; // where the line of sight first crosses this outline (0 at the track, 1 at the sight)
      for (let k = 0; k + 3 < b.g.length; k += 2) {
        const px = (b.g[k + 1] - aLon) * kx,
          py = (b.g[k] - aLat) * ky,
          qx = (b.g[k + 3] - aLon) * kx - px,
          qy = (b.g[k + 2] - aLat) * ky - py,
          den = dx * qy - dy * qx;
        if (!den) continue;
        const t = (px * qy - py * qx) / den,
          u = (px * dy - py * dx) / den;
        if (t > 0 && t < 1 && u >= 0 && u <= 1 && t < tmin) tmin = t;
      }
      if (tmin > 1) continue;
      const d = tmin * D;
      if (d > D - 50 || d < 3) continue; // the sight's own building, or one on the track itself
      const eb = ele(aLat + (x.lat - aLat) * tmin, aLon + (x.lon - aLon) * tmin) ?? e0;
      if ((eb + (b.h || HOUSE) - e0 - EYE) / d > need) {
        blocked = true;
        break;
      }
    }
    clear.push(!blocked);
  }
  return clear;
}
