// ---------- Support Kuck: tips through Google Play, with three looks as a thank-you ----------
// Kuck stays free in full. Supporting it (a one-time "Supporter" purchase, or a tip) unlocks looks only:
// 1. an accent colour (buttons, the route line, the trains), 2. another home-screen icon, 3. the gold edition of the year
// recap. Nothing that helps on a ride is ever locked. The purchase itself goes through Google Play's billing (the
// "Billing" plugin, android/.../BillingPlugin.java); where it is missing (the browser), the buttons say so.

const SUP_ITEMS = [
  { id: 'tip_small', def: '2 €' }, // can be given again; unlocks on this phone only
  { id: 'supporter', def: '5 €', perm: true }, // kept on the Google account
  { id: 'tip_big', def: '10 €', perm: true },
];
// accent colours: light and dark mode (dark is lighter, for contrast on black)
const ACCENTS = {
  blue: ['#2F5BEA', '#7C9CFF'],
  green: ['#1E8A5A', '#5FD39A'],
  orange: ['#D9631E', '#FF9A5C'],
  red: ['#C8202F', '#FF6B76'],
  violet: ['#6B3FD4', '#B39BFF'],
  teal: ['#0F7F86', '#4FD1C5'],
  pink: ['#C2185B', '#FF7AB2'],
  graphite: ['#3D4450', '#B4BCCB'],
};
function applyAccent() {
  const k = isSup() ? S.set.accent || 'blue' : 'blue',
    [l, d] = ACCENTS[k] || ACCENTS.blue,
    st =
      document.getElementById('accent') ||
      document.head.appendChild(Object.assign(document.createElement('style'), { id: 'accent' }));
  st.textContent =
    k === 'blue' ? '' : `:root{--c-2F5BEA:${l};--c-2463EB:${l}}:root.dk{--c-2F5BEA:${d};--c-2463EB:${d}}`;
}
const isSup = () => !!S.set.sup;

// The home-screen icons (108 × 108, Android's adaptive-icon grid): the window with the arrow, in four looks.
const ICONS = {
  std: {
    bg: '#2F5BEA',
    svg: '<rect x="22" y="34" width="64" height="42" rx="11" fill="#fff"/><path d="M68 55H40m0 0 9-9m-9 9 9 9" stroke="#2F5BEA" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  night: {
    bg: '#0E1530',
    svg: '<circle cx="80" cy="22" r="6" fill="#FFE9A8"/><circle cx="86" cy="20" r="5" fill="#0E1530"/><circle cx="24" cy="20" r="1.6" fill="#fff" opacity=".8"/><circle cx="38" cy="14" r="1.2" fill="#fff" opacity=".6"/><circle cx="58" cy="22" r="1.3" fill="#fff" opacity=".7"/><rect x="22" y="38" width="64" height="42" rx="11" fill="#FFD879"/><rect x="22" y="38" width="64" height="42" rx="11" fill="none" stroke="#FFE9A8" stroke-width="2" opacity=".6"/><path d="M68 59H40m0 0 9-9m-9 9 9 9" stroke="#0E1530" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  retro: {
    bg: '#F1E6CF',
    svg: '<rect x="18" y="30" width="72" height="50" rx="9" fill="#7A2E1E"/><rect x="24" y="36" width="60" height="38" rx="7" fill="#F1E6CF"/><circle cx="22.5" cy="34.5" r="1.6" fill="#E9C98B"/><circle cx="85.5" cy="34.5" r="1.6" fill="#E9C98B"/><circle cx="22.5" cy="75.5" r="1.6" fill="#E9C98B"/><circle cx="85.5" cy="75.5" r="1.6" fill="#E9C98B"/><path d="M68 55H40m0 0 9-9m-9 9 9 9" stroke="#7A2E1E" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  line: {
    bg: '#FFFFFF',
    svg: '<rect x="22" y="34" width="64" height="42" rx="11" fill="none" stroke="#2F5BEA" stroke-width="5"/><path d="M68 55H40m0 0 9-9m-9 9 9 9" stroke="#2F5BEA" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  winter: {
    bg: '#2B5BA8',
    svg: '<circle cx="20" cy="22" r="2" fill="#fff" opacity=".8"/><circle cx="88" cy="18" r="2.4" fill="#fff" opacity=".9"/><circle cx="34" cy="88" r="1.8" fill="#fff" opacity=".7"/><circle cx="84" cy="86" r="2" fill="#fff" opacity=".8"/><circle cx="60" cy="16" r="1.5" fill="#fff" opacity=".6"/><rect x="22" y="36" width="64" height="42" rx="11" fill="#fff"/><path d="M20 40c2-9 9-11 15-9 4-5 11-5 15-1 5-4 13-4 17 1 6-2 13 0 17 9-3 4-8 3-11 1-4 4-11 4-15 0-5 4-12 4-17 0-4 3-10 4-15 0-3 2-6 2-6-1z" fill="#EAF3FF"/><path d="M68 59H40m0 0 9-9m-9 9 9 9" stroke="#2B5BA8" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  summer: {
    bg: '#FFB23E',
    svg: '<circle cx="82" cy="24" r="11" fill="#FFF3C4"/><g stroke="#FFF3C4" stroke-width="3" stroke-linecap="round"><path d="M82 6v5M82 37v5M64 24h5M95 24h5M69 11l3.5 3.5M91.5 33.5 95 37M95 11l-3.5 3.5M69 37l3.5-3.5"/></g><rect x="22" y="38" width="64" height="42" rx="11" fill="#fff"/><path d="M68 59H40m0 0 9-9m-9 9 9 9" stroke="#E2711D" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M0 96c18-6 36-6 54 0s36 6 54 0v12H0z" fill="#2E9E8F" opacity=".85"/>',
  },
};
// the "Seasons" icon: snowy in winter (December to February), sunny in summer (June to August), the standard one between
const seasonIcon = (d = new Date()) =>
  [11, 0, 1].includes(d.getMonth()) ? 'winter' : [5, 6, 7].includes(d.getMonth()) ? 'summer' : 'std';
