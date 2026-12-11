// Kuck · planning · Planning a trip: the waiting screen, saving, background jobs (rivers and tunnels, sights on another line).
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- planning ----------
// The planning screen follows the real work: progress bar = share of work done, one status line,
// and on the map what is actually happening (search, track, scanned stretch, places found, places kept).
const G = {
  line(key, ...a) {
    const e = $('#gline');
    if (!e || e.dataset.k === key) return;
    e.dataset.k = key;
    e.classList.remove('swap');
    void e.offsetWidth;
    e.classList.add('swap');
    e.textContent = t(key, ...a);
  },
  // Progress = where the train is on the map. G.vis follows it like a damped spring, so the trail, the train and the
  // stop strip move together without jumps.
  bar(v, soft) {
    if (!soft) G.real = Math.max(G.real || 0, v);
    const p = (G.p = Math.max(G.p || 0, v)),
      svg = $('#gsvg');
    if (!svg) return;
    svg.setAttribute('aria-valuenow', Math.round(p * 100));
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
      G.vis = p;
      G.vv = 0;
      return G.draw(p);
    }
    if (!G.rafB) {
      G.lastB = 0;
      G.rafB = requestAnimationFrame(G.tick);
    }
  },
  tick(now) {
    G.rafB = 0;
    if (!$('#gsvg')) return;
    const dt = Math.min(0.05, G.lastB ? (now - G.lastB) / 1000 : 1 / 60);
    G.lastB = now;
    const to = G.p || 0,
      w = 5.5; // w: how quickly it follows (about 0.8 s to close a jump)
    let x = G.vis || 0,
      v = G.vv || 0;
    v += (w * w * (to - x) - 2 * w * v) * dt;
    x += v * dt;
    if (x > to) {
      x = to;
      v = 0;
    }
    if (v < 0) v = 0; // never past the work done, never backwards
    G.vis = x;
    G.vv = v;
    G.draw(x);
    if (to - x > 1e-4 || v > 1e-4) G.rafB = requestAnimationFrame(G.tick);
    else {
      G.vis = to;
      G.draw(to);
    }
  },
  draw(p) {
    const tr = $('#gtrain'),
      n = G.nL || 1,
      x = p >= 0.999 ? n : Math.min(n - 1e-3, (p / 0.88) * n);
    let i = Math.min(n - 1, Math.floor(x)),
      f = x - i;
    if (!G.paths[i]) {
      i = G.paths.length - 1;
      f = 1;
    }
    if (i < 0) return;
    G.paths.forEach((_, k) => {
      const tl = $(`#gl-trail [data-k="${k}"]`);
      if (tl) tl.style.strokeDashoffset = k < i ? 0 : k > i ? 1 : (1 - f).toFixed(4);
    });
    if (tr) {
      if (tr.dataset.leg !== String(i)) {
        tr.dataset.leg = i;
        tr.style.offsetPath = `path('${G.paths[i]}')`;
      }
      tr.style.offsetDistance = (f * 100).toFixed(2) + '%';
    }
    stripTo(i, f);
  },
  count(to, label) {
    const el = $('#gcount'),
      lab = $('#glabel');
    if (!el) return;
    if (label && lab.textContent !== label) {
      lab.textContent = label;
      lab.classList.remove('swap');
      void lab.offsetWidth;
      lab.classList.add('swap');
    }
    const from = +el.textContent || 0,
      t0 = performance.now();
    cancelAnimationFrame(G.raf);
    const f = n => {
      const k = Math.min(1, (n - t0) / 600);
      el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) G.raf = requestAnimationFrame(f);
      else {
        el.classList.remove('bump');
        void el.offsetWidth;
        el.classList.add('bump');
      }
    };
    G.raf = requestAnimationFrame(f);
  },
};
const pathOf = (P, route, a = 0, b = route.n - 1, step = 4) => {
  let d = '';
  for (let k = a; k <= b; k += step) {
    const [x, y] = P(route.lat[k], route.lon[k]);
    d += (d ? 'L' : 'M') + x + ' ' + y;
  }
  const [x, y] = P(route.lat[b], route.lon[b]);
  return d + 'L' + x + ' ' + y;
};
// Places found in one box appear as small grey dots, most notable first (at most 30 per box, so the map stays calm).
function dropDots(P, els) {
  const layer = $('#gl-dots');
  if (!layer) return 0;
  const show = els
    .filter(e => !e.tags.place && !e.tags.railway)
    .sort((a, b) => (b.tags._links || 0) - (a.tags._links || 0))
    .slice(0, 12); // a few per stretch: the map stays readable
  layer.insertAdjacentHTML(
    'beforeend',
    show
      .map((e, k) => {
        const [x, y] = P(e.lat, e.lon);
        return `<circle class="cand" data-q="${e.tags.wikidata || ''}" cx="${x}" cy="${y}" r="3" style="animation-delay:${(k * 0.025).toFixed(2)}s"/>`;
      })
      .join(''),
  );
  return els.filter(e => !e.tags.place && !e.tags.railway).length;
}
// While searching, the most notable places found get a name tag on the map and join a short list of highlights, one a
// second.
const FQ = { q: [], seen: new Set(), t: 0, last: 0 };
function finds(P, els) {
  const top = els
    .filter(
      e => e.tags.name && !e.tags.place && !e.tags.railway && (e.tags._links || 0) >= 8 && !FQ.seen.has(e.tags.name),
    )
    .sort((a, b) => b.tags._links - a.tags._links)
    .slice(0, 2);
  for (const e of top) {
    FQ.seen.add(e.tags.name);
    const [x, y] = P(e.lat, e.lon);
    FQ.q.push({ x, y, name: e.tags.name, n: e.tags._links });
  }
  if (FQ.q.length > 8)
    FQ.q = [...FQ.q]
      .sort((a, b) => b.n - a.n)
      .slice(0, 8)
      .sort((a, b) => FQ.q.indexOf(a) - FQ.q.indexOf(b));
  findNext();
}
function findNext() {
  if (FQ.t || !FQ.q.length) return;
  FQ.t = setTimeout(
    () => {
      FQ.t = 0;
      const f = FQ.q.shift();
      if (S.screen !== 'gen') {
        FQ.q = [];
        return;
      }
      FQ.last = Date.now();
      showFind(f);
      findNext();
    },
    Math.max(0, FQ.last + 1000 - Date.now()),
  );
}
function showFind({ x, y, name }) {
  const lab = $('#gl-find'),
    list = $('#gfinds');
  if (!lab || !list) return;
  const nm = name.length > 26 ? name.slice(0, 25) + '…' : name,
    w = nm.length * 6.3 + 14;
  // The tag goes where it covers no other tag and no station name: above the place, else below, else further away,
  // also shifted to the side. No free spot: no tag on the map this time (the name is still in the list below).
  const taken = [
    ...lab.querySelectorAll('.tag:not(.out) rect'),
    ...document.querySelectorAll('#gl-lab .stop.term text'),
  ].map(e => e.getBBox());
  const V = G.vb || [0, 0, GW, GH];
  const free = (tx, ty) =>
    ty >= V[1] + 2 &&
    ty + 18 <= V[1] + V[3] - 2 &&
    !taken.some(b => tx < b.x + b.width + 3 && tx + w + 3 > b.x && ty < b.y + b.height + 3 && ty + 21 > b.y);
  const fit = v => Math.min(V[0] + V[2] - 4 - w, Math.max(V[0] + 4, v));
  let spot = null;
  for (const dy of [-24, 14, -46, 36, -68, 58]) {
    for (const dx of [0, -w / 2 - 8, w / 2 + 8]) {
      const tx = fit(+x - w / 2 + dx),
        ty = +y + dy;
      if (free(tx, ty)) {
        spot = [tx, ty];
        break;
      }
    }
    if (spot) break;
  }
  list.insertAdjacentHTML('afterbegin', `<li>${esc(name)}</li>`);
  while (list.children.length > 3) list.lastElementChild.remove();
  if (!spot) return;
  const [tx, ty] = spot;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('class', 'tag');
  g.innerHTML = `<line x1="${x}" y1="${y}" x2="${(tx + w / 2).toFixed(1)}" y2="${ty + 9}"/><rect x="${tx.toFixed(1)}" y="${ty}" width="${w.toFixed(1)}" height="18" rx="9"/><text x="${(tx + w / 2).toFixed(1)}" y="${ty + 12.5}" text-anchor="middle">${esc(nm)}</text>`;
  lab.appendChild(g);
  setTimeout(() => g.classList.add('out'), 3000);
  setTimeout(() => g.remove(), 3600);
}
// After the checks: kept places grow blue in route order, the rest fade away.
function keepDots(P, leg) {
  const layer = $('#gl-dots');
  if (!layer) return;
  const keep = new Map(leg.sights.filter(x => x.wikidata).map(x => [x.wikidata, x]));
  for (const c of layer.querySelectorAll('.cand:not(.keep):not(.drop)')) {
    const x = keep.get(c.dataset.q);
    if (x) {
      c.classList.add('keep');
      c.style.animationDelay = (leg.sights.indexOf(x) * 0.09).toFixed(2) + 's';
      keep.delete(c.dataset.q);
    } else c.classList.add('drop');
  }
  for (const x of leg.sights)
    if (!x.wikidata || keep.has(x.wikidata)) {
      // kept places that had no dot yet (bridges, rivers...)
      const [cx, cy] = P(x.lat, x.lon);
      layer.insertAdjacentHTML(
        'beforeend',
        `<circle class="cand keep" cx="${cx}" cy="${cy}" r="3" style="animation-delay:${(leg.sights.indexOf(x) * 0.09).toFixed(2)}s"/>`,
      );
    }
}
function project(pts, W = 334, H = 300, pad = 30) {
  // fit lat/lon points into the drawing, keeping proportions
  let s = 90,
    n = -90,
    w = 180,
    e = -180;
  for (const [la, lo] of pts) {
    s = Math.min(s, la);
    n = Math.max(n, la);
    w = Math.min(w, lo);
    e = Math.max(e, lo);
  }
  const k = Math.cos((((s + n) / 2) * Math.PI) / 180),
    sc = Math.min((W - 2 * pad) / Math.max(1e-6, (e - w) * k), (H - 2 * pad) / Math.max(1e-6, n - s));
  const ox = (W - (e - w) * k * sc) / 2,
    oy = (H - (n - s) * sc) / 2;
  return Object.assign((la, lo) => [(ox + (lo - w) * k * sc).toFixed(1), (H - oy - (la - s) * sc).toFixed(1)], { sc }); // sc: px per degree of latitude
}
// ---------- planning jobs ----------
// Planning runs by itself and logs events; the planning screen only replays them, so a job can start early and go on in
// the background.
const JOBS = new Map(); // key -> job
const whenOf = () => (S.when && S.when > Date.now() ? S.when : null);
const jobKey = (st, when) =>
  st.map(s => s.name + '@' + (+s.lat).toFixed(3) + ',' + (+s.lon).toFixed(3)).join('>') +
  '|' +
  (when ? +when : 'now') +
  '|' +
  S.set.lang +
  '|' +
  JSON.stringify(prefs());
