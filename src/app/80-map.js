// Kuck · map · The map and the best departure for views.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- the map ----------
// Drawn on the phone from the stored track, so it works offline: the line (ridden part in blue), the stops, the
// sights as dots you can tap, and where you are. "Ahead" shows from 2 km behind to 20 km ahead; north is up.
function drawMap() {
  const R = S.ride,
    L = R ? R.legs[R.i] : S.plan.legs[S.legI],
    V = R ? rideView() : null,
    r = L.route,
    land = innerWidth > innerHeight, // a turned phone gets a wide map
    W = land ? 640 : 360,
    H = land ? 300 : 470;
  const mode = V ? S.mapMode || 'ahead' : 'all',
    s = V ? V.s : -1;
  // "Ahead": 2 km behind to 20 km ahead, but always far enough to show the next two sights (a quiet stretch showed
  // only the line, with no dot to come)
  const nx = V ? L.sights.filter(x => x.s0 > s && !isOff(L, x)).slice(0, 2) : [];
  const sa = mode === 'ahead' ? Math.max(0, s - 2000) : 0,
    sb = mode === 'ahead' ? Math.min(r.len, Math.max(s + 20000, (nx.at(-1)?.s1 ?? 0) + 1500)) : r.len;
  const i0 = Math.floor(sa / r.step),
    i1 = Math.min(r.n - 1, Math.ceil(sb / r.step)),
    k = Math.max(1, Math.ceil((i1 - i0) / 300)),
    pts = [];
  for (let i = i0; i <= i1; i += k) pts.push([r.lat[i], r.lon[i], i * r.step]);
  if (pts.at(-1)[2] < i1 * r.step) pts.push([r.lat[i1], r.lon[i1], i1 * r.step]);
  const sights = L.sights.map((x, i) => ({ x, i })).filter(o => o.x.lat != null && o.x.s1 >= sa && o.x.s0 <= sb);
  for (const o of sights) {
    if (o.x.kind === 'point') {
      o.ll = [o.x.lat, o.x.lon];
      continue;
    }
    const j = Math.min(r.n - 1, Math.max(0, Math.round((Math.max(o.x.s0, sa) + Math.min(o.x.s1, sb)) / 2 / r.step)));
    o.ll = [r.lat[j], r.lon[j]];
  }
  const P = project([...pts, ...sights.map(o => o.ll)], W, H, 40),
    d = a => a.map((p, j) => (j ? 'L' : 'M') + P(p[0], p[1]).join(' ')).join('');
  const at = q => {
    const j = Math.min(r.n - 1, Math.max(0, Math.round(q / r.step)));
    return P(r.lat[j], r.lon[j]);
  };
  // labels: right of the dot, else left, above, below; never over the line, a dot or another label
  const line = pts.map(p => P(p[0], p[1]).map(Number)),
    used = sights.map(o => {
      const [x, y] = P(...o.ll).map(Number);
      return [x - 7, y - 7, x + 7, y + 7];
    });
  let loose = false;
  const free = (x0, y, w) => {
    const b = [x0, y - 10, x0 + w, y + 3];
    if (
      b[0] < 2 ||
      b[2] > W - 2 ||
      b[1] < 2 ||
      b[3] > H - 2 ||
      used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]) ||
      (!loose && line.some(([x, yy]) => x > b[0] - 3 && x < b[2] + 3 && yy > b[1] - 3 && yy < b[3] + 3))
    )
      return false;
    used.push(b);
    return true;
  };
  const text = (px, py, name, cls) => {
    const out = text1(px, py, name, cls);
    if (out || cls !== 'sg') return out;
    loose = true;
    const o2 = text1(px, py, name, cls);
    loose = false;
    return o2;
  };
  const text1 = (px, py, name, cls) => {
    const w = name.length * 6.1 + 4,
      x = +px,
      y = +py,
      T = (tx, ty, an) =>
        `<text class="${cls}" x="${tx}" y="${ty}"${an ? ` text-anchor="${an}"` : ''}>${esc(name)}</text>`;
    return free(x + 10, y + 4, w)
      ? T(x + 10, y + 4)
      : free(x - 10 - w, y + 4, w)
        ? T(x - 10, y + 4, 'end')
        : (c => (free(c, y - 11, w) ? T(c + 2, y - 11) : free(c, y + 19, w) ? T(c + 2, y + 19) : ''))(
            Math.max(3, Math.min(W - 3 - w, x - w / 2)),
          );
  };
  const stops = L.stops.filter(p => nm(p) && p.s >= sa && p.s <= sb),
    ends = new Set([stops[0], stops.at(-1), ...changes(L).map(c => L.stops.find(q => q.name === c.name))]);
  let lab = '';
  if (V) {
    const [x, y] = at(s);
    used.push([x - 12, y - 12, +x + 12, +y + 12]);
  }
  for (const p of [...stops].sort((a, b) => ends.has(b) - ends.has(a))) {
    const [x, y] = at(p.s);
    lab += text(x, y, nm(p), 'st');
  }
  for (const o of [...sights].sort((a, b) => isMust(b.x) - isMust(a.x) || b.x.score - a.x.score).slice(0, 14)) {
    const [x, y] = P(...o.ll);
    if (label(o.x)) lab += text(x, y, (isMust(o.x) ? '★ ' : '') + label(o.x), 'sg');
  }
  const cls = x =>
    isOff(L, x) ? 'far' : R?.seen.has(x.id) ? 'seen' : V && x.s1 < s ? 'past' : V && !heard(x) ? 'far' : 'todo';
  sheetEl.classList.remove('small');
  sheetEl.innerHTML = `<div class="body sheet-in mapv"><header class="top"><button class="link" data-a="closeSheet">${I.back}${t('map')}</button></header>
    ${V ? `${segOpen('mapm', 2, mode === 'ahead' ? 0 : 1).replace('class="seg"', 'class="seg sm"')}<button class="${mode === 'ahead' ? 'on' : ''}" data-a="mapMode" data-v="ahead">${t('mapAhead')}</button><button class="${mode === 'all' ? 'on' : ''}" data-a="mapMode" data-v="all">${t('mapAll')}</button></div>` : ''}
    <svg id="mapsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('map')}">
      <path class="ln" d="${d(pts)}"/>${V && s > sa ? `<path class="ln done" d="${d([...pts.filter(p => p[2] < s), (j => [r.lat[j], r.lon[j], s])(Math.min(r.n - 1, Math.round(s / r.step)))])}"/>` : ''}
      ${stops
        .map(p => {
          const [x, y] = at(p.s);
          return `<circle class="stp${ends.has(p) ? ' end' : ''}" cx="${x}" cy="${y}" r="${ends.has(p) ? 5 : 3.2}"/>`;
        })
        .join('')}
      ${sights
        .map(o => {
          const [x, y] = P(...o.ll);
          return `<g data-a="mapSight" data-i="${o.i}" role="button" aria-label="${esc(label(o.x))}"><circle cx="${x}" cy="${y}" r="17" fill="transparent"/><circle class="sd ${cls(o.x)}" cx="${x}" cy="${y}" r="${sights.length > 14 ? 4.5 : 6}"/></g>`;
        })
        .join('')}
      ${lab}${V ? (([x, y]) => `<g id="mappos" transform="translate(${x} ${y})"><circle class="halo" r="13"/><circle class="me" r="6.5"/></g>`)(at(s)) : ''}
    </svg>
    <div class="legend mapleg"><span><i class="dot blue-bg"></i>${t('seenW')}</span><span><i class="dot black-bg"></i>${t('mapTodo')}</span>${V && R.win ? `<span><i class="dot ring"></i>${t('farSide')}</span>` : ''}</div><small class="mapattr">Transitous · © OpenStreetMap contributors · Wikidata</small></div>`;
  sheetEl.hidden = false;
  S.mapOn = { s, mode };
}
// while the map is open during a ride: redraw when the train has moved 150 m (or left the "ahead" frame)
function mapTick(V) {
  if (!S.mapOn || sheetEl.hidden || !$('#mapsvg')) {
    S.mapOn = null;
    return;
  }
  if (V && Math.abs(V.s - S.mapOn.s) > 150) drawMap();
}

// ---------- best departure for views ----------
// How many of the leg's sights each listed connection passes in daylight.
function daylight(L) {
  if (!S.set.dark || !L.trains?.length || !L.sights.length) return null;
  const xs = L.sights.filter(x => x.lat != null && !isOff(L, x)),
    n = xs.length,
    cur = L.ti ?? 0;
  const lit = L.trains.map((tr, i) => {
    const a = Date.parse(tr.dep),
      b = Date.parse(tr.arr);
    return xs.filter(x => !isDark(x, new Date(i === cur ? timeAt(L, x.s0) : a + ((b - a) * x.s0) / L.route.len)))
      .length;
  });
  const max = Math.max(...lit),
    min = Math.min(...lit);
  return max === min ? null : { lit, n, best: lit.indexOf(max), cur: cur >= 0 ? lit[cur] : null };
}
