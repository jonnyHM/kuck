// Kuck · schedule-delete · Rides that start by themselves, notifications, and deleting saved routes.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- start by itself ----------
// One trip can be set to start by itself. A notification comes 5 min before departure (tap it: the ride starts);
// if the app is open, the ride starts 3 min before departure. Only one ride runs at a time.
function planTimes(p) {
  const L0 = p.legs[0],
    t0 = L0.trains?.[L0.ti || 0],
    Ln = p.legs.at(-1),
    tn = Ln.trains?.[Ln.ti || 0],
    at = t0?.dep || L0.mdep;
  if (!at) return null;
  return {
    at,
    end:
      tn?.arr ||
      new Date(Date.parse(at) + (p.legs.reduce((a, l) => a + l.route.len, 0) / 25) * 1000 + 36e5).toISOString(),
  };
}
function autoRow(p) {
  const T = planTimes(p);
  if (!T || Date.parse(T.at) < Date.now() + 2 * 60000) return '';
  const s = S.set.sched,
    on = s?.id === p.id,
    other = !on && s && Date.parse(s.end) > Date.now() ? s : null;
  return `<label class="opt">${I.clock}<span><b>${t('autoStart')}</b><small>${hm(new Date(T.at))} · ${t('autoSub')}${other ? ' · ' + t('autoOther', esc(other.title)) : ''}</small></span><input type="checkbox" id="auto" ${on ? 'checked' : ''}></label>
    ${on && S.exactOff ? `<p class="avwhy">${t('exactOff')} <button class="link blue" data-a="exact">${t('exactBtn')}</button></p>` : ''}`;
}
const LNs = () => (native() ? Cap()?.Plugins?.LocalNotifications : null);
// Takes notifications back: waiting ones and ones already shown (the plugin's "cancel" leaves a shown one in place).
async function unNote(...ids) {
  const LN = LNs();
  if (!LN) return;
  const n = ids.map(id => ({ id }));
  await LN.cancel({ notifications: n }).catch(() => {});
  await LN.removeDeliveredNotifications?.({ notifications: n })?.catch?.(() => {});
}
async function notifyStart() {
  const LN = LNs(),
    s = S.set.sched;
  if (!LN) return;
  try {
    await unNote(8);
    if (!s) return;
    await LN.requestPermissions();
    S.exactOff = (await LN.checkExactNotificationSetting?.().catch(() => null))?.exact_alarm === 'denied';
    const at = Math.max(Date.now() + 5000, Date.parse(s.at) - 5 * 60000);
    await LN.schedule({
      notifications: [
        {
          id: 8,
          title: t('noteTitle'),
          body: s.title,
          schedule: { at: new Date(at), allowWhileIdle: true },
          extra: { plan: s.id },
        },
      ],
    });
  } catch {
    /* no notifications on this phone */
  }
}
// Back in the app (for example from the phone's settings, after allowing exact alarms): look again whether they are
// allowed; if that changed, schedule the notification again (now exact) and update the trip screen.
async function checkExact() {
  // are exact alarms allowed? (Android 14 denies them by default to newly installed apps)
  const LN = LNs();
  if (!LN || !native()) return false;
  return (S.exactOff = (await LN.checkExactNotificationSetting?.().catch(() => null))?.exact_alarm === 'denied');
}
async function recheckExact() {
  const LN = LNs();
  if (!LN) return;
  const was = S.exactOff,
    off = await checkExact();
  if (off === was) return;
  if (S.set.sched) await notifyStart();
  if (S.screen === 'trip' && sheetEl.hidden) go('trip', false);
  if (S.screen === 'sound') go('sound', false);
  if (!off) toast();
}
async function setAuto(on) {
  const p = S.plan,
    T = on && planTimes(p);
  S.set.sched = T ? { id: p.id, title: p.title, ...T } : null;
  saveSet();
  await notifyStart();
  if (S.screen === 'trip') go('trip', false);
}
async function autoCheck(lead = 3) {
  // lead: minutes before departure from which the ride starts
  const s = S.set.sched;
  if (!s) return;
  const now = Date.now();
  if (now > Date.parse(s.end)) {
    S.set.sched = null;
    saveSet();
    return;
  }
  if (S.ride || S.screen === 'gen') return; // one trip at a time
  if (now < Date.parse(s.at) - lead * 60000) return;
  const p = await store.get('kv', 'plan:' + s.id);
  S.set.sched = null;
  saveSet();
  notifyStart();
  if (!p) return;
  sheetEl.hidden = true;
  closeAlert();
  S.plan = p;
  S.legI = 0;
  S.dep = null;
  startRide(false);
}

