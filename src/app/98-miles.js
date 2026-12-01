// Kuck · milestones · Reached by the trips saved in History: counted again from them each time (nothing else is stored).
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- milestones ----------
// Kinds: trips (1st, 10th, 50th, 100th, 250th, 500th), distance (100 … 10,000 km, then once around the Equator,
// 40,075 km), each kind of sight (the 1st, 10th, 50th, 100th, 250th different one), every new country (the country
// of the very first departure is home and does not count) and 5, 10, 20 countries, the first trip by bus, the first
// with stops on the way, a new longest trip (from the 3rd trip on), and an "old friend": the same sight seen 10, 25,
// 50 times. On arrival the biggest one reached by this ride is shown; History lists them all and what comes next.
const MS = {
  borders: [1, 10, 50, 100],
  trips: [1, 10, 50, 100, 250, 500],
  km: [100, 500, 1000, 5000, 10000, 40075],
  cat: [1, 10, 50, 100, 250],
  friend: [10, 25, 50],
  countries: [5, 10, 20],
};
// the countries a trip went through, and how many borders it crossed (from its line: a country counts once the line
// stays in it for about 1 km, so a river on a border wandering across the simplified line is not a crossing)
async function tripGeo(path) {
  if (!path?.length) return { cc: [], bx: 0 };
  await loadCountries();
  const step = path.length > 1 ? Math.max(0.05, tripLen(path) / path.length) : 1,
    need = Math.max(1, Math.ceil(1 / step));
  const cc = [],
    seq = [];
  let hint = null,
    cand = null,
    run = 0;
  for (const [la, lo] of path) {
    const c = countryAt(la, lo, hint);
    if (!c) continue;
    hint = c;
    if (c.id === seq.at(-1)) {
      cand = null;
      run = 0;
      continue;
    }
    if (c.id === cand) run++;
    else {
      cand = c.id;
      run = 1;
    }
    if (run >= need || !seq.length) {
      seq.push(c.id);
      if (!cc.includes(c.id)) cc.push(c.id);
      cand = null;
      run = 0;
    }
  }
  return { cc, bx: Math.max(0, seq.length - 1) };
}
const tripLen = p => {
  let s = 0;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = p[i - 1],
      [c, d] = p[i];
    s += Math.hypot((c - a) * 111.3, (d - b) * 111.3 * Math.cos((a * Math.PI) / 180));
  }
  return s;
};
// older trips get their countries worked out once, then kept with them
async function fillCC() {
  let changed = false;
  for (const h of S.hist)
    if ((!h.cc || h.bx == null) && h.path?.length) {
      const g = await tripGeo(h.path);
      h.cc = g.cc;
      h.bx = g.bx;
      changed = true;
    }
  if (changed) await store.put('kv', 'hist', S.hist);
  return changed;
}
// all milestones of a list of trips, oldest first; each with its weight (to pick the biggest of a ride)
function mileList(H) {
  const L = [...H].sort((a, b) => (a.date || 0) - (b.date || 0)),
    out = [],
    cats = new Map(),
    times = new Map(),
    cc = new Set();
  let trips = 0,
    km = 0,
    longest = 0,
    bus = false,
    via = false,
    home = null,
    bx = 0;
  const add = (h, m) => out.push({ ...m, date: h.date, trip: h.title });
  for (const h of L) {
    trips++;
    if (MS.trips.includes(trips))
      add(h, { type: 'trips', n: trips, w: trips === 1 ? 100 : 40 + Math.log10(trips) * 20 }); // the first trip outranks everything else it reaches
    const k0 = km;
    km += h.km || 0;
    for (const x of MS.km) if (k0 < x && km >= x) add(h, { type: 'km', n: x, w: 50 + Math.log10(x) * 8 });
    for (const i of h.items || []) {
      if (!i.seen) continue;
      const s = cats.get(i.cat) || new Set();
      if (!s.has(i.name)) {
        s.add(i.name);
        cats.set(i.cat, s);
        if (MS.cat.includes(s.size))
          add(h, {
            type: 'cat',
            cat: i.cat,
            n: s.size,
            name: i.name,
            w: s.size === 1 ? 12 : 30 + Math.log10(s.size) * 20,
          });
      }
      const n = (times.get(i.name) || 0) + 1;
      times.set(i.name, n);
      if (MS.friend.includes(n)) add(h, { type: 'friend', name: i.name, cat: i.cat, n, w: 40 + n / 2 });
    }
    if (home == null && h.cc?.length) home = h.cc[0]; // home: where the first trip with a known route began
    for (const c of h.cc || [])
      if (!cc.has(c)) {
        cc.add(c);
        if (c !== home) add(h, { type: 'country', id: c, w: 90 });
        if (MS.countries.includes(cc.size)) add(h, { type: 'countries', n: cc.size, w: 85 + cc.size / 2 });
      }
    const b0 = bx;
    bx += h.bx || 0;
    for (const x of MS.borders)
      if (b0 < x && bx >= x) add(h, { type: 'borders', n: x, w: x === 1 ? 60 : 55 + Math.log10(x) * 15 });
    if (h.bus && !bus) {
      bus = true;
      add(h, { type: 'bus', w: 35 });
    }
    if (h.st?.length > 2 && !via) {
      via = true;
      add(h, { type: 'via', w: 34 });
    }
    if (trips >= 3 && (h.km || 0) > longest) add(h, { type: 'record', n: h.km, w: 48 });
    longest = Math.max(longest, h.km || 0);
  }
  return out;
}
// what comes next: the nearest of each kind, with how far it is
function mileNext(H) {
  const trips = H.length,
    km = H.reduce((a, h) => a + (h.km || 0), 0),
    cats = new Map(),
    cc = new Set(H.flatMap(h => h.cc || []));
  for (const h of H)
    for (const i of h.items || [])
      if (i.seen) {
        const s = cats.get(i.cat) || new Set();
        s.add(i.name);
        cats.set(i.cat, s);
      }
  const out = [],
    nx = (list, v) => list.find(x => x > v);
  const t1 = nx(MS.trips, trips);
  if (t1) out.push({ type: 'trips', n: t1, have: trips, prev: MS.trips.filter(x => x <= trips).at(-1) || 0 });
  const k1 = nx(MS.km, km);
  if (k1) out.push({ type: 'km', n: k1, have: km, prev: MS.km.filter(x => x <= km).at(-1) || 0 });
  for (const [c, s] of [...cats].sort((a, b) => b[1].size - a[1].size).slice(0, 3)) {
    const n = nx(MS.cat, s.size);
    if (n) out.push({ type: 'cat', cat: c, n, have: s.size, prev: MS.cat.filter(x => x <= s.size).at(-1) || 0 });
  }
  const bxs = H.reduce((a, h) => a + (h.bx || 0), 0),
    b1 = nx(MS.borders, bxs);
  if (b1 && bxs) out.push({ type: 'borders', n: b1, have: bxs, prev: MS.borders.filter(x => x <= bxs).at(-1) || 0 });
  const c1 = nx(MS.countries, cc.size);
  if (c1)
    out.push({ type: 'countries', n: c1, have: cc.size, prev: MS.countries.filter(x => x <= cc.size).at(-1) || 0 });
  return out.sort((a, b) => (b.have - b.prev) / (b.n - b.prev) - (a.have - a.prev) / (a.n - a.prev)).slice(0, 4);
}
const flag = id =>
  /^[A-Z]{2}$/.test(id) ? String.fromCodePoint(...[...id].map(c => 0x1f1e6 + c.charCodeAt(0) - 65)) : '';
