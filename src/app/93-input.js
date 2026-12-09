// Kuck · input · Taps, swipes, typing and keys turned into actions; connection state; the "What's that?" list.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// Is there a connection? In the Android app the phone is asked (Network plugin): inside an app, the browser's own
// "online" flag often stays true without any connection. In a browser the browser's flag is used.
let NETON = navigator.onLine !== false;
function online() {
  return NETON;
}
let netT = 0;
// Holding "Tell me more" tells the whole story: after 0.55 s a short vibration, the story starts, and the tap
// that follows when the finger is lifted is ignored.
{
  let hold = 0;
  document.addEventListener(
    'pointerdown',
    e => {
      const b = e.target.closest?.('[data-a=story]');
      if (!b || b.disabled) return;
      clearTimeout(hold);
      hold = setTimeout(() => {
        b._long = Date.now();
        Cap()
          ?.Plugins?.Haptics?.impact?.({ style: 'MEDIUM' })
          .catch?.(() => {});
        navigator.vibrate?.(30);
        b.dataset.all = '1';
        ACT.story(b);
      }, 550);
    },
    { passive: true },
  );
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'])
    document.addEventListener(ev, () => clearTimeout(hold), { passive: true });
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest?.('[data-a=story]');
      if (b && b._long && Date.now() - b._long < 1500) {
        b._long = 0;
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true,
  );
  document.addEventListener('contextmenu', e => {
    if (e.target.closest?.('[data-a=story]')) e.preventDefault();
  });
}
document.addEventListener('click', e => {
  if (e.target === sheetEl && sheetEl.classList.contains('small')) return closeMenu();
  if (!online() && e.target.closest('[data-net]')) {
    e.preventDefault();
    toast(`${I.dash || ''}${t('needNet')}`);
    clearTimeout(netT);
    netT = setTimeout(() => toast(), 2400);
    return;
  }
  const el = e.target.closest('[data-a]');
  if (S.swiped && Date.now() - S.swiped < 400 && el?.closest('.swipe, .later.tap')) return;
  if (el && !el.disabled) ACT[el.dataset.a]?.(el);
});
// a station as kept in a backup: its plain fields only
const slimSt = o =>
  Object.fromEntries(Object.entries(o || {}).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)));
const okSt = o => o && typeof o.name === 'string' && Number.isFinite(+o.lat) && Number.isFinite(+o.lon);
// Feedback from a backup joins what this phone has: every "Couldn't see it" mark from either (a mark kept once), and per kind
// the larger counts, so restoring the same file twice counts nothing twice.
function mergeFb(a = {}, b = {}) {
  const key = m => (Array.isArray(m) ? m.slice(0, 3).join() : m),
    have = new Set((a.missed || []).map(key)),
    cat = { ...(a.cat || {}) };
  for (const [k, v] of Object.entries(b?.cat || {}))
    cat[k] = { seen: Math.max(cat[k]?.seen || 0, v?.seen || 0), miss: Math.max(cat[k]?.miss || 0, v?.miss || 0) };
  return {
    ...a,
    cat,
    missed: [
      ...(a.missed || []),
      ...(Array.isArray(b?.missed)
        ? b.missed.filter(m => (typeof m === 'string' || Array.isArray(m)) && !have.has(key(m)))
        : []),
    ].slice(-500),
  };
}
// A backup file was chosen: read and check it, say what is in it, and bring it in only after a yes. Rides already on
// the phone stay; rides from the file that are not here yet are added. The settings are taken from the file.
async function restoreFile(file) {
  let b = null;
  try {
    b = JSON.parse(await file.text());
  } catch {
    /* not a text file of ours */
  }
  if (!okBackup(b)) return popup(t('restoreBad'), null, 'restore');
  const { add, trips } = backupNew(b);
  const q =
    t(
      'restoreQ',
      b.hist.length,
      add.length,
      b.made ? new Date(b.made).toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' }) : '?',
    ) + (trips.length ? ' ' + t('restoreTrips', trips.length) : '');
  ask(
    q,
    t('restoreYes'),
    async () => {
      await useBackup(b);
      go('data', false);
      toast(
        `<span>${t('restoreDone', add.length)}${trips.length ? ' · ' + t('restoreTripsDone', trips.length) : ''}</span>`,
      );
      setTimeout(() => toast(), 3500);
    },
    t('close'),
    'restore',
  );
}
// a backup of ours, with rides that can be shown
const okBackup = b =>
  !!b &&
  b.app === 'kuck' &&
  b.kind === 'backup' &&
  Array.isArray(b.hist) &&
  !b.hist.some(h => !h || typeof h.title !== 'string' || !Array.isArray(h.items));
