// Kuck · summary train · The end-of-ride animation: the route draws itself, then the photos arrive as wagons of a train or windows of a bus.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// The end of the whole ride: the route draws itself from start to destination (2.4 s), the sights you saw light up as
// the line passes them, the destination pops and pulses three times, then "Arrived · <place>". With reduced motion
// everything is simply there.
// the burst at the destination: 34 sparks in the app's colours, each on its own angle, distance and size
function burst() {
  const col = ['var(--blue)', 'var(--blue)', '#FFC46B', 'var(--ink)', '#9CC0FF'];
  return Array.from({ length: 34 }, (_, i) => {
    const a = (i / 34) * 2 * Math.PI + (i % 3) * 0.13,
      r = 44 + ((i * 37) % 46),
      x = (Math.cos(a) * r).toFixed(1),
      y = (Math.sin(a) * r).toFixed(1);
    return i % 2
      ? `<circle r="${2.6 + (i % 3)}" fill="${col[i % 5]}" style="--x:${x}px;--y:${y}px;animation-delay:${2.62 + (i % 4) * 0.025}s"/>`
      : `<rect x="-1.6" y="-6" width="3.2" height="12" rx="1.6" fill="${col[i % 5]}" style="--x:${x}px;--y:${y}px;--r:${(a * 57.3 + 90).toFixed(0)}deg;animation-delay:${2.6 + (i % 4) * 0.03}s"/>`;
  }).join('');
}
// the seen sights' photos are the wagons of a train; a locomotive pulls them in (alone if there are no photos)
const LOCO = `<div class="loco"><span class="puff"></span><span class="puff"></span><span class="puff"></span><svg viewBox="0 0 176 166" aria-hidden="true">
  <path d="M3 152 L19 126 L19 152 Z" class="lk"/><rect x="18" y="122" width="152" height="10" rx="2" class="lk"/>
  <rect x="38" y="40" width="14" height="34" class="lk"/><rect x="33" y="33" width="24" height="9" rx="2" class="lk"/>
  <rect x="22" y="72" width="100" height="50" rx="9" class="lb"/><path d="M68 73 a13 13 0 0 1 26 0 Z" class="lb"/>
  <rect x="17" y="70" width="14" height="54" rx="4" class="lk"/><circle cx="13" cy="86" r="4.5" fill="#FFD25A"/>
  <rect x="58" y="72" width="3" height="50" class="lk" opacity=".3"/><rect x="98" y="72" width="3" height="50" class="lk" opacity=".3"/>
  <rect x="116" y="36" width="56" height="88" rx="4" class="lb"/><rect x="110" y="29" width="66" height="9" rx="3" class="lk"/><rect x="128" y="49" width="30" height="26" rx="3" class="lw"/>
  ${[
    [34, 152, 12],
    [76, 146, 18],
    [120, 146, 18],
    [156, 152, 12],
  ]
    .map(
      ([x, y, r]) =>
        `<g class="wh${r}"><circle cx="${x}" cy="${y}" r="${r - 2}" class="lwh"/><path d="M${x - r + 3} ${y}H${x + r - 3}M${x} ${y - r + 3}V${y + r - 3}" class="lsp"/><circle cx="${x}" cy="${y}" r="3" class="lk"/></g>`,
    )
    .join('')}
  <rect x="76" y="143" width="44" height="5" rx="2.5" class="lk rod"/></svg><span class="steam"></span><span class="steam s2"></span></div>`;
// The supporters' trains (same 176 × 166 grid as the steam locomotive, nose to the left, wheels in <g class="whNN">
// groups so they turn like the steam engine's): a modern electric unit, a high-speed train, a night sleeper.
const TWH = list =>
  list
    .map(
      ([x, y, r]) =>
        `<g class="wh${r}"><circle cx="${x}" cy="${y}" r="${r - 2}" class="lwh"/><path d="M${x - r + 3} ${y}H${x + r - 3}M${x} ${y - r + 3}V${y + r - 3}" class="lsp"/><circle cx="${x}" cy="${y}" r="3" class="lk"/></g>`,
    )
    .join('');
