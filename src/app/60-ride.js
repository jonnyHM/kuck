// Kuck · ride · The ride: position, next sight, alerts, the ride screen.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- riding ----------
// Ends the running ride without the summary (used when another trip is started instead).
// The screen stays on during a ride (setting "Keep the screen on", on by default): only while Kuck is on screen.
let wl = null;
async function awake(on) {
  on = on && !!S.ride && S.set.awake !== false;
  const K = native() ? Cap()?.Plugins?.KeepAwake : null;
  try {
    if (K) return await (on ? K.keepAwake() : K.allowSleep());
    if (on && !wl && navigator.wakeLock) {
      wl = await navigator.wakeLock.request('screen');
      wl.addEventListener?.('release', () => {
        wl = null;
      });
    } else if (!on && wl) {
      await wl.release();
      wl = null;
    }
  } catch {
    /* not on this phone */
  }
}
// the question after a change, with where to sit on the train you are in now
function seatBest(L, P) {
  let q = null;
  try {
    q = P && partBest(L, P, x => timeAt(L, x.s0));
  } catch {
    /* no timetable */
  }
  return q && q.n ? t('bestNow', t(q.best ? 'sit' + q.best : 'sitAny')) : '';
}
const seatAsk = (L, P) => [t('newTrain'), seatBest(L, P)].filter(Boolean).join(' ');
// the advice for the train you are on now (the part of the leg up to the next change)
const seatNow = () => {
  const R = S.ride,
    L = R?.legs[R.i];
  if (!L || !R.T) return '';
  const s = R.T.s || 0;
  return seatBest(L, parts(L).find(P => s >= P.a && s < P.b) || { i: 0, a: 0, b: L.route.len + 1 });
};
// The whole trip on one line: legs, stops and times, a blue dot where the train is now.
// The train's speed (km/h or mph), smoothed over about 6 s.
const MPH0 = /-(US|GB|LR|MM)\b/i.test(navigator.language || ''),
  mph = () => (S.set.units || (MPH0 ? 'mph' : 'kmh')) === 'mph';