// what a backup would add: rides not on the phone yet, saved routes not in the list yet
function backupNew(b) {
  const key = h => h.date + '|' + h.title,
    have = new Set(S.hist.map(key)),
    titles = new Set(S.plans.map(p => p.title));
  return {
    add: b.hist.filter(h => !have.has(key(h))),
    trips: (Array.isArray(b.trips) ? b.trips : []).filter(
      x =>
        x &&
        typeof x.title === 'string' &&
        Array.isArray(x.st) &&
        x.st.length >= 2 &&
        x.st.every(okSt) &&
        !titles.has(x.title),
    ),
  };
}
// Bring a backup in. Rides already on the phone stay; rides from the backup that are not here yet are added; saved
// routes join the list and are planned again (downloaded) when first opened; the settings are taken from the backup.
async function useBackup(b) {
  const { add, trips } = backupNew(b);
  if (trips.length) {
    const now = Date.now().toString(36);
    S.plans = [
      ...S.plans,
      ...trips.map((x, i) => ({
        id: `r${now}${i}`,
        title: x.title,
        mb: 0,
        dep: typeof x.dep === 'string' ? x.dep : null,
        todo: false,
        legs: x.st.slice(1).map((y, k) => [x.st[k].name, y.name]),
        bk: { st: x.st.map(slimSt) },
      })),
    ];
    await store.put('kv', 'plans', S.plans);
  }
  S.hist = [...S.hist, ...add].sort((x, y) => (y.date || 0) - (x.date || 0));
  await store.put('kv', 'hist', S.hist);
  if (b.set && typeof b.set === 'object') {
    const { sched, askedNote, voice, iconNow, fb, ...rest } = b.set;
    S.set = { ...S.set, ...rest, cats: { ...(rest.cats || S.set.cats) }, fb: mergeFb(S.set.fb, fb) };
    await saveSet();
    applyTheme();
    applyAccent();
    setLang(S.set.lang);
    const ic = isSup() ? iconNative(S.set.icon || 'std') : 'std';
    if (native() && ic !== S.set.iconNow)
      try {
        await Cap()?.Plugins?.KeepAlive?.setIcon?.({ icon: ic });
        S.set.iconNow = ic;
        saveSet();
      } catch {
        /* the icon stays as it was */
      }
  } // the voice is a number on the phone it was chosen on: not taken over
  if (Array.isArray(b.recent)) {
    S.recent = [...S.recent, ...b.recent.filter(r => r && r.name && !S.recent.some(o => o.name === r.name))].slice(
      0,
      5,
    );
    store.put('kv', 'recent', S.recent);
  }
  return { add, trips };
}
document.addEventListener('change', e => {
  if (e.target.id === 'trtime') {
    ACT.trainsAt(e.target);
    return;
  }
  if (e.target.id === 'bkfile') {
    const f = e.target.files?.[0];
    if (f) restoreFile(f);
    return;
  }
  if (e.target.id === 'rptime') {
    const v = new Date(e.target.value);
    if (!isNaN(v)) $('#rpshow').textContent = rpText(v);
    return;
  }
  if (e.target.id === 'when') {
    const v = e.target.value ? new Date(e.target.value) : null;
    S.when = v && v > Date.now() ? v : null;
    go('home', false);
    warmUp();
    return;
  }
  if (e.target.id === 'yrtitle') {
    if (isSup()) {
      S.set.yrTitle = e.target.value.trim().slice(0, 40);
      saveSet();
    }
    return;
  }
  if (e.target.id === 'auto') {
    setAuto(e.target.checked);
    return;
  }
  const k = e.target.dataset?.k;
  if (k === 'quiet') {
    setQuiet(e.target.checked);
    return go('sound', false);
  }
  if (k && e.target.type === 'checkbox') {
    S.set[k] = e.target.checked;
    saveSet();
    if (k === 'repeat' || k === 'towns') rechooseSoon();
    if (k === 'speak' && S.screen === 'sound') go('sound', false);
    if (k === 'awake') awake(e.target.checked);
    if (k === 'notes') {
      if (e.target.checked)
        Promise.resolve(LNs()?.requestPermissions())
          .catch(() => {})
          .finally(planRecapNote);
      else {
        unNote(...AHEAD);
        planRecapNote();
      }
    }
  }
});
let deb;
document.addEventListener('input', e => {
  // station search: recents at once, one request after 500 ms without typing, from 3 letters
  const el = e.target;
  if (!el.matches('.stops input[data-i]')) return;
  const i = +el.dataset.i,
    q = el.value.trim();
  S.stops[i] = { text: el.value, st: null };
  warmUp();
  clearTimeout(deb);
  $('.clr', el.parentElement)?.toggleAttribute('hidden', !el.value);
  if (!q) {
    showSug(i, S.recent, t('recent'));
    return;
  }
  const mine = S.recent.filter(r => r.name.toLowerCase().includes(q.toLowerCase())).map(r => ({ ...r, recent: 1 }));
  if (q.length < 3) {
    showSug(i, mine, '', q);
    return;
  }
  showSug(i, mine, '', q, true);
  const ask = ++S.ask;
  deb = setTimeout(async () => {
    const live = () => ask === S.ask && el.isConnected && el.value.trim() === q; // typed on meanwhile: a newer search is coming
    const put = (r, more) => {
      if (live())
        showSug(i, [...mine, ...r.filter(x => !mine.some(m => m.name === x.name))].slice(0, 7), '', q, !!more);
    };
    let failed = '',
      backup = false;
    let r = await net.stations(q, S.set.lang, false, S.here, put, live).catch(e => {
      if (e.stale) return [];
      failed =
        e.message === 'quota'
          ? quotaText(e)
          : t('searchFail') + (e.why ? ` (${t('why_' + e.why) !== 'why_' + e.why ? t('why_' + e.why) : e.why})` : '');
      return e.message === 'quota' ? [] : null;
    });
    // the stop search did not answer: OpenStreetMap's own search, after a pause in typing (its rules: no search-as-you-type)
    if (r === null) {
      r = [];
      put([], true);
      await nap(900);
      if (!live()) return; // still searching (the dots stay)
      const b = await net.stationsBackup(q, S.set.lang, S.here, put).catch(() => null); // both failed: the first message stays
      if (!live()) return;
      if (b?.length) {
        r = b;
        backup = true;
        failed = '';
      } else if (b) failed = t('backupNone');
    } // it knows no half words
    if (!live()) return;
    put(r, false);
    if (backup) $('#sug' + i)?.insertAdjacentHTML('beforeend', `<li class="cap pad">${esc(t('searchBackup'))}</li>`);
    // the search did not answer (or the hourly limit is reached): say so under the field, instead of an empty list
    if (failed) $('#sug' + i)?.insertAdjacentHTML('beforeend', `<li class="cap pad">${esc(failed)}</li>`);
  }, 500);
});
document.addEventListener('keydown', e => {
  const el = e.target;
  if (!el.matches?.('.stops input[data-i]')) return;
  const i = +el.dataset.i,
    g = S.ghost?.i === i ? S.ghost : null;
  const atEnd = el.selectionStart === el.value.length;
  if (
    (e.key === 'Enter' || e.key === 'Tab' || (e.key === 'ArrowRight' && atEnd)) &&
    (g || (e.key === 'Enter' && S.sug[i]?.length))
  ) {
    e.preventDefault();
    const b = document.createElement('button');
    b.dataset.i = i;
    b.dataset.k = g ? g.k : 0;
    ACT.pick(b);
  }
});
document.addEventListener('focusin', e => {
  if (e.target.matches?.('.stops input[data-i]')) locate();
  const el = e.target;
  if (el.matches?.('.stops input[data-i]') && !el.value) showSug(+el.dataset.i, S.recent, t('recent'));
});
document.addEventListener('focusout', e => {
  const el = e.target;
  if (el.matches?.('.stops input[data-i]'))
    setTimeout(() => {
      const ul = $('#sug' + el.dataset.i);
      const cur = document.activeElement;
      if (ul && !(cur?.matches?.('.stops input[data-i]') && cur.dataset.i === el.dataset.i)) ul.innerHTML = '';
    }, 250);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    autoCheck();
    resumeAll();
    recheckExact();
  }
  if (!document.hidden && S.ride) {
    awake(true);
    unNote(7, ...AHEAD);
    S.ride.notes = new Map();
    S.ride.aheadAt = 0;
    S.ride.locChk = 0;
    if (S.ride.gpsOff === 'gpsDenied') S.ride.gps?.check();
    tick();
  } // back from the phone's settings: location checked at once
  if (document.hidden && S.ride) {
    saveRide(true);
    S.ride.aheadAt = 0;
    noteAhead();
  }
}); // leaving the app: the ride is saved, the sights ahead are notified

