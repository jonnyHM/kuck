// Sight preselection: which things can you actually see from this track, on which side, for how long,
// and which of them are worth an alert.
import { rad, deg, angDiff, fastDist, Grid } from './geo.js';
import { los } from './dem.js';
import { LANGS } from './config.js';

// r = how far from the track we look (m), h = assumed height above ground (m), base = base interest score.
export const CATS = {
  castles: { r: 4000, h: 20, base: 9 },
  viaducts: { base: 8 }, // bridges the train itself crosses (from the track data)
  sea: { r: 1500, base: 9, line: 1 },
  lakes: { r: 1200, h: 0, base: 5, line: 1 },
  rivers: { r: 500, base: 6, line: 1 },
  nature: { r: 3000, h: 5, base: 7 },
  mountains: { r: 8000, h: 0, base: 6 },
  vineyards: { r: 500, base: 5, area: 1 },
  churches: { r: 2000, h: 35, base: 5 },
  monuments: { r: 2500, h: 25, base: 5 },
  towers: { r: 4000, h: 45, base: 4 }, // TV, observation and water towers, lighthouses: tall, seen from afar
  bridges: { r: 2500, h: 25, base: 4 },
  stadiums: { r: 2000, h: 30, base: 4 }, // stadiums and arenas: big, low, seen from close by     // bridges and dams beside the line (not the ones the train crosses)
  towns: { r: 3000, h: 12, base: 4 },
  industry: { r: 2500, h: 50, base: 2 },
  windfarms: { r: 3000, h: 100, base: 2, area: 1 },
};
export const CAT_KEYS = Object.keys(CATS);
const PASS_R = { city: 3000, town: 1500, village: 700 }; // "passing through" radius per place type
const PER_KM = { few: 12, normal: 6, many: 3 }; // one alert per this many km