// a tracker for a leg; on a bus leg no speed above 130 km/h is believed (a train: 350 km/h)
const newT = L => {
  const T = new Tracker(L.route);
  T.vmax = vmaxAt(parts(L), 0, busOf(L)); // by the part one sits in; kept up to date at every fix
  return T;
};
function spdTxt() {
  const R = S.ride,
    T = R?.T;
  if (!T?.has || T.guess) return '';
  if (T.lost) {
    R.vShow = null;
    return '';
  } // no fix for over a minute: the speed is not known (it is not "standing")
  const now = Date.now(),
    dt = Math.min(10, (now - (R.vShowT || now)) / 1000);
  R.vShowT = now;
  R.vShow = R.vShow == null || T.fresh ? T.v : R.vShow + (T.v - R.vShow) * (1 - Math.exp(-dt / 6));
  T.fresh = false;
  const kmh = R.vShow * 3.6;
  return kmh < 3 ? t('standing') : mph() ? `${Math.round(kmh / 1.609)} mph` : `${Math.round(kmh)} km/h`;
}
function tripLine(again) {
  const R = S.ride;
  if (!R || R.live) return;
  const V = rideView(),
    late = V?.late || 0,
    lateMin = Math.round(Math.max(0, late) / 60000);
  let n = 0; // row number over all legs: the rows come in one after the other
  const legs = R.legs
    .map((L, k) => {
      const tr = L.trains?.[L.ti || 0],
        tAt = new Map((tr?.stops || []).map(p => [p.name, p.t])),
        chg = new Map((tr?.chg || []).map(c => [c.name, c]));
      const lk = k > R.i ? R.legLate?.[k] || 0 : 0,
        st = L.stops.filter(p => nm(p)),
        here = k === R.i && V ? V.s : k < R.i ? Infinity : -1;
      // "You are here" goes between the stops; while the train stands at a stop, that stop is marked instead (no second row)
      let dot = k === R.i && V ? st.some(p => Math.abs(p.s - here) < 150) : false;
      const rows = st
        .map((p, j) => {
          const c = chg.get(p.name),
            at = j === st.length - 1 ? tr?.arr : c ? c.arr : tAt.get(p.name) || (j === 0 ? tr?.dep : null);
          const done = p.s <= here - 150 || (j === st.length - 1 && k < R.i),
            now = k === R.i && Math.abs(p.s - here) < 150;
          let mark = '';
          if (!dot && !done && !now && k === R.i && V) {
            dot = true;
            mark = `<li class="tlhere" style="--i:${n++}"><i><b class="tlping"></b></i><span>${t('youHere')}${lateMin >= 2 ? ' · ' + t('lateN', lateMin) : ''}<small id="tlspd">${spdTxt()}</small></span></li>`;
          }
          const tm = at ? hm(new Date(at)) : '',
            lt =
              at && !done && ((k === R.i && lateMin >= 2 && lateTo(L, here, p.s, late) >= 90000) || lk)
                ? `<em>${hm(new Date(Date.parse(at) + (k === R.i ? lateTo(L, here, p.s, late) : lk)))}</em>`
                : '';
          return (
            mark +
            `<li class="${done ? 'done' : ''}${now ? ' now' : ''}${c ? ' tchg' : ''}${j === 0 || j === st.length - 1 ? ' end' : ''}" data-k="${k}-${j}" style="--i:${n++}"><time>${tm}${lt}</time><i>${now ? '<b class="tlping"></b>' : ''}</i><span>${esc(nm(p))}${c ? `<small>${t('chgTo', esc(c.next))}${c.dir ? ' → ' + esc(c.dir) : ''}${c.dep ? ` · <b class="tchgt">${t('chgDep', hm(new Date(c.dep)), Math.max(0, Math.round((Date.parse(c.dep) - Date.parse(c.arr) - (k === R.i ? late : lk)) / 60000)))}</b>` : ''}</small>` : ''}</span></li>`
          );
        })
        .join('');
      const seen = L.sights.filter(x => R.seen.has(x.id)).length,
        state = k < R.i ? 'tlDone' : k === R.i ? 'tlNow' : 'tlNext';
      return `<section class="tleg ${k < R.i ? 'past' : k === R.i ? 'cur' : ''}"><div class="row sp"><b>${tr ? esc(tr.label) : esc(L.from.name) + ' → ' + esc(L.to.name)}</b><small class="cap">${t(state)}</small></div>
      <small class="muted">${tr ? `${hm(new Date(tr.dep))} → ${hm(new Date(tr.arr))} · ` : ''}${k <= R.i ? t('ofSeen', seen, L.sights.length) : t('nSights', L.sights.length)}</small><ol class="tline">${rows}</ol>${k > R.i && tr ? `<button class="link blue" data-a="legPick" data-k="${k}">${tv('reachPick')} ›</button>` : ''}</section>`;
    })
    .join('');
  // open, it follows the ride: drawn again (keeping where you scrolled to) when a stop is passed or the delay changes
  const html = `<div class="body${again ? '' : ' sheet-in tl-in'}"><header class="top"><button class="link" data-a="closeSheet">${I.back}${t('tripLine')}</button></header>${legs}</div>`;
  if (again) {
    if (sheetEl.hidden || !sheetEl.querySelector('.tline') || html === tripLine.last) return;
    // What changed since the last drawing is animated: the "you are here" row folds shut and unfolds at the next stop.
    const was = new Set([...sheetEl.querySelectorAll('.tline li.done')].map(e => e.dataset.k)),
      y = sheetEl.scrollTop;
    const h0 = sheetEl.querySelector('.tlhere'),
      after0 = h0?.nextElementSibling?.dataset.k,
      ghost = h0?.cloneNode(true),
      hh = h0?.offsetHeight || 0;
    sheetEl.innerHTML = html;
    sheetEl.scrollTop = y;
    tripLine.last = html;
    for (const e of sheetEl.querySelectorAll('.tline li.done')) if (!was.has(e.dataset.k)) e.classList.add('justdone');
    for (const e of sheetEl.querySelectorAll('.tlping'))
      e.style.animationDelay = -((Date.now() - tripLine.t0) % 2400) + 'ms'; // the ring keeps its beat across redraws
    const h1 = sheetEl.querySelector('.tlhere'),
      after1 = h1?.nextElementSibling?.dataset.k;
    if (h1 && ghost && after0 && after1 !== after0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const at = sheetEl.querySelector(`.tline li[data-k="${after0}"]`);
      if (at) {
        // only the height changes on the rows themselves, so their piece of the line stays drawn the whole time;
        // the label and the dot fade on their own
        const ease = 'cubic-bezier(.45,0,.2,1)',
          ms = 520,
          out = [{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }],
          inn = [{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }];
        ghost.classList.add('tlghost');
        ghost.querySelector('.tlping')?.remove();
        at.before(ghost);
        ghost.animate(
          [
            { height: hh + 'px', minHeight: hh + 'px' },
            { height: '0px', minHeight: '0px' },
          ],
          { duration: ms, easing: ease, fill: 'forwards' },
        ).onfinish = () => ghost.remove();
        ghost.querySelector('span')?.animate(out, { duration: ms, fill: 'forwards' });
        ghost.querySelector('i')?.animate(out, { duration: ms, fill: 'forwards', pseudoElement: '::after' });
        const h = h1.offsetHeight;
        h1.style.overflow = 'hidden';
        h1.animate(
          [
            { height: '0px', minHeight: '0px' },
            { height: h + 'px', minHeight: h + 'px', offset: 0.6 },
            { height: h + 'px', minHeight: h + 'px' },
          ],
          { duration: ms + 260, easing: ease },
        ).onfinish = () => {
          h1.style.overflow = '';
        };
        h1.querySelector('span')?.animate(inn, { duration: ms + 260, easing: 'ease-out' });
        h1.querySelector('i')?.animate(inn, { duration: ms + 260, easing: 'ease-out', pseudoElement: '::after' });
        h1.querySelector('.tlping')?.animate(
          inn.map(k => ({ ...k, opacity: 0 })),
          { duration: ms + 260 },
        );
      }
    }
    return;
  }
  sheetEl.classList.remove('small');
  tripLine.last = html;
  tripLine.t0 = Date.now() + 1200;
  tick.tl = Date.now() + 1500; // no refresh while it comes in (a redraw would cut the entry short)
  sheetEl.innerHTML = html;
  sheetEl.hidden = false;
  sheetEl.scrollTop = 0;
  // opens at the top; it only moves to "you are here" when that row is out of sight further down
  requestAnimationFrame(() => {
    const e = sheetEl.querySelector('.tleg.cur .tlhere, .tleg.cur .tline li.now');
    if (!e) return;
    const a = e.getBoundingClientRect(),
      b = sheetEl.getBoundingClientRect();
    if (a.bottom > b.bottom - 24) e.scrollIntoView({ block: 'center' });
  });
}
// A missed connection: "Took a later train" offers the next ones (online) or counts from now; the rest of the timetable
// moves by the gap.
function missHTML(m) {
  return `<div class="chgcard miss rise">${I.swap}<span><small>${t('missQ', esc(m.next || ''), hm(new Date(m.dep)))}</small><b>${t('missAt', esc(m.name))}</b>
    <span class="row gap mt8"><button class="pill sm on" data-a="missYes">${tv('missLater')}</button><button class="pill sm line" data-a="missNo">${t('missWait')}</button></span>${m.key.startsWith('s') ? '' : `<button class="link stayr" data-a="chgStay" data-n="${esc(m.name)}">${t('stayHere')}</button>`}</span></div>`;
}
function missApply(m, dep, note) {
  const R = S.ride;
  if (m.leg != null) {
    (R.legLate ||= {})[m.leg] = dep - m.dep;
    R.key = '';
    saveRide(true);
    sheetEl.hidden = true;
    renderRide(true);
    toast(`<span>${tv('legSet', esc(m.name), hm(new Date(dep)))}</span>`);
    setTimeout(() => toast(), 4000);
    return;
  }
  R.missDone ||= new Set();
  R.missed ||= new Set();
  R.missDone.add(m.key);
  if (!m.key.startsWith('s')) R.missed.add(m.name);
  R.late = Math.max(0, dep - m.dep);
  R.key = '';
  saveRide(true);
  sheetEl.hidden = true;
  renderRide(true);
  toast(`<span>${note || t('missSet', Math.round(R.late / 60000))}</span>`);
  setTimeout(() => toast(), 4000);
}
async function missPick(k) {
  const R = S.ride,
    V = rideView();
  if (!V) return;
  let m = V.miss,
    to = V.L.to,
    L = V.L,
    after = Date.now() - 5 * 60000;
  if (k != null) {
    L = R.legs[k];
    const tr = L?.trains?.[L.ti || 0];
    if (!tr) return;
    to = L.to;
    after = k === R.i + 1 && V.tr ? Date.parse(V.tr.arr) + V.late + 120000 : Date.now();
    m = {
      key: 'L' + k,
      leg: k,
      name: nm(L.from) || L.from.name,
      lat: L.from.lat,
      lon: L.from.lon,
      dep: Date.parse(tr.dep),
    };
  }
  if (!m) return;
  if (!online()) {
    if (k == null) return missApply(m, Date.now(), tv('missOff'));
    toast(`<span>${t('e_offline')}</span>`);
    setTimeout(() => toast(), 3000);
    return;
  }
  sheetEl.classList.add('small');
  sheetEl.innerHTML = `<div class="menu"><small class="cap">${tv('missPick')}</small><p class="note left sm"><i class="spin"></i></p></div>`;
  sheetEl.hidden = false;
  let its = [];
  try {
    if (!net.allow('more')) throw net.quota('more'); // over the limit: counted from now, as offline
    its = (await net.trains({ lat: m.lat, lon: m.lon }, to, new Date(after), L.modes || 'rail', !!L.part))
      .filter(x => Date.parse(x.dep) >= after)
      .slice(0, 4);
  } catch {
    /* offline after all */
  }
  if (S.ride !== R) return;
  R.missOpts = { m, its };
  sheetEl.innerHTML = `<div class="menu"><small class="cap">${tv('missPick')}</small>${its.map((x, k) => `<button class="opt" data-a="missTrain" data-k="${k}"><span><b>${esc(x.label.split(' → ')[0])} · ${hm(new Date(x.dep))}</b><small>${x.plat ? t('platN', esc(x.plat)) + ' · ' : ''}${t('arrAt', hm(new Date(x.arr)))}</small></span><em>›</em></button>`).join('') || `<p class="note left sm">${tv('missNone')}</p>`}
    ${m.leg != null ? '' : `<button class="opt" data-a="missTrain" data-k="-1"><span><b>${t('missNow')}</b><small>${tv('missNowSub')}</small></span><em>›</em></button>`}</div>`;
}
// Motion sensors once a second: with GPS missing for 15 s, shaking says moving or standing; after 30 s, recent turns
// are matched to the track's curves.
function gpsWatch() {
  const R = S.ride,
    T = R?.T;
  if (!R || R.sim || (R.live && !R.gps)) return;
  const now = Date.now(),
    K = native() ? Cap()?.Plugins?.KeepAlive : null;
  // the app asks the phone every 10 s whether location is switched on (it can be switched off and on again any time)
  if (K?.locationOn && now - (R.locChk || 0) > 10000) {
    R.locChk = now;
    K.locationOn()
      .then(r => {
        if (S.ride !== R) return;
        if (r.on === false) gpsState('gpsOff');
        else if (r.on && R.gpsOff === 'gpsOff') gpsState(null);
      })
      .catch(() => {});
  }
  // without it (a browser): no fix for 30 s outside a tunnel → start the watcher again, which reports a switched-off location
  else if (!K?.locationOn && R.gps) {
    const age = now - (T?.gpsT || R.t0 || now);
    if (age > 30000 && now - (R.gpsChk || 0) > 30000 && !(T && T.r.tun?.[T.i])) {
      R.gpsChk = now;
      R.gps.check();
    }
  }
}
function sensorStep() {
  const R = S.ride,
    M = R?.motion,
    T = R?.T;
  if (!M || !T?.has || R.sim || T.guess) return;
  const now = Date.now(),
    age = now - (T.gpsT || now),
    tr = R.trail;
  tr.push([now, T.s]);
  while (tr.length && now - tr[0][0] > 200000) tr.shift();
  const pos = t => {
    let k = tr.findIndex(p => p[0] >= t);
    if (k <= 0) return tr[Math.max(0, k)][1];
    const [t0, s0] = tr[k - 1],
      [t1, s1] = tr[k];
    return s0 + ((s1 - s0) * (t - t0)) / Math.max(1, t1 - t0);
  };
  if (age > 15000) {
    if (M.moving === false && T.v > 0.5) {
      T.fixS = T.s;
      T.fixT = now;
      T.v = 0;
    } else if (M.moving === true && T.v < 1 && (T.fixV || 0) > 3) {
      T.fixS = T.s;
      T.fixT = now;
      T.v = T.fixV;
    }
  } else if (now - (R.signT || 0) > 30000) {
    R.signT = now;
    const sg = learnSign(M.hist, T.r, pos);
    if (sg) R.ysign = sg;
  }
  if (age > 30000 && R.ysign && now - (R.matchT || 0) > 10000) {
    R.matchT = now;
    const m = matchCurves(M.hist, T.r, pos, R.ysign);
    if (m && Math.abs(m.off) >= 100) {
      const d = m.off * 0.6;
      T.s = T.fixS = Math.max(0, Math.min(T.r.len, T.s + d));
      T.fixT = now;
      T.i = Math.round(T.s / T.r.step);
      for (const p of tr) p[1] += d;
      R.curveFix = now;
    }
  }
}
// GPS errors: switched off on the phone ("Location services disabled."), or not allowed for Kuck; shown as a card on
// the ride screen (and on the waiting screen) with a button to the phone's settings, gone with the next fix
function gpsErr(e) {
  const R = S.ride;
  if (!R) return;
  const m = String(e?.message || e || '');
  const k = /disabled/i.test(m)
    ? 'gpsOff'
    : /denied|permission|NOT_AUTHORIZED/i.test(m) || e?.code === 1
      ? 'gpsDenied'
      : null;
  if (k) gpsState(k);
  else if (!R.T?.has) setWait('waitGps');
}
// The location state changed (off, not allowed, or back): whatever screen the ride shows is drawn again at once — the
// waiting screen, the "not on the line yet" screen or the ride itself — so a stale "location is off" never stays up.
function gpsState(k) {
  const R = S.ride;
  if (!R || R.gpsOff === (k || null)) return;
  const back = !!R.gpsOff && !k;
  R.gpsOff = k || null;
  R.key = '';
  if (k && R.gpsHintX) {
    clearTimeout(R.gpsHintX);
    R.gpsHintX = 0;
    toast();
  } // a "move to the window" hint makes no sense now
  if (back) {
    if (R.T) R.T.weakSince = 0;
    R.gps?.check();
  } // location back: listen again at once
  if (S.screen !== 'ride' || document.hidden) return;
  if (!R.T?.has) {
    if (R.live) R.wait = 'waitGps';
    app.innerHTML = waitHTML();
  } else renderRide(true); // no position yet: the waiting screen (it reads gpsOff)
}
function gpsBox() {
  const k = S.ride?.gpsOff;
  return k
    ? `<button class="reach gpsoff rise" data-a="gpsSettings">${I.gps}<span><small>${t(k)}</small><b>${t(k + 'Fix')}</b></span><em>›</em></button>`
    : '';
}
function stopRide() {
  const R = S.ride;
  if (!R) return;
  awake(false);
  R.motion?.stop();
  clearInterval(R.timer);
  R.gps?.stop();
  ST.wait = null;
  cutStory();
  closeAlert();
  S.ride = null;
  unNote(7, ...AHEAD);
  store.del('kv', 'ride').catch(() => {});
}
// A ride goes on when the app is closed or the phone stops it: what matters is saved (every 15 s, and at once when the
// app goes to the background), and the next start continues it, as long as the trip is not over (arrival + 1 h).
function saveRide(now) {
  const R = S.ride;
  if (!R || R.live || R.sim || !R.pid) return;
  if (!now && Date.now() - (R.savedAt || 0) < 15000) return;
  R.savedAt = Date.now();
  store
    .put('kv', 'ride', {
      pid: R.pid,
      i: R.i,
      seen: [...R.seen],
      seenAt: [...R.seenAt],
      skip: [...R.skip],
      alerted: [...R.alerted],
      offMiss: [...(R.offMiss || [])],
      win: R.win || '',
      back: !!R.back,
      km: R.km || 0,
      t0: R.t0,
      chgDone: [...(R.chgDone || [])],
      legLate: R.legLate || {},
      began: R.began,
      missDone: [...(R.missDone || [])],
      missed: [...(R.missed || [])],
      all: R.all || [],
      s: R.T?.has ? R.T.s : R.resS || 0,
      late: R.late ?? null,
      dep: S.dep ? +S.dep : null,
      at: Date.now(),
    })
    .catch(() => {});
}
async function resumeRide() {
  const v = await store.get('kv', 'ride').catch(() => null);
  if (!v || S.ride) return;
  const p = Date.now() - v.at < 12 * 3600e3 ? await planOf(v.pid) : null,
    last = p?.legs.at(-1),
    tr = last?.trains?.[last.ti || 0];
  if (!p || (tr && Date.now() > Date.parse(tr.arr) + 3600e3)) return store.del('kv', 'ride').catch(() => {}); // over, or the trip is gone
  S.plan = p;
  S.legI = Math.min(v.i, p.legs.length - 1);
  S.dep = v.dep ? new Date(v.dep) : null;
  await startRide(false, true);
  const R = S.ride;
  if (!R) return;
  for (const k of ['seen', 'skip', 'alerted', 'offMiss']) R[k] = new Set(v[k] || []);
  R.seenAt = new Map(v.seenAt || []);
  R.win = v.win || '';
  R.back = !!v.back;
  R.km = v.km || 0;
  R.t0 = v.t0 || R.t0;
  R.chgDone = new Set(v.chgDone || []);
  if (v.all) R.all = v.all;
  R.missDone = new Set(v.missDone || []);
  R.legLate = v.legLate || {};
  if (v.began) R.began = v.began;
  R.missed = new Set(v.missed || []);
  R.resS = v.s || 0;
  if (v.late != null) R.late = v.late;
  {
    const L = R.legs[R.i];
    let s0 = v.s || 0;
    const a = sByTime(L);
    if (a != null && a > s0) s0 = a;
    if (R.T && s0 > 0) {
      Object.assign(R.T, {
        s: s0,
        fixS: s0,
        i: Math.round(s0 / R.T.r.step),
        fixT: Date.now(),
        v: 0,
        fixV: 0,
        has: true,
        P: [1e8, 0, 100],
        acc: 999,
        guess: true,
      });
      R.on = true;
    }
  }
  R.key = '';
  toast(`<span>${t('rideBack')}</span>`);
  setTimeout(() => toast(), 4000);
}
// Notifications for the sights ahead while the app is not on screen, scheduled from the timetable plus delay, 30 s
// before each sight.
const AHEAD = Array.from({ length: 30 }, (_, k) => 7300 + k);
async function noteAhead() {
  const LN = Cap()?.Plugins?.LocalNotifications,
    R = S.ride;
  if (!native() || !LN || !R || R.live || !document.hidden || S.set.notes === false) return;
  if (Date.now() - (R.aheadAt || 0) < 60000) return;
  R.aheadAt = Date.now();
  const V = rideView(R),
    late = lagOf(R.late),
    now = Date.now();
  const at = x =>
    V.L.trains?.[V.L.ti || 0] && !R.sim
      ? timeAt(V.L, x.s0) + lateTo(V.L, V.s, x.s0, late)
      : now + ((x.s0 - V.s) / V.ve) * 1000;
  const list = V.L.sights
    .filter(
      x =>
        x.s0 > V.s + 300 &&
        heard(x) &&
        isSpecial(x) &&
        !R.alerted.has(x.id) &&
        !R.seen.has(x.id) &&
        !R.skip.has(x.id) &&
        !isOff(V.L, x),
    )
    .map(x => ({ x, at: at(x) - 30000 }))
    .filter(o => o.at > now + 20000 && !isDark(o.x, new Date(o.at)))
    .slice(0, AHEAD.length);
  const want = new Set(list.map(o => o.x.id));
  for (const [id, e] of R.notes || [])
    if (!want.has(id) && e.at > now + 5000 && id !== R.nId) {
      R.notes.delete(id);
      await LN.cancel({ notifications: [{ id: e.id }] }).catch(() => {});
    }
  for (const o of list) await noteSight(o.x, o.at, `${t('look' + flip(o.x.side))} · ${label(o.x)}`, t('soonNote'));
}
// One notification per sight under a fixed number; a planned one is only moved when its time changes by more than 45 s,
// to avoid flicker.
async function noteSight(x, at, title, body) {
  const LN = Cap()?.Plugins?.LocalNotifications,
    R = S.ride;
  if (!LN || !R) return;
  const N = (R.notes ||= new Map()),
    e = N.get(x.id),
    now = Date.now();
  if (e && (e.at <= now + 2000 || Math.abs(at - e.at) < 45000)) return;
  const used = new Set([...N.values()].map(v => v.id)),
    id = e?.id ?? AHEAD.find(k => !used.has(k));
  if (id == null) return;
  N.set(x.id, { id, at });
  try {
    if (e) await LN.cancel({ notifications: [{ id }] });
    await LN.schedule({
      notifications: [
        {
          id,
          title,
          body,
          extra: { ride: 1 },
          schedule: { at: new Date(Math.max(at, now + 1000)), allowWhileIdle: true },
        },
      ],
    });
  } catch {
    /* optional */
  }
}
// The trip's background step (rivers, tunnels, the houses check) finished while one is riding it: the legs ahead are
// taken as they are now, the leg one is on for what is still ahead (see lateLeg). Called after every save of that step.
function rideTake(p) {
  const R = S.ride;
  if (!R || R.live || R.pid !== p.id || R.legs.length !== p.legs.length) return;
  let any = false;
  p.legs.forEach((neu, k) => {
    const old = R.legs[k];
    if (k < R.i || old === neu) return;
    const leg =
      k > R.i
        ? sameTrack(old.route, neu.route) && neu
        : !R.busy && R.T && lateLeg(old, neu, R.T.s, id => R.alerted.has(id) || R.seen.has(id));
    if (!leg) return;
    R.legs[k] = leg;
    if (k === R.i) R.T.r = leg.route; // the same track, now with its tunnels: the position stays
    any = true;
  });
  if (!any) return;
  R.key = '';
  if (S.screen === 'ride') renderRide();
}
async function startRide(live, back = false) {
  if (S.ride) return go('ride'); // only one ride at a time
  const R = (S.ride = {
    intro: live ? 0 : Date.now() + 10000,
    live,
    legs: live ? [] : [...S.plan.legs],
    i: live ? 0 : S.legI,
    T: null,
    seen: new Set(),
    seenAt: new Map(),
    skip: new Set(),
    alerted: new Set(),
    offMiss: new Set(),
    browse: null,
    km: 0,
    back: false,
    key: '',
    msg: '',
    wiki: {},
    sim: !live && S.set.sim,
    all: [],
    t0: S.dep ? +S.dep : S.plan?.legs[S.legI]?.mdep ? Date.parse(S.plan.legs[S.legI].mdep) : Date.now(),
  }); // without a train, a simulation starts at the departure time chosen on the trip screen
  if (!live) {
    R.T = newT(R.legs[R.i]);
    R.pid = S.plan.id;
    R.title = S.plan.title;
  }
  if (!live && S.set.music !== 'off') music.warm(R.legs.flatMap(l => l.sights.map(x => x.cat))); // instruments ready before the first sight
  if (back) R.intro = 0; // continued after the app was closed: no opening again
  if (!live && S.set.speak && !back) {
    const f = introFacts(R.legs[R.i]);
    setTimeout(
      () =>
        tell(
          null,
          [
            `${t('today')}: ${f.dur}, ${t('nSights', f.n)}`,
            f.top.length ? `${t('tops')}: ${f.top.join(', ')}` : '',
            t(f.side),
          ]
            .filter(Boolean)
            .join('. '),
          false,
          { prio: 1, until: Date.now() + 60000 },
        ),
      900,
    );
  }
  go('ride');
  if (!R.sim) {
    R.gps = await gps(onFix, gpsErr, S.set.saver).catch(e => {
      gpsErr(e);
      return null;
    });
    if (native())
      Promise.resolve(Cap().Plugins?.LocalNotifications?.requestPermissions?.())
        .catch(() => {})
        .finally(async () => {
          if (!back && !live && S.set.notes !== false && (await checkExact())) {
            await nap(11000);
            if (S.ride === R && S.exactOff) {
              toast(`<span>${t('exactOff')}</span><button class="link" data-a="exact">${t('exactBtn')}</button>`);
              setTimeout(() => toast(), 10000);
            }
          }
        });
  }
  if (!back) R.began = Date.now();
  if (!R.sim && S.set.sensors !== false)
    try {
      R.motion = motion();
      R.trail = [];
    } catch {
      /* no sensors */
    }
  R.timer = setInterval(tick, 1000);
  saveRide(true);
  awake(true);
}
function onFix(f) {
  const R = S.ride;
  if (!R) return;
  if (R.gpsOff) gpsState(null);
  if (R.live) liveFix(f);
  if (R.T) {
    if (!R.live && R.legs[R.i]) R.T.vmax = vmaxAt(parts(R.legs[R.i]), R.T.s, busOf(R.legs[R.i])); // a leg by train and bus: each part its own limit
    R.T.fix(f);
    R.here = [f.lat, f.lon];
    // Started somewhere along the way: the first position finds the place on the line by itself. On a trip with
    // several legs it may be a later leg: if this one is far away (400 m or more), the leg the train is on is taken.
    if (!R.on && !R.live && R.T.off >= 400 && R.legs.length > 1) {
      let best = -1,
        bd = 400;
      R.legs.forEach((L, k) => {
        if (k === R.i) return;
        const T = new Tracker(L.route);
        T.fix(f);
        if (T.off < bd) {
          bd = T.off;
          best = k;
        }
      });
      if (best >= 0) {
        R.i = best;
        R.T = newT(R.legs[best]);
        R.T.fix(f);
        R.browse = null;
        R.key = '';
      }
    }
    if (!R.on && R.T.off < 400) {
      R.on = true;
      R.key = '';
    } // on (or right beside) the line: the ride really begins
    // Off the line. A bus: the planned route is kept and alerts pause until it is back (see detour() in ridelogic.js).
    // A train: re-route on the stored tracks, or online.
    const L0 = R.legs[R.i];
    if (R.detI !== R.i) {
      R.det = null;
      R.detI = R.i;
    }
    const D = R.live
      ? { act: null, st: null }
      : detour(R.det, {
          deviated: R.T.deviated && R.on,
          bus: busAt(parts(L0), R.T.s, busOf(L0)),
          s: R.T.s,
          now: Date.now(),
        });
    R.det = D.st;
    if (D.act === 'pause') {
      R.msg = t('offBus');
      R.key = '';
    } else if (D.act === 'resume') {
      for (const id of passedOff(L0.sights, D.from, R.T.s))
        if (!R.seen.has(id)) {
          R.offMiss.add(id);
          R.alerted.add(id);
        }
      R.msg = '';
      R.key = '';
    } else if (D.act === 'reroute' && !R.busy) {
      R.busy = true;
      R.msg = t('offRoute');
      reroute(R.legs[R.i], [f.lat, f.lon], { prefs: prefs(), dem, cover })
        .then(leg => {
          if (leg) {
            R.legs[R.i] = leg;
            R.T = newT(leg);
            R.T.fix(f);
            R.msg = '';
          } else R.msg = t('offNoData');
        })
        .catch(() => {
          R.msg = t('offNoData');
        })
        .finally(() => {
          R.busy = false;
          R.key = '';
        });
    } else if (!R.T.deviated && R.msg && !R.busy && !R.det?.off) R.msg = '';
  }
  tick();
}
// Before the ride can follow you: a calm waiting screen with what is happening and why.
function waitHTML() {
  const R = S.ride,
    k = R.wait || 'waitGps',
    L = R.legs?.[R.i],
    tr = L?.trains?.[L.ti || 0];
  const sub = {
    waitGps: R.live ? 'liveSub' : 'gpsSub',
    waitMove: 'moveSub',
    loadLive: 'loadSub',
    liveErr: 'liveErrSub',
    noRail: 'noRailSub',
  }[k];
  return `<header class="top"><div><div class="ttl">${R.live ? t('live') : esc(L.from.name) + ' → ' + esc(L.to.name)}</div>${tr ? `<small>${esc(tr.label)} · ${hm(new Date(tr.dep))}</small>` : ''}</div><button class="ic" data-a="endRide" aria-label="${t('stop')}">${I.x}</button></header>
  <div class="mid waitv"><div class="radar ${k}" aria-hidden="true"><i></i><i></i><i></i><span class="core">${k === 'noRail' ? I.gps : I.train}</span></div>
  <h1 class="tight center-t" id="wait">${t(R.gpsOff || k)}</h1><p class="muted center-t" id="waitsub">${t(R.gpsOff ? R.gpsOff + 'Sub' : sub)}</p>${R.gpsOff ? `<button class="pill center mt" data-a="gpsSettings">${t(R.gpsOff + 'Fix')}</button>` : ''}</div>
  ${R.live ? `<p class="note">${t('liveNote')}</p>` : ''}`;
}
function setWait(k) {
  const R = S.ride;
  if (!R || (R.T && !R.live) || R.wait === k) return;
  R.wait = k;
  if (S.screen === 'ride' && !R.T?.has) app.innerHTML = waitHTML();
}
function liveFix(f) {
  const R = S.ride,
    now = Date.now();
  if (f.heading != null && f.heading >= 0 && f.speed > 3) R.head = f.heading;
  else if (!R.p0) R.p0 = f;
  else if (fastDist([R.p0.lat, R.p0.lon], [f.lat, f.lon]) > 150) {
    R.head = bearing([R.p0.lat, R.p0.lon], [f.lat, f.lon]);
    R.p0 = f;
  }
  // Live only makes sense on a train: first check (one small map request) that a railway is within 500 m.
  // Not near one: say so, and check again once you have moved 1 km (at most every 2 min).
  const here = [f.lat, f.lon],
    moved = R.railAt ? fastDist(R.railAt, here) : Infinity;
  if (R.nearRail !== true && !R.railBusy && (R.nearRail == null || (moved > 1000 && now - (R.railT || 0) > 120000))) {
    R.railBusy = true;
    R.railAt = here;
    R.railT = now;
    net
      .overpass(
        `[out:json][timeout:15];way[railway~"^(rail|light_rail)$"](around:500,${f.lat.toFixed(5)},${f.lon.toFixed(5)});out ids 1;`,
        15000,
        1,
        20000,
      )
      .then(r => {
        R.nearRail = r.elements.length > 0;
      })
      .catch(() => {
        R.nearRail = true;
      }) // map servers busy: do not block live mode
      .finally(() => {
        R.railBusy = false;
        if (!R.T) setWait(R.nearRail ? 'waitMove' : 'noRail');
      });
  }
  if (!R.T)
    setWait(
      R.nearRail === false
        ? 'noRail'
        : R.railBusy && R.nearRail == null
          ? 'waitGps'
          : R.busy
            ? 'loadLive'
            : R.err
              ? 'liveErr'
              : 'waitMove',
    );
  if (R.nearRail !== true) return;
  const need = !R.T || R.T.s > R.T.r.len - 5000 || R.T.deviated;
  // One rebuild covers ~25 km of track and costs two map requests; never more often than every 90 s.
  if (R.busy || R.head == null || !need || (R.liveAt && now - R.liveAt < 90000)) return;
  R.busy = true;
  R.liveAt = now;
  liveLeg([f.lat, f.lon], R.T && !R.T.deviated ? R.T.r.head[R.T.i] : R.head, { prefs: prefs(), dem, cover })
    .then(leg => {
      R.legs = [leg];
      R.i = 0;
      R.T = newT(leg);
      R.T.fix(f);
      R.err = false;
      R.key = '';
      fetchWiki(
        [...leg.sights, ...leg.stops, ...(S.set.towns ? leg.towns : [])].filter(wikiKey),
        S.set.lang,
        R.wiki,
      ).catch(() => {});
    })
    .catch(() => {
      R.err = true;
    })
    .finally(() => {
      R.busy = false;
      if (!R.T) setWait(R.err ? 'liveErr' : 'waitMove');
    });
}
function rideView() {
  const R = S.ride,
    T = R.T;
  if (!T || !T.has) return null;
  const L = R.legs[R.i],
    s = T.s,
    v = T.v,
    ve = Math.max(v, 8),
    trn = L.trains?.[L.ti || 0];
  const now = R.sim ? (trn ? timeAt(L, s) : R.t0 + (s / 25) * 1000) : Date.now(); // a simulation runs on the train's own clock (darkness!)
  // when a sight ahead is reached: by the timetable (with the delay, and the waits at changes) when today's train is known
  const trE = !R.sim && !R.live && trn && Math.abs(Date.parse(trn.dep) - now) < 6 * 3600e3;
  // The delay is at least how far the clock is past the timetable here, so a late start does not show every sight as
  // due (0:00).
  const lag = trE ? lagAt(L, s, now) : 0;
  const reachAt = x =>
    x.s0 <= s ? now : trE ? Math.max(now, timeAt(L, x.s0) + lateTo(L, s, x.s0, lag)) : now + ((x.s0 - s) / ve) * 1000;
  const up = L.sights.filter(
    x => x.s1 > s && !isOff(L, x) && !R.seen.has(x.id) && !R.skip.has(x.id) && !isDark(x, new Date(reachAt(x))),
  );
  const tun = S.set.tunnels ? L.tunnels.find(u => s >= u.s0 && s <= u.s1) : null;
  const stop = L.stops.find(p => nm(p) && Math.abs(p.s - s) < 400),
    town = S.set.towns ? L.towns.filter(w => nm(w) && s >= w.s0 && s <= w.s1).sort((a, b) => a.dmin - b.dmin)[0] : null;
  const live = up.find(heard),
    rest = up.filter(x => tun || x !== live);
  // "Later": what comes next, and (greyed, at most two) sights ahead that were skipped, so one can be taken back in with a tap
  const offs = L.sights
    .filter(x => x.s1 > s && isOff(L, x))
    .slice(0, 2)
    .map(x => ({ s: x.s0, x, off: 1 }));
  const later = [
    ...[
      ...rest.slice(0, 5).map(x => ({ s: x.s0, x })),
      ...(S.set.tunnels ? L.tunnels.filter(u => u.s0 > s).map(u => ({ s: u.s0, u })) : []),
    ]
      .sort((a, b) => a.s - b.s)
      .slice(0, 4),
    ...offs,
  ].sort((a, b) => a.s - b.s);
  const br = R.browse != null ? L.sights.find(x => x.id === R.browse) || null : null;
  const darkN = L.sights.filter(x => x.s1 > s && !R.seen.has(x.id) && !R.skip.has(x.id)).length - up.length;
  // is it dark here now? If not yet, the hidden sights are ones the ride reaches after nightfall: say so, with the time
  const hid =
    darkN > 0 &&
    L.sights.find(x => x.s1 > s && !R.seen.has(x.id) && !R.skip.has(x.id) && !up.includes(x) && !isOff(L, x));
  let darkAt = null;
  if (hid && sunAlt(new Date(now), hid.lat, hid.lon) >= DARK_ALT)
    for (let m = 1; m <= 240; m++)
      if (sunAlt(new Date(now + m * 60000), hid.lat, hid.lon) < DARK_ALT) {
        darkAt = now + m * 60000;
        break;
      }
  const chap =
    (L.pool || [])
      .filter(
        c =>
          ['rivers', 'lakes', 'sea'].includes(c.cat) && c.s1 - c.s0 > 5000 && s >= c.s0 && s < c.s1 - 1000 && label(c),
      )
      .sort((a, b) => b.score - a.score)[0] || null;
  const tr = !R.sim && !R.live && trn && Math.abs(Date.parse(trn.dep) - now) < 6 * 3600e3 ? trn : null,
    dep = tr ? Date.parse(tr.dep) : 0; // today's train only
  const stand = !!tr && v < 3 && !R.T?.lost,
    pre = stand && s < 600 && now < dep + 120000; // standing; still at the first station before departure
  // How late the train runs: the clock against where the timetable says it should be now (only while moving on
  // today's train; smoothed). Arrival times and the minutes left for a change are corrected by it.
  if (tr && v >= 3 && s > 800) {
    const d = now - timeAt(L, s);
    R.late = R.late == null ? d : R.late * 0.85 + d * 0.15;
    if (R.late < EARLY && !(R.early ||= {})[R.i]) {
      R.early[R.i] = 1; // once per leg: the times shown now follow the earlier connection
      toast(`<span>${t('earlyNote')}</span>`);
      setTimeout(() => toast(), 4000);
    }
  }
  const late = tr ? lagAt(L, s, now) : 0,
    lateMin = Math.round(Math.max(0, late) / 60000);
  const eta = c => Date.parse(c.arr) + late;
  const chg0 = R.live
    ? null
    : changes(L).find(
        c =>
          !R.missed?.has(c.name) &&
          now < Math.max(Date.parse(c.dep), eta(c) + 60000) &&
          (eta(c) - now < 6 * 60000 || c.s - s < 4000) &&
          s > c.s - 15000,
      ) || null;
  // standing still: since when, and where (a train pulling out slowly, or a speed reading that lags, must not count)
  if (v >= 3 || R.standS == null || Math.abs(s - R.standS) > 60) {
    R.standT = v < 3 ? now : 0;
    R.standS = v < 3 ? s : null;
  }
  const miss = (() => {
    if (!tr || v >= 3 || R.sim || R.T?.guess || (Date.now() - (R.T?.gpsT || 0) > 60000 && R.motion?.moving !== false))
      return null; // GPS of the last minute, or the sensors say standing
    if (!R.standT || now - R.standT < 60000) return null; // asked only after a full minute without moving more than 60 m
    const c = changes(L).find(c => Math.abs(s - c.s) < 800),
      k = c ? c.name : 's' + R.i;
    const at = c
      ? { key: k, name: c.name, next: c.next, dep: Date.parse(c.dep), lat: c.lat, lon: c.lon, s: c.s }
      : s < 800
        ? {
            key: k,
            name: nm(L.from) || L.from.name,
            next: tr.label.split(' → ')[0],
            dep: Date.parse(tr.dep),
            lat: L.from.lat,
            lon: L.from.lon,
            s: 0,
          }
        : null;
    return at && !R.missDone?.has(k) && now > at.dep + Math.max(0, R.late || 0) + 90000 ? at : null;
  })();
  const nl = !R.live && R.i < R.legs.length - 1 ? R.legs[R.i + 1] : null,
    ntr = nl?.trains?.[nl.ti || 0];
  const reach =
    tr && ntr && late >= 120000
      ? (() => {
          const a = Date.parse(tr.arr) + late,
            d = Date.parse(ntr.dep) + (R.legLate?.[R.i + 1] || 0);
          return a > d - 120000
            ? { k: R.i + 1, name: nm(nl.from) || nl.from.name, next: ntr.label.split(' → ')[0], dep: d, arr: a }
            : null;
        })()
      : null;
  const chg = chg0 && {
    ...chg0,
    eta: eta(chg0),
    left: Math.round((Date.parse(chg0.dep) - eta(chg0)) / 60000),
    here: now >= eta(chg0) - 30000 || chg0.s - s < 150,
  }; // here: by the clock, or standing at the stop itself
  // where you get off next: the next change, else the end of this leg; when (timetable plus delay, else distance and speed)
  const nextChg = R.live ? null : changes(L).find(c => c.s > s + 200),
    endP = L.stops.filter(p => nm(p)).at(-1);
  const arr = R.live
    ? null
    : nextChg
      ? {
          name: nextChg.name,
          s: nextChg.s,
          at: tr ? eta(nextChg) : R.sim && trn ? Date.parse(nextChg.arr) : now + ((nextChg.s - s) / ve) * 1000,
          chg: nextChg,
        }
      : {
          name: endP ? nm(endP) : nm(L.to) || '',
          s: L.route.len,
          at: tr
            ? Date.parse(tr.arr) + late
            : R.sim && trn
              ? Date.parse(trn.arr)
              : now + ((L.route.len - s) / ve) * 1000,
          last: R.i === R.legs.length - 1,
        };
  // speed over the last minutes (moving only): for times far ahead the speed of this moment says little
  if (v >= 3) R.vAvg = R.vAvg ? R.vAvg * 0.98 + v * 0.02 : v;
  return {
    L,
    s,
    v,
    ve,
    now,
    chg,
    miss,
    reach,
    arr,
    lateMin,
    next: br || live,
    live,
    up,
    br,
    tun: br ? null : tun,
    stop,
    town,
    later,
    darkN,
    darkAt,
    stand,
    pre,
    chap,
    tr,
    late,
    at: x => Math.max(timeAt(L, x) + lateTo(L, s, x, late), pre ? dep : now),
  }; // the measured delay too: "at 10:32" while 5 min late was the plan's time
}
// Timetable time at a point of the leg: between the stops' own times, else between departure and arrival.
// where the timetable (plus the delay) says the train is now; null without today's train
// How far the ride runs behind the timetable at s (ms). Ahead of it counts too, as a negative value, once the measured
// delay is below EARLY: an earlier bus or train than the planned one, of the same line. Smaller gaps come from the
// timetable itself (times between two stops are estimated), so they are left out.
const EARLY = -120000;
const lagOf = m => (m < EARLY ? m : Math.max(0, m || 0));
function lagAt(L, s, now) {
  const m = S.ride?.late || 0;
  return m < EARLY ? m : Math.max(0, now - timeAt(L, s), m);
}
function sByTime(L) {
  const tr = L?.trains?.[L.ti || 0],
    now = Date.now() - lagOf(S.ride?.late);
  if (!tr || now < Date.parse(tr.dep) || now > Date.parse(tr.arr) + 3600e3) return null;
  let a = 0,
    b = L.route.len;
  for (let k = 0; k < 30; k++) {
    const m = (a + b) / 2;
    if (timeAt(L, m) < now) a = m;
    else b = m;
  }
  return a;
}
// The delay that is left at x: the wait at each change on the way there takes it up (3 min late with 12 min to change:
// the next bus still leaves on time).
function lateTo(L, s, x, late) {
  if (late < 0) return chgAhead(L, s, x) ? 0 : late; // ahead: until the next change, where one waits for the connection
  if (!(late > 0)) return 0;
  for (const c of changes(L)) if (c.s > s + 150 && c.s < x) late = Math.max(0, late - Math.max(0, c.mins) * 60000);
  return late;
}
const chgAhead = (L, s, x) => changes(L).some(c => c.s > s + 150 && c.s < x);
function timeAt(L, s) {
  const tr = L.trains[L.ti || 0],
    pts = [[0, Date.parse(tr.dep)]];
  for (const p of L.stops) {
    const c = tr.chg?.find(x => x.name === p.name && x.arr && x.dep),
      m = tr.stops?.find(x => x.t && x.name === p.name);
    if (c)
      pts.push([p.s, Date.parse(c.arr)], [p.s + 1, Date.parse(c.dep)]); // a change: arrive, wait, and on with the next one
    else if (m) pts.push([p.s, Date.parse(m.t)]);
  }
  pts.push([L.route.len, Date.parse(tr.arr)]);
  pts.sort((a, b) => a[0] - b[0]);
  for (let k = 1; k < pts.length; k++)
    if (s <= pts[k][0]) {
      const [s0, t0] = pts[k - 1],
        [s1, t1] = pts[k];
      return t0 + (s1 > s0 ? (s - s0) / (s1 - s0) : 0) * (t1 - t0);
    }
  return pts.at(-1)[1];
}
// Shown countdowns run down by the second and move towards the measured value by at most 0.5 s per second; they jump
// only when far off.
const ETA = new Map();
function etaSec(key, raw) {
  const now = Date.now(),
    e = ETA.get(key);
  let v;
  if (!e || now - e.t > 5000 || Math.abs(raw - e.v) > Math.max(30, raw * 0.4)) v = raw;
  else {
    const dt = (now - e.t) / 1000;
    v = e.v - dt;
    v += Math.max(-0.5 * dt, Math.min(0.5 * dt, raw - v));
  }
  // the shown whole second never climbs back by 1 or 2 (22, 23, 22 flashed): a rise is shown from 3 s on
  v = Math.max(0, v);
  let r = Math.round(v);
  if (e && now - e.t <= 5000 && r > e.r && r - e.r < 3) r = e.r;
  ETA.set(key, { v, t: now, r });
  return r;
}
const etaT = (V, x, key) => (x - V.s <= 0 ? t('now') : V.v < 3 ? km(x - V.s) : clock(etaSec(key, secsTo(V, x))));
// Standing: sights ahead show their timetable time ("at 17:42").
// Seconds until the train reaches x: timetable plus delay when far (over 3 km), the speed when near.
const secsTo = (V, x) =>
  V.tr && (x - V.s > 3000 || chgAhead(V.L, V.s, x))
    ? Math.max(0, (timeAt(V.L, x) + lateTo(V.L, V.s, x, V.late) - V.now) / 1000)
    : (x - V.s) / (x - V.s > 3000 && S.ride?.vAvg ? Math.max(S.ride.vAvg, 8) : V.ve);