// Swipe from the left edge to go back: the page follows the finger, and past 90 px it goes back.
(() => {
  let x0 = null,
    y0 = 0,
    dx = 0,
    el = null;
  const target = () => (!sheetEl.hidden ? sheetEl : !alertEl.hidden ? null : app);
  document.addEventListener(
    'touchstart',
    e => {
      const t0 = e.touches[0];
      if (
        t0.clientX > 28 ||
        e.target.closest?.('#left, #wmap, .artrain, .arstrip, .itrack') ||
        (target() === app && (S.screen === 'home' || S.screen === 'intro'))
      )
        return;
      el = target();
      if (!el) return;
      x0 = t0.clientX;
      y0 = t0.clientY;
      dx = 0;
      el.style.transition = 'none';
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    e => {
      if (x0 == null) return;
      const t0 = e.touches[0];
      dx = t0.clientX - x0;
      if (Math.abs(t0.clientY - y0) > Math.abs(dx) && dx < 20) {
        x0 = null;
        el.style.transform = '';
        return;
      }
      if (dx > 0) el.style.transform = `translateX(${dx * 0.6}px)`;
    },
    { passive: true },
  );
  document.addEventListener('touchend', () => {
    if (x0 == null) return;
    x0 = null;
    el.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)';
    el.style.transform = '';
    if (dx > 90) back();
  });
})();
// Keyboard open (a text field has focus and the screen got much shorter): the floating button would sit in the
// middle of the form, so it steps aside until the keyboard closes (also when it is closed without leaving the field).
(() => {
  let full = Math.max(innerHeight, visualViewport?.height || 0),
    wide = innerWidth;
  const check = () => {
    const h = Math.min(innerHeight, visualViewport?.height ?? innerHeight);
    if (innerWidth !== wide) {
      wide = innerWidth;
      full = h;
    } // turned: start again
    full = Math.max(full, h);
    const typing = document.activeElement?.matches?.(
      'input:not([type=checkbox]):not([type=radio]):not([type=time]):not([type=datetime-local]):not([type=file]), textarea',
    );
    document.documentElement.classList.toggle('kb', !!typing && h < full - 120);
  };
  addEventListener('resize', check);
  visualViewport?.addEventListener('resize', check);
  document.addEventListener('focusin', () => setTimeout(check, 50));
  document.addEventListener('focusout', () => setTimeout(check, 50));
})();