// One Overpass query per 15 km chunk of the route, padded by how far each kind can be seen; "never" kinds are skipped.
// Noise walls within 40 m of the track, in a narrow corridor.
function wallQuery(route) {
  const every = Math.round(200 / route.step),
    pts = [];
  for (let i = 0; i < route.n; i += every) pts.push(route.lat[i].toFixed(5), route.lon[i].toFixed(5));
  pts.push(route.lat[route.n - 1].toFixed(5), route.lon[route.n - 1].toFixed(5));
  const ar = `(around:40,${pts.join(',')})`;
  return `way[wall=noise_barrier]${ar};way[barrier=noise_barrier]${ar}`;
}
export function buildQuery(route, prefs, opts = {}) {
  const c = prefs.cats || {},
    on = k => c[k] !== 2,
    P = [],
    L = [];
  let W = '';
  if (on('castles'))
    P.push(
      [4000, 'nwr[historic~"^(castle|fort|fortress|citywalls|city_gate)$"]'],
      [4000, 'nwr[historic=ruins][ruins~"castle|fort"]'],
    );
  if (on('churches'))
    P.push(
      [2000, 'nwr[amenity=place_of_worship][wikidata]'],
      [2000, 'nwr[building~"^(cathedral|monastery)$"]'],
      [2000, 'nwr[historic=monastery]'],
    );
  if (on('monuments'))
    P.push(
      [2500, 'nwr[historic~"^(monument|memorial|ruins|aqueduct)$"][wikidata]'],
      [2500, 'nwr[man_made~"^(windmill|watermill|obelisk)$"]'],
      [2500, 'nwr[man_made=tower]["tower:type"~"bell_tower|watchtower|defensive"][name]'],
      [2500, 'nwr[tourism=attraction][wikidata]'],
    );
  if (on('towers'))
    P.push(
      [4000, 'nwr[man_made=tower]["tower:type"~"observation|communication"][name]'],
      [4000, 'nwr[man_made~"^(lighthouse|water_tower)$"][name]'],
    );
  if (on('stadiums')) P.push([2000, 'nwr[leisure=stadium][name]']);
  if (on('bridges'))
    P.push([2500, 'nwr[man_made=bridge][wikidata]'], [2500, 'nwr[waterway~"^(dam|weir|lock_gate)$"][wikidata]']);
  if (on('mountains')) P.push([8000, 'node[natural~"^(peak|volcano)$"][name]']);
  if (on('nature'))
    P.push(
      [3000, 'nwr[waterway=waterfall]'],
      [3000, 'nwr[natural~"^(cliff|arch|gorge|glacier|rock|cape|beach)$"][name]'],
    );
  if (on('towns') || prefs.towns !== false) P.push([3000, 'node[place~"^(city|town|village)$"][name]']);
  if (on('industry'))
    P.push(
      [2500, 'nwr[man_made~"^(works|chimney|cooling_tower|gasometer|mineshaft|kiln)$"][name]'],
      [2500, 'nwr[power=plant][name]'],
      [2500, 'nwr[landuse=quarry][name]'],
    );
  P.push([300, 'node[railway~"^(station|halt)$"][name]']);
  if (on('vineyards')) P.push([500, 'way[landuse=vineyard]']);
  if (on('windfarms')) P.push([3000, 'node[power=generator]["generator:source"=wind]']);
  if (on('rivers') || on('viaducts'))
    L.push(
      [500, 'way[waterway~"^(river|canal)$"][name]'],
      [500, 'way[natural=water][water=river]'],
      [500, 'rel[natural=water][water=river]'],
    );
  if (on('lakes'))
    L.push(
      [1200, 'way[natural=water][name][water~"^(lake|reservoir|lagoon)$"]'],
      [1200, 'rel[natural=water][name][water~"^(lake|reservoir|lagoon)$"]'],
    );
  if (on('sea')) L.push([1500, 'way[natural=coastline]']);
  if (opts.extras) {
    // sights come from Wikidata; ask the map only for what Wikidata lacks
    for (let i = P.length - 1; i >= 0; i--) if (!/vineyard|wind|railway~/.test(P[i][1])) P.splice(i, 1);
    if (opts.rails)
      L.push(
        [250, 'way[railway~"^(rail|narrow_gauge|preserved)$"][tunnel]'],
        [250, 'way[railway~"^(rail|narrow_gauge|preserved)$"][bridge]'],
        [250, 'way[railway~"^(rail|narrow_gauge|preserved)$"][cutting]'],
      );
    if (opts.roads) {
      const hw = 'way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|busway)(_link)?$"]';
      L.push([250, hw + '[tunnel]'], [250, hw + '[bridge]'], [250, hw + '[cutting]']);
    }
    W = wallQuery(route);
  }
  const per = Math.round(15000 / route.step),
    boxes = [];
  for (let a = 0; a < route.n; a += per) {
    let s = 90,
      n = -90,
      w = 180,
      e = -180;
    for (let i = a; i < Math.min(route.n, a + per + 1); i++) {
      s = Math.min(s, route.lat[i]);
      n = Math.max(n, route.lat[i]);
      w = Math.min(w, route.lon[i]);
      e = Math.max(e, route.lon[i]);
    }
    boxes.push([s, w, n, e]);
  }
  const box = ([s, w, n, e], r) => {
    const dy = r / 110540,
      dx = r / (111320 * Math.cos(rad((s + n) / 2)));
    return `(${(s - dy).toFixed(4)},${(w - dx).toFixed(4)},${(n + dy).toFixed(4)},${(e + dx).toFixed(4)})`;
  };
  const all = list => boxes.flatMap(b => list.map(([r, q]) => q + box(b, r))).join(';');
  return (
    `[out:json][timeout:${opts.extras ? 25 : 120}];` +
    (P.length ? `(${all(P)};);out tags center qt;` : '') +
    (L.length || W ? `(${all(L)}${L.length && W ? ';' : ''}${W};);out tags geom qt;` : '')
  );
}

export function classify(t) {
  if (t.railway === 'station' || t.railway === 'halt') return 'stations';
  if (t.place) return 'towns';
  if (t.waterway === 'dam' || t.waterway === 'weir' || t.waterway === 'lock_gate' || t.man_made === 'bridge')
    return 'bridges';
  if (t.leisure === 'stadium') return 'stadiums';
  if (
    t.man_made === 'lighthouse' ||
    t.man_made === 'water_tower' ||
    (t.man_made === 'tower' && !/bell_tower|watchtower|defensive/.test(t['tower:type'] || ''))
  )
    return 'towers';
  if (t.waterway === 'waterfall') return 'nature';
  if (t.waterway) return 'rivers';
  if (t.natural === 'coastline') return 'sea';
  if (t.landuse === 'vineyard') return 'vineyards';
  if (t.power === 'generator') return 'windfarms';
  if (t.natural === 'peak' || t.natural === 'volcano') return 'mountains';
  if (t.natural === 'water') return t.water === 'river' ? 'bank' : 'lakes';
  if (t.natural) return 'nature';
  if (
    /castle|fort|citywalls|city_gate/.test(t.historic || '') ||
    (t.historic === 'ruins' && /castle|fort/.test(t.ruins || ''))
  )
    return 'castles';
  if (t.historic === 'monastery' || t.amenity === 'place_of_worship' || /cathedral|monastery/.test(t.building || ''))
    return 'churches';
  if (
    t.power === 'plant' ||
    t.landuse === 'quarry' ||
    /works|chimney|cooling_tower|gasometer|mineshaft|kiln/.test(t.man_made || '')
  )
    return 'industry';
  return 'monuments';
}
const names = t => {
  const o = {};
  for (const l of LANGS) if (t['name:' + l]) o[l] = t['name:' + l];
  return o;
};
const facts = t => {
  const f = {};
  if (t.built) f.built = +t.built;
  if (+t.height) f.h = +t.height;
  if (t['heritage:operator'] === 'whc') f.whc = 1;
  if (+t.population) f.pop = +t.population;
  return Object.keys(f).length ? { fx: f } : {};
};
const meta = t => ({
  name: t.name || '',
  names: names(t),
  wikidata: t.wikidata || '',
  wikipedia: t.wikipedia || '',
  lit: t.lit === 'yes' ? 1 : 0,
  links: t._links ?? null,
  ...facts(t),
});

