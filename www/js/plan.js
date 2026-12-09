// Turns "from A to B" into a finished leg: the train and its track, sights, towns, stations, tunnels.
import { overpass, hedge, allow, quota, trains as findTrains } from './net.js';
import { wikidataSights, wikidataNames, boxes } from './wdsights.js';
import { decodePolyline, fastDist, dest } from './geo.js';
import {
  railQuery,
  railQueryAround,
  compactRails,
  trimRails,
  buildGraph,
  nearestNode,
  shortest,
  walkAhead,
  pathToRoute,
  pointsToRoute,
  markWalls,
} from './router.js';
import { buildQuery, analyse, routeKey, CATS, CAT_KEYS } from './sights.js';
import { osmExtras } from './osmq.js';
import { houseCands, houseQueryOf, housePolys, houseList, clearMask, longRun } from './houses.js';
import { areaMax, areaNote } from './learn.js';
import { treeCands, treeRun } from './cover.js';
import { TREE_LINES } from './config.js';

// The settings that decide which sights are chosen. Each leg keeps the key it was chosen with (choice); when the
// settings change, rechoose() chooses again from the places the leg already has.
export const choiceKey = prefs =>
  JSON.stringify([
    CAT_KEYS.map(k => prefs.cats?.[k] || 0).join(''),
    prefs.density || 'normal',
    prefs.variety !== false,
    prefs.towns !== false,
  ]);
// the categories switched off: their places are not asked for (Wikidata at planning, the map in the background step)
const offOf = prefs => CAT_KEYS.filter(k => prefs.cats?.[k] === 2);
const X_CATS = ['rivers', 'viaducts', 'lakes', 'sea', 'vineyards', 'windfarms']; // asked in the background step (enrichLeg)
async function finish(route, raw, ctx) {
  let ele = null;
  try {
    await (ctx.demP || ctx.dem.ensure(route, 8000, ctx.onTile));
    ele = ctx.dem.ele;
  } catch {
    /* no terrain: sights are kept, just unchecked */
  }
  // woods and houses beside the track (see cover.js); without the tiles the view counts as open, as before
  if (ctx.cover)
    try {
      await (ctx.coverP || ctx.cover.ensure(route));
      route = { ...route, ...ctx.cover.screen(route, ele) };
    } catch {
      /* no land cover */
    }
  const res = await analyseOff(route, raw, ele, ctx);
  return { route, ...res, terrain: !!ele, choice: choiceKey(ctx.prefs) };
}
// In the app: in a worker (falls back to here if workers are missing or fail). In tests (Node): here.
let worker = null,
  wid = 0;
const sent = new Set(),
  waiting = new Map();