const ICON_PICK = ['std', 'night', 'retro', 'line', 'season'];
const iconNative = k => (k === 'season' ? seasonIcon() : k);
// at start: with "Seasons" chosen, switch the home-screen icon when the season has changed
async function seasonTick() {
  if (!isSup() || S.set.icon !== 'season') return;
  const k = seasonIcon();
  if (S.set.iconNow === k) return;
  try {
    await globalThis.Capacitor?.Plugins?.KeepAlive?.setIcon?.({ icon: k });
    S.set.iconNow = k;
    saveSet();
  } catch {}
}
const iconSVG = (k, size = 64) => {
  if (k === 'season') k = seasonIcon();
  const c = ICONS[k] || ICONS.std;
  return `<svg viewBox="0 0 108 108" width="${size}" height="${size}" aria-hidden="true"><defs><clipPath id="ic${k}"><rect width="108" height="108" rx="26"/></clipPath></defs><g clip-path="url(#ic${k})"><rect width="108" height="108" fill="${c.bg}"/>${c.svg}</g>${k === 'line' ? '<rect x=".5" y=".5" width="107" height="107" rx="25.5" fill="none" stroke="#DDD"/>' : ''}</svg>`;
};

// the gold edition of the recap: on for supporters unless they switch it off
const goldOn = () => isSup() && S.set.gold !== false;