const sameStop = (a, b) => a && b && (fastD(a, b) < 300 || (a.name === b.name && fastD(a, b) < 3000));
// a limit reached: until when (today: the time; else the day and the time)
const quotaText = e => {
  const d = new Date(e?.at || Date.now() + 36e5),
    same = d.toDateString() === new Date().toDateString();
  return same
    ? t('e_quota', hm(d))
    : t(
        'e_quotaD',
        S.set.lang === 'lb' ? LB_DAYS[d.getDay()] : d.toLocaleDateString(loc(), { weekday: 'long' }),
        hm(d),
      );
};
const errText = e =>
  (e?.part ? e.part + ': ' : '') +
  (e?.message === 'quota'
    ? quotaText(e)
    : e?.message === 'window'
      ? t(
          'e_window',
          e.until
            ? new Date(Date.parse(e.until) - 864e5).toLocaleDateString(loc(), {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })
            : '',
        )
      : t(
          {
            nostation: 'e_nostation',
            noroute: 'e_noroute',
            overpass: 'e_overpass',
            quota: 'e_quota',
            short: 'e_short',
            timetable: 'e_timetable',
            noconn: 'e_noconn',
            offline: 'e_offline',
            slow: 'e_slow',
            storage: 'e_storage',
          }[e?.message] || 'e_generic',
        ));
