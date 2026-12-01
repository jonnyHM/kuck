// What the houses check has learned, kept on the phone so that later trips over the same track ask less:
//  - the building outlines of each answered request (packed), up to the size the user allows;
//  - per sight and stretch of track, from which points it was clear of buildings (a few bytes, kept longer).
// A later sight line is served from here when it is the same sight seen from the same track: every point of its
// stretch lies within TOL of a stored point. The same data then gives the same result as a new request would.
// Storage is handed in ({ get, put, del }, all async), so this runs in tests without a phone.
import { houseDataV } from './houses.js';
const DAYS = 90, // answers older than this are asked again (buildings change)
  KEEP = 300, // verdict records kept once their outlines are gone
  TOL = 15; // m beside the stored track that still counts as the same track
const key = k => 'bld:' + k;
// buildings -> Int32Array: per building [n points, height in cm, lat, lon, …] in 1e-7 degrees (the map's own precision)
export function pack(B) {
  let n = 0;
  for (const b of B) n += 2 + b.g.length;
  const a = new Int32Array(n);
  let k = 0;
  for (const b of B) {
    a[k++] = b.g.length / 2;
    a[k++] = Math.round((b.h || 0) * 100);
    for (const v of b.g) a[k++] = Math.round(v * 1e7);
  }
  return a;
}
export function unpack(a) {
  const B = [];
  for (let k = 0; k < a.length;) {
    const n = a[k++],
      h = a[k++] / 100,
      g = new Array(2 * n);
    let s = 90,
      nn = -90,
      w = 180,
      o = -180;
    for (let i = 0; i < n; i++) {
      const la = a[k++] / 1e7,
        lo = a[k++] / 1e7;
      g[2 * i] = la;
      g[2 * i + 1] = lo;
      s = Math.min(s, la);
      nn = Math.max(nn, la);
      w = Math.min(w, lo);
      o = Math.max(o, lo);
    }
    B.push({ g, h, s, n: nn, w, o });
  }
  return B;
}
// For each point of the stretch i0..i1 the nearest stored point, or null when one lies off the stored track.
function onto(p, route, i0, i1) {
  const out = new Int32Array(i1 - i0 + 1),
    ky = 110540,
    kx = 111320 * Math.cos((route.lat[i0] * Math.PI) / 180),
    tol = (route.step / 2 + TOL) ** 2;
  for (let i = i0; i <= i1; i++) {
    let best = Infinity,
      at = -1;
    for (let j = 0; j < p.length; j += 2) {
      const d = ((p[j] / 1e7 - route.lat[i]) * ky) ** 2 + ((p[j + 1] / 1e7 - route.lon[i]) * kx) ** 2;
      if (d < best) {
        best = d;
        at = j >> 1;
      }
    }
    if (best > tol) return null;
    out[i - i0] = at;
  }
  return out;
}
// clear (1) or hidden (0) at every one of these stored points and their neighbours? Otherwise null: not known for sure.
function verdict(m, map) {
  if (!m) return null;
  const v = m[map[0]];
  if (v > 1) return null;
  for (const j of map)
    for (let k = Math.max(0, j - 1); k <= Math.min(m.length - 1, j + 1); k++) if (m[k] !== v) return null;
  return v ? 'clear' : 'gone';
}
export function houseStore(kv, opt = {}) {
  const cap = () => Math.max(0, +(opt.cap?.() ?? 0)), // bytes of outlines allowed; 0: nothing is kept or used
    now = () => opt.now?.() ?? Date.now(),
    groups = new Map(), // key -> { fans: [{ sid, p, m }], B }
    dirty = new Set();
  let idx = null, // { v, g: [{ k, t, n, sids }] }, newest first
    idxDirty = false;
  const index = async () => {
    if (idx) return idx;
    const i = await kv.get('bld').catch(() => null);
    idx = i && i.v === houseDataV ? i : { v: houseDataV, g: [] };
    if (i && i.v !== houseDataV) {
      for (const e of i.g || []) await kv.del(key(e.k)).catch(() => {}); // the rule changed: what was learned no longer holds
      idxDirty = true;
    }
    return idx;
  };
  const group = async e => {
    if (!groups.has(e.k)) groups.set(e.k, (await kv.get(key(e.k)).catch(() => null)) || { fans: [], B: null });
    return groups.get(e.k);
  };
  const fresh = e => now() - e.t0 < DAYS * 864e5;
  const api = {
    // For each sight line: what is known. -> [{ verdict: 'clear' | 'gone' | null, B: buildings | null }]
    async recall(route, cands) {
      const out = cands.map(() => ({ verdict: null, B: null }));
      if (!cap()) return out;
      const ix = await index();
      for (let n = 0; n < cands.length; n++) {
        const c = cands[n];
        for (const e of ix.g) {
          if (!fresh(e) || !e.sids.includes(c.x.id)) continue;
          const g = await group(e);
          for (const f of g.fans) {
            if (f.sid !== c.x.id) continue;
            const map = onto(f.p, route, c.i0, c.i1);
            if (!map) continue;
            const v = verdict(f.m, map);
            if (v) out[n].verdict = v;
            else if (g.B && !out[n].B) out[n].B = g._B || (g._B = unpack(g.B));
            if (v || g.B) {
              if (now() - e.t > 864e5) {
                e.t = now(); // used: stays longest
                idxDirty = true;
              }
            }
          }
          if (out[n].verdict) break;
        }
      }
      return out;
    },
    // An answered request: the sight lines it covered ([{ route, c }]) and its buildings.
    async add(fans, B) {
      if (!cap() || !fans.length) return;
      const ix = await index(),
        k = now().toString(36) + Math.random().toString(36).slice(2, 7),
        g = {
          fans: fans.map(({ route, c }) => {
            const p = new Int32Array(2 * (c.i1 - c.i0 + 1));
            for (let i = c.i0; i <= c.i1; i++) {
              p[2 * (i - c.i0)] = Math.round(route.lat[i] * 1e7);
              p[2 * (i - c.i0) + 1] = Math.round(route.lon[i] * 1e7);
            }
            return { sid: c.x.id, p, m: null };
          }),
          B: pack(B),
        };
      g._B = B;
      groups.set(k, g);
      dirty.add(k);
      ix.g.unshift({
        k,
        t: now(),
        t0: now(),
        n: g.B.byteLength, // outlines
        f: g.fans.reduce((a, x) => a + x.p.byteLength + x.p.length / 2, 0), // track points and one verdict byte each
        sids: [...new Set(g.fans.map(x => x.sid))],
      });
      idxDirty = true;
    },
    // What the check found for one sight line: mask[i] = clear from point i0 + i.
    learn(route, c, mask) {
      if (!cap() || !idx) return;
      for (const e of idx.g) {
        const g = groups.get(e.k);
        if (!g || !e.sids.includes(c.x.id)) continue;
        for (const f of g.fans) {
          if (f.sid !== c.x.id) continue;
          const map = onto(f.p, route, c.i0, c.i1);
          if (!map) continue;
          f.m ||= new Uint8Array(f.p.length / 2).fill(2); // 2: not judged
          map.forEach((j, i) => (f.m[j] = mask[i] ? 1 : 0));
          dirty.add(e.k);
          return;
        }
      }
    },
    // Writes what changed, and makes room: the outlines used longest ago go first (their verdicts stay); if the
    // verdicts alone are over the limit, the oldest of those go too.
    async flush() {
      const ix = await index(),
        size = () => ix.g.reduce((a, e) => a + (e.drop ? 0 : e.n + e.f), 0),
        byUse = [...ix.g].sort((a, b) => a.t - b.t);
      for (const e of byUse) if (!fresh(e)) e.drop = true;
      for (const e of byUse) {
        if (size() <= cap()) break;
        if (e.drop || !e.n) continue;
        const g = await group(e);
        e.n = 0;
        g.B = g._B = null;
        if (!g.fans.some(f => f.m)) e.drop = true; // nothing learned from it
        dirty.add(e.k);
      }
      const lean = byUse.filter(e => !e.drop && !e.n);
      while (lean.length && (size() > cap() || lean.length > KEEP)) lean.shift().drop = true;
      for (const e of ix.g.filter(e => e.drop)) {
        await kv.del(key(e.k)).catch(() => {});
        groups.delete(e.k);
        dirty.delete(e.k);
        idxDirty = true;
      }
      ix.g = ix.g.filter(e => !e.drop);
      for (const k of dirty) {
        const g = groups.get(k);
        if (g) await kv.put(key(k), { fans: g.fans, B: g.B }).catch(() => {});
        idxDirty = true;
      }
      dirty.clear();
      if (idxDirty) await kv.put('bld', ix).catch(() => {});
      idxDirty = false;
    },
    // bytes on the phone: outlines, and the track points and verdicts kept with them
    async used() {
      return (await index()).g.reduce((a, e) => a + e.n + e.f, 0);
    },
    usedNow: () => (idx ? idx.g.reduce((a, e) => a + e.n + e.f, 0) : 0), // the same without waiting (0 before the first look)
    async clear() {
      for (const e of (await index()).g) await kv.del(key(e.k)).catch(() => {});
      groups.clear();
      dirty.clear();
      idx = { v: houseDataV, g: [] };
      await kv.put('bld', idx).catch(() => {});
    },
  };
  return api;
}
