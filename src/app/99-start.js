// Kuck · start · Start-up: load settings, connection state, first screen.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- start ----------
(async () => {
  const setNow = await store.get('kv', 'set');
  Object.assign(S.set, setNow || {});
  navigator.storage?.persist?.().catch(() => {}); // ask the browser storage not to be cleared when the phone runs short
  memCount().catch(() => {});
  bstore.flush().catch(() => {}); // reads the list of remembered buildings (its size shows in "Your data") and drops what is over 90 days old
  // vibration and beep were one choice ('sound' = both, 'vibrate', 'silent'): carried over once into the two switches
  {
    const o = (await store.get('kv', 'set')) || {};
    if (o.vib === undefined && o.alerts) {
      S.set.vib = o.alerts !== 'silent';
      S.set.beep = o.alerts === 'sound';
    }
  }
  S.plans = (await store.get('kv', 'plans')) || [];
  S.hist = (await store.get('kv', 'hist')) || [];
  S.recent = (await store.get('kv', 'recent')) || [];
  safeStart(!setNow && !S.hist.length && !S.plans.length); // the safety copy: brought back on a fresh start, then kept up to date
  applyTheme();
  setLang(S.set.lang);
  history.replaceState({}, '');
  go(wantIntro() ? 'intro' : 'home');
  LNs()?.addListener('localNotificationActionPerformed', a => {
    const x = a.notification?.extra;
    if (x?.plan) autoCheck(Infinity);
    else if (x?.video) {
      go('history');
      setTimeout(() => shareVideo(), 400);
    } else if (x?.recap) openRecap(x.recap);
    else if (x?.ride && S.ride) go('ride');
    else if (x?.open && !S.ride) ACT.openPlan({ dataset: { id: x.open } });
  }); // tapped "your trip starts": start now
  resumeRide();
  checkExact();
  planRecapNote();
  supCheck(); // a ride that was going on when the app was closed
  autoCheck(6);
  setInterval(autoCheck, 20000);
  setTimeout(resumeAll, 1500);
  addEventListener('online', resumeAll);
  // Offline: a thin strip at the top says so, and everything that needs the internet is greyed (see [data-net] in the CSS)
  const net = () => {
    const off = !online();
    document.documentElement.classList.toggle('off', off);
    let b = $('#netbar');
    if (!b) {
      document.body.insertAdjacentHTML('beforeend', '<div id="netbar" role="status"></div>');
      b = $('#netbar');
    }
    b.textContent = off ? t('offBar') : '';
    if (S.screen === 'home' && !document.activeElement?.matches?.('input')) go('home', false);
  };
  const NW = native() ? Cap()?.Plugins?.Network : null;
  if (NW) {
    const set = st => {
      const was = NETON;
      NETON = st?.connected !== false;
      if (was !== NETON) {
        net();
        if (NETON) resumeAll();
      }
    };
    NW.getStatus()
      .then(set)
      .catch(() => {});
    NW.addListener('networkStatusChange', set);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden)
        NW.getStatus()
          .then(set)
          .catch(() => {});
    });
  } else {
    const web = () => {
      NETON = navigator.onLine !== false;
      net();
    };
    addEventListener('online', web);
    addEventListener('offline', web);
  }
  net();
})();
globalThis.__window = S; // handy for debugging in the browser console