VIEW.support = () => {
  const sup = isSup(),
    lock = sup ? '' : ` <span class="lockt">${I.lock}</span>`,
    had = x => x.perm && (S.set.owned || []).includes(x.id),
    price = id => S.prices?.[id] || SUP_ITEMS.find(x => x.id === id).def;
  return `${top(t('supTitle'), 'about')}
  <div class="supcard mt rise"><span class="supheart${sup ? ' on' : ''}">${I.heart}</span><h2>${t(sup ? 'supThanks' : 'supHead')}</h2><p class="muted">${t('supWhy')}</p></div>
  <div class="supbuy">${SUP_ITEMS.map(x => `<button class="supitem${x.id === 'supporter' ? ' main' : ''}${had(x) ? ' had' : ''}" data-a="buy" data-id="${x.id}"${had(x) ? ' disabled' : ''}><b>${t('sup_' + x.id)}</b><small>${t('sup_' + x.id + '_s')}</small><span class="price">${had(x) ? I.check : esc(price(x.id))}</span></button>`).join('')}</div>
  <p class="muted small">${t('supFree')}</p>
  ${sup ? '' : `<button class="link blue center small" data-a="restoreBuy">${t('supRestore')}</button>`}
  <div class="mt">${Object.keys(PERKG)
    .map(
      g =>
        `<button class="opt" data-a="perkOpen" data-g="${g}"><span><b>${t('pg_' + g)}${lock}</b><small>${PERKG[g].map(k => t(k)).join(' · ')}</small></span><em>›</em></button>`,
    )
    .join('')}</div>`;
};
// the perks, in four groups, each on its own page
const PERKG = {
  looks: ['perkColour', 'perkIcon', 'perkMap', 'perkBadges'],
  ride: ['perkTrain', 'perkChime'],
  share: ['perkTicket', 'perkPostcard', 'perkPassport'],
  recap: ['perkTitle', 'perkGold'],
};
VIEW.perks = () => {
  const sup = isSup(),
    lock = sup ? '' : ` <span class="lockt">${I.lock}</span>`,
    g = PERKG[S.perkG] ? S.perkG : 'looks';
  const SEC = {
    perkColour: () => `<h3 class="sec mt">${t('perkColour')}${lock}</h3>
  <div class="swatches">${Object.entries(ACCENTS)
    .map(
      ([k, [l]]) =>
        `<button class="swatch${(S.set.accent || 'blue') === k ? ' on' : ''}" data-a="accent" data-k="${k}" style="--sw:${l}" aria-label="${t('acc_' + k)}"${!sup && k !== 'blue' ? ' disabled' : ''}><i></i><small>${t('acc_' + k)}</small></button>`,
    )
    .join('')}</div>`,
    perkIcon: () => `<h3 class="sec mt">${t('perkIcon')}${lock}</h3>
  <div class="icons">${ICON_PICK.map(k => `<button class="icopt${(S.set.icon || 'std') === k ? ' on' : ''}" data-a="appIcon" data-k="${k}"${!sup && k !== 'std' ? ' disabled' : ''}>${iconSVG(k, 56)}<small>${t('ico_' + k)}</small></button>`).join('')}</div>`,
    perkTrain: () => `<h3 class="sec mt">${t('perkTrain')}${lock}</h3>
  <div class="trains">${['steam', 'electric', 'fast', 'sleeper'].map(k => `<button class="tropt${(S.set.train || 'steam') === k ? ' on' : ''}" data-a="trainPick" data-k="${k}"${!sup && k !== 'steam' ? ' disabled' : ''}><span class="trprev">${locoHTML(k)}</span><small>${t('tr_' + k)}</small></button>`).join('')}</div>`,
    perkChime: () => `<h3 class="sec mt">${t('perkChime')}${lock}</h3>
  <div class="chimes">${['', ...music.CHIMES].map(k => `<button class="chopt${(S.set.chime || '') === k ? ' on' : ''}" data-a="chimePick" data-k="${k}"${!sup && k ? ' disabled' : ''}>${I.bell}<small>${t('ch_' + (k || 'none'))}</small></button>`).join('')}</div>
  <p class="muted small">${t('perkChimeS')}</p>
  <button class="golink" data-a="goHl" data-to="sound" data-k="beep"><span>${t('beepOpt')}</span><small>${t('soundT')}</small><i aria-hidden="true">›</i></button>`,
    perkMap: () => `<h3 class="sec mt">${t('perkMap')}${lock}</h3>
  <div class="maps">${['', 'night', 'paper', 'blueprint'].map(k => `<button class="mapopt${(S.set.mapStyle || '') === k ? ' on' : ''}" data-a="mapPick" data-k="${k}"${!sup && k ? ' disabled' : ''}><canvas width="152" height="104" data-mapprev="${k}"></canvas><small>${t('ms_' + (k || 'std'))}</small></button>`).join('')}</div>`,
    perkTicket: () => `<h3 class="sec mt">${t('perkTicket')}${lock}</h3>
  <div class="tkprev">${ticketHTML({
    title: 'Luxembourg → Koblenz',
    from: 'Luxembourg',
    to: 'Koblenz Hbf',
    date: Date.now(),
    km: 163,
    items: [
      { name: 'Porta Nigra', seen: true, score: 9 },
      { name: 'Moselle', seen: true, score: 8 },
      { name: 'Cochem Castle', seen: true, score: 7 },
      { name: 'x', seen: false },
    ],
    trains: [],
  })}</div>
  <p class="muted small">${t('perkTicketS')}</p>${sup ? toggle('ticket', 'perkTicketOn', 'perkTicketOnS') : ''}`,
    perkBadges: () => `<h3 class="sec mt">${t('perkBadges')}${lock}</h3>
  <ul class="mlist goldb badgeprev">${['🏁', '🚆', '🌍'].map((e, i) => `<li style="--gi:${i}"><span class="mic on">${e}</span><span class="grow"><b>${t('perkBadgeEx' + i)}</b></span></li>`).join('')}</ul>
  ${sup ? toggle('goldBadges', 'perkBadgesOn', 'perkBadgesOnS') : ''}`,
    perkPostcard: () => `<h3 class="sec mt">${t('perkPostcard')}${lock}</h3>
  <img class="pcprev" alt="" src="${postcardPreview()}">
  <p class="muted small">${t('perkPostcardS')}</p>`,
    perkPassport: () => `<h3 class="sec mt">${t('perkPassport')}${lock}</h3>
  <button class="ppprev" data-a="openPassport" data-from="perks"${!sup ? ' disabled' : ''}><img alt="" src="${passportPic(true)}"></button>
  <p class="muted small">${t('perkPassportS')}</p>`,
    perkTitle: () => `<h3 class="sec mt">${t('perkTitle')}${lock}</h3>
  <input id="yrtitle" class="field" maxlength="40" placeholder="${esc(t('ryOpen'))}" value="${esc(S.set.yrTitle || '')}"${!sup ? ' disabled' : ''}>
  <p class="muted small">${t('perkTitleS')}</p>`,
    perkGold: () => `<h3 class="sec mt">${t('perkGold')}${lock}</h3>
  <div class="goldprev${sup && S.set.gold === false ? ' off' : ''}"><div class="gp"><span>Kuck · ${new Date().getFullYear()}</span><b>1 284</b><small>km</small><em>Kuck · ${t('supporter')}</em></div><p class="muted small">${t('perkGoldS')}</p>
    ${sup ? toggle('gold', 'perkGoldOn', 'perkGoldOnS') : ''}</div>`,
  };
  return `${top(t('pg_' + g), 'support')}${PERKG[g].map(k => SEC[k]()).join('\n')}`;
};
Object.assign(ACT, {
  async buy(el) {
    const id = el.dataset.id,
      B = globalThis.Capacitor?.Plugins?.Billing;
    if (!B) return popup(t('supSoon'), null, 'warn'); // no Play billing in this build yet
    try {
      const r = await B.buy({ id });
      if (r?.pending) return popup(t('supPending'), null, 'gps');
      if (r?.ok) {
        S.set.sup = true;
        if (id === 'tip_small') S.set.tipped = true;
        else S.set.owned = [...new Set([...(S.set.owned || []), id])];
        saveSet();
        applyAccent();
        go(S.screen, false);
        popup(t('supThanksPop'), null, 'gps');
      }
    } catch (e) {
      if (e?.code === 'cancelled') return;
      // the shop could not be reached or has no such item (nothing to do with the buyer's payment), or the payment
      // itself failed; Google's own code is shown after the message, for support
      const code = String(e?.code || ''),
        shop = /^(setup|products|owned):/.test(code);
      popup(t(shop ? 'supOff' : 'supFail') + (code ? ` (${code})` : ''), null, 'warn');
    }
  },
  // A new phone or a reinstall: Google keeps the "Supporter" purchase on the account and gives it back here. (This also
  // happens by itself when the app starts; the button is for when that check could not run, offline for example.)
  async restoreBuy() {
    const B = globalThis.Capacitor?.Plugins?.Billing;
    if (!B) return popup(t('supSoon'), null, 'warn');
    try {
      const r = await B.restore();
      if (r?.owned?.length) {
        S.set.owned = r.owned;
        S.set.sup = true;
        saveSet();
        applyAccent();
        go(S.screen, false);
        popup(t('supRestored'), null, 'restore');
      } else popup(t('supNone'), null, 'restore');
    } catch {
      popup(t('e_offline'), null, 'offline');
    }
  },
  trainPick(el) {
    if (!isSup()) return;
    S.set.train = el.dataset.k;
    saveSet();
    go(S.screen, false);
  },
  chimePick(el) {
    if (!isSup() && el.dataset.k) return;
    S.set.chime = el.dataset.k;
    saveSet();
    if (el.dataset.k) music.chime(el.dataset.k);
    else beep();
    go(S.screen, false);
  },
  goHl(el) {
    S.hl = el.dataset.k;
    go(el.dataset.to);
  },
  mapPick(el) {
    if (!isSup() && el.dataset.k) return;
    S.set.mapStyle = el.dataset.k;
    saveSet();
    go(S.screen, false);
  },
  async postcard(el) {
    // one seen sight as a picture postcard, to the share menu
    const m = S.sum,
      i = m.items[+el.dataset.k];
    if (!i) return;
    el.disabled = true;
    await FONTS;
    try {
      const c = drawPostcard(await postcardData(i, m));
      await sharePng(
        el,
        c,
        `kuck-postcard-${(i.name || 'sight')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 40)}.png`,
        i.name,
        t('pcHello'),
      );
    } finally {
      el.disabled = false;
    }
  },
  async openPassport(el) {
    S.ppFrom = el.dataset.from;
    await Promise.all([fillCC().catch(() => {}), FONTS]);
    go('passport');
  },
  async sharePassport(el) {
    await FONTS;
    const pg = +el.dataset.pg || 0;
    await sharePng(
      el,
      drawPassport(passportData(), pg),
      `kuck-passport${pg ? '-' + (pg + 1) : ''}.png`,
      t('perkPassport'),
      t('ppSub'),
    );
  },
  perkOpen(el) {
    S.perkG = el.dataset.g;
    go('perks');
  },
  accent(el) {
    if (!isSup()) return;
    S.set.accent = el.dataset.k;
    saveSet();
    applyAccent();
    go(S.screen, false);
  },
  async appIcon(el) {
    if (!isSup() || S.set.icon === el.dataset.k) return;
    S.set.icon = el.dataset.k;
    saveSet();
    go(S.screen, false);
    const K = globalThis.Capacitor?.Plugins?.KeepAlive;
    if (!K?.setIcon) return;
    try {
      await K.setIcon({ icon: iconNative(el.dataset.k) });
      S.set.iconNow = iconNative(el.dataset.k);
      saveSet();
      toast(`<span>${t('icoDone')}</span>`);
      setTimeout(() => toast(), 4000);
    } catch {
      popup(t('e_generic'), null, 'warn');
    }
  },
});
const supWord = () => t('supporter'); // for drawFrame, where t is the time
// at start: the Supporter purchase is asked from Google once, quietly (a new phone, a reinstall, a refund)
async function supCheck() {
  seasonTick();
  const B = globalThis.Capacitor?.Plugins?.Billing;
  if (!B) return;
  try {
    B.prices?.()
      .then(p => {
        S.prices = p?.prices;
        if (S.screen === 'support') go('support', false);
      })
      .catch(() => {});
    const r = await B.restore(),
      had = isSup();
    if (r?.tipped) S.set.tipped = true; // a tip paid while the app was closed
    S.set.owned = r?.owned || [];
    const has = !!S.set.owned.length || !!S.set.tipped;
    saveSet();
    if (has !== had) {
      S.set.sup = has;
      if (!has && S.set.icon !== 'std') {
        S.set.icon = 'std';
        globalThis.Capacitor?.Plugins?.KeepAlive?.setIcon?.({ icon: 'std' });
      }
      saveSet();
      applyAccent();
    }
  } catch {
    /* offline: as it was */
  }
}
const chimeKind = () => (isSup() && music.CHIMES.includes(S.set.chime) ? S.set.chime : ''); // '' = none (the standard)

