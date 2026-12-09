// Kuck · actions · history · Ending a ride, the summary, backups, history and deleting trips.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
Object.assign(ACT, {
  sum() {
    const R = S.ride;
    S.sum = {
      title: R.live ? t('live') : S.plan.title,
      ...rideItems(R, false),
      ...rideMeta(R),
      path: ridePath(R),
      saved: true,
      peek: true,
    };
    go('summary');
  },
  sumLeg(el) {
    S.sum.lg = +el.dataset.i;
    go('summary', false);
  },
  // A backup file: the rides with what was seen, the settings, the recent stations and the saved routes (as stations and
  // time), as one readable text file. It goes to the phone's share menu (save to files, a cloud drive, e-mail).
  async backup(el) {
    const made = new Date(),
      text = JSON.stringify(await backupData(made)),
      name = `kuck-backup-${isoLocal(made).slice(0, 10)}.json`,
      P = Cap()?.Plugins;
    el.disabled = true;
    try {
      if (native() && P?.Filesystem && P?.Share) {
        const f = await P.Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
        await P.Share.share({ title: name, files: [f.uri] });
        bkMade(made);
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        bkMade(made);
      }
    } catch (e) {
      if (!/cancel/i.test(String(e?.message))) popup(t('backupFail'), null, 'restore');
    } finally {
      el.disabled = false;
    }
  },
  restorePick() {
    const f = $('#bkfile');
    if (f) {
      f.value = '';
      f.click();
    }
  },
  // another trip is open while a ride runs: one question, then this trip takes over
  switchRide() {
    const R = S.ride;
    if (!R) return startRide(false);
    ask(
      t('switchAsk', R.live ? t('live') : R.title || ''),
      t('switchYes'),
      () => {
        stopRide();
        startRide(false);
      },
      t('keepRiding'),
      'swap',
    );
  },
  endAsk() {
    if (!S.ride) return go('home');
    ask(t('endQ'), t('stop'), () => ACT.endRide(), t('keepRiding'), 'stop');
  },
  toastOk() {
    toast();
  },
  popYes() {
    const f = S.popYes;
    S.popYes = null;
    S.popNo = null;
    popClose();
    f?.();
  },
  endRide() {
    setTimeout(() => {
      if (S.sum?.arrived) arrMelody();
    }, 400); // the whole ride done: the arrival melody, as the line starts to draw
    const ridden = S.ride && !S.ride.live ? ridePath(S.ride) : null;
    const R = S.ride;
    if (!R) return go('home');
    clearInterval(R.timer);
    R.gps?.stop();
    R.motion?.stop();
    awake(false);
    ST.wait = null;
    cutStory();
    closeAlert();
    sheetEl.hidden = true;
    // the whole ride done: on the last leg and at (or within 1.5 km of) its end
    const last = R.legs[R.legs.length - 1],
      done = !R.live && R.i === R.legs.length - 1 && (R.T?.s ?? 0) >= (last?.route.len ?? Infinity) - 1500;
    S.sum = {
      path: ridden,
      title: R.live ? t('live') : R.title || S.plan.title,
      date: Date.now(),
      km: Math.round(R.km + (done ? last.route.len : R.T ? R.T.s : 0) / 1000),
      ...rideItems(R, done),
      ...rideMeta(R),
      arrived: done && ridden ? nm(last.to) || last.to.name : null,
    };
    // photos of the sights seen (best first, each place once): kept with the ride, shown sliding in at the arrival
    {
      const seenX = R.legs
          .flatMap(L => L.sights)
          .filter(x => R.seen.has(x.id))
          .sort((a, b) => (b.score || 0) - (a.score || 0)),
        done = new Set(),
        ph = [];
      for (const x of seenX) {
        const img = wikiOf(x)?.img,
          n = label(x);
        if (!img || done.has(n)) continue;
        done.add(n);
        ph.push({ name: n, img });
        const it = S.sum.items.find(i => i.id === x.id);
        if (it) it.img = img;
        if (ph.length >= 10) break;
      }
      S.sum.photos = ph;
    }
    // each sight's text and picture as they were on this ride (without the long story parts), so the trip can be read again later
    {
      const byId = new Map(R.legs.flatMap(L => L.sights).map(x => [x.id, x]));
      for (const it of S.sum.items) {
        const x = byId.get(it.id),
          e = x && wikiOf(x);
        if (e)
          it.w = {
            title: e.title,
            extract: e.extract,
            desc: e.desc,
            img: e.img,
            credit: e.credit,
            url: e.url,
            lang: e.lang,
            more: [],
          };
      }
    }
    {
      const ps = last ? parts(last) : [],
        tr = last?.trains?.[last.ti || 0];
      S.sum.byBus = S.forceBus ?? (ps.length ? !!ps.at(-1).bus : !!(tr?.bus && !tr.rail));
    } // forceBus: for the previews; a live ride has no planned legs
    supCount(R);
    S.ride = null;
    unNote(7, ...AHEAD);
    store.del('kv', 'ride').catch(() => {});
    go('summary'); // ended: nothing to continue
    // ridden to its end: the saved route was for this departure, so it leaves Saved routes (the trip itself goes to History)
    if (S.sum.arrived && S.plan?.id) dropPlan(S.plan.id).catch(() => {});
  },
  async saveTrip() {
    await saveSum();
    go('history');
    planRecapNote();
  },
  // "and 2 more" under the new milestone: the trip is saved (milestones count saved trips), then Milestones opens
  async mileMore() {
    await saveSum();
    planRecapNote();
    go('miles');
  },
});
// the finished ride joins the history
async function saveSum() {
  if (S.sum.saved) return;
  const m = S.sum,
    g = m.cc ? { cc: m.cc, bx: m.bx || 0 } : await tripGeo(m.path).catch(() => ({ cc: [], bx: 0 }));
  S.hist.unshift({
    cc: g.cc,
    bx: g.bx,
    bus: !!m.byBus,
    date: m.date,
    title: m.title,
    km: m.km,
    items: m.items,
    path: m.path,
    photos: m.photos,
    t0: m.t0,
    t1: m.t1,
    st: m.st,
    pl: m.arrived ? m.pl : null,
    trains: m.trains,
    stops: m.stops,
    from: m.from,
    to: m.to,
  });
  S.sum.saved = true;
  stampNew(S.hist[0]); // a new stamp in the scenic lines passport, if this ride went along one
  await store.put('kv', 'hist', S.hist);
}
Object.assign(ACT, {
  async shareMap(el) {
    // the map of all trips as a picture, to the phone's share menu
    const H = S.hist,
      n = new Set(H.flatMap(h => h.items.filter(i => i.seen).map(i => i.name))).size,
      km = H.reduce((a, h) => a + (h.km || 0), 0);
    const c = await drawTripsCard(
      H,
      {
        kicker: t('mapKick'),
        title: t('mapTitle'),
        stats: `${H.length} ${t('trips')} · ${km} km · ${n} ${t('sights')}`,
        brand: 'Kuck',
        line: t('cardLine'),
      },
      isSup() && MAPSTYLE[S.set.mapStyle] ? MAPSTYLE[S.set.mapStyle] : LIGHT,
    );
    await sharePng(el, c, 'kuck-trips.png', t('mapTitle'), t('mapText'));
  },
  async shareCard(el) {
    // the ride card as a picture, to the phone's share menu
    await FONTS;
    const m = S.sum,
      seen = m.items.filter(i => i.seen).length;
    const c = ticketOn()
      ? drawTicket(ticketData(m))
      : await drawCard(m, {
          kicker: t('cardKick'),
          title: m.title,
          date: m.date ? day(m.date) : '',
          when: [rideWhen(m), m.km ? m.km + ' km' : ''].filter(Boolean).join(' · '),
          trains: (m.trains || []).join('  ·  '),
          from: m.from,
          to: m.to,
          stops: m.stops,
          stats: m.items.length ? t('ofSeen', seen, m.items.length) : '',
          seenTitle: t('cardBest'),
          brand: 'Kuck',
          line: t('cardLine'),
        });
    await sharePng(el, c, `kuck-ride-${m.date || Date.now()}.png`, m.title, t('cardText', m.title));
  },
  async gpsSettings() {
    const K = native() ? Cap()?.Plugins?.KeepAlive : null;
    if (S.ride?.gpsOff === 'gpsOff' && K?.locationSettings) await K.locationSettings();
    else await S.ride?.gps?.settings?.();
  },
  wmapFit() {
    drawWmap(true);
  },
  histTab(el) {
    S.histTab = el.dataset.v;
    go('history', false);
  },
  histCat(el) {
    S.histCat = el.dataset.k;
    go('history', false);
  },
  sumInfo(el) {
    const i = S.sum?.items[+el.dataset.k];
    if (i?.w) openSheet({ id: i.id, name: i.name, cat: i.cat, side: i.side, lat: i.lat, lon: i.lon, _w: i.w });
  },
  histSight(el) {
    const i = S.hist.flatMap(h => h.items).find(o => o.name === el.dataset.n && o.w);
    if (i) openSheet({ id: i.id, name: i.name, cat: i.cat, side: i.side, lat: i.lat, lon: i.lon, _w: i.w });
  },
  openHist(el) {
    const h = S.hist[+el.dataset.i];
    S.sum = { ...h, saved: true, src: h };
    go('summary');
  },
  delTrip() {
    const h = S.sum?.src;
    if (h) askDelTrip(h, () => go('history'));
  },
  clearHist() {
    ask(
      t('clearQ', S.hist.length),
      t('clearYes'),
      async () => {
        memClear().catch(() => {});
        S.hist = [];
        await store.put('kv', 'hist', S.hist);
        go('history', false);
        planRecapNote();
      },
      t('keepThem'),
      'trash',
    );
  },
});