const noRetry = m => ['quota', 'noroute', 'nostation', 'short', 'window', 'noconn', 'storage'].includes(m);
const jobsShown = () => [...JOBS.values()].filter(j => j.wanted && j.state === 'run' && !j.dead);
function startJob(st, when, pre) {
  const key = jobKey(st, when),
    nL = st.length - 1;
  const job = {
    id: (JOBS.n = (JOBS.n || 0) + 1),
    key,
    st,
    when,
    pre,
    wanted: !pre,
    title: st.map(s => s.name).join(' → '),
    ev: [],
    t0: Date.now(),
    p: 0,
    state: 'run',
    plan: null,
    err: null,
    on: null,
  };
  JOBS.set(key, job);
  const note = (type, d) => {
    const e = { type, t: Date.now(), ...d };
    job.ev.push(e);
    if (e.p != null) job.p = Math.max(job.p, e.p);
    job.on?.();
    jobTick(job);
  };
  const emit = (type, d) => {
    if (job.dead) throw new Error('cancelled');
    note(type, d);
  };
  const share = (i, f) => ((i + f) / nL) * 0.88; // 88 % for the legs, the rest for texts
  (async () => {
    const legs = [],
      mems = [],
      base = { prefs: prefs(), dem, cover, lang: S.set.lang, part: nL > 1 }; // with stops in between, each part may be a short hop: the 10 km rule is for the whole trip (below)
    try {
      for (let i = 0; i < nL; i++) {
        const prev = legs[i - 1]?.trains?.[0],
          w = prev ? new Date(Date.parse(prev.arr) + 5 * 60000) : when && when > Date.now() ? when : new Date(); // next leg: trains from 5 min after the previous one arrives
        // one part may take 4 minutes at most (a silent server or a stuck step must not leave the screen waiting for ever);
        // an error says which part of a trip with stops in between it belongs to
        const mem = await memGet(st[i], st[i + 1]).catch(() => null);
        mems.push(mem);
        const run = planLeg(
          st[i],
          st[i + 1],
          {
            ...base,
            when: w,
            pre: !job.wanted,
            rails: await oldRails(st[i], st[i + 1]),
            mem,
            onTile: (k, n, tk, tile) => {
              if (tile && !job.dead) note('tile', { key: tk, tile });
            },
          },
          (step, route, x) => {
            if (step === 'sights') emit('sights', { i, route, train: x?.train || null, p: share(i, 0.1) });
            else if (step === 'boxStart') emit('boxStart', { i, route, bi: x.i, n: x.n });
            else if (step === 'box') emit('box', { i, els: x.els, bi: x.i, p: share(i, 0.1 + (0.65 * x.k) / x.n) });
            else if (step === 'terrain') emit('terrain', { i, p: share(i, 0.76) });
            else if (step === 'names') emit('names', { i, p: share(i, 0.8) });
            else if (step === 'pick') emit('pick', { i, p: share(i, 0.88) });
            else if (job.dead) throw new Error('cancelled');
          },
        );
        run.catch(() => {});
        const leg = await Promise.race([
          run,
          new Promise((_, no) => setTimeout(() => no(new Error('slow')), 240000)),
        ]).catch(e => {
          if (nL > 1) e.part = `${st[i].name} → ${st[i + 1].name}`;
          throw e;
        });
        legs.push(leg);
        emit('leg', { i, leg, p: share(i, 1) });
      }
      // a city bus or tram only as part of a longer trip: with stops in between, the whole trip has to reach 15 km
      if (nL > 1 && legs.some(l => l.trains?.[l.ti || 0]?.town) && legs.reduce((a, l) => a + l.route.len, 0) < 15000)
        throw new Error('short');
      // a trip made of buses only counts from 10 km in all, however it is cut into parts
      if (
        nL > 1 &&
        legs.every(l => {
          const tr = l.trains?.[l.ti || 0];
          return tr && tr.bus && !tr.rail;
        }) &&
        legs.reduce((a, l) => a + l.route.len, 0) < 10000
      )
        throw new Error('short');
      job.plan = {
        id: Date.now().toString(36),
        title: job.title,
        legs,
        wiki: Object.assign({}, ...mems.map(m => m?.wiki || {})),
        made: Date.now(),
        texts: 'pending',
      };
      job.state = 'done';
      job.at = Date.now();
      if (job.dead) return;
      if (job.wanted) await commit(job);
      note('done', { p: 1 });
    } catch (e) {
      if (e.message === 'cancelled' || job.dead) return;
      // what really happened, as far as it can be told: no connection any more, the phone's storage full, a part that hung
      if (e.name === 'QuotaExceededError') e = new Error('storage');
      else if (!online() && !['window', 'short', 'noconn', 'storage'].includes(e.message))
        e = Object.assign(new Error('offline'), { part: e.part });
      // one part without any connection, and the whole trip under 10 km as the crow flies: the same answer as for any short city trip
      if (nL > 1 && e.message === 'noroute' && st.slice(1).reduce((a, x, i) => a + fastD(st[i], x), 0) < 10000)
        e = new Error('short');
      job.state = 'fail';
      job.err = e;
      console.error(e, net.status.last);
      note('fail', {});
      if (e.message === 'slow') job.dead = true; // whatever still runs of it is dropped
      if (job.wanted && !watching(job)) jobOver(job);
    } finally {
      dl.poke();
      if (!job.wanted)
        setTimeout(() => {
          if (!job.wanted && JOBS.get(key) === job) JOBS.delete(key);
        }, 10 * 60000);
    }
  })();
  return job;
}
const watching = job => S.screen === 'gen' && S.gen?.job === job;
const dropJob = job => {
  if (JOBS.get(job.key) === job) JOBS.delete(job.key);
};
// The trip joins the saved routes (once): from here on texts, photos, rivers and tunnels follow in the background.
async function commit(job) {
  if (job.saved || !job.plan) return;
  job.saved = true;
  try {
    await savePlan(job.plan, true);
  } catch (e) {
    job.saved = false;
    LIVE.delete(job.plan.id);
    throw e;
  }
  textsPlan(job.plan.id);
  enrichPlan(job.plan.id);
  if (!watching(job)) jobOver(job);
}
// A job ended while its screen was not open: say so. In the app a short message with "Open"; left the app: a notification.
function jobOver(job) {
  dropJob(job);
  dl.poke();
  const ok = job.state === 'done';
  if (document.hidden) {
    if (ok) S.planNote = job.plan.id;
    LNs()
      ?.schedule({
        notifications: [
          {
            id: 7103,
            title: t(ok ? 'planReady' : 'planFail'),
            body: job.title,
            schedule: { at: new Date(Date.now() + 400) },
            extra: ok ? { open: job.plan.id } : {},
          },
        ],
      })
      .catch(() => {});
  } else if (ok) {
    toast(
      `<span>${t('planReadyT', esc(job.title))}</span><button class="link blue" data-a="openPlan" data-id="${job.plan.id}">${t('openTrip')}</button>`,
    );
    clearTimeout(jobOver.t);
    jobOver.t = setTimeout(() => toast(), 7000);
  } else popup(t('planFail') + ': ' + job.title + '. ' + errText(job.err), null, errIc(job.err));
  if (S.screen === 'home' && !document.activeElement?.matches?.('input') && sheetEl.hidden) go('home', false);
}
function jobTick(job) {
  // the row on the start screen and the notification follow the job
  if (!job.wanted) return;
  dl.poke();
  if (S.screen !== 'home') return;
  const p = Math.round(job.p * 100);
  for (const e of document.querySelectorAll(`[data-job-t="${job.id}"]`)) e.textContent = p + '%';
  for (const e of document.querySelectorAll(`[data-job-p="${job.id}"]`)) e.style.setProperty('--p', job.p);
}
function stopJob(job) {
  job.dead = true;
  job.on = null;
  dropJob(job);
  dl.poke();
}
// All stations picked: planning starts quietly (after 1.2 s without a change), so "Plan ride" often finds it done.
// Any change to the stations, the time or the filters drops that quiet job. Its own fair-use budget (net.js: "pre").
function warmUp() {
  clearTimeout(warmUp.t);
  const st = S.stops.map(s => s.st),
    ok = st.length >= 2 && st.every(Boolean) && online() && !st.some((x, i) => i && sameStop(st[i - 1], x));
  const when = whenOf(),
    key = ok ? jobKey(st, when) : null;
  for (const j of [...JOBS.values()]) if (!j.wanted && j.key !== key) stopJob(j);
  if (!ok || JOBS.has(key)) return;
  warmUp.t = setTimeout(() => {
    if (S.screen === 'home' && !JOBS.has(key) && net.allow('pre', false)) startJob(st, when, true);
  }, 1200);
}
// "Plan ride": check the stations, then show the job for exactly this trip (the quiet one if there is one, else a new one).
async function doPlan() {
  if (doPlan.busy) return;
  doPlan.busy = true;
  try {
    const err = (m, ic) => popup(m, null, ic);
    for (const s of S.stops)
      if (!s.st) {
        if (s.text.trim().length < 2) return err(t('e_stops'));
        const r = await net.stations(s.text, S.set.lang, true, S.here).catch(e => {
          if (e.message === 'quota') {
            err(quotaText(e), 'time');
            return null;
          }
          return [];
        });
        if (!r) return;
        if (!r[0]) return err(t('e_nostation') + ': ' + s.text, 'train');
        s.st = r[0];
        s.text = r[0].name;
      }
    // The same place twice in a row is no ride. A doubled stop on the way is dropped; if start and destination are the
    // same with nothing in between, say so (a round trip needs a stop in between: A → B → A).
    const uniq = S.stops.filter((x, i) => !i || !sameStop(S.stops[i - 1].st, x.st));
    if (uniq.length < 2) {
      remember(S.stops[0].st);
      return err(t('e_same', S.stops[0].st.name));
    }
    if (uniq.length !== S.stops.length) S.stops = uniq;
    for (const s of [...S.stops].reverse()) remember(s.st);
    clearTimeout(warmUp.t);
    const st = S.stops.map(s => s.st),
      when = whenOf();
    let job = JOBS.get(jobKey(st, when));
    if (job && (job.state === 'fail' || job.dead || Date.now() - job.t0 > (when ? 30 : 5) * 60000)) {
      stopJob(job);
      job = null;
    } // failed or too old (trains "now" change): plan anew
    for (const j of [...JOBS.values()]) if (!j.wanted && j !== job) stopJob(j);
    if (!job) job = startJob(st, when, false);
    job.wanted = true;
    playJob(job);
    if (job.state === 'done')
      await commit(job).catch(e => {
        job.saved = false;
        popup(t(e.name === 'QuotaExceededError' ? 'e_storage' : 'e_generic'));
      });
  } finally {
    doPlan.busy = false;
  }
}
// Leaving the planning screen: the job goes on. A short message says so (and the notification may be asked for once).
function leaveGen() {
  const job = S.gen?.job;
  clearInterval(G.creep);
  clearInterval(G.cd);
  clearTimeout(G.note);
  if (!job) return;
  job.on = null;
  S.gen.job = null;
  if (job.state !== 'run' || job.dead) return dropJob(job);
  toast(`<span>${t('planBg')}</span>`);
  clearTimeout(jobOver.t);
  jobOver.t = setTimeout(() => toast(), 4000);
  if (native())
    LNs()
      ?.requestPermissions()
      .catch(() => {});
  dl.poke();
}
// "Your train right now": as soon as the train is found, the wait shows what you need at the station: time until it
// leaves (counting down), where it goes, platform and delay when the timetable has them, the changes and the main stops.
const cutName = s => s.split(/,| Hbf| Hauptbahnhof| Bahnhof/)[0];
// At zero: "Leaving now" for a minute, then "Left 3 min ago" while the train is on its way, then "Arrived at 20:57".
function cdText(iso, arr) {
  const d = Date.parse(iso) - Date.now(),
    m = Math.floor(d / 60000);
  if (arr && Date.now() >= Date.parse(arr)) return t('cdArrived', hm(new Date(arr)));
  if (d <= -60000) return t('cdLeft', Math.floor(-d / 60000));
  if (d <= 0) return t('leftNow');
  if (m < 60) return t('leavesIn', `${m}:${String(Math.floor(d / 1000) % 60).padStart(2, '0')}`);
  if (m < 24 * 60) return t('leavesIn', `${Math.floor(m / 60)} h ${m % 60} min`);
  return t('leavesOn', day(new Date(iso)), hm(new Date(iso)));
}
function cdTick() {
  for (const e of document.querySelectorAll('[data-cd]')) {
    const s = cdText(e.dataset.cd, e.dataset.arr);
    if (e.textContent !== s) e.textContent = s;
    e.classList.toggle('past', Date.parse(e.dataset.cd) <= Date.now() - 60000);
  }
}
function trainNow(tr, i) {
  const late = tr.rt ? Math.round((Date.parse(tr.dep) - Date.parse(tr.sched || tr.dep)) / 60000) : null;
  const live = tr.off
    ? `<em class="bad">${t('trOff')}</em>`
    : late == null
      ? ''
      : late >= 1
        ? `<em class="bad">${t('lateN', late)}</em>`
        : `<em class="good">${t('onTime')}</em>`;
  // every stop on one line that scrolls sideways; it follows the train on the map (and can be swiped by hand)
  const n = tr.stops.length,
    chg = new Map((tr.chg || []).map(c => [c.name, c]));
  // stop names on the line: a station by its town ("Trier"); but bus stops are "Town, Stop" and several lie in one
  // town, so on a bus trip a short name that would repeat gives way to the stop's own part ("Camille Polfer", not "Cents" three times)
  const cut = tr.stops.map(s => cutName(s.name)),
    dup = c => cut.indexOf(c) !== cut.lastIndexOf(c),
    stopName = (s, k) =>
      tr.bus && dup(cut[k]) && s.name.includes(',') ? s.name.slice(s.name.indexOf(',') + 1).trim() || cut[k] : cut[k];
  const cols = tr.stops.map((s, k) => {
    const c = chg.get(s.name),
      mins = c ? Math.round((Date.parse(c.dep) - Date.parse(c.arr)) / 60000) : 0,
      at = k === n - 1 ? tr.arr : c ? c.arr : s.t;
    return `<li class="${c ? 'chg' : ''}${k === 0 || k === n - 1 ? ' end' : ''}"><time>${at ? hm(new Date(at)) : ''}</time><i></i><span>${esc(stopName(s, k))}</span>${c ? `<small>${t('chgTo', esc(c.next))} · ${t('min', mins)}${c.tout ? ' · ' + t('platN', esc(c.tout)) : ''}</small>` : ''}</li>`;
  });
  return `<div class="gcard now" data-vt="${i ? '' : 'train'}"><small class="cap">${t(i ? 'thenTrain' : tr.bus && !tr.rail ? 'yourBus' : tr.bus ? 'yourConn' : 'yourTrain')}</small>
    <b class="tl">${esc(tr.label)}${tr.dir ? ` <span>→ ${esc(cutName(tr.dir))}</span>` : ''}</b>
    ${i ? '' : `<div class="cd"><b data-cd="${tr.dep}" data-arr="${tr.arr || ''}"></b>${live}</div>`}
    <small class="meta">${hm(new Date(tr.dep))} → ${hm(new Date(tr.arr))} · ${t('nStops', n)}${tr.plat ? ' · ' + t('platN', esc(tr.plat)) : ''}${!i && late == null && !tr.off ? ' · ' + t('noLive') : ''}</small>
    <div class="tstrip" data-strip="${i}" data-n="${n}"><ol style="width:${n * 92}px"><b class="tfill"></b>${cols.join('')}</ol></div></div>`;
}
// The stop line of leg i follows the train on the map (f = 0 start to 1 end); stripTo sets the target, stripStep draws
// it once per frame.
function stripTo(i, f) {
  for (const e of document.querySelectorAll('[data-strip]')) {
    const k = +e.dataset.strip,
      v = k < i ? 1 : k > i ? 0 : f;
    e._t = 46 + v * (+e.dataset.n - 1) * 92;
    if (e._x == null) {
      e._x = 46;
      e._v = 0;
      e._s = 0;
      e._p = -1;
    }
  }
  if (!stripTo.raf) stripTo.raf = requestAnimationFrame(stripStep);
}
function stripStep(now) {
  stripTo.raf = 0;
  const dt = Math.min(3, stripTo.last ? (now - stripTo.last) / 16.7 : 1);
  stripTo.last = now;
  let moving = false;
  for (const e of document.querySelectorAll('[data-strip]')) {
    if (e._t == null) continue;
    e._x = e._t;
    e._v = 0; // the dot is where the train on the map is (that motion is already smoothed: G.tick)
    const ol = e.firstElementChild;
    ol.style.setProperty('--x', e._x.toFixed(1) + 'px');
    const pass = Math.floor((e._x - 46) / 92 + 0.06);
    if (pass !== e._p) {
      e._p = pass;
      for (let q = 1; q < ol.children.length; q++) ol.children[q].classList.toggle('passed', q - 1 <= pass);
    }
    const want = Math.max(0, Math.min(e.scrollWidth - e.clientWidth, e._x - e.clientWidth * 0.4));
    if (e._hold > Date.now()) e._s = e.scrollLeft;
    else {
      e._s += (want - e._s) * (1 - Math.pow(0.9, dt));
      e.scrollLeft = e._s;
    }
    if (
      Math.abs(e._t - e._x) > 0.3 ||
      Math.abs(e._v) > 0.05 ||
      (Math.abs(want - e._s) > 0.6 && !(e._hold > Date.now()))
    )
      moving = true;
  }
  if (moving && S.screen === 'gen') stripTo.raf = requestAnimationFrame(stripStep);
  else stripTo.last = 0;
}
document.addEventListener(
  'pointerdown',
  e => {
    const s = e.target.closest?.('[data-strip]');
    if (s) s._hold = Date.now() + 5000;
  },
  { passive: true },
); // swiped by hand: left alone for 5 s
const GW = 334,
  GH = 300; // the map drawing: the whole route, always
