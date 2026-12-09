// Kuck · scenic · The hand-picked scenic lines (www/js/scenic.js) as a list and on a map: a tap puts one into the planner.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// what a line shows under its ends: its name, its length (about, as the crow flies between its stations, rounded), and
// whether it is a tourist train or runs only part of the year
const lineKmText = l => {
  const k = lineKm(l);
  return t('kmAbout', k < 20 ? Math.round(k) : Math.round(k / 5) * 5);
};
// ---------- the scenic lines passport ----------
// The lines a finished ride went along (see riddenLine) are kept with the ride (h.scn), worked out once; a line's stamp
// is the first ride on it. Bus rides do not count.
function linesRidden() {
  let dirty = false;
  const got = new Map();
  for (const h of S.hist) {
    if (h.bus) continue;
    if (!h.scn) {
      h.scn = h.path?.length > 1 ? SCENIC.filter(l => riddenLine(l, h.path)).map(lineKey) : [];
      dirty = true;
    }
    for (const k of h.scn) if (!got.has(k) || (h.date || 0) < got.get(k)) got.set(k, h.date || 0);
  }
  if (dirty) store.put('kv', 'hist', S.hist);
  return got;
}
const lineSub = (l, rid) =>
  `<small class="blk">${[l.n && esc(l.n), lineKmText(l)].filter(Boolean).join(' · ')}</small>${
    lineSeasonal(l)
      ? `<small class="blk ltag">${I.clock}${t('lineSeason')}</small>`
      : lineTourist(l)
        ? `<small class="blk ltag">${I.train}${t('lineTour')}</small>`
        : ''
  }${rid != null ? `<small class="blk ltag lrid">${I.stamp}${t('ridOn', day(rid))}</small>` : ''}`;
const lineRow = (l, i, cls = '', rid = null) =>
  `<button class="item${rid != null ? ' lridden' : ''}${cls}" data-a="linePick" data-k="${i}"><span><b>${esc(l.st[0].name)} → ${esc(l.st.at(-1).name)}</b>${lineSub(l, rid)}</span></button>`;
// under the map: the line chosen there, with the button that takes it
const lineSel = () => {
  const l = SCENIC[S.lineSel];
  return l
    ? `<div class="lsel"><span><b>${esc(l.st[0].name)} → ${esc(l.st.at(-1).name)}</b>${lineSub(l, linesRidden().get(lineKey(l)) ?? null)}</span><button class="pill dark" data-a="linePick" data-k="${S.lineSel}">${t('scenicUse')}</button></div>`
    : `<p class="note left">${t('scenicTap')}</p>`;
};
// What the search, the filters and the sorting leave: groups by country ([{ c, name, lines }], see scenic.js).
// Country names in the app's language; the search also knows the English ones.
// Sorting, filters and the tab (list or map) are kept with the settings, so they are there again next time; the
// search text lasts while the app is open.
const lineOpts = () =>
  (S.lineO ||= {
    q: '',
    sort: S.set.lines?.sort || 'az',
    cont: new Set(S.set.lines?.cont || []),
    km: S.set.lines?.km || 0,
    rid: S.set.lines?.rid || 'any', // the passport: any line, ridden ones, or not yet ridden
    here: S.here || null,
  });
