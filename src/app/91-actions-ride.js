// Kuck · actions · ride · What a tap does during a ride: seat, sights, stories, missed trains, the sheet.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
Object.assign(ACT, {
  stopInfo(el) {
    openSheet(S.plan.legs[S.legI].stops[+el.dataset.i], t('station'));
  },
  startRide: () => startRide(false),
  // the sample: while it plays the button reads "Stop" and stops it; "Next voice" stops the one playing and starts the next
  // the sample, in the app's language or (data-l) in another one with the voice chosen for it
  async voiceTest(el) {
    const l = el?.dataset?.l || '',
      same = S.vtest && (S.vtestL || '') === l;
    if (S.vtest) {
      S.vtest = 0;
      stopVoice();
      vtestBtn(false);
      if (same) return;
      await nap(120);
    }
    const n = (S.vtest = S.vtn = (S.vtn || 0) + 1);
    S.vtestL = l;
    vtestBtn(true);
    await speak(l ? tIn(l, 'vSample') : t('vSample'), l || S.set.lang);
    if (S.vtest === n) {
      S.vtest = 0;
      vtestBtn(false);
    }
  },
  voiceNext(el) {
    // try the phone's voices one after the other: selects the next one and plays the sample with it
    const l = el?.dataset?.l || '',
      sel = $(l ? `#voice-${l}` : '#voice');
    if (sel && sel.options.length > 1) {
      sel.selectedIndex = (sel.selectedIndex % (sel.options.length - 1)) + 1;
      if (l) (S.set.voices ||= {})[l] = sel.value;
      else S.set.voice = sel.value;
      saveSet();
    }
    S.vtest = 0;
    stopVoice();
    setTimeout(() => ACT.voiceTest(el), 120);
  },
  async stay(el) {
    // "I stay on the train here" / "I change here"
    const L = S.plan.legs[S.legI],
      n = el.dataset.n;
    L.stay ||= {};
    if (L.stay[n]) delete L.stay[n];
    else L.stay[n] = 1;
    const RL = S.ride && S.ride.pid === S.plan.id ? S.ride.legs[S.legI] : null;
    if (RL && RL !== L) RL.stay = { ...L.stay };
    await savePlan(S.plan);
    if (S.ride) S.ride.key = '';
    go('trip', false);
  },
  seat() {
    // how you sit: facing and window, set once per train
    const R = S.ride;
    if (!R) return;
    sheetEl.innerHTML = `<div class="menu seatm" id="seatm"><small class="cap">${t('winCap')}</small>${R.ask > Date.now() && R.askMsg ? `<p class="note left sm blue">${esc(R.askMsg)}</p>` : (b => (b ? `<p class="note left sm blue">${esc(b)}</p>` : ''))(seatNow())}
      ${segOpen('face', 2, R.back ? 1 : 0)}<button class="${R.back ? '' : 'on'}" data-a="face" data-v="0">${t('facingF')}</button><button class="${R.back ? 'on' : ''}" data-a="face" data-v="1">${t('facingB')}</button></div>
      ${segOpen('win', 3, ['', 'L', 'R'].indexOf(R.win || ''))}${['', 'L', 'R'].map(w => `<button class="${(R.win || '') === w ? 'on' : ''}" data-a="win" data-v="${w}">${t('win' + (w || 'B'))}</button>`).join('')}</div>
      <p class="note left sm">${t('seatDir')}</p><button class="cta" data-a="seatDone">${t('done')}</button></div>`;
    sheetEl.classList.add('small');
    sheetEl.hidden = false;
  },
  // "Done" answers the question after a change too: you sit as shown, nothing had to be switched
  seatDone() {
    const R = S.ride;
    if (R && R.ask) {
      R.ask = 0;
      R.key = '';
    }
    ACT.closeSheet();
    if (R) renderRide(true);
  },
  face(el) {
    S.ride.back = el.dataset.v === '1';
    S.ride.ask = 0;
    renderRide(true);
    if ($('#seatm')) ACT.seat();
  },
  win(el) {
    S.ride.win = el.dataset.v || null;
    S.ride.ask = 0;
    renderRide(true);
    if ($('#seatm')) ACT.seat();
  },
  // "What's that?": what is in view right now (or just was / is about to be), your side first, best first
  map() {
    S.mapMode = 'ahead';
    drawMap();
  },
  mapMode(el) {
    S.mapMode = el.dataset.v;
    drawMap();
  },
  mapSight(el) {
    const R = S.ride,
      L = R ? R.legs[R.i] : S.plan.legs[S.legI],
      x = L.sights[+el.dataset.i];
    if (x) {
      S.mapOn = null;
      openSheet(x);
    }
  },
  rideSight(el) {
    const R = S.ride,
      x = R?.legs[R.i]?.sights.find(o => String(o.id) === el.dataset.id);
    if (x) openSheet(x);
  }, // a skipped sight in the ride's "Later" list: its page, with "Include again"
  sightInfo(el) {
    const x = S.plan.legs[S.legI].sights[+el.dataset.i];
    if (x) openSheet(x);
  },
  async skipSight() {
    const x = S.sheetX;
    if (x && legOf(x)) {
      sheetEl.hidden = true;
      await toggleOff(x);
    }
  }, // skip or include again; stored with the trip
  whats() {
    if (!rideView()) return;
    S.whatsIds = null;
    sheetEl.innerHTML = `<div class="menu whatsl"><small class="cap">${t('whats')}</small><b class="t2">${t('inView')}</b><div class="wlist"></div>
      <button class="item muted" data-a="closeSheet"><span>${t('close')}</span></button></div>`;
    sheetEl.classList.add('small');
    sheetEl.hidden = false;
    whatsRefresh(true);
    const w = sheetEl.querySelector('.whatsl');
    for (const ev of ['pointerdown', 'pointermove', 'scroll'])
      w.addEventListener(
        ev,
        () => {
          S.whatsTouch = Date.now();
        },
        { passive: true },
      );
  },
  whatIs(el) {
    const x = S.whats?.find(o => String(o.id) === el.dataset.id);
    if (!x) return;
    closeMenu();
    openSheet(x);
  },
  place() {
    const V = rideView();
    if (V.stop) openSheet(V.stop, t('atStation'));
    else if (V.town) openSheet(V.town, t('passing'));
  },
  openNext() {
    const V = rideView();
    if (V?.next) openAlert(V.next, false);
  },
  browse(el) {
    // step through earlier and later sights of this leg without losing the live ride
    const R = S.ride,
      V = rideView(),
      L = V.L;
    if (!L.sights.length) return;
    // kept as the sight's id, not its place in the list, so a rebuilt list cannot move it; from live, ‹ goes to the
    // last sight already passed (also when nothing is coming into view right now)
    const ahead = L.sights.findIndex(x => x.s1 > V.s),
      fr = ahead < 0 ? L.sights.length : ahead;
    const cur = V.br ? L.sights.indexOf(V.br) : V.live ? L.sights.indexOf(V.live) : +el.dataset.d < 0 ? fr : fr - 1;
    R.browse = L.sights[Math.max(0, Math.min(L.sights.length - 1, cur + +el.dataset.d))].id;
    R.slide = +el.dataset.d;
    renderRide(true);
  },
  // seen / not seen by hand: "not seen" also keeps a passed sight from being counted again by itself
  markSeen(id, on, at) {
    const R = S.ride;
    if (!R || id == null) return;
    if (on) {
      R.seen.add(id);
      R.seenAt.set(id, at || Date.now());
      R.skip.delete(id);
    } else {
      R.seen.delete(id);
      R.seenAt.delete(id);
      R.skip.add(id);
    }
    saveRide(true);
  },
  brSeen() {
    const R = S.ride,
      V = rideView();
    if (!V?.br) return;
    tapFb();
    ACT.markSeen(V.br.id, !R.seen.has(V.br.id));
    renderRide(true);
  },
  async sumSeen(el) {
    const m = S.sum,
      i = m.items[+el.dataset.k];
    if (!i) return;
    tapFb();
    i.seen = !i.seen;
    if (!i.seen) i.at = 0;
    else i.at ||= Date.now();
    if (m.peek || !m.saved) ACT.markSeen(i.id, i.seen, i.at);
    if (m.saved && !m.peek) {
      const h = S.hist.find(x => x.date === m.date && x.title === m.title);
      if (h) {
        h.items = m.items;
        await store.put('kv', 'hist', S.hist);
      }
    }
    // changed in place: drawing the screen again would replay every row's entrance
    el.setAttribute('aria-pressed', i.seen);
    el.firstElementChild.outerHTML = i.seen ? `<span class="blue">${I.check}</span>` : '<span class="ring"></span>';
    const sm = el.querySelector('small');
    if (sm) sm.textContent = i.at ? hm(new Date(i.at)) : i.side === 'B' ? '' : sideWord(i.side);
    const n = m.items.filter(x => x.seen && (m.lg == null || m.lg < 0 || x.leg === m.lg)).length,
      nEl = $('#sumN');
    if (nEl) {
      nEl.textContent = n;
      nEl.dataset.n = n;
    }
  },
  missYes() {
    missPick();
  },
  // arrival melody: step through the 25, and hear the one chosen (or one at random); a second tap stops it
  async arrPlay() {
    if (S.arrOn) {
      music.stop(true);
      S.arrOn = 0;
      return go(S.screen, false);
    }
    const len = await arrMelody(true);
    if (!len) return;
    S.arrOn = Date.now();
    go(S.screen, false);
    const me = S.arrOn;
    setTimeout(
      () => {
        if (S.arrOn === me) {
          S.arrOn = 0;
          if (S.screen === 'sound') go('sound', false);
        }
      },
      (len + 1.5) * 1000,
    );
  },
  // during the ride, on the change card: "I stay on this train" (or "I change here" again)
  async chgStay(el) {
    const R = S.ride,
      n = el.dataset.n;
    if (!R) return;
    const L = R.legs[R.i],
      P = S.plan?.id === R.pid ? S.plan.legs[R.i] : null;
    for (const x of [L, P])
      if (x) {
        x.stay ||= {};
        x.stay[n] = 1;
      }
    (R.missDone ||= new Set()).add(n);
    if (P) await savePlan(S.plan);
    R.key = '';
    renderRide(true);
    toast(`<span>${t('staySet', esc(n))}</span>`);
    setTimeout(() => toast(), 3000);
  },
  legPick(el) {
    missPick(+el.dataset.k);
  },
  missNo() {
    const V = rideView();
    if (V?.miss) {
      (S.ride.missDone ||= new Set()).add(V.miss.key);
      S.ride.key = '';
      renderRide(true);
    }
  },
  missTrain(el) {
    const o = S.ride?.missOpts;
    if (!o) return;
    const x = o.its[+el.dataset.k];
    missApply(o.m, x ? Date.parse(x.dep) : Date.now(), x ? null : tv('missOff'));
  },
  tripline() {
    tripLine();
  },
  toLive() {
    const R = S.ride,
      V = rideView(),
      L = V.L,
      a = L.sights.indexOf(V.br),
      b = L.sights.indexOf(V.live || V.next);
    R.slide = b < 0 || a < b ? 1 : -1;
    R.browse = null;
    renderRide(true);
  }, // slides the way of the live sight
  unmiss(el) {
    // settings, "Couldn't see": this sight may be suggested again (its kind counts as it did before the mark)
    const fb = S.set.fb;
    if (!fb?.missed) return;
    const m = fb.missed[+el.dataset.k];
    if (m == null) return;
    const row = el.closest('li'),
      k = Array.isArray(m) && fb.cat?.[m[4]];
    if (k && k.miss > 0) k.miss--;
    const done = () => {
      fb.missed = fb.missed.filter(x => x !== m);
      saveSet();
      go('hidden', false);
      toast(`<span>${t('unmissDone')}</span>`);
      setTimeout(() => toast(), 2200);
    };
    if (row && !calm.matches)
      row.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateX(40px)' },
        ],
        { duration: 220, easing: 'ease-in', fill: 'forwards' },
      ).onfinish = done;
    else done();
  },
  unmissAll() {
    ask(
      t('unmissAllQ', S.set.fb?.missed?.length || 0),
      t('unmissAll'),
      () => {
        const fb = S.set.fb;
        for (const m of fb.missed) {
          const k = Array.isArray(m) && fb.cat?.[m[4]];
          if (k && k.miss > 0) k.miss--;
        }
        fb.missed = [];
        saveSet();
        go('hidden', false);
      },
      t('close'),
      'eye',
    );
  },
  missedIt() {
    // "Couldn't see it": this sight drops in future plans; its kind counts a little less for you
    const R = S.ride,
      x = R.alert;
    if (!x) return;
    const fb = (S.set.fb ||= { cat: {}, missed: [] }),
      k = (fb.cat[x.cat] ||= { seen: 0, miss: 0 });
    k.miss++;
    const rt = R.legs[R.i]?.route,
      i = rt ? Math.min(rt.n - 1, Math.max(0, Math.round((x.s0 + x.s1) / 2 / rt.step))) : -1; // where on the track it could not be seen
    const at = x.at || (i < 0 ? null : [+rt.lat[i].toFixed(4), +rt.lon[i].toFixed(4)]);
    fb.missed = [
      ...fb.missed.filter(
        m =>
          !(Array.isArray(m) && m[0] === x.id && at && Math.abs(m[1] - at[0]) < 1e-3 && Math.abs(m[2] - at[1]) < 1e-3),
      ),
      at ? [x.id, at[0], at[1], x.name || '', x.cat, Date.now()] : x.id,
    ].slice(-500);
    saveSet();
    R.skip.add(x.id);
    R.seen.delete(x.id);
    R.seenAt.delete(x.id);
    closeAlert();
    renderRide(true);
    toast(`<span>${t('thanksFb')}</span>`);
    setTimeout(() => toast(), 2400);
  },
  seenIt() {
    tapFb();
    const R = S.ride;
    if (!R.seen.has(R.alert.id)) {
      const fb = (S.set.fb ||= { cat: {}, missed: [] }),
        k = (fb.cat[R.alert.cat] ||= { seen: 0, miss: 0 });
      k.seen++;
      saveSet();
      R.seen.add(R.alert.id);
      R.seenAt.set(R.alert.id, Date.now());
      R.skip.delete(R.alert.id);
    }
    closeAlert();
    renderRide(true);
    $('[data-a=sum]')?.classList.add('bump');
    Cap()
      ?.Plugins?.Haptics?.impact?.({ style: 'MEDIUM' })
      .catch?.(() => {});
  },
  dismiss() {
    const R = S.ride;
    if (R?.alert && R.T.s >= R.alert.s0) R.skip.add(R.alert.id);
    closeAlert();
    if (R) renderRide(true);
  },
  more() {
    openSheet(S.ride.alert);
  },
  async story(el) {
    const x = !sheetEl.hidden ? S.sheetX : S.ride?.alert,
      e = x && wikiOf(x);
    if (!e) return;
    if (e.more === undefined) {
      if (!online()) return popup(t('e_offline'), null, 'offline');
      el.innerHTML = `<i class="spin"></i>${t('tellMore')}`;
      await fetchMore([e]);
      if (S.plan && !S.ride?.live) store.put('kv', 'plan:' + S.plan.id, S.plan);
      if (e.more === undefined) {
        el.innerHTML = storyLabel(x, e);
        return popup(t('e_offline'), null, 'offline');
      }
    }
    const parts = e.more;
    if (!parts.length) {
      el.remove();
      return;
    }
    if (foreign(e) && !(await canSpeak(e.lang))) {
      el.innerHTML = storyLabel(x, e);
      return popup(t('noVoice', langName(e.lang)), null, 'voice');
    }
    storyGo(x, !!el.dataset.all);
    delete el.dataset.all;
    el.innerHTML = storyLabel(x, e);
    syncPlay();
  },
  // the rest of the story, one part after the other: during a part ("Play all") it goes on to the end; else it starts
  storyAll(el) {
    const c = ST.cur;
    if (c?.story && c.x && !c.cut) {
      c.all = true;
      syncPlay();
      return;
    }
    const b = $('#sheet [data-a=story]');
    if (b) {
      b.dataset.all = '1';
      ACT.story(b);
    }
  },
  // "Read more": the whole text on the same page, as far as the voice can tell it (the introduction and every story part)
  async readOn(el) {
    const x = S.sheetX,
      e = x && wikiOf(x);
    if (!e) return;
    if (S.readOn === wikiKey(x)) {
      S.readOn = null;
      return openSheet(x, S.sheetT);
    }
    if (e.more === undefined) {
      if (!online()) return popup(t('e_offline'), null, 'offline');
      el.innerHTML = `<i class="spin"></i>${t('readMore')}`;
      await fetchMore([e]);
      if (S.plan && !S.ride?.live) store.put('kv', 'plan:' + S.plan.id, S.plan);
    }
    S.readOn = wikiKey(x);
    await openSheet(x, S.sheetT);
  },
  // Listen, and Stop while something about this sight is being said. A text that exists only in another language is
  // read by a voice for that language if the phone has one; if not, only the name and the facts are said.
  async listen() {
    const x = !sheetEl.hidden ? S.sheetX : S.ride?.alert,
      e = x && wikiOf(x);
    if (!e) return;
    if (ST.cur && ST.cur.x === x) {
      cutStory();
      next();
      return;
    }
    const body = e.extract
        .split(/(?<=[.!?])\s+/)
        .slice(0, 3)
        .join(' '),
      head = [label(x), ...(descOf(e, x) ? [descOf(e, x)] : []), ...factList(x)].join('. ');
    if (!foreign(e)) return tell(x, [e.title, ...factList(x), body].join('. '), x.score >= 9, { prio: 100 });
    const ok = await canSpeak(e.lang);
    if (!ok) (toast(`<span>${t('noVoice', langName(e.lang))}</span>`), setTimeout(() => toast(), 4500));
    tell(x, head, x.score >= 9, { prio: 100, then: ok ? { text: body, lang: e.lang } : null });
  },
  // a tap on the photo shows it large (whole, on a dark ground over the alert); another tap makes it small again
  aZoom() {
    alertEl.classList.toggle('phzoom');
  },
  aPhoto() {
    S.set.aphoto = S.set.aphoto === false;
    saveSet();
    alertEl.classList.toggle('nophoto', !S.set.aphoto);
    alertEl.classList.remove('phzoom');
    $('#alert .aphb')?.setAttribute('aria-pressed', String(S.set.aphoto));
    fitPhoto();
  },
  nowStop() {
    ST.wait = null;
    cutStory();
    syncPlay();
  },
  nowOpen() {
    const x = ST.cur?.x;
    if (!x) return;
    if (S.ride && S.ride.alert === x) return;
    openSheet(x);
  },
  closeSheet() {
    sheetEl.hidden = true;
    sheetEl.classList.remove('small');
  }, // what you asked to hear goes on; the pill (nowPill) can stop it
});