// ---- the ticket (supporters): the finished ride as an old cardboard train ticket, on screen and as the shared picture ----
const ticketOn = () => isSup() && S.set.ticket !== false;
function ticketData(m) {
  const seen = m.items.filter(i => i.seen),
    best = [...new Map(seen.sort((a, b) => (b.score || 0) - (a.score || 0)).map(i => [i.name, i])).keys()],
    more = Math.max(0, best.length - 3);
  best.length = Math.min(best.length, 3);
  // the number: an easter egg. 290220 is 29.02.2020, the day all public transport in Luxembourg became free (no more
  // tickets), then the trip's number among your saved trips (oldest first)
  const H = [...S.hist].sort((a, b) => (a.date || 0) - (b.date || 0)),
    at = H.indexOf(m.src || m),
    no = '290220-' + String(at >= 0 ? at + 1 : H.length + 1).padStart(4, '0');
  return {
    from: m.from || m.title.split(' → ')[0] || '',
    to: m.to || m.title.split(' → ').at(-1) || '',
    date: m.date
      ? new Date(m.date).toLocaleDateString(loc(), { day: '2-digit', month: '2-digit', year: 'numeric' })
      : '',
    when: (rideWhen(m) || '').split(' · ')[0],
    km: m.km || 0,
    seen: t('ofSeen', seen.length, m.items.length),
    best,
    no,
    kick: t('tkKick'),
    seat: t('tkSeat'),
    stamp: t('tkStamp'),
    dateK: t('tkDate'),
    timeK: t('tkTime'),
    seenTitle: t('cardBest'),
    more: more ? t('ppMore', more) : '',
    brand: 'Kuck',
    line: t('cardLine'),
  };
}
function ticketHTML(m) {
  const d = ticketData(m);
  return `<div class="tkt rise${d.best.length ? '' : ' tkempty'}"><div class="tkband"><b>Kuck · ${esc(d.kick)}</b><small>${esc(d.seat)}</small></div><div class="tkperf"></div>
    <div class="tkb"><small>${t('tkFrom')}</small><b>${esc(d.from)}</b><i class="tktrack"><svg viewBox="0 0 14 26" width="14" height="26" aria-hidden="true"><path d="M7 2v20M2 17l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></i><small>${t('tkTo')}</small><b>${esc(d.to)}</b>
    <div class="tkrow"><span><small>${esc(d.dateK)}</small>${esc(d.date)}</span><span><small>${esc(d.timeK)}</small>${esc(d.when)}</span><span><small>km</small>${d.km || '–'}</span></div>
    ${d.best.length ? `<ul class="tkbest"><small>${esc(d.seenTitle)}</small>${d.best.map(n => `<li>${esc(n)}</li>`).join('')}${d.more ? `<li class="tkmore">${esc(d.more)}</li>` : ''}</ul>` : ''}
    <div class="tkstamp"><small>${esc(d.stamp)}</small><b>${esc(d.date)}</b><small>${esc(d.seen)}</small></div><small class="tkno">No. ${d.no}</small></div></div>`;
}
// the map palette: the supporter's map style, or light/dark as the app
const mapPal = () =>
  isSup() && MAPSTYLE[S.set.mapStyle]
    ? MAPSTYLE[S.set.mapStyle]
    : document.documentElement.classList.contains('dk')
      ? DARK
      : LIGHT;