// What a backup holds: the rides with what was seen, the settings, the recent stations and the saved routes (as the
// stations and the time: their map, sights and texts, 1-5 MB each, are downloaded again when one is opened).
async function backupData(made = new Date()) {
  const { sched, askedNote, ...set } = S.set;
  const trips = (
    await Promise.all(
      S.plans.map(async e => {
        if (e.bk) return { title: e.title, dep: e.dep, st: e.bk.st };
        const p = await planOf(e.id).catch(() => null);
        return p?.legs?.length
          ? { title: e.title, dep: e.dep, st: [p.legs[0].from, ...p.legs.map(l => l.to)].map(slimSt) }
          : null;
      }),
    )
  ).filter(Boolean);
  return { app: 'kuck', kind: 'backup', v: 2, made: made.toISOString(), hist: S.hist, set, recent: S.recent, trips };
}

// A backup file was handed to the share menu (or downloaded): its date is shown, and the reminder waits again.
function bkMade(made) {
  S.set.bkAt = made.getTime();
  saveSet();
  if (S.screen !== 'data') return;
  const card = $('.bkdue');
  if (!card || matchMedia('(prefers-reduced-motion: reduce)').matches) return go('data', false);
  // the reminder steps back and folds away before the screen shows the new date
  card.style.height = card.offsetHeight + 'px';
  card.classList.add('out');
  setTimeout(() => S.screen === 'data' && go('data', false), 320);
}
// Time for a backup file: some rides kept, and none saved yet or the last over BK_DAYS days ago.
const BK_DAYS = 30;
const bkDue = () => S.hist.length >= 3 && (!S.set.bkAt || Date.now() - S.set.bkAt > BK_DAYS * 864e5);
// a date as on the data screen: with the time when it is today
function bkWhen(ms) {
  const d = new Date(ms),
    today = d.toDateString() === new Date().toDateString();
  return today
    ? t('bkToday', d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }))
    : d.toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' });
}
