// Small geometry helpers. Points are [lat, lon] in degrees, distances in metres.
export const rad = d => (d * Math.PI) / 180,
  deg = r => (r * 180) / Math.PI;
const R = 6371000;
export function dist(a, b) {
  const p1 = rad(a[0]),
    p2 = rad(b[0]),
    dp = p2 - p1,
    dl = rad(b[1] - a[1]);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
// Flat-earth distance: accurate enough below ~20 km and much cheaper.
export function fastDist(a, b) {
  const x = (b[1] - a[1]) * Math.cos(rad((a[0] + b[0]) / 2)) * 111320,
    y = (b[0] - a[0]) * 110540;
  return Math.hypot(x, y);
}
export function bearing(a, b) {
  const x = (b[1] - a[1]) * Math.cos(rad((a[0] + b[0]) / 2)),
    y = b[0] - a[0];
  return (deg(Math.atan2(x, y)) + 360) % 360;
}
export const angDiff = (a, b) => ((a - b + 540) % 360) - 180; // a-b in -180..180
export function dest(p, brg, d) {
  const dy = d * Math.cos(rad(brg)),
    dx = d * Math.sin(rad(brg));
  return [p[0] + dy / 110540, p[1] + dx / (111320 * Math.cos(rad(p[0])))];
}
// Walk a polyline and emit one sample every `step` metres, remembering the source segment.
export function resample(pts, step) {
  const lat = [],
    lon = [],
    seg = [];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i],
      b = pts[i + 1],
      L = fastDist(a, b);
    if (!L) continue;
    let d = carry;
    for (; d < L; d += step) {
      const t = d / L;
      lat.push(a[0] + (b[0] - a[0]) * t);
      lon.push(a[1] + (b[1] - a[1]) * t);
      seg.push(i);
    }
    carry = d - L;
  }
  return { lat, lon, seg };
}
// Spatial hash for "what is near this point" lookups. Items are [lat, lon, payload].
export class Grid {
  constructor(cell = 0.01) {
    this.c = cell;
    this.m = new Map();
    this.size = 0;
  }
  add(lat, lon, v) {
    const k = Math.floor(lat / this.c) + ',' + Math.floor(lon / this.c);
    let a = this.m.get(k);
    if (!a) this.m.set(k, (a = []));
    a.push([lat, lon, v]);
    this.size++;
  }
  near(lat, lon, m) {
    const ry = Math.ceil(m / (this.c * 110540)),
      rx = Math.ceil(m / (this.c * 111320 * Math.cos(rad(lat))));
    const cy = Math.floor(lat / this.c),
      cx = Math.floor(lon / this.c),
      out = [];
    for (let y = cy - ry; y <= cy + ry; y++)
      for (let x = cx - rx; x <= cx + rx; x++) {
        const a = this.m.get(y + ',' + x);
        if (a) for (const it of a) out.push(it);
      }
    return out;
  }
}
// Google encoded polyline (Transitous uses precision 6).
export function decodePolyline(str, prec = 6) {
  const out = [],
    f = 10 ** prec;
  let i = 0,
    la = 0,
    lo = 0;
  while (i < str.length) {
    for (let k = 0; k < 2; k++) {
      let b,
        sh = 0,
        r = 0;
      do {
        b = str.charCodeAt(i++) - 63;
        r |= (b & 31) << sh;
        sh += 5;
      } while (b >= 32);
      const d = r & 1 ? ~(r >> 1) : r >> 1;
      if (k) lo += d;
      else la += d;
    }
    out.push([la / f, lo / f]);
  }
  return out;
}
