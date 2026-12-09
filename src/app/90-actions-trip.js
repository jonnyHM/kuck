// Kuck · actions · trip · What a tap does while finding and planning a trip (ACT, first part), and shared helpers.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- actions ----------
const vtestBtn = on => {
  for (const b of document.querySelectorAll('[data-a=voiceTest]')) {
    const me = on && (b.dataset.l || '') === (S.vtestL || '');
    b.classList.toggle('playing', me);
    b.innerHTML = b.dataset.l ? (me ? I.stopSq : I.play) : (me ? I.stopSq : I.play) + t(me ? 'stopPlay' : 'vTest');
  }
};
// The arrival melody, played grand: one of the 25 at random (never the last one again); none
// when it is switched off, or when alerts are silent (unless it is the sample asked for in Settings).
async function arrMelody(sample) {
  if (S.set.arrMel === 'off' || (!sample && tellMode() === 'off' && !S.set.beep)) return 0; // no sound at all chosen: no arrival melody either      // always one of the 25 at random
  // the hidden ones, for rides that end in Luxembourg: 1 in 8 one of the five settings of De Feierwon (Michel Lentz,
  // 1859, the song of Luxembourg's first railway), another 1 in 8 the Jangeli (an original steam-train polka)
  const end = S.sum?.path?.at(-1),
    dice = Math.random();
  if (!sample && S.sum?.arrived && end && dice < 0.25) {
    try {
      await loadCountries();
      if (countryAt(end[0], end[1])?.id === 'LU') return dice < 0.125 ? music.feierwon() : music.jangeli();
    } catch {
      /* no outlines: a normal one */
    }
  }
  let k = Math.floor(Math.random() * 25);
  if (k === S.arrLast) k = (k + 1 + Math.floor(Math.random() * 24)) % 25;
  S.arrLast = k;
  return music.play({ cat: 'arrive', id: 'arrive' }, true, 25 + k);
}
// "13:33 → 16:58 · 3 h 25 min": from the first train's departure to the end, and how long it took
function rideWhen(m) {
  if (!m.t0 || !m.t1) return '';
  const d = Math.max(0, Math.round((m.t1 - m.t0) / 60000)),
    h = Math.floor(d / 60);
  return `${hm(new Date(m.t0))} → ${hm(new Date(m.t1))} · ${h ? `${h} h ${String(d % 60).padStart(2, '0')}` : t('min', d)}`;
}
// a drawn picture to the phone's share menu (app: saved to the cache, then shared; browser: Web Share, else download)
async function sharePng(el, c, name, title, text) {
  const data = c.toDataURL('image/png'),
    P = Cap()?.Plugins;
  if (el) el.disabled = true;
  try {
    if (native() && P?.Filesystem && P?.Share) {
      const f = await P.Filesystem.writeFile({ path: name, data: data.split(',')[1], directory: 'CACHE' });
      await P.Share.share({ title, text, files: [f.uri] });
    } else {
      const file = new File([await (await fetch(data)).blob()], name, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title, text });
      else {
        const a = document.createElement('a');
        a.href = data;
        a.download = name;
        a.click();
      }
    }
  } catch {
    /* share closed */
  } finally {
    if (el) el.disabled = false;
  }
}
const ACT = {
  go: el => go(el.dataset.to),
  addStop() {
    S.stops.splice(S.stops.length - 1, 0, { text: '', st: null });
    go('home', false);
    warmUp();
  },
  rmStop(el) {
    S.stops.splice(+el.dataset.i, 1);
    go('home', false);
    warmUp();
  },
  jobOpen(el) {
    const j = [...JOBS.values()].find(j => j.id === +el.dataset.j);
    if (j) playJob(j);
    else go('home', false);
  },
  jobStop(el) {
    const j = [...JOBS.values()].find(j => j.id === +el.dataset.j);
    if (j) stopJob(j);
    go('home', false);
  },
  pick(el) {
    clearTimeout(deb);
    S.ask++;
    const i = +el.dataset.i,
      st = S.sug[i][+el.dataset.k];
    S.stops[i] = { text: st.name, st };
    remember(st);
    go('home', false);
    nextField(i);
    warmUp();
  },
  delRecent(el) {
    const i = +el.dataset.i;
    S.recent = S.recent.filter((_, k) => k !== +el.dataset.k);
    store.put('kv', 'recent', S.recent);
    $(`input[data-i="${i}"]`)?.focus();
    showSug(i, S.recent, t('recent'));
  },
  clearStop(el) {
    const i = +el.dataset.i;
    S.stops[i] = { text: '', st: null };
    go('home', false);
    warmUp();
    $(`input[data-i="${i}"]`)?.focus();
  },
  // "My position": the nearest station into the first field. A recent fix is used at once, else rough and precise fixes
  // race; gives up after 8 s.
  myPos() {
    const b = $('[data-a=myPos]');
    if (!b) return;
    if (ACT.myPos.run) {
      ACT.myPos.run.cancel();
      return;
    }
    const run = (ACT.myPos.run = {
        done: false,
        cancel() {
          end();
        },
      }),
      ids = [];
    const end = () => {
      if (run.done) return false;
      run.done = true;
      ACT.myPos.run = null;
      clearTimeout(run.t);
      for (const id of ids) navigator.geolocation?.clearWatch?.(id);
      const e = $('[data-a=myPos]');
      if (e) {
        e.classList.remove('locating');
        e.setAttribute('aria-label', t('myPos'));
      }
      return true;
    };
    const fail = k => {
      if (end()) popup(t(k), null, 'gps');
    };
    b.classList.add('locating');
    b.setAttribute('aria-label', t('locating'));
    const got = async (lat, lon) => {
      if (run.got) return;
      run.got = true;
      clearTimeout(run.t);
      for (const id of ids) navigator.geolocation?.clearWatch?.(id);
      const st = await Promise.race([
        net.nearestStation(lat, lon).catch(() => null),
        new Promise(r => setTimeout(() => r(null), 7000)),
      ]);
      if (run.done) return;
      if (!st) return fail(online() ? 'noNear' : 'e_offline');
      end();
      S.stops[0] = { text: st.name, st };
      go('home', false);
      warmUp();
      const e = $('[data-a=myPos]'),
        inp = $('input[data-i="0"]')?.closest('.inp'); // it lands: the button pops, the name slides in
      e?.classList.add('located');
      setTimeout(() => $('[data-a=myPos]')?.classList.remove('located'), 900);
      if (!calm.matches)
        inp?.animate(
          [
            { transform: 'translateX(10px)', opacity: 0.3 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
    };
    if (S.here?.t && Date.now() - S.here.t < 180000) return got(S.here.lat, S.here.lon);
    if (!navigator.geolocation) return fail('locNone');
    run.t = setTimeout(() => fail('locSlow'), 8000);
    const ok = p => {
      S.here = { lat: p.coords.latitude, lon: p.coords.longitude, t: Date.now() };
      got(p.coords.latitude, p.coords.longitude);
    };
    let errs = 0;
    const err = e => {
      if (e?.code === 1) return fail('locNone');
      if (++errs >= 2) fail('locSlow');
    };
    navigator.geolocation.getCurrentPosition(ok, err, { enableHighAccuracy: false, timeout: 7500, maximumAge: 300000 });
    ids.push(
      navigator.geolocation.watchPosition(ok, err, { enableHighAccuracy: true, timeout: 7500, maximumAge: 30000 }),
    );
  },
  plan: doPlan,
  flipStops(el) {
    // the station fields trade places smoothly; the arrows turn
    const key = o => KEY.get(o) || (KEY.set(o, ++KEY.n), KEY.get(o)),
      old = new Map(
        S.stops.map((o, i) => [key(o), $(`input[data-i="${i}"]`)?.closest('.inp')?.getBoundingClientRect()]),
      );
    S.stops.reverse();
    go('home', false);
    warmUp();
    S.stops.forEach((o, i) => {
      const e = $(`input[data-i="${i}"]`)?.closest('.inp'),
        r0 = old.get(key(o));
      if (!e || !r0) return;
      const r1 = e.getBoundingClientRect();
      e.animate(
        [
          { transform: `translateY(${r0.top - r1.top}px)`, zIndex: 2 },
          { transform: 'none', zIndex: 2 },
        ],
        { duration: 480, easing: 'cubic-bezier(.3,.9,.3,1.1)' },
      );
    });
    $('[data-a=flipStops] svg')?.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(180deg)' }], {
      duration: 480,
      easing: 'cubic-bezier(.3,.9,.3,1.1)',
    });
  },
  async flipPlan(el) {
    // return trip: the stored track backwards; online also the trains of that direction
    if (S.busy) return;
    S.busy = true;
    if (el) el.innerHTML = '<i class="spin"></i>';
    try {
      const p = S.plan,
        legs = [];
      let when = S.when && S.when > Date.now() ? S.when : new Date();
      for (const l of [...p.legs].reverse()) {
        const r = await reverseLeg(l, { prefs: prefs(), dem, cover, lang: S.set.lang }, when);
        legs.push(r);
        const tr = r.trains?.[r.ti || 0];
        when = tr ? new Date(Date.parse(tr.arr) + 5 * 60000) : null;
      }
      const plan = {
        id: Date.now().toString(36),
        title: [legs[0].from.name, ...legs.map(l => l.to.name)].join(' → '),
        legs,
        wiki: p.wiki,
        made: Date.now(),
        texts: p.texts,
        textsLang: p.textsLang,
      };
      await savePlan(plan);
      S.plan = plan;
      S.legI = 0;
      S.dep = null;
      if (needsTexts(plan)) textsPlan(plan.id);
    } catch (e) {
      console.error(e);
    } finally {
      S.busy = false;
    }
    go('trip', false);
  },
  live: () => startRide(true),
  async openPlan(el) {
    const e = S.plans.find(x => x.id === el.dataset.id);
    if (e?.bk) {
      // a route from a backup: plan it again, at its time if that is still ahead, else from now
      if (!online()) return popup(t('bkOffline'), null, 'offline');
      const at = e.dep && Date.parse(e.dep) > Date.now() ? new Date(e.dep) : null;
      S.stops = e.bk.st.map(st => ({ text: st.name, st }));
      S.when = at;
      return doPlan();
    }
    if (planPast(e) && !el.dataset.asis) return replanAsk(e);
    const p = await planOf(el.dataset.id);
    if (p) {
      S.plan = p;
      S.legI = 0;
      S.dep = null;
      go('trip');
      if (choiceOld(p)) rechoosePlan(p.id); // planned with other settings: chosen again (then texts and checks follow)
      if (p.legs.some(legTodo)) enrichPlan(p.id);
      if (needsTexts(p)) textsPlan(p.id);
    }
  },
  async delPlan() {
    await dropPlan(S.plan.id);
    S.plan = null;
    go('home');
  },
  undoDel() {
    const u = S.undo;
    if (!u) return;
    clearTimeout(u.timer);
    S.undo = null;
    GONE.delete(u.entry.id);
    if (u.sched && !S.set.sched && Date.parse(u.sched.at) > Date.now()) {
      S.set.sched = u.sched;
      saveSet();
      notifyStart();
    }
    dl.forget();
    S.plans.splice(Math.min(u.at, S.plans.length), 0, u.entry);
    store.put('kv', 'plans', S.plans);
    toast();
    if (S.screen === 'home') go('home', false);
  },
  leg(el) {
    S.legI = +el.dataset.i;
    go('trip', false);
    app.scrollTop = 0;
  },
  part(el) {
    S.partI = +el.dataset.i;
    go('trip', false);
  },
  trains() {
    S.more = null;
    drawTrains();
  },
  allStops() {
    S.allStops = !S.allStops;
    go('trip', false);
  },
  async pickTrain(el) {
    // another train: the trip switches at once; sights along a new line are searched after, in the background
    if (S.busy) return;
    S.busy = true;
    const id = S.plan.id,
      i = S.legI;
    // the tap shows at once (the row is marked, a small wheel turns); the work starts after that frame is on screen
    for (const r of document.querySelectorAll('#trlist .trow')) {
      r.classList.toggle('sel', r === el);
      const m = r.querySelector('em');
      if (m) m.innerHTML = r === el ? '<i class="spin"></i>' : '';
    }
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
    try {
      const L = (S.plan.legs[i] = await useTrain(
        S.plan.legs[i],
        +el.dataset.i,
        { prefs: prefs(), dem, cover, lang: S.set.lang },
        null,
        true,
      ));
      S.dep = new Date(L.trains[L.ti].dep);
    } finally {
      S.busy = false;
    }
    sheetEl.hidden = true;
    go('trip', false);
    savePlan(S.plan).then(() => afterPick(id, i)); // stored after the screen has changed
  },
  async scanGaps(el) {
    if (S.busy) return;
    S.busy = true;
    el.innerHTML = `<i class="spin"></i> ${t('scanMore')}`;
    try {
      S.plan.legs[S.legI] = await fillLeg(S.plan.legs[S.legI], { prefs: prefs(), dem, cover, lang: S.set.lang });
      await savePlan(S.plan);
      if (needsTexts(S.plan)) textsPlan(S.plan.id);
    } catch {
      popup(t('e_offline'), () => ACT.scanGaps($('#scang') || document.createElement('i')), 'offline');
    } finally {
      S.busy = false;
    }
    go('trip', false);
  },
  avToggle() {
    S.avOpen = !S.avOpen;
    const a = $('.avail');
    if (a) {
      a.classList.toggle('open', S.avOpen);
      a.firstElementChild.setAttribute('aria-expanded', S.avOpen);
    }
  },
  tripMenu() {
    sheetEl.innerHTML = `<div class="menu"><button class="item" data-a="menuFlip">${I.swap}<span>${t('flip')}</span></button><button class="item red" data-a="menuDel">${I.trash}<span>${t('del')}</span></button><button class="item muted" data-a="closeSheet"><span>${t('close')}</span></button></div>`;
    sheetEl.classList.add('small');
    sheetEl.hidden = false;
  },
  menuFlip() {
    closeMenu();
    ACT.flipPlan($('[data-a=tripMenu]'));
  },
  menuDel() {
    closeMenu();
    const id = S.plan.id;
    S.plan = null;
    go('home');
    softDelete(id);
    go('home', false);
  },
  saveLater() {
    // already saved on the phone; this says so and brings you back to your saved routes
    closeMenu();
    const id = S.plan.id;
    go('home');
    toast(`${I.check} ${t('savedLater')}`);
    setTimeout(() => toast(), 2600);
    const row = $(`.swipe[data-id="${id}"] .item`);
    row?.animate([{ background: 'rgba(47,91,234,.14)' }, { background: 'transparent' }], {
      duration: 1600,
      easing: 'ease-out',
    });
  },
  popClose() {
    popClose();
  },
  popAgain() {
    const f = S.popAgain;
    popClose();
    f?.();
  },
  clearAll() {
    S.stops = [
      { text: '', st: null },
      { text: '', st: null },
    ];
    S.sug = [];
    go('home', false);
    warmUp();
    $('input[data-i="0"]')?.focus();
  },
  clearWhen() {
    S.when = null;
    go('home', false);
    warmUp();
  },
  async exact() {
    await LNs()
      ?.changeExactNotificationSetting?.()
      .catch(() => {});
    await recheckExact();
  }, // opens the phone's setting; the answer is read when you come back
  async modes(el) {
    // trains, buses and coaches, or both: one request, then the first connection is taken
    const m = el.dataset.v,
      id = S.plan.id,
      i = S.legI,
      L = S.plan.legs[i];
    if (S.busy || (L.modes || 'rail') === m) return;
    if (!net.allow('more')) return popup(quotaText(net.quota('more')), null, 'time');
    S.busy = true;
    el.innerHTML = '<i class="spin"></i>';
    try {
      const N = (S.plan.legs[i] = await switchModes(L, m, { prefs: prefs(), dem, cover, lang: S.set.lang }));
      S.dep = new Date(N.trains[N.ti].dep);
      await savePlan(S.plan);
      S.busy = false;
      go('trip', false);
      drawTrains();
      afterPick(id, i);
      if (legTodo(N)) enrichPlan(id);
    } catch (e) {
      S.busy = false;
      drawTrains();
      popup(
        t(e.message === 'none' ? (m === 'bus' ? 'noBus' : 'noConn') : 'e_offline'),
        null,
        e.message === 'none' ? (m === 'bus' ? 'bus' : 'train') : 'offline',
      );
    }
  },
  async mapTrack() {
    // no listed train fits: keep the line's track, drop the timetable (instant, no request)
    const id = S.plan.id,
      i = S.legI,
      L = S.plan.legs[i];
    if (L.ti === -1) return;
    S.plan.legs[i] = mapLeg(L);
    S.dep = null;
    await savePlan(S.plan);
    sheetEl.hidden = true;
    go('trip', false);
    if (!L.rails?.length && !L.trains?.[L.ti || 0]?.bus)
      railsLeg(S.plan.legs[i])
        .then(async rails => {
          // background: tracks around it for offline detours
          const p = await planOf(id);
          if (!p || !rails.length) return;
          p.legs[i].rails = rails;
          await savePlan(p);
        })
        .catch(() => {
          /* map servers busy: a detour is re-routed online instead */
        });
  },
  // Earlier or later trains, one request; a 1.5 s pause after each answer, and after repeated presses a time field
  // instead.
  async moreTrains(el) {
    if (S.busy || Date.now() < (S.more?.until || 0) || (S.more?.n || 0) >= MORE_MAX) return;
    if (!net.allow('more')) return popup(quotaText(net.quota('more')), null, 'time');
    S.busy = true;
    S.more = { n: (S.more?.n || 0) + 1, until: 0 };
    const early = el?.dataset?.d === '-1',
      box = $('#sheet');
    // while it asks: the label stays (no jump in width), the arrow nods its way, a light runs across the button
    for (const b of document.querySelectorAll('[data-a="moreTrains"]')) {
      b.disabled = true;
      b.classList.toggle('busy', b === el);
      if (b === el) b.setAttribute('aria-busy', 'true');
    }
    const before = new Map(
      [...document.querySelectorAll('#trlist .trow')].map(r => [r.dataset.k, r.getBoundingClientRect().top]),
    );
    let ok = false;
    try {
      S.plan.legs[S.legI] = await (early ? earlierTrains : laterTrains)(S.plan.legs[S.legI]);
      await savePlan(S.plan);
      ok = true;
    } catch (e) {
      if (e?.message === 'window' && early) popup(t('e_windowPast'), null, 'time');
      else if (e?.message === 'window' || e?.message === 'quota') popup(errText(e), null, 'time');
      else popup(t('e_offline'), () => ACT.moreTrains(el), 'offline');
    } finally {
      S.busy = false;
      S.more.until = Date.now() + 1500;
    }
    drawTrains();
    // the rows that were there stay where they were (with "Earlier" the new ones come in above them, so the list is
    // held still first), the new ones come in from their side one after the other; then the view moves to show them
    const rows = [...document.querySelectorAll('#trlist .trow')],
      fresh = rows.filter(r => !before.has(r.dataset.k)),
      keep = rows.find(r => before.has(r.dataset.k));
    if (box && keep) box.scrollTop += keep.getBoundingClientRect().top - before.get(keep.dataset.k);
    if (!calm.matches) {
      (early ? [...fresh].reverse() : fresh).forEach((r, k) =>
        r.animate(
          [
            { opacity: 0, transform: `translateY(${early ? -14 : 14}px)` },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 380, delay: 60 + k * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' },
        ),
      );
      for (const r of rows)
        if (!fresh.includes(r)) {
          const d = before.get(r.dataset.k) - r.getBoundingClientRect().top;
          if (Math.abs(d) > 1)
            r.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], {
              duration: 320,
              easing: 'cubic-bezier(.2,.8,.2,1)',
            });
        }
    }
    if (fresh.length && box) {
      const tgt = early ? fresh[0] : fresh.at(-1);
      setTimeout(
        () => tgt.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }),
        calm.matches ? 0 : 140,
      );
    }
    // after the answer: a short rest, shown as a line filling the button; then it is ready again (a small tick).
    // Nothing new found: the button shakes its head.
    const btns = [...document.querySelectorAll('[data-a="moreTrains"]')],
      me = btns[early ? 0 : 1];
    if (ok && !fresh.length && me && !calm.matches)
      me.animate(
        [
          { transform: 'none' },
          { transform: 'translateX(-5px)' },
          { transform: 'translateX(5px)' },
          { transform: 'translateX(-3px)' },
          { transform: 'none' },
        ],
        { duration: 360, easing: 'ease-in-out' },
      );
    if ((S.more?.n || 0) < MORE_MAX)
      for (const b of btns) {
        b.disabled = true;
        b.classList.add('rest');
      }
    setTimeout(() => {
      if (!sheetEl.hidden && $('#trlist'))
        for (const b of document.querySelectorAll('[data-a="moreTrains"]')) {
          b.disabled = (S.more?.n || 0) >= MORE_MAX;
          b.classList.remove('rest');
          if (!b.disabled && !calm.matches)
            b.animate([{ transform: 'scale(.97)' }, { transform: 'scale(1.02)' }, { transform: 'none' }], {
              duration: 260,
              easing: 'ease-out',
            });
        }
    }, 1550);
    if (S.more.n >= MORE_HINT)
      setTimeout(
        () => $('#trtime')?.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }),
        600,
      );
  },
  async trainsAt(el) {
    // the traveller typed a time: trains from then, one request
    const v = el.value ? new Date(el.value) : null;
    if (!v || isNaN(v) || S.busy) return;
    if (!net.allow('more')) return popup(quotaText(net.quota('more')), null, 'time');
    S.busy = true;
    el.disabled = true;
    try {
      S.plan.legs[S.legI] = await trainsAt(S.plan.legs[S.legI], v);
      await savePlan(S.plan);
      S.more = null;
    } catch (e) {
      popup(e?.message === 'window' || e?.message === 'quota' ? errText(e) : t('e_offline'), null, errIc(e));
    } finally {
      S.busy = false;
    }
    const L = S.plan.legs[S.legI];
    drawTrains();
    const k = L.jump ? L.trains.findIndex(tr => tr.dep === L.jump) : -1;
    if (k >= 0) $(`[data-a="pickTrain"][data-i="${k}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  },
};

// ---------- a saved route whose train has left ----------
// It stays saved (the same line may be ridden again) and is marked in the list. Opened, it offers to look up the trains
// again for a new time: the route, map, sights and texts stay, only the trains change. Every part of the trip keeps its
// place in the day: a second train that left 3 h after the first leaves 3 h after the new first one.
const planPast = e => !!e?.dep && !e.bk && Date.parse(e.dep) < Date.now() && S.ride?.pid !== e.id;
// the same time of day, next time it comes (today if still ahead, else tomorrow)
function nextSame(dep) {
  const d = new Date(dep),
    n = new Date();
  n.setHours(d.getHours(), d.getMinutes(), 0, 0);
  if (n < Date.now() + 10 * 60000) n.setDate(n.getDate() + 1);
  return n;
}
// the card shrinks a little and fades with the dimming, then the next step follows
function popOut(then) {
  const e = $('#pop'),
    c = e?.querySelector('.popcard');
  if (!c || calm.matches) return (popClose(), then());
  if (c.classList.contains('out')) return;
  c.classList.add('out');
  e.classList.add('popout');
  setTimeout(() => {
    e.classList.remove('popout');
    popClose();
    then();
  }, 340);
}
const rpText = d => `${day(d)} · ${hm(d)}`;
function replanAsk(e) {
  let el = $('#pop');
  if (!el) {
    document.body.insertAdjacentHTML('beforeend', '<div id="pop" role="alertdialog" aria-modal="true" hidden></div>');
    el = $('#pop');
  }
  S.replanId = e.id;
  el.innerHTML = `<div class="popcard">${popIcon('time')}<p>${t('replanQ')}</p><label class="trtime">${t('replanWhen')}<span class="inp whenf">${I.clock}<b id="rpshow">${rpText(nextSame(e.dep))}</b><input type="datetime-local" id="rptime" value="${isoLocal(nextSame(e.dep))}"></span></label><div class="row"><button class="pill line" data-a="replanAsIs">${t('replanAsIs')}</button><button class="pill" data-a="replanGo" data-net>${t('replanDo')}</button></div></div>`;
  S.popYes = null;
  S.popAgain = null;
  el.hidden = false;
}
Object.assign(ACT, {
  // from the trip screen of a route whose train has left
  replanOpen() {
    const e = S.plans.find(x => x.id === S.plan?.id);
    if (e) replanAsk(e);
  },
  replanAsIs() {
    popOut(() => {
      if (S.screen === 'trip' && S.plan?.id === S.replanId) return;
      const b = document.createElement('i');
      b.dataset.id = S.replanId;
      b.dataset.asis = '1';
      ACT.openPlan(b);
    });
  },
  async replanGo() {
    const v = new Date($('#rptime')?.value || NaN);
    if (isNaN(v) || S.busy) return;
    await new Promise(ok => popOut(ok));
    if (!online()) return popup(t('e_offline'), null, 'offline');
    const p = await planOf(S.replanId);
    if (!p) return;
    S.busy = true;
    toast(`<span class="busyclock">${I.clockSpin}${t('replanBusy')}</span>`);
    const ctx = { prefs: prefs(), dem, cover, lang: S.set.lang },
      depOf = L => Date.parse(L.trains?.[L.ti || 0]?.dep || L.mdep || 0),
      base = depOf(p.legs[0]) || +v,
      miss = [];
    try {
      for (let i = 0; i < p.legs.length; i++) {
        const L = p.legs[i],
          old = L.trains?.[L.ti || 0];
        if (!old || L.ti === -1) continue; // a part ridden on map tracks has no train to look up
        if (!net.allow('more')) throw new Error('quota');
        const at = +v + Math.max(0, depOf(L) - base),
          N = await trainsAt(L, new Date(at)),
          ahead = N.trains.map((x, k) => [x, k]).filter(([x]) => Date.parse(x.dep) >= at - 60000 && x !== old),
          k = (ahead.find(([x]) => x.label === old.label) || ahead[0])?.[1];
        if (k == null) {
          miss.push(`${L.from.name} → ${L.to.name}`);
          continue;
        }
        p.legs[i] = await useTrain(N, k, ctx, null, true);
      }
      await savePlan(p);
      if (S.set.sched?.id === p.id && Date.parse(S.set.sched.end) < Date.now()) {
        S.set.sched = null; // the old start-by-itself time is over
        saveSet();
      }
      p.legs.forEach((_, i) => afterPick(p.id, i)); // sights along a changed line, in the background
    } catch (e) {
      toast();
      S.busy = false;
      return popup(e?.message === 'window' || e?.message === 'quota' ? errText(e) : t('e_offline'), null, errIc(e));
    }
    S.busy = false;
    toast();
    S.plan = p;
    S.legI = 0;
    S.dep = null;
    go('trip');
    if (miss.length) popup(t('replanNone', miss.join(', ')), null, 'time');
    else {
      toast(`<span>${t('replanDone')}</span>`);
      setTimeout(() => toast(), 3000);
    }
  },
});