// Errors and two-answer questions in a small popup; the safe answer is on the left, back or a tap outside picks it.
// Deleting one past trip; its milestones and recap follow from what is left.
function askDelTrip(h, after, kept) {
  ask(
    t('delTripQ', h.title || ''),
    t('delTripYes'),
    async () => {
      S.hist = S.hist.filter(x => x !== h);
      await store.put('kv', 'hist', S.hist);
      planRecapNote();
      after?.();
    },
    t('keepIt'),
    'trash',
  );
  S.popNo = kept || null;
}
function ask(msg, yes, fn, no, ic = 'warn') {
  let e = $('#pop');
  if (!e) {
    document.body.insertAdjacentHTML('beforeend', '<div id="pop" role="alertdialog" aria-modal="true" hidden></div>');
    e = $('#pop');
  }
  e.innerHTML = `<div class="popcard">${popIcon(ic)}<p>${esc(msg)}</p><div class="row"><button class="pill line" data-a="popClose">${esc(no)}</button><button class="pill" data-a="popYes">${esc(yes)}</button></div></div>`;
  S.popYes = fn;
  S.popAgain = null;
  e.hidden = false;
}
// The popup's icon says what kind of message it is; red for problems and deletions, amber for waiting, blue for
// information.
const POPIC = {
  warn: ['red', '!'],
  offline: ['grey', 'offline'],
  time: ['amber', 'clock'],
  trash: ['red', 'trash'],
  stop: ['red', 'stopSq'],
  swap: ['blue', 'swap'],
  restore: ['blue', 'down'],
  gps: ['blue', 'gps'],
  voice: ['blue', 'voice'],
  train: ['blue', 'train'],
  bus: ['blue', 'bus'],
  video: ['red', 'photo'],
  eye: ['blue', 'eye'],
  heart: ['blue', 'heart'],
};
const ICX = {
  offline: svg(
    '<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.5 4.25 4.25 0 0 1 17.25 18H7zM4 4l16 16"/>',
    22,
    1.8,
  ),
  voice: svg('<path d="M4 10v4h4l5 4V6L8 10H4zM16.5 8.5a5 5 0 0 1 0 7"/>', 22, 1.8),
};
function popIcon(ic) {
  const [col, name] = POPIC[ic] || POPIC.warn,
    g =
      name === '!' ? '!' : (ICX[name] || I[name] || '!').replace(/width="\d+" height="\d+"/, 'width="22" height="22"');
  return `<span class="popic ${col}" aria-hidden="true">${g}</span>`;
}
// Which icon fits an error from planning or the network
const errIc = e =>
  e?.message === 'quota' || e?.message === 'window'
    ? 'time'
    : ['timetable', 'overpass', 'search', 'network'].includes(e?.message) || e instanceof TypeError
      ? 'offline'
      : 'warn';
