// Track algorithm: build a graph from OpenStreetMap rail ways and find the path a train takes.
import { fastDist, bearing, angDiff, resample, Grid } from './geo.js';
import { STEP } from './config.js';

// Light query: running tracks only, in a corridor between the stations. The full query (every track in a box) is the
// fallback.
export function railQuery(a, b, light = true) {
  const d = fastDist(a, b),
    f = v => v.toFixed(4);
  if (light)
    return `[out:json][timeout:60];way[railway~"^(rail|narrow_gauge|preserved)$"][service!~"^(yard|spur|siding)$"](around:${Math.round(Math.max(8000, d * 0.22))},${f(a[0])},${f(a[1])},${f(b[0])},${f(b[1])});out tags geom qt;`;
  const pad = Math.max(8000, d * 0.25),
    py = pad / 110540,
    px = pad / (111320 * Math.cos((a[0] * Math.PI) / 180));
  const s = Math.min(a[0], b[0]) - py,
    n = Math.max(a[0], b[0]) + py,
    w = Math.min(a[1], b[1]) - px,
    e = Math.max(a[1], b[1]) + px;
  return `[out:json][timeout:120];way[railway~"^(rail|narrow_gauge|preserved)$"][service!~"^(yard|spur)$"](${f(s)},${f(w)},${f(n)},${f(e)});out tags geom qt;`;
}
export const railQueryAround = (p, r) =>
  `[out:json][timeout:60];way[railway~"^(rail|narrow_gauge|preserved)$"][service!~"^(yard|spur)$"](around:${r},${p[0].toFixed(4)},${p[1].toFixed(4)});out tags geom qt;`;

// Overpass ways in a compact form; nodes are identified by coordinates, which makes the download a third smaller.
export function compactRails(elements) {
  const out = [],
    ids = new Map();
  for (const el of elements) {
    if (el.type !== 'way' || !el.geometry) continue;
    const t = el.tags || {},
      c = [],
      n = [];
    for (const g of el.geometry) {
      if (!g) continue;
      const k = g.lat.toFixed(7) + ',' + g.lon.toFixed(7);
      let id = ids.get(k);
      if (id === undefined) ids.set(k, (id = ids.size));
      n.push(id);
      c.push(g.lat, g.lon);
    }
    out.push({
      id: el.id,
      n,
      c,
      u: t.usage || '',
      sv: t.service ? 1 : 0,
      hs: t.highspeed === 'yes' ? 1 : 0,
      tu: t.tunnel && t.tunnel !== 'no' ? 1 : 0,
      br: t.bridge && t.bridge !== 'no' ? 1 : 0,
      bn: t['bridge:name'] || '',
      cu: t.cutting && t.cutting !== 'no' ? 1 : 0,
      hw: t.highway ? 1 : 0,
      wa: t.wall === 'noise_barrier' || t.barrier === 'noise_barrier' ? 1 : 0,
    });
  }
  return out;
}
// Keep only ways near the route, so the stored network stays small but detours can still be re-routed offline.
export function trimRails(ways, route, m = 6000) {
  const g = new Grid(0.05);
  for (let i = 0; i < route.n; i += 10) g.add(route.lat[i], route.lon[i], 0);
  return ways.filter(w => {
    for (const k of [0, w.c.length - 2]) {
      const p = [w.c[k], w.c[k + 1]];
      if (g.near(p[0], p[1], m).some(q => fastDist(p, q) < m)) return true;
    }
    return false;
  });
}

