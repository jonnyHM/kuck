// Kuck · downloads · Texts, stories and photos for a trip, and the offline progress tracker.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- wiki + photos ----------
const wikiCache = () => (S.ride?.live ? S.ride.wiki : S.plan?.wiki) || {};
const wikiKey = x => x.wikidata || x.wikipedia || '';
const wikiOf = x => {
  if (x._w) return x._w;
  const k = wikiKey(x);
  return k ? wikiCache()[k]?.[S.set.lang] : null;
}; // undefined = not fetched yet, null = nothing exists
// a kept photo is used only if it is a picture: an error page stored by an older version (a refused request) is dropped,
// and the photo is asked from the web again
async function imgSrc(url) {
  const b = await store.get('img', url);
  if (b && !/^image\//.test(b.type || '')) {
    store.del('img', url).catch(() => {});
    return url;
  }
  return b ? URL.createObjectURL(b) : url;
}
async function loadWiki(plan) {
  const items = plan.legs.flatMap(L => [...L.sights, ...L.stops, ...(S.set.towns ? L.towns : [])]).filter(wikiKey),
    id = plan.id;
  dl.start(id, 'texts', plan.title);
  dl.start(id, 'stories');
  if (S.set.previews) dl.start(id, 'photos');
  try {
    try {
      await fetchWiki(items, S.set.lang, plan.wiki, v => dl.prog(id, 'texts', v));
    } finally {
      dl.stop(id, 'texts');
    }
    plan.texts = 'ok';
    if (S.plans.some(x => x.id === plan.id)) await savePlan(plan); // texts usable before the photos are in
    const ents = plan.legs
      .flatMap(L => L.sights)
      .map(x => plan.wiki[wikiKey(x)]?.[S.set.lang])
      .filter(Boolean);
    try {
      await fetchMore(ents, v => dl.prog(id, 'stories', v));
    } finally {
      dl.stop(id, 'stories');
    }
    if (S.plans.some(x => x.id === plan.id)) await savePlan(plan);
    if (S.screen === 'trip' && S.plan?.id === plan.id && sheetEl.hidden) go('trip', false);
    if (!S.set.previews) return;
    const imgs = Object.values(plan.wiki)
      .map(w => w?.[S.set.lang]?.img)
      .filter(Boolean);
    try {
      // keep the photos on the phone so the ride needs no network: three at a time, each given up after 12 s
      // (one photo that never answers used to hold the whole trip at 99 %; a photo left out is fetched when it is shown)
      let next = 0,
        got = 0;
      const one = async url => {
        if (await store.get('img', url)) return;
        const ac = new AbortController(),
          tm = setTimeout(() => ac.abort(), 12000);
        try {
          const r = await fetch(url, { signal: ac.signal }),
            b = r.ok ? await r.blob() : null;
          if (b && /^image\//.test(b.type)) await store.put('img', url, b);
        } catch {
          /* shown online only */
        } finally {
          clearTimeout(tm);
        } // only a picture is kept, never an error page
      };
      const worker = async () => {
        while (next < imgs.length) {
          await one(imgs[next++]);
          dl.prog(id, 'photos', ++got / imgs.length);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    } finally {
      dl.stop(id, 'photos');
    }
  } finally {
    dl.done(id, 'texts');
    dl.done(id, 'stories');
    dl.done(id, 'photos');
  } // whatever failed above: nothing is left "running"
}

// ---------- offline progress ----------
// One figure per trip over its downloads, shown on the trip screen and, on Android, in a quiet notification.
const dl = (() => {
  const D = new Map(),
    WT = { texts: 0.35, stories: 0.15, photos: 0.3, map: 0.15, sights: 0.25 };
  let shown = 0,
    note = 0,
    tail = 0,
    readyId = null;
  // Share of the whole trip that is on the phone: every part counts; a part that is not being fetched right now is
  // already there (the track and the sights always are), so a late retry of one part does not start again at 0 %.
  const ALL = Object.keys(WT),
    SUM = ALL.reduce((a, k) => a + WT[k], 0);
  const pct = d => Math.round((100 * ALL.reduce((a, k) => a + WT[k] * (d.parts[k] ?? 1), 0)) / SUM);
  // rivers, tunnels and bridges ("map") are an extra: the trip is ready without them, they follow when the map servers answer
  const core = d => !!d && Object.entries(d.parts).some(([k, v]) => k !== 'map' && v < 1);
  const KA = () => (native() ? Cap()?.Plugins?.KeepAlive : null);
  function paint() {
    if (shown) return;
    shown = setTimeout(() => {
      shown = 0;
      for (const [id, d] of D) {
        const p = pct(d);
        for (const e of document.querySelectorAll(`[data-dl="${id}"]`)) e.style.setProperty('--p', p / 100);
        for (const e of document.querySelectorAll(`[data-dl-t="${id}"]`)) e.textContent = p + '%';
      }
      const ka = KA();
      if (!ka) return;
      // the notification is updated at most every 0.9 s; an update that comes sooner is made up for right after
      // (without this the last one, "finished", could be lost and the notification stayed at 99 %)
      const early = 900 - (Date.now() - note);
      clearTimeout(tail);
      if (early > 0 && D.size) {
        tail = setTimeout(paint, early + 30);
        return;
      }
      note = Date.now();
      // rivers, tunnels and the houses check count too while they run and there is a connection: Kuck is kept going
      // for them with the phone locked (they can take a minute, and nobody stays on the trip screen that long)
      const live = [...D]
        .filter(([id, d]) => !GONE.has(id) && (core(d) || (enriching.has(id) && online())))
        .map(e => e[1]);
      if (!live.length) {
        // no download: a trip being planned in the background keeps Kuck running the same way
        const j = jobsShown()[0];
        if (j)
          ka.update({
            title: t('planningN'),
            text: j.title + ' · ' + Math.round(j.p * 100) + '%',
            progress: Math.round(j.p * 100),
          }).catch(() => {});
        else ka.stop().catch(() => {});
        return;
      }
      const [first] = live;
      ka.update({
        title: t('savingOff'),
        text: first.title + ' · ' + pct(first) + '%' + (live.length > 1 ? ' · +' + (live.length - 1) : ''),
        progress: pct(first),
      }).catch(() => {});
    }, 250);
  }
  return {
    has: id => D.has(id),
    busy: id => core(D.get(id)),
    pct: id => (D.has(id) ? pct(D.get(id)) : 100),
    start(id, part, title) {
      const old = D.get(id);
      if (old?.ended?.has(part)) {
        old.ended.delete(part);
        old.parts[part] = 0;
      } // the same part again (a retry)
      if (!D.size && native() && !S.set.askedNote) {
        S.set.askedNote = 1;
        saveSet();
        LNs()
          ?.requestPermissions()
          .catch(() => {});
      } // once: the progress notification may show
      const d = D.get(id) || { title: title || S.plans.find(p => p.id === id)?.title || '', parts: {}, jobs: 0 };
      if (!D.has(id)) {
        D.set(id, d);
        refresh(id);
      }
      d.parts[part] ??= 0;
      d.jobs++;
      paint();
    },
    prog(id, part, v) {
      const d = D.get(id);
      if (d) {
        d.parts[part] = Math.max(d.parts[part] || 0, Math.min(1, v));
        paint();
      }
    },
    stop(id, part) {
      const d = D.get(id);
      if (!d || (d.ended ||= new Set()).has(part)) return;
      d.ended.add(part);
      d.parts[part] = 1;
      d.jobs--;
      paint();
      const working = () => texting.has(id) || scanning.has(id);
      const say = () => {
        if (d.said || core(d) || D.get(id) !== d) return;
        if (working()) return setTimeout(say, 500);
        d.said = true;
        refresh(id);
        ready(id, d.title);
      }; // the essential parts are in: say so once
      const end = () => {
        if (d.jobs > 0 || D.get(id) !== d) return;
        if (working() || enriching.has(id)) return setTimeout(end, 1000); // texts, map extras or a sights search still going: keep the entry
        D.delete(id);
        paint();
        refresh(id);
        if (!d.said) {
          d.said = true;
          ready(id, d.title);
        }
      };
      if (part !== 'map' && !core(d)) setTimeout(say, 800); // 100 % shows for a moment
      if (d.jobs <= 0) setTimeout(end, 800);
    },
    poke() {
      paint();
    },
    drop(id) {
      D.delete(id);
      note = 0;
      paint();
    },
    // a trip was deleted (or the delete undone): the progress notification is drawn again, its "ready" one taken back
    forget(id) {
      if (id && readyId === id) {
        readyId = null;
        unNote(7102);
      }
      note = 0;
      paint();
    },
    done(id, part) {
      const d = D.get(id);
      if (d && part in d.parts) this.stop(id, part);
    },
  };
  // Finished: say so. In the app a short message (and the offline line ticks); left the app: one notification.
  async function ready(id, title) {
    if ([...D].some(([k, d]) => !GONE.has(k) && core(d))) return; // another trip still downloading: one message at the end is enough
    const p = GONE.has(id) ? null : await planOf(id);
    if (!p || p.texts !== 'ok' || p.legs.some(l => l.gapKm || !l.terrain)) return; // something is missing: the trip screen says what, no "ready" message
    if (document.hidden) {
      readyId = id;
      LNs()
        ?.schedule({
          notifications: [
            {
              id: S.planNote === id ? 7103 : 7102,
              title: t('readyOff'),
              body: title,
              schedule: { at: new Date(Date.now() + 500) },
            },
          ],
        })
        .catch(() => {});
      return;
    }
    toast(`<span class="tick">${I.check}</span><span>${t('readyOffT', esc(title))}</span>`);
    setTimeout(() => toast(), 2800);
    const a = $('.avsum .avi.offReady, .avsum .avi.offAlmost');
    if (a && S.plan?.id === id)
      a.animate([{ transform: 'scale(.4)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], {
        duration: 520,
        easing: 'cubic-bezier(.2,.9,.3,1.3)',
      });
  }
  function refresh(id) {
    // never while typing or with a sheet open
    if (document.activeElement?.matches?.('input') || !sheetEl.hidden) return;
    if (S.screen === 'home' || (S.screen === 'trip' && S.plan?.id === id)) go(S.screen, false);
  }
})();

// ---------- weather along the leg ----------
// Asked once per leg and departure (again after 2 h), stored with the trip for offline use.
const wxBusy = new Set();
async function wxFor(plan, i) {
  const L = plan?.legs[i],
    tr = L?.trains?.[L.ti || 0],
    k = plan?.id + ':' + i;
  if (!tr || !online() || wxBusy.has(k) || (L.wx && L.wx.key === tr.dep && Date.now() - L.wx.t < 2 * 3600e3)) return;
  wxBusy.add(k);
  try {
    const r = L.route,
      n = Math.min(8, Math.max(2, Math.round(r.len / 25000) + 1)),
      pts = [];
    for (let j = 0; j < n; j++) {
      const s = (r.len * j) / (n - 1),
        q = Math.min(r.n - 1, Math.round(s / r.step));
      pts.push({ s, lat: r.lat[q], lon: r.lon[q], t: timeAt(L, s) });
    }
    const sky = await legSky(pts);
    if (sky === null) return;
    L.wx = { key: tr.dep, t: Date.now(), n, bad: sky.bad, cloud: sky.cloud };
    if (S.plans.some(x => x.id === plan.id)) await savePlan(plan);
    if (S.screen === 'trip' && S.plan === plan && S.legI === i && sheetEl.hidden) go('trip', false);
  } finally {
    wxBusy.delete(k);
  }
}
// the note for the trip screen: "Fog expected around Cochem · some sights may be hidden" (nothing when the views are fine)
function wxNote(L) {
  const tr = L.trains?.[L.ti || 0],
    w = L.wx;
  if (!tr || !w || w.key !== tr.dep || !w.bad.length) return '';
  const kind = ['fog', 'snow', 'rain'].find(k => w.bad.some(b => b.kind === k)),
    of = w.bad.filter(b => b.kind === kind);
  const mid = of[Math.floor(of.length / 2)].s,
    stop = L.stops.filter(p => nm(p)).sort((a, b) => Math.abs(a.s - mid) - Math.abs(b.s - mid))[0];
  return `<p class="wx">${I.cloud}<span>${t('wx_' + kind)} ${of.length > w.n / 2 || !stop ? t('wxMost') : t('wxAround', esc(nm(stop)))} · ${t('wxHide')}</span></p>`;
}
// Which side the sun is on. Said only when the sky is not known to be overcast for this departure.
const OVERCAST = 80; // % cloud cover from which no sun is expected
const sunOut = L => {
  const tr = L?.trains?.[L.ti || 0];
  return !(L?.wx && tr && L.wx.key === tr.dep && L.wx.cloud >= OVERCAST);
};
// The side the sun is on for most of the ride, as seen from one seat: 'L', 'R', or '' (night, overcast, or it changes
// sides). P: one train of the trip (else the whole leg); rv: where the train changes direction.
function sunSeat(L, P, rv) {
  if (!L.trains?.[L.ti || 0] || !sunOut(L)) return '';
  const a = P ? P.a : 0,
    g = legSun(L.route, s => timeAt(L, s), {
      a,
      b: P ? P.b : L.route.len,
      seat: (side, s) => (rv.filter(q => q > a && q < s).length % 2 ? (side === 'L' ? 'R' : 'L') : side),
    });
  return g.L >= 0.5 && g.R <= 0.15 ? 'L' : g.R >= 0.5 && g.L <= 0.15 ? 'R' : '';
}
// After dark: the side the moon is on for most of the night part, as seen from one seat ({ side, lit }), or a clear dark
// night that is good for stars ({ stars: true }), or null. Only for rides mostly (a third or more) in the dark, and not
// when the sky is known to be overcast.
const CLEAR = 25; // % cloud cover up to which the night counts as clear
function moonSeat(L, P, rv) {
  if (!L.trains?.[L.ti || 0] || !sunOut(L)) return null;
  const a = P ? P.a : 0,
    g = legMoon(L.route, s => timeAt(L, s), {
      a,
      b: P ? P.b : L.route.len,
      seat: (side, s) => (rv.filter(q => q > a && q < s).length % 2 ? (side === 'L' ? 'R' : 'L') : side),
    });
  if (g.dark < 0.34) return null;
  const side = g.L >= 0.5 && g.R <= 0.15 ? 'L' : g.R >= 0.5 && g.L <= 0.15 ? 'R' : '';
  if (side) return { side, lit: g.lit };
  const tr = L.trains[L.ti || 0];
  return L.wx && L.wx.key === tr.dep && L.wx.cloud <= CLEAR && g.L + g.R < 0.2 ? { stars: true } : null;
}
const moonLine = m =>
  !m
    ? ''
    : m.stars
      ? `<p class="wx moon">${I.star}<span>${t('starsClear')}</span></p>`
      : `<p class="wx moon">${I.moon}<span>${t(m.side === 'L' ? 'moonL' : 'moonR')} · ${t('moonLit', Math.round(m.lit * 100))}</span></p>`;
// the line under the seat advice: the advised side is in the sun, or in the shade; with no advice, which side the sun is on
const sunLine = (sun, best) =>
  sun
    ? `<p class="wx sun">${I.sun}<span>${t(best ? (sun === best ? 'sunSame' : 'sunShade') : sun === 'L' ? 'sunL' : 'sunR')}</span></p>`
    : '';
