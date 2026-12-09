// Kuck · personal · The greeting and one-tap routes on home, History by year, and "your year on rails".
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- greeting and one-tap routes ----------
// Everything here comes from the trips saved on this phone; nothing is sent anywhere.
const LB_DAYS = ['Sonndeg', 'Méindeg', 'Dënschdeg', 'Mëttwoch', 'Donneschdeg', 'Freideg', 'Samschdeg'];
function greeting() {
  const d = new Date(),
    h = d.getHours(),
    k = h >= 5 && h < 12 ? 'gMorning' : h >= 12 && h < 18 ? 'gAfternoon' : 'gEvening';
  return `${t(k)} · ${S.set.lang === 'lb' ? LB_DAYS[d.getDay()] : d.toLocaleDateString(loc(), { weekday: 'long' })}`;
}
// The stations of a saved trip: stored with it since version 1.0; older trips are matched by name with recent stations.
function tripSt(h) {
  if (h.st?.length >= 2) return h.st;
  const find = n => S.recent.find(r => r.name === n) || S.hist.flatMap(x => x.st || []).find(r => r.name === n);
  const a = find(h.from),
    b = find(h.to);
  return a && b && a.name !== b.name ? [a, b] : null;
}
// The card list: the way back after the last trip (if it was in the last 3 days), then the routes ridden at least twice,
// most often first. At most 4 cards. The same stations in the other direction are another route.
function quickRoutes() {
  if (!S.set.quick || !S.hist.length) return [];
  const out = [],
    have = new Set(),
    key = st => st.map(x => x.name).join('→'),
    last = S.hist[0],
    n = new Map();
  for (const h of S.hist) {
    const st = tripSt(h);
    if (!st) continue;
    const k = key(st),
      c = n.get(k) || { st, n: 0, at: 0 };
    c.n++;
    c.at = Math.max(c.at, h.date || 0);
    n.set(k, c);
  }
  const lastSt = last && Date.now() - (last.date || 0) < 3 * 864e5 ? tripSt(last) : null;
  if (lastSt) {
    const st = [...lastSt].reverse();
    out.push({ st, back: true, n: n.get(key(st))?.n || 0 });
    have.add(key(st));
  }
  for (const c of [...n.values()].filter(c => c.n >= 2).sort((a, b) => b.n - a.n || b.at - a.at)) {
    if (out.length >= 4) break;
    if (!have.has(key(c.st))) {
      out.push(c);
      have.add(key(c.st));
    }
  }
  return out;
}
function quickHTML() {
  const q = (S.quick = quickRoutes());
  if (!q.length) return '';
  return `<div class="quick">${q
    .map(
      (r, i) =>
        `<button class="qk${r.back ? ' on' : ''}" data-a="quick" data-k="${i}" style="animation-delay:${0.05 + i * 0.06}s">${
          r.back
            ? `<span class="qi">${I.swap}${t('qLast')}</span><b>${t('qBack', esc(r.st.at(-1).name))}</b><small>${t('qFrom', esc(r.st[0].name))}</small>`
            : `<b>${esc(r.st[0].name)} → ${esc(r.st.at(-1).name)}</b><small>${t('qRides', r.n)}</small>`
        }</button>`,
    )
    .join('')}</div>`;
}
// ---------- History by year ----------
const yearOf = h => new Date(h.date || 0).getFullYear();
const histYears = () => [...new Set(S.hist.map(yearOf))].sort((a, b) => b - a);
// the trips shown: all, or one year (chosen with the year chips, which appear once there is more than one year)
// the trips shown: on the map, the years ticked there (several at once, or all); elsewhere all or the one year chosen
const histNow = () => {
  if (S.histTab === 'map') {
    const on = mapYears();
    return on.size ? S.hist.filter(h => on.has(yearOf(h))) : S.hist;
  }
  const y = histYears().length > 1 && S.histYear ? S.histYear : null;
  return y ? S.hist.filter(h => yearOf(h) === y) : S.hist;
};
const mapYears = () => new Set((S.mapYears || []).filter(y => histYears().includes(y)));
function yearChips() {
  const ys = histYears();
  if (ys.length < 2) return '';
  if (S.histTab === 'map') {
    const on = mapYears(); // the map: tick any years; none ticked = all
    return `<div class="chips mt sm years">${[0, ...ys].map(y => `<button class="chip ${y ? (on.has(y) ? 'c1' : '') : on.size ? '' : 'c1'}" data-a="mapYear" data-y="${y}" aria-pressed="${y ? on.has(y) : !on.size}">${y || t('all')}</button>`).join('')}</div>`;
  }
  const on = S.histYear && ys.includes(S.histYear) ? S.histYear : 0;
  return `<div class="chips mt sm years">${[0, ...ys].map(y => `<button class="chip ${on === y ? 'c1' : ''}" data-a="histYear" data-y="${y}">${y || t('all')}</button>`).join('')}</div>`;
}
// The recap's year: the one chosen with the chips, or in December this year and in January last year, if it has two
// trips.
function recapYear() {
  const m = new Date().getMonth();
  if (m !== 11 && m !== 0 && !S.recapAny) return null;
  if (S.histYear && histYears().includes(S.histYear)) return S.histYear;
  const d = new Date(),
    y = m === 0 ? d.getFullYear() - 1 : d.getFullYear();
  return S.hist.filter(h => yearOf(h) === y).length >= 2 ? y : null;
}
function yearStats(y) {
  const H = S.hist.filter(h => yearOf(h) === y),
    seen = H.flatMap(h => h.items.filter(i => i.seen)),
    uniq = new Map(),
    times = new Map();
  for (const i of seen) {
    if (!uniq.has(i.name)) uniq.set(i.name, i);
    times.set(i.name, (times.get(i.name) || 0) + 1);
  }
  const cats = {};
  for (const i of uniq.values()) cats[i.cat] = (cats[i.cat] || 0) + 1;
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1]),
    most = [...times].sort((a, b) => b[1] - a[1])[0];
  // longest = the most kilometres (so a late train does not make a trip "longer"); its time is the real one, delay shown apart
  const long = H.filter(h => h.km).sort((a, b) => b.km - a.km)[0];
  const dur = long?.t0 && long?.t1 ? long.t1 - long.t0 : 0,
    late = long?.pl && dur ? Math.round((dur - long.pl) / 60000) : 0;
  const months = Array(12).fill(0);
  for (const h of H) months[new Date(h.date).getMonth()]++;
  const img = most && seen.find(i => i.name === most[0] && i.w?.img)?.w.img,
    mostCat = most && uniq.get(most[0])?.cat;
  const miles = mileList(S.hist)
    .filter(m => new Date(m.date).getFullYear() === y)
    .sort((a, b) => b.w - a.w);
  return {
    miles,
    paths: H.some(h => h.path?.length > 1),
    y,
    trips: H.length,
    km: H.reduce((a, h) => a + (h.km || 0), 0),
    sights: uniq.size,
    top,
    most: most && most[1] >= 2 ? most : null,
    img,
    mostCat,
    long,
    dur,
    late: late >= 5 ? late : 0,
    months,
  };
}
const hmDur = ms => {
  const d = Math.round(ms / 60000),
    h = Math.floor(d / 60);
  return h ? `${h} h ${String(d % 60).padStart(2, '0')}` : t('min', d);
};
function recapHTML() {
  const y = recapYear();
  if (!y) return '';
  const R = yearStats(y);
  if (!R.trips) return '';
  const cell = (n, l) => `<span><b>${n.toLocaleString(loc())}</b>${esc(l)}</span>`;
  return `<button class="recap" data-a="yearOpen" data-y="${y}"><small>${t('yrCard', y)}</small><b class="big">${R.km.toLocaleString(loc())} km</b>
    <span class="rgrid">${cell(R.trips, t('trips'))}${cell(R.sights, t('sights'))}${R.top
      .slice(0, 2)
      .map(([k, n]) => cell(n, t('c_' + k)))
      .join('')}</span>
    ${R.long ? `<span class="rlong">${t('yrLongest', esc(R.long.title))} · ${R.long.km} km</span>` : ''}<span class="rgo">${t('yrSee')} ›</span>${S.yrx?.y === y ? (S.yrx.state === 'run' || S.yrx.arrive ? `<span class="rvid">${t('vidMaking')} <span data-yrx-t>${Math.round(S.yrx.p * 100)}%</span>${xtrack(S.yrx)}</span>` : `<span class="rvid ready${S.yrx.born ? ' born' : ''}" data-a="yearVideoShare" role="button">${I.share}${t('vidShare')}</span>`) : ''}</button>`;
}
// ---------- your year on rails: a short story, one fact per page ----------
// Each page builds up in steps; pages turn every 5.5 s, tap right or left to move, hold to pause.
const CATG = {
  // a small white drawing for each kind of sight (24 × 24, lines)
  castles: 'M4 21V9h3v3h3V9h4v3h3V9h3v12zM10 21v-4a2 2 0 0 1 4 0v4',
  rivers: 'M2 8c3-3 5 3 8 0s5 3 8 0 4 2 4 2M2 14c3-3 5 3 8 0s5 3 8 0 4 2 4 2',
  viaducts: 'M2 7h20M2 7v14M22 7v14M6 21v-6a3 3 0 0 1 6 0v6M12 21v-6a3 3 0 0 1 6 0v6',
  lakes: 'M3 15c0-4 4-7 9-7s9 3 9 7-4 5-9 5-9-1-9-5zM7 14h4',
  mountains: 'M2 20l7-12 4 6 3-4 6 10z',
  vineyards:
    'M12 3v4M9 9a2 2 0 1 0 0 .1M15 9a2 2 0 1 0 0 .1M12 13a2 2 0 1 0 0 .1M9 17a2 2 0 1 0 0 .1M15 17a2 2 0 1 0 0 .1M12 20a1 1 0 1 0 0 .1',
  churches: 'M12 2v5M10 4h4M6 21V12l6-5 6 5v9zM10 21v-4h4v4',
  monuments: 'M9 21V7l3-4 3 4v14M6 21h12',
  towers: 'M10 21l1-12h2l1 12M9 9h6M12 9V3M9 5h6M7 21h10',
  stadiums: 'M3 10c0-2 4-4 9-4s9 2 9 4v5c0 2-4 4-9 4s-9-2-9-4zM3 10c0 2 4 4 9 4s9-2 9-4M8 13.6v5M16 13.6v5',
  bridges: 'M2 10h20M2 10c3 0 5 4 5 10M22 10c-3 0-5 4-5 10M7 20h10M12 10v10',
  towns: 'M3 21V10l5-4 5 4v11M13 21V6h8v15M6 14h4M16 10h2M16 14h2',
  nature: 'M12 3l6 9h-4l5 7H5l5-7H6zM12 19v3',
  sea: 'M2 15c3-3 5 3 8 0s5 3 8 0 4 2 4 2M5 10l7-7 7 7',
  industry: 'M3 21V11l5 3v-3l5 3v-3l5 3V4h3v17z',
  windfarms: 'M12 11v10M12 11l-6-4M12 11l7-2M12 11l-1-8',
};
const catIco = k =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CATG[k] || CATG.monuments}"/></svg>`;
const MONTHL = m =>
  S.set.lang === 'lb'
    ? [
        'Januar',
        'Februar',
        'Mäerz',
        'Abrëll',
        'Mee',
        'Juni',
        'Juli',
        'August',
        'September',
        'Oktober',
        'November',
        'Dezember',
      ][m]
    : new Date(2000, m, 1).toLocaleDateString(loc(), { month: 'long' });