// The drawing is fitted to the stations picked. A track can run outside that frame (north of both ends, say): then the
// view steps back, smoothly, until all of the track is inside. It never zooms in again, so the map stays calm.
function fitView(d) {
  const g = $('#gsvg'),
    n = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  if (!g || n.length < 2) return;
  const V = G.vb || [0, 0, GW, GH];
  let x0 = V[0],
    y0 = V[1],
    x1 = V[0] + V[2],
    y1 = V[1] + V[3];
  const m = 16;
  for (let i = 0; i + 1 < n.length; i += 2) {
    x0 = Math.min(x0, n[i] - m);
    x1 = Math.max(x1, n[i] + m);
    y0 = Math.min(y0, n[i + 1] - m);
    y1 = Math.max(y1, n[i + 1] + m);
  }
  const k = Math.max((x1 - x0) / GW, (y1 - y0) / GH),
    to = [(x0 + x1 - GW * k) / 2, (y0 + y1 - GH * k) / 2, GW * k, GH * k];
  if (to.every((v, i) => Math.abs(v - V[i]) < 0.5)) return;
  const from = V.slice(),
    t0 = performance.now(),
    calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  G.vb = to;
  cancelAnimationFrame(G.vr);
  const step = now => {
    const u = calm ? 1 : Math.min(1, (now - t0) / 700),
      e = u * u * (3 - 2 * u),
      v = from.map((a, i) => (a + (to[i] - a) * e).toFixed(1)).join(' ');
    const el = $('#gsvg');
    if (!el) return;
    el.setAttribute('viewBox', v);
    if (S.gen) S.gen.vb = v;
    if (u < 1) G.vr = requestAnimationFrame(step);
  };
  G.vr = requestAnimationFrame(step);
}
function playJob(job) {
  const st = job.st,
    P = project(st.map(s => [s.lat, s.lon])),
    nL = st.length - 1;
  const pts = st.map(s => P(s.lat, s.lon));
  // while the train is searched: a dashed line between the stations, marching
  const seek = pts
    .slice(1)
    .map((q, i) => {
      const p = pts[i],
        mx = (+p[0] + +q[0]) / 2,
        my = (+p[1] + +q[1]) / 2 - 26;
      return `<path class="seek" d="M${p[0]} ${p[1]}Q${mx} ${my} ${q[0]} ${q[1]}"/>`;
    })
    .join('');
  S.gen = {
    title: job.title,
    n: nL,
    seek,
    job,
    vb: `0 0 ${GW} ${GH}`,
    dots: pts
      .map(
        ([x, y], i) =>
          `<circle class="ripple" cx="${x}" cy="${y}" r="6" style="animation-delay:${i * 0.35}s"/><circle cx="${x}" cy="${y}" r="6" class="st ${i && i < nL ? 'via' : 'end'}"/>`,
      )
      .join(''),
  };
  go('gen');
  clearTimeout(G.note);
  G.note = setTimeout(() => {
    if (watching(job) && job.state === 'run')
      $('#gend')?.insertAdjacentHTML('afterbegin', `<p class="note keep">${t('canLeave')}</p>`);
  }, 4000);
  clearTimeout(FQ.t);
  Object.assign(FQ, { q: [], seen: new Set(), t: 0, last: 0 });
  cancelAnimationFrame(G.rafB);
  G.rafB = 0;
  G.vis = 0;
  G.vv = 0;
  G.p = 0;
  G.real = 0;
  G.nL = nL;
  G.paths = [];
  G.rc = null;
  G.rt = 0;
  G.vb = [0, 0, GW, GH];
  cancelAnimationFrame(G.vr);
  G.band = Math.max(10, Math.min(58, ((2 * 8000) / 110540) * P.sc)); // terrain band: never wider than the terrain downloaded (8 km each side)
  // between real steps the train keeps creeping a little (never more than a few % past the real progress), so it never looks stuck
  clearInterval(G.creep);
  G.creep = setInterval(() => {
    if (!watching(job) || G.p >= 0.999) return clearInterval(G.creep);
    G.bar(Math.min(G.p + 0.0025, G.real + 0.05, 0.985), true);
  }, 400);
  const g = $('#gsvg');
  let found = 0,
    kept = 0,
    k = 0,
    busy = false;
  clearInterval(G.cd);
  G.cd = setInterval(() => {
    if (S.screen !== 'gen') return clearInterval(G.cd);
    cdTick();
  }, 1000);
  G.line(S.stops?.some(o => o.st?.bus) ? 'g_trackBus' : 'g_track');
  G.bar(0.02);
  $('#gcards').innerHTML =
    `<div class="gcard sk" aria-hidden="true">${I.train}<span><i class="shimmer w60"></i><i class="shimmer w40"></i></span></div>`;
  // what happened before this screen opened plays in about 3 s; from then on every note is shown as it comes
  const n0 = job.ev.filter(e => e.type !== 'tile').length,
    gap = n0 ? Math.max(20, Math.min(320, 3000 / n0)) : 0,
    last0 = job.ev.length;
  const show = e => {
    const i = e.i;
    if (e.type === 'tile') return relief(P, e.key, e.tile);
    if (e.type === 'sights') {
      // track found: it draws itself behind the train, which then waits at the start
      $(`#gl-seek .seek:nth-child(${i + 1})`)?.classList.add('gone');
      const d = pathOf(P, e.route);
      fitView(d);
      $('#gl-track').insertAdjacentHTML(
        'beforeend',
        `<path class="bed" d="${d}"/><path class="track" pathLength="1" d="${d}"/>`,
      );
      G.paths[i] = d;
      reliefShow();
      $('#gl-trail').insertAdjacentHTML('beforeend', `<path class="trail" data-k="${i}" pathLength="1" d="${d}"/>`);
      if (i === 0)
        g.insertAdjacentHTML(
          'beforeend',
          `<g class="train" id="gtrain" data-leg="0" style="offset-path:path('${d}')"><circle class="halo" r="11"/><circle class="dot" r="5.5"/></g>`,
        );
      if (i === nL - 1) g.classList.add('found');
      $('#gcards .sk')?.remove();
      G.line('g_sights');
      G.bar(e.p);
      // the wait already tells something: your train, its times and stops, and the station names on the map
      if (e.train) {
        const tr = e.train;
        $('#gcards')?.insertAdjacentHTML('beforeend', trainNow(tr, i));
        cdTick();
        stripTo(+($('#gtrain')?.dataset.leg || 0), 0);
        const lab = $('#gl-lab'),
          many = tr.stops.length > 10,
          short = s => s.name.split(/,| Hbf| Hauptbahnhof| Bahnhof/)[0];
        tr.stops.forEach((s, q) => {
          const [sx, sy] = P(s.lat, s.lon),
            end = q === 0 || q === tr.stops.length - 1;
          // end stations: name above the dot, kept inside the drawing; other stops: small marks, named only when few
          const nmS = short(s),
            w = nmS.length * 7 + 4,
            tx = Math.min(GW - 4 - w / 2, Math.max(4 + w / 2, +sx)),
            ty = +sy < 30 ? +sy + 22 : +sy - 12;
          lab?.insertAdjacentHTML(
            'beforeend',
            `<g class="stop ${end ? 'term' : ''}" style="animation-delay:${(0.4 + q * (many ? 0.02 : 0.08)).toFixed(2)}s">${end ? '' : `<circle cx="${sx}" cy="${sy}" r="${many ? 1.4 : 2.4}"/>`}${end ? `<text x="${tx}" y="${ty}" text-anchor="middle">${esc(nmS)}</text>` : !many ? `<text x="${+sx > GW - 104 ? +sx - 8 : +sx + 8}" y="${+sy + 4}" text-anchor="${+sx > GW - 104 ? 'end' : 'start'}">${esc(nmS)}</text>` : ''}</g>`,
          );
        });
      }
    }
    if (e.type === 'boxStart') scanBox(P, e.route, e.bi, e.n, i); // this stretch is being searched now
    if (e.type === 'box') {
      // one stretch searched: its places pop up, its glow settles
      found += dropDots(P, e.els);
      G.count(found, t('found'));
      finds(P, e.els);
      if (e.bi >= 0) $(`#gl-scan .scan[data-k="${i}-${e.bi}"]`)?.classList.replace('on', 'done');
      G.bar(e.p);
    }
    if (e.type === 'terrain') {
      for (const c of document.querySelectorAll('#gl-scan .scan.on')) c.classList.replace('on', 'done');
      G.line('g_hills');
      g.classList.add('think');
      G.bar(e.p);
    }
    if (e.type === 'names') {
      G.line('g_names');
      G.bar(e.p);
    }
    if (e.type === 'pick') {
      G.line('g_pick');
      G.bar(e.p);
    }
    if (e.type === 'leg') {
      g.classList.remove('think');
      keepDots(P, e.leg);
      kept += e.leg.sights.length;
      G.count(kept, t('worth'));
      G.bar(e.p);
    }
    if (e.type === 'done') {
      const plan = job.plan,
        legs = plan.legs;
      job.on = null;
      dropJob(job);
      S.plan = plan;
      S.legI = 0;
      S.dep = null;
      clearTimeout(G.note);
      $('#gend .note.keep')?.remove();
      $('[data-vt="title-new"]')?.setAttribute('data-vt', 'title-' + plan.id);
      G.bar(1);
      G.line(
        'g_saved',
        legs.reduce((a, l) => a + l.sights.length, 0),
        legs.reduce((a, l) => a + l.towns.length, 0),
      );
      g.classList.add('done'); // the train has reached the destination; then the button springs in
      Cap()
        ?.Plugins?.Haptics?.impact?.({ style: 'MEDIUM' })
        .catch?.(() => {});
      setTimeout(() => {
        const el = $('#gend');
        if (el && watching(job))
          el.innerHTML = `<button class="cta spring" data-a="go" data-to="trip" data-vt="cta">${t('seeSeat')}</button>`;
      }, 900);
    }
    if (e.type === 'fail') {
      job.on = null;
      dropJob(job);
      clearInterval(G.creep);
      clearTimeout(G.note);
      g?.classList.add('found', 'fail');
      $('#gl-scan .scan.on')?.classList.replace('on', 'done');
      if (!$('#gend')) return;
      $('#gline').textContent = '';
      $('#gcards .sk')?.remove();
      $('#gend').innerHTML = `<button class="cta" data-a="go" data-to="home">${t('back')}</button>`;
      const m = job.err?.message;
      popup(
        errText(job.err),
        noRetry(m)
          ? null
          : () => {
              go('home', false);
              doPlan();
            },
        errIc(job.err),
      );
    }
  };
  const pump = async () => {
    if (busy) return;
    busy = true;
    try {
      while (watching(job) && k < job.ev.length) {
        const e = job.ev[k++];
        show(e);
        if (k <= last0 && e.type !== 'tile' && gap) await new Promise(r => setTimeout(r, gap));
      }
    } finally {
      busy = false;
    }
  };
  job.on = pump;
  setTimeout(pump, 380); // after the screen has slid in
}
// Terrain tiles as soft hill shading, drawn into one picture of the whole drawing (2× for sharpness); shown only in a
// blurred band along the track, so no tile edges are ever visible.
function relief(P, key, tile) {
  if (!G.rc) {
    G.rc = document.createElement('canvas');
    G.rc.width = 2 * GW;
    G.rc.height = 2 * GH;
    G.rdone = new Set();
  }
  if (G.rdone.has(key)) return;
  G.rdone.add(key); // each tile once: drawn twice it turns into a brighter square
  const [x, y] = key.split('/').map(Number),
    z = 2 ** 10,
    N = 48,
    st = 256 / N,
    cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const cx = cv.getContext('2d'),
    im = cx.createImageData(N, N),
    h = (i, j) =>
      tile[Math.min(255, Math.max(0, Math.round(j * st))) * 256 + Math.min(255, Math.max(0, Math.round(i * st)))];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const sh = (h(i - 1, j) - h(i + 1, j) + (h(i, j - 1) - h(i, j + 1))) / 60; // >0 lit slope, <0 shaded slope
      const o = (j * N + i) * 4;
      im.data[o] = im.data[o + 1] = im.data[o + 2] = sh > 0 ? 255 : 40;
      im.data[o + 3] = Math.min(150, Math.abs(sh) * 255);
    }
  cx.putImageData(im, 0, 0);
  const lon = v => (v / z) * 360 - 180,
    lat = v => (Math.atan(Math.sinh(Math.PI * (1 - (2 * v) / z))) * 180) / Math.PI;
  const [x0, y0] = P(lat(y), lon(x)),
    [x1, y1] = P(lat(y + 1), lon(x + 1));
  G.rc.getContext('2d').drawImage(cv, 2 * x0 - 1, 2 * y0 - 1, 2 * (x1 - x0) + 2, 2 * (y1 - y0) + 2);
  reliefShow();
}
function reliefShow() {
  // at most 4× a second: band = the track drawn thick and blurred; terrain kept only inside it
  if (G.rt || !G.rc || !G.paths?.length) return;
  G.rt = setTimeout(() => {
    G.rt = 0;
    const img = $('#grelief');
    if (!img) return;
    const out = document.createElement('canvas');
    out.width = 2 * GW;
    out.height = 2 * GH;
    const o = out.getContext('2d');
    o.save();
    o.scale(2, 2);
    o.filter = `blur(${(G.band / 6).toFixed(1)}px)`;
    o.lineWidth = G.band;
    o.lineCap = o.lineJoin = 'round';
    o.strokeStyle = '#000';
    for (const d of G.paths) if (d) o.stroke(new Path2D(d));
    o.restore();
    o.globalCompositeOperation = 'source-in';
    o.filter = 'blur(2px)';
    o.drawImage(G.rc, 0, 0); // slightly soft: no seam where two tiles meet
    // towards the edge of the drawing the terrain fades out, so it never ends in a straight cut
    o.globalCompositeOperation = 'destination-in';
    o.filter = 'blur(18px)';
    o.fillStyle = '#000';
    o.fillRect(40, 40, 2 * GW - 80, 2 * GH - 80);
    o.filter = 'none';
    img.setAttribute('href', out.toDataURL());
    img.classList.add('on');
  }, 250);
}
// The glow over the stretch of track that is being searched right now.
function scanBox(P, route, k, n, leg = 0) {
  const per = Math.ceil(route.n / n),
    a = k * per,
    b = Math.min(route.n - 1, (k + 1) * per);
  $('#gl-scan')?.insertAdjacentHTML(
    'beforeend',
    `<path class="scan on" data-k="${leg}-${k}" pathLength="1" d="${pathOf(P, route, a, b, 2)}"/>`,
  );
}
// Rivers, vineyards, tunnels and bridges arrive after the plan is saved; retried after 30 s and 60 s, then not until
// the plan is opened again.
const enriching = new Set(),
  texting = new Set(),
  enrichTry = new Map(); // enrichTry: which attempt the rivers and tunnels are on (0 = the first)
