// Small things the app learns from its own requests and keeps on the phone (localStorage, one entry): which map server
// answers and how fast, and how large a buildings request the servers can take. Nothing here leaves the phone.
const KEY = 'learn';
let mem = null;
const read = () => {
  if (mem) return mem;
  try {
    mem = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    mem = {};
  }
  return mem;
};
export const learned = {
  get: (k, d) => read()[k] ?? d,
  set(k, v) {
    read()[k] = v;
    try {
      localStorage.setItem(KEY, JSON.stringify(mem));
    } catch {
      /* no room: kept until the app closes */
    }
  },
  clear() {
    mem = {};
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing to remove */
    }
  },
};
// ---- which map server to ask first ----
// Per server: ok (0 to 1, how often it answered lately), ms (how long an answer took lately), t (last update).
// A failure is forgotten with time (half of it per day), so a server that was down is tried first again later.
const DAY = 864e5,
  MS0 = 8000; // taken for a server not yet measured
const mark = (s, now) => {
  const ok = s ? 1 - (1 - s.ok) * Math.pow(0.5, (now - s.t) / DAY) : 1;
  return Math.round((ok - Math.min(s?.ms ?? MS0, 40000) / 80000) * 50) / 50; // an answer 20 s slower weighs like a quarter of the tries failing
};
// the servers in the order to ask them: the best record first; without records, the order given
export function serverOrder(list, now = Date.now()) {
  const S = learned.get('srv', {});
  return list
    .map((ep, i) => ({ ep, i, m: mark(S[ep], now) }))
    .sort((a, b) => b.m - a.m || a.i - b.i)
    .map(x => x.ep);
}
export function serverNote(ep, ok, ms, now = Date.now()) {
  const S = { ...learned.get('srv', {}) },
    s = S[ep],
    was = s ? 1 - (1 - s.ok) * Math.pow(0.5, (now - s.t) / DAY) : 1;
  S[ep] = {
    ok: was * 0.7 + (ok ? 0.3 : 0),
    ms: ok ? Math.round((s?.ms ?? ms) * 0.7 + ms * 0.3) : (s?.ms ?? MS0),
    t: now,
  };
  learned.set('srv', S);
}
// ---- how large a buildings request may be (km2 of sight-line fans) ----
// Halved when a server gave up on a request of that size, raised a little after each large one that went through.
export function areaMax(top) {
  return Math.min(top, learned.get('area', top));
}
export function areaNote(km2, ok, top) {
  const cur = areaMax(top);
  if (!ok) learned.set('area', Math.max(2, Math.min(cur, km2) / 2));
  else if (km2 > cur * 0.7 && cur < top) learned.set('area', Math.min(top, cur * 1.25));
}