const when = (V, x) =>
  V.stand && (x > V.s || V.pre) ? t('atTime', hm(new Date(V.at(x)))) : etaT(V, x, 's' + Math.round(x));
// The opening of a ride: how long, how many sights, the highlights and where to sit (shown ~10 s, spoken once).
function introFacts(L) {
  const tr = L.trains?.[L.ti || 0],
    min = tr ? Math.round((Date.parse(tr.arr) - Date.parse(tr.dep)) / 60000) : Math.round(L.route.len / 25 / 60);
  const top = [...L.sights]
    .filter(x => x.kind === 'point' && label(x))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(label);
  const rv0 = revs(L),
    c = seatAdvice(L.sights.filter(x => !isOff(L, x)).map(x => ({ side: seatSide(x, rv0) }))),
    side = c.R > c.L ? 'sitR' : c.L > c.R ? 'sitL' : 'sitAny';
  return {
    dur: min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`,
    n: L.sights.length,
    top,
    side,
  };
}
function chapHTML(V, slim) {
  return slim
    ? `<div class="chapter slim">${I.wave}<b>${esc(label(V.chap))}</b><em>${km(V.chap.s1 - V.s)} · ${sideWord(flip(V.chap.side))}</em></div>`
    : `<div class="chapter rise">${I.wave}<span><small>${t('alongside')}</small><b>${esc(label(V.chap))}</b></span><em>${km(V.chap.s1 - V.s)} · ${sideWord(flip(V.chap.side))}</em></div>`;
}
function introHTML(L) {
  const f = introFacts(L);
  return `<div class="intro rise"><small class="cap">${t('today')}</small><b>${f.dur} · ${t('nSights', f.n)}</b>${f.top.length ? `<span>${t('tops')}: ${f.top.map(esc).join(', ')}</span>` : ''}<span class="blue">${(P => (P ? (q => (q.n ? t('untilAt', t(q.best ? 'sit' + q.best : 'sitAny'), esc(cutName(P.to))) : t(f.side)))(partBest(L, P, x => timeAt(L, x.s0))) : t(f.side)))(parts(L)[0])}</span></div>`;
}
function rideHTML(V) {
  const R = S.ride,
    L = V.L,
    n = V.next,
    sd = n && flip(n.side),
    place = V.stop ? ['atStation', V.stop] : V.town ? ['passing', V.town] : null;
  return `<header class="top"><div>${R.live ? `<div class="ttl">${t('live')}</div>` : `<button class="ttl ttlb" data-a="tripline" aria-label="${t('tripLine')}">${esc(L.from.name)} → ${esc(L.to.name)}<em>›</em></button>`}<small id="left"></small></div>
    <div class="row"><button class="link" data-a="sum" aria-label="${t('seenN', R.seen.size)}">${I.check}${R.seen.size}</button><button class="ic" data-a="go" data-to="settings" aria-label="${t('settings')}">${I.sliders}</button><button class="ic" data-a="endAsk" aria-label="${t('stop')}">${I.x}</button></div></header>
  ${gpsBox()}${R.msg ? `<p class="box">${esc(R.msg)}</p>` : ''}${V.reach && !V.miss ? `<button class="reach rise" data-a="legPick" data-k="${V.reach.k}">${I.swap}<span><small>${t('reachQ', esc(V.reach.next), hm(new Date(V.reach.dep)), esc(V.reach.name))}</small><b>${tv('reachPick')}</b></span><em>›</em></button>` : ''}
  <button class="seatchip${R.ask > Date.now() ? ' ask rise' : ''}" data-a="seat">${R.ask > Date.now() ? esc(R.askMsg || t('newTrain')) : `${t(R.back ? 'facingB' : 'facingF')} · ${t('win' + (R.win || 'B'))}`}<em>›</em></button>
  ${
    V.tun
      ? `<div class="mid"><div class="tunfx" aria-hidden="true"><i></i><i></i><i></i></div><small class="cap">${t('inTunnel')}</small><div class="t2">${t('viewBack')}</div><span id="cd" class="big"></span><div class="bar thin"><i id="tbar"></i></div></div>`
      : `
  <div class="rcard">${
    V.miss
      ? missHTML(V.miss)
      : R.intro > Date.now() && !V.chg
        ? introHTML(L)
        : V.chg
          ? `<div class="chgcard rise">${I.swap}<span><small>${V.chg.here ? t('chgHere') : t('chgIn', Math.max(1, Math.ceil((V.chg.eta - V.now) / 60000)))}${V.lateMin >= 2 ? ' · ' + t('lateN', V.lateMin) : ''}</small><b>${t('chgAt', esc(V.chg.name))} · ${V.chg.here ? (m => (m >= 1 ? t('chgLeft', m) : t('chgNowGo')))(Math.ceil((Date.parse(V.chg.dep) - V.now) / 60000)) : V.chg.left < 1 ? t('chgTight') : t(V.lateMin >= 2 ? 'minChgAbout' : 'minChg', V.chg.left)}</b><em>${esc(V.chg.next)}${V.chg.dir ? ' → ' + esc(V.chg.dir) : ''} · ${t('chgDepAt', hm(new Date(V.chg.dep)))}${platform(V.chg) ? ' · ' + esc(platform(V.chg)) : ''}</em>${(P => {
              const q = P && partBest(L, P, x => timeAt(L, x.s0));
              return q && q.n
                ? `<em class="blue">${t(V.chg.bus ? 'nextSeatBus' : 'nextSeat', t(q.best ? 'sit' + q.best : 'sitAny'))}</em>`
                : '';
            })(
              parts(L).find(P => P.a === V.chg.s),
            )}${V.chg.bin == null || !V.chg.bus === !V.chg.bin ? `<button class="link stayr" data-a="chgStay" data-n="${esc(V.chg.name)}">${t(V.chg.bin ? 'stayHereB' : 'stayHere')}</button>` : ''}</span></div>`
          : V.arr && S.set.arrive && R.arrOn === V.arr.name
            ? `<div class="chgcard arr rise">${I.clock}<span><small>${t('arrSoon')}</small><b>${esc(V.arr.name)} · ${t('chgIn', Math.max(1, Math.ceil((V.arr.at - V.now) / 60000)))}</b></span></div>`
            : V.chap && !place
              ? chapHTML(V, false)
              : place
                ? `<button class="place" data-a="place">${I.town}<span><small>${t(place[0])}</small><b>${esc(nm(place[1]))}</b></span><em>${t('about')} →</em></button>${V.chap ? chapHTML(V, true) : ''}`
                : ''
  }</div>
  <div class="nav"><button class="ic" data-a="browse" data-d="-1" aria-label="${t('prevSight')}" ${n && L.sights.indexOf(n) <= 0 ? 'disabled' : ''}>${I.back}</button>
  <button class="next" data-a="openNext" ${n ? '' : 'disabled'}>${
    n
      ? `<small class="cap">${V.br ? L.sights.indexOf(n) + 1 + ' / ' + L.sights.length : t('nextSight')}</small><b class="nm">${esc(label(n))}${mustMark(n)}</b><span id="cd" class="big"></span>
    <span class="side nudge${sd}">${sd === 'L' ? I.L(22) : sd === 'B' ? I.B(22) : ''}${sideWord(sd)}${sd === 'R' ? I.R(22) : ''}</span>`
      : `<span class="muted">${V.darkN > 0 ? (V.darkAt ? t('darkLater', V.darkN, hm(new Date(V.darkAt))) : t('darkNow', V.darkN)) : t('noMore')}</span>`
  }</button>
  <button class="ic flipx" data-a="browse" data-d="1" aria-label="${t('nextBtn')}" ${!n || L.sights.indexOf(n) >= L.sights.length - 1 ? 'disabled' : ''}>${I.back}</button></div>
  ${V.br ? `<div class="row center brrow">${V.br.s0 <= V.s ? `<button class="pill line${R.seen.has(V.br.id) ? ' on' : ''}" data-a="brSeen" aria-pressed="${R.seen.has(V.br.id)}">${R.seen.has(V.br.id) ? I.check + t('seenOne') : '<span class="ring"></span>' + t('notSeen')}</button>` : ''}<button class="pill line" data-a="toLive">${t('toLive')}</button></div>` : ''}`
  }
  <div class="grow"></div>
  <div class="cap row sp tools"><span>${V.later.length ? t('later') : ''}</span><span class="row gap"><button class="link" data-a="whats">${I.eye}${t('whats')}</button><button class="link" data-a="map">${I.map}${t('map')}</button></span></div>
  ${
    V.later.length
      ? `<ul class="later">${(n && !V.br && V.later.some(l => l.s < n.s0)
          ? [...V.later, { s: n.s0, x: n, cur: 1 }].sort((a, b) => a.s - b.s)
          : V.later
        )
          .map(l =>
            l.cur
              ? `<li class="currow" data-id="${esc(String(l.x.id))}"><span data-s="${l.s}"></span><span class="g">${esc(label(l.x))}${mustMark(l.x)}<small class="blk">${t('nextSight')}</small></span><i class="badge">${flip(l.x.side)}</i></li>`
              : l.u
                ? `<li class="muted" data-id="u${l.u.s0}"><span data-s="${l.s}"></span><span class="g">${t('tunnel')} · ${km(l.u.s1 - l.u.s0)}</span>${I.tunnel}</li>`
                : l.off
                  ? `<li class="off" data-a="rideSight" data-id="${esc(l.x.id)}" role="button" tabindex="0"><span data-s="${l.s}"></span><span class="g">${esc(label(l.x))}<small class="blk">${t('skippedTap')}</small></span><i class="badge">${flip(l.x.side)}</i></li>`
                  : `<li class="${heard(l.x) ? '' : 'far'}" data-id="${esc(String(l.x.id))}"><span data-s="${l.s}"></span><span class="g">${esc(label(l.x))}${mustMark(l.x)}${heard(l.x) ? '' : `<small class="blk">${t('farSide')}</small>`}</span><i class="badge">${flip(l.x.side)}</i></li>`,
          )
          .join('')}</ul>`
      : ''
  }`;
}
// Started away from the railway line (at home, on the way to the station): say so and wait, instead of guessing.
const away = () => {
  const R = S.ride;
  return R && !R.sim && !R.live && !R.on && R.T?.has;
};
function awayHTML() {
  const R = S.ride,
    L = R.legs[R.i],
    st = L.from,
    tr = L.trains?.[L.ti || 0];
  const toSt = R.here && st?.lat != null ? km(fastDist(R.here, [st.lat, st.lon])) : '';
  return `<header class="top"><div><div class="ttl">${esc(L.from.name)} → ${esc(L.to.name)}</div><small>${tr ? `${esc(tr.label)} · ${hm(new Date(tr.dep))}` : ''}</small></div><button class="ic" data-a="endRide" aria-label="${t('stop')}">${I.x}</button></header>
  ${gpsBox()}<div class="mid"><span class="pop muted awayic">${busNow() ? I.bus : I.train}</span><h1 class="tight center-t">${tv('notOnLine')}</h1><p class="muted center-t" id="awayd">${tv('lineAway', km(R.T.off), toSt, esc(st.name))}</p></div>
  <div class="grow"></div><p class="note">${tv('startsOnLine')}</p>`;
}
// another sight (‹ ›, back to live): the old one slides out the way you came from, the new one in from the other side,
// its lines one after the other, a touch past their place and back; the rest of the screen stays still
function slideSight(ghost, d) {
  const n = $('.nav .next');
  if (!n || matchMedia('(prefers-reduced-motion: reduce)').matches) return ghost?.remove();
  if (ghost) {
    document.body.append(ghost);
    ghost.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translateX(${-d * 70}px)`, opacity: 0 },
      ],
      { duration: 210, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' },
    ).onfinish = () => ghost.remove();
  }
  [...n.children].forEach((c, i) =>
    c.animate(
      [
        { transform: `translateX(${d * 80}px)`, opacity: 0 },
        { transform: `translateX(${-d * 5}px)`, opacity: 1, offset: 0.72 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 420, delay: 90 + i * 40, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' },
    ),
  );
}
function renderRide(force) {
  const R = S.ride;
  if (away()) {
    if (R.key !== 'away' + (R.gpsOff || '') || force) {
      R.key = 'away' + (R.gpsOff || '');
      app.className = 's-ride';
      app.innerHTML = awayHTML();
    } else {
      const d = $('#awayd'),
        L = R.legs[R.i];
      if (d)
        d.textContent = tv(
          'lineAway',
          km(R.T.off),
          R.here ? km(fastDist(R.here, [L.from.lat, L.from.lon])) : '',
          L.from.name,
        );
    }
    return;
  }
  const V = R && rideView();
  if (!V) return;
  const key = [
    R.i,
    R.gpsOff,
    V.miss?.key,
    V.reach?.dep,
    V.next?.id,
    R.browse,
    V.br && R.seen.has(V.br.id),
    !!V.tun,
    V.stop?.id || V.town?.id,
    R.back,
    V.later.map(l => (l.off ? 'o' : '') + (l.x?.id || l.s)).join(),
    R.seen.size,
    R.msg,
    S.set.lang,
    V.chap?.id,
    R.back,
    R.askMsg,
    V.chg?.name,
    V.chg && V.chg.here,
    V.lateMin >= 2,
    R.arrOn,
    R.intro > Date.now(),
    R.win,
    R.ask > Date.now(),
    S.set.across,
  ].join('|');
  // a change of trains: you sit down anew, so the seat chip asks how you sit now (facing, window), with the seat advice
  // for the train you are in now. Until you answer, facing and window stay as they were.
  R.chgDone ||= new Set();
  for (const c of R.live ? [] : changes(V.L))
    if (V.s > c.s + 150 && !R.chgDone.has(c.name)) {
      R.chgDone.add(c.name);
      if (V.s > c.s + 3000) continue; // joined after it: nothing to ask
      R.ask = Date.now() + 120000;
      R.askMsg = seatAsk(
        V.L,
        parts(V.L).find(q => q.a === c.s),
      );
      R.key = '';
    }
  // the train changed direction at a stop: you now face the other way; your window stays your window
  R.rev ||= { at: revs(V.L), done: new Set() };
  for (const q of R.rev.at)
    if (V.s > q + 150 && !R.rev.done.has(q)) {
      R.rev.done.add(q);
      if (V.s > q + 3000) continue; // joined after it: nothing to switch
      R.back = !R.back;
      R.ask = Date.now() + 120000;
      R.askMsg = t('revNote', nm(V.L.stops.find(p => p.s === q) || {}) || '', t(R.back ? 'facingB' : 'facingF'));
      R.key = '';
      if (S.set.speak && R.on !== false) tell(null, R.askMsg, false, { prio: 50, until: Date.now() + 60000 });
    }
  if (
    V.chg &&
    !(R.chgSaid ||= new Set()).has(V.chg.name) &&
    V.chg.eta - V.now < 150000 &&
    S.set.speak &&
    R.on !== false
  ) {
    // about 2.5 min before a change
    R.chgSaid.add(V.chg.name);
    const c = V.chg,
      nx = [c.next, c.dir && t('toward', c.dir)].filter(Boolean).join(' ');
    tell(
      null,
      [
        c.left < 1 ? t('chgSayTight', c.name, nx, hm(new Date(c.dep))) : t('chgSay', c.name, nx, c.left),
        c.tout ? t('chgFrom', c.tout) : '',
      ]
        .filter(Boolean)
        .join(' '),
      false,
      { prio: 50, until: Math.max(Date.parse(c.dep), c.eta + 60000) },
    );
  }
  // arrival alarm: 5 minutes before the stop where you get off (the next change or the end of this leg)
  if (V.arr && S.set.arrive && R.on !== false) {
    const left = V.arr.at - V.now,
      k = R.i + ':' + V.arr.name;
    if (
      left <= 5 * 60000 &&
      left > -60000 &&
      V.arr.s - V.s < 15000 &&
      V.s > 1500 &&
      !(R.arrSaid ||= new Set()).has(k)
    ) {
      R.arrSaid.add(k);
      R.arrOn = V.arr.name;
      R.key = '';
      const mins = Math.max(1, Math.round(left / 60000)),
        msg = t(
          V.arr.chg ? 'arrSayChg' : V.arr.last ? 'arrSayEnd' : 'arrSay',
          V.arr.name,
          mins <= 1 ? t('arrIn1') : t('arrIn', mins),
        );
      signal();
      if (!S.set.vib) buzz(BUZZ.stop); // a stop coming up is felt even with vibration switched off
      if (S.set.speak) tell(null, msg, false, { prio: 60, until: V.arr.at + 60000 });
      if (document.hidden)
        LNs()
          ?.schedule({
            notifications: [
              { id: 9, title: msg, body: NAME, schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true } },
            ],
          })
          .catch(() => {});
    }
    if (R.arrOn && R.arrOn !== V.arr.name) R.arrOn = null;
  }
  // a border: "You are now in Germany" (worked out from the track when the leg started)
  if (R.bdKey !== R.i + ':' + V.L.route.len) {
    R.bdKey = R.i + ':' + V.L.route.len;
    R.bd = null;
    bordersOf(V.L.route)
      .then(b => {
        R.bd = b.map(x => ({ ...x, done: V.s > x.s }));
      })
      .catch(() => {
        R.bd = [];
      });
  }
  for (const b of R.bd || [])
    if (!b.done && V.s > b.s) {
      b.done = true;
      if (V.s > b.s + 4000) continue;
      const name = countryName(b.to, S.set.lang),
        msg = t('nowIn', name);
      toast(msg);
      setTimeout(() => toast(), 4500);
      if (S.set.speak && R.on !== false) tell(null, msg, false, { prio: 2, until: Date.now() + 90000 });
    }
  if (V.chap && V.chap.id !== R.chapId && R.browse == null) {
    R.chapId = V.chap.id;
    if (S.set.speak && R.on !== false && mine(V.chap))
      tell(null, t('chapSay', label(V.chap), km(V.chap.s1 - V.s), sideWord(flip(V.chap.side))), false, {
        prio: 1,
        until: Date.now() + 60000,
      });
  }
  const slide = R.slide;
  R.slide = 0;
  let ghost = null;
  // the minute numbers on the cards (to the change, time to change, late, to the arrival) wobble with the speed: when
  // only they change, the screen is drawn again without its entrance animations (it flashed every few seconds)
  const nums = [
      V.chg && Math.ceil((V.chg.eta - V.now) / 60000),
      V.chg?.left,
      V.chg && V.chg.here && Math.ceil((Date.parse(V.chg.dep) - V.now) / 60000),
      V.lateMin >= 2 && V.lateMin,
      R.arrOn && Math.ceil((V.arr.at - V.now) / 60000),
    ].join('|'),
    quiet = key === R.key && nums !== R.nums && !force;
  R.nums = nums;
  if (key !== R.key || force || quiet) {
    if (slide) {
      const o = $('.nav .next');
      if (o) {
        const r = o.getBoundingClientRect();
        ghost = o.cloneNode(true);
        ghost.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
        ghost.removeAttribute('data-a');
        ghost.className = o.className + ' ghost';
        Object.assign(ghost.style, {
          position: 'fixed',
          left: r.left + 'px',
          top: r.top + 'px',
          width: r.width + 'px',
          height: r.height + 'px',
          margin: 0,
        });
      }
    }
    const lists = R.key && S.screen === 'ride' && app.classList.contains('s-ride') ? snapLists() : null;
    R.key = key;
    const sy = quiet ? app.scrollTop : 0;
    app.className = 's-ride' + (V.tun ? ' dark' : '') + (slide ? ' nofx' : '') + (quiet ? ' still' : '');
    app.innerHTML = rideHTML(V);
    if (quiet) app.scrollTop = sy;
    if (lists) playLists(lists);
    if (slide) slideSight(ghost, slide);
  }
  const set = (q, v) => {
    const e = $(q);
    if (e && e.textContent !== v) {
      const x = e.scrollLeft;
      e.textContent = v;
      e.scrollLeft = x;
    }
  }; // unchanged text is left alone (and where it was swiped to)
  set(
    '#cd',
    V.tun
      ? clock(etaSec('tun' + V.tun.s1, secsTo(V, V.tun.s1)))
      : V.next
        ? V.s > V.next.s1
          ? t('passed')
          : when(V, V.next.s0)
        : '',
  );
  const cdEl = $('#cd');
  if (cdEl)
    cdEl.classList.toggle('word', !/^[\d:]+$/.test(cdEl.textContent) && !/\d/.test(cdEl.textContent.slice(0, 1)));
  // minutes left: by the timetable plus the delay on today's train (moving or not); otherwise by the speed of the last minutes
  const trn = V.L.trains?.[V.L.ti || 0],
    byTable = V.tr
      ? Math.max(
          0,
          (Date.parse(V.tr.arr) + (V.late < 0 ? lateTo(V.L, V.s, V.L.route.len, V.late) : V.late) - Date.now()) / 60000,
        )
      : trn && V.v < 3
        ? Math.max(0, (new Date(trn.arr) - Date.now()) / 60000)
        : null;
  const gAge = R.sim || !R.T?.gpsT ? 0 : (Date.now() - R.T.gpsT) / 1000,
    gWeak =
      !R.sim &&
      !V.tun &&
      ((gAge > 45 && (R.T?.fixV || 0) > 3) || (R.T?.weakSince && Date.now() - R.T.weakSince > 20000));
  const gTxt =
    R.T?.guess && !R.sim ? t('gpsFind') : !gWeak ? '' : gAge > 120 ? t('gpsNone', Math.round(gAge / 60)) : t('gpsWeak');
  // GPS weak for half a minute outside tunnels and stations: often the phone is too far from the window (a train's
  // metal body blocks the signal). Said once, in a small message; again at most every 10 minutes.
  if (
    gWeak &&
    !R.gpsOff &&
    !R.T?.guess &&
    !V.tun &&
    R.T?.weakSince &&
    Date.now() - R.T.weakSince > 30000 &&
    !V.L.stops.some(p => Math.abs(p.s - V.s) < 400) &&
    Date.now() - (R.gpsHintT || 0) > 600000 &&
    S.screen === 'ride'
  ) {
    R.gpsHintT = Date.now();
    toast(`<span>${tv('gpsHint')}</span><button class="link blue" data-a="toastOk">${t('ok')}</button>`);
    clearTimeout(R.gpsHintX);
    R.gpsHintX = setTimeout(() => toast(), 9000);
  }
  $('#left')?.classList.toggle('gpsw', !!gTxt && !R.T?.guess);
  set(
    '#left',
    `${gTxt ? gTxt + ' · ' : ''}${t('minLeft', Math.round(byTable ?? (V.L.route.len - V.s) / Math.max(R.vAvg || V.ve, 8) / 60))}${V.lateMin >= 2 ? ' · ' + t('lateN', V.lateMin) : ''} · ${R.sim ? t('simulated') : [R.live && !R.T?.lost ? (mph() ? Math.round((V.v * 3.6) / 1.609) + ' mph' : Math.round(V.v * 3.6) + ' km/h') : '', online() ? '' : t('offline')].filter(Boolean).join(' · ')}`.replace(
      / · $/,
      '',
    ),
  );
  $('#cd')?.classList.toggle(
    'hot',
    !V.tun && !!V.next && V.v >= 3 && V.next.s0 > V.s && (V.next.s0 - V.s) / V.ve <= 10,
  );
  const tb = $('#tbar');
  if (tb && V.tun) tb.style.width = Math.round((100 * (V.s - V.tun.s0)) / (V.tun.s1 - V.tun.s0)) + '%';
  for (const e of app.querySelectorAll('[data-s]')) e.textContent = when(V, +e.dataset.s);
}
function tick() {
  sensorStep();
  gpsWatch();
  {
    const R = S.ride,
      T = R?.T;
    if (T?.guess && !R.sim) {
      const a = sByTime(R.legs[R.i]);
      if (a != null && a > T.s) {
        T.s = T.fixS = a;
        T.i = Math.round(a / T.r.step);
        T.fixT = Date.now();
      }
    }
  }
  {
    const e = !sheetEl.hidden && document.getElementById('tlspd');
    if (e) e.textContent = spdTxt();
    else if (S.ride) S.ride.vShow = S.ride.T?.has ? S.ride.T.v : null;
  }
  if (S.ride && !sheetEl.hidden && sheetEl.querySelector('.tline') && Date.now() - (tick.tl || 0) > 5000) {
    tick.tl = Date.now();
    tripLine(true);
  }
  if (S.ride && !sheetEl.hidden && sheetEl.querySelector('.whatsl')) whatsRefresh(); // "What's that?" open: follows the train (stored sights only, no request)
  const R = S.ride;
  if (!R || !R.T) return;
  saveRide(); // every 15 s (also before the line is reached: the ride itself is what is kept)
  if (R.sim) R.T.simStep(10);
  else R.T.tick();
  const V = rideView();
  if (!V) return;
  if (away()) {
    if (S.screen === 'ride' && !document.hidden) renderRide();
    return;
  } // not on the line yet: no alerts, no progress
  // a sight on your side (or a must across) that the train has gone past in daylight counts as seen, with the time it
  // was passed; "Couldn't see it" takes it out again. Before, only a tap on "Seen it" counted ("1 of 1" after 3 passed).
  for (const x of V.L.sights)
    if (
      x.s1 <= V.s &&
      heard(x) &&
      !isOff(V.L, x) &&
      !R.seen.has(x.id) &&
      !R.skip.has(x.id) &&
      !R.offMiss?.has(x.id) &&
      !R.det?.off &&
      !isDark(x, new Date(V.now))
    ) {
      R.seen.add(x.id);
      R.seenAt.set(x.id, V.tr ? Math.min(V.now, timeAt(V.L, x.s1) + V.late) : V.now);
    }
  const n = V.live,
    dt = !n ? Infinity : V.pre ? (V.at(n.s0) - Date.now()) / 1000 : (n.s0 - V.s) / V.ve;
  R.gps?.setMode(dt < 90 ? 'approach' : 'cruise'); // precise GPS only shortly before a sight
  // The next sight, about 30 s before it is in view. If the previous alert is still open, the new one waits as a line
  // at its foot.
  const c = V.tun || R.det?.off ? null : V.up.find(x => heard(x) && !R.alerted.has(x.id)), // off the line on a bus: no alerts
    a = R.alert;
  let pending = null;
  if (c) {
    const dc = V.pre ? (V.at(c.s0) - Date.now()) / 1000 : (c.s0 - V.s) / V.ve;
    if (dc <= 30) {
      if (!isSpecial(c)) R.alerted.add(c.id);
      else if (a && a !== c && V.s < a.s1 && V.s < c.s0) pending = c;
      else if (V.s < c.s0 - 150 && V.up.some(p => p !== c && R.alerted.has(p.id) && p.s0 < c.s0 && V.s < p.s0))
        pending = c;
      else {
        R.alerted.add(c.id);
        openAlert(c, true, V.ve > 0.5 ? Date.now() + (Math.max(0, c.s1 - V.s) / V.ve) * 1000 : Infinity);
      }
    }
  }
  {
    const ln = $('#anext');
    if (ln) {
      const txt = pending
        ? `${t('nextUp')}: ${label(pending)} · ${t('look' + flip(pending.side))} · ${t('inT', etaT(V, pending.s0, 's' + Math.round(pending.s0)))}`
        : '';
      if (ln.textContent !== txt) ln.textContent = txt;
      if (ln.hidden !== !pending) {
        ln.hidden = !pending;
        alertEl.classList.toggle('hasnext', !!pending);
        fitPhoto();
      }
    }
  }
  if (R.alert) {
    const a = R.alert,
      cap = $('#acap');
    if (V.s > a.s1 + 100 && R.alertAuto) {
      R.skip.add(a.id);
      closeAlert();
    } else if (cap && V.s > a.s1) cap.textContent = t('passed');
    else if (cap)
      cap.textContent = V.pre
        ? when(V, a.s0)
        : V.s < a.s0
          ? t('inT', etaT(V, a.s0, 's' + Math.round(a.s0)))
          : `${t('now')} · ${t('visible', clock(etaSec('vis' + a.id, (a.s1 - V.s) / V.ve)))}`;
  }
  if (document.hidden && n && isSpecial(n)) lockNote(n, dt);
  if (document.hidden) noteAhead();
  if (V.s >= V.L.route.len - 100 && !R.live) {
    // end of this leg
    R.all.push(...sumItems(V.L));
    R.km += V.L.route.len / 1000;
    if (R.i < R.legs.length - 1) {
      R.i++;
      R.browse = null;
      R.resS = 0;
      R.late = R.legLate?.[R.i] ?? null;
      R.T = newT(R.legs[R.i]);
      R.key = '';
      if (R.win || R.back) {
        R.ask = Date.now() + 90000;
        R.askMsg = seatAsk(R.legs[R.i], parts(R.legs[R.i])[0] || { i: 0, a: 0, b: R.legs[R.i].route.len + 1 });
      }
      R.rev = null;
      R.chgDone = null;
    } else return ACT.endRide();
  }
  if (S.screen === 'ride' && !document.hidden) {
    renderRide();
    mapTick(rideView());
  }
}
// The track a ride covered: the parts before in full, the current one up to where the train is (and RIDE_SLACK on, so a
// ride ended on the approach to its last station still counts as ridden to it). At most about 400 points.
const RIDE_SLACK = 2000; // m
function ridePath(R) {
  const out = [],
    legs = R.legs.slice(0, R.i + 1),
    upTo = (L, j) => {
      const r = L.route;
      if (j < legs.length - 1 || R.T?.s == null) return r.lat.length;
      return Math.min(r.lat.length, Math.ceil((R.T.s + RIDE_SLACK) / (r.step || r.len / (r.lat.length - 1))) + 1);
    },
    ends = legs.map(upTo),
    n = ends.reduce((a, b) => a + b, 0),
    k = Math.max(1, Math.ceil(n / 400));
  legs.forEach((L, j) => {
    for (let i = 0; i < ends[j]; i += k) out.push([+L.route.lat[i].toFixed(4), +L.route.lon[i].toFixed(4)]);
  });
  return out.length > 1 ? out : null;
}
// Every sight of the ride so far, by train: finished legs in full, the current one up to where the train is.
// What a finished ride keeps besides its sights: times, trains and changes.
function rideMeta(R) {
  if (R.live || !R.legs?.length) return {};
  const legs = R.legs.slice(0, R.i + 1),
    tr0 = legs[0].trains?.[legs[0].ti || 0];
  let t0 = tr0 ? Date.parse(tr0.dep) + (R.legLate?.[0] || 0) : R.began || Date.now(),
    timed = !!tr0;
  if (!(t0 <= Date.now()) || Date.now() - t0 > 16 * 3600e3) {
    t0 = R.began || Date.now();
    timed = false;
  } // a train of another day (an old plan, a simulation): from when the ride began
  const stops = legs.flatMap((L, k) => [
    ...(k ? [{ name: nm(L.from) || L.from.name, lat: L.from.lat, lon: L.from.lon }] : []),
    ...changes(L).map(c => ({ name: c.name, lat: c.lat, lon: c.lon })),
  ]);
  // for History: the stations themselves (one tap plans the trip again from home) and the timetable's duration
  // (the ride's real duration minus this is how late it was)
  const trN = legs.at(-1).trains?.[legs.at(-1).ti || 0],
    plain = x => Object.fromEntries(Object.entries(x).filter(([, v]) => v == null || typeof v !== 'object'));
  const st = [legs[0].from, ...legs.map(L => L.to)].map(plain),
    pl = timed && trN && tr0 ? Date.parse(trN.arr) - Date.parse(tr0.dep) : null;
  return {
    st,
    pl: pl > 0 ? pl : null,
    t0,
    t1: Date.now(),
    trains: legs.map(L => L.trains?.[L.ti || 0]?.label).filter(Boolean),
    stops,
    from: nm(R.legs[0].from) || R.legs[0].from.name,
    to: nm(legs.at(-1).to) || legs.at(-1).to.name,
  };
}
function rideItems(R, done) {
  if (R.live) return { items: [...R.all, ...(R.legs[R.i] ? sumItems(R.legs[R.i], R.T?.s ?? 0) : [])] };
  const s = Math.max(R.T?.s ?? 0, R.resS || 0),
    items = R.legs
      .slice(0, R.i + 1)
      .flatMap((L, k) => sumItems(L, k < R.i || done ? Infinity : s).map(x => ({ ...x, leg: k })));
  return {
    items,
    legs:
      R.legs.length > 1
        ? R.legs.slice(0, R.i + 1).map(L => `${nm(L.from) || L.from.name} → ${nm(L.to) || L.to.name}`)
        : null,
    lg: R.legs.length > 1 ? R.i : null,
  };
}
const sumItems = (L, upTo = Infinity) =>
  L.sights
    .filter(x => !isOff(L, x) && (x.s0 <= upTo || S.ride.seen.has(x.id)))
    .map(x => ({
      id: x.id,
      name: label(x),
      cat: x.cat,
      side: x.side,
      lat: x.lat,
      lon: x.lon,
      score: x.score,
      built: x.fx?.built || undefined, // for the quiz about this ride
      seen: S.ride.seen.has(x.id),
      at: S.ride.seenAt.get(x.id) || 0,
    }));
function lockNote(x, dt) {
  // the next sight while the app is in the background: by the speed of this moment
  const R = S.ride;
  if (!native() || !R || S.set.notes === false) return;
  R.nId = x.id;
  return noteSight(
    x,
    Date.now() + Math.max(1, dt - 30) * 1000,
    `${t('look' + flip(x.side))} · ${label(x)}`,
    t('soonNote'),
  );
}
