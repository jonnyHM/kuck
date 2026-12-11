// Kuck · core · Imports, settings, state and small helpers (texts, formatting, changes of train, direction changes).
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// Screens and ride logic. One file, no framework: each screen is a function that returns HTML.
import { sayable } from './say.js';
import * as music from './music.js';
import { t, setLang, LOCALE, tIn, VLANGS } from './i18n.js';
import { LANGS, NAME, VERSION, SOURCE_URL } from './config.js';
import { legal } from './legal.js';
import { houseStore } from './bstore.js';
import { learned } from './learn.js';
import { onKv, store } from './store.js';
import * as net from './net.js';
import {
  planLeg,
  canPlan,
  reroute,
  liveLeg,
  reverseLeg,
  useTrain,
  switchModes,
  laterTrains,
  enrichLeg,
  hideLeg,
  rechoose,
  choiceKey,
  hideMissed,
  tripHouses,
  useHouseStore,
  needsHide,
  mapLeg,
  railsLeg,
  retimeLeg,
  fillLeg,
  earlierTrains,
  trainsAt,
} from './plan.js';
import { drawCard, drawTicket, drawPostcard, drawPassport } from './card.js';
import { motion, matchCurves, learnSign } from './motion.js';
import { drawTrips, drawTripsCard, fitView as fitTrips, LIGHT, DARK, MAPSTYLE } from './worldmap.js';
import { reversals } from './router.js';
import { bordersOf, countryName, countryAt, loadCountries } from './borders.js';
import { legSky } from './weather.js';
import { lookWhere, legSun, legMoon, againstSun } from './look.js';
import { makeQuiz } from './quiz.js';
import { SCENIC, scenicGroups, CONTS, lineKm, lineTourist, lineSeasonal, lineKey, riddenLine } from './scenic.js';
import { fetchMore, fetchWiki, fetchDesc } from './wiki.js';
import { Dem } from './dem.js';
import { Cover } from './cover.js';
import { routeKey, CAT_KEYS, select, selectVisible, seatAdvice } from './sights.js';
import { Tracker, gps } from './tracker.js';
import { busAt, vmaxAt, railRevs, detour, passedOff, sameTrack, lateLeg } from './ridelogic.js';
import { sunAlt, sunTimes, DARK_ALT } from './sun.js';
import { bearing, fastDist } from './geo.js';

const $ = (s, r = document) => r.querySelector(s),
  app = $('#app'),
  alertEl = $('#alert'),
  sheetEl = $('#sheet');
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const Cap = () => globalThis.Capacitor,
  native = net.native;
