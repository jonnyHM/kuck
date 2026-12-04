// All network access goes through here. Every call is to a public open-data service; there is no server of our own.
import { serverOrder, serverNote } from './learn.js';
import { APP, CONTACT, REFERER, OVERPASS, PHOTON, NOMINATIM, TRANSITOUS, WDQS } from './config.js';
// Wikimedia's preferred form: name/version (contact information); a contact it cannot find puts the app in its lowest rate tier
const UA = CONTACT ? APP.replace('(', `(${CONTACT}; `) : APP;
export const native = () => !!globalThis.Capacitor?.isNativePlatform?.();
export let requests = 0; // counted so the app can show how many requests a plan cost

export let status = { host: '', since: 0, last: '' }; // what the app is waiting for right now (shown while planning)
// How long a busy server asks to be left alone (Retry-After), at most 2 min; pauses are randomised ±25 % so phones do
// not return together.
export function retryAfter(h) {
  const v =
    h &&
    (typeof h.get === 'function'
      ? h.get('retry-after')
      : Object.entries(h).find(([k]) => k.toLowerCase() === 'retry-after')?.[1]);
  if (v == null || v === '') return null;
  const s = /^\d+$/.test(String(v).trim()) ? +v : (Date.parse(v) - Date.now()) / 1000;
  return Number.isFinite(s) ? Math.max(0, Math.min(120, s)) : null;
}
// Two sources for the same answer: `backup(over)` is started when `main` has not answered after `after` ms, or at once
// when it fails; the first answer counts. Throws only when both fail. over() tells the backup that the answer is in,
// so it sends nothing more.
export function hedge(main, backup, after) {
  return new Promise((res, rej) => {
    let done = false,
      fails = 0,
      begun = false;
    const win = v => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      res(v);
    };
    const lose = e => {
      if (++fails === 2 && !done) {
        done = true;
        rej(e);
      }
    };
    const begin = () => {
      if (begun || done) return;
      begun = true;
      clearTimeout(timer);
      Promise.resolve()
        .then(() => backup(() => done))
        .then(win, lose);
    };
    const timer = setTimeout(begin, after);
    main.then(win, e => {
      lose(e);
      begin();
    });
  });
}
export const jitter = ms => Math.round(ms * (0.75 + Math.random() * 0.5));
// a pause before trying again: what the server asked for if it said (plus up to 1 s at random), else `ms` spread ±25 %
export const backoff = (e, ms) =>
  new Promise(r => setTimeout(r, e?.retryAfter != null ? e.retryAfter * 1000 + Math.random() * 1000 : jitter(ms)));
export async function http(url, form, timeout = 30000) {
  requests++;
  status = { host: new URL(url).host, since: Date.now(), last: status.last };
  const H = globalThis.Capacitor?.Plugins?.CapacitorHttp;
  try {
    if (native() && H) {
      // native HTTP lets us send a proper User-Agent, which browsers do not allow
      const call = H.request({
        url,
        method: form ? 'POST' : 'GET',
        data: form,
        connectTimeout: Math.min(15000, timeout),
        readTimeout: timeout,
        headers: {
          'User-Agent': UA,
          Referer: REFERER,
          Accept: '*/*',
          ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        },
      });
      const r = await Promise.race([
        call,
        new Promise((_, rej) =>
          setTimeout(() => rej(new Error('timeout')), timeout + (timeout < 15000 ? 1000 : 16000)),
        ),
      ]);
      if (r.status >= 400)
        throw Object.assign(new Error('HTTP ' + r.status), {
          status: r.status,
          retryAfter: retryAfter(r.headers),
          body: typeof r.data === 'string' ? r.data : JSON.stringify(r.data || ''),
        }); // the answer's text says why (read by the caller where it matters)
      return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    }
    const ac = new AbortController(),
      tm = setTimeout(() => ac.abort(), timeout);
    try {
      const r = await fetch(url, {
        signal: ac.signal,
        ...(form
          ? {
              method: 'POST',
              body: new URLSearchParams(form),
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            }
          : {}),
      });
      if (!r.ok)
        throw Object.assign(new Error('HTTP ' + r.status), {
          status: r.status,
          retryAfter: retryAfter(r.headers),
          body: await r.text().catch(() => ''),
        });
      return await r.json();
    } finally {
      clearTimeout(tm);
    }
  } catch (e) {
    status.last = `${status.host.replace('overpass-api.de', 'main').replace('overpass.private.coffee', 'coffee').replace('overpass.osm.jp', 'jp').replace('maps.mail.ru', 'mail').replace('api.transitous.org', 'transitous').replace('query.wikidata.org', 'wikidata')}: ${e.name === 'AbortError' ? 'timeout' : (e.message || e).toString().slice(0, 40)}`;
    throw e;
  } finally {
    status.since = 0;
  }
}
// Trains and buses between two places (Transitous), each with its track and stops. Trams and city buses only as part of
// a trip of 15 km or more.
const MODES = { rail: 'RAIL,TRAM', bus: 'BUS,COACH', all: 'RAIL,BUS,COACH,TRAM' },
  LONG_M = 15000;