// Texts, then photos for offline use, in the background; retried after 20, 40 and 80 s. Only missing texts are asked
// for.
async function textsPlan(id, wait = 0, tries = 0) {
  const redraw = () => {
    if (S.screen === 'trip' && S.plan?.id === id && sheetEl.hidden) go('trip', false);
  };
  if (!wait && texting.has(id)) return;
  texting.add(id);
  if (wait) await new Promise(r => setTimeout(r, wait));
  const p = await planOf(id);
  if (!p || !S.plans.some(x => x.id === id)) return texting.delete(id);
  try {
    await loadWiki(p);
    p.texts = 'ok';
    p.textsLang = S.set.lang;
  } catch {
    if (tries < 3) {
      redraw();
      return textsPlan(id, net.jitter((wait || 10000) * 2), tries + 1);
    }
    p.texts = 'no';
  }
  await savePlan(p);
  texting.delete(id);
  redraw();
  memPut(p).catch(() => {});
}
// Does this trip still lack descriptions in the current language (or for sights of a newly chosen train)?
const needsTexts = p =>
  p.texts !== 'ok' ||
  p.textsLang !== S.set.lang ||
  p.legs.some(L => L.sights.some(x => wikiKey(x) && p.wiki[wikiKey(x)]?.[S.set.lang] === undefined));
