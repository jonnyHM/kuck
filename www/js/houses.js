// Sights hidden behind houses: for low sights within 1.5 km, building outlines are asked once per trip. A sight is
// dropped only when houses block its whole stretch.
import { CATS } from './sights.js';

const KINDS = new Set(['castles', 'churches', 'monuments', 'towers', 'bridges', 'stadiums', 'nature']),
  MAX_D = 1500,
  MAX_UP = 5,
  HOUSE = 5,
  EYE = 3;
const hgtOf = x => x.fx?.h || CATS[x.cat]?.h || 12;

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
// come without their tags; heights and floors, where mapped, in a second small list.
export function houseQuery(leg, cands) {
  const r = leg.route,
    f = v => v.toFixed(5);
  const polys = cands.map(({ x, i0, i1 }) => {
    const P = [[x.lat, x.lon]],
      kx = Math.cos((x.lat * Math.PI) / 180),
      stepI = Math.max(1, Math.ceil((i1 - i0) / 12));
    for (let i = i0; i < i1; i += stepI) P.push([r.lat[i], r.lon[i]]);
    P.push([r.lat[i1], r.lon[i1]]);
    const c = [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length];
    return P.map(p => {
      const dy = (p[0] - c[0]) * 110540,
        dx = (p[1] - c[1]) * 111320 * kx,
        d = Math.hypot(dx, dy) || 1,
        k = (d + 60) / d;
      return f(c[0] + (p[0] - c[0]) * k) + ' ' + f(c[1] + (p[1] - c[1]) * k);
    }).join(' ');
  });
  return `[out:json][timeout:20];(${polys.map(p => `way[building](poly:"${p}");`).join('')})->.a;.a out skel geom;(way.a[height];way.a["building:levels"];);out tags;`;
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
export function clearPoints(route, c, B, ele) {
  const { x, i0, i1 } = c,
    r = route,
    kx = 111320 * Math.cos((x.lat * Math.PI) / 180),
    ky = 110540,
    hgt = hgtOf(x),
    pe = ele(x.lat, x.lon);
  let clear = 0;
  for (let i = i0; i <= i1; i++) {
    const aLat = r.lat[i],
      aLon = r.lon[i],
      e0 = ele(aLat, aLon);
    if (e0 == null) {
      clear++;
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
    if (!blocked) clear++;
  }
  return clear;
}