// A track's fingerprint: what was measured along one track (the clear part of a stretch) is not used on another.
export const routeKey = r =>
  `${r.n}:${r.lat[0].toFixed(4)},${r.lon[0].toFixed(4)}:${r.lat[r.n - 1].toFixed(4)},${r.lon[r.n - 1].toFixed(4)}`;
// A window narrowed to the part houses leave clear (clr = [s0, s1, routeKey], from houses.js), on that same track.
export function clearPart(w, clr, route) {
  if (!clr || clr[2] !== routeKey(route)) return w;
  const s0 = Math.max(w.s0, clr[0]),
    s1 = Math.min(w.s1, clr[1]);
  if (s1 - s0 < 3 * route.step) return w; // the window moved since: nothing to narrow
  const sMin = Math.min(s1, Math.max(s0, w.sMin));
  return { ...w, s0, s1, sMin, im: Math.round(sMin / route.step) };
}
// The stretch of track (m from the start) from which a point is visible through a side window: in range, to the side,
// not in a tunnel, not behind terrain.
export function windowFor(route, p, range, hgt, ele) {
  const { lat, lon, head, tun, cu, wl, wr, sl, sr, step, n } = route,
    cl = Math.cos(rad(p.lat)),
    runs = [];
  let run = null,
    vis = true,
    losAt = -1,
    pe;
  for (let i = 0; i < n; i++) {
    const dy = (p.lat - lat[i]) * 110540;
    if (dy > range || dy < -range) continue;
    const dx = (p.lon - lon[i]) * 111320 * cl,
      d = Math.hypot(dx, dy);
    if (d >= range || tun[i]) continue;
    const rel = angDiff(deg(Math.atan2(dx, dy)), head[i]),
      a = Math.abs(rel);
    if (a < 30 || a > 150) continue;
    const side = rel > 0 ? 'R' : 'L';
    if (cu?.[i] || (side === 'R' ? wr?.[i] : wl?.[i])) {
      // in a cutting or behind a noise wall: only what rises well above the track (> 8°)
      const e0 = ele?.(lat[i], lon[i]),
        e1 = ele?.(p.lat, p.lon);
      if (e0 == null || e1 == null || (e1 + hgt - e0 - 3) / d < 0.14) continue;
    }
    const up = side === 'R' ? sr?.[i] : sl?.[i]; // woods or houses right beside the track on that side: only what shows above them
    if (up && d > 150) {
      // (what stands closer than the woods is not behind them)
      const e0 = ele?.(lat[i], lon[i]);
      if (pe === undefined) pe = ele?.(p.lat, p.lon) ?? null;
      if (((e0 != null && pe != null ? pe - e0 : 0) + hgt - 3) / d < up) continue;
    }
    if (ele) {
      if (i >> 2 !== losAt) {
        losAt = i >> 2;
        vis = los(ele, [lat[i], lon[i]], 3, [p.lat, p.lon], hgt) !== false;
      }
      if (!vis) continue;
    }
    if (run && run.side === side && i - run.i1 <= 2) {
      run.i1 = i;
      if (d < run.d) {
        run.d = d;
        run.im = i;
      }
    } else runs.push((run = { i0: i, i1: i, side, d, im: i }));
  }
  let best = null;
  // Woods beside the track cut the view into pieces; then the piece to announce is the long, near one (not simply the
  // nearest, which may be a 200 m gap between trees). Without land cover: the nearest, as before.
  const worth = r => (sl ? (r.i1 - r.i0 + 1) * (1 - (0.5 * r.d) / range) : -r.d);
  for (const r of runs) if (r.i1 - r.i0 >= 3 && (!best || worth(r) > worth(best))) best = r;
  // seen: how long the place is in view in all (every piece on that side), for "a view that lasts"
  const seen =
    best && sl
      ? runs.filter(r => r.side === best.side && r.i1 - r.i0 >= 3).reduce((a, r) => a + (r.i1 - r.i0) * step, 0)
      : 0;
  return (
    best && {
      s0: best.i0 * step,
      s1: best.i1 * step,
      sMin: best.im * step,
      im: best.im,
      side: best.side,
      dmin: Math.round(best.d),
      ...(seen ? { seen } : {}),
    }
  );
}