// A trip planned with other settings (categories, how many sights, variety, towns) chooses its sights again, from the
// places it already has (see rechoose). Not during a ride on it. A leg that cannot be redone now (a category switched
// on needs a search and the phone is offline, or the terrain is missing) keeps its sights and is tried next time.
const choiceOld = p => p.legs.some(l => l.choice !== choiceKey(prefs()));
const choosing = new Set();
// after a settings change: the open trip at once (a short pause lets several taps settle), the saved ones when the app
// next comes back (resumeAll) or when they are opened
let rechooseT = 0;
function rechooseSoon() {
  clearTimeout(rechooseT);
  rechooseT = setTimeout(() => S.plan && rechoosePlan(S.plan.id), 700);
}
async function rechoosePlan(id) {
  if (choosing.has(id) || (S.ride && !S.ride.live && S.plan?.id === id)) return;
  choosing.add(id);
  try {
    const p = await planOf(id);
    if (!p || !choiceOld(p)) return;
    const ctx = { prefs: prefs(), dem, cover, lang: S.set.lang },
      key = choiceKey(ctx.prefs);
    let changed = false;
    for (let i = 0; i < p.legs.length; i++) {
      if (p.legs[i].choice === key) continue;
      try {
        p.legs[i] = await rechoose(p.legs[i], ctx);
        changed = true;
      } catch {
        /* kept as it was; tried again when the trip is opened or the app comes back */
      }
    }
    if (!changed || choiceKey(prefs()) !== key) return; // the settings changed again meanwhile: the next call does it
    const q = S.plan?.id === id ? Object.assign(S.plan, { legs: p.legs }) : p;
    await savePlan(q);
    if (S.screen === 'trip' && S.plan?.id === id && sheetEl.hidden) go('trip', false);
    if (needsTexts(q)) textsPlan(id);
    if (q.legs.some(legTodo)) enrichPlan(id);
  } finally {
    choosing.delete(id);
  }
}
// a leg whose background step is not finished: rivers and tunnels, or the houses check
const legTodo = l => l.extras === 'pending' || needsHide(l);
// A part whose train was changed while the background step ran (another track) keeps the new train: what was worked
// out for the old track is dropped, and the step runs again for the new one. Returns true when that happened.
async function keepPicked(id, p) {
  const cur = await planOf(id);
  let moved = false;
  if (cur)
    p.legs = p.legs.map((l, i) => {
      const c = cur.legs[i];
      if (c && routeKey(c.route) !== routeKey(l.route)) return (moved = true), c;
      return l;
    });
  return moved;
}
async function enrichPlan(id, wait = 0, tries = 0) {
  const redraw = () => {
    if (S.screen === 'trip' && S.plan?.id === id && sheetEl.hidden) go('trip', false);
  };
  if (tries >= 3) {
    enriching.delete(id);
    return redraw();
  }
  if (!wait && enriching.has(id)) return;
  enriching.add(id);
  enrichTry.set(id, tries);
  if (tries) redraw(); // after a failed try the trip says so while it waits
  if (wait) await new Promise(r => setTimeout(r, wait));
  let p = await planOf(id);
  if (!p || !S.plans.some(x => x.id === id)) return enriching.delete(id);
  let failed = false;
  const any = p.legs.some(legTodo);
  if (any) dl.start(id, 'map', p.title);
  try {
    const n = p.legs.length,
      ctx = { prefs: prefs(), dem, cover };
    // rivers, tunnels and bridges leg by leg; then the houses check, with one buildings request for the whole trip
    for (let i = 0; i < n; i++) {
      if (p.legs[i].extras !== 'pending') continue;
      try {
        p.legs[i] = await enrichLeg(p.legs[i], { ...ctx, noHide: true });
      } catch {
        failed = true;
        break;
      }
      dl.prog(id, 'map', (i + 1) / (2 * n));
    }
    const todo = online() ? p.legs.map((l, i) => i).filter(i => needsHide(p.legs[i])) : [];
    // Rivers and tunnels are shown as soon as they are in; the houses check, which can take much longer, follows.
    if (todo.length && p.legs.some(l => l.extras === 'done')) {
      if (await keepPicked(id, p)) failed = true;
      if (S.plan?.id === id) {
        S.plan.legs = p.legs;
        p = S.plan;
      }
      await savePlan(p);
      rideTake(p);
      redraw();
    }
    let bld = null,
      miss = false;
    if (todo.length > 1)
      try {
        bld = await tripHouses(
          todo.map(i => p.legs[i]),
          ctx,
        );
      } catch {
        miss = true; // the map servers did not answer: not asked again leg by leg in this round
      }
    for (const i of todo) {
      p.legs[i] = miss ? hideMissed(p.legs[i]) : await hideLeg(p.legs[i], { ...ctx, bld });
      if (needsHide(p.legs[i])) failed = true;
      dl.prog(id, 'map', 0.5 + (todo.indexOf(i) + 1) / (2 * todo.length));
    }
  } finally {
    if (any) dl.stop(id, 'map');
  }
  const again = await keepPicked(id, p);
  if (S.plan?.id === id) {
    S.plan.legs = p.legs;
    p = S.plan;
  }
  await savePlan(p);
  rideTake(p); // a ride of this trip that has already started gets what came in
  if (again && !failed) {
    enriching.delete(id);
    return enrichPlan(id); // the newly picked track's turn
  }
  if (!failed) {
    enriching.delete(id);
    memPut(p).catch(() => {});
    return redraw();
  }
  enrichPlan(id, net.jitter((wait || 15000) * 2), tries + 1); // the pause spread a little (see net.jitter)
}
// Every saved trip finishes its downloads by itself: when the app starts and whenever it comes back to the foreground,
// one trip after the other (texts and photos, then rivers and tunnels), whatever screen is open.
async function resumeAll() {
  if (resumeAll.on || !online()) return;
  resumeAll.on = true;
  try {
    for (const e of [...S.plans]) {
      if (!e.todo && e.todo !== undefined) continue;
      const p = await planOf(e.id);
      if (!p) continue;
      if (choiceOld(p)) await rechoosePlan(p.id);
      if (needsTexts(p)) await textsPlan(p.id);
      if (p.legs.some(legTodo)) await enrichPlan(p.id);
      const q = await planOf(e.id);
      if (q) await savePlan(q); // refreshes the "todo" mark
    }
  } finally {
    resumeAll.on = false;
  }
}
// ---- the phone remembers the stretches it has planned ----
// Map and Wikipedia data of the last 12 stretches is kept for 90 days, so planning one again only asks for the trains.
const MEM_DAYS = 90,
  MEM_MAX = 12;