const TRAIN_WHEELS = {
  steam: [
    [34, 152, 12],
    [76, 146, 18],
    [120, 146, 18],
    [156, 152, 12],
  ],
  electric: [
    [36, 152, 12],
    [62, 152, 12],
    [128, 152, 12],
    [154, 152, 12],
  ],
  fast: [
    [44, 153, 11],
    [68, 153, 11],
    [134, 153, 11],
    [158, 153, 11],
  ],
  sleeper: [
    [36, 152, 12],
    [62, 152, 12],
    [128, 152, 12],
    [154, 152, 12],
  ],
};
const TRAIN_BODY = {
  electric: `<path d="M88 34 L102 22 L118 34 M102 22 L86 22" class="lsp" style="stroke-width:3;fill:none"/><rect x="84" y="32" width="38" height="6" rx="2" class="lk"/>
    <path d="M10 140 L10 104 Q12 62 52 46 L172 46 L172 140 Z" class="lb"/><path d="M14 98 Q18 68 50 56 L50 98 Z" class="lw"/>
    ${[0, 1, 2, 3].map(i => `<rect x="${62 + i * 27}" y="62" width="20" height="30" rx="4" class="lw"/>`).join('')}<rect x="10" y="108" width="162" height="6" class="lk" opacity=".85"/>
    <rect x="10" y="136" width="162" height="8" rx="2" class="lk"/><circle cx="16" cy="124" r="4" fill="#FFD25A"/>`,
  fast: `<path d="M2 140 Q8 112 44 84 Q76 58 118 54 L176 54 L176 140 Z" class="lb"/><path d="M40 88 Q62 70 92 64 L96 80 Q66 84 46 96 Z" class="lw"/>
    ${[0, 1, 2].map(i => `<rect x="${108 + i * 22}" y="68" width="16" height="22" rx="4" class="lw"/>`).join('')}<path d="M8 124 Q40 108 176 108 L176 116 Q44 116 10 132 Z" class="lk" opacity=".9"/>
    <rect x="22" y="137" width="154" height="8" rx="2" class="lk"/><circle cx="14" cy="128" r="3.5" fill="#FFD25A"/>`,
  sleeper: `<path d="M10 140 L10 96 Q12 60 48 50 L172 50 L172 140 Z" style="fill:#2B3A78"/><path d="M16 94 Q20 68 46 60 L46 94 Z" style="fill:#9FB4FF;opacity:.55"/>
    ${[0, 1, 2, 3].map(i => `<rect x="${58 + i * 28}" y="64" width="20" height="24" rx="3" style="fill:#FFD879"/><rect x="${58 + i * 28}" y="64" width="20" height="8" rx="3" style="fill:#FFF2C4"/>`).join('')}
    <rect x="10" y="100" width="162" height="4" class="lk" opacity=".7"/><path d="M150 30 a9 9 0 1 0 9 12 a7 7 0 1 1 -9 -12z" style="fill:#FFE9A8"/>
    <rect x="10" y="136" width="162" height="8" rx="2" class="lk"/><circle cx="16" cy="122" r="4" fill="#FFD25A"/>`,
};
const trainKind = () => (typeof isSup === 'function' && isSup() && TRAIN_BODY[S.set.train] ? S.set.train : 'steam');
// the locomotive to show: the steam engine, or the supporter's train (no smoke for electric ones)
function locoHTML(k = trainKind()) {
  if (k === 'steam') return LOCO;
  return `<div class="loco tk-${k}"><svg viewBox="0 0 176 166" aria-hidden="true">${TRAIN_BODY[k]}${TWH(TRAIN_WHEELS[k])}</svg></div>`;
}
// goods wagons for the endless train when there are no photos: coach, box car, tank, logs, hopper, containers
const WCOL = ['var(--blue)', '#C0453A', '#3E8E5E', '#C9962E', '#6B6F78', '#7A5CC0'];
function wagonSVG(kind, c, c2) {
  const wh = [22, 40, 94, 112]
    .map(
      x =>
        `<g class="wh7"><circle cx="${x}" cy="158" r="6.5" class="lwh" style="stroke-width:3"/><path d="M${x - 5} 158H${x + 5}" class="lsp" style="stroke-width:2"/></g>`,
    )
    .join('');
  const frame = '<rect x="2" y="138" width="130" height="9" rx="2" class="lk"/>',
    F = `style="fill:${c}"`;
  const body = {
    coach: `<rect x="2" y="44" width="130" height="96" rx="10" ${F}/><rect x="6" y="37" width="122" height="10" rx="5" class="lk"/>${[0, 1, 2, 3].map(i => `<rect x="${12 + i * 29}" y="58" width="22" height="28" rx="3" class="lw"/>`).join('')}<rect x="2" y="104" width="130" height="4" class="lw" opacity=".45"/>`,
    box: `<rect x="4" y="50" width="126" height="90" rx="3" ${F}/>${[18, 32, 100, 114].map(x => `<rect x="${x}" y="52" width="2" height="86" class="lk" opacity=".2"/>`).join('')}<rect x="46" y="56" width="42" height="78" rx="2" class="lk" opacity=".22"/><path d="M48 58L86 132M86 58L48 132" class="lsp" style="stroke-width:2;opacity:.4"/>`,
    tank:
      `<rect x="20" y="118" width="14" height="22" class="lk"/><rect x="100" y="118" width="14" height="22" class="lk"/><rect x="6" y="70" width="122" height="54" rx="16" ${F}/><rect x="6" y="94" width="122" height="4" class="lk" opacity=".18"/>` +
      `<path d="M14 70V58M120 70V58M14 59H120" class="lsp" style="stroke-width:2.5;fill:none"/><rect x="58" y="62" width="18" height="9" rx="2" ${F}/><path d="M63 72V138M71 72V138M63 84H71M63 96H71M63 108H71M63 120H71M63 132H71" class="lsp" style="stroke-width:2;fill:none"/>`,
    logs: `<rect x="6" y="74" width="5" height="64" class="lk"/><rect x="123" y="74" width="5" height="64" class="lk"/>${[
      [84, '#8B5A2B'],
      [99, '#9C6B3A'],
      [114, '#7A4E24'],
      [70, '#A0703F'],
    ]
      .map(
        ([y, col], i) =>
          `<rect x="${i === 3 ? 30 : 12}" y="${y}" width="${i === 3 ? 74 : 110}" height="15" rx="7.5" style="fill:${col}"/>`,
      )
      .join('')}`,
    hopper: `<path d="M4 52H130L116 134H18Z" ${F}/>${[30, 52, 74, 96].map(x => `<rect x="${x + 4}" y="54" width="2" height="78" class="lk" opacity=".2"/>`).join('')}<rect x="4" y="52" width="126" height="6" class="lk" opacity=".25"/>`,
    box2: `<rect x="3" y="66" width="62" height="72" rx="2" ${F}/><rect x="69" y="58" width="62" height="80" rx="2" style="fill:${c2}"/>${[12, 24, 36, 48, 78, 90, 102, 114].map(x => `<rect x="${x}" y="${x < 66 ? 68 : 60}" width="2" height="${x < 66 ? 68 : 76}" class="lk" opacity=".18"/>`).join('')}`,
  }[kind];
  return `<div class="wg wgs"><svg viewBox="0 0 134 166" aria-hidden="true">${body}${frame}${wh}</svg></div>`;
}
const WKINDS = ['coach', 'box', 'tank', 'logs', 'hopper', 'box2'];
// the bus: a cab with the destination sign and the door, one window per photo, the rear with the exhaust. More than four
// photos make it an articulated bus, with a bellows after the fourth window. Wheels sit apart, so the body can tip and kneel.
function busHTML(m) {
  const ph = (m.photos || []).slice(0, 8);
  if (!ph.length) return '<div class="artrain bus"><div class="artr"></div></div>';
  const seg = p =>
      `<figure class="wg bw"><div class="wgb"><img data-img="${esc(p.img)}" alt=""><figcaption>${esc(p.name)}</figcaption></div></figure>`,
    joint = ph.length > 4 ? 4 : -1;
  const parts2 = ph.map((p, i) => (i === joint ? '<div class="bjoint"></div>' : '') + seg(p)).join(''),
    W = 124 + ph.length * 140 + (joint > 0 ? 26 : 0) + 34;
  const axles = [74, ...(joint > 0 ? [124 + joint * 140 - 52] : []), W - 34 - 78];
  return `<div class="artrain bus"><div class="artr"><div class="bbody"><div class="bfront"><div class="bsign"><span>${esc(m.arrived || '')}</span></div><i class="bwin"></i><i class="bdoor"><b></b><b></b></i><i class="blamp"></i><i class="bind"></i></div>${parts2}<div class="brear"><span class="puff"></span><span class="puff"></span><span class="puff"></span><i class="bind"></i></div>${axles.map(x => `<i class="barch" style="left:${x}px"></i>`).join('')}<span class="steam"></span><span class="steam s2"></span></div>
    <div class="bwheels">${axles.map(x => `<b class="bwh" style="left:${x}px"></b>`).join('')}</div></div></div>`;
}
// the endless parade when there are no photos: coaches, double-deckers and regional buses, with a gap between them
const BKINDS = ['coach', 'dd', 'regio'];
function busSVG(kind, c) {
  const F = `style="fill:${c}"`,
    glass = 'style="fill:#1B2230"',
    wh = [70, 236]
      .map(
        x =>
          `<circle cx="${x}" cy="176" r="25" style="fill:#1B2230" opacity=".9"/><g class="wh18"><circle cx="${x}" cy="180" r="17" class="lwh"/><path d="M${x - 14} 180H${x + 14}M${x} 166V194" class="lsp"/><circle cx="${x}" cy="180" r="4" class="lk"/></g>`,
      )
      .join('');
  const body = {
    coach: `<path d="M30 34H286a10 10 0 0 1 10 10V170H6V70Q6 34 30 34Z" ${F}/><rect x="10" y="44" width="46" height="84" rx="10" ${glass}/><rect x="16" y="38" width="36" height="7" rx="2" style="fill:#FFB020"/><rect x="62" y="50" width="28" height="116" rx="3" ${glass}/><rect x="96" y="50" width="194" height="58" rx="6" ${glass}/>${[140, 184, 228].map(x => `<rect x="${x}" y="50" width="4" height="58" ${F}/>`).join('')}<rect x="6" y="130" width="290" height="6" class="lw" opacity=".55"/><circle cx="14" cy="152" r="5" style="fill:#FFE9A8"/>`,
    dd: `<path d="M26 6H286a10 10 0 0 1 10 10V170H6V30Q6 6 26 6Z" ${F}/><rect x="10" y="16" width="70" height="46" rx="10" ${glass}/><rect x="88" y="18" width="202" height="42" rx="6" ${glass}/><rect x="10" y="76" width="46" height="56" rx="8" ${glass}/><rect x="62" y="76" width="28" height="90" rx="3" ${glass}/><rect x="96" y="80" width="194" height="44" rx="6" ${glass}/>${[146, 196, 246].map(x => `<rect x="${x}" y="18" width="4" height="106" ${F}/>`).join('')}<rect x="6" y="66" width="290" height="5" class="lw" opacity=".5"/><circle cx="14" cy="152" r="5" style="fill:#FFE9A8"/>`,
    regio: `<path d="M22 40H286a10 10 0 0 1 10 10V170H6V56Q6 40 22 40Z" ${F}/><rect x="10" y="50" width="40" height="88" rx="8" ${glass}/><rect x="56" y="52" width="30" height="114" rx="3" ${glass}/><rect x="140" y="52" width="34" height="114" rx="3" ${glass}/><rect x="92" y="54" width="42" height="64" rx="5" ${glass}/><rect x="180" y="54" width="110" height="64" rx="5" ${glass}/><rect x="232" y="54" width="4" height="64" ${F}/><rect x="14" y="44" width="32" height="6" rx="2" style="fill:#FFB020"/><circle cx="14" cy="154" r="5" style="fill:#FFE9A8"/>`,
  }[kind];
  return `<div class="wg wgs bsv"><svg viewBox="0 0 300 200" aria-hidden="true">${body}${wh}</svg></div>`;
}
// the bus stops: the nose dips and comes back, the body kneels with a hiss, then the door folds open
function busStop(box, tr) {
  const b = tr.querySelector('.bbody');
  if (!b) return;
  box.classList.remove('hiss');
  void box.offsetWidth;
  box.classList.add('hiss');
  setTimeout(() => box.classList.remove('hiss'), 1000);
  b.animate(
    [
      { transform: 'none' },
      { transform: 'rotate(-1.3deg)', offset: 0.28 },
      { transform: 'rotate(.45deg) translateY(2px)', offset: 0.55 },
      { transform: 'translateY(7px) scaleY(.985)', offset: 0.82 },
      { transform: 'translateY(6px)' },
    ],
    { duration: 760, easing: 'ease-out', fill: 'forwards' },
  );
  setTimeout(() => b.querySelector('.bfront')?.classList.add('open'), 300);
}
// The photos arrive as wagons of a train that brakes in from the right; without photos an endless goods train rolls
// through.
function wheeler(box) {
  let W = null;
  const f = x => {
    W ||= [...box.querySelectorAll('.bgy b, .bwh, .artr g[class^="wh"], .rod')];
    for (const el of W) {
      if (el.classList.contains('rod')) {
        const a = (x * 3.18 * Math.PI) / 180;
        el.style.transform = `translate(${(5 * Math.cos(a)).toFixed(2)}px,${(5 * Math.sin(a)).toFixed(2)}px)`;
      } else el.style.setProperty('--p', x.toFixed(1));
    }
  };
  f.reset = () => {
    W = null;
  };
  return f;
}
// the stop: the wagons run on into their buffers one after the other and spring back; steam escapes at the cylinders
function bump(box, tr) {
  if (box.classList.contains('bus')) return busStop(box, tr);
  box.classList.remove('hiss');
  void box.offsetWidth;
  box.classList.add('hiss');
  setTimeout(() => box.classList.remove('hiss'), 1000);
  [...tr.children].forEach(
    (w, i) =>
      i &&
      w.animate(
        [
          { transform: 'none' },
          { transform: `translateX(${-Math.min(i, 5) * 1.7}px)`, offset: 0.35 },
          { transform: `translateX(${Math.min(i, 5) * 0.6}px)`, offset: 0.7 },
          { transform: 'none' },
        ],
        { duration: 560, delay: Math.min(i, 12) * 35, easing: 'ease-out' },
      ),
  );
}
function trainIn(box) {
  if (!box) return;
  const tr = box.firstElementChild,
    wheel = wheeler(box),
    still = matchMedia('(prefers-reduced-motion: reduce)').matches || !tr.animate;
  if (!tr.querySelector('.wg')) return still ? null : endless(box, tr, wheel);
  {
    const sg = box.querySelector('.bsign'),
      sp = sg?.firstElementChild,
      ov = sp ? sp.scrollWidth - sg.clientWidth + 12 : 0;
    if (ov > 4) {
      sg.classList.add('long');
      sg.style.setProperty('--ov', -ov + 'px');
      sg.style.setProperty('--d', (2.4 + ov / 28).toFixed(1) + 's');
    }
  } // a long name: the start, a pause, slide to the end, a pause, back
  box.addEventListener('scroll', () => wheel(-box.scrollLeft), { passive: true });
  const end = box.classList.contains('bus') ? 0 : Math.max(0, box.scrollWidth - box.clientWidth),
    from = box.clientWidth; // the bus stops with its front (door, sign) on screen
  if (still) {
    box.scrollLeft = end;
    return deliver(box, tr, true);
  }
  const a = tr.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${-end}px)` }], {
    duration: Math.min(10000, 1600 + (from + end) / 0.38),
    delay: 3900,
    easing: 'cubic-bezier(.2,.2,.45,1)',
    fill: 'backwards',
  });
  let last = from,
    lt = 0,
    vs = 0,
    done = false,
    brake = null;
  const now = () => new DOMMatrixReadOnly(getComputedStyle(tr).transform).m41;
  const loop = ts => {
    if (done || !box.isConnected) return;
    const x = now();
    if (lt) vs = (x - last) / Math.max(1, ts - lt);
    wheel(x);
    box.classList.toggle('moving', Math.abs(vs) > 0.025 && ts > 0);
    last = x;
    lt = ts;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const settle = x => {
    done = true;
    box.classList.remove('moving');
    tr.style.transform = '';
    box.scrollLeft = Math.max(0, -x);
    wheel(-box.scrollLeft);
  };
  a.onfinish = () => {
    if (brake) return;
    a.cancel();
    settle(-end);
    bump(box, tr);
    setTimeout(() => deliver(box, tr), box.classList.contains('bus') ? 950 : 520);
  }; // the bus opens its door first
  // tapped while rolling: it brakes hard (evenly, from its speed of the moment, to the nearest place it can stop) and unloads at once
  const tap = () => {
    if (done || brake || a.currentTime < 3900) return;
    const x = now(),
      v = vs,
      T = Math.min(900, Math.max(350, Math.abs(v) / 0.0012)),
      to = Math.max(-end, Math.min(0, x + (v * T) / 2));
    a.cancel();
    box.classList.add('hiss');
    brake = tr.animate([{ transform: `translateX(${x}px)` }, { transform: `translateX(${to}px)` }], {
      duration: T,
      easing: 'cubic-bezier(.33,.67,.67,1)',
      fill: 'forwards',
    });
    brake.onfinish = () => {
      brake.cancel();
      settle(to);
      bump(box, tr);
      setTimeout(() => deliver(box, tr), box.classList.contains('bus') ? 650 : 220);
    };
  };
  box.addEventListener('pointerdown', tap);
  box.addEventListener('touchstart', tap, { passive: true });
}
function deliver(box, tr, still) {
  const wrap = box.parentElement;
  if (!box.isConnected || wrap.querySelector('.arstrip')) return;
  if (!tr.querySelector('.wg:not(.wgs)')) {
    // every photo failed to load (offline, nothing saved): nothing to unload, the vehicle just leaves
    const wl = wheeler(box),
      x0 = -box.scrollLeft,
      go = tr.animate(
        [{ transform: 'translateX(0)' }, { transform: `translateX(${-(tr.scrollWidth + box.clientWidth)}px)` }],
        { duration: 2600, delay: 600, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' },
      );
    const lp = () => {
      if (!box.isConnected) return;
      wl(x0 + new DOMMatrixReadOnly(getComputedStyle(tr).transform).m41);
      if (go.playState !== 'finished') requestAnimationFrame(lp);
    };
    requestAnimationFrame(lp);
    go.onfinish = () => box.remove();
    return;
  }
  const wg = [...tr.querySelectorAll('.wg:not(.wgs)')],
    strip = document.createElement('div'),
    wheel = wheeler(box);
  strip.className = 'arstrip dl';
  strip.style.scrollSnapType = 'none'; // no snapping while the cards are placed by hand
  strip.innerHTML = wg
    .map(f => `<figure><img alt=""><figcaption>${f.querySelector('figcaption').innerHTML}</figcaption></figure>`)
    .join('');
  const fs = [...strip.children];
  wg.forEach((f, i) => {
    const im = f.querySelector('img'),
      to = fs[i].querySelector('img');
    if (im.getAttribute('src')) to.src = im.getAttribute('src');
    else
      imgSrc(im.dataset.img).then(src => {
        to.src = src;
      });
    to.onerror = () => fs[i].remove();
  });
  wrap.style.height = wrap.offsetHeight + 'px';
  wrap.append(strip);
  const W = box.getBoundingClientRect(),
    first = Math.max(
      0,
      wg.findIndex(f => f.getBoundingClientRect().right > W.left + 30),
    ),
    r0 = wg[first].querySelector('img').getBoundingClientRect();
  const want = fs[first].offsetLeft - (r0.left - strip.getBoundingClientRect().left),
    m0 = parseFloat(getComputedStyle(fs[0]).marginLeft) || 0;
  // the photos land under their own windows; if that is further right than the strip can scroll (the bus's windows start after
  // its cab), the first card is pushed in by the difference and slides back once the vehicle has gone
  if (want < 0) fs[0].style.marginLeft = m0 - want + 'px';
  else strip.scrollLeft = want;
  const done = () => {
    box.remove();
    if (fs[0].style.marginLeft) {
      fs[0].style.transition = 'margin-left .9s cubic-bezier(.45,0,.25,1)';
      requestAnimationFrame(() => {
        fs[0].style.marginLeft = '';
      });
    }
    const h = strip.offsetHeight;
    wrap.style.transition = 'height .45s var(--ease)';
    wrap.style.height = h + 'px';
    setTimeout(() => {
      strip.classList.add('in');
      wrap.style.cssText = '';
      if (!drift(strip)) strip.style.scrollSnapType = '';
    }, 470);
  };
  if (still) {
    tr.classList.add('empty');
    return done();
  }
  const S = strip.getBoundingClientRect();
  let j = 0;
  wg.forEach((f, i) => {
    const a = f.querySelector('img').getBoundingClientRect(),
      b = fs[i].getBoundingClientRect();
    if (Math.max(a.right, b.right) < S.left || Math.min(a.left, b.left) > S.right) return;
    const dx = a.left - b.left,
      dy = a.top - b.top,
      sx = a.width / b.width,
      sy = a.height / b.height;
    const w = b.width,
      h = b.height,
      T = (x, y, a2, b2) => ({
        transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${a2.toFixed(3)},${b2.toFixed(3)})`,
      }),
      K = [T(dx, dy, sx, sy), { ...T(dx - w * sx * 0.015, dy + h * sy * 0.06, sx * 1.03, sy * 0.94), offset: 0.14 }];
    for (const q of [0.2, 0.4, 0.6, 0.8]) {
      const s2 = Math.sin(Math.PI * q),
        ax = sx + (1 - sx) * q,
        ay = sy + (1 - sy) * q;
      K.push({
        ...T(dx * (1 - q), dy * (1 - q) - 150 * q * (1 - q), ax * (1 - 0.03 * s2), ay * (1 + 0.05 * s2)),
        offset: 0.14 + 0.62 * q,
      });
    }
    K.push(
      { ...T(0, 0, 1, 1), offset: 0.76 },
      { ...T(-w * 0.03, h * 0.08, 1.06, 0.92), offset: 0.85 },
      { ...T(w * 0.01, -h * 0.02, 0.98, 1.02), offset: 0.93 },
      T(0, 0, 1, 1),
    );
    fs[i].animate(K, { duration: 980, delay: 90 * j++, fill: 'backwards' });
  });
  tr.classList.add('empty');
  // the empty train sets off to the left; then the strip takes the train's place
  const x0 = -box.scrollLeft,
    len = tr.scrollWidth + 40;
  const bus = box.classList.contains('bus'),
    bb = tr.querySelector('.bbody'),
    gd = 650 + 90 * j + (bus ? 1300 : 0),
    go = tr.animate(
      [
        { transform: 'translateX(0)', easing: 'ease-out' },
        { transform: 'translateX(6px)', offset: 0.1, easing: 'cubic-bezier(.5,0,.8,.6)' },
        { transform: `translateX(${-len + box.scrollLeft - box.clientWidth}px)` },
      ],
      { duration: 2900, delay: gd, fill: 'both' },
    );
  if (bus) {
    setTimeout(() => bb?.querySelector('.bfront')?.classList.remove('open'), gd - 1250);
    setTimeout(() => box.classList.add('blink'), gd - 850);
    bb?.animate(
      [{ transform: 'translateY(6px)' }, { transform: 'translateY(-2px)', offset: 0.6 }, { transform: 'none' }],
      { duration: 450, delay: gd - 380, easing: 'ease-out', fill: 'forwards' },
    );
  } else
    [...tr.children].forEach(
      (w, i) =>
        i &&
        w.animate(
          [
            { transform: 'none' },
            { transform: `translateX(${Math.min(i, 6) * 3}px)`, offset: 0.4 },
            { transform: 'translateX(-1px)', offset: 0.75 },
            { transform: 'none' },
          ],
          { duration: 760, delay: gd + 290 + Math.min(i, 12) * 40, easing: 'ease-out' },
        ),
    );
  const loop = () => {
    if (!box.isConnected) return;
    const m = new DOMMatrixReadOnly(getComputedStyle(tr).transform).m41;
    wheel(x0 + m);
    box.classList.toggle('moving', m < -2);
    if (go.playState !== 'finished') requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  go.onfinish = done;
}
// the delivered photos glide slowly sideways (to the end, a pause, back) until the strip is touched; then it is swiped
function drift(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const max = () => el.scrollWidth - el.clientWidth;
  if (max() < 4) return false;
  let pos = el.scrollLeft,
    dir = 1,
    wait = 0,
    lt = 0,
    on = true;
  el.style.scrollSnapType = 'none';
  const stop = () => {
    on = false;
    el.style.scrollSnapType = '';
  };
  ['pointerdown', 'touchstart', 'wheel'].forEach(ev => el.addEventListener(ev, stop, { once: true, passive: true }));
  const f = ts => {
    if (!on || !el.isConnected) return;
    const dt = lt ? Math.min(64, ts - lt) : 0;
    lt = ts;
    if (wait > 0) wait -= dt;
    else {
      pos += dir * 0.028 * dt;
      if (pos >= max()) {
        pos = max();
        dir = -1;
        wait = 1500;
      } else if (pos <= 0) {
        pos = 0;
        dir = 1;
        wait = 1500;
      }
      el.scrollLeft = pos;
    }
    requestAnimationFrame(f);
  };
  setTimeout(() => requestAnimationFrame(f), 900);
  return true;
}
// no photos: the locomotive comes in and pulls an endless train of different goods wagons across the screen
// (gap: the real space between vehicles; there is none between the buses, which keep a margin instead)
function endless(box, tr, wheel) {
  box.style.overflow = 'hidden';
  const v = 0.13,
    gap = parseFloat(getComputedStyle(tr).columnGap) || 0;
  let x = box.clientWidth,
    run = 0,
    t0 = 0,
    prev = '',
    k = 0;
  const bus = box.classList.contains('bus'),
    KS = bus ? BKINDS : WKINDS,
    add = () => {
      let kind;
      do kind = KS[Math.floor(Math.random() * KS.length)];
      while (kind === prev && KS.length > 1);
      prev = kind;
      let c = WCOL[k++ % WCOL.length];
      if ((kind === 'tank' || bus) && c === '#6B6F78') c = WCOL[k++ % WCOL.length];
      const c2 = WCOL[(k + 2) % WCOL.length];
      tr.insertAdjacentHTML('beforeend', bus ? busSVG(kind, c) : wagonSVG(kind, c, c2));
      wheel.reset?.();
    };
  for (let i = 0; i < 4; i++) add();
  tr.style.transform = `translateX(${x}px)`;
  box.classList.add('moving');
  const step = ts => {
    if (!box.isConnected) return;
    if (!t0) t0 = ts + 3900;
    const dt = Math.min(64, ts - (step.l || ts));
    step.l = ts;
    if (ts > t0 && !document.hidden) {
      x -= v * dt;
      run -= v * dt;
    }
    let f = tr.firstElementChild;
    while (f && f.getBoundingClientRect().right < box.getBoundingClientRect().left - 20) {
      x += f.offsetWidth + gap + (parseFloat(getComputedStyle(f).marginLeft) || 0);
      f.remove(); // with its gap in front (the buses keep a distance)
      wheel.reset?.();
      tr.style.transform = `translateX(${x.toFixed(1)}px)`;
      f = tr.firstElementChild;
    }
    while (tr.getBoundingClientRect().right < box.getBoundingClientRect().right + 300) add();
    tr.style.transform = `translateX(${x.toFixed(1)}px)`;
    wheel(run);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// terms of use and privacy policy: headed paragraphs, in the app's language (English, German or French)
function legalHTML(kind) {
  const L = legal(kind, S.set.lang);
  const link = s =>
    esc(s)
      .replace('www.fmr.lu', '<a href="https://www.fmr.lu" target="_blank" rel="noopener">www.fmr.lu</a>')
      .replace('cnpd.public.lu', '<a href="https://cnpd.public.lu" target="_blank" rel="noopener">cnpd.public.lu</a>');
  const only = ['en', 'de', 'fr'].includes(S.set.lang) ? '' : `<p class="legalnote">${t('legalLangs')}</p>`; // read in English, German or French only
  return `${top(L.title, 'about')}${only}<p class="note left sm">${esc(L.updated)}</p>${L.parts.map(([h, p]) => `<div class="lic legal"><b>${esc(h)}</b><small>${link(p)}</small></div>`).join('')}`;
}
function arriveHTML(m) {
  const P = m.path,
    W = 320,
    H = 170,
    pad = 16,
    k = Math.cos(((P.reduce((a, p) => a + p[0], 0) / P.length) * Math.PI) / 180);
  const xs = P.map(p => p[1] * k),
    ys = P.map(p => -p[0]),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const sc = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1e-6), (H - 2 * pad) / Math.max(y1 - y0, 1e-6)),
    ox = (W - (x1 - x0) * sc) / 2,
    oy = (H - (y1 - y0) * sc) / 2;
  const xy = (la, lo) => [ox + (lo * k - x0) * sc, oy + (-la - y0) * sc].map(v => +v.toFixed(1));
  const d = P.map((p, i) => (i ? 'L' : 'M') + xy(...p).join(' ')).join(''),
    [ex, ey] = xy(...P.at(-1)),
    [sx, sy] = xy(...P[0]);
  const dots = m.items
    .filter(i => i.seen && i.lat != null)
    .map(i => {
      let b = 0,
        bd = Infinity;
      P.forEach((p, j) => {
        const dd = (p[0] - i.lat) ** 2 + (p[1] - i.lon) ** 2;
        if (dd < bd) {
          bd = dd;
          b = j;
        }
      });
      const [x, y] = xy(i.lat, i.lon);
      return `<circle class="ar-dot" cx="${x}" cy="${y}" r="4" style="animation-delay:${(0.2 + (2.4 * b) / (P.length - 1)).toFixed(2)}s"/>`;
    })
    .join('');
  return `<div class="arrivew"><div class="arrive" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}"><path class="ar-halo" d="${d}"/><path class="ar-line" d="${d}" pathLength="1"/><circle class="ar-start" cx="${sx}" cy="${sy}" r="4"/>${dots}
    <circle class="ar-flash" cx="${ex}" cy="${ey}" r="60"/><circle class="ar-ring" cx="${ex}" cy="${ey}" r="8"/><circle class="ar-end" cx="${ex}" cy="${ey}" r="6"/>
    <g class="ar-burst" transform="translate(${ex} ${ey})">${burst()}</g>
    <path class="ar-trail" d="${d}" pathLength="1"/><circle class="ar-head" r="5.5"><animateMotion dur="2.4s" begin="0.2s" fill="freeze" path="${d}" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines=".45 0 .25 1"/></circle></svg></div>
    <small class="cap ar-kick">${t('arrived')}</small><div class="ar-to">${esc(m.arrived)}</div><div class="artw">${m.byBus ? busHTML(m) : `<div class="artrain"><div class="artr">${LOCO}${(m.photos || []).map(p => `<figure class="wg"><div class="wgb"><img data-img="${esc(p.img)}" alt=""><figcaption>${esc(p.name)}</figcaption></div><i class="bgy l"><b></b><b></b></i><i class="bgy r"><b></b><b></b></i></figure>`).join('')}</div></div>`}</div></div>`; // one wrapper: the screen's own entrance animation would replace the children's
}
// The map of all trips: one finger moves it, two fingers zoom, a double tap fits all trips again.
const WM = { v: null };
async function drawWmap(refit) {
  const c = $('#wmap');
  if (!c) return;
  const r = c.parentElement.getBoundingClientRect(),
    d = devicePixelRatio || 1,
    box = { x: 0, y: 0, w: r.width, h: r.height };
  if (c.width !== Math.round(r.width * d)) {
    c.width = Math.round(r.width * d);
    c.height = Math.round(r.height * d);
    c.style.width = r.width + 'px';
    c.style.height = r.height + 'px';
  }
  if (refit || !WM.v) WM.v = fitTrips(histNow(), box);
  if (!WM.v) return;
  WM.min = box.w / 360;
  WM.box = box;
  const g = c.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  await drawTrips(g, box, histNow(), mapPal(), 1, WM.v).catch(() => {});
  if (!c.dataset.on) {
    c.dataset.on = 1;
    wmapTouch(c);
  }
}
// M: the map's state (view, box, smallest scale), draw: draws it again, onTap: a single tap at (x, y), if wanted
function wmapTouch(c, M = WM, draw = drawWmap, onTap = null) {
  const P = new Map();
  let last = null,
    raf = 0,
    tap = 0,
    from = null; // where a single finger went down
  const redraw = () => {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        draw();
      });
  };
  const clamp = () => {
    const V = M.v;
    V.s = Math.max(M.min, Math.min(4000, V.s));
    const m = Math.max(0, 85 - M.box.h / 2 / V.s);
    V.cla = Math.max(-m, Math.min(m, V.cla));
    V.clo = ((V.clo + 540) % 360) - 180;
  }; // the poles stay at the edge
  // keep the place under (x, y) under the finger while the scale changes from s0 to V.s
  const zoomAt = (x, y, f) => {
    const V = M.v,
      b = M.box,
      k = Math.cos((Math.max(-60, Math.min(60, V.cla)) * Math.PI) / 180),
      dx = x - b.w / 2,
      dy = y - b.h / 2;
    const la = V.cla - dy / V.s,
      lo = V.clo + dx / (k * V.s);
    V.s *= f;
    clamp();
    const k2 = Math.cos((Math.max(-60, Math.min(60, V.cla)) * Math.PI) / 180);
    V.cla = la + dy / V.s;
    V.clo = lo - dx / (k2 * V.s);
    clamp();
  };
  const pos = e => {
    const r = c.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  c.addEventListener('pointerdown', e => {
    try {
      c.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable */
    }
    P.set(e.pointerId, pos(e));
    last = null;
    from = P.size === 1 ? pos(e) : null;
    if (P.size === 1) {
      const now = Date.now();
      if (now - tap < 300) {
        draw(true);
        tap = 0;
      } else tap = now;
    }
  });
  c.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId) || !M.v) return;
    const p = pos(e),
      q = P.get(e.pointerId);
    P.set(e.pointerId, p);
    if (P.size === 1) {
      const V = M.v,
        k = Math.cos((Math.max(-60, Math.min(60, V.cla)) * Math.PI) / 180);
      V.cla += (p[1] - q[1]) / V.s;
      V.clo -= (p[0] - q[0]) / (k * V.s);
      clamp();
    } else {
      const [a, b] = [...P.values()],
        dist = Math.hypot(a[0] - b[0], a[1] - b[1]),
        mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (last) {
        zoomAt(mid[0], mid[1], dist / last.dist);
        const V = M.v,
          k = Math.cos((Math.max(-60, Math.min(60, V.cla)) * Math.PI) / 180);
        V.cla += (mid[1] - last.mid[1]) / V.s;
        V.clo -= (mid[0] - last.mid[0]) / (k * V.s);
        clamp();
      }
      last = { dist, mid };
    }
    redraw();
  });
  const up = e => {
    const p = pos(e);
    if (onTap && from && e.type === 'pointerup' && Math.hypot(p[0] - from[0], p[1] - from[1]) < 8) onTap(p[0], p[1]);
    from = null;
    P.delete(e.pointerId);
    last = null;
  };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);
  c.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const [x, y] = pos(e);
      zoomAt(x, y, Math.exp(-e.deltaY / 400));
      redraw();
    },
    { passive: false },
  );
}
function countUp(el, to, ms = 700) {
  if (!el) return;
  const t0 = performance.now();
  const f = n => {
    if (!el.isConnected) return;
    const k = Math.min(1, (n - t0) / ms);
    if (el.dataset.n != null && +el.dataset.n !== to) return;
    el.textContent = Math.round(to * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
const MORE_HINT = 3,
  MORE_MAX = 6;
function drawTrains() {
  const L = S.plan.legs[S.legI],
    dl = daylight(L),
    moreOff = (S.more?.n || 0) >= MORE_MAX || Date.now() < (S.more?.until || 0) ? ' disabled' : '';
  sheetEl.classList.remove('small');
  const again = !sheetEl.hidden && !!$('#trlist'); // the list drawn again (more trains, another type): no entrance, it flashed
  sheetEl.innerHTML = `<div class="body${again ? '' : ' sheet-in'}"><header class="top"><button class="link" data-a="closeSheet">${I.back}${t(L.modes === 'bus' ? 'yourBus' : L.modes && L.modes !== 'rail' ? 'yourConn' : 'yourTrain')}</button></header>
    ${segOpen('modes', 3, ['rail', 'bus', 'all'].indexOf(L.modes || 'rail')).replace('class="seg"', 'class="seg sm"')}${['rail', 'bus', 'all'].map(m => `<button class="${(L.modes || 'rail') === m ? 'on' : ''}" data-a="modes" data-net data-v="${m}">${t('m_' + m)}</button>`).join('')}</div>
    <div class="mt" id="trlist">${L.trains
      .map((tr, i) => {
        const d = Math.round((Date.parse(tr.arr) - Date.parse(tr.dep)) / 60000),
          dy = day(tr.dep),
          newDay = !i || dy !== day(L.trains[i - 1].dep),
          on = i === (L.ti || 0);
        // one row: times and duration first, then the trains on one line, then daylight (the best one marked)
        return `${newDay ? `<small class="cap">${dy}</small>` : ''}<button class="item trow ${on ? 'sel' : ''}" data-a="pickTrain" data-i="${i}" data-k="${esc(tr.dep + '|' + tr.label)}"><span><b>${hm(new Date(tr.dep))} → ${hm(new Date(tr.arr))}<i>${d >= 60 ? Math.floor(d / 60) + ' h ' + String(d % 60).padStart(2, '0') : d + ' min'}</i></b><small>${tr.transfers ? nChg(tr.transfers) + ' · ' : ''}${esc(tr.label.replace(/ → /g, ' · '))}</small>${dl ? `<small class="lit${i === dl.best ? ' best' : ''}">${I.sunny}${t('litN', dl.lit[i], dl.n)}${i === dl.best ? `<u>${t('bestViews')}</u>` : ''}</small>` : ''}</span><em class="blue">${on ? I.check : ''}</em></button>`;
      })
      .join('')}</div>
    <div class="row mt gap">${[
      [-1, 'earlier', 'M12 19V6M6.5 11.5 12 6l5.5 5.5'],
      [1, 'laterC', 'M12 5v13M6.5 12.5 12 18l5.5-5.5'],
    ]
      .map(
        ([d, k, path]) =>
          `<button class="pill line more${d < 0 ? ' up' : ''}" data-a="moreTrains" data-net${d < 0 ? ' data-d="-1"' : ''}${moreOff}><svg class="mi" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg><span>${t(k)}</span><i class="mbar" aria-hidden="true"></i></button>`,
      )
      .join('')}</div>
    ${(S.more?.n || 0) >= MORE_HINT ? `<label class="trtime mt rise">${t((S.more?.n || 0) >= MORE_MAX ? 'trTimeRest' : 'trTimeQ')}<span class="inp whenf">${I.clock}<input type="datetime-local" id="trtime" value="${isoLocal(new Date(L.trains.at(-1)?.dep || Date.now()))}"></span></label>` : ''}
    <button class="item tall mt ${L.ti === -1 ? 'sel' : ''}" data-a="mapTrack" id="maptr"><span><b>${t(L.modes === 'bus' ? 'notListedBus' : 'notListed')}</b><small>${t('notListedSub')}</small></span>${L.ti === -1 ? `<em class="blue">${I.check}</em>` : ''}</button>
    <div class="grow"></div><p class="note left">${t(L.modes === 'bus' || busOf(L) ? 'trainNoteBus' : 'trainNote')}</p></div>`;
  sheetEl.hidden = false;
}
// Head start: once start and destination are known, the first leg is fetched quietly (see warm() in plan.js).
// The last stations you picked, offered again when a search field is empty (no request needed).
function remember(st) {
  S.recent = [st, ...S.recent.filter(r => r.name !== st.name)].slice(0, 5);
  store.put('kv', 'recent', S.recent);
}
// Suggestions: the typed letters in bold, rows sliding in one after another, recent stations marked.
const hl = (name, q) => {
  const k = q ? name.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return k < 0
    ? esc(name)
    : esc(name.slice(0, k)) + '<mark>' + esc(name.slice(k, k + q.length)) + '</mark>' + esc(name.slice(k + q.length));
};
function showSug(i, list, cap, q = '', loading = false) {
  S.sug[i] = list;
  const ul = $('#sug' + i);
  if (!ul) return;
  ul.innerHTML =
    (cap && list.length ? `<li class="cap pad">${cap}</li>` : '') +
    list
      .map(
        (s, k) =>
          `<li class="row res" style="animation-delay:${(k * 0.04).toFixed(2)}s"><button data-a="pick" data-i="${i}" data-k="${k}">${s.recent && !cap ? `<span class="rc" aria-hidden="true">${I.clock}</span>` : ''}<span class="nm2"><b>${hl(s.name, q)}</b><small>${esc([s.bus ? t('busStop') : '', s.sub, awayOf(s)].filter(Boolean).join(' · '))}</small></span></button>${cap ? `<button class="ic del" data-a="delRecent" data-i="${i}" data-k="${k}" aria-label="${t('remove')}: ${esc(s.name)}">${I.x}</button>` : ''}</li>`,
      )
      .join('') +
    (loading
      ? Array.from(
          { length: Math.max(1, 3 - list.length) },
          (_, k) =>
            `<li class="skel" aria-hidden="true" style="animation-delay:${(k * 0.12).toFixed(2)}s"><span></span><span></span></li>`,
        ).join('')
      : '');
  ghost(i);
  fitSug(ul);
}
// the list never runs under the button below it or the keyboard: it ends above them and scrolls inside
function fitSug(ul) {
  ul.style.maxHeight = '';
  ul.classList.remove('more');
  if (!ul.children.length) return;
  const top = ul.getBoundingClientRect().top,
    vh = visualViewport?.height ?? innerHeight,
    cta = $('#app .cta')?.getBoundingClientRect();
  const room = Math.min(vh - 8, cta && cta.top > top + 120 ? cta.top - 6 : vh) - top;
  if (ul.scrollHeight > room) {
    ul.style.maxHeight = Math.max(140, room) + 'px';
    ul.classList.add('more');
  }
}
// Your rough position, asked once when a station field is used, for ranking and for "12 km away".
function locate() {
  if (S.here || S.locating || !navigator.geolocation) return;
  S.locating = true;
  navigator.geolocation.getCurrentPosition(
    p => {
      S.here = { lat: p.coords.latitude, lon: p.coords.longitude, t: Date.now() };
    },
    () => {},
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
  );
}
const awayOf = s => (S.here && s.lat != null ? t('away', km(fastDist([S.here.lat, S.here.lon], [s.lat, s.lon]))) : '');
// Autocomplete: the rest of the best suggestion that starts with what was typed, in grey behind the text.
function ghost(i) {
  const g = $('#ac' + i),
    el = $(`input[data-i="${i}"]`);
  if (!g || !el) return;
  const q = el.value,
    best = q.length >= 2 && (S.sug[i] || []).find(x => x.name.toLowerCase().startsWith(q.toLowerCase()));
  g.innerHTML =
    best && best.name.length > q.length ? `<span class="typed">${esc(q)}</span>${esc(best.name.slice(q.length))}` : '';
  S.ghost = best ? { i, k: S.sug[i].indexOf(best) } : null;
}
// After a station is picked: go to the next empty field (arrival, or the next stop), which shows its recent stations.
function nextField(i) {
  const order = [...S.stops.keys()].filter(k => k > i).concat([...S.stops.keys()].filter(k => k < i));
  const k = order.find(k => !S.stops[k].st);
  if (k === undefined) {
    document.activeElement?.blur?.();
    return;
  }
  const el = $(`input[data-i="${k}"]`);
  if (!el) return;
  el.closest('label')?.classList.add('next-up');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
const saveSet = () => store.put('kv', 'set', S.set);

// What this trip has on the phone, and what is missing or still coming.
function availability(p, L) {
  const ex = L.extras === 'done' ? 'ok' : enriching.has(p.id) ? 'wait' : L.extras === 'pending' ? 'no' : 'ok';
  const hasTr = !!L.trains?.[L.ti || 0];
  const items = [
    [hasTr ? 'avTrain' : 'avTrack', hasTr ? 'ok' : 'half'],
    ['avSights', scanning.has(p.id) ? 'wait' : !L.pool?.length ? 'no' : L.gapKm ? 'half' : 'ok'],
    ['avHills', L.terrain ? 'ok' : 'no'],
    ['avTexts', texting.has(p.id) ? 'wait' : p.texts === 'ok' ? 'ok' : 'no'],
    ['avExtras', ex],
    // which sights houses hide: its own line, since it takes longer than the rivers and tunnels before it
    ...(L.terrain ? [['avHouses', L.housed ? 'ok' : needsHide(L) && enriching.has(p.id) ? 'wait' : 'no']] : []),
  ];
  const why = [
    !hasTr && !L.trains?.length && 'avNoTrain',
    scanning.has(p.id) && 'scanMore',
    !scanning.has(p.id) && L.gapKm && 'gapNote',
    !L.terrain && 'avNoHills',
    !texting.has(p.id) && p.texts !== 'ok' && 'avNoTexts',
    ex === 'wait' && (enrichTry.get(p.id) ? 'avWaitExtras' : 'avLoadExtras'),
    ex === 'no' && 'avNoExtras',
  ].filter(Boolean);
  const ic = { ok: I.check, half: I.check, wait: '<i class="spin"></i>', no: '<i class="dash"></i>' },
    sts = items.map(x => x[1]);
  // Rivers, tunnels and the houses check are extras: the trip works without them. While they are still coming it is
  // "almost ready" (going offline now would leave them out); once they are in, or given up for now, it is ready.
  const main = sts.slice(0, 4),
    hs = L.terrain ? sts[5] : 'ok',
    sum =
      main.includes('wait') || dl.busy(p.id)
        ? 'offLoading'
        : main.includes('no') || main.includes('half')
          ? 'offPartial'
          : ex === 'wait' || hs === 'wait'
            ? 'offAlmost'
            : 'offReady',
    sub =
      sum === 'offAlmost'
        ? ex === 'wait'
          ? 'avXWait'
          : 'avXHouses'
        : sum === 'offReady' && ex === 'no'
          ? 'avXNo'
          : sum === 'offReady' && hs === 'no' && needsHide(L)
            ? 'avXNoH'
            : '';
  return `<div class="avail ${S.avOpen ? 'open' : ''}"><button class="avsum" data-a="avToggle" aria-expanded="${!!S.avOpen}"><span class="avi ${sum}">${sum === 'offLoading' || sum === 'offAlmost' ? ic.wait : sum === 'offReady' ? I.check : ic.no}</span><span class="grow">${t(sum)}${sub ? `<small class="avx">${t(sub)}</small>` : ''}${dl.busy(p.id) ? ` <b class="dlpct" data-dl-t="${p.id}">${dl.pct(p.id)}%</b>` : ''}</span><small>${p.mb ?? '–'} MB</small><em class="chev">›</em>${dl.busy(p.id) ? `<i class="dlbar" data-dl="${p.id}" style="--p:${dl.pct(p.id) / 100}"></i>` : ''}</button>
    <div class="avbody"><div><ul class="avl">${items.map(([k, st], i) => `<li class="av ${st}" style="animation-delay:${i * 0.05}s"><span class="avi">${ic[st]}</span>${t(k)}</li>`).join('')}</ul>
    ${why.map(k => `<p class="avwhy">${t(k, L.gapKm)}${k === 'gapNote' ? ` <button class="link blue" data-a="scanGaps" data-net id="scang">${t('scanNow')}</button>` : ''}</p>`).join('')}</div></div></div>`;
}
