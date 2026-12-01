// Terrain heights from the open "Terrain Tiles" dataset (static PNG files, no API, cached on the phone).
import { rad, fastDist } from './geo.js';
import { DEM_URL, DEM_Z } from './config.js';

export const tileXY = (lat, lon) => {
  const n = 2 ** DEM_Z;
  return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan(rad(lat))) / Math.PI) / 2) * n];
};
async function decode(url) {
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.src = url;
  await im.decode();
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(im, 0, 0);
  const d = cx.getImageData(0, 0, 256, 256).data,
    out = new Int16Array(65536);
  for (let i = 0; i < 65536; i++) out[i] = Math.round(d[4 * i] * 256 + d[4 * i + 1] + d[4 * i + 2] / 256 - 32768);
  return out;
}
// Height at a point from a map of loaded tiles ('x/y' -> 256×256 heights); null where no tile is loaded.
export function eleIn(t, lat, lon) {
  const [x, y] = tileXY(lat, lon),
    tx = Math.floor(x),
    ty = Math.floor(y),
    tile = t.get(tx + '/' + ty);
  if (!tile) return null;
  return tile[Math.min(255, Math.floor((y - ty) * 256)) * 256 + Math.min(255, Math.floor((x - tx) * 256))];
}
export class Dem {
  constructor(store, decoder = decode) {
    this.t = new Map();
    this.store = store;
    this.decode = decoder;
  }
  // Load every tile within `pad` metres of the route. Returns how many came from the network.
  async ensure(route, pad, onTile = () => {}) {
    const keys = new Set(),
      dy = pad / 110540;
    for (let i = 0; i < route.n; i += 20) {
      const dx = pad / (111320 * Math.cos(rad(route.lat[i])));
      for (const [a, b] of [
        [-dy, -dx],
        [-dy, dx],
        [dy, -dx],
        [dy, dx],
        [0, 0],
      ]) {
        const [x, y] = tileXY(route.lat[i] + a, route.lon[i] + b);
        keys.add(Math.floor(x) + '/' + Math.floor(y));
      }
    }
    // 6 tiles at a time, in route order; each one is reported as it arrives (the planning map draws it).
    let net = 0,
      done = 0,
      fail = 0,
      i = 0;
    const todo = [...keys];
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        while (i < todo.length) {
          const k = todo[i++];
          try {
            let tile = this.t.get(k) || (await this.store?.get('dem', k));
            if (!tile) {
              const [x, y] = k.split('/');
              tile = await this.decode(DEM_URL(DEM_Z, x, y));
              net++;
              await this.store?.put('dem', k, tile);
            }
            this.t.set(k, tile);
            onTile(++done, keys.size, k, tile);
          } catch {
            fail++;
            onTile(++done, keys.size);
          }
        }
      }),
    );
    if (fail === keys.size) throw new Error('terrain');
    return net;
  }
  ele = (lat, lon) => eleIn(this.t, lat, lon);
}
// Line of sight from a (eye ha metres above ground) to b (top hb metres above ground).
// true = clear, false = terrain in the way, null = no terrain data.
// One look at the ground about every LOS_STEP metres (the terrain grid is about that fine), at least 16 looks.
// `up(lat, lon)` may add what stands on the ground there (trees), in metres.
const LOS_STEP = 100;
export function los(ele, a, ha, b, hb, n, up) {
  const ea = ele(a[0], a[1]),
    eb = ele(b[0], b[1]);
  if (ea == null || eb == null) return null;
  const d = fastDist(a, b),
    z0 = ea + ha,
    z1 = eb + hb;
  n ||= Math.max(16, Math.ceil(d / LOS_STEP));
  for (let k = 1; k < n; k++) {
    const t = k / n;
    if (d * t < 150 || d * (1 - t) < 100) continue; // the coarse grid cannot resolve cuttings next to the track
    const la = a[0] + (b[0] - a[0]) * t,
      lo = a[1] + (b[1] - a[1]) * t,
      e = ele(la, lo);
    if (e == null) continue;
    const bulge = (d * t * (d * (1 - t))) / (2 * 6371000); // earth curvature
    if (e + (up ? up(la, lo) : 0) + bulge > z0 + (z1 - z0) * t) return false;
  }
  return true;
}