const MONTH = m =>
  S.set.lang === 'lb'
    ? ['Jan.', 'Feb.', 'Mäe.', 'Abr.', 'Mee', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'][m]
    : new Date(2000, m, 1).toLocaleDateString(loc(), { month: 'short' });
// the month in at most three letters for the bar chart, where twelve share the width of a phone (Sept -> Sep,
// janv -> jan); French June and July keep four, since both start with "jui"
const MON3 = m => {
  const s = MONTH(m).replace('.', '');
  return /^jui/i.test(s) ? s.slice(0, 4) : [...s].slice(0, 3).join('');
};
// the longest trip's line, fitted into 300 × 170 (its first and last stations as dots)
function pathSVG(path) {
  if (!path || path.length < 2) return '';
  const la = path.map(p => p[0]),
    lo = path.map(p => p[1]),
    k = Math.cos((la[0] * Math.PI) / 180),
    x0 = Math.min(...lo),
    x1 = Math.max(...lo),
    y0 = Math.min(...la),
    y1 = Math.max(...la);
  const sc = Math.min(280 / Math.max(1e-6, (x1 - x0) * k), 150 / Math.max(1e-6, y1 - y0)),
    w = (x1 - x0) * k * sc,
    h = (y1 - y0) * sc;
  const pt = p =>
    [10 + (300 - 20 - w) / 2 + (p[1] - x0) * k * sc, 10 + (170 - 20 - h) / 2 + (y1 - p[0]) * sc].map(v => v.toFixed(1));
  const d = 'M' + path.map(p => pt(p).join(' ')).join('L'),
    a = pt(path[0]),
    b = pt(path.at(-1));
  return `<svg class="ylong" viewBox="0 0 300 170"><path d="${d}" class="yl-bg"/><path d="${d}" class="yl-line" pathLength="1"/><circle cx="${a[0]}" cy="${a[1]}" r="6" class="yl-a"/><circle cx="${b[0]}" cy="${b[1]}" r="7" class="yl-b"/><circle r="7" class="yl-train" style="offset-path:path('${d}')"/></svg>`;
}
function yearPages(R) {
  const n = (v, cls = '') => `<b class="ynum ${cls}" data-n="${v}">0</b>`;
  const P = [];
  P.push({
    k: 'open',
    html: `<div class="yopen"><div class="ytrain"><div class="yrail"></div><div class="ywagons">${locoHTML()}${[0, 1, 2].map(i => `<span class="ywag" style="--i:${i}"></span>`).join('')}</div></div>
    </div><div class="ybig"><small class="yw ylab" style="--d:1.9s">${esc(yrTitle())}</small><b class="yyear yw" style="--d:2.05s">${R.y}</b>${yrName() ? `<span class="yname yw" style="--d:2.25s">${esc(yrName())}</span>` : ''}</div>`,
    share: [String(R.y), t('yrCard', R.y)],
  });
  P.push({
    k: 'km',
    html: `<div class="ytrack"><svg viewBox="0 0 300 120"><path d="M-10 90 C60 90 70 30 140 40 S230 110 310 60" class="yt-line" pathLength="1"/><g class="yt-train"><circle r="9"/></g></svg></div>
    <div class="ybig">${n(R.km)}<span class="yunit yw" style="--d:.5s">km</span><h2 class="yw" style="--d:.9s">${esc(t('ryKm'))}</h2><p class="yw" style="--d:1.2s">${esc(t('ryTrips', R.trips))}</p></div>`,
    share: [R.km.toLocaleString(loc()) + ' km', t('ryKm')],
  });
  const mx = Math.max(1, ...R.months),
    best = R.months.indexOf(mx);
  P.push({
    k: 'months',
    html: `<div class="ymonths">${R.months.map((v, m) => `<div class="ym${m === best ? ' top' : ''}" style="--h:${v / mx};--i:${m}"><i></i><small>${esc(MON3(m))}</small></div>`).join('')}</div>
    <div class="ybig">${n(R.trips)}<h2 class="yw" style="--d:.6s">${esc(t('trips'))}</h2><p class="yw" style="--d:1.9s">${esc(t('ryBusiest', MONTHL(best), mx))}</p></div>`,
    share: [String(R.trips), t('trips')],
  });
  P.push({
    k: 'sights',
    html: `<div class="ycats">${R.top
      .slice(0, 6)
      .map(
        ([c, v], i) =>
          `<div class="ycat" style="--i:${i}"><span class="yci">${catIco(c)}</span><b>${v}</b><small>${esc(t('c_' + c))}</small></div>`,
      )
      .join('')}</div>
    <div class="ybig">${n(R.sights)}<h2 class="yw" style="--d:.6s">${esc(t('rySights'))}</h2></div>`,
    share: [String(R.sights), t('rySights')],
  });
  if (R.most)
    P.push({
      k: 'most',
      html: `<div class="ymost"><div class="yphoto">${R.img ? `<img src="${esc(R.img)}" alt="">` : `<span class="yci">${catIco(R.mostCat)}</span>`}</div><div class="ytally">${Array.from({ length: Math.min(R.most[1], 12) }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div></div>
    <div class="ybig"><b class="ynum sm" data-n="${R.most[1]}">0</b><span class="yunit">×</span><h2 class="yw" style="--d:.5s">${esc(R.most[0])}</h2><p class="yw" style="--d:.8s">${esc(t('ryMost'))}</p></div>`,
      share: [R.most[1] + '×', R.most[0]],
    });
  if (R.long)
    P.push({
      k: 'long',
      html: `<div class="ylongw">${pathSVG(R.long.path)}</div>
    <div class="ybig">${n(R.long.km)}<span class="yunit yw" style="--d:.4s">km</span><h2 class="yw" style="--d:.7s">${esc(R.long.title)}</h2><p class="yw" style="--d:1s">${esc(t('ryLong') + (R.dur ? ` · ${hmDur(R.dur)}` : '') + (R.late ? ` · ${t('ryLate', R.late)}` : ''))}</p></div>`,
      share: [R.long.km + ' km', R.long.title],
    });
  // the milestones reached this year: the biggest first, at most six on the page
  if (R.miles.length)
    P.push({
      k: 'miles',
      html: `<div class="ymiles">${R.miles
        .slice(0, 6)
        .map(
          (m, i) =>
            `<div class="ymile" style="--i:${i}"><span class="yci">${mileIcon(m)}</span><span>${esc(mileText(m)[0])}</span></div>`,
        )
        .join('')}</div>
    <div class="ybig">${n(R.miles.length)}<h2 class="yw" style="--d:.6s">${esc(t('ryMiles'))}</h2></div>`,
      share: [String(R.miles.length), t('ryMiles')],
    });
  P.push({
    k: 'end',
    html: `${R.paths ? '<div class="ymapw"><canvas class="ymap"></canvas></div>' : ''}<div class="yend"><div class="yconf">${Array.from({ length: 26 }, (_, i) => `<i style="--i:${i};--x:${(i * 37) % 100};--r:${(i * 53) % 360}deg"></i>`).join('')}</div></div>
    <div class="ybig"><h2 class="yw yhuge2" style="--d:.15s">${esc(byeText())}</h2><p class="yw" style="--d:.5s">${esc(t('ryBye2', R.y + 1))}</p></div>`,
    share: [String(R.y), byeText()],
  });
  return P;
}
// the reader's name, if they gave one (in the share panel): under the year on the first page, in the goodbye, in the
// title of the shared pictures and video; kept on the phone only
const yrName = () => (S.set.yrName || '').trim().slice(0, 30);
const byeText = () => (yrName() ? t('ryByeN', yrName()) : t('ryBye'));
const PAGE_MS = 5500;
// sound on/off and the change-track button sit in the top bar; Share opens a small panel: the whole recap as a video
// (with or without its music) or this page as a picture. A video being made shows its progress where Share was.
const SPK = on =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/>${on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
const NOTE =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
const yrSound = () => S.set.yrSound !== false;
VIEW.year = () => {
  const P = S.yr.P;
  return `<div class="story${goldOn() ? ' gold' : ''}" id="story"><div class="bars">${P.map(() => '<i><b></b></i>').join('')}</div>
    <div class="top2"><span>Kuck · ${S.yr.R.y}</span><span class="ytools"><button class="ic" data-a="yearTrack" aria-label="${t('yrTrack')}">${NOTE}</button><button class="ic" data-a="yearSound" aria-label="${t('yrSoundT')}" aria-pressed="${yrSound()}">${SPK(yrSound())}</button><button class="ic" data-a="go" data-to="history" aria-label="${t('back')}">${I.x}</button></span><div class="ytname" id="ytname" aria-live="polite"></div></div>
    <div class="ystage" id="ystage"></div>
    <div class="ybtm" id="ybtm">${yearBtm()}</div></div>`;
};
// The video's progress as a little train on a track; at 100 % it stops and the Share button takes its place.
const xtrack = X =>
  `<span class="xtr${X.p < 0.05 ? ' xgo' : ''}${X.arrive ? ' xin' : ''}" data-yrx-p style="--p:${X.p}"><i class="xrail"></i><i class="xfill"></i><span class="xloco">${locoHTML()}</span></span>`;
// the bottom of the story: Share, or the video's progress, or the finished video
function yearBtm() {
  const X = S.yrx?.y === S.yr?.R.y ? S.yrx : null;
  if (X?.state === 'run' || X?.arrive)
    return `<div class="yprog"><span class="grow"><b>${t('vidMaking')}</b> <span data-yrx-t>${Math.round(X.p * 100)}%</span>${xtrack(X)}</span><button class="ic" data-a="yearVideoStop" aria-label="${t('vidStop')}">${I.x}</button></div>`;
  if (X?.state === 'done')
    return `<button class="sh${X.born ? ' born' : ''}" data-a="yearVideoShare">${I.share}${t('vidShare')}</button>`;
  return `<button class="sh" data-a="yearShare">${I.share}${t('yrShare')}</button>`;
}
AFTER.year = () => {
  const st = $('#story');
  let held = 0,
    down = 0;
  // hold to pause (the page, its timer and the music), short tap left or right to step
  st.addEventListener('pointerdown', e => {
    if (e.target.closest('button, .yshare')) return;
    down = performance.now();
    held = setTimeout(() => {
      st.classList.add('paused');
      yearTimer(false);
      music.recapPause(true);
    }, 220);
  });
  st.addEventListener('pointerup', e => {
    if (!down) return;
    clearTimeout(held);
    const long = performance.now() - down > 220;
    down = 0;
    if (st.classList.contains('paused')) {
      if ($('.yshare')) return;
      st.classList.remove('paused');
      music.recapPause(false);
      return yearTimer(true);
    }
    if (!long && !e.target.closest('button, .yshare')) yearGo(S.yr.i + (e.clientX < innerWidth * 0.33 ? -1 : 1), true);
  });
  yearShow(S.yr.i, 1, true);
};
function leaveYear() {
  clearTimeout(S.yr?.tm);
  music.recapPause(false);
  music.stop();
}
// the timer of the page shown: remembers how much of the page is left when paused
function yearTimer(run) {
  clearTimeout(S.yr.tm);
  if (!run) {
    S.yr.left = Math.max(400, S.yr.left - (performance.now() - S.yr.at));
    return;
  }
  S.yr.at = performance.now();
  S.yr.tm = setTimeout(() => yearGo(S.yr.i + 1), S.yr.left);
}
function yearGo(i, jump = false) {
  if (S.screen !== 'year') return;
  if (i < 0) i = 0;
  if (i >= S.yr.P.length) return go('history');
  const d = i >= S.yr.i ? 1 : -1;
  if (i === S.yr.i && d > 0 && $('#ystage .ypage')) return;
  yearShow(i, d, jump);
}
// the music follows the pages: it starts with the story, and starts again at the page the reader jumps to
function yearMusic(i) {
  if (yrSound()) music.recap(S.yr.k, S.yr.P.length, PAGE_MS / 1000, i);
  else music.stop(true);
}
function yearShow(i, d, jump) {
  const stg = $('#ystage');
  if (!stg) return;
  S.yr.i = i;
  const pg = S.yr.P[i];
  if (jump) yearMusic(i);
  const old = stg.querySelector('.ypage:not(.out)');
  if (old) {
    old.classList.add('out', d < 0 ? 'outb' : 'outf');
    setTimeout(() => old.remove(), 450);
  } // the page leaves with a small lift first (anticipation)
  stg.insertAdjacentHTML('beforeend', `<section class="ypage pk-${pg.k}${d < 0 ? ' fromb' : ''}">${pg.html}</section>`);
  const el = stg.lastElementChild;
  $('#story').dataset.k = pg.k;
  app.querySelectorAll('.story .bars i').forEach((b, k) => {
    b.className = k < i ? 'f' : k === i ? 'run' : '';
  });
  app.querySelector('.story .bars i.run b')?.style.setProperty('--ms', PAGE_MS + 'ms');
  if (pg.k === 'end') yearMap(el.querySelector('.ymap'));
  for (const b of el.querySelectorAll('.ynum'))
    setTimeout(() => {
      yCount(b, +b.dataset.n, b.classList.contains('sm') ? 600 : 1400);
      setTimeout(() => b.classList.add('cpop'), b.classList.contains('sm') ? 600 : 1400);
    }, 250);
  S.yr.left = PAGE_MS;
  if (!$('#story').classList.contains('paused')) yearTimer(true);
}
// the trips of the year on the map of History, in the story's colours (white lines, yellow sights, the land light)
const STORY_PAL = {
  bg: 'rgba(0,0,0,0)',
  land: 'rgba(255,255,255,.16)',
  edge: 'rgba(255,255,255,.3)',
  sea: 'rgba(255,255,255,.05)',
  line: '#FFFFFF',
  halo: 'rgba(255,255,255,.28)',
  dot: '#FFD25A',
  ring: '#1D3FAF',
  ink: '#fff',
  mute: '#fff',
};
async function yearMap(c, w = c?.clientWidth, h = c?.clientHeight, scale = devicePixelRatio || 1) {
  if (!c) return;
  const H = S.hist.filter(x => yearOf(x) === S.yr.R.y);
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  await drawTrips(c.getContext('2d'), { x: 0, y: 0, w: c.width, h: c.height }, H, STORY_PAL, scale).catch(() => {});
  return c;
}
const nTracks = () => (goldOn() ? music.recapNames.length : music.RECAP_FREE); // supporters: five more
function trackName() {
  const n = $('#ytname');
  if (!n) return;
  n.innerHTML = `${NOTE}<span>${esc(music.recapNames[S.yr.k])}</span>`;
  n.classList.remove('on');
  void n.offsetWidth;
  n.classList.add('on');
}
// a figure counting up: slow at the start and at the end (ease in and out), written the way the language writes numbers
function yCount(el, to, ms) {
  const t0 = performance.now(),
    f = n => {
      if (!el.isConnected) return;
      const k = Math.min(1, (n - t0) / ms),
        e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      el.textContent = Math.round(to * e).toLocaleString(loc());
      if (k < 1) requestAnimationFrame(f);
    };
  requestAnimationFrame(f);
}
// the page as a picture to share (1080 × 1350, the app's blue)
function yearCanvas(R, pg) {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 1080, 1350);
  gr.addColorStop(0, '#2F5BEA');
  gr.addColorStop(1, '#14287A');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1080, 1350);
  const F = getComputedStyle(document.body).fontFamily,
    wrap = (s, x, y, w, lh) => {
      for (const para of s.split('\n')) {
        let line = '';
        for (const wd of para.split(' ')) {
          const tr = line ? line + ' ' + wd : wd;
          if (g.measureText(tr).width > w && line) {
            g.fillText(line, x, y);
            y += lh;
            line = wd;
          } else line = tr;
        }
        g.fillText(line, x, y);
        y += lh;
      }
      return y;
    };
  const [big, h] = pg.share;
  g.fillStyle = '#fff';
  g.font = `700 44px ${F}`;
  g.fillText(`Kuck · ${R.y}${yrName() ? ' · ' + yrName() : ''}`, 90, 140);
  g.font = `800 260px ${F}`;
  let fs = 260;
  while (g.measureText(big).width > 900 && fs > 90) {
    fs -= 10;
    g.font = `800 ${fs}px ${F}`;
  }
  g.fillText(big, 80, 760);
  g.font = `700 76px ${F}`;
  wrap(h, 90, 880, 900, 86);
  g.globalAlpha = 0.7;
  g.font = `600 36px ${F}`;
  g.fillText('Kuck', 90, 1270);
  return c;
}
Object.assign(ACT, {
  quick(el) {
    const r = S.quick?.[+el.dataset.k];
    if (!r) return;
    S.stops = r.st.map(x => ({ text: x.name, st: x }));
    go('home', false);
    warmUp();
    $('[data-a=plan]')?.classList.add('nudge');
  },
  histYear(el) {
    S.histYear = +el.dataset.y || 0;
    WM.v = null;
    go('history', false);
  },
  mapYear(el) {
    const y = +el.dataset.y,
      on = mapYears();
    if (!y) on.clear();
    else if (on.has(y)) on.delete(y);
    else on.add(y);
    if (on.size === histYears().length) on.clear();
    S.mapYears = [...on];
    WM.v = null;
    go('history', false);
  },
  async yearOpen(el) {
    await fillCC().catch(() => {});
    const R = yearStats(+el.dataset.y); // countries and borders of older trips first, for the milestones page
    S.yr = { R, P: yearPages(R), i: 0, k: Math.floor(Math.random() * nTracks()) };
    go('year');
    if (yrSound()) setTimeout(trackName, 400);
  },
  yearSound() {
    S.set.yrSound = !yrSound();
    saveSet();
    const b = $('[data-a=yearSound]');
    if (b) {
      b.innerHTML = SPK(yrSound());
      b.setAttribute('aria-pressed', yrSound());
    }
    if (yrSound()) {
      yearMusic(S.yr.i);
      trackName();
    } else music.stop();
  },
  yearTrack() {
    S.yr.k = (S.yr.k + 1) % nTracks();
    if (!yrSound()) {
      S.set.yrSound = true;
      saveSet();
      const b = $('[data-a=yearSound]');
      if (b) b.innerHTML = SPK(true);
    }
    yearMusic(S.yr.i);
    trackName();
  },
  // Share: the story waits (page, timer, music) while the panel is open
  yearShare() {
    const st = $('#story');
    st.classList.add('paused');
    yearTimer(false);
    music.recapPause(true);
    st.insertAdjacentHTML(
      'beforeend',
      `<div class="yshare"><div class="ysh-card"><b>${t('yrShareT')}</b>
      <button class="sh" data-a="yearVideo">${I.play}${t('vidMake')}</button>
      <label class="ysh-opt"><span><b>${t('vidMusic')}</b><small>${NOTE}${esc(music.recapNames[S.yr.k])}</small></span><input type="checkbox" id="vidmus" ${S.set.vidMusic !== false ? 'checked' : ''}></label>
      <label class="ysh-name"><span>${t('yrNameL')}</span><input id="yrname" maxlength="30" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" placeholder="${t('yrNameP')}" value="${esc(yrName())}"></label>
      <p class="ysh-note">${t('vidNote')}</p>
      <button class="pill line" data-a="yearPic">${t('vidPic')}</button><button class="link center" data-a="yearShareClose">${t('vidCancel')}</button></div></div>`,
    );
  },
  yearName(v) {
    v = v.trim().slice(0, 30);
    if (v === yrName()) return;
    S.set.yrName = v;
    saveSet();
    const i = S.yr.i;
    S.yr.P = yearPages(S.yr.R);
    if ($('#ystage')) yearShow(i, 1, false);
  }, // the pages again, with or without it
  yearShareClose() {
    const inp = $('#yrname');
    if (inp) ACT.yearName(inp.value);
    $('.yshare')?.remove();
    const st = $('#story');
    st?.classList.remove('paused');
    music.recapPause(false);
    yearTimer(true);
  },
  yearPic(el) {
    const pg = S.yr.P[S.yr.i];
    sharePng(
      el,
      yearCanvas(S.yr.R, pg),
      `kuck-${S.yr.R.y}.png`,
      `Kuck · ${S.yr.R.y}${yrName() ? ' · ' + yrName() : ''}`,
      pg.share.join(' · '),
    ).finally(() => ACT.yearShareClose());
  },
  yearVideo() {
    const inp = $('#yrname');
    if (inp) ACT.yearName(inp.value);
    const mus = $('#vidmus')?.checked !== false;
    S.set.vidMusic = mus;
    saveSet();
    ACT.yearShareClose();
    yearExport(mus);
  },
  yearVideoStop() {
    if (S.yrx?.state === 'run') S.yrx.stop = true;
  },
  yearVideoShare(el) {
    shareVideo(el);
  },
});
// ---------- the recap's notification ----------
// On 1 December at 10:00, if notifications are allowed and the year has two trips. Planned again at every start and
// after each trip.
const RECAP_NOTE = 22;
function recapNoteAt(now = new Date()) {
  const y = now.getFullYear(),
    at = new Date(y, 11, 1, 10, 0);
  return now < at && S.hist.filter(h => yearOf(h) === y).length >= 2 ? at : null;
}
async function planRecapNote() {
  const LN = LNs(),
    now = new Date();
  if (!LN || now >= new Date(now.getFullYear(), 11, 1, 10, 0)) return;
  try {
    await LN.cancel({ notifications: [{ id: RECAP_NOTE }] });
    const at = recapNoteAt(now);
    if (!at || S.set.notes === false) return;
    if ((await LN.checkPermissions())?.display !== 'granted') return;
    await LN.schedule({
      notifications: [
        {
          id: RECAP_NOTE,
          title: t('recapNoteT', at.getFullYear()),
          body: t('recapNoteB'),
          schedule: { at, allowWhileIdle: true },
          extra: { recap: at.getFullYear() },
        },
      ],
    });
  } catch {
    /* no notifications on this phone */
  }
}
// tapped: History with that year, and its story opened
function openRecap(y) {
  S.histTab = 'trips';
  S.histYear = histYears().length > 1 ? y : 0;
  go('history');
  if (recapYear() === y) setTimeout(() => ACT.yearOpen({ dataset: { y } }), 350);
}
Object.assign(globalThis.__kuck, {
  saveHist: () => store.put('kv', 'hist', S.hist),
  savePlan: p => savePlan(p),
  stampNew: h => stampNew(h),
  enriching,
  quizFor: (m, n) => quizFor(m, n),
  planRecapNote,
  recapNoteAt,
  openRecap,
  act: (k, el) => ACT[k](el),
  ticket: () => drawTicket(ticketData(S.sum)).toDataURL('image/png'),
  iconSvg: (k, n) => iconSVG(k, n),
  views: () => Object.keys(VIEW),
  toggleOff: x => toggleOff(x),
  tv: (k, ...a) => tv(k, ...a),
  trainNow: (tr, i) => trainNow(tr, i),
  secsTo: x => secsTo(rideView(), x),
  back: () => back(),
  season: ms => ms.map(m => seasonIcon(new Date(2026, m, 5))).join(),
  passport: () => drawPassport(passportData()).toDataURL('image/png'),
  postcard: photo => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 600;
    const g = c.getContext('2d');
    const sk = g.createLinearGradient(0, 0, 0, 600);
    sk.addColorStop(0, '#7FB6E6');
    sk.addColorStop(1, '#D8ECF7');
    g.fillStyle = sk;
    g.fillRect(0, 0, 900, 600);
    g.fillStyle = '#4C7A3A';
    g.beginPath();
    g.moveTo(0, 600);
    g.lineTo(0, 380);
    g.quadraticCurveTo(300, 250, 520, 360);
    g.quadraticCurveTo(720, 450, 900, 330);
    g.lineTo(900, 600);
    g.fill();
    g.fillStyle = '#C9B79A';
    g.fillRect(360, 210, 170, 170);
    g.fillStyle = '#8C3B2A';
    g.beginPath();
    g.moveTo(340, 215);
    g.lineTo(445, 120);
    g.lineTo(550, 215);
    g.fill();
    g.fillRect(470, 150, 40, 70);
    return drawPostcard({
      name: 'Burg Eltz',
      img: photo ? c : null,
      credit: photo ? 'Test picture (drawn) · CC0' : '',
      hello: t('pcHello'),
      brand: 'Kuck',
      value: '1 ★',
      date: '21.11.26',
      msg: [t('pcLine1'), 'Koblenz Hbf → Luxembourg', '21 November 2026 · 09:12', '', '— Kuck'],
    }).toDataURL('image/png');
  },
  chimeWav: async k => {
    const b = await music.chimeRender(k);
    return Array.from(b.getChannelData(0));
  },
  icons: () => ICONS,
  icon: k => iconSVG(k, 128),
  theme: () => applyTheme(),
  accent: () => applyAccent(),
  frame: (g, t) => {
    const R = S.yr.R,
      P = pageTexts(R, S.yr.P);
    drawFrame(g, R, P, t, {});
  },
  lang: l => {
    S.set.lang = l;
    setLang(l);
  },
  tripLine: a => tripLine(a),
  supCount: sim => supCount({ sim }),
  lmap: () => ({
    pts: LM.v ? linePts() : null,
    sel: S.lineSel ?? null,
    prog: LM.prog,
    moving: !!LM.moving,
    s: LM.v?.s,
    shown: [...lineShown()],
  }),
  cdText: (a, b) => cdText(a, b),
  pop: (m, a, ic) => popup(m, a, ic),
  ask2: (m, y, f, n, ic) => ask(m, y, f, n, ic),
  yrxTick: () => yrxTick(),
  yrxRedraw: () => yrxRedraw(),
  yrxDone: X => yrxDone(X),
  memGet,
  memPut,
  memClear,
  quotaText,
  bstore,
  planOf: id => planOf(id),
  ticketHTML: m => ticketHTML(m),
  kv: { get: k => store.get('kv', k), put: (k, v) => store.put('kv', k, v) },
  memCount: () => memCount(),
  go: (s, p) => go(s, p),
}); // for the tests
