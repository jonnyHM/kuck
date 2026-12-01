// Kuck · actions · settings · Changing a setting or a kind of sight.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
Object.assign(ACT, {
  // the stored buildings and what the app learned about the map servers are deleted
  bldClear() {
    ask(
      t('bldClearQ', mbText(bstore.usedNow())),
      t('bldClearYes'),
      async () => {
        await bstore.clear();
        learned.clear();
        go(S.screen, false);
      },
      t('keepIt'),
      'trash',
    );
  },
  // the remembered routes (places found along a line, with their checks) are deleted; trips and history stay
  memForget() {
    ask(
      t('memForgetQ', memN),
      t('memForgetYes'),
      async () => {
        await memClear();
        go(S.screen, false);
      },
      t('keepIt'),
      'trash',
    );
  },
  set(el) {
    const lang = el.dataset.k === 'lang' && S.set.lang !== el.dataset.v;
    if (el.dataset.k === 'rate') {
      (S.set.rates ||= {})[S.set.lang] = +el.dataset.v;
      saveSet();
      return go(S.screen, false);
    } // reading speed of the app's language
    if (el.dataset.k === 'tell') {
      const v = el.dataset.v;
      if (S.set.music !== 'off') S.set.mlevel = S.set.music;
      S.set.speak = v === 'both' || v === 'voice';
      S.set.music = v === 'both' || v === 'melody' ? S.set.mlevel || 'calm' : 'off';
      saveSet();
      return go(S.screen, false);
    }
    if (el.dataset.k === 'music' && el.dataset.v !== 'off') S.set.mlevel = el.dataset.v; // calm or full is remembered while the melody is off
    S.set[el.dataset.k] = el.dataset.v;
    if (el.dataset.k === 'theme') applyTheme();
    if (el.dataset.k === 'density') rechooseSoon();
    if (el.dataset.k === 'bldMax')
      setTimeout(() => bstore.flush().then(() => S.screen === 'data' && go('data', false)), 0); // a lower limit makes room at once
    if (lang) {
      setLang(S.set.lang);
      if (S.plan && needsTexts(S.plan)) textsPlan(S.plan.id);
    }
    saveSet();
    if (!lang || calm.matches) return go(S.screen, false); // stay on the screen (and at the scroll position) you are on
    const words = () =>
      app.querySelectorAll('.cap, .opt > span, .opt > em, .top .link, .note, .seg:not(:first-of-type) button, .legend');
    const out = [...words()].map(e =>
      e.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-3px)', filter: 'blur(2px)' }], {
        duration: 110,
        easing: 'ease-in',
        fill: 'forwards',
      }),
    );
    Promise.all(out.map(a => a.finished)).then(() => {
      if (S.screen !== 'settings') return;
      go('settings', false);
      [...words()].forEach((e, i) =>
        e.animate(
          [
            { opacity: 0, transform: 'translateY(4px)', filter: 'blur(2px)' },
            { opacity: 1, transform: 'none', filter: 'none' },
          ],
          { duration: 260, delay: Math.min(i, 14) * 14, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' },
        ),
      );
    });
  },
  cat(el) {
    const k = el.dataset.k;
    S.set.cats[k] = ((S.set.cats[k] || 0) + 1) % 3;
    saveSet();
    go('filters', false);
    rechooseSoon();
  },
});