// "What's that?": the trip's sights near the train now, refreshed while the sheet is open (no request); nothing moves
// while a finger is on it.
const whatsRow = x => {
  const sd = flip(x.side);
  return `<button class="item ${mine(x) ? '' : 'far'}" data-a="whatIs" data-id="${esc(String(x.id))}">${sd === 'L' ? I.L(18) : sd === 'R' ? I.R(18) : I.B(18)}<span><b>${esc(label(x))}</b><small>${[x.cat && x.cat !== 'towns' ? t('c_' + x.cat) : t('placeKind'), x.dmin > 50 ? km(x.dmin) : '', sideWord(sd)].filter(Boolean).join(' · ')}</small></span><em>›</em></button>`;
};
function whatsList(V) {
  const s = V.s,
    seen = new Set();
  return [...(V.L.pool || V.L.sights), ...(S.set.towns ? V.L.towns : [])]
    .filter(
      x =>
        (x.name || Object.values(x.names || {}).some(Boolean) || x.river) &&
        label(x) &&
        x.s0 - 400 <= s &&
        s <= x.s1 + 400 &&
        !seen.has(x.id) &&
        seen.add(x.id),
    )
    .sort(
      (a, b) =>
        mine(b) - mine(a) || (b.s0 <= s && s <= b.s1) - (a.s0 <= s && s <= a.s1) || (b.score || 0) - (a.score || 0),
    )
    .slice(0, 6);
}
function whatsRefresh(first) {
  const box = !sheetEl.hidden && sheetEl.querySelector('.whatsl .wlist'),
    V = box && rideView();
  if (!V) return;
  if (!first && Date.now() - (S.whatsTouch || 0) < 1500) return;
  const now = whatsList(V),
    ids = now.map(x => String(x.id)),
    old = S.whatsIds || [];
  // the order: those already shown keep their place, the new ones follow in their own order
  const keep = old.filter(id => ids.includes(id)),
    order = [...keep, ...ids.filter(id => !keep.includes(id))];
  S.whats = order.map(id => now.find(x => String(x.id) === id));
  S.whatsIds = order;
  for (const el of box.querySelectorAll('[data-id]'))
    if (!ids.includes(el.dataset.id) && !el.classList.contains('wout')) {
      // left behind: fades out
      el.classList.add('wout');
      setTimeout(() => el.remove(), 420);
    }
  let prev = null;
  for (const x of S.whats) {
    const id = String(x.id),
      tmp = document.createElement('div');
    tmp.innerHTML = whatsRow(x);
    const n = tmp.firstElementChild;
    let el = [...box.querySelectorAll('[data-id]')].find(e => e.dataset.id === id && !e.classList.contains('wout'));
    if (!el) {
      el = n;
      if (!first) el.classList.add('win');
    } else if (n.innerHTML !== el.innerHTML) el.innerHTML = n.innerHTML; // distance and side change as the train moves
    if (prev ? prev.nextElementSibling !== el : box.firstElementChild !== el) prev ? prev.after(el) : box.prepend(el);
    prev = el;
  }
  const empty = box.querySelector('.wnone');
  if (!S.whats.length && !empty) box.insertAdjacentHTML('beforeend', `<p class="muted wnone">${t('nothingKnown')}</p>`);
  else if (S.whats.length && empty) empty.remove();
}