const lineKeep = () => {
  const o = lineOpts();
  S.set.lines = { sort: o.sort, cont: [...o.cont], km: o.km, rid: o.rid, tab: S.linesTab || 'list' };
  saveSet();
};
// how many filters are on (the number on the button)
const lineOn = () => (lineOpts().cont.size ? 1 : 0) + (lineOpts().km ? 1 : 0) + (lineOpts().rid !== 'any' ? 1 : 0);
const lineGroups = () => {
  const lang = S.set.lang || 'en',
    names = {};
  for (const l of SCENIC) names[l.c] ||= [countryName(l.c, lang), countryName(l.c, 'en')];
  const o = lineOpts(),
    rid = o.rid === 'any' ? null : linesRidden();
  return scenicGroups(names, { ...o, keep: rid && (i => rid.has(lineKey(SCENIC[i])) === (o.rid === 'yes')) });
};
const lineShown = () => new Set(lineGroups().flatMap(g => g.lines));
// the list: a heading per country with its number of lines, then its lines
const lineList = fresh => {
  const G = lineGroups(),
    n = G.reduce((a, g) => a + g.lines.length, 0),
    rid = linesRidden(),
    r = SCENIC.filter(l => rid.has(lineKey(l))).length;
  let k = 0;
  return (
    `<div class="lpass">${I.stamp}<span>${t('ridN', r, SCENIC.length)}</span><i style="--p:${(r / SCENIC.length).toFixed(4)}"></i></div>` +
    (n
      ? `<p class="note left lcount">${t('scenicN', n, G.length)}</p>${G.map(
          g =>
            `<section class="lgrp"><div class="cap row sp lhead"><span>${esc(g.name)}</span><span class="norm">${g.lines.length}</span></div>${g.lines.map(i => lineRow(SCENIC[i], i, fresh ? ' rise" style="animation-delay:' + Math.min(k++, 12) * 0.035 + 's' : '', rid.get(lineKey(SCENIC[i])) ?? null)).join('')}</section>`,
        ).join('')}`
      : `<p class="note left">${t('scenicNone')}</p>`)
  );
};
const lineChip = (act, v, on, label) =>
  `<button class="chip${on ? ' c1' : ''}" data-a="${act}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
const LNEAR = [100, 300, 1000]; // km: the distances offered for "near me"
// One row: the search field and the button for sorting and filters (they open in a sheet).
VIEW.lines = () => {
  const map = (S.linesTab ||= S.set.lines?.tab || 'list') === 'map',
    o = lineOpts();
  return `<div class="lband" aria-hidden="true"></div>${S.linesTab === 'map' ? '' : '<div class="lfast" aria-hidden="true"><i class="lthumb"></i><b class="lbub"></b></div>'}${top(t('scenicT'), 'home')}
    <div class="lq row"><span class="inp"><input id="lq" type="text" inputmode="search" value="${esc(o.q)}" autocomplete="off" enterkeyhint="search" placeholder="${t('scenicSearch')}" aria-label="${t('scenicSearch')}"><button class="clr" data-a="lineClear" aria-label="${t('clearIn')}" ${o.q ? '' : 'hidden'}>${I.x}</button></span><button class="sq lfbtn" data-a="lineSheet" aria-label="${t('scenicFilter')}">${I.sliders}<i class="lfn" ${lineOn() ? '' : 'hidden'}>${lineOn()}</i></button></div>
    ${segOpen('lines', 2, map ? 1 : 0)}<button class="${map ? '' : 'on'}" data-a="linesTab" data-v="list">${t('scenicList')}</button><button class="${map ? 'on' : ''}" data-a="linesTab" data-v="map">${t('map')}</button></div>
    ${
      map
        ? `<div class="wmap mt"><canvas id="lmap"></canvas><button class="pill sm wfit" data-a="lmapFit">${t('scenicAll')}</button></div><div id="lsel" aria-live="polite">${lineSel()}</div>`
        : `<div id="llist">${lineList(S.screen !== 'lines')}</div>`
    }`;
};
// the sheet: how to sort, which continents, how near
const lineSheetHTML = () => {
  const o = lineOpts();
  return `<div class="menu lsheet"><small class="cap">${t('scenicSort')}</small><div class="chips sm">${['az', 'za', 'most', 'few', 'near'].map(v => lineChip('lineSort', v, o.sort === v, t('sort_' + v))).join('')}</div>
    <small class="cap">${t('fCont')}</small><div class="chips sm">${CONTS.map(c => lineChip('lineCont', c, o.cont.has(c), t('cont_' + c))).join('')}</div>
    <small class="cap">${t('fNear')}</small><div class="chips sm">${lineChip('lineNear', 0, !o.km, t('fAny'))}${LNEAR.map(k => lineChip('lineNear', k, o.km === k, t('fKm', k))).join('')}</div>
    <small class="cap">${t('fPass')}</small><div class="chips sm">${['any', 'yes', 'no'].map(v => lineChip('lineRid', v, o.rid === v, t('fRid_' + v))).join('')}</div>
    <div class="row gap lsfoot"><button class="pill line" data-a="lineReset">${t('fReset')}</button><button class="pill dark grow" data-a="lineDone">${t('done')}</button></div></div>`;
};
// Where the user is, for "nearest first" and "near me": a recent fix, or one asked for now (8 s at most). Null (and a
// note) when the phone gives none.
function lineHere(quiet) {
  const say = k => quiet || popup(t(k), null, 'gps'); // quiet: asked on opening the screen, no note when there is none
  if (S.here?.t && Date.now() - S.here.t < 600000) return Promise.resolve(S.here);
  return new Promise(res => {
    if (!navigator.geolocation) return (say('locNone'), res(null));
    navigator.geolocation.getCurrentPosition(
      p => res((S.here = { lat: p.coords.latitude, lon: p.coords.longitude, t: Date.now() })),
      e => (say(e?.code === 1 ? 'locNone' : 'locSlow'), res(null)),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  });
}
BACK.lines = 'home';
DEPTH.lines = 1;
// The map: the lines drawn straight from station to station (their tracks are not known before planning), in the map
// style of the app (the supporter's choice). One finger moves it, two zoom, a tap on a line chooses it.
const LM = { v: null };
const lineHist = () => SCENIC.map(l => ({ path: l.st.map(x => [x.lat, x.lon]) }));
// the view that fits the lines shown (all when none is)
const lineFit = (box, eu) => {
  const on = lineShown(),
    H = lineHist().filter((h, i) => on.has(i)),
    E = H.filter(h => h.path.every(([la, lo]) => la > 34 && la < 72 && lo > -12 && lo < 33));
  return fitTrips(
    eu && E.length && !lineOpts().q && lineOpts().region !== 'world' ? E : H.length ? H : lineHist(),
    box,
  );
};
// where the stations of every line are on the canvas, in the current view
const linePts = () => {
  const V = LM.v,
    b = LM.box,
    k = Math.cos((Math.max(-60, Math.min(60, V.cla)) * Math.PI) / 180);
  return SCENIC.map(l => l.st.map(x => [b.w / 2 + (x.lon - V.clo) * k * V.s, b.h / 2 - (x.lat - V.cla) * V.s]));
};
// Movement on the map, after the twelve principles of animation: the lines draw themselves one after the other
// (overlapping action, slow in and out) and their end dots pop past their size and settle (follow-through); a chosen
// line first draws in a little (anticipation), then swells past its width and settles, its names following a moment
// later (secondary action); the view glides to "All lines" with a small pull back first. None of it with reduced motion.
const L_IN = 450, // a line draws itself
  L_GAP = 18, // the next line starts this much later
  L_POP = 260, // an end dot pops
  L_SEL = 380, // a line is chosen
  L_OFF = 180, // the line chosen before fades
  L_VIEW = 700; // the view moves
const clamp01 = u => Math.max(0, Math.min(1, u)),
  inOut = u => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2),
  backOut = u => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, // past the end and back
  backInOut = u =>
    u < 0.5 ? ((2 * u) ** 2 * (3.6 * 2 * u - 2.6)) / 2 : ((2 * u - 2) ** 2 * (3.6 * (2 * u - 2) + 2.6) + 2) / 2; // a small pull back, past the end, back
// the first part (share f) of a line of points
const partOf = (q, f) => {
  if (f >= 1) return q;
  const len = q.slice(1).map((b, j) => Math.hypot(b[0] - q[j][0], b[1] - q[j][1]));
  let left = f * len.reduce((a, b) => a + b, 0);
  const out = [q[0]];
  for (let j = 0; j < len.length && left > 0; j++) {
    const u = Math.min(1, left / (len[j] || 1));
    out.push([q[j][0] + (q[j + 1][0] - q[j][0]) * u, q[j][1] + (q[j + 1][1] - q[j][1]) * u]);
    left -= len[j];
  }
  return out;
};
const lmapAgain = () => {
  if (!LM.raf)
    LM.raf = requestAnimationFrame(() => {
      LM.raf = 0;
      drawLmap();
    });
};
async function drawLmap(refit) {
  const c = $('#lmap');
  if (!c) return;
  const r = c.parentElement.getBoundingClientRect(),
    d = devicePixelRatio || 1,
    box = { x: 0, y: 0, w: r.width, h: r.height },
    still = calm.matches,
    now = performance.now();
  if (c.width !== Math.round(r.width * d)) {
    c.width = Math.round(r.width * d);
    c.height = Math.round(r.height * d);
    c.style.width = r.width + 'px';
    c.style.height = r.height + 'px';
  }
  // first Europe, where most lines are; "All lines" shows the whole world
  if (refit) {
    const to = lineFit(box, refit === 'eu');
    if (still || !LM.v) LM.v = to;
    else LM.va = { from: { ...LM.v }, to, t0: now };
  } else if (!LM.v) LM.v = lineFit(box, true);
  if (LM.va) {
    const { from, to, t0 } = LM.va,
      u = clamp01((now - t0) / L_VIEW),
      e = backInOut(u),
      mix = (a, b) => a + (b - a) * e;
    LM.v = {
      cla: mix(from.cla, to.cla),
      clo: mix(from.clo, to.clo),
      s: Math.exp(mix(Math.log(from.s), Math.log(to.s))),
    };
    if (u >= 1) LM.va = null;
  }
  LM.min = box.w / 360;
  LM.box = box;
  const first = !c.dataset.on;
  if (first) {
    c.dataset.on = 1;
    wmapTouch(c, LM, drawLmap, lmapTap);
    c.addEventListener('pointerdown', () => (LM.va = null)); // a finger takes over from a moving view
    LM.in0 = still || !LM.play ? 0 : now; // a map just opened: the lines draw themselves (not after a filter)
    LM.play = false;
    LM.sel0 = 0;
    LM.prev = null;
  }
  const g = c.getContext('2d'),
    pal = mapPal();
  g.setTransform(d, 0, 0, d, 0, 0);
  await drawTrips(g, box, [], pal, 1, LM.v).catch(() => {});
  if (!c.isConnected) return;
  const on = lineShown(), // what the search and the filters leave
    P = linePts().map((q, i) => (on.has(i) ? q : null)),
    n = P.length,
    gap = Math.min(L_GAP, 900 / n), // however many lines, they are all drawn within about 1.5 s
    grown = i => (LM.in0 ? inOut(clamp01((now - LM.in0 - i * gap) / L_IN)) : 1), // how much of line i is drawn
    popped = i => (LM.in0 ? clamp01((now - LM.in0 - i * gap - L_IN) / L_POP) : 1), // its end dot
    path = q => {
      g.beginPath();
      q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
    },
    dot = (p, rad, fill) => {
      if (rad <= 0) return;
      g.beginPath();
      g.arc(p[0], p[1], rad, 0, 2 * Math.PI);
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = 1.2;
      g.strokeStyle = pal.ring;
      g.stroke();
    };
  LM.prog = P.reduce((a, _, i) => a + grown(i), 0) / n;
  LM.shown = on.size;
  // the lines as on the map of your trips: a soft wide line under a sharp one
  g.lineCap = g.lineJoin = 'round';
  if (pal.glow) {
    g.shadowColor = pal.line;
    g.shadowBlur = pal.glow;
  }
  for (const [w, col] of [
    [9, pal.halo],
    [3, pal.line],
  ]) {
    g.lineWidth = w;
    g.strokeStyle = col;
    P.forEach((q, i) => q && grown(i) > 0 && path(partOf(q, grown(i))));
  }
  g.shadowBlur = 0;
  P.forEach((q, i) => {
    if (!q) return;
    if (grown(i) > 0) dot(q[0], 2.6 * backOut(clamp01((now - LM.in0 - i * gap) / L_POP || 1)), pal.dot);
    if (popped(i) > 0) dot(q.at(-1), 2.6 * backOut(popped(i)), pal.dot);
  });
  // the line chosen before fades; the chosen one on top, dark and wider
  const fade = LM.prev && !still ? 1 - clamp01((now - LM.prev.t0) / L_OFF) : 0;
  if (fade > 0 && P[LM.prev.i]) {
    g.globalAlpha = fade;
    g.lineWidth = 5;
    g.strokeStyle = pal.ink;
    path(P[LM.prev.i]);
    g.globalAlpha = 1;
  } else LM.prev = null;
  const q = P[S.lineSel],
    su = q ? (LM.sel0 && !still ? clamp01((now - LM.sel0) / L_SEL) : 1) : 0,
    sb = su < 0.15 ? -0.25 * Math.sin((Math.PI * su) / 0.15) : backOut((su - 0.15) / 0.85); // in a little first, then out past the end
  if (q) {
    g.globalAlpha = clamp01(su * 4);
    g.lineWidth = 3 + 2 * sb;
    g.strokeStyle = pal.ink;
    path(q);
    [q[0], q.at(-1)].forEach(p => dot(p, 2.6 + 2.4 * sb, pal.ink));
    g.globalAlpha = 1;
  }
  // Station names: for the chosen line always, for the others once zoomed in far enough that the line is long on
  // screen; a name that would cover one already written is left out.
  const used = [],
    label = (p, name, bold, a = 1) => {
      g.font = `${bold ? 600 : 500} 11px Inter, system-ui, sans-serif`;
      const w = g.measureText(name).width,
        left = p[0] + 8 + w > box.w - 4,
        x = (left ? p[0] - 8 - w : p[0] + 8) + (left ? 6 : -6) * (1 - a), // slides out from its dot
        r = [x - 2, p[1] - 8, w + 4, 16];
      if (p[0] < 0 || p[0] > box.w || p[1] < 0 || p[1] > box.h || a <= 0) return;
      if (used.some(u => r[0] < u[0] + u[2] && u[0] < r[0] + r[2] && r[1] < u[1] + u[3] && u[1] < r[1] + r[3])) return;
      used.push(r);
      g.globalAlpha = a;
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = pal.land;
      g.strokeText(name, x, p[1]);
      g.fillStyle = pal.ink;
      g.fillText(name, x, p[1]);
      g.globalAlpha = 1;
    };
  const ends = i => SCENIC[i].st.map((x, j) => [P[i][j], x.name]);
  if (q) ends(S.lineSel).forEach(([p, nm]) => label(p, nm, true, inOut(clamp01((su - 0.35) / 0.65))));
  P.forEach((pts, i) => {
    if (!pts) return;
    const len = pts.slice(1).reduce((a, b, j) => a + Math.hypot(b[0] - pts[j][0], b[1] - pts[j][1]), 0);
    if (i !== S.lineSel && len >= LNAME && popped(i) > 0) ends(i).forEach(([p, nm]) => label(p, nm, false, popped(i)));
  });
  if (LM.in0 && now - LM.in0 > (n - 1) * gap + L_IN + L_POP) LM.in0 = 0;
  LM.moving = !!(LM.in0 || LM.va || LM.prev || (q && su < 1));
  if (LM.moving) lmapAgain();
}
// distance from p to the stretch a–b, in pixels
const segDist = (p, a, b) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy);
};
const LNAME = 60; // a line this long on screen (pixels) gets its station names
const LTAP = 22; // a finger's reach around a line, in pixels
// A tap chooses the nearest line within reach; a shorter line about as near (6 px) wins, so a short line that touches
// a long one can be chosen too. A tap on open map lets go of the choice.
function lmapTap(x, y) {
  if (!LM.v) return;
  const on = lineShown();
  const c = linePts()
    .map((q, i) => ({
      i,
      d: Math.min(...q.slice(1).map((b, j) => segDist([x, y], q[j], b))),
      len: q.slice(1).reduce((a, b, j) => a + Math.hypot(b[0] - q[j][0], b[1] - q[j][1]), 0),
    }))
    .filter(o => o.d <= LTAP && on.has(o.i))
    .sort((a, b) => a.d - b.d);
  const near = c.filter(o => o.d <= c[0].d + 6).sort((a, b) => a.len - b.len)[0];
  const was = S.lineSel;
  S.lineSel = near ? near.i : null;
  if (was !== S.lineSel) {
    LM.prev = was != null ? { i: was, t0: performance.now() } : null;
    LM.sel0 = performance.now();
  }
  tapFb();
  const el = $('#lsel');
  if (el) el.innerHTML = lineSel();
  drawLmap();
}
// the search, the filters or the sorting changed: the list (or the map) follows, the field keeps its cursor
// move: the rows come in one after the other (a choice in the sheet; not while typing, where it would flicker)
function linesAgain(move) {
  const el = $('#llist');
  if (el) el.innerHTML = lineList(move && !calm.matches);
  $('.lq .clr')?.toggleAttribute('hidden', !lineOpts().q);
  const n = $('.lfn');
  if (n && n.textContent !== String(lineOn())) {
    n.textContent = lineOn();
    n.toggleAttribute('hidden', !lineOn());
    n.classList.remove('bump');
    void n.offsetWidth;
    n.classList.add('bump'); // the number hops when it changes
  }
  if (S.lineSel != null && !lineShown().has(S.lineSel)) {
    S.lineSel = null;
    const e = $('#lsel');
    if (e) e.innerHTML = lineSel();
  }
  if ($('#lmap')) drawLmap(lineOpts().q || lineOn() ? true : 'eu'); // the map moves to what is left
}
// A choice in the sheet: the chips that changed switch where they are (the one just chosen pops), the screen behind
// follows, and the choice is kept.
const lineSheetAgain = () => {
  const o = lineOpts(),
    on = { lineSort: v => o.sort === v, lineCont: v => o.cont.has(v), lineNear: v => o.km === +v, lineRid: v => o.rid === v };
  for (const c of document.querySelectorAll('.lsheet .chip')) {
    const now = on[c.dataset.a](c.dataset.v);
    if (now === c.classList.contains('c1')) continue;
    c.classList.toggle('c1', now);
    c.setAttribute('aria-pressed', now);
    c.classList.toggle('picked', now);
  }
  // the filters pick lines to read through: from the map, the list takes over behind the sheet
  if (S.linesTab === 'map') {
    S.linesTab = 'list';
    go('lines', false);
  }
  lineKeep();
  linesAgain(true);
};
AFTER.lines = same => {
  // the heading that sits at the top (stuck) gets a cover for the screen's top margin and a thin line below
  if (!app.dataset.lstick) {
    app.dataset.lstick = 1;
    app.addEventListener(
      'scroll',
      () => {
        if (S.screen !== 'lines') return;
        app.querySelector('.lband')?.classList.toggle('on', app.scrollTop > 0);
        lfUpdate(true);
        const top = app.getBoundingClientRect().top + parseFloat(getComputedStyle(app).paddingTop) + 0.5;
        for (const h of app.querySelectorAll('.lhead')) {
          const r = h.getBoundingClientRect();
          h.classList.toggle(
            'stuck',
            r.top <= top && h.parentElement.getBoundingClientRect().bottom > r.bottom && app.scrollTop > 0,
          );
        }
      },
      { passive: true },
    );
  }
  if (!same) LM.play = true;
  // kept "nearest first" or "near me": they need the position again
  const o = lineOpts();
  if (!same && !o.here && (o.sort === 'near' || o.km))
    lineHere(true).then(h => {
      if (!h || S.screen !== 'lines') return;
      o.here = h;
      linesAgain(true);
    });
  if (S.linesTab === 'map') drawLmap();
  lfWire();
  $('#lq')?.addEventListener('input', e => {
    lineOpts().q = e.target.value;
    linesAgain();
  });
};
Object.assign(ACT, {
  linesTab(el) {
    S.linesTab = el.dataset.v;
    LM.play = true;
    lineKeep();
    go('lines', false);
  },
  lmapFit() {
    drawLmap(true);
  },
  lineClear() {
    lineOpts().q = '';
    go('lines', false);
    if (S.linesTab === 'map') drawLmap('eu');
    $('#lq')?.focus();
  },
  lineSheet() {
    sheetEl.innerHTML = lineSheetHTML();
    sheetEl.classList.add('small');
    sheetEl.hidden = false;
  },
  lineDone() {
    closeMenu();
  },
  lineReset() {
    Object.assign(lineOpts(), { sort: 'az', cont: new Set(), km: 0, rid: 'any' });
    lineSheetAgain();
  },
  // "nearest first" needs to know where you are; without a position the order stays as it was
  async lineSort(el) {
    const o = lineOpts(),
      v = el.dataset.v;
    if (v === 'near' && !(o.here = await lineHere())) return;
    o.sort = v;
    lineSheetAgain();
  },
  // continents: any of them; none ticked means all
  lineCont(el) {
    const z = lineOpts().cont;
    z.has(el.dataset.v) ? z.delete(el.dataset.v) : z.add(el.dataset.v);
    lineSheetAgain();
  },
  // the passport: all lines, the ridden ones, or the ones not ridden yet
  lineRid(el) {
    lineOpts().rid = el.dataset.v;
    lineSheetAgain();
  },
  // only lines within so many km of you (0: any distance)
  async lineNear(el) {
    const o = lineOpts(),
      km = +el.dataset.v;
    if (km && !(o.here = await lineHere())) return;
    o.km = km;
    lineSheetAgain();
  },
  // the line's stations go into the fields of the home screen, as if typed and picked there
  linePick(el) {
    const l = SCENIC[+el.dataset.k];
    if (!l) return;
    S.stops = l.st.map(x => ({ text: x.name, st: { ...x } }));
    go('home');
    warmUp();
    $('[data-a=plan]')?.classList.add('nudge');
  },
});

// ---------- fast scroll: hold the bar on the right edge and drag through the countries ----------
// The bar shows while the list scrolls and fades after a moment; held, it widens and a bubble names the country at the
// top of the list, and the list follows the finger.
const LF = { drag: false, hide: 0, grab: 0 };
const LF_THUMB = 48;
function lfUpdate(moved) {
  const f = app.querySelector('.lfast');
  if (!f) return;
  const room = app.scrollHeight - app.clientHeight;
  if (room < app.clientHeight * 1.5) return f.classList.remove('on'); // short lists scroll well enough by hand
  f.style.right = Math.max(0, innerWidth - app.getBoundingClientRect().right) + 'px';
  const track = f.clientHeight - LF_THUMB,
    y = Math.round((app.scrollTop / room) * track);
  f.style.setProperty('--y', y + 'px');
  if (LF.drag) {
    // the country whose heading is at the top of the list
    const top = app.getBoundingClientRect().top + parseFloat(getComputedStyle(app).paddingTop) + 8;
    let name = '';
    for (const g of app.querySelectorAll('.lgrp'))
      if (g.getBoundingClientRect().top <= top) name = g.querySelector('.lhead span')?.textContent || '';
    const b = f.querySelector('.lbub');
    if (name && b.textContent !== name) b.textContent = name;
  }
  if (moved) {
    f.classList.add('on');
    clearTimeout(LF.hide);
    if (!LF.drag) LF.hide = setTimeout(() => f.classList.remove('on'), 1200);
  }
}
function lfWire() {
  const f = app.querySelector('.lfast');
  if (!f || f.dataset.w) return;
  f.dataset.w = 1;
  const to = e => {
    const r = f.getBoundingClientRect(),
      k = Math.min(1, Math.max(0, (e.clientY - r.top - LF.grab) / (f.clientHeight - LF_THUMB)));
    app.scrollTop = k * (app.scrollHeight - app.clientHeight);
  };
  f.addEventListener('pointerdown', e => {
    if (!f.classList.contains('on')) return;
    e.preventDefault();
    f.setPointerCapture(e.pointerId);
    // held on the thumb: it keeps its place under the finger; held on the track: the thumb's middle jumps there
    const y = parseFloat(f.style.getPropertyValue('--y')) || 0,
      at = e.clientY - f.getBoundingClientRect().top;
    LF.grab = at >= y && at <= y + LF_THUMB ? at - y : LF_THUMB / 2;
    LF.drag = true;
    f.classList.add('drag');
    clearTimeout(LF.hide);
    to(e);
    lfUpdate(true);
  });
  f.addEventListener('pointermove', e => LF.drag && to(e));
  const end = () => {
    if (!LF.drag) return;
    LF.drag = false;
    f.classList.remove('drag');
    lfUpdate(true);
  };
  f.addEventListener('pointerup', end);
  f.addEventListener('pointercancel', end);
}

// A ride that went along scenic lines not stamped before: a stamp comes down on the passport. Shown when no other window
// is open (the support question waits for it).
function stampNew(h) {
  const before = new Set(S.hist.filter(x => x !== h && !x.bus).flatMap(x => x.scn || []));
  if (h.bus || !h.path) return;
  h.scn = SCENIC.filter(l => riddenLine(l, h.path)).map(lineKey);
  const fresh = h.scn.filter(k => !before.has(k));
  if (fresh.length) stampShow(fresh);
}
function stampShow(keys, tries = 0) {
  if (S.ride) return;
  if (popOpen()) return tries < 40 && setTimeout(() => stampShow(keys, tries + 1), 700);
  setTimeout(() => {
    if (popOpen() || S.ride) return stampShow(keys, tries + 1);
    let e = $('#pop');
    if (!e) {
      document.body.insertAdjacentHTML('beforeend', '<div id="pop" role="alertdialog" aria-modal="true" hidden></div>');
      e = $('#pop');
    }
    const ls = keys.map(k => SCENIC.find(l => lineKey(l) === k)).filter(Boolean),
      r = linesRidden().size;
    e.innerHTML = `<div class="popcard stampq"><div class="stampmark" aria-hidden="true"><i></i>${I.stamp}</div><b>${t(ls.length > 1 ? 'stampTn' : 'stampT', ls.length)}</b>${ls.map(l => `<p class="stampl"><b>${esc(l.st[0].name)} → ${esc(l.st.at(-1).name)}</b>${l.n ? `<small>${esc(l.n)}</small>` : ''}</p>`).join('')}<p class="muted sm">${t('ridN', r, SCENIC.length)}</p><div class="row"><button class="pill line" data-a="stampOk">${t('stampOk')}</button><button class="pill dark" data-a="stampSee">${t('stampSee')}</button></div></div>`;
    S.popYes = null;
    S.popAgain = null;
    e.hidden = false;
  }, 500);
}
Object.assign(ACT, {
  stampOk() {
    popOut(() => {});
  },
  // the passport: the list with only the ridden lines
  stampSee() {
    popOut(() => {
      lineOpts().rid = 'yes';
      lineKeep();
      S.linesTab = 'list';
      go('lines');
    });
  },
});
