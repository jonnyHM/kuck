// Kuck · screens · trip · What the main screens show: home, planning, trip, ride, summary, history (VIEW, first part).
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- screens ----------
const VIEW = {
  home() {
    const n = S.stops.length;
    return `<header class="top end"><div class="row"><button class="link" data-a="go" data-to="history">${t('history')}</button><button class="ic" data-a="go" data-to="settings" aria-label="${t('settings')}">${I.sliders}</button></div></header>
    <p class="greet">${greeting()}</p><h1>${t('where')}</h1>${quickHTML()}<div class="stops">${S.stops
      .map(
        (
          s,
          i,
        ) => `<label>${t(i === 0 ? 'from' : i === n - 1 ? 'to' : 'via')}<span class="row"><span class="inp"><span class="ac" id="ac${i}" aria-hidden="true"></span><input data-i="${i}" value="${esc(s.text)}" autocomplete="off" autocapitalize="words" enterkeyhint="next" placeholder="${t('station')}"><button class="clr" data-a="clearStop" data-i="${i}" aria-label="${t('clearIn')}" ${s.text ? '' : 'hidden'}>${I.x}</button></span>
      ${i === 0 ? `<button class="sq" data-a="myPos" data-net aria-label="${t('myPos')}">${I.gps}</button>` : i < n - 1 ? `<button class="sq" data-a="rmStop" data-i="${i}" aria-label="${t('remove')}">${I.minus}</button>` : ''}</span><ul class="sug" id="sug${i}"></ul></label>
      ${i === n - 2 ? `<div class="row sp"><button class="link blue" data-a="addStop">${I.plus}${t('addStop')}</button>${n > 2 || S.stops.some(s => s.text) ? `<button class="link" data-a="clearAll">${I.x}${t('clearAll')}</button>` : ''}</div>` : ''}`,
      )
      .join('')}
      <label>${t('when')}<span class="row"><span class="inp whenf">${I.clock}<b>${S.when ? day(S.when) + ' · ' + hm(S.when) : t('leaveNow')}</b><input type="datetime-local" id="when" value="${S.when ? isoLocal(S.when) : ''}" min="${isoLocal(new Date())}"></span>${S.when ? `<button class="sq" data-a="clearWhen" aria-label="${t('leaveNow')}">${I.x}</button>` : ''}</span></label></div>
    <div class="row sp wrap"><button class="link" data-a="flipStops">${I.swap}${t('flip')}</button><button class="link" data-a="live" data-net>${I.gps}${t('goLive')}</button><button class="link" data-a="go" data-to="lines">${I.map}${t('scenicT')}</button></div>
    ${jobsShown()
      .map(
        j =>
          `<div class="jobrow"><button class="item" data-a="jobOpen" data-j="${j.id}"><span><b>${esc(j.title)}</b><small class="blk dlrow">${t('planningN')} · <span data-job-t="${j.id}">${Math.round(j.p * 100)}%</span><i class="dlbar" data-job-p="${j.id}" style="--p:${j.p}"></i></small></span></button><button class="sq" data-a="jobStop" data-j="${j.id}" aria-label="${t('stopPlan')}">${I.x}</button></div>`,
      )
      .join('')}
    ${S.plans.length ? `<div class="cap mt">${t('saved')}</div>${S.plans.map(p => `<div class="swipe" data-id="${p.id}"><span class="swdel">${t('del')}</span><button class="item" data-a="openPlan" data-id="${p.id}"><span><b data-vt="title-${p.id}">${S.set.sched?.id === p.id && Date.parse(S.set.sched.end) > Date.now() ? `<span class="blue">${I.clock}</span> ` : ''}${esc(p.title)}</b>${p.dep ? `<small class="blk${planPast(p) ? ' gone' : ''}">${day(p.dep)} · ${hm(new Date(p.dep))}${planPast(p) ? ' · ' + t('pastTag') : ''}</small>` : ''}${dl.busy(p.id) ? `<small class="blk dlrow">${t('savingOff')} · <span data-dl-t="${p.id}">${dl.pct(p.id)}%</span><i class="dlbar" data-dl="${p.id}" style="--p:${dl.pct(p.id) / 100}"></i></small>` : ''}</span><small${p.bk ? ' class="bkdl"' : ''}>${p.bk ? t('bkRedo') : `${p.mb} MB`}</small></button></div>`).join('')}` : ''}
    <div class="grow"></div><div class="float-pad tall"></div><div class="float"><button class="cta" data-a="plan" data-net data-vt="cta">${t('planRide')}</button><p class="note">${!online() ? t('offHome') : t('offlineNote')}</p></div>`;
  },
  gen() {
    const g = S.gen;
    return `<div class="ttl" data-vt="title-new">${esc(g.title)}</div><small>${g.n > 1 ? t('legs', g.n) : '&nbsp;'}</small>
    <div class="count" aria-live="polite"><b id="gcount">0</b><small id="glabel">${t('found')}</small></div>
    <div class="stage"><svg id="gsvg" viewBox="${g.vb}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="${t(S.stops?.some(o => o.st?.bus) ? 'g_trackBus' : 'g_track')}"><image id="grelief" x="0" y="0" width="${GW}" height="${GH}" preserveAspectRatio="none"/><g id="gl-seek">${g.seek}</g><g id="gl-track"></g><g id="gl-trail"></g><g id="gl-scan"></g><g id="gl-dots"></g><g id="gl-st">${g.dots}</g><g id="gl-lab"></g><g id="gl-find"></g></svg>
</div>
    <p class="gline" id="gline" aria-live="polite"></p><ul class="finds" id="gfinds" aria-label="${t('highlights')}"></ul><div id="gcards"></div><div class="float-pad tall"></div><div class="float" id="gend"><button class="link center muted" data-a="go" data-to="home">${t('back')}</button></div>`;
  },
  // Trip: seat advice first, then your train (and start-by-itself), then the sights in order. Stops, offline state,
  // flip and delete sit lower or behind "⋯".
  trip() {
    const p = S.plan,
      L = p.legs[S.legI],
      tr = L.trains?.[L.ti || 0],
      dep = S.dep || new Date(tr?.dep || L.mdep || Date.now());
    const at = x => (tr ? timeAt(L, x.s0) : +dep + (x.s0 / 25) * 1000); // timetable time at the sight, else ~90 km/h from the chosen time
    // the current filters, without any request; sights too dark at their time make room for ones that can be seen
    if (L.pool) L.sights = selectVisible(L.pool, L.route.len, prefs(), x => isDark(x, new Date(at(x))));
    const dark = L.sights.filter(x => isDark(x, new Date(at(x)))),
      lit = L.sights.filter(x => !dark.includes(x) && !isOff(L, x)),
      nOff = L.sights.filter(x => isOff(L, x)).length;
    // a trip with changes can be looked at train by train: "Whole trip", or one part (seat advice, sights and stops of that train only)
    const PS = parts(L),
      pk = `${p.id}:${S.legI}:${L.ti || 0}`;
    if (S.partKey !== pk) {
      S.partKey = pk;
      S.partI = -1;
    }
    const P = PS[S.partI] || null,
      inP = x => !P || (x.s0 >= P.a && x.s0 < P.b),
      litP = lit.filter(inP);
    const rv = revs(L),
      rvAt = rv
        .filter(s => !P || (s > P.a && s < P.b))
        .map(s => L.stops.find(p => p.s === s))
        .filter(Boolean),
      c = seatAdvice(litP.map(x => ({ side: P ? partSide(x, rv, P) : seatSide(x, rv) }))),
      n = litP.length,
      best = c.R > c.L ? 'R' : c.L > c.R ? 'L' : null,
      st = sunTimes(dep, L.route.lat[0], L.route.lon[0]);
    const stops = L.stops.filter(s => nm(s) && (!P || (s.s >= P.a - 1 && s.s <= P.b))),
      pc = v => (n ? ((100 * v) / n).toFixed(1) : 0);
    const timeIn = `<label class="time"><input type="time" aria-label="${t('depart')}" id="dep" value="${String(dep.getHours()).padStart(2, '0')}:${String(dep.getMinutes()).padStart(2, '0')}"></label>`;
    const trainRow = tr
      ? `<button class="opt" data-a="trains">${tr.bus && !tr.rail ? I.bus : I.train}<span><b>${esc(tr.label)}</b><small>${day(tr.dep)} · ${hm(new Date(tr.dep))} → ${hm(new Date(tr.arr))}${changes(L).length ? ' · ' + nChg(changes(L).length) : ''}</small></span><em>${t('change')} ›</em></button>`
      : L.trains?.length
        ? `<button class="opt" data-a="trains">${I.train}<span><b>${t('mapTrack')}</b><small>${t('mapTrackSub')}</small></span><em>${t('change')} ›</em></button><div class="opt">${I.clock}<span><b>${t('depart')}</b></span>${timeIn}</div>`
        : `<div class="opt">${I.train}<span><b>${t('mapTrack')}</b><small>${t('mapTrackSub')}</small></span></div><div class="opt">${I.clock}<span><b>${t('depart')}</b></span>${timeIn}</div>`;
    return `<header class="top"><button class="link" data-a="go" data-to="home">${I.back}<span class="ttl" data-vt="title-${p.id}">${esc(p.title)}</span></button><span class="row"><button class="ic" data-a="map" aria-label="${t('map')}">${I.map}</button><button class="ic" data-a="tripMenu" aria-label="${t('more')}">${I.dots}</button></span></header>
    ${p.legs.length > 1 ? `${segOpen('legs', p.legs.length, S.legI).replace('class="seg', 'class="seg legs')}${p.legs.map((l, i) => `<button class="${i === S.legI ? 'on' : ''}" data-a="leg" data-i="${i}"><b>${t('leg', i + 1)}</b><small>${esc(l.to.name)}</small></button>`).join('')}</div>` : ''}
    ${PS.length ? `<div class="chips hscroll parts" role="tablist"><button class="chip ${P ? '' : 'c1'}" data-a="part" data-i="-1">${t('wholeTrip')}</button>${PS.map(q => `<button class="chip ${q === P ? 'c1' : ''}" data-a="part" data-i="${q.i}">${q.i + 1} · ${esc(q.name)}</button>`).join('')}</div>` : ''}
    <section class="hero"><small class="cap">${t('seat')}<span class="norm"> · ${P ? esc(P.name) + ' · ' : ''}${t('inDir')}</span></small>
      <h1 class="tight seat${best || ''}">${best === 'L' ? `<span class="slideL">${I.L(30)}</span>` : ''}<span>${n ? t(best ? 'sit' + best : 'sitAny') : t('noSights')}</span>${best === 'R' ? `<span class="slideR">${I.R(30)}</span>` : ''}</h1>
      ${
        n
          ? `<div class="split" role="img" aria-label="${t('left')} ${c.L} · ${t('right')} ${c.R}"><i class="l${best === 'L' ? ' on' : ''}" style="width:${pc(c.L)}%"></i>${c.B ? `<i class="b" style="width:${pc(c.B)}%"></i>` : ''}<i class="r${best === 'R' ? ' on' : ''}" style="width:${pc(c.R)}%"></i></div>
      <div class="row sp splitl"><span>${t('left')} · ${c.L}</span>${c.B ? `<span>${t('both')} · ${c.B}</span>` : ''}<span>${c.R} · ${t('right')}</span></div>
${
  rvAt.length
    ? `
      <p class="note left sm seatnote">${t('seatRev', rvAt.map(p => esc(nm(p))).join(', '))}</p>`
    : ''
}`
          : ''
      }${(sl => sl || moonLine(moonSeat(L, P, rv)))(sunLine(sunSeat(L, P, rv), n ? best : null))}</section>
    <div class="card" data-vt="train">${P ? `<div class="opt">${P.bus ? I.bus : I.train}<span><b>${esc(P.name)}</b><small>${esc(cutName(P.from))} → ${esc(cutName(P.to))} · ${hm(new Date(P.dep))} → ${hm(new Date(P.arr))}</small></span></div>` : trainRow}${changes(
      L,
      true,
    )
      .filter(c => !P || (P.chg && c.name === P.chg.name))
      .map(
        c =>
          `<details class="chg${c.stay ? ' stay' : ''}"><summary>${I.swap}<b>${esc(c.name)} · ${c.stay ? t('staySeated') : t('min', c.mins)} · ${esc(c.next)}</b><em>›</em></summary><small>${c.stay ? '' : t('chgAt', esc(c.name)) + ' · '}${hm(new Date(c.arr))} → ${hm(new Date(c.dep))} · ${esc(c.next)}${c.dir ? ' → ' + esc(c.dir) : ''}${!c.stay && platform(c) ? ' · ' + esc(platform(c)) : ''}</small>${c.bus != null && c.bus !== c.bin && !c.stay ? '' : `<small>${t(c.bin ? 'stayNoteB' : 'stayNote')}</small><button class="pill line stayb" data-a="stay" data-n="${esc(c.name)}">${t(c.stay ? (c.bin ? 'changeHereB' : 'changeHere') : c.bin ? 'stayHereB' : 'stayHere')}</button>`}</details>`,
      )
      .join(
        '',
      )}${P ? '' : planPast(S.plans.find(e => e.id === p.id)) ? `<button class="chg hint pasthint" data-a="replanOpen">${I.clock}<span><b>${t('pastRow')}</b><small>${t('pastRowSub')}</small></span></button>` : (dl => (dl && dl.cur != null && dl.lit[dl.best] > dl.cur ? `<button class="chg hint" data-a="trains">${I.sunny}<span><b>${t('betterDep', hm(new Date(L.trains[dl.best].dep)), dl.lit[dl.best] - dl.cur)}</b><small>${t('litN', dl.cur, dl.n)} → ${t('litN', dl.lit[dl.best], dl.n)}</small></span></button>` : ''))(daylight(L)) + autoRow(p)}</div>
    ${
      L.sights.length
        ? `<div class="cap mt row sp"><span>${t('sights')} · ${P ? L.sights.filter(x => inP(x) && !isOff(L, x)).length : L.sights.length - nOff}${nOff && !P ? `<span class="norm"> · ${t('nSkipped', nOff)}</span>` : ''}</span><span class="norm">${dark.filter(inP).length ? t('darkShort', dark.filter(inP).length) : t('sunset', hm(st.set))}</span></div>${wxNote(L)}
      <ul class="later tap">${L.sights.map((x, i) => (!inP(x) ? '' : `<li class="${dark.includes(x) ? 'muted' : ''}${isOff(L, x) ? ' off' : ''}" data-a="sightInfo" data-i="${i}" data-id="${esc(String(x.id))}" role="button" tabindex="0"><span>${tr ? hm(new Date(at(x))) : (x.s0 / 1000).toFixed(0) + ' km'}</span><span class="g">${esc(label(x))}${mustMark(x)}</span><i class="badge">${x.side}</i></li>`)).join('')}</ul><p class="note left sm">${t('swipeHint')}</p><button class="pill line center spotgo" data-a="spot">${I.check}${t('spotT')}</button>`
        : ''
    }
    ${stops.length ? `<div class="cap mt">${t('stopsOn')} · ${stops.length}</div><div class="chips hscroll">${stops.map(s => `<button class="chip" data-a="stopInfo" data-i="${L.stops.indexOf(s)}">${esc(nm(s))}</button>`).join('')}</div>` : ''}
    ${availability(p, L)}
    <div class="float-pad"></div><div class="float">${S.ride && (S.ride.live || S.ride.pid !== p.id) ? `<div class="row gap"><button class="pill line save" data-a="go" data-to="ride">${t('toRide')}</button><button class="cta" data-a="switchRide">${t('switchRide')}</button></div>` : S.ride ? `<button class="cta" data-a="go" data-to="ride">${t('toRide')}</button>` : `<div class="row gap"><button class="pill line save" data-a="saveLater">${t('saveLater')}</button><button class="cta" data-a="startRide" data-vt="cta">${t(S.set.sim ? 'startSim' : 'start')}</button></div>`}</div>`;
  },
  ride() {
    return waitHTML();
  },
  summary() {
    // a trip of several trains: one tab per train (and "All"); a tick in any of them counts for the ride
    const m = S.sum,
      show = m.items.map((i, k) => [i, k]).filter(([i]) => m.lg == null || m.lg < 0 || i.leg === m.lg),
      seen = show.filter(([i]) => i.seen).length,
      arr = !!(m.arrived && !m.saved);
    return `${m.arrived && !m.saved ? arriveHTML(m) : ''}${ticketOn() ? ticketHTML(m) : `<div class="ttl">${esc(m.title)}</div><small>${[m.date ? day(m.date) : '', rideWhen(m), m.km ? m.km + ' km' : ''].filter(Boolean).join(' · ')}</small>`}${m.trains?.length ? `<div class="sumtr">${m.trains.map(x => `<span>${I.train}${esc(x)}</span>`).join('')}</div>` : ''}${m.path?.length > 1 && !(m.arrived && !m.saved) ? '<div class="summap"><canvas id="summap"></canvas></div>' : ''}${m.legs ? `<div class="chips hscroll mt">${[[-1, t('all')], ...m.legs.map((n, k) => [k, `${k + 1} · ${esc(n)}`])].map(([k, n]) => `<button class="chip ${(m.lg ?? -1) === k ? 'c1' : ''}" data-a="sumLeg" data-i="${k}">${n}</button>`).join('')}</div>` : ''}${show.length ? `<h1>${t('ofSeen', `<span id="sumN" data-n="${seen}">${seen}</span>`, show.length)}</h1>` : `<p class="muted mt">${t('noneYet')}</p>`}
    ${show.length ? `<p class="note left sm">${t('sumTap')}</p>` : ''}<ul class="later mt sumlist">${show.map(([i, k], j) => `<li class="rise" data-a="sumSeen" data-k="${k}" role="button" aria-pressed="${!!i.seen}" style="animation-delay:${(arr ? 3.75 : 0) + Math.min(j, 12) * 0.05}s">${i.seen ? `<span class="blue drawn" style="--d:${(arr ? 3.75 : 0) + 0.15 + Math.min(j, 12) * 0.07}s">${I.check}</span>` : '<span class="ring"></span>'}<span class="g">${esc(i.name)}</span><small>${i.at ? hm(new Date(i.at)) : i.side === 'B' ? '' : sideWord(i.side)}</small>${isSup() && i.seen ? `<button class="ic spc" data-a="postcard" data-k="${k}" aria-label="${t('perkPostcard')}">${I.card}</button>` : ''}${i.w ? `<button class="ic sinfo" data-a="sumInfo" data-k="${k}" aria-label="${t('readMore')}">${I.dots}</button>` : ''}</li>`).join('')}</ul>
    <div class="grow"></div><div class="sumfoot">${m.path && !m.peek ? `<button class="pill line center share" data-a="shareCard">${I.share}${t('shareRide')}</button>` : ''}${m.peek ? `${S.ride?.live ? '' : `<button class="pill line center" data-a="spot">${I.check}${t('spotT')}</button>`}<button class="cta" data-a="go" data-to="ride">${t('toRide')}</button>` : m.saved ? `${quizFor(m).length ? `<button class="pill line center quizgo" data-a="quiz">${t('quizBtn')}</button>` : ''}<button class="cta" data-a="go" data-to="history">${t('done')}</button>${S.hist.includes(m.src) ? `<button class="link center muted" data-a="delTrip">${t('delTrip')}</button>` : ''}` : `<button class="cta" data-a="saveTrip">${t('save')}</button><button class="link center muted" data-a="go" data-to="home">${t('dontSave')}</button>`}</div>`; // the buttons stay at the bottom of the screen while the list scrolls
  },
  history() {
    const H = histNow(),
      tab = S.histTab || 'trips',
      uniq = new Map();
    for (const h of H)
      for (const i of h.items)
        if (i.seen) {
          const u = uniq.get(i.name) || { ...i, n: 0, at: 0 };
          u.w ||= i.w;
          u.n++;
          u.at = Math.max(u.at, i.at || h.date);
          uniq.set(i.name, u);
        }
    const all = [...uniq.values()].sort((a, b) => b.at - a.at),
      cats = {};
    for (const u of all) cats[u.cat] = (cats[u.cat] || 0) + 1;
    const fc = S.histCat && cats[S.histCat] ? S.histCat : '',
      list = all.filter(u => !fc || u.cat === fc).slice(0, 60);
    const when = d => day(d) + ' · ' + hm(new Date(d));
    return `${top(t('history'), 'home')}${tab === 'map' ? '' : yearChips() + recapHTML()}
    <div class="stats"${S.histYear && recapYear() === S.histYear ? ' hidden' : ''}><div><b>${H.length}</b><small>${t('trips')}</small></div><div><b>${all.length}</b><small>${t('sights')}</small></div><div><b>${H.reduce((a, h) => a + (h.km || 0), 0)}</b><small>km</small></div></div>
    ${milesRow()}    ${segOpen('hist', 3, ['trips', 'sights', 'map'].indexOf(tab))}<button class="${tab === 'trips' ? 'on' : ''}" data-a="histTab" data-v="trips">${t('trips')}</button><button class="${tab === 'sights' ? 'on' : ''}" data-a="histTab" data-v="sights">${t('sights')}</button><button class="${tab === 'map' ? 'on' : ''}" data-a="histTab" data-v="map">${t('map')}</button></div>
    ${tab === 'map' ? yearChips() : ''}${tab === 'map' ? (H.some(h => h.path?.length > 1) ? `<div class="wmap mt"><canvas id="wmap"></canvas><button class="pill sm wfit" data-a="wmapFit">${t('allTrips')}</button></div><button class="pill line center share mt" data-a="shareMap">${I.share}${t('shareMap')}</button>` : `<p class="muted mt">${t('noTripsMap')}</p>`) : ''}
    ${
      tab === 'map'
        ? ''
        : tab === 'trips'
          ? `<div class="mt">${
              H.length
                ? H.map(
                    (h, i) =>
                      `${histYears().length > 1 && (i === 0 || yearOf(H[i - 1]) !== yearOf(h)) ? `<div class="cap mt yhead">${yearOf(h)} · ${t('qRides', H.filter(x => yearOf(x) === yearOf(h)).length)}</div>` : ''}<div class="swipe rise" style="animation-delay:${Math.min(i, 10) * 0.05}s" data-hid="${S.hist.indexOf(h)}"><span class="swdel">${t('delTrip')}</span><button class="item tall" data-a="openHist" data-i="${S.hist.indexOf(h)}"><span><b>${esc(h.title)}</b><small>${h.t0 ? day(h.date) + ' · ' + rideWhen(h) : when(h.date)}${h.km ? ' · ' + h.km + ' km' : ''}${
                        h.trains?.length
                          ? ' · ' +
                            h.trains
                              .map(x => x.split(' → '))
                              .flat()
                              .join(', ')
                          : ''
                      }</small></span><em class="blue">${h.items.filter(x => x.seen).length}/${h.items.length}</em></button></div>`,
                  ).join('')
                : `<p class="muted">${t('empty')}</p>`
            }</div>`
          : all.length
            ? `<div class="chips mt sm"><button class="chip ${fc ? '' : 'c1'}" data-a="histCat" data-k="">${t('all')} ${all.length}</button>${Object.entries(
                cats,
              )
                .sort((a, b) => b[1] - a[1])
                .map(
                  ([k, n]) =>
                    `<button class="chip ${fc === k ? 'c1' : ''}" data-a="histCat" data-k="${k}">${t('c_' + k)} ${n}</button>`,
                )
                .join('')}</div>
      <ul class="later mt">${list.map(u => `<li${u.w ? ` data-a="histSight" data-n="${esc(u.name)}" role="button"` : ''}><span class="g">${esc(u.name)}<small class="blk">${when(u.at)}</small></span>${u.n > 1 ? `<i class="badge">${u.n}×</i>` : ''}</li>`).join('')}</ul>`
            : `<p class="muted mt">${t('noSeen')}</p>`
    }
    <div class="grow"></div><p class="note">${t('onlyPhone')}</p>${H.length ? `<button class="pill line" data-a="clearHist">${t('clear')}</button>` : ''}`;
  },
};