// For features that run along the track (rivers, shores, vineyards): find the stretches where they are close.
function stretches(route, grid, maxD, gapM) {
  const { lat, lon, head, tun, cu, wl, wr, sl, sr, step, n } = route,
    open = new Map(),
    done = [];
  if (!grid.size) return done;
  for (let i = 0; i < n; i++) {
    if (tun[i]) continue;
    const here = [lat[i], lon[i]],
      best = new Map();
    for (const it of grid.near(lat[i], lon[i], maxD)) {
      const d = fastDist(here, it);
      if (d > maxD) continue;
      const b = best.get(it[2]);
      if (!b || d < b.d) best.set(it[2], { d, it });
    }
    for (const [k, { d, it }] of best) {
      const dy = (it[0] - lat[i]) * 110540,
        dx = (it[1] - lon[i]) * 111320 * Math.cos(rad(lat[i]));
      const side = angDiff(deg(Math.atan2(dx, dy)), head[i]) > 0 ? 'R' : 'L';
      if (cu?.[i] || (side === 'R' ? wr?.[i] : wl?.[i]) || (side === 'R' ? sr?.[i] : sl?.[i]) > 0.05) continue; // water and vines lie low: a cutting, a wall, woods or houses hide them
      let r = open.get(k);
      if (r && (i - r.i1) * step > gapM) {
        done.push(r);
        r = null;
      }
      if (!r) open.set(k, (r = { k, i0: i, i1: i, L: 0, R: 0, dmin: d, cross: [], ps: side, pd: d }));
      if (r.ps !== side && d < 150 && r.pd < 150 && i - r.i0 >= 10) {
        // the track crosses it: the stretch before ends here, a new one starts on the other side
        r.cross.push(i);
        done.push(r);
        open.set(k, (r = { k, i0: i, i1: i, L: 0, R: 0, dmin: d, cross: [], ps: side, pd: d }));
      }
      r.i1 = i;
      r[side]++;
      r.dmin = Math.min(r.dmin, d);
      r.ps = side;
      r.pd = d;
      if ((i - r.i0) % 10 === 0) (r.c ||= []).push(it);
    }
  }
  done.push(...open.values());
  for (const r of done) {
    const tot = r.L + r.R;
    r.side = r.L / tot >= 0.7 ? 'L' : r.R / tot >= 0.7 ? 'R' : 'B';
    r.len = (r.i1 - r.i0) * step;
  }
  return done;
}
function addLine(grid, geom, key, every = 100) {
  for (let i = 0; i < geom.length; i++) {
    const a = geom[i];
    grid.add(a.lat, a.lon, key);
    const b = geom[i + 1];
    if (!b) continue;
    const d = fastDist([a.lat, a.lon], [b.lat, b.lon]),
      k = Math.floor(d / every); // densify long straight segments
    for (let j = 1; j <= k; j++)
      grid.add(a.lat + ((b.lat - a.lat) * j) / (k + 1), a.lon + ((b.lon - a.lon) * j) / (k + 1), key);
  }
}

// The track in boxes of 64 points each ([south, west, north, east]), worked out once per route.
const BOX = 64,
  BOXES = new WeakMap();