function analyseOff(route, raw, ele, ctx) {
  if (typeof Worker === 'undefined' || typeof document === 'undefined' || worker === false)
    return analyse(route, raw, { ele, prefs: ctx.prefs });
  try {
    if (!worker) {
      worker = new Worker(new URL('./analyse.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        const w = waiting.get(data.id);
        waiting.delete(data.id);
        data.err ? w?.no(data.err) : w?.ok(data.res);
      };
      worker.onerror = () => {
        worker = false;
        for (const w of waiting.values()) w.no('worker');
        waiting.clear();
      };
    }
    const add = [];
    if (ele)
      for (const [k, v] of ctx.dem.t)
        if (!sent.has(k)) {
          sent.add(k);
          add.push([k, v]);
        }
    const id = ++wid;
    return new Promise((ok, no) => {
      waiting.set(id, { ok, no });
      worker.postMessage({ id, route, raw, prefs: ctx.prefs, add, terrain: !!ele });
    }).catch(() => {
      worker = false;
      return analyse(route, raw, { ele, prefs: ctx.prefs });
    });
  } catch {
    worker = false;
    return analyse(route, raw, { ele, prefs: ctx.prefs });
  }
}
const slim = raw =>
  raw.map(({ type, id, lat, lon, center, tags, geometry, members }) => ({
    type,
    id,
    lat,
    lon,
    center,
    tags,
    geometry,
    members: members?.filter(m => m.geometry).map(m => ({ geometry: m.geometry })),
  }));
const trainPts = tr =>
  tr.geo.flatMap((g, k) => {
    const p = decodePolyline(g.poly, g.prec);
    return k ? p.slice(1) : p;
  });
// The train's own stops become the stations of the leg; a nearby Wikidata station lends its article.
function stopEls(tr, base) {
  const wd = base.filter(e => e.tags?.railway === 'station' && e.tags.wikidata);
  return tr.stops.map((st, i) => {
    const m = wd.find(e => fastDist([e.lat, e.lon], [st.lat, st.lon]) < 400);
    return {
      type: 'node',
      id: 't' + i,
      lat: st.lat,
      lon: st.lon,
      tags: { railway: 'station', name: st.name, ...(m ? { wikidata: m.tags.wikidata, _links: m.tags._links } : {}) },
    };
  });
}
// Two passes: first without names to find the candidates that can actually be seen, then names for just those
// (and for towns and stations), then the final choice with names.
async function namedFinish(route, base, tr, ctx) {
  if (!base.some(e => e.tags?.wikidata && e.tags.name === '' && !e.tags._nm))
    return finish(route, withStops(base, tr), ctx); // names came with the places
  ctx.step?.('names');
  const pre = await finish(route, withStops(base, tr), ctx);
  const ids = new Set(
    [
      ...pre.pool
        .slice()
        .sort((a, b) => b.score - a.score)
        .slice(0, 600),
      ...pre.towns,
      ...pre.stops,
    ].map(x => x.wikidata),
  );
  for (const e of base) if (e.tags?.railway === 'station' && e.tags.wikidata) ids.add(e.tags.wikidata);
  try {
    await wikidataNames(
      base.filter(e => e.tags?.wikidata),
      ids,
      ctx.lang || 'en',
    );
  } catch {
    return pre;
  }
  ctx.step?.('pick');
  return finish(route, withStops(base, tr), ctx);
}
const withStops = (base, tr) =>
  tr ? [...base.filter(e => e.tags?.railway !== 'station'), ...stopEls(tr, base)] : base;

// The track between two stations from the map's rail network (light query first, the full one if that has no path).
async function mapTrack(from, to, stored) {
  const A = [from.lat, from.lon],
    B = [to.lat, to.lon];
  const find = ways => {
    const g = buildGraph(ways),
      a = nearestNode(g, A, from.station !== false ? 1500 : 5000),
      b = nearestNode(g, B, to.station !== false ? 1500 : 5000);
    const path = a >= 0 && b >= 0 ? shortest(g, a, b) : null;
    return { g, path: path && path.length >= 3 ? path : null, near: a >= 0 && b >= 0 };
  };
  const t0 = Date.now();
  let ways = stored?.length ? stored : compactRails((await overpass(railQuery(A, B, true), 40000, 2, 60000)).elements); // at most ~1 min
  let { g, path, near } = find(ways);
  if (!path && !stored?.length && Date.now() - t0 < 30000) {
    ways = compactRails((await overpass(railQuery(A, B, false), 60000, 1, 60000)).elements);
    ({ g, path, near } = find(ways));
  }
  if (!path) throw new Error(near ? 'noroute' : 'nostation');
  const route = pathToRoute(g, path);
  return { route, rails: trimRails(ways, route) };
}
// ---- searched area ----
// A point of another track counts as covered when it lies 1.5 km inside a searched box (boxes reach 3.5 km beyond their
// track).
const scannedOf = leg =>
  leg.scanned || (leg.trains?.[0] ? boxes(pointsToRoute(trainPts(leg.trains[0]))) : boxes(leg.route));
const covered = (sc, la, lo, m = 1500) => {
  const dy = m / 110540,
    dx = m / (111320 * Math.cos((la * Math.PI) / 180));
  return sc.some(([s, w, n, e]) => la > s + dy && la < n - dy && lo > w + dx && lo < e - dx);
};
// Stretches of `route` outside the searched area (checked every 200 m; stretches closer than 1 km joined, under 400 m ignored).
export function gaps(sc, route) {
  const segs = [];
  for (let i = 0; i < route.n; i += 4)
    if (!covered(sc, route.lat[i], route.lon[i])) {
      const last = segs.at(-1);
      if (last && (i - last[1]) * route.step <= 1000) last[1] = i;
      else segs.push([i, i]);
    }
  return segs
    .map(([a, b]) => [Math.max(0, a - 4), Math.min(route.n - 1, b + 4)])
    .filter(([a, b]) => (b - a) * route.step >= 400);
}
const gapKm = g => Math.round((g.reduce((a, [x, y]) => a + (y - x), 0) * 50) / 1000);
// Search the stretches the stored sights do not cover (Wikidata, a few requests per stretch). Offline: the leg keeps
// what it has and remembers how many km are missing, so the trip screen can offer "search now".
async function fill(leg, route, ctx, step = () => {}, later = false) {
  const sc = scannedOf(leg),
    g = gaps(sc, route);
  if (!g.length) return { raw: leg.raw, scanned: sc, gapKm: 0 };
  if (later || !allow('more')) return { raw: leg.raw, scanned: sc, gapKm: gapKm(g) };
  step('scanMore');
  try {
    const more = [],
      add = [];
    for (const [a, b] of g) {
      const part = { step: route.step, n: b - a + 1, lat: route.lat.slice(a, b + 1), lon: route.lon.slice(a, b + 1) };
      more.push(...(await wikidataSights(part, ctx.lang || 'en', ctx.prefs.cats)));
      add.push(...boxes(part));
    }
    const have = new Set(leg.raw.map(e => e.type + e.id));
    return { raw: [...leg.raw, ...more.filter(e => !have.has(e.type + e.id))], scanned: [...sc, ...add], gapKm: 0 };
  } catch {
    return { raw: leg.raw, scanned: sc, gapKm: gapKm(g) };
  }
}
// The trip screen's "search now": fill the gaps of the leg's current track.
export async function fillLeg(leg, ctx, step) {
  const f = await fill(leg, leg.route, ctx, step),
    tr = leg.trains?.[leg.ti || 0];
  if (f.gapKm) throw new Error('offline');
  const offAsk = [...new Set([...(leg.offAsk || []), ...offOf(ctx.prefs)])]; // the gaps were asked with today's settings
  return { ...leg, ...(await namedFinish(leg.route, f.raw, tr, ctx)), ...f, offAsk };
}

// "My train isn't listed": no request, instant. The leg keeps the track of the listed trains' line (an unlisted train
// almost always runs there too) and drops the timetable: position from GPS; a detour is followed by re-routing.
export function mapLeg(leg) {
  return { ...leg, ti: -1, mdep: leg.trains?.[leg.ti || 0]?.dep || leg.mdep };
}
// In the background, after that: the main tracks within 4 km of the line, so a detour can be followed offline.
// One small query (main tracks only, a corridor along the line), given up after 30 s: the public map servers are often full.
export async function railsLeg(leg) {
  const r = leg.route,
    pts = [];
  for (let i = 0; i < r.n; i += 40) pts.push(r.lat[i].toFixed(4), r.lon[i].toFixed(4));
  pts.push(r.lat[r.n - 1].toFixed(4), r.lon[r.n - 1].toFixed(4));
  const q = `[out:json][timeout:25];way[railway~"^(rail|narrow_gauge|preserved)$"][!service](around:4000,${pts.join(',')});out tags geom qt;`;
  return trimRails(compactRails((await overpass(q, 25000, 1, 30000)).elements), r);
}
// ---- head start ----
// Once both stations are chosen, the first leg is fetched in the background. Trains first; buses too when there is no
// train or a bus stop was picked.
async function seek(from, to, when, part = false) {
  if (from.bus || to.bus) {
    const r = await findTrains(from, to, when, 'all', part).catch(e => {
      if (e.message === 'window' || e.message === 'timetable') throw e;
      return [];
    });
    return r.length ? r : findTrains(from, to, when, 'rail', part);
  } // nothing left (short bus hops are not offered): a train from the station next door
  const r = await findTrains(from, to, when, 'rail', part);
  return r.length ? r : findTrains(from, to, when, 'all', part).catch(() => []);
}
const modesOf = leg => leg.modes || 'rail';
const WARM = new Map(),
  sleep = ms => new Promise(r => setTimeout(r, ms));
const wkey = (a, b, when, d = 0) =>
  [a.lat.toFixed(3), a.lon.toFixed(3), b.lat.toFixed(3), b.lon.toFixed(3), Math.round(+when / 9e5) + d].join(',');
export function warm(from, to, when, lang, cats) {
  const k = wkey(from, to, when);
  if (WARM.has(k) || !allow('pre')) return;
  const w = { events: [] };
  w.trains = seek(from, to, when).catch(() => []);
  w.sights = w.trains
    .then(list =>
      list.length
        ? wikidataSights(
            pointsToRoute(trainPts(list[0])),
            lang,
            cats,
            (...a) => w.events.push(['box', a]),
            (...a) => w.events.push(['start', a]),
          )
        : null,
    )
    .catch(() => null);
  WARM.set(k, w);
  setTimeout(() => WARM.delete(k), 20 * 60000);
}
const warmed = (from, to, when) =>
  WARM.get(wkey(from, to, when)) || WARM.get(wkey(from, to, when, -1)) || WARM.get(wkey(from, to, when, 1));
async function replay(w, route, step) {
  // what already arrived plays back fast; the rest follows live
  let i = 0,
    end = false;
  w.sights.finally(() => {
    end = true;
  });
  for (;;) {
    while (i < w.events.length) {
      const [kind, a] = w.events[i++];
      if (kind === 'start') step('boxStart', route, { i: a[0], n: a[1] });
      else step('box', route, { k: a[0], n: a[1], els: a[2], i: a[3] });
      await sleep(55);
    }
    if (end && i >= w.events.length) return w.sights;
    await sleep(150);
  }
}
// Whether a ride between two stations can be planned, and how: 'train' (the timetable has one), 'map' (the map's
// tracks), or the reason it cannot ('noconn', 'noroute', 'nostation', 'window', 'timetable', 'error'): 'window' is a
// date the timetable does not cover, 'timetable' a timetable server that did not answer. Asks the same sources as
// planLeg but spends no quota and fetches no sights. Used by the line check of the test builds.
export async function canPlan(from, to, when) {
  try {
    if ((await seek(from, to, when)).length) return 'train';
  } catch (e) {
    if (e.message === 'window' || e.message === 'timetable') return e.message;
  }
  if (!(from.station && to.station) || fastDist([from.lat, from.lon], [to.lat, to.lon]) > 250000) return 'noconn';
  try {
    await mapTrack(from, to);
    return 'map';
  } catch (e) {
    return ['noroute', 'nostation'].includes(e.message) ? e.message : 'error';
  }
}
// A planned leg: the train (Transitous) or the map's tracks, then sights from Wikidata. Rivers, vineyards,
// tunnels and bridges come later from the map servers, in the background (see enrichLeg).
export async function planLeg(from, to, ctx, step = () => {}) {
  if (
    Math.hypot((from.lat - to.lat) * 111320, (from.lon - to.lon) * 111320 * Math.cos((from.lat * Math.PI) / 180)) < 300
  )
    throw new Error('noroute'); // the same place: no ride (the app checks this before; a last guard)
  if (!allow(ctx.pre ? 'pre' : 'plan')) throw quota(ctx.pre ? 'pre' : 'plan'); // at most 8 legs an hour, 24 a day
  step('track');
  let list = [],
    route,
    rails = [],
    pts = null;
  const w = warmed(from, to, ctx.when || new Date());
  try {
    list = (await (w ? w.trains : seek(from, to, ctx.when || new Date(), !!ctx.part))).map(t => ({ ...t, geo: t.geo }));
  } catch (e) {
    if (e.message === 'window' || e.message === 'timetable') throw e;
    list = [];
  }
  if (list.length) {
    pts = trainPts(list[0]);
    route = pointsToRoute(pts);
  } else if (!(from.station && to.station) && fastDist([from.lat, from.lon], [to.lat, to.lon]) < 10000)
    throw new Error(ctx.part ? 'noroute' : 'short'); // a bus stop or place less than 10 km away and no connection: a city trip, not a ride for Kuck (as one part of a longer trip: simply no connection)
  // The timetable answered and has nothing. The tracks on the map are only a way out for a line between two railway
  // stations that the timetable does not know, and only over a distance the map servers can deliver (250 km).
  else if (!(from.station && to.station) || fastDist([from.lat, from.lon], [to.lat, to.lon]) > 250000)
    throw new Error('noconn');
  else {
    // no timetable data: use the map's tracks
    ({ route, rails } = await mapTrack(from, to, ctx.rails));
  }
  step('sights', route, { train: list[0] || null });
  ctx = {
    ...ctx,
    demP: ctx.dem.ensure(route, 8000, ctx.onTile).catch(() => null),
    coverP: ctx.cover ? ctx.cover.ensure(route).catch(() => null) : null,
  }; // terrain loads while sights are searched
  let base = null,
    scanned = boxes(route),
    mem = null;
  // The same stretch was planned before (ctx.mem, kept on the phone): its sights are reused and only the parts of this
  // track outside the searched area are asked for. Rivers, tunnels and bridges too, when the track is the same.
  if (ctx.mem?.raw?.length) {
    const was = { raw: ctx.mem.raw.filter(e => !e.extra), scanned: ctx.mem.scanned },
      none = !gaps(was.scanned, route).length;
    const f = await fill(was, route, ctx, step);
    if (!f.gapKm) {
      base = f.raw;
      scanned = f.scanned;
      step('box', route, { k: 1, n: 1, els: base, i: -1 });
      if (none && !!ctx.mem.roads === !!list[0]?.bus) mem = ctx.mem;
    }
  }
  if (!base && w && pts) base = await replay(w, route, step);
  if (!base)
    try {
      base = await wikidataSights(
        route,
        ctx.lang || 'en',
        ctx.prefs.cats,
        (k, n, els, i) => step('box', route, { k, n, els, i }),
        (i, n) => step('boxStart', route, { i, n }),
      );
    } catch {
      /* try the map instead */
    }
  if (!base) base = slim((await overpass(buildQuery(route, ctx.prefs), 60000, 1, 60000)).elements); // Wikidata failed: the map is the only source left
  step('terrain', route);
  const tr = list[0] || null;
  const leg = {
    from,
    to,
    ...(await namedFinish(route, base, tr, { ...ctx, step: k => step(k, route) })),
    raw: base,
    rails,
    flags: [],
    trains: list.slice(0, 8),
    ti: 0,
    modes: from.bus || to.bus || list.some(t => t.bus) ? 'all' : 'rail',
    ...(ctx.part ? { part: 1 } : {}),
    extras: 'pending',
    scanned,
    offAsk: mem ? ctx.mem.offAsk || offOf(ctx.prefs) : offOf(ctx.prefs),
  };
  if (!mem) return leg;
  // A remembered stretch not yet checked for houses is shown at once; the check follows in the background (needsHide).
  const out = await withExtras(
    leg,
    mem.raw.filter(e => e.extra),
    ctx,
    mem.flags || [],
  );
  return mem.housed >= HOUSED ? hidden(out, ctx, mem) : out;
}
// Background step: rivers alongside, vineyards, tunnels and bridges from the map servers. One short try over the
// Overpass servers (14 s at most); when they have not answered after HEDGE, QLever's OpenStreetMap copy is asked as
// well and the first answer counts (waiting out the 14 s first cost up to a minute a leg when Overpass was busy).
// The caller retries later with growing pauses, as the servers ask.
const HEDGE = 5000;
export async function enrichLeg(leg, ctx) {
  const tr = leg.trains?.[leg.ti || 0],
    pts = tr ? trainPts(tr) : null;
  const o = { extras: true, rails: !!pts && tr.rail !== false, roads: !!(tr?.bus || tr?.tram) }; // trams mostly run in the street: road tunnels and bridges too
  const extra = slim(
    await hedge(
      overpass(buildQuery(leg.route, ctx.prefs, o), 12000, 1, 14000).then(r => r.elements),
      over => osmExtras(leg.route, ctx.prefs, { ...o, stop: over }),
      ctx.hedge ?? HEDGE,
    ),
  );
  const isFlag = e =>
    /^(rail|narrow_gauge|preserved)$/.test(e.tags?.railway) ||
    (e.tags?.highway && e.type === 'way') ||
    e.tags?.wall === 'noise_barrier' ||
    e.tags?.barrier === 'noise_barrier';
  const out = await withExtras(
    leg,
    extra.filter(e => !isFlag(e)),
    ctx,
    compactRails(extra.filter(isFlag)),
  );
  out.offX = offOf(ctx.prefs);
  return ctx.noHide ? out : hidden(out, ctx); // noHide: the caller runs the houses check for the whole trip at once
}
// The sights chosen again after a change of the settings (categories, how many, variety, towns), from the places the
// leg already has: no request. Only a category switched on that was off when the places were asked for needs one
// Wikidata search along the track for it (and, for rivers, lakes, vineyards and wind farms, the background step again).
// Throws when that search fails, or when the terrain is not on the phone: the leg is then kept as it is.
export async function rechoose(leg, ctx) {
  const off = offOf(ctx.prefs),
    add = (leg.offAsk || []).filter(k => !off.includes(k)),
    tr = leg.trains?.[leg.ti || 0];
  let raw = leg.raw;
  if (add.length) {
    const only = Object.fromEntries(CAT_KEYS.map(k => [k, add.includes(k) ? 0 : 2])),
      more = await wikidataSights(leg.route, ctx.lang || 'en', only),
      have = new Set(raw.map(e => e.type + e.id));
    raw = [...raw, ...more.filter(e => !have.has(e.type + e.id))];
  }
  const res = await namedFinish(leg.route, raw, tr, ctx);
  if (leg.terrain && !res.terrain) throw new Error('terrain');
  const out = { ...leg, ...res, raw, offAsk: (leg.offAsk || []).filter(k => off.includes(k)) };
  if (leg.extras === 'done' && (leg.offX || []).some(k => X_CATS.includes(k) && !off.includes(k)))
    out.extras = 'pending';
  // a sight chosen now that was not before has not had the houses check (remembered buildings answer most of it)
  if (res.sights.some(x => !leg.sights?.some(o => o.id === x.id))) {
    out.housed = 0;
    out.hideTries = 0;
  }
  return out;
}
// The two checks on the chosen sights that need extra data (buildings, land cover beyond the track), each once per
// stretch: a remembered stretch that had one is not checked again.
const HOUSE_WAIT = 20000; // ms per map server for the buildings (12 s was too short: an answer measured at 13 s was thrown away)
const HOUSED = 3; // the houses check's version: stretches checked by an older one (1: to 1.5 km only, 2: unmapped buildings 5 m) are checked again
const HIDE_TRIES = 4;
const NEAR_ONLY = true; // far from the track only buildings with a mapped height are asked for (see houseQuery)
const AHEAD = 2; // the first buildings request also covers the replacements this many rounds ahead (see houses)
const AREA_MAX = 30; // km2 of sight-line fans in one buildings request
// Has this leg still to be checked for sights behind houses? (The buildings request can fail while everything else
// worked; then the check is tried again later, HIDE_TRIES times in all.)
export const needsHide = leg =>
  leg.extras === 'done' && !!leg.terrain && !(leg.housed >= HOUSED) && !(leg.hideTries >= HIDE_TRIES);
export async function hideLeg(leg, ctx) {
  const out = await hidden(leg, ctx);
  return out.housed >= HOUSED ? out : { ...out, hideTries: (leg.hideTries || 0) + 1 };
}
// the houses check could not be asked for this leg (the trip's shared request failed): one try is counted
export const hideMissed = leg => ({ ...leg, hideTries: (leg.hideTries || 0) + 1 });
async function hidden(leg, ctx, mem) {
  leg = mem?.housed >= HOUSED ? { ...leg, housed: HOUSED } : await houses(leg, ctx);
  return !(ctx.treeLines ?? TREE_LINES) || mem?.treed ? leg : trees(leg, ctx);
}
// Chosen sights behind woods on the sight line are replaced (see cover.js); at most two rounds. Like the houses check:
// the verdict is kept on the place (_tre), and so is the clear part of a stretch (_clr, for this track).
export async function trees(leg, ctx) {
  const ele = ctx.dem?.ele,
    cover = ctx.cover;
  if (!ele || !cover) return leg;
  const done = new Set();
  let net = 0;
  try {
    for (let round = 0; round < 2; round++) {
      const cands = treeCands(leg, done);
      if (!cands.length) break;
      net += await cover.ensureLines(leg.route, cands);
      const gone = new Set(),
        part = new Map(),
        st = leg.route.step,
        rk = routeKey(leg.route);
      for (const c of cands) {
        done.add(c.x.id);
        const run = treeRun(leg.route, c, cover, ele, c.x.fx?.h || +c.x.tags?.height || CATS[c.x.cat]?.h || 12);
        if (!run) gone.add(c.x.id);
        else if (run.i0 > c.i0 || run.i1 < c.i1) part.set(c.x.id, [run.i0 * st, run.i1 * st, rk]);
      }
      if (!gone.size && !part.size) break;
      for (const e of leg.raw) {
        const id = e.type[0] + e.id;
        if (gone.has(id)) e.tags = { ...e.tags, _tre: 1 };
        else if (part.has(id)) e.tags = { ...e.tags, _clr: part.get(id) };
      }
      const tr = leg.trains?.[leg.ti || 0];
      leg = { ...leg, ...(await finish(leg.route, withStops(leg.raw, tr), ctx)) };
    }
    leg = { ...leg, treed: 1, treeNet: net };
  } catch {
    /* no land cover there: as before */
  }
  return leg;
}
// Chosen sights that houses hide are replaced (see houses.js); at most three rounds, since a replacement can be hidden
// too. The verdict is kept on the place (_blk), and so is the clear part of a stretch that houses hide only partly
// (_clr, for this track).
// Requests: the first one also covers the sights that would move up if all the chosen ones were hidden, two rounds
// ahead (worked out first, without the net), so the later rounds need none. Measured on 22 real routes, same sights
// chosen each way: 43 requests and 58.5 MB before (no looking ahead, whole fans, outlines with point numbers), 24 and
// 39.8 MB now. (Skipping sights with no built-up ground in front, by the land-cover map, freed 2 of 197: not built.)
// A trip of several legs asks once for all of them (tripHouses fills ctx.bld, which the legs then share).
const fanKey = (leg, c) => routeKey(leg.route) + ':' + c.x.id;
// What earlier checks left on the phone (bstore.js) is used first: a verdict, or the stored outlines. The app hands the
// store in once (useHouseStore); ctx.bstore overrides it (null: none).
let HS = null;
export const useHouseStore = s => (HS = s);
const storeOf = ctx => (ctx.bstore === undefined ? HS : ctx.bstore);
const newPool = () => ({ B: [], fans: new Map(), know: new Map(), got: new Set(), asked: 0 });
const isCov = (pool, leg, c) => {
  const k = fanKey(leg, c),
    f = pool.fans.get(k);
  return pool.know.has(k) || (!!f && f[0] <= c.i0 && f[1] >= c.i1);
};
const recall = async (pool, leg, cands, bs) => {
  const todo = bs ? cands.filter(c => !isCov(pool, leg, c)) : [];
  if (!todo.length) return;
  (await bs.recall(leg.route, todo)).forEach((r, i) => {
    const c = todo[i],
      k = fanKey(leg, c);
    if (r.verdict) pool.know.set(k, r.verdict);
    else if (r.B) {
      if (!pool.got.has(r.B)) pool.B = pool.B.concat(r.B);
      pool.got.add(r.B);
      pool.fans.set(k, [c.i0, c.i1]);
    }
  });
};
// The area a request covers is limited (AREA_MAX): a server gives up on a query that takes it over 20 s, as measured
// on a 1,061 km leg with 100 sights to judge (174 km2 in one request). Larger jobs go out in several requests.
const fanKm2 = (l, c) => ((c.i1 - c.i0) * l.route.step * c.x.dmin) / 2e6;
const askHouses = async (pool, parts, ctx, ele) => {
  const near = (ctx.houseNear ?? NEAR_ONLY) ? ele : null,
    max = ctx.houseArea ?? areaMax(AREA_MAX), // what the servers took before (learn.js)
    bs = storeOf(ctx),
    jobs = [[]];
  let sum = 0;
  for (const [l, cs] of parts)
    for (const c of cs) {
      const a = fanKm2(l, c);
      if (sum + a > max && jobs.at(-1).length) {
        jobs.push([]);
        sum = 0;
      }
      sum += a;
      const job = jobs.at(-1),
        mine = job.find(x => x[0] === l) || job[job.push([l, []]) - 1];
      mine[1].push(c);
    }
  // A job the servers give up on (too much for their 20 s) is cut in two and asked again, down to single sights.
  const send = async job => {
    const n = job.reduce((a, [, cs]) => a + cs.length, 0);
    if (!n) return;
    const km2 = job.reduce((a, [l, cs]) => a + cs.reduce((b, c) => b + fanKm2(l, c), 0), 0);
    try {
      const q = houseQueryOf(job.map(([l, cs]) => housePolys(l, cs, near))),
        got = houseList((await overpass(q, HOUSE_WAIT, 1, 3 * HOUSE_WAIT)).elements);
      pool.B = pool.B.concat(got);
      if (ctx.houseArea == null) areaNote(km2, true, AREA_MAX);
      await bs?.add(
        job.flatMap(([l, cs]) => cs.map(c => ({ route: l.route, c }))),
        got,
      );
    } catch (e) {
      if (e?.cause?.remark && ctx.houseArea == null) areaNote(km2, false, AREA_MAX);
      if (!e?.cause?.remark || n < 2) throw e;
      const flat = job.flatMap(([l, cs]) => cs.map(c => [l, c])),
        half = part => {
          const out = [];
          for (const [l, c] of part) (out.find(x => x[0] === l) || out[out.push([l, []]) - 1])[1].push(c);
          return out;
        };
      await send(half(flat.slice(0, n >> 1)));
      await send(half(flat.slice(n >> 1)));
      return;
    }
    for (const [l, cs] of job) for (const c of cs) pool.fans.set(fanKey(l, c), [c.i0, c.i1]);
    pool.asked++;
  };
  for (const job of jobs) await send(job);
};
// the chosen sights to judge, and those that would move up if they were all hidden (lv rounds ahead), without the net
async function houseWants(leg, cands, lv, ctx, ele) {
  const tr = leg.trains?.[leg.ti || 0],
    hid = new Set();
  let sim = leg,
    out = cands;
  for (let k = 0; k < lv; k++) {
    const cs = houseCands(sim, ele).filter(c => !hid.has(c.x.id));
    if (!cs.length) break;
    for (const c of cs) hid.add(c.x.id);
    const raw = sim.raw.map(e => (hid.has(e.type[0] + e.id) ? { ...e, tags: { ...e.tags, _blk: 1 } } : e));
    sim = { ...sim, raw, ...(await finish(sim.route, withStops(raw, tr), ctx)) };
    out = out.concat(houseCands(sim, ele).filter(c => !hid.has(c.x.id) && !out.some(m => m.x.id === c.x.id)));
  }
  return out;
}
// One buildings request for all the legs of a trip that still need the check: returns what houses() then uses
// (ctx.bld), or null when fewer than two legs have a sight to judge. Throws when the map servers do not answer.
export async function tripHouses(legs, ctx) {
  const ele = ctx.dem?.ele;
  if (!ele) return null;
  const parts = [],
    pool = newPool(),
    bs = storeOf(ctx),
    lv = Math.min(2, +(ctx.houseAhead ?? AHEAD));
  let n = 0;
  for (const leg of legs) {
    const cands = houseCands(leg, ele);
    if (!cands.length) continue;
    n++;
    await recall(pool, leg, cands, bs);
    if (!cands.some(c => !isCov(pool, leg, c))) continue; // all known from before
    const want = await houseWants(leg, cands, lv, ctx, ele);
    await recall(pool, leg, want, bs);
    parts.push([leg, want.filter(c => !isCov(pool, leg, c))]);
  }
  if (n < 2) return null;
  if (parts.length > 1) await askHouses(pool, parts, ctx, ele); // a single leg left over asks for itself
  return pool;
}
export async function houses(leg, ctx) {
  const ele = ctx.dem?.ele;
  if (!ele) return leg;
  const tr = leg.trains?.[leg.ti || 0],
    pool = ctx.bld || newPool(),
    bs = storeOf(ctx),
    was = pool.asked;
  const done = new Set();
  try {
    for (let round = 0; round < 3; round++) {
      const cands = houseCands(leg, ele).filter(c => !done.has(c.x.id));
      if (!cands.length) break;
      await recall(pool, leg, cands, bs);
      const miss = cands.filter(c => !isCov(pool, leg, c));
      if (miss.length) {
        const lv = pool.asked ? 0 : Math.min(2 - round, +(ctx.houseAhead ?? AHEAD));
        let want = lv > 0 ? await houseWants(leg, miss, lv, ctx, ele) : miss;
        await recall(pool, leg, want, bs);
        want = want.filter(c => !isCov(pool, leg, c));
        await askHouses(pool, [[leg, want]], ctx, ele);
      }
      const gone = new Set(),
        part = new Map(),
        st = leg.route.step,
        rk = routeKey(leg.route);
      for (const c of cands) {
        done.add(c.x.id);
        const v = pool.know.get(fanKey(leg, c)); // known from an earlier check of this sight from this track
        let run;
        if (v) run = v === 'clear' ? { i0: c.i0, i1: c.i1 } : null;
        else {
          const m = clearMask(leg.route, c, pool.B, ele);
          bs?.learn(leg.route, c, m);
          run = longRun(m, c.i0);
        }
        if (!run) gone.add(c.x.id);
        else if (run.i0 > c.i0 || run.i1 < c.i1) part.set(c.x.id, [run.i0 * st, run.i1 * st, rk]);
      }
      if (!gone.size && !part.size) break;
      for (const e of leg.raw) {
        const id = e.type[0] + e.id;
        if (gone.has(id))
          e.tags = { ...e.tags, _blk: rk }; // hidden from this track; another bus or train judges it again
        else if (part.has(id)) e.tags = { ...e.tags, _clr: part.get(id) };
      }
      leg = { ...leg, ...(await finish(leg.route, withStops(leg.raw, tr), ctx)) };
    }
    leg = { ...leg, housed: HOUSED, houseAsked: pool.asked - was }; // checked: a remembered copy of this stretch need not be checked again
  } catch {
    /* no building data: as before */
  }
  await bs?.flush().catch(() => {});
  return leg;
}
// rivers, lakes and vineyards (extra) and the tracks and roads that mark tunnels, bridges and walls (flags) join the leg
async function withExtras(leg, extra, ctx, flags) {
  const tr = leg.trains?.[leg.ti || 0],
    pts = tr ? trainPts(tr) : null;
  const raw = [...leg.raw.filter(e => !e.extra), ...extra.map(e => ({ ...e, extra: 1 }))];
  const route = pts && flags.length ? pointsToRoute(pts, flags) : markWalls(leg.route, flags);
  return { ...leg, ...(await finish(route, withStops(raw, tr), ctx)), raw, flags, extras: 'done', roads: !!tr?.bus };
}
// The leg before changed its train: trains for this leg from the new time (one request), the first one taken.
export async function retimeLeg(leg, when, ctx, step) {
  const near = (p, q) => (p[0] - q.lat) ** 2 + ((p[1] - q.lon) * Math.cos((q.lat * Math.PI) / 180)) ** 2;
  const list = (await findTrains(leg.from, leg.to, when, modesOf(leg), !!leg.part)).filter(t => {
    const p = trainPts(t)[0];
    return near(p, leg.from) < near(p, leg.to);
  }); // right direction only
  if (!list.length) return null;
  if (leg.ti === -1) return { ...leg, trains: list.slice(0, 8), mdep: list[0].dep }; // map track chosen: keep it, update the time
  return useTrain({ ...leg, scanned: scannedOf(leg), trains: list.slice(0, 8) }, 0, ctx, step);
}
// Switch to another train of the list: new track; sights along it that are not stored yet are searched.
// If this train runs on another line, the stretches outside the searched area are searched first.
export async function useTrain(leg, i, ctx, step, later = false) {
  const tr = leg.trains[i],
    route = pointsToRoute(trainPts(tr), leg.flags || []),
    f = await fill(leg, route, ctx, step, later);
  const res =
    f.raw !== leg.raw ? await namedFinish(route, f.raw, tr, ctx) : await finish(route, withStops(f.raw, tr), ctx);
  const moved = routeKey(route) !== routeKey(leg.route); // another line: the houses check is done again for this track
  return {
    ...leg,
    ...res,
    ...f,
    ti: i,
    offAsk: [...new Set([...(leg.offAsk || []), ...(f.raw !== leg.raw ? offOf(ctx.prefs) : [])])],
    ...(moved ? { housed: 0, hideTries: 0 } : {}),
    ...(tr.bus && !leg.roads ? { extras: 'pending' } : {}), // a bus: road tunnels and bridges are fetched after
  };
}
// Trains only, buses and coaches only, or both (one request). The first connection found is taken.
export async function switchModes(leg, modes, ctx) {
  const cur = leg.trains?.[leg.ti || 0],
    when = new Date(cur ? Date.parse(cur.dep) - 60000 : leg.mdep ? Date.parse(leg.mdep) : Date.now());
  const list = await findTrains(leg.from, leg.to, when > Date.now() - 36e5 ? when : new Date(), modes, !!leg.part);
  if (!list.length) throw new Error('none');
  return useTrain({ ...leg, scanned: scannedOf(leg), trains: list.slice(0, 8), modes }, 0, ctx, null, true);
}
// More trains after the last one in the list (one request).
export async function laterTrains(leg) {
  const last = leg.trains.at(-1),
    more = await findTrains(leg.from, leg.to, new Date(new Date(last.dep).getTime() + 60000), modesOf(leg), !!leg.part);
  return keep(
    {
      ...leg,
      trains: [...leg.trains, ...more.filter(t => !leg.trains.some(o => o.dep === t.dep && o.label === t.label))],
    },
    'front',
  );
}
// Trains from a time the traveller typed (one request): they replace the list; the chosen train stays in it.
export async function trainsAt(leg, when) {
  const list = await findTrains(leg.from, leg.to, when, modesOf(leg), !!leg.part),
    cur = leg.ti === -1 ? null : leg.trains[leg.ti || 0];
  if (!list.length) return leg;
  const all = [...list.filter(t => !cur || t.dep !== cur.dep || t.label !== cur.label), ...(cur ? [cur] : [])].sort(
    (a, b) => Date.parse(a.dep) - Date.parse(b.dep),
  );
  return { ...leg, trains: all, ti: cur ? all.indexOf(cur) : -1, jump: list[0].dep };
}
// At most 30 trains in the list: trains are dropped from the far end (away from the button pressed), skipping the chosen
// train, which always stays (it may then sit apart from the rest, still in time order).
const MAX_TRAINS = 30;
function keep(leg, cut) {
  let n = leg.trains.length - MAX_TRAINS;
  if (n <= 0) return leg;
  const ti = leg.ti ?? 0,
    drop = new Set(),
    order = [...leg.trains.keys()];
  if (cut !== 'front') order.reverse();
  for (const i of order) {
    if (!n) break;
    if (i !== ti) {
      drop.add(i);
      n--;
    }
  }
  return {
    ...leg,
    trains: leg.trains.filter((_, i) => !drop.has(i)),
    ti: ti === -1 ? -1 : ti - [...drop].filter(i => i < ti).length,
  };
}
// Earlier trains, asked as "arrive by" the first one listed, so the list continues without a gap.
export async function earlierTrains(leg) {
  const first = leg.trains[0],
    by = new Date(Math.max(Date.parse(first.arr || first.dep), Date.parse(first.dep) + 60000) - 60000);
  const more = (await findTrains(leg.from, leg.to, by, modesOf(leg), !!leg.part, true))
    .filter(
      t => Date.parse(t.dep) < Date.parse(first.dep) && !leg.trains.some(o => o.dep === t.dep && o.label === t.label),
    )
    .sort((a, b) => Date.parse(a.dep) - Date.parse(b.dep))
    .slice(-6);
  return keep(
    { ...leg, trains: [...more, ...leg.trains], ti: leg.ti === -1 ? -1 : (leg.ti || 0) + more.length },
    'back',
  );
}
// The train left the planned track: route again from here, on the stored tracks or (online) with the next train from here.
export async function reroute(leg, pos, ctx) {
  if (leg.rails?.length) {
    const g = buildGraph(leg.rails),
      a = nearestNode(g, pos, 600, true),
      b = nearestNode(g, [leg.to.lat, leg.to.lon]);
    const path = a >= 0 && b >= 0 && shortest(g, a, b);
    if (path && path.length >= 3)
      return {
        ...leg,
        ...(await finish(
          markWalls(pathToRoute(g, path), leg.flags || []),
          withStops(leg.raw, leg.trains?.[leg.ti]),
          ctx,
        )),
      };
  }
  const list = await findTrains({ lat: pos[0], lon: pos[1] }, leg.to, new Date(), modesOf(leg), !!leg.part).catch(
    () => [],
  ); // online: the next train from here
  if (!list.length) return null;
  // the new way (a bus on other streets, a train on another line) may run outside the strip searched at planning:
  // the sights there are looked up now (one request per stretch outside it), and their names with them
  const tr = list[0],
    route = pointsToRoute(trainPts(tr), leg.flags || []),
    f = await fill(leg, route, ctx);
  const res =
    f.raw !== leg.raw ? await namedFinish(route, f.raw, tr, ctx) : await finish(route, withStops(leg.raw, tr), ctx);
  return { ...leg, ...res, raw: f.raw, scanned: f.scanned };
}
// Live mode: no destination. Fetch the rails ahead, follow the track ~25 km, then look for sights along it.
export async function liveLeg(pos, heading, ctx) {
  if (!allow('live')) throw quota('live');
  const ways = compactRails((await overpass(railQueryAround(dest(pos, heading, 11000), 16000))).elements);
  const g = buildGraph(ways),
    start = nearestNode(g, pos, 500, true);
  if (start < 0) throw new Error('notrack');
  const path = walkAhead(g, start, heading, 26000);
  if (path.length < 5) throw new Error('notrack');
  const route = pathToRoute(g, path);
  let raw = await wikidataSights(route, ctx.lang || 'en', ctx.prefs.cats).catch(() => null);
  if (!raw) raw = (await overpass(buildQuery(route, ctx.prefs), 40000, 1)).elements;
  return {
    from: { name: '' },
    to: { name: '' },
    ...(await namedFinish(route, raw, null, ctx)),
    raw: [],
    rails: [],
    live: true,
  };
}
// The same trip the other way round: no request needed, the stored network and sights are reused
// and every side, window and seat advice is worked out again for the new direction.
export async function reverseLeg(leg, ctx, when) {
  const flip = { ...leg, from: leg.to, to: leg.from, trains: [], ti: 0, mdep: null, scanned: scannedOf(leg), gapKm: 0 };
  if (when && allow('more')) {
    const r = await retimeLeg(flip, when, ctx).catch(() => null);
    if (r) return r;
  } // trains in the new direction
  return { ...flip, ...(await finish(reverseRoute(leg.route), leg.raw, ctx)), mdep: when ? when.toISOString() : null }; // offline / no train: the same track backwards
}
// The stored track backwards, with its tunnels, bridges, cuttings and noise walls (a wall on the left is now on the right).
function reverseRoute(r) {
  const rev = a => a && [...a].reverse();
  return {
    ...r,
    lat: rev(r.lat),
    lon: rev(r.lon),
    head: rev(r.head).map(h => (h + 180) % 360),
    tun: rev(r.tun),
    br: rev(r.br),
    bn: rev(r.bn),
    cu: rev(r.cu),
    wl: rev(r.wr),
    wr: rev(r.wl),
    ...(r.sl ? { sl: rev(r.sr), sr: rev(r.sl) } : {}),
  };
}