// the little map previews on the support screen: Luxembourg → Trier → Koblenz in each style
AFTER.perks = () => {
  for (const c of document.querySelectorAll('[data-mapprev]')) {
    const k = c.dataset.mapprev,
      pal = MAPSTYLE[k] || (document.documentElement.classList.contains('dk') ? DARK : LIGHT),
      g = c.getContext('2d');
    drawTrips(
      g,
      { x: 0, y: 0, w: c.width, h: c.height },
      [
        {
          path: [
            [49.6, 6.13],
            [49.69, 6.34],
            [49.76, 6.64],
            [49.95, 6.85],
            [50.15, 7.17],
            [50.35, 7.59],
          ],
          items: [
            { seen: 1, lat: 49.76, lon: 6.64 },
            { seen: 1, lat: 50.14, lon: 7.17 },
          ],
        },
      ],
      pal,
      0.8,
    ).catch(() => {});
  }
};

// ---- your own recap headline (in place of "Your year at the window") ----
const yrTitle = () => (isSup() && (S.set.yrTitle || '').trim() ? S.set.yrTitle.trim().slice(0, 40) : t('ryOpen'));

// ---- postcards: a seen sight from the summary as an old picture postcard ----
async function postcardData(i, m) {
  const img = i.w?.img && i.w?.credit ? await loadImg(i.w.img) : null,
    d = new Date(i.at || m.date || Date.now());
  return {
    name: i.name,
    img,
    credit: img ? i.w.credit + ' · Wikimedia Commons' : '',
    hello: t('pcHello'),
    brand: 'Kuck',
    value: '1 ★',
    date: d.toLocaleDateString(loc(), { day: '2-digit', month: '2-digit', year: '2-digit' }),
    msg: [
      t('pcLine1'),
      `${m.from?.name || (m.title || '').split(' → ')[0] || ''} → ${m.to?.name || (m.title || '').split(' → ').at(-1) || ''}`,
      d.toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' }) + (i.at ? ' · ' + hm(d) : ''),
      '',
      '— Kuck',
    ],
  };
}
let PC_PREV = '';
const pcPrevDraw = () =>
  drawPostcard({
    name: 'Burg Eltz',
    img: null,
    credit: '',
    hello: t('pcHello'),
    brand: 'Kuck',
    value: '1 ★',
    date: '21.11.26',
    msg: [t('pcLine1'), 'Koblenz Hbf → Luxembourg', '21 Nov 2026 · 09:12', '', '— Kuck'],
  }).toDataURL('image/jpeg', 0.85);