// MEMV: raised when the kinds of sights change (v2: towers, bridges and dams; v3: stadiums), so remembered stretches are looked up again
const MEMV = 'v3',
  memKey = (a, b) =>
    MEMV +
    '|' +
    [a, b]
      .map(s => (+s.lat).toFixed(3) + ',' + (+s.lon).toFixed(3))
      .sort()
      .join('|') +
    '|' +
    S.set.lang +
    '|' +
    Object.entries(S.set.cats || {})
      .filter(([, v]) => v === 2)
      .map(([k]) => k)
      .sort()
      .join(',');
async function memGet(a, b) {
  const k = memKey(a, b),
    e = ((await store.get('kv', 'mem')) || []).find(x => x.k === k);
  return e && Date.now() - e.t < MEM_DAYS * 864e5 ? store.get('kv', 'mem:' + k) : null;
}
async function memPut(p) {
  if (!p || p.texts !== 'ok') return;
  let idx = (await store.get('kv', 'mem')) || [];
  for (const L of p.legs) {
    if (L.extras !== 'done' || !L.raw?.length) continue;
    const k = memKey(L.from, L.to),
      wiki = {};
    for (const x of [...L.sights, ...L.stops, ...L.towns]) {
      const w = wikiKey(x);
      if (w && p.wiki[w]) wiki[w] = p.wiki[w];
    }
    await store.put('kv', 'mem:' + k, {
      raw: L.raw,
      scanned: L.scanned,
      flags: L.flags,
      roads: !!L.roads,
      housed: +L.housed || 0,
      treed: !!L.treed,
      wiki,
    });
    idx = [{ k, t: Date.now() }, ...idx.filter(x => x.k !== k)];
  }
  for (const x of idx.slice(MEM_MAX)) await store.del('kv', 'mem:' + x.k);
  await store.put('kv', 'mem', idx.slice(0, MEM_MAX));
  memN = Math.min(idx.length, MEM_MAX);
}
async function memClear() {
  for (const x of (await store.get('kv', 'mem')) || []) await store.del('kv', 'mem:' + x.k);
  await store.put('kv', 'mem', []);
  memN = 0;
}
// how many routes are remembered (shown in "Your data"); read at start, kept up to date by memPut and memClear
let memN = 0;
const memCount = async () => (memN = ((await store.get('kv', 'mem')) || []).length);
async function oldRails(a, b) {
  // the same leg was planned before: reuse its stored rail network (saves one request)
  for (const p of S.plans)
    if (p.legs?.some(l => l[0] === a.name && l[1] === b.name)) {
      const full = await store.get('kv', 'plan:' + p.id),
        leg = full?.legs.find(l => l.from.name === a.name && l.to.name === b.name);
      if (leg?.rails?.length) return leg.rails;
    }
  return null;
}
// One object per plan while the app runs: the open trip and the background jobs (texts, photos, rivers and tunnels,
// sights along another line) all work on the same one, so none of them can save an older copy over the other's work.
const LIVE = new Map();
async function planOf(id) {
  if (S.plan?.id === id) {
    LIVE.set(id, S.plan);
    return S.plan;
  }
  if (!LIVE.has(id)) {
    const p = await store.get('kv', 'plan:' + id).catch(() => null);
    if (!p) return null;
    LIVE.set(id, p);
  }
  return LIVE.get(id);
}
const GONE = new Set(); // deleted routes: a background job that finishes later must not bring one back
async function savePlan(plan, strict = false) {
  if (GONE.has(plan.id)) return;
  LIVE.set(plan.id, plan);
  plan.mb = Math.max(0.1, Math.round(JSON.stringify(plan).length / 1e5) / 10);
  await (strict ? store.must : store.put)('kv', 'plan:' + plan.id, plan);
  for (const o of S.plans)
    if (o.title === plan.title && o.id !== plan.id) {
      await store.del('kv', 'plan:' + o.id);
      LIVE.delete(o.id);
      if (S.set.sched?.id === o.id) {
        S.set.sched = null;
        saveSet();
        notifyStart();
      }
    }
  if (S.set.sched?.id === plan.id) {
    const T = planTimes(plan);
    if (T && (T.at !== S.set.sched.at || T.end !== S.set.sched.end)) {
      Object.assign(S.set.sched, T);
      saveSet();
      notifyStart();
    }
  }
  const tr = plan.legs[0].trains?.[plan.legs[0].ti || 0];
  const todo = needsTexts(plan) || plan.legs.some(legTodo);
  const entry = {
      id: plan.id,
      title: plan.title,
      mb: plan.mb,
      dep: tr?.dep || null,
      todo,
      legs: plan.legs.map(l => [l.from.name, l.to.name]),
    },
    at = S.plans.findIndex(p => p.id === plan.id);
  if (at >= 0)
    S.plans[at] = entry; // an update keeps its place in the list
  else S.plans = [entry, ...S.plans.filter(p => p.title !== plan.title)];
  await store.put('kv', 'plans', S.plans);
}