export function buildGraph(ways) {
  const idx = new Map(),
    lat = [],
    lon = [],
    adj = [],
    main = [];
  const node = (id, la, lo) => {
    let i = idx.get(id);
    if (i === undefined) {
      i = lat.length;
      idx.set(id, i);
      lat.push(la);
      lon.push(lo);
      adj.push([]);
      main.push(0);
    }
    return i;
  };
  ways.forEach((w, wi) => {
    // Cost per metre: main lines are cheapest, sidings are a last resort.
    const pen = (w.sv ? 4 : w.u === 'main' ? 1 : w.u === 'branch' ? 1.15 : 1.3) * (w.hs ? 0.9 : 1);
    let prev = -1;
    for (let k = 0; k < w.n.length; k++) {
      const i = node(w.n[k], w.c[2 * k], w.c[2 * k + 1]);
      if (!w.sv) main[i] = 1;
      if (prev >= 0 && prev !== i) {
        const len = fastDist([lat[prev], lon[prev]], [lat[i], lon[i]]);
        adj[prev].push([i, len * pen, len, wi]);
        adj[i].push([prev, len * pen, len, wi]);
      }
      prev = i;
    }
  });
  return { lat, lon, adj, main, ways };
}
export function nearestNode(g, p, maxM = 1500, anyTrack = false) {
  let best = -1,
    bd = maxM;
  for (let i = 0; i < g.lat.length; i++) {
    if (!anyTrack && !g.main[i]) continue;
    if (Math.abs(g.lat[i] - p[0]) > 0.05) continue;
    const d = fastDist(p, [g.lat[i], g.lon[i]]);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}
const push = (h, it) => {
  h.push(it);
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) break;
    [h[p], h[i]] = [h[i], h[p]];
    i = p;
  }
};
const pop = h => {
  const top = h[0],
    last = h.pop();
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1,
        r = l + 1;
      let m = i;
      if (l < h.length && h[l][0] < h[m][0]) m = l;
      if (r < h.length && h[r][0] < h[m][0]) m = r;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
};
// Dijkstra with a penalty for turning back on yourself at a switch (a train cannot do that without reversing).
export function shortest(g, a, b) {
  const n = g.lat.length,
    cost = new Float64Array(n).fill(Infinity),
    prev = new Int32Array(n).fill(-1),
    done = new Uint8Array(n);
  const P = i => [g.lat[i], g.lon[i]];
  cost[a] = 0;
  const h = [[0, a]];
  while (h.length) {
    const [c, u] = pop(h);
    if (done[u]) continue;
    done[u] = 1;
    if (u === b) break;
    const inB = prev[u] >= 0 ? bearing(P(prev[u]), P(u)) : null;
    for (const [v, w] of g.adj[u]) {
      if (done[v]) continue;
      let nc = c + w;
      if (inB !== null && Math.abs(angDiff(bearing(P(u), P(v)), inB)) > 110) nc += 3000;
      if (nc < cost[v]) {
        cost[v] = nc;
        prev[v] = u;
        push(h, [nc, v]);
      }
    }
  }
  if (!done[b]) return null;
  const path = [];
  for (let u = b; u >= 0; u = prev[u]) path.push(u);
  return path.reverse();
}
// Live mode: no destination, so follow the track ahead, always taking the straightest continuation.
export function walkAhead(g, start, heading, maxM) {
  const P = i => [g.lat[i], g.lon[i]],
    path = [start];
  let cur = start,
    prev = -1,
    h = heading,
    d = 0;
  while (d < maxM) {
    let best = null,
      bc = 1e9;
    for (const [v, , len, wi] of g.adj[cur]) {
      if (v === prev) continue;
      const turn = Math.abs(angDiff(bearing(P(cur), P(v)), h));
      if (turn > 75) continue;
      const c = turn + (g.ways[wi].sv ? 40 : 0) + (g.ways[wi].u === 'main' ? 0 : 5);
      if (c < bc) {
        bc = c;
        best = [v, len];
      }
    }
    if (!best) break;
    h = bearing(P(cur), P(best[0]));
    prev = cur;
    cur = best[0];
    d += best[1];
    path.push(cur);
  }
  return path;
}
// Node path -> evenly sampled route with heading, tunnel and bridge flags per sample.
export function pathToRoute(g, path) {
  const pts = path.map(i => [g.lat[i], g.lon[i]]),
    segWay = [];
  for (let k = 0; k < path.length - 1; k++) {
    let wi = -1,
      bw = Infinity;
    for (const [v, w, , x] of g.adj[path[k]])
      if (v === path[k + 1] && w < bw) {
        bw = w;
        wi = x;
      }
    segWay.push(wi);
  }
  const { lat, lon, seg } = resample(pts, STEP),
    n = lat.length;
  const head = [],
    tun = [],
    br = [],
    bn = [],
    cu = [],
    ids = new Set();
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2),
      b = Math.min(n - 1, i + 2);
    head.push(a === b ? 0 : bearing([lat[a], lon[a]], [lat[b], lon[b]]));
    const w = g.ways[segWay[seg[i]]];
    tun.push(w.tu);
    br.push(w.br);
    bn.push(w.bn);
    cu.push(w.cu || 0);
    ids.add(w.id);
  }
  return { step: STEP, n, len: (n - 1) * STEP, lat, lon, head, tun, br, bn, cu, wayIds: [...ids] };
}
// A route from plain track points (e.g. a train's geometry from Transitous). Tunnel and bridge flags come
// from rail ways, if we could get them; without them the route simply has no tunnels or bridges.
export function pointsToRoute(pts, rails = []) {
  const { lat, lon } = resample(pts, STEP),
    n = lat.length,
    head = [],
    tun = new Array(n).fill(0),
    br = new Array(n).fill(0),
    bn = new Array(n).fill(''),
    cu = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2),
      b = Math.min(n - 1, i + 2);
    head.push(a === b ? 0 : bearing([lat[a], lon[a]], [lat[b], lon[b]]));
  }
  const g = new Grid(0.005);
  for (const w of rails) {
    if (w.wa || (!w.tu && !w.br && !w.cu)) continue;
    for (let k = 0; k < w.c.length - 2; k += 2) {
      const a = [w.c[k], w.c[k + 1]],
        b = [w.c[k + 2], w.c[k + 3]],
        m = Math.max(1, Math.floor(fastDist(a, b) / 10));
      const dir = w.hw ? bearing(a, b) : -1; // roads: remembered so a road crossing above or below is not taken for ours
      for (let j = 0; j <= m; j++)
        g.add(a[0] + ((b[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * j) / m, dir < 0 ? w : { ...w, dir });
    }
  }
  if (g.size)
    for (let i = 0; i < n; i++) {
      let best = null,
        bd = 18;
      for (const it of g.near(lat[i], lon[i], 18)) {
        if (it[2].dir >= 0) {
          const a = Math.abs(angDiff(it[2].dir, head[i]));
          if (a > 35 && a < 145) continue;
        }
        const d = fastDist([lat[i], lon[i]], it);
        if (d < bd) {
          bd = d;
          best = it[2];
        }
      }
      if (best) {
        tun[i] = best.tu;
        br[i] = best.br;
        bn[i] = best.bn;
        cu[i] = best.cu || 0;
      }
    }
  return markWalls({ step: STEP, n, len: (n - 1) * STEP, lat, lon, head, tun, br, bn, cu, wayIds: [] }, rails);
}
// Noise walls right beside the track hide the view on their side: wl/wr per sample (left/right).
export function markWalls(route, ways = []) {
  const walls = ways.filter(w => w.wa);
  if (!walls.length) return route;
  const g = new Grid(0.002),
    { n, lat, lon, head } = route,
    wl = new Array(n).fill(0),
    wr = new Array(n).fill(0);
  for (const w of walls)
    for (let k = 0; k < w.c.length - 2; k += 2) {
      const a = [w.c[k], w.c[k + 1]],
        b = [w.c[k + 2], w.c[k + 3]],
        m = Math.max(1, Math.floor(fastDist(a, b) / 5));
      for (let j = 0; j <= m; j++) g.add(a[0] + ((b[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * j) / m, 1);
    }
  for (let i = 0; i < n; i++)
    for (const it of g.near(lat[i], lon[i], 25)) {
      if (fastDist([lat[i], lon[i]], it) > 25) continue;
      if (angDiff(bearing([lat[i], lon[i]], it), head[i]) > 0) wr[i] = 1;
      else wl[i] = 1;
    }
  return { ...route, wl, wr };
}
// Stops where the train changes direction (track before and after more than 140° apart), except those in skip. Returns
// positions in m.
export function reversals(route, stops = [], skip = []) {
  const out = [],
    k = Math.round(400 / route.step);
  for (const p of stops) {
    const i = Math.round(p.s / route.step);
    if (i - k < 0 || i + k > route.n - 1 || skip.includes(p.name)) continue;
    if (
      Math.abs(
        angDiff(
          bearing([route.lat[i - k], route.lon[i - k]], [route.lat[i - 2], route.lon[i - 2]]),
          bearing([route.lat[i + 2], route.lon[i + 2]], [route.lat[i + k], route.lon[i + k]]),
        ),
      ) > 140 &&
      !out.some(s => Math.abs(s - p.s) < 1500)
    )
      out.push(p.s);
  }
  return out;
}