function popup(msg, again, ic = 'warn') {
  let e = $('#pop');
  if (!e) {
    document.body.insertAdjacentHTML('beforeend', '<div id="pop" role="alertdialog" aria-modal="true" hidden></div>');
    e = $('#pop');
  }
  e.innerHTML = `<div class="popcard">${popIcon(ic)}<p>${esc(msg)}</p><div class="row">${again ? `<button class="pill line" data-a="popClose">${t('close')}</button><button class="pill" data-a="popAgain">${t('tryAgain')}</button>` : `<button class="pill" data-a="popClose">${t('ok')}</button>`}</div></div>`;
  S.popAgain = again || null;
  e.hidden = false;
  Cap()
    ?.Plugins?.Haptics?.notification?.({ type: 'WARNING' })
    .catch?.(() => {});
}
const popOpen = () => $('#pop') && !$('#pop').hidden;
function popClose() {
  const e = $('#pop');
  if (e) e.hidden = true;
  S.popAgain = null;
  const no = S.popNo;
  S.popNo = null;
  if (no && S.popYes) no();
  S.popYes = null;
}
// A small sheet slides back down while the dimming fades. A copy plays that, so the sheet itself is closed at once and
// can be opened again straight away.
const closeMenu = () => {
  if (!sheetEl.hidden && sheetEl.classList.contains('small') && !calm.matches) {
    const g = sheetEl.cloneNode(true);
    g.classList.add('out');
    g.inert = true;
    sheetEl.after(g); // after the sheet: it is still the one #sheet finds
    setTimeout(() => g.remove(), 280);
  }
  sheetEl.hidden = true;
  sheetEl.classList.remove('small');
};
// After a train change: search the new line's missing stretches, then let the next legs follow (new trains from
// 5 min after this one arrives). The trip shows "searching" meanwhile and is usable throughout.
const scanning = new Set();
async function afterPick(id, i) {
  const ctx = { prefs: prefs(), dem, cover, lang: S.set.lang },
    get = () => planOf(id);
  scanning.add(id);
  dl.start(id, 'sights');
  redrawTrip(id);
  try {
    let p = await get();
    if (!p) return;
    if (p.legs[i].gapKm) {
      const L = await fillLeg(p.legs[i], ctx).catch(() => null);
      p = await get();
      if (L && p) p.legs[i] = L;
    }
    for (let j = i + 1; p && j < p.legs.length; j++) {
      const prev = p.legs[j - 1].trains?.[p.legs[j - 1].ti || 0];
      if (!prev || !net.allow('more')) break;
      const r = await retimeLeg(p.legs[j], new Date(Date.parse(prev.arr) + 5 * 60000), ctx).catch(() => null);
      if (r) p.legs[j] = r;
    }
    if (p) {
      await savePlan(p);
      if (needsTexts(p)) textsPlan(p.id);
      // another line (or a bus): the houses check, and a bus's road tunnels and bridges, are done again now, not only
      // when the trip is opened next
      if (p.legs.some(legTodo)) enrichPlan(p.id);
    }
  } finally {
    scanning.delete(id);
    dl.stop(id, 'sights');
    redrawTrip(id);
  }
}
const redrawTrip = id => {
  if (S.screen === 'trip' && S.plan?.id === id && sheetEl.hidden) go('trip', false);
};
// ---------- deleting saved routes ----------
async function dropPlan(id) {
  if (S.set.sched?.id === id) {
    S.set.sched = null;
    saveSet();
    notifyStart();
  }
  await store.del('kv', 'plan:' + id);
  LIVE.delete(id);
  dl.drop(id);
  S.plans = S.plans.filter(p => p.id !== id);
  await store.put('kv', 'plans', S.plans);
}
// Swiped away: gone from the list at once; really deleted after 5 s unless "Undo" is tapped.
function softDelete(id) {
  if (S.undo) {
    clearTimeout(S.undo.timer);
    dropPlan(S.undo.entry.id);
  }
  const at = S.plans.findIndex(p => p.id === id),
    entry = S.plans[at];
  if (!entry) return;
  S.plans.splice(at, 1);
  store.put('kv', 'plans', S.plans);
  GONE.add(id);
  // its notifications go at once, not after the 5 s: the "trip starts" one (waiting or shown), "ready offline", and its share of the progress one
  const sched = S.set.sched?.id === id ? S.set.sched : null;
  if (sched) {
    S.set.sched = null;
    saveSet();
    notifyStart();
  }
  dl.forget(id);
  if (S.planNote === id) {
    S.planNote = null;
    unNote(7103);
  }
  S.undo = {
    entry,
    at,
    sched,
    timer: setTimeout(() => {
      S.undo = null;
      dropPlan(entry.id);
      toast();
    }, 5000),
  };
  toast(`${t('deleted')} <button class="link blue" data-a="undoDel">${t('undo')}</button>`);
}
function toast(html) {
  let e = $('#toast');
  if (!html) {
    e?.classList.remove('on');
    return;
  }
  if (!e) {
    document.body.insertAdjacentHTML('beforeend', '<div id="toast" role="status"></div>');
    e = $('#toast');
  }
  e.innerHTML = html;
  e.classList.add('on');
}
(() => {
  // swipe a saved route to the left: it follows the finger; past 40 % of its width it is deleted
  let row = null,
    x0 = 0,
    y0 = 0,
    dx = 0,
    lock = null;
  document.addEventListener(
    'touchstart',
    e => {
      row = e.target.closest?.('.swipe');
      if (!row) return;
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      dx = 0;
      lock = null;
      row.lastElementChild.style.transition = 'none';
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    e => {
      if (!row) return;
      const t0 = e.touches[0],
        mx = t0.clientX - x0,
        my = t0.clientY - y0;
      if (lock == null && Math.abs(mx) + Math.abs(my) > 8) lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (lock !== 'x') return;
      dx = Math.min(0, mx);
      row.lastElementChild.style.transform = `translateX(${dx}px)`;
      row.classList.toggle('arm', -dx > row.offsetWidth * 0.4);
    },
    { passive: true },
  );
  document.addEventListener('touchcancel', () => {
    if (!row) return;
    const it = row.lastElementChild;
    it.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)';
    it.style.transform = '';
    row.classList.remove('arm');
    row = null;
  });
  document.addEventListener('touchend', () => {
    if (!row) return;
    const r = row,
      it = r.lastElementChild;
    row = null;
    it.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)';
    if (lock === 'x') {
      S.swiped = Date.now();
    } // a swipe is not a tap
    if (lock === 'x' && -dx > r.offsetWidth * 0.4 && r.dataset.hid != null) {
      // a past trip: asked first; "keep" slides it back
      const h = S.hist[+r.dataset.hid];
      it.style.transform = 'translateX(-30%)';
      if (h)
        askDelTrip(
          h,
          () => go('history', false),
          () => {
            it.style.transform = '';
            r.classList.remove('arm');
          },
        );
    } else if (lock === 'x' && -dx > r.offsetWidth * 0.4) {
      it.style.transform = 'translateX(-110%)';
      r.classList.add('gone');
      setTimeout(() => {
        softDelete(r.dataset.id);
        if (S.screen === 'home') go('home', false);
      }, 260);
    } else {
      it.style.transform = '';
      r.classList.remove('arm');
    }
  });
})();