const svg = (d, w = 20, sw = 2) =>
  `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  cloud: svg('<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.5 4.25 4.25 0 0 1 17.25 18H7z"/>', 18, 1.8),
  map: svg('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>', 18, 1.8),
  sunny: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>',
    18,
    1.8,
  ),
  bus: svg(
    '<rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 11h16M8 21v-3M16 21v-3"/><circle cx="8" cy="14" r=".6"/><circle cx="16" cy="14" r=".6"/>',
    20,
    1.8,
  ),
  photo: svg(
    '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
    20,
    1.8,
  ),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 18, 1.8),
  share: svg('<path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>', 18, 1.8),
  wave: svg('<path d="M3 9c2.5-2 4.5-2 7 0s4.5 2 7 0 3-1.5 4-1M3 15c2.5-2 4.5-2 7 0s4.5 2 7 0 3-1.5 4-1"/>', 20, 1.8),
  back: svg('<path d="M15 6l-6 6 6 6"/>', 18),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  plus: svg('<path d="M12 6v12M6 12h12"/>', 18),
  minus: svg('<path d="M6 12h12"/>', 18),
  swap: svg('<path d="M7 4v16M7 20l-4-4M7 20l4-4M17 20V4M17 4l-4 4M17 4l4 4"/>', 18),
  train: svg(
    '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l-2-4M15 21l2-4"/><circle cx="9" cy="14" r="0.6"/><circle cx="15" cy="14" r="0.6"/>',
    22,
    1.8,
  ),
  clock: svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', 16, 2),
  gps: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', 18, 1.8),
  check: svg('<path d="M5 12l5 5L20 7"/>', 16),
  card: svg(
    '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M13 5v14M15.5 9h3M15.5 12h3"/><rect x="5.5" y="8" width="5" height="6" rx="1"/>',
    20,
    1.8,
  ),
  bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>', 20, 1.8),
  heart: svg(
    '<path d="M12 20s-7-4.4-9.2-8.6C1.2 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.4 3.7 3.8 6.9C19 15.6 12 20 12 20z"/>',
    22,
    1.8,
  ),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 14, 2),
  sliders: svg(
    '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    20,
    1.8,
  ),
  town: svg('<path d="M3 21h18M5 21V10l5-4 5 4v11M15 21v-7h4v7"/>', 20, 1.8),
  tunnel: svg('<path d="M4 20V12a8 8 0 0116 0v8M9 20v-6a3 3 0 016 0v6"/>', 22, 1.8),
  sun: svg('<path d="M3 18h18M7 18a5 5 0 0110 0M12 7v3M5.6 10.6l1.4 1.4M18.4 10.6L17 12"/>', 22, 1.8),
  moon: svg('<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>', 22, 1.8),
  star: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>', 22, 1.8),
  down: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', 22, 1.8),
  dots: svg(
    '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    20,
    2,
  ),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 18, 1.8),
  stopSq:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  clockSpin:
    '<svg class="clockspin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path class="hr" d="M12 12V8.5"/><path class="mn" d="M12 12V6"/></svg>',
  stamp:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5" stroke-dasharray="2 2"/><path d="M9.8 12.2l1.6 1.6 2.8-3.2"/></svg>',
  next: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  L: w => svg('<path d="M19 12H5M11 6l-6 6 6 6"/>', w, 2.2),
  R: w => svg('<path d="M5 12h14M13 6l6 6-6 6"/>', w, 2.2),
  B: w => svg('<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18"/>', w, 2.2),
};
const DEF = {
  quick: true,
  gold: true,
  accent: 'blue',
  icon: 'std',
  train: 'steam',
  chime: '',
  mapStyle: '',
  ticket: true,
  goldBadges: true,
  yrTitle: '',
  lang: LANGS.includes((navigator.language || 'en').slice(0, 2)) ? navigator.language.slice(0, 2) : 'en',
  alerts: 'sound',
  vib: true,
  beep: true,
  theme: 'auto',
  arrive: true,
  music: 'calm',
  fb: { cat: {}, missed: [] },
  speak: false,
  voice: '',
  density: 'many',
  towns: true,
  notes: true,
  awake: true,
  sensors: true,
  aphoto: true,
  special: true,
  across: true,
  dark: true,
  previews: true,
  tunnels: true,
  saver: true,
  sim: false,
  cats: {},
};
const S = {
  segAt: {},
  here: null,
  ask: 0,
  ghost: null,
  busy: false,
  set: { ...DEF },
  plans: [],
  hist: [],
  recent: [],
  stops: [
    { text: '', st: null },
    { text: '', st: null },
  ],
  sug: {},
  plan: null,
  legI: 0,
  ride: null,
  screen: 'home',
  dep: null,
  sum: null,
  gen: null,
};
const dem = new Dem(store),
  cover = new Cover(store);
// What the houses check keeps on the phone (outlines and verdicts), up to the size chosen in "Your data".
const BLD_MAX = '50', // MB by default: about 150 legs, measured at 0.32 MB per leg on 23 real routes
  bstore = houseStore(
    { get: k => store.get('kv', k), put: (k, v) => store.put('kv', k, v), del: k => store.del('kv', k) },
    { cap: () => (+(S.set.bldMax ?? BLD_MAX) || 0) * 1e6 },
  );
useHouseStore(bstore);
const prefs = () => ({
  cats: S.set.cats,
  density: S.set.density,
  towns: S.set.towns,
  fb: S.set.fb,
  variety: !S.set.repeat,
});

// ---------- formatting ----------
const clock = s => {
  s = Math.max(0, Math.round(s));
  return s >= 3600 ? t('min', Math.round(s / 60)) : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const km = m => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(m / 10) * 10) + ' m');
const hm = d =>
  d
    ? d.toLocaleTimeString(LOCALE[S.set.lang] === 'lb-LU' ? 'de-LU' : LOCALE[S.set.lang], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '–';
const loc = () => (LOCALE[S.set.lang] === 'lb-LU' ? 'de-LU' : LOCALE[S.set.lang]);
const day = d => new Date(d).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' });
const nm = x => x.names?.[S.set.lang] || x.name;
const KEY = Object.assign(new WeakMap(), { n: 0 });
const isoLocal = d => new Date(d - new Date(d).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
function label(x) {
  const n = nm(x);
  if (x.kind === 'along') return x.cat === 'rivers' ? t('along', n) : n || t('one_' + x.cat);
  if (x.kind === 'bridge')
    return n || (x.river ? t('bridgeOver', x.riverNames?.[S.set.lang] || x.river) : t('viaduct'));
  if (x.kind === 'area') return t('a_' + x.cat);
  return n || t('one_' + x.cat);
}
const flip = side => (S.ride?.back && side !== 'B' ? (side === 'L' ? 'R' : 'L') : side);
// Changes of trains on this leg, with their place on the track. Changes marked "I stay on the train here" (L.stay) are
// left out unless all is asked for.
function changes(L, all) {
  const tr = L.trains?.[L.ti || 0];
  return (tr?.chg || [])
    .filter(c => all || !L.stay?.[c.name])
    .map(c => {
      const p =
        L.stops.find(q => q.name === c.name) ||
        L.stops
          .filter(q => q.lat != null && c.lat != null && fastD(q, c) < 1500)
          .sort((a, b) => fastD(a, c) - fastD(b, c))[0];
      // bin: whether you arrive here by bus (then you would stay on the bus). Plans made before it was stored: a trip by bus only.
      // From a train to a bus (or back) nobody stays seated: the trip screen then offers no "I stay on … here".
      return p
        ? {
            ...c,
            bin: c.bin ?? (!!tr.bus && !tr.rail),
            s: p.s,
            stay: !!L.stay?.[c.name],
            mins: Math.round((Date.parse(c.dep) - Date.parse(c.arr)) / 60000),
          }
        : null;
    })
    .filter(Boolean);
}
// The parts of a leg: one per train you sit in. It is split at the changes you make (not at those you stay seated
// for); a leg without changes has no parts. a..b is the stretch along the route, in metres.
function parts(L) {
  const tr = L.trains?.[L.ti || 0],
    cs = tr ? changes(L).sort((a, b) => a.s - b.s) : [];
  if (!cs.length) return [];
  return [...cs, null].map((c, k) => {
    const p = cs[k - 1];
    return {
      i: k,
      a: p ? p.s : 0,
      b: c ? c.s : L.route.len + 1,
      name: p ? p.next : tr.label.split(' → ')[0],
      from: p ? p.name : L.from.name,
      to: c ? c.name : L.to.name,
      dep: p ? p.dep : tr.dep,
      arr: c ? c.arr : tr.arr,
      chg: c,
      bus: p ? !!p.bus : (tr.bus0 ?? (tr.bus && !tr.rail)),
    };
  });
}
// a sight's side from the seat taken at the start of a part (changes of direction before the part do not count: you sit down anew)
const partSide = (x, rv, P) =>
  x.side === 'B' || rv.filter(s => s > P.a && s < x.s0).length % 2 === 0 ? x.side : x.side === 'L' ? 'R' : 'L';
// the better side for one part: 'R', 'L', or null when it makes no difference or nothing is to be seen
function partBest(L, P, when) {
  const rv = revs(L),
    xs = L.sights.filter(x => x.s0 >= P.a && x.s0 < P.b && !isOff(L, x) && !(when && isDark(x, new Date(when(x))))),
    c = seatAdvice(xs.map(x => ({ side: partSide(x, rv, P) })));
  return { n: xs.length, best: c.R > c.L ? 'R' : c.L > c.R ? 'L' : null };
}
// Where this leg's train changes direction, and the sights' sides as seen from one seat kept for the whole leg. Buses
// have none: on a leg ridden partly by bus, only the changes of direction on its rail parts count.
const revs = L => {
  if (!(L.trains?.[L.ti || 0] || L.ti === -1)) return [];
  const P = parts(L),
    whole = busOf(L);
  if (whole && !P.some(p => !p.bus)) return [];
  return railRevs(
    reversals(
      L.route,
      L.stops,
      changes(L).map(c => c.name),
    ),
    P,
    whole,
  );
};
const seatSide = (x, rv) =>
  x.side === 'B' || rv.filter(s => s < x.s0).length % 2 === 0 ? x.side : x.side === 'L' ? 'R' : 'L';
// sights the user switched off for this leg ("Skip this sight"): still listed, never announced, not counted
const isOff = (L, x) => !!L.off?.[x.id];
// touch feedback: a light tick when a sight is marked seen or not seen; a firm thump when the arrival dot lands
const tapFb = () => {
  try {
    Cap()
      ?.Plugins?.Haptics?.impact?.({ style: 'LIGHT' })
      ?.catch?.(() => {});
  } catch {
    /* no haptics */
  }
};
const thump = () => {
  try {
    Cap()
      ?.Plugins?.Haptics?.impact?.({ style: 'HEAVY' })
      ?.catch?.(() => {});
  } catch {
    /* no haptics */
  }
};
const legOf = x => {
  const Ls = S.ride ? S.ride.legs : S.plan?.legs || [];
  return Ls.find(L => L.sights.includes(x)) || null;
};
const nChg = n => (n === 1 ? t('change1') : t('changes', n));
const fastD = (a, b) =>
  Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180));
const platform = c => [c.tin && t('platIn', c.tin), c.tout && t('platOut', c.tout)].filter(Boolean).join(' · ');
const mine = x => !S.ride?.win || x.side === 'B' || flip(x.side) === S.ride.win;
const heard = x => mine(x) || (S.set.across && x.score >= 9);
const sideWord = s => t(s === 'L' ? 'left' : s === 'R' ? 'right' : 'both');
function hint(x) {
  const p = [];
  if (x.kind === 'bridge' && x.depth >= 15) p.push(t('hDeep', x.depth));
  if (x.dmin > 150) p.push(t('hAway', km(x.dmin)));
  if (x.rel > 40) p.push(t('hUp'));
  else if (x.rel < -40) p.push(t('hDown'));
  return p.join(' · ');
}
// Only sights that are really worth it interrupt you; the rest (and every town view) is shown quietly.
const isMust = x => !!S.set.special && x.cat !== 'towns' && (S.set.cats[x.cat] === 1 || x.score >= 9);
const mustMark = x => (isMust(x) ? `<i class="must" title="${t('mustSee')}" aria-label="${t('mustSee')}">★</i>` : '');
const isSpecial = x => x.cat !== 'towns' && (!S.set.special || S.set.cats[x.cat] === 1 || x.score >= 9);
const isDark = (x, when) => S.set.dark && !x.lit && x.cat !== 'towns' && sunAlt(when, x.lat, x.lon) < DARK_ALT;

// the bundled fonts (css/app.css), loaded at start: drawn pictures (ticket, passport, postcard, video) need them ready
let fontsOk = false;
const FONTS = (
  document.fonts
    ? Promise.all(
        [
          '400 16px Inter',
          '600 16px Inter',
          '700 16px Inter',
          '400 16px "Courier Prime"',
          '700 16px "Courier Prime"',
        ].map(f => document.fonts.load(f)),
      )
    : Promise.resolve()
)
  .catch(() => {})
  .then(() => {
    fontsOk = true;
  });

// Words for the vehicle: on a bus the texts say "bus", not "train". busNow(): the vehicle of the ride's current leg,
// or of the trip on screen. tv(key, …) picks the key's bus wording (key + 'Bus') then.
const busOf = L => {
  const tr = L?.trains?.[L.ti || 0];
  return tr ? !!tr.bus && !tr.rail : L?.modes === 'bus' || !!(L?.from?.bus && L?.to?.bus);
};
const busNow = () => busOf(S.ride ? S.ride.legs?.[S.ride.i] : S.plan?.legs?.[S.legI]);
const tv = (k, ...a) => t(busNow() ? k + 'Bus' : k, ...a);
