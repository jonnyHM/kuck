// Woods and houses beside the track, from ESA WorldCover (10 m, 2021, CC BY 4.0) tiles of about 10 kB, kept on the
// phone.
import { rad, dest } from './geo.js';
import { COVER_URL, COVER_Z } from './config.js';
import { los } from './dem.js';
import { longRun } from './houses.js';

const xy = (lat, lon) => {
  const n = 2 ** COVER_Z;
  return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan(rad(lat))) / Math.PI) / 2) * n];
};
// picture -> one number per square: 1 = tree cover (dark green in the map's colours), 2 = built-up (red), 0 = open
export const coverClass = (r, g, b) =>
  r < 40 && g > 70 && g < 130 && b < 40 ? 1 : r > 220 && g < 40 && b < 40 ? 2 : 0;
async function decode(url) {
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.src = url;
  await Promise.race([im.decode(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 12000))]);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(im, 0, 0);
  const d = cx.getImageData(0, 0, 256, 256).data,
    out = new Uint8Array(65536);
  for (let i = 0; i < 65536; i++) out[i] = coverClass(d[4 * i], d[4 * i + 1], d[4 * i + 2]);
  return out;
}
const TREES = 20,
  EYE = 3,
  AT = [30, 60, 100], // heights in m; the three places looked at, in m to the side
  CANOPY = 15, // what woods add to the ground on a sight line, in m
  DEEP = 60, // woods on a sight line: tree cover here and this far before and behind (a wood 120 m deep, not a hedge or a park)
  NEAR = 250, // a sight nearer than this has no stretch of line the terrain check looks at
  MORE = 24; // at most this many extra tiles are fetched for the sight lines of one leg
export class Cover {
  constructor(store, decoder = decode) {
    this.t = new Map();
    this.store = store;
    this.decode = decoder;
  }
  // The tiles under the sight lines of the chosen sights (see treeCands), beyond those along the track: at most MORE.
  // Returns how many were fetched.
  async ensureLines(route, cands) {
    const keys = new Set();
    for (const { x, i0, i1 } of cands)
      for (const i of [i0, (i0 + i1) >> 1, i1]) {
        const n = Math.max(1, Math.ceil(x.dmin / 300));
        for (let k = 0; k <= n; k++) {
          const [tx, ty] = xy(
            route.lat[i] + ((x.lat - route.lat[i]) * k) / n,
            route.lon[i] + ((x.lon - route.lon[i]) * k) / n,
          );
          keys.add(Math.floor(tx) + '/' + Math.floor(ty));
        }
      }
    return this.load([...keys].filter(k => !this.t.has(k)).slice(0, MORE));
  }
  // every tile the track runs through (and its neighbour where the track is within 120 m of the edge)
  async ensure(route) {
    const keys = new Set(),
      dy = 120 / 110540;
    for (let i = 0; i < route.n; i += 4) {
      const dx = 120 / (111320 * Math.cos(rad(route.lat[i])));
      for (const [a, b] of [
        [-dy, -dx],
        [-dy, dx],
        [dy, -dx],
        [dy, dx],
      ]) {
        const [x, y] = xy(route.lat[i] + a, route.lon[i] + b);
        keys.add(Math.floor(x) + '/' + Math.floor(y));
      }
    }
    return this.load([...keys].filter(k => !this.t.has(k)));
  }
  // tiles from the phone's store, else from the net; returns how many came from the net
  async load(todo) {
    let i = 0,
      net = 0;
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        while (i < todo.length) {
          const k = todo[i++];
          try {
            let tile = await this.store?.get('dem', 'wc' + COVER_Z + '/' + k);
            if (!tile) {
              const [x, y] = k.split('/');
              tile = await this.decode(COVER_URL(COVER_Z, x, y));
              net++;
              await this.store?.put('dem', 'wc' + COVER_Z + '/' + k, tile);
            }
            this.t.set(k, tile);
          } catch {
            /* this tile is missing: that stretch counts as open, as before */
          }
        }
      }),
    );
    return net;
  }
  at(lat, lon) {
    const [x, y] = xy(lat, lon),
      tx = Math.floor(x),
      ty = Math.floor(y),
      tile = this.t.get(tx + '/' + ty);
    return tile
      ? tile[Math.min(255, Math.floor((y - ty) * 256)) * 256 + Math.min(255, Math.floor((x - tx) * 256))]
      : null;
  }
  // For each track point and side: how steeply one looks up to see over what stands there (0 = open). Woods count when
  // 2 of 3 spots are tree-covered.
  screen(route, ele) {
    if (!this.t.size) return {}; // no land cover on the phone: nothing changes
    const { n, lat, lon, head } = route,
      sl = new Array(n).fill(0),
      sr = new Array(n).fill(0);
    let hit = 0;
    for (let i = 0; i < n; i++) {
      const p = [lat[i], lon[i]],
        e0 = ele?.(p[0], p[1]);
      for (const [arr, brg] of [
        [sl, head[i] - 90],
        [sr, head[i] + 90],
      ]) {
        let cov = 0,
          up = 0;
        for (const d of AT) {
          const q = dest(p, brg, d);
          if (this.at(q[0], q[1]) !== 1) continue; // trees only: "built-up" in this map includes the railway itself, roads and yards
          cov++;
          const e = ele?.(q[0], q[1]),
            s = ((e0 != null && e != null ? e - e0 : 0) + TREES - EYE) / d;
          if (s > up) up = s;
        }
        if (cov >= 2 && up > 0) {
          arr[i] = Math.round(up * 100) / 100;
          hit++;
        }
      }
    }
    return { sl, sr, screened: hit };
  } // Is the sight line from a to b clear of terrain with the woods standing on it? true / false / null (no terrain data).
  clearLine(ele, a, b, hgt) {
    const ky = 110540,
      kx = 111320 * Math.cos(rad(a[0])),
      dy = (b[0] - a[0]) * ky,
      dx = (b[1] - a[1]) * kx,
      d = Math.hypot(dx, dy) || 1,
      uy = ((dy / d) * DEEP) / ky,
      ux = ((dx / d) * DEEP) / kx;
    const woods = (la, lo) =>
      this.at(la, lo) === 1 && this.at(la - uy, lo - ux) === 1 && this.at(la + uy, lo + ux) === 1 ? CANOPY : 0;
    return los(ele, a, EYE, b, hgt, 0, woods);
  }
}
// the chosen sights the trees check can judge: [{ x, i0, i1 }]
export function treeCands(leg, skip = new Set()) {
  const r = leg.route,
    out = [];
  for (const x of leg.sights) {
    if (x.kind !== 'point' || x.lat == null || !(x.dmin > NEAR) || skip.has(x.id)) continue;
    const i0 = Math.max(0, Math.round(x.s0 / r.step)),
      i1 = Math.min(r.n - 1, Math.round(x.s1 / r.step));
    if (i1 > i0) out.push({ x, i0, i1 });
  }
  return out;
}
// The longest run of track points from which the sight shows over terrain and woods: { i0, i1 }, or null (hidden).
export function treeRun(route, c, cover, ele, hgt) {
  const m = [];
  for (let i = c.i0; i <= c.i1; i++)
    m.push(cover.clearLine(ele, [route.lat[i], route.lon[i]], [c.x.lat, c.x.lon], hgt) !== false);
  return longRun(m, c.i0);
}