const postcardPreview = () => (fontsOk ? (PC_PREV ||= pcPrevDraw()) : pcPrevDraw());

// ---- the passport: one stamp per country passed through (the first trip there, and how many trips) ----
function passportData(sample) {
  const seen = new Map();
  let home = null;
  const H = sample
    ? [
        { cc: ['LU', 'FR', 'DE'], date: Date.UTC(2026, 1, 4) },
        { cc: ['LU', 'DE'], date: Date.UTC(2026, 3, 2) },
        { cc: ['LU', 'FR', 'CH'], date: Date.UTC(2026, 5, 21) },
        { cc: ['BE', 'LU'], date: Date.UTC(2026, 7, 9) },
        { cc: ['DE', 'NL'], date: Date.UTC(2026, 9, 3) },
      ]
    : [...S.hist].sort((a, b) => (a.date || 0) - (b.date || 0));
  for (const h of H)
    for (const c of h.cc || []) {
      home ||= c;
      const e = seen.get(c);
      if (e) e.n++;
      else seen.set(c, { code: c, date: h.date, n: 1 });
    }
  const st = [...seen.values()].map(e => ({
    ...e,
    name: countryName(e.code, S.set.lang) || e.code,
    home: e.code === home,
    date: e.date
      ? new Date(e.date).toLocaleDateString(loc(), { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
      : '',
  }));
  return {
    title: t('ppTitle'),
    sub: t('ppSub'),
    brand: 'Kuck',
    stamps: st,
    homeW: t('ppHome').toUpperCase(),
    tripsW: n => t(n === 1 ? 'ppTrip1' : 'ppTrips', n).toUpperCase(),
  };
}
let PP_PREV = '';
const passportPic = sample =>
  fontsOk
    ? (PP_PREV ||= drawPassport(passportData(true)).toDataURL('image/jpeg', 0.85))
    : drawPassport(passportData(true)).toDataURL('image/jpeg', 0.85);
// one page per 9 countries (a page fits 9 stamps); each page can be shared as its own picture
VIEW.passport = () => {
  const P = passportData(),
    n = Math.max(1, Math.ceil(P.stamps.length / 9));
  return `${top(t('perkPassport'), S.ppFrom || 'miles')}
  ${
    P.stamps.length
      ? `${n > 1 ? `<p class="muted small mt">${t('ppPages', P.stamps.length, n)}</p>` : ''}${Array.from(
          { length: n },
          (
            _,
            k,
          ) => `<img class="ppimg mt rise" alt="${esc(t('ppTitle'))} ${k + 1}/${n}" src="${drawPassport(P, k).toDataURL('image/jpeg', 0.9)}">
    <button class="pill line center mt" data-a="sharePassport" data-pg="${k}">${I.share}${n > 1 ? t('ppSharePg', k + 1) : t('ppShare')}</button>`,
        ).join('')}`
      : `<p class="muted mt">${t('ppEmpty')}</p>`
  }`;
};

// A gentle question after every SUP_EVERY finished rides, to people who do not support Kuck yet. It comes once the
// ride's summary is done with (saved, or not saved), as a small window on the next screen, never during planning or a
// ride. "Not now" waits another SUP_EVERY rides; from the second time on, "Don't ask again" ends it for good. Simulated
// rides do not count.
const SUP_EVERY = 5;
function supCount(R) {
  if (R.sim || isSup() || S.set.supNever) return;
  S.set.supRides = (S.set.supRides || 0) + 1;
  if (S.set.supRides >= SUP_EVERY) {
    S.set.supRides = 0;
    S.set.supAsked = (S.set.supAsked || 0) + 1;
    S.supAsk = S.set.supAsked; // asked when this ride's summary is left
  }
  saveSet();
}
// a moment after the next screen has come in, so the window does not ride on the screen change
function supAskSoon() {
  if (!S.supAsk || isSup()) return;
  const n = S.supAsk;
  S.supAsk = 0;
  const show = (tries = 0) => {
    if (S.ride) return;
    if (popOpen()) return tries < 40 && setTimeout(() => show(tries + 1), 800); // after the window that is open
    let e = $('#pop');
    if (!e) {
      document.body.insertAdjacentHTML('beforeend', '<div id="pop" role="alertdialog" aria-modal="true" hidden></div>');
      e = $('#pop');
    }
    e.innerHTML = `<div class="popcard supq">${popIcon('heart')}<b>${t('supAskT')}</b><p>${t('supAskX')}</p><div class="row"><button class="pill line" data-a="supAskNo">${t('supAskLater')}</button><button class="pill dark" data-a="supAskYes">${t('supRow')}</button></div>${n > 1 ? `<button class="link supnever" data-a="supAskNever">${t('supAskNever')}</button>` : ''}</div>`;
    e.hidden = false;
  };
  setTimeout(show, 700);
}
// Leaving the window: a small lift first (anticipation), then it sinks and fades with the shade (slow out); the
// next step follows once it is gone.
function supAskClose(then) {
  const e = $('#pop'),
    c = e?.querySelector('.supq');
  if (!c || calm.matches) return (popClose(), then?.());
  if (c.classList.contains('out')) return;
  c.classList.add('out');
  e.classList.add('popout');
  setTimeout(() => {
    e.classList.remove('popout');
    popClose();
    then?.();
  }, 340);
}
Object.assign(ACT, {
  supAskYes() {
    supAskClose(() => go('support'));
  },
  supAskNo() {
    supAskClose();
  },
  supAskNever() {
    S.set.supNever = true;
    saveSet();
    supAskClose();
  },
});