const isBus = l => l.mode === 'BUS' || l.mode === 'COACH';
function legM(l) {
  // length of one leg along its stops, in metres
  const st = [l.from, ...(l.intermediateStops || []), l.to].filter(p => p?.lat != null);
  let d = 0;
  for (let i = 1; i < st.length; i++)
    d += Math.hypot(
      (st[i].lat - st[i - 1].lat) * 111320,
      (st[i].lon - st[i - 1].lon) * 111320 * Math.cos((st[i].lat * Math.PI) / 180),
    );
  return d;
}
function cityBus(l) {
  if (l.mode !== 'BUS') return false;
  const d = legM(l),
    n = [l.from, ...(l.intermediateStops || []), l.to].filter(p => p?.lat != null).length;
  return d < 8000 && d / Math.max(1, n - 1) < 1000;
}
// Kuck is for regional and long-distance rides. A connection by bus alone counts only from 10 km of bus travel on
// (a regional line used for a few stops inside a town is a city trip all the same).
const shortBus = legs => legs.every(isBus) && legs.reduce((a, l) => a + legM(l), 0) < 10000;
export const townLeg = l => l.mode === 'TRAM' || cityBus(l);
// Whether a connection (its legs without the walks) is one for Kuck. part: one part of a longer trip with stops in between,
// where short hops are kept and the rules are applied to the whole trip by the caller (see the planning).
export function keepConn(legs, part) {
  if (!legs.length) return false;
  if (part) return true;
  if (legs.every(townLeg) || shortBus(legs)) return false;
  return !legs.some(townLeg) || legs.reduce((a, l) => a + legM(l), 0) >= LONG_M;
}
// part: this is one part of a longer trip with stops in between; then short bus hops are kept here and the 10 km rule is
// applied to the whole trip by the caller.
export async function trains(from, to, when, modes = 'rail', part = false, arriveBy = false) {
  const qs = new URLSearchParams({
    fromPlace: `${from.lat},${from.lon}`,
    toPlace: `${to.lat},${to.lon}`,
    time: when.toISOString(),
    transitModes: MODES[modes] || MODES.rail,
    maxTransfers: '3',
    ...(arriveBy ? { arriveBy: 'true' } : {}),
  });
  // A date the timetable does not cover (it reaches about a year ahead) is its own kind of answer: "window", with the
  // last day covered, so the app can say so at once instead of looking for tracks on the map for a minute.
  const r = await http(`${TRANSITOUS}?${qs}`, null, 30000).catch(e => {
    const m = /outside of loaded timetable window \[(\d{4}-\d\d-\d\d)[^,]*, (\d{4}-\d\d-\d\d)/.exec(e.body || '');
    if (m) throw Object.assign(new Error('window'), { from: m[1], until: m[2] });
    throw e.message === 'quota' ? e : new Error('timetable'); // the timetable itself did not answer (busy, down, no connection): not the same as "no train found"
  });
  return (r.itineraries || [])
    .map(it => {
      const legs = it.legs.filter(l => l.mode !== 'WALK' && l.legGeometry?.points);
      if (!keepConn(legs, part)) return null;
      const stops = [];
      for (const l of legs)
        for (const st of [l.from, ...(l.intermediateStops || []), l.to])
          if (st?.name && !stops.some(x => x.name === st.name))
            stops.push({ name: st.name, lat: st.lat, lon: st.lon, t: st.departure || st.arrival || null });
      // changes between two trains: where, arrival and departure, both platforms when the timetable has them, the next train
      const chg = legs.slice(1).map((b, k) => {
        const a = legs[k];
        return {
          name: b.from.name,
          lat: b.from.lat,
          lon: b.from.lon,
          arr: a.to.arrival || a.endTime,
          dep: b.from.departure || b.startTime,
          tin: a.to.track || a.to.scheduledTrack || '',
          tout: b.from.track || b.from.scheduledTrack || '',
          next: b.displayName || b.routeShortName || '',
          dir: b.headsign || b.to?.name || '',
          bus: isBus(b),
          bin: isBus(a),
        };
      });
      return {
        label: legs.map(l => l.displayName || l.routeShortName || l.mode).join(' → '),
        dep: legs[0].startTime,
        arr: legs.at(-1).endTime,
        transfers: legs.length - 1,
        chg,
        dir: legs[0].headsign || '',
        plat: legs[0].from.track || legs[0].from.scheduledTrack || '',
        sched: legs[0].scheduledStartTime || legs[0].startTime,
        rt: !!legs[0].realTime,
        off: !!legs[0].cancelled,
        bus: legs.some(isBus),
        rail: legs.some(l => !isBus(l)),
        bus0: isBus(legs[0]),
        tram: legs.some(l => l.mode === 'TRAM'),
        town: legs.some(townLeg),
        km: Math.round(legs.reduce((a, l) => a + legM(l), 0)) / 1000,
        geo: legs.map(l => ({ poly: l.legGeometry.points, prec: l.legGeometry.precision || 6 })),
        stops,
      };
    })
    .filter(Boolean);
}
// Wikidata query service; a refused request (rate limit) is retried once after a short pause.
export async function sparql(q, timeout = 45000, retry = true) {
  const url = `${WDQS}?format=json&query=${encodeURIComponent(q)}`;
  try {
    return await http(url, null, timeout);
  } catch (e) {
    if (!retry) throw e;
    await backoff(e, 3000);
    return http(url, null, timeout);
  }
}
// Fair use: the public services are shared, so one phone may only do so much per hour and per day (about twice a busy
// day of 4 trips). The counters live on the phone; a limit reached shows a message and nothing is sent.
// pre: head starts · plan: planned legs · more: later timetable lookups and map gaps · search: station search
const LIMITS = { pre: [4, 12], plan: [4, 12], more: [15, 40], live: [20, 60], search: [60, 150] }; // [per hour, per day]
// When `kind` is allowed again (ms timestamp): the oldest counted request of the hour or of the day leaves the window.
export function nextAt(kind) {
  const now = Date.now(),
    [h, d] = LIMITS[kind];
  let log = [];
  try {
    log = JSON.parse(localStorage.getItem('q_' + kind) || '[]')
      .filter(t => now - t < 864e5)
      .sort((a, b) => a - b);
  } catch {
    return now;
  }
  const hour = log.filter(t => now - t < 36e5);
  return Math.max(
    now,
    log.length >= d ? log[log.length - d] + 864e5 : 0,
    hour.length >= h ? hour[hour.length - h] + 36e5 : 0,
  );
}
export const quota = kind => Object.assign(new Error('quota'), { at: nextAt(kind) });
export function allow(kind, spend = true) {
  const now = Date.now();
  let log = [];
  try {
    log = JSON.parse(localStorage.getItem('q_' + kind) || '[]').filter(t => now - t < 864e5);
  } catch {
    /* no storage */
  }
  const [h, d] = LIMITS[kind];
  if (log.filter(t => now - t < 36e5).length >= h || log.length >= d) return false;
  if (spend) {
    log.push(now);
    try {
      localStorage.setItem('q_' + kind, JSON.stringify(log));
    } catch {
      /* ignore */
    }
  }
  return true;
}
// Try the public Overpass servers in turn; if all fail, wait 5 s and go round once more. Short queries as GET, long
// ones as POST.
// A map server that did not answer is left out for DOWN_MS, so the next requests do not wait for it again. When all
// are marked, all are tried as before.
const DOWN_MS = 5 * 60000,
  down = new Map();
export const serversDown = () => OVERPASS.filter(ep => down.get(ep) > Date.now()).length;
export const forgetDown = () => down.clear();
export async function overpass(q, timeout = 60000, rounds = 2, budget = Infinity) {
  let err;
  errors = [];
  const t0 = Date.now(),
    errBag = [];
  for (let round = 0; round < rounds; round++) {
    // the servers by their record on this phone (learn.js), without those that just failed
    const all = serverOrder(OVERPASS),
      up = all.filter(ep => !(down.get(ep) > Date.now()));
    for (const ep of up.length ? up : all) {
      const t1 = Date.now();
      const left = budget - (Date.now() - t0);
      if (left < 3000) break; // optional extras: give up after the budget
      try {
        const enc = encodeURIComponent(q);
        const tm = Math.min(timeout, left),
          r = enc.length < 6000 ? await http(ep + '?data=' + enc, null, tm) : await http(ep, { data: q }, tm);
        // a query the server gave up on comes back as an empty list with a remark: that is no answer
        if (r?.elements && /runtime error|timed out|out of memory/i.test(r.remark || ''))
          throw Object.assign(new Error('remark'), { remark: r.remark });
        if (r?.elements) {
          down.delete(ep);
          serverNote(ep, true, Date.now() - t1);
          errors = [];
          status.last = '';
          return r;
        }
        errors.push(new URL(ep).host + ': unexpected answer');
      } catch (e) {
        if (e?.status !== 400 && !e?.remark) serverNote(ep, false, Date.now() - t1);
        if (e?.status !== 400 && !e?.remark) down.set(ep, Date.now() + DOWN_MS); // no answer, busy or refused: left out for a while (not for a query that was too heavy)
        err = e;
        errBag.push(e);
        errors.push(status.last);
      }
      status.last = errors.join(' | ');
    }
    if (round < rounds - 1) {
      const ask = Math.min(
          30,
          errBag.reduce((m, e) => Math.max(m, e?.retryAfter ?? 0), 0),
        ),
        wait = ask ? ask * 1000 + Math.random() * 1000 : jitter(5000); // someone is waiting on screen: 30 s at most
      if (wait > budget - (Date.now() - t0) - 3000) break;
      await new Promise(r => setTimeout(r, wait));
    }
  }
  throw Object.assign(new Error('overpass'), { cause: errBag.find(e => e?.remark) || err }); // a server that gave up tells the caller the query was too heavy
}
let errors = [];
// Station search as you type (the caller debounces). Stations first; any place when there are none.
const feat = f => {
  const p = f.properties || {};
  return {
    name: p.name || '',
    sub: [p.city !== p.name ? p.city : '', p.country].filter(Boolean).join(', '),
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    station: p.osm_key === 'railway',
    bus: p.osm_value === 'bus_stop' || p.osm_value === 'bus_station',
  };
};
const TAGS = '&osm_tag=railway:station&osm_tag=railway:halt';
const STOPS = '&osm_tag=amenity:bus_station&osm_tag=highway:bus_stop'; // bus stops and stations: their names differ from the railway's
const PLACES = '&osm_tag=place:city&osm_tag=place:town&osm_tag=place:village'; // towns and villages a bus goes to
// "Ettelbruck, Gare routière F", "… B", "Luxembourg, Monterey Q.1", "…, Stop" are platforms of one stop: shown once, under the plain name
const stopBase = n => n.replace(/(?:,?\s+(?:Q\.?\s?\d+|Quai\s+\w+|Stop|[A-Z]|\d{1,2}))+$/, '');
// why a request failed, in one word for the message under the search field
export const why = e =>
  e?.message === 'timeout' || e?.name === 'AbortError'
    ? 'timeout'
    : /^HTTP \d+/.test(e?.message || '')
      ? e.message.slice(5)
      : globalThis.navigator?.onLine === false
        ? 'offline'
        : 'refused';
// Photon asks for fair use ("extensive usage will be throttled", photon.komoot.io): every request to it waits its turn,
// one at a time and at least a second apart. A request whose search is no longer wanted (typed on) is dropped unsent.
let phLast = 0,
  phChain = Promise.resolve();
const PH_GAP = 1000;
function photon(url, timeout, alive, skip) {
  const p = phChain.then(async () => {
    const w = phLast + PH_GAP - Date.now();
    if (w > 0) await new Promise(r => setTimeout(r, w));
    if (alive && !alive()) throw Object.assign(new Error('stale'), { stale: true });
    if (skip?.()) throw Object.assign(new Error('skip'), { skip: true }); // decided while waiting its turn: not needed
    phLast = Date.now();
    try {
      return await http(url, null, timeout);
    } finally {
      phLast = Date.now();
    } // the gap counts from the answer
  });
  phChain = p.catch(() => {});
  return p;
}
let photonDown = 0,
  photonWhy = ''; // after a failed search, Photon is left alone for 2 minutes (no 7 s waits)
export async function stations(q, lang, final = false, near = null, onPart = null, alive = null) {
  if (!allow('search')) throw quota('search');
  if (Date.now() < photonDown) throw Object.assign(new Error('search'), { why: photonWhy });
  const l = ['en', 'de', 'fr'].includes(lang) ? '&lang=' + lang : '',
    bias = near ? `&lat=${near.lat.toFixed(3)}&lon=${near.lon.toFixed(3)}` : ''; // nearby stations rank first
  const u = `${PHOTON}/api/?q=${encodeURIComponent(q)}&limit=6${bias}`;
  // Sort: names containing every typed word first, then nearby (150 km), then stations, bus stops, towns; at most 6.
  const plain = v =>
      v
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase(),
    words = plain(q)
      .split(/[\s,]+/)
      .filter(Boolean);
  const hit = x => (words.every(w => plain(x.name).includes(w)) ? 0 : 1);
  const far = x =>
      near
        ? Math.hypot((x.lat - near.lat) * 111, (x.lon - near.lon) * 111 * Math.cos((near.lat * Math.PI) / 180)) > 150
          ? 1
          : 0
        : 0,
    kind = x => (x.station ? 0 : x.bus ? 1 : 2);
  const dup = (m, list) =>
    list.some(
      x =>
        x.properties?.name === m.properties?.name &&
        Math.abs(x.geometry.coordinates[1] - m.geometry.coordinates[1]) < 0.05,
    );
  const rank = (st, stops, places) => {
    const out = [];
    for (const x of [...st, ...stops.filter(m => !dup(m, st)), ...places.filter(m => !dup(m, st))].map(feat)) {
      if (!x.name) continue;
      if (x.bus) {
        x.name = stopBase(x.name);
        if (
          out.some(o => o.bus && o.name === x.name && Math.abs(o.lat - x.lat) < 0.01 && Math.abs(o.lon - x.lon) < 0.015)
        )
          continue;
      }
      out.push(x);
    }
    const ranked = out
      .map((x, i) => [x, i])
      .sort((a, b) => hit(a[0]) - hit(b[0]) || far(a[0]) - far(b[0]) || kind(a[0]) - kind(b[0]) || a[1] - b[1])
      .map(a => a[0]);
    const mixed = new Set(ranked.map(kind)).size > 1,
      n = [0, 0, 0],
      caps = [4, ranked.some(x => x.station) ? 3 : 6, 2];
    return ranked.filter(x => !mixed || n[kind(x)]++ < caps[kind(x)]).slice(0, 6);
  };
  try {
    // Stations, stops and towns are three parallel requests (7 s each); stations are shown as soon as they arrive.
    const got = { st: null, stops: null, places: null };
    let fails = 0;
    // one after the other now (stations first, shown at once); when one fails the others are not sent: they would fail too
    let last = null;
    const get = (k, tags) =>
      photon(u + tags + l, 7000, alive, () => fails > 0)
        .then(
          x => x.features || [],
          e => {
            if (e?.stale) throw e;
            if (e?.skip) {
              fails++;
              return [];
            }
            if (!fails) last = e;
            fails++;
            return [];
          },
        )
        .then(v => {
          got[k] = v;
          if (onPart && got.st) onPart(rank(got.st, got.stops || [], got.places || []), !(got.stops && got.places));
          return v;
        });
    const [st, stops, places] = await Promise.all([get('st', TAGS), get('stops', STOPS), get('places', PLACES)]);
    if (fails === 3) {
      photonWhy = why(last);
      photonDown = Date.now() + 120000;
      throw Object.assign(new Error('search'), { why: photonWhy });
    } // the search service did not answer at all
    let r = rank(st, stops, places);
    if (!r.length && final) r = ((await photon(u + l, 7000)).features || []).map(feat).filter(x => x.name);
    return r;
  } catch (e) {
    if (!final || e.stale) throw e;
    const r = await http(`${NOMINATIM}?format=jsonv2&limit=3&q=${encodeURIComponent(q)}`); // fallback, only when the user presses "Plan"
    return r.map(x => ({ name: x.name || q, sub: '', lat: +x.lat, lon: +x.lon, station: x.category === 'railway' }));
  }
}
// Fallback when Photon does not answer: Nominatim, at most once a second and only after a pause in typing (its rules).
let nomLast = 0;
const NOM_GAP = 1100;
const nomGet = async (q, lang, extra = '') => {
  const wait = nomLast + NOM_GAP - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  nomLast = Date.now();
  return http(
    `${NOMINATIM}?format=jsonv2&limit=15&addressdetails=1&accept-language=${lang || 'en'}${extra}&q=${encodeURIComponent(q)}`,
    null,
    5000,
  );
};
// Three questions, one after the other (its rule: one a second): "<words> station" finds the railway stations, the
// points-of-interest layer the bus stops, the plain words the towns. Each answer is shown as it arrives (onPart).
export async function stationsBackup(q, lang, near = null, onPart = null) {
  if (!allow('search')) throw quota('search');
  const keep = x =>
    (x.category === 'railway' && ['station', 'halt'].includes(x.type)) ||
    (x.category === 'highway' && x.type === 'bus_stop') ||
    (x.category === 'amenity' && x.type === 'bus_station') ||
    (x.category === 'place' && ['city', 'town', 'village'].includes(x.type)) ||
    (x.category === 'boundary' && ['city', 'town', 'village'].includes(x.addresstype));
  const kind = x => (x.category === 'railway' ? 0 : x.category === 'place' || x.category === 'boundary' ? 2 : 1),
    out = [];
  const plain = v =>
      v
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase(),
    words = plain(q)
      .split(/[\s,]+/)
      .filter(Boolean);
  const hit = o => (words.every(w => plain(o.name + ' ' + o.sub).includes(w)) ? 0 : 1); // look-alikes last
  const add = list => {
    for (const x of list.filter(keep)) {
      const a = x.address || {},
        town = a.city || a.town || a.village || '',
        name = x.name || x.display_name.split(',')[0];
      const o = {
        name: kind(x) === 1 ? stopBase(name) : name,
        sub: [town !== name ? town : '', a.country].filter(Boolean).join(', '),
        lat: +x.lat,
        lon: +x.lon,
        station: kind(x) === 0,
        bus: kind(x) === 1,
      };
      if (!out.some(p => p.name === o.name && Math.abs(p.lat - o.lat) < 0.01)) out.push(o);
    }
    const far = o =>
      near &&
      Math.hypot((o.lat - near.lat) * 111, (o.lon - near.lon) * 111 * Math.cos((near.lat * Math.PI) / 180)) > 150
        ? 1
        : 0;
    out.sort(
      (a, b) => hit(a) - hit(b) || far(a) - far(b) || (a.station ? 0 : a.bus ? 1 : 2) - (b.station ? 0 : b.bus ? 1 : 2),
    );
  };
  let fails = 0,
    last = null;
  // near the phone first (a box of about 300 km around it, not a limit)
  const vb = near
    ? `&viewbox=${(near.lon - 2).toFixed(2)},${(near.lat + 1.4).toFixed(2)},${(near.lon + 2).toFixed(2)},${(near.lat - 1.4).toFixed(2)}`
    : '';
  // bus stops: within that box when the phone's position is known (otherwise the world's look-alikes come first)
  for (const [qq, extra] of [
    [q + ' station', vb],
    [q, '&layer=poi' + vb + (vb ? '&bounded=1' : '')],
    [q, vb],
  ]) {
    try {
      add(await nomGet(qq, lang, extra));
    } catch (e) {
      fails++;
      last = e;
      if (fails === 1 && !out.length) break;
    } // no answer to the first: the others would wait as long
    onPart?.(out.slice(0, 6), true);
  }
  if (fails && !out.length) throw Object.assign(new Error('search'), { why: why(last) });
  return out.slice(0, 6);
}
// "Use my position": the nearest station or halt.
export async function nearestStation(lat, lon) {
  try {
    const r = (await photon(`${PHOTON}/reverse?lat=${lat}&lon=${lon}&limit=1&radius=5${TAGS}`)).features || [];
    if (r[0]) return feat(r[0]);
  } catch {
    /* fall through */
  }
  const r = await overpass(
    `[out:json][timeout:25];node[railway~"^(station|halt)$"][name](around:5000,${lat},${lon});out;`,
  );
  const best = r.elements
    .map(e => ({ e, d: (e.lat - lat) ** 2 + ((e.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2 }))
    .sort((a, b) => a.d - b.d)[0];
  return best && { name: best.e.tags.name, sub: '', lat: best.e.lat, lon: best.e.lon, station: true };
}