const nf = n => n.toLocaleString(loc());
function mileText(m) {
  const cat = c => t('c_' + c);
  return {
    trips: () => (m.n === 1 ? [t('mTrip1'), ''] : [t('mTrips', nf(m.n)), '']),
    km: () => (m.n === 40075 ? [t('mEquator'), t('mEquatorS')] : [t('mKm', nf(m.n)), '']),
    cat: () => [m.n === 1 ? t('mCat1', cat(m.cat)) : t('mCat', cat(m.cat), nf(m.n)), m.name],
    friend: () => [t('mFriend', m.name, m.n), ''],
    country: () => [t('mCountry', countryName(m.id, S.set.lang)), ''], // the flag is the icon
    countries: () => [t('mCountries', m.n), ''],
    borders: () => [m.n === 1 ? t('mBorder1') : t('mBorders', nf(m.n)), ''],
    bus: () => [t('mBus'), ''],
    via: () => [t('mVia'), ''],
    record: () => [t('mRecord', nf(m.n)), ''],
  }[m.type]();
}
function mileIcon(m) {
  if (m.type === 'country') return `<span class="mflag">${flag(m.id)}</span>`;
  if (m.type === 'cat' || m.type === 'friend') return catIco(m.cat);
  return (
    { trips: I.train, km: I.map, countries: I.map, borders: I.swap, bus: I.bus, via: I.dots, record: I.train }[
      m.type
    ] || I.check
  );
}
// on arrival: the biggest milestone this ride reaches (if it is saved), under the trip's line, with the thump
async function mileShow() {
  const m = S.sum;
  if (!m || (!m.saved && (!m.arrived || !m.path))) return;
  if (!m.saved && !m.cc) {
    const g = await tripGeo(m.path).catch(() => ({ cc: [], bx: 0 }));
    m.cc = g.cc;
    m.bx = g.bx;
  }
  const me = { ...m, date: m.date || Date.now(), cc: m.cc, bx: m.bx, bus: m.byBus, st: m.st },
    mine = mileList(m.saved ? S.hist : [...S.hist, me]) // a saved trip keeps showing what it reached
      .filter(x => x.date === me.date)
      .sort((a, b) => b.w - a.w),
    best = mine[0],
    more = mine.length - 1;
  const at = $('#app .ttl + small') || $('#app > .tkt'); // under the title, or under the supporter's ticket
  if (!best || !at || S.screen !== 'summary' || $('.mile')) return;
  const [h, sub] = mileText(best),
    late = m.saved ? 0 : Math.max(0, 2.85 - (performance.now() - (m.shownAt || 0)) / 1000);
  at.insertAdjacentHTML(
    'afterend',
    `<div class="mile" style="animation-delay:${late.toFixed(2)}s"><span class="mi">${mileIcon(best)}</span><span><small>${t(m.saved ? 'mileHere' : 'mileNew')}</small><b>${esc(h)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${more ? `<button class="milemore" data-a="mileMore">${t(more === 1 ? 'mileMore1' : 'mileMore', more)} ›</button>` : ''}</span></div>`,
  );
}
{
  const prev = AFTER.summary;
  AFTER.summary = () => {
    if (S.sum && !S.sum.shownAt) S.sum.shownAt = performance.now();
    prev();
    mileShow();
  };
}
// the list in History
VIEW.miles = () => {
  const L = mileList(S.hist).sort((a, b) => (b.date || 0) - (a.date || 0) || b.w - a.w), // newest trip first; within a trip the biggest first
    N = mileNext(S.hist),
    when = d => new Date(d).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' });
  return `${top(t('milesT'), 'history')}
    ${isSup() ? `<button class="opt mt rise" data-a="openPassport" data-from="miles"><span><b>${t('perkPassport')}</b><small>${t('ppSub')}</small></span><em>›</em></button>` : ''}
    ${
      N.length
        ? `<div class="cap mt">${t('mNext')}</div><ul class="mnext">${N.map((m, i) => {
            const [h] = mileText(m);
            return `<li class="rise" style="animation-delay:${i * 0.05}s"><span class="mic">${mileIcon(m)}</span><span class="grow"><b>${esc(h)}</b><small>${t('mToGo', nf(m.n - m.have))}</small><i class="mbar"><i style="--p:${Math.max(0.03, (m.have - m.prev) / (m.n - m.prev))}"></i></i></span></li>`;
          }).join('')}</ul>`
        : ''
    }
    <div class="cap mt">${t('mDone', L.length)}</div>
    ${
      L.length
        ? `<ul class="mlist${isSup() && S.set.goldBadges !== false ? ' goldb' : ''}">${L.map((m, i) => {
            const [h, sub] = mileText(m);
            return `<li class="rise" style="animation-delay:${Math.min(i, 12) * 0.04}s"><span class="mic on">${mileIcon(m)}</span><span class="grow"><b>${esc(h)}</b><small>${[sub, when(m.date), m.trip].filter(Boolean).map(esc).join(' · ')}</small></span></li>`;
          }).join('')}</ul>`
        : `<p class="muted mt">${t('milesNone')}</p>`
    }`;
};
AFTER.miles = () => {
  fillCC()
    .then(ch => {
      if (ch && S.screen === 'miles') go('miles', false);
    })
    .catch(() => {});
};
// the row in History that opens it
function milesRow() {
  const n = mileList(S.hist).length;
  return S.hist.length
    ? `<button class="opt mrow" data-a="go" data-to="miles"><span class="mic on">${I.check}</span><span><b>${t('milesT')}</b><small>${t('mDone', n)}</small></span><em>›</em></button>`
    : '';
}
