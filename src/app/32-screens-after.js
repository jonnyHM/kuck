// Kuck · screens · after · What runs once a screen is drawn (AFTER): licence texts, ride, summary, history, trip.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
const AFTER = {
  licences() {
    const d = $('#ossd');
    d?.addEventListener('toggle', () => {
      const p = d.querySelector('[data-big]');
      if (d.open && !p.textContent)
        fetch(p.dataset.big)
          .then(r => r.text())
          .then(x => {
            p.textContent = x;
          })
          .catch(() => {});
    });
    for (const p of document.querySelectorAll('[data-lic]'))
      fetch('fonts/' + p.dataset.lic)
        .then(r => r.text())
        .then(x => {
          p.textContent = x;
        })
        .catch(() => {});
  },
  ride() {
    renderRide(true);
  },
  summary() {
    const late = S.sum?.arrived && !S.sum.saved ? 3550 : 0;
    if (late)
      setTimeout(() => {
        if ($('.ar-end')) thump();
      }, 2850);
    setTimeout(() => {
      countUp($('#sumN'), +$('#sumN')?.dataset.n, 900);
      setTimeout(() => $('#sumN')?.classList.add('cpop'), 900);
    }, late);
    trainIn($('.artrain'));
    for (const im of app.querySelectorAll('img[data-img]'))
      imgSrc(im.dataset.img).then(src => {
        im.onerror = () => im.closest('figure')?.remove();
        im.src = src;
      });
    sumMap();
  },
  history(again) {
    // the figures count up only when the screen is opened, not on every tap inside it
    if (!again) for (const b of app.querySelectorAll('.stats b')) countUp(b, +b.textContent);
    drawWmap(true);
  },
  async sound() {
    // list the voices this phone has for the chosen language
    const sel = $('#voice');
    if (!sel) {
      if (S.vtest) {
        S.vtest = 0;
        stopVoice();
      }
      return;
    }
    vtestBtn(!!S.vtest);
    const P = Cap()?.Plugins?.TextToSpeech;
    let list = [];
    try {
      list =
        native() && P
          ? await voices()
          : (speechSynthesis?.getVoices() || []).map((v, i) => ({ i, name: v.name, lang: v.lang }));
    } catch {
      /* none */
    }
    const auto = native() ? await autoVoice() : null;
    if (auto) sel.options[0].textContent = `${t('defVoice')} · ${auto.name}`;
    // the phone names its voices technically and does not say what they sound like: they are numbered, the name follows
    rankVoices(list, LOCALE[S.set.lang], true).forEach((v, n) =>
      sel.insertAdjacentHTML(
        'beforeend',
        `<option value="${v.i}" ${String(v.i) === String(S.set.voice) ? 'selected' : ''}>${t('vN', n + 1)} · ${esc(v.name)}${v.net ? ' · ' + t('vOnline') : ''}</option>`,
      ),
    );
    sel.onchange = () => {
      S.set.voice = sel.value;
      saveSet();
    };
    // other languages: one row each where the phone has voices for it; nothing chosen = the phone's own voice
    const box = $('#vlangs');
    if (!box) return;
    const ls = VLANGS.filter(l => l !== S.set.lang),
      has = l => rankVoices(list, LOCALE[l] || l, true).length > 0,
      none = ls.filter(l => !has(l));
    box.innerHTML =
      ls
        .filter(has)
        .map(l => {
          const vs = rankVoices(list, LOCALE[l] || l, true);
          return `<div class="vl"><span><b>${esc(langName(l))}</b></span>${
            vs.length
              ? `<select id="voice-${l}" data-l="${l}" aria-label="${esc(langName(l))}"><option value="">${t('defVoice')}</option>${vs.map((v, n) => `<option value="${v.i}" ${String(v.i) === String(S.set.voices?.[l] ?? '') ? 'selected' : ''}>${t('vN', n + 1)} · ${esc(v.name)}${v.net ? ' · ' + t('vOnline') : ''}</option>`).join('')}</select>
        <select class="rate" data-r="${l}" aria-label="${t('vSpeed')} · ${esc(langName(l))}">${RATES.map(r => `<option value="${r}" ${r === rateOf(l) ? 'selected' : ''}>${r}×</option>`).join('')}</select><button class="ic sm" data-a="voiceTest" data-l="${l}" aria-label="${t('vTest')}">${I.play}</button><button class="ic sm" data-a="voiceNext" data-l="${l}" aria-label="${t('vNext')}">${I.next}</button>`
              : ''
          }</div>`;
        })
        .join('') +
      (none.length ? `<p class="note left sm">${t('vNone')}: ${none.map(l => esc(langName(l))).join(', ')}</p>` : '');
    for (const s of box.querySelectorAll('select[data-l]'))
      s.onchange = () => {
        (S.set.voices ||= {})[s.dataset.l] = s.value;
        saveSet();
      };
    for (const s of box.querySelectorAll('select[data-r]'))
      s.onchange = () => {
        (S.set.rates ||= {})[s.dataset.r] = +s.value;
        saveSet();
      };
    vtestBtn(!!S.vtest);
  },
  trip() {
    wxFor(S.plan, S.legI);
    $('.parts .c1')?.scrollIntoView({ inline: 'center', block: 'nearest' }); // the chosen train's tab is in sight
    const d = $('#dep');
    if (d)
      d.onchange = () => {
        const [h, m] = d.value.split(':').map(Number),
          x = new Date();
        x.setHours(h, m, 0, 0);
        S.dep = x;
        go('trip', false);
      };
  },
};

// the ride's own little map: its line over the countries, the sights seen as dots
function sumMap() {
  const c = $('#summap');
  if (!c) return;
  c.style.width = c.style.height = '0';
  const r = c.parentElement.getBoundingClientRect(),
    d = devicePixelRatio || 1;
  c.width = r.width * d;
  c.height = r.height * d;
  c.style.width = r.width + 'px';
  c.style.height = r.height + 'px';
  const g = c.getContext('2d');
  g.scale(d, d);
  drawTrips(g, { x: 0, y: 0, w: r.width, h: r.height }, [S.sum], mapPal(), 1).catch(() => {});
}
// a turned phone: maps drawn for the old shape are drawn again
matchMedia('(orientation: landscape)').addEventListener('change', () =>
  setTimeout(() => {
    if (!sheetEl.hidden && sheetEl.querySelector('.mapv')) drawMap();
    if (S.screen === 'summary') sumMap();
    if (S.screen === 'history') drawWmap(true);
  }, 300),
);
