// Kuck · screens · settings · What the settings screens show: settings, ride, sound, kinds of sight, data, About, licences.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
Object.assign(VIEW, {
  // Settings: four rows; the details are one level down.
  settings() {
    const s = S.set,
      w = (k, v) =>
        ({
          alerts: { sound: 'sound', vibrate: 'vibrate', silent: 'silent' },
          music: { off: 'mOff', calm: 'mCalm', full: 'mFull' },
          density: { few: 'few', normal: 'normal', many: 'many' },
        })[k][v];
    const snd = [
      s.quiet ? t('quietOpt') : '',
      s.speak ? t('speak') : '',
      tellMode() === 'off' ? t('tNone') : '',
      s.vib ? t('vibOpt') : '',
      s.beep && tellMode() === 'off' ? t('beepOpt') : '',
      s.music !== 'off' ? `${t('music')}: ${t(w('music', s.music))}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const al = Object.entries(s.cats).filter(([, v]) => v === 1).length,
      ne = Object.entries(s.cats).filter(([, v]) => v === 2).length;
    const shw = [t(w('density', s.density)), al ? `${t('always')}: ${al}` : '', ne ? `${t('never')}: ${ne}` : '']
      .filter(Boolean)
      .join(' · ');
    const row = (to, title, sub) =>
      `<button class="opt" data-a="go" data-to="${to}"><span><b>${title}</b><small>${esc(sub)}</small></span><em>›</em></button>`;
    return `${top(t('settings'), S.ride ? 'ride' : 'home')}
    <div class="cap mt">${t('language')}</div>${seg(
      'lang',
      LANGS.map(l => [l, l.toUpperCase()]),
      s.lang,
    )}
    <div class="cap mt">${t('theme')}</div>${seg(
      'theme',
      [
        ['auto', t('thAuto')],
        ['light', t('thLight')],
        ['dark', t('thDark')],
      ],
      s.theme || 'auto',
    )}
    <div class="cap mt">${t('speedIn')}</div>${seg(
      'units',
      [
        ['kmh', 'km/h'],
        ['mph', 'mph'],
      ],
      mph() ? 'mph' : 'kmh',
    )}
    <div class="mt">${row('sound', t('soundT'), snd)}${row('filters', t('show'), shw)}${row('rideset', t('rideSetT'), t('rideSetSub'))}${toggle('quick', 'quickOpt', 'quickSub')}${row('data', t('dataT'), t(bkDue() ? 'dataSubDue' : 'dataSub', S.hist.length))}${row('about', t('aboutApp'), t('licences'))}</div>`;
  },
  // During the ride: the three technical switches
  rideset() {
    return `${top(t('rideSetT'), 'settings')}<div class="mt">${toggle('awake', 'awakeOpt', 'awakeSub')}${toggle('sensors', 'sensOpt', 'sensSub')}${toggle('saver', 'saverOpt', 'saverSub')}</div>`;
  },
  sound() {
    const s = S.set;
    if (s.quiet)
      return `${top(t('soundT'), 'settings')}<div class="mt">${toggle('quiet', 'quietOpt', 'quietSub')}</div><p class="note left sm">${t('vibSub')}</p><p class="note left sm">${t('quietNote')}</p>`;
    return `${top(t('soundT'), 'settings')}
    <div class="mt">${toggle('quiet', 'quietOpt', 'quietSub')}</div>
    <div class="cap mt">${t('tellT')}</div>${seg(
      'tell',
      [
        ['both', t('tBothL')],
        ['voice', t('tVoice')],
        ['melody', t('tMelody')],
        ['off', t('tNone')],
      ],
      tellMode(),
    )}<p class="note left sm">${t('tellSub')}</p>
    ${toggle('vib', 'vibOpt', 'vibSub')}${toggle('beep', 'beepOpt', 'beepSub')}
    ${toggle('special', 'special', 'specialSub')}${native() ? toggle('notes', 'noteOpt', 'noteSub') : ''}${native() && S.exactOff && S.set.notes !== false ? `<p class="avwhy">${t('exactOff')} <button class="link blue" data-a="exact">${t('exactBtn')}</button></p>` : ''}${toggle('across', 'acrossT', 'acrossS')}
    ${toggle('arrive', 'arrT', 'arrS')}
    ${
      s.arrive
        ? `<div class="cap mt">${t('arrMel')}</div>${seg(
            'arrMel',
            [
              ['rand', t('arrRand')],
              ['off', t('mOff')],
            ],
            s.arrMel === 'off' ? 'off' : 'rand',
          )}`
        : ''
    }
    ${s.arrive && s.arrMel !== 'off' ? `<div class="row arrpick"><button class="pill sm line arrplay" data-a="arrPlay">${t(S.arrOn ? 'stopPlay' : 'playArr')}</button></div>` : ''}
    ${
      s.music !== 'off'
        ? `<div class="cap mt">${t('music')}</div>${seg(
            'music',
            [
              ['calm', t('mCalm')],
              ['full', t('mFull')],
            ],
            s.music,
          )}<p class="note left sm">${t('musicSub')}</p>`
        : ''
    }
    ${
      s.speak
        ? `<label class="opt"><span><b>${t('voice')}</b><small>${t('voiceSub')}</small></span><select id="voice"><option value="">${t('defVoice')}</option></select></label>
    <div class="cap mt">${t('vSpeed')}</div>${seg(
      'rate',
      RATES.map(r => [String(r), r + '×']),
      String(rateOf(S.set.lang)),
    )}
    <div class="row vrow"><button class="pill line vtest" data-a="voiceTest">${I.play}${t('vTest')}</button><button class="pill line vtest" data-a="voiceNext">${t('vNext')}${I.next}</button></div>
    <details class="vlangs"><summary><b>${t('vOther')}</b><small>${t('vOtherSub')}</small><em>›</em></summary><div id="vlangs"></div></details>`
        : ''
    }`;
  },
  filters() {
    return `${top(t('show'), 'settings')}
    <div class="cap mt">${t('density')}</div>${seg(
      'density',
      [
        ['few', t('few')],
        ['normal', t('normal')],
        ['many', t('many')],
      ],
      S.set.density,
    )}
    ${toggle('aphoto', 'aPhotoOpt', 'aPhotoSub')}${toggle('repeat', 'repeatOpt', 'repeatSub')}${toggle('towns', 'townsOpt', 'townsSub')}${toggle('dark', 'darkOpt', 'darkSub')}${toggle('tunnels', 'tunOpt', 'tunSub')}
    <div class="cap mt">${t('kinds')}</div><p class="note left sm">${t('filtHelp')}</p>
    <div class="legend"><span><i class="dot blue-bg"></i>${t('always')}</span><span><i class="dot ring"></i>${t('normal')}</span><span><i class="dot black-bg"></i>${t('never')}</span></div>
    <div class="kinds mt">${CAT_KEYS.map(k => {
      const v = S.set.cats[k] || 0;
      return `<button class="kind c${v}" data-a="cat" data-k="${k}" aria-label="${t('c_' + k)}: ${t(['normal', 'always', 'never'][v])}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${CATG[k] || CATG.monuments}"/></svg><span>${t('c_' + k)}</span><i class="kdot"></i></button>`;
    }).join('')}</div>
    <p class="note left">${t('filtNote')}</p>
    <div class="mt"><button class="opt" data-a="go" data-to="hidden"><span><b>${t('hidT')}</b><small>${esc(t('hidSub', S.set.fb?.missed?.length || 0))}</small></span><em>›</em></button></div>`;
  },
  // "Couldn't see it" marks, newest first: each can be taken back so the sight is suggested again
  hidden() {
    const M = (S.set.fb?.missed || [])
        .map((m, i) => ({ m, i, at: Array.isArray(m) ? m[5] || 0 : -1 }))
        .sort((a, b) => b.at - a.at || b.i - a.i),
      icon = k =>
        `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${CATG[k] || CATG.monuments}"/></svg>`;
    const when = ts =>
      ts ? new Date(ts).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    return `${top(t('hidT'), 'filters')}<p class="lead mt">${t('hidLead')}</p>
    ${
      M.length
        ? `<ul class="hidlist mt">${M.map(({ m, i }) => {
            const a = Array.isArray(m),
              name = a && m[3] ? m[3] : t('hidNoName');
            return `<li data-id="${esc(a ? m[0] : m)}">${icon(a ? m[4] : '')}<span><b>${esc(name)}</b><small>${esc(a ? [t('c_' + m[4]), when(m[5])].filter(Boolean).join(' · ') : t('hidOld'))}</small></span><button class="pill line sm" data-a="unmiss" data-k="${i}" aria-label="${esc(t('unmiss') + ': ' + name)}">${t('unmiss')}</button></li>`;
          }).join('')}</ul>
    <button class="pill line wide mt" data-a="unmissAll">${t('unmissAll')}</button>`
        : `<p class="note mt">${t('hidNone')}</p>`
    }`;
  },
  // Your data: where it is kept, a backup file to take out of the app, and bringing one back in.
  data() {
    return `${top(t('dataT'), 'settings')}
    <p class="lead mt">${t('dataWhere')}</p>
    <div class="stats mt"><div><b>${S.hist.length}</b><small>${t('trips')}</small></div><div><b>${S.plans.length}</b><small>${t('saved')}</small></div><div><b>${S.hist.reduce((a, h) => a + (h.km || 0), 0)}</b><small>km</small></div></div>
    ${bkDue() ? `<div class="bkdue mt">${I.clock}<p>${t(S.set.bkAt ? 'bkDueOld' : 'bkDueNone', BK_DAYS)}</p></div>` : ''}
    <div class="bkstate mt"><p><span>${t('bkFile')}</span><b>${S.set.bkAt ? bkWhen(S.set.bkAt) : t('bkNever')}</b></p>${
      native() ? `<p><span>${t('safeCopy')}</span><b>${safeAt ? bkWhen(safeAt) : t('bkNever')}</b></p>` : ''
    }</div>
    <button class="pill dark wide mt" data-a="backup">${t('backupDo')}</button>
    <button class="pill line wide" data-a="restorePick">${t('restoreDo')}</button><input type="file" id="bkfile" accept=".json,application/json" hidden>
    <div class="mt">${toggle('previews', 'prevOpt', 'prevSub')}</div>
    <div class="cap mt">${t('bldCap')}</div>${seg(
      'bldMax',
      [
        ['0', t('bldOff')],
        ['20', '20 MB'],
        ['50', '50 MB'],
        ['100', '100 MB'],
        ['200', '200 MB'],
      ],
      String(S.set.bldMax ?? BLD_MAX),
    )}
    <p class="note left">${t('bldSub', mbText(bstore.usedNow()))}</p>
    ${bstore.usedNow() ? `<button class="pill line wide" data-a="bldClear">${t('bldClear')}</button>` : ''}
    <div class="cap mt">${t('memCap')}</div><p class="note left">${t('memSub', memN)}</p>
    ${memN ? `<button class="pill line wide" data-a="memForget">${t('memForget')}</button>` : ''}
    <div class="grow"></div><p class="note left">${t('dataNote')}</p>`;
  },
  about() {
    // the copyright year is this year, read when the page is shown (an old version shows the current year too)
    const who = 'Jonathan Hadji-Minaglou';
    return `${top(t('aboutApp'), 'settings')}
    <div class="abcard mt"><b>${NAME}${S.set.sup ? ` <span class="supmini">${I.heart}</span>` : ''}</b><small>${t('version')} ${VERSION}</small><p>${t('madeBy', who)}</p><a href="https://www.fmr.lu" target="_blank" rel="noopener">www.fmr.lu</a></div>
    <button class="opt mt" data-a="go" data-to="terms"><span><b>${t('termsT')}</b></span><em>›</em></button>
    <button class="opt" data-a="go" data-to="privacy"><span><b>${t('privacyT')}</b></span><em>›</em></button>
    <button class="opt" data-a="go" data-to="licences"><span><b>${t('licences')}</b></span><em>›</em></button>
    <button class="opt suprow" data-a="go" data-to="support"><span><b>${t('supRow')}</b><small>${t(S.set.sup ? 'supRowThanks' : 'supRowSub')}</small></span><em class="supic">${I.heart}</em></button>
    <button class="opt" data-a="introAgain"><span><b>${t('introAgain')}</b></span><em>›</em></button>
    ${toggle('sim', 'simOpt', 'simSub')}
    <a class="opt" href="${SOURCE_URL}" target="_blank" rel="noopener"><span><b>${t('srcCode')}</b><small>GPL-3.0 · ${esc(SOURCE_URL.replace('https://', ''))}</small></span><em>›</em></a>
    <div class="grow"></div><p class="note left">${t('motion')}</p><p class="note left sm">${t('rights', new Date().getFullYear(), who)}</p>`;
  },
  terms() {
    return legalHTML('terms');
  },
  privacy() {
    return legalHTML('privacy');
  },
  licences() {
    const row = (a, b, url) =>
      `<div class="lic"><b>${a}</b><small>${b}</small>${url ? `<a href="${url}" target="_blank" rel="noopener">${url.replace('https://', '')}</a>` : ''}</div>`;
    return `${top(t('licences'), 'about')}
    ${row('Trains and buses, their routes and stops', 'Transitous (MOTIS), run by volunteers · timetable data from many sources, listed here:', 'https://transitous.org/sources/')}
    ${row('Sights, towns, stations', 'Wikidata · CC0 · queried through the Wikidata Query Service')}
    ${row('Rivers, vineyards, tunnels, bridges; tracks when no timetable is available', '© OpenStreetMap contributors · Open Database Licence (ODbL) 1.0 · queried through the Overpass API or, when it does not answer, through QLever (University of Freiburg)', 'https://www.openstreetmap.org/copyright')}
    ${row('Weather along the route', 'Weather data by Open-Meteo.com · CC BY 4.0', 'https://open-meteo.com/')}
    ${row('Country borders', 'Made with Natural Earth · public domain', 'https://www.naturalearthdata.com/')}
    ${row('Station search', 'Photon by komoot, with Nominatim as fallback · data © OpenStreetMap contributors', 'https://photon.komoot.io')}
    ${row('Scenic lines', 'Kuck’s own selection: lines that published lists by travel guides, rail operators and tourist boards name as scenic, among them Interrail, Lonely Planet, National Geographic, Time Out, Rough Guides, Wanderlust, Euronews, VIA Rail, SNCF Connect, Deutsche Bahn, Visit Scotland, Visit Greece, Visit Nordic and USA Today 10Best · stations © OpenStreetMap contributors, found through Nominatim', 'https://www.interrail.com/en/plan-your-trip/tips-and-tricks/trains-europe/scenic-trains')}
    ${row('Texts', 'Wikipedia · CC BY-SA · every text links to its article')}
    ${row('Photos', 'Wikimedia Commons · author and licence are shown on every photo')}
    ${row('Orchestra sounds of the melodies', 'Versilian Studios Chamber Orchestra 2, Community Edition (VSCO 2 CE) by Sam Gossner · CC0 · real recordings of horn, strings, harp, organ, woodwinds, trombone, timpani and glockenspiel', 'https://github.com/sgossner/VSCO-2-CE')}
    ${row('Bell sounds of the melodies', 'Fluid R3 GM sound font by Frank Wen, via the MIDI.js sound fonts of Benjamin Gleitzman · CC BY 3.0 · church bells only · the melodies themselves are made on the phone', 'https://github.com/gleitz/midi-js-soundfonts')}
    ${row('Terrain heights', 'Terrain Tiles (Mapzen / Tilezen Joerd), hosted on the Registry of Open Data on AWS · sources and required attribution:', 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md')}
    ${row('Woods and houses beside the track', '© ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium · CC BY 4.0 · tiles served by VITO Terrascope', 'https://esa-worldcover.org')}
    ${row('Fonts', 'Inter, © 2016 The Inter Project Authors · Courier Prime, © 2015 The Courier Prime Project Authors · both under the SIL Open Font License 1.1, included with the app (full text below)', 'https://scripts.sil.org/OFL')}
    <details class="lic oft"><summary>SIL Open Font License 1.1 · Inter</summary><pre data-lic="OFL-Inter.txt"></pre></details>
    <details class="lic oft"><summary>SIL Open Font License 1.1 · Courier Prime</summary><pre data-lic="OFL-CourierPrime.txt"></pre></details>
    ${row('Sunrise and sunset', 'Calculated on your phone from date and position')}
    ${row('Software', 'Capacitor and its plugins: app, filesystem, haptics, local notifications, network, share (Ionic, MIT) · background geolocation, keep awake, text to speech (Capacitor Community, MIT) · ionfilesystem-android (Ionic, MIT) · mp4-muxer by Vanilagy (MIT), for the recap videos · Android libraries: AndroidX, Kotlin, kotlinx-coroutines, Apache Cordova, Guava, JetBrains annotations, JSpecify (Apache License 2.0) · Google Play services location (Android SDK License). The full licence texts:')}
    <details class="lic oft" id="ossd"><summary>${t('ossTexts')}</summary><pre data-big="licenses/third-party.txt"></pre></details>`;
  },
});