function boxesOf(route) {
  let bx = BOXES.get(route);
  if (bx) return bx;
  bx = [];
  for (let a = 0; a < route.n; a += BOX) {
    let s = 90,
      n = -90,
      w = 180,
      e = -180;
    for (let i = a, z = Math.min(route.n, a + BOX); i < z; i++) {
      const la = route.lat[i],
        lo = route.lon[i];
      if (la < s) s = la;
      if (la > n) n = la;
      if (lo < w) w = lo;
      if (lo > e) e = lo;
    }
    bx.push([s, w, n, e]);
  }
  BOXES.set(route, bx);
  return bx;
}
// route + Overpass elements -> { sights (chosen), towns (you pass through), tunnels, stats }
// is a point within d metres of the track anywhere?
function nearTrack(route, p, d) {
  const cl = Math.cos(rad(p.lat));
  for (let i = 0; i < route.n; i++) {
    const dy = (p.lat - route.lat[i]) * 110540;
    if (dy > d || dy < -d) continue;
    if (Math.hypot((p.lon - route.lon[i]) * 111320 * cl, dy) < d) return true;
  }
  return false;
}
export function analyse(route, elements, { ele = null, prefs = {} } = {}) {
  const cats = prefs.cats || {},
    fb = prefs.fb || {},
    { step, n } = route,
    rkey = routeKey(route),
    pts = [],
    grids = {},
    info = {},
    stPts = [];
  const G = k => grids[k] || (grids[k] = new Grid());
  for (const el of elements) {
    const t = el.tags || {};
    if (/^(rail|narrow_gauge|preserved)$/.test(t.railway)) continue; // track: also narrow gauge and old heritage tags
    const cat = classify(t);
    if (cat === 'stations') {
      if (el.lat != null) stPts.push({ id: 'n' + el.id, t, lat: el.lat, lon: el.lon });
      continue;
    }
    if (el.geometry || el.members) {
      if (cat === 'bank') {
        for (const g of el.geometry ? [el.geometry] : el.members.filter(m => m.geometry).map(m => m.geometry))
          addLine(G('bank'), g, 1, 30);
        continue;
      }
      const key = cat + '|' + (t.name || '');
      if (!info[key] || (t.wikidata && !info[key].wikidata)) info[key] = meta(t);
      for (const g of el.geometry ? [el.geometry] : el.members.filter(m => m.geometry).map(m => m.geometry))
        addLine(G(cat), g, key);
    } else {
      const c = el.center || el;
      if (c.lat == null) continue;
      if (CATS[cat].area) G(cat).add(c.lat, c.lon, cat);
      else pts.push({ id: el.type[0] + el.id, t, cat, lat: c.lat, lon: c.lon });
    }
  }
  const cand = [],
    towns = [],
    at = i => ({ lat: route.lat[i], lon: route.lon[i] });

  // 1. Point sights: castles, churches, peaks, monuments, towns seen from a distance...
  const cores = pts
    .filter(p => p.cat === 'towns' && +p.t.population > 5000)
    .map(p => ({ lat: p.lat, lon: p.lon, r: Math.min(2500, 250 * Math.sqrt(+p.t.population / 5000)) })); // built-up centres
  for (const p of pts) {
    const C = CATS[p.cat],
      t = p.t;
    let bonus = 0;
    if (cats[p.cat] === 2 && p.cat !== 'towns') continue;
    if (p.cat === 'towns') {
      const pr = PASS_R[t.place] || 700;
      let i0 = -1,
        i1 = -1,
        dm = 1e9;
      // only the stretches of track whose box comes within reach of the town are measured point by point (same result as
      // measuring every point; on a 1,000 km route this was 5.7 of the 7.7 s a train switch took)
      const my = (pr * 1.1) / 110540,
        mx = (pr * 1.1) / (111320 * Math.cos(rad(p.lat)) * 0.98),
        bx = boxesOf(route);
      for (let c = 0; c < bx.length; c++) {
        const b = bx[c];
        if (p.lat < b[0] - my || p.lat > b[2] + my || p.lon < b[1] - mx || p.lon > b[3] + mx) continue;
        for (let i = c * BOX, e = Math.min(n, i + BOX); i < e; i++) {
          const d = fastDist([route.lat[i], route.lon[i]], [p.lat, p.lon]);
          if (d < pr) {
            if (i0 < 0) i0 = i;
            i1 = i;
            dm = Math.min(dm, d);
          }
        }
      }
      if (i0 >= 0) {
        if ((t.wikidata || +t.population > 0) && !towns.some(w => (w.name || w.wikidata) === (t.name || t.wikidata)))
          towns.push({ id: p.id, ...meta(t), place: t.place, s0: i0 * step, s1: i1 * step, dmin: Math.round(dm) });
        continue;
      }
      if (cats.towns === 2 || !(t.wikidata || +t.population > 1000)) continue;
      bonus = Math.max(0, Math.min(2, Math.log10(+t.population || 1000) - 3));
    }
    if (p.cat === 'bridges' && nearTrack(route, p, 80)) continue; // the train crosses it or runs under it: not a view (crossed ones are 'viaducts')
    const hgt = parseFloat(t.height) || C.h,
      w = windowFor(route, p, +t.height && C.h ? C.r * Math.min(2, Math.max(0.7, hgt / C.h)) : C.r, hgt, ele);
    if (!w) continue;
    let rel = 0;
    if (ele) {
      const te = ele(route.lat[w.im], route.lon[w.im]),
        pe = parseFloat(t.ele) || ele(p.lat, p.lon);
      if (te != null && pe != null) {
        rel = Math.round(pe - te);
        if (p.cat === 'mountains') {
          if (rel < 150) continue;
          bonus = Math.min(3, rel / 300);
        } // only peaks that tower over the track
        else if (rel > 40)
          bonus += Math.min(2, rel / 80); // on a hill above the line: a classic view (castle above the valley)
        else if (rel < -25 && p.cat !== 'lakes') bonus -= 1.5; // down in a hollow below the track: easily hidden
      }
    }
    // far away and not standing above the track: too small and too low to pick out (a 20 m castle at 4 km looks about
    // half as tall as the full moon); the far 40 % of the range is for what stands at least 20 m above the line
    if (ele && p.cat !== 'mountains' && p.cat !== 'towns' && w.dmin > 0.6 * C.r && rel < 20) continue;
    // low things in a town are usually hidden behind houses, unless they stand close to the line
    if (
      p.cat !== 'towns' &&
      hgt < 30 &&
      w.dmin > 300 &&
      cores.some(c => fastDist([p.lat, p.lon], [c.lat, c.lon]) < c.r)
    )
      bonus -= 1.5;
    // behind houses on this track (houses.js; marks from older versions count for every track) or woods (cover.js)
    if ((t._blk && (t._blk === 1 || t._blk === rkey)) || t._tre) continue;
    cand.push({
      id: p.id,
      cat: p.cat,
      kind: 'point',
      ...meta(t),
      lat: p.lat,
      lon: p.lon,
      ...clearPart(w, t._clr, route),
      rel,
      bonus,
      tags: t,
    });
  }

  // Stations and halts on the route (for "you are at…" and the list of stops).
  const stops = [],
    stSeen = new Set();
  for (const p of stPts) {
    let bi = -1,
      bd = 250;
    for (let i = 0; i < n; i++) {
      if (Math.abs(route.lat[i] - p.lat) > 0.004) continue;
      const d = fastDist([route.lat[i], route.lon[i]], [p.lat, p.lon]);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    if (bi < 0 || stSeen.has(p.t.name)) continue;
    stSeen.add(p.t.name);
    stops.push({ id: p.id, ...meta(p.t), s: bi * step });
  }
  stops.sort((a, b) => a.s - b.s);

  // 2. Stretch sights: rivers and shores alongside, vineyards, wind farms.
  const riverRuns = stretches(route, G('rivers'), CATS.rivers.r, 600);
  const crossings = [];
  for (const r of riverRuns) {
    const m = info[r.k] || {};
    for (const i of r.cross) crossings.push({ i, m, used: false });
    // How wide is it? Wide rivers are mapped as water areas, so the distance from the centre line to the nearest
    // bank tells a real river (+3) from a stream you will hardly notice from a train (-2).
    const half = (r.c || [])
      .map(c => {
        let m = Infinity;
        if (grids.bank) for (const q of grids.bank.near(c[0], c[1], 300)) m = Math.min(m, fastDist(c, q));
        return m;
      })
      .sort((x, y) => x - y);
    const med = half.length ? half[half.length >> 1] : Infinity;
    r.size = med >= 30 && med <= 300 ? 3 : med >= 12 && med <= 300 ? 0 : -2;
    if (cats.rivers !== 2 && r.len >= 1500 && r.side !== 'B')
      cand.push({
        id: 'x' + r.k + r.i0,
        cat: 'rivers',
        kind: 'along',
        ...m,
        ...at(r.i0),
        s0: r.i0 * step,
        s1: r.i1 * step,
        sMin: r.i0 * step,
        side: r.side,
        dmin: Math.round(r.dmin),
        bonus: Math.min(2, r.len / 3000) + r.size,
      });
  }
  for (const [cat, minLen, kind] of [
    ['lakes', 300, 'along'],
    ['sea', 500, 'area'],
    ['vineyards', 600, 'area'],
    ['windfarms', 1000, 'area'],
  ]) {
    if (!grids[cat] || cats[cat] === 2) continue;
    for (const r of stretches(route, grids[cat], CATS[cat].r, 600)) {
      if (r.len < minLen || (cat === 'lakes' && !(info[r.k]?.wikidata || info[r.k]?.wikipedia))) continue; // named ponds without an article are not sights
      cand.push({
        id: 'x' + cat + r.i0,
        cat,
        kind,
        ...(info[r.k] || meta({})),
        ...at(r.i0),
        s0: r.i0 * step,
        s1: r.i1 * step,
        sMin: r.i0 * step,
        side: r.side,
        dmin: Math.round(r.dmin),
        bonus: Math.min(2, r.len / 3000),
      });
    }
  }

  // 3. Bridges and viaducts the train crosses, and the tunnels.
  const tunnels = [];
  const runsOf = (flag, cb) => {
    let a = -1;
    for (let i = 0; i <= n; i++) {
      if (i < n && flag[i]) {
        if (a < 0) a = i;
      } else if (a >= 0) {
        cb(a, i - 1);
        a = -1;
      }
    }
  };
  runsOf(route.tun, (a, b) => {
    if ((b - a) * step >= 300) tunnels.push({ s0: a * step, s1: b * step });
  });
  runsOf(route.br, (a, b) => {
    const len = (b - a + 1) * step,
      x = crossings.find(c => c.i >= a - 3 && c.i <= b + 3);
    let depth = 0;
    if (ele) {
      const e0 = ele(route.lat[a], route.lon[a]),
        e1 = ele(route.lat[b], route.lon[b]);
      let lo = Infinity;
      for (let i = a; i <= b; i++) {
        const e = ele(route.lat[i], route.lon[i]);
        if (e != null) lo = Math.min(lo, e);
      }
      if (e0 != null && e1 != null && lo < Infinity) depth = Math.round((e0 + e1) / 2 - lo);
    }
    if (len < 100 && depth < 15 && !route.bn[a]) return; // short bridge over a road or stream, not a sight
    if (x) x.used = true;
    if (cats.viaducts === 2) return;
    cand.push({
      id: 'b' + a,
      cat: 'viaducts',
      kind: 'bridge',
      name: route.bn[a] || '',
      names: {},
      wikidata: '',
      wikipedia: '',
      lit: 0,
      river: x ? x.m.name : '',
      riverNames: x ? x.m.names : {},
      ...at(a),
      s0: a * step,
      s1: Math.max(b * step, a * step + 200),
      sMin: a * step,
      side: 'B',
      dmin: 0,
      depth,
      len,
      bonus: Math.min(3, depth / 20) + (x ? 1 : 0) + Math.min(1, len / 500),
    });
  });
  // 4. Score, remove duplicates, then keep the best ones with room between alerts.
  for (const c of cand) {
    const C = CATS[c.cat],
      t = c.tags || {};
    let s = C.base + (c.bonus || 0);
    // notability: the number of Wikipedia languages with an article (when known), else just "has an entry"
    if (c.links != null)
      s += c.links ? Math.min(c.cat === 'towns' ? 1.5 : 5, Math.log2(1 + c.links)) : -2; // towns: many articles are bot-made      // Wikidata item with no article anywhere: obscure
    else {
      if (c.wikidata) s += 2;
      if (c.wikipedia) s += 1;
    }
    if (t.heritage) s += 1;
    if (t['heritage:operator'] === 'whc' || t.heritage === '1') s += 2;
    // distance costs less for famous things: a landmark known in 20 languages is worth a look from 2 km
    if (c.kind === 'point') {
      if (!c.name) s -= 2;
      s *= 1 - ((c.links >= 15 ? 0.25 : 0.45) * c.dmin) / C.r;
      if (c.s1 - c.s0 < 300) s -= 1;
    }
    {
      const long = Math.max(c.seen || 0, c.s1 - c.s0);
      if (c.kind === 'point' && c.cat !== 'mountains' && long > 2000) s += Math.min(1, (long - 2000) / 3000);
    } // a view that lasts (over ~1.5 min) is worth more; peaks are always long
    // your own feedback: a sight you could not see drops; a kind you often miss counts a little less, one you see counts a little more
    {
      const i = Math.min(n - 1, Math.max(0, Math.round((c.s0 + c.s1) / 2 / step)));
      c.at = [+route.lat[i].toFixed(4), +route.lon[i].toFixed(4)];
    } // where on the track it is seen (for "Couldn't see it")
    const k = fb.cat?.[c.cat];
    if (k) s += Math.max(-1.5, Math.min(0.5, (1.5 * (k.seen - 2 * k.miss)) / (k.seen + k.miss + 4)));
    c.score = Math.round(s * 10) / 10;
    delete c.tags;
    delete c.im;
    delete c.bonus;
  }
  cand.sort((a, b) => b.score - a.score);
  towns.sort((a, b) => a.s0 - b.s0);
  return {
    pool: cand,
    sights: select(cand, route.len, prefs),
    towns,
    stops,
    tunnels,
    stats: { candidates: cand.length, points: pts.length },
  };
}
// "Couldn't see it" marks (fb.missed: [id, lat, lon, name, kind, time]): left out near where it was missed, 4 points
// less from another line.
function missed(c, fb) {
  c.miss = 0;
  for (const m of fb?.missed || []) {
    const id = typeof m === 'string' ? m : m[0];
    if (id !== c.id) continue;
    if (
      typeof m === 'string' ||
      !c.at ||
      Math.hypot((m[1] - c.at[0]) * 110540, (m[2] - c.at[1]) * 111320 * Math.cos((m[1] * Math.PI) / 180)) < 2000
    )
      return true;
    c.miss = 4;
  }
  return false;
}
const VARIETY_M = 200000; // how far along the route sights of the same kind count against each other
const MINOR = new Set(['towers', 'bridges', 'stadiums']);
export function select(pool, len, prefs = {}, WIN = VARIETY_M) {
  const cats = prefs.cats || {},
    cap = Math.max(3, Math.ceil(len / 1000 / (PER_KM[prefs.density] || 6)));
  // an entry known only by its number in a monument register ("Cultural heritage D-7-8427-0019 in Burgberg") tells the
  // traveller nothing: left out
  const left = pool.filter(
      c => cats[c.cat] !== 2 && !missed(c, prefs.fb) && !/\bD-\d-\d{4}-\d{4}\b/.test(c.name || ''),
    ),
    chosen = [],
    seen = new Set();
  // Variety: each sight of a kind already chosen within VARIETY_M makes the next of that kind count a little less.
  const pen = new Map(left.map(c => [c, 0]));
  // prefs.variety === false (setting "Allow many of the same kind"): no such rule, the sights are ranked by importance alone
  const mix = prefs.variety === false ? 0 : 1.5;
  const eff = c => c.score - (c.miss || 0) + (cats[c.cat] === 1 && c.score < 100 ? 100 : 0) - mix * pen.get(c);
  while (left.length) {
    let bi = 0,
      be = eff(left[0]);
    for (let i = 1; i < left.length; i++) {
      const e = eff(left[i]);
      if (e > be) {
        be = e;
        bi = i;
      }
    }
    const c = left.splice(bi, 1)[0],
      must = cats[c.cat] === 1,
      key = c.wikidata || (c.name ? c.cat + c.name : c.id);
    if (!must && chosen.length >= cap) {
      if (!left.some(x => cats[x.cat] === 1)) break;
      continue;
    }
    if (!must && c.score - c.miss < 6) continue; // a weak filler is worse than a quiet stretch
    if (seen.has(key) || chosen.some(o => Math.abs(o.s0 - c.s0) < (must ? 400 : 1200))) continue;
    // a tower or a bridge beside the line never takes the place of a much stronger sight (by 3 points or more) right
    // next to it: the variety rule alone let a lookout tower push out Marienburg castle at Zell
    if (
      !must &&
      MINOR.has(c.cat) &&
      left.some(
        x =>
          !MINOR.has(x.cat) &&
          x.score >= c.score + 3 &&
          Math.abs(x.s0 - c.s0) < 1200 &&
          !chosen.some(o => Math.abs(o.s0 - x.s0) < 1200),
      )
    )
      continue;
    seen.add(key);
    chosen.push(c);
    for (const x of left) if (x.cat === c.cat && Math.abs(x.s0 - c.s0) < WIN) pen.set(x, pen.get(x) + 1);
  }
  return chosen.sort((a, b) => a.s0 - b.s0);
}
// After dark: a chosen sight that is too dark to see at its time (dark(c) true) gives its place to the next sight of the
// pool that can be seen then (a floodlit one, a town, or one still in daylight on the same ride). The dark ones stay in
// the list, so the trip screen can show them greyed. Without dark ones the choice is the usual one.
export function selectVisible(pool, len, prefs, dark) {
  const all = select(pool, len, prefs),
    gone = all.filter(dark);
  if (!gone.length) return all;
  const seen = select(
    pool.filter(c => !dark(c)),
    len,
    prefs,
  );
  return [...seen, ...gone.filter(c => !seen.includes(c))].sort((a, b) => a.s0 - b.s0);
}
export function seatAdvice(sights) {
  const c = { L: 0, R: 0, B: 0 };
  for (const s of sights) c[s.side]++;
  return c;
}
