// Kuck · intro · The first-run introduction: three pages, the last one explains location before Android asks for it.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- intro ----------
// Shown once, at the first start (S.set.intro is set when it is finished or skipped). About → "Show the introduction
// again" opens it once more and comes back to About. Automated browsers skip it unless the address ends in #intro,
// so the other UI tests start on the home screen as before.
const wantIntro = () => !S.set.intro && (!navigator.webdriver || location.hash === '#intro');
// The pictures: black lines, one blue, like the rest of the app. Each one moves slowly; reduced motion stops them.
const INTRO_ART = [
  // 1 · a train window: the landscape passes, the castle comes by, the blue arrow says which side
  `<svg viewBox="0 0 300 190" aria-hidden="true"><defs><clipPath id="iwin"><rect x="34" y="24" width="232" height="132" rx="26"/></clipPath></defs>
    <rect x="34" y="24" width="232" height="132" rx="26" class="i-sky"/>
    <g clip-path="url(#iwin)"><g class="i-pan">${[0, 300]
      .map(
        o => `<g transform="translate(${o})">
      <path d="M0 128 Q40 96 86 112 T170 104 T300 128 V190 H0Z" class="i-hill2"/>
      <path d="M0 140 Q60 112 120 130 T240 124 T300 140 V190 H0Z" class="i-hill"/>
      <path d="M150 118 v-24 h6 v6 h6 v-6 h6 v6 h6 v-6 h6 v24 M162 96 v-14 l6 -8 l6 8 v14" class="i-castle"/>
      <path d="M0 148 Q70 138 150 146 T300 148" class="i-river"/></g>`,
      )
      .join('')}</g></g>
    <rect x="34" y="24" width="232" height="132" rx="26" class="i-frame"/>
    <g class="i-side"><circle cx="18" cy="90" r="14"/><path d="M23 90 H12 M17 84 l-6 6 l6 6"/></g></svg>`,
  // 2 · planning: the route draws itself, the sights pop up along it, then the tick: saved for the trip offline
  `<svg viewBox="0 0 300 190" aria-hidden="true">
    <path d="M40 150 C90 150 80 60 140 70 S200 140 260 40" class="i-route"/>
    <circle cx="40" cy="150" r="7" class="i-end"/><circle cx="260" cy="40" r="7" class="i-end"/>
    ${[
      [96, 96, 1],
      [168, 92, 2],
      [222, 84, 3],
    ]
      .map(
        ([x, y, k]) =>
          `<g class="i-pin p${k}" style="transform-origin:${x}px ${y}px"><path d="M${x} ${y} c-9 -10 -12 -14 -12 -20 a12 12 0 0 1 24 0 c0 6 -3 10 -12 20z"/><circle cx="${x}" cy="${y - 20}" r="4"/></g>`,
      )
      .join('')}
    <g class="i-tick" style="transform-origin:250px 148px"><circle cx="250" cy="148" r="20"/><path d="M240 148 l7 7 l13 -14"/></g></svg>`,
  // 3 · location: the train follows the track, its position pulses, the bell rings with the phone locked
  `<svg viewBox="0 0 300 190" aria-hidden="true">
    <path id="itrk" d="M20 150 C80 150 100 70 160 80 S250 140 290 60" class="i-track"/>
    <path d="M20 150 C80 150 100 70 160 80 S250 140 290 60" class="i-ties"/>
    <g class="i-dot"><circle r="18" class="i-ring"/><circle r="18" class="i-ring r2"/><circle r="8" class="i-me"/></g>
    <g class="i-phone"><rect x="214" y="132" width="40" height="52" rx="8"/><path d="M228 160 v-5 a6 6 0 0 1 12 0 v5 M225 160 h18 v10 h-18z" class="i-lock"/></g>
    <g class="i-bell" style="transform-origin:268px 120px"><path d="M258 134 v-10 a10 10 0 0 1 20 0 v10 l3 4 h-26z M264 141 a4 4 0 0 0 8 0"/></g></svg>`,
];
VIEW.intro = () => {
  const P = [
    ['i1T', 'i1P'],
    ['i2T', 'i2P'],
    ['i3T', 'i3P'],
  ];
  const NAMES = { en: 'English', de: 'Deutsch', fr: 'Français', it: 'Italiano', pt: 'Português', lb: 'Lëtzebuergesch' };
  // the app's language, chosen here at the start (the same setting as in Settings); each name in its own language
  const pick = `<label class="ilang"><select id="ilang" aria-label="Language · Sprache · Langue">${LANGS.map(l => `<option value="${l}" ${l === S.set.lang ? 'selected' : ''}>${NAMES[l]}</option>`).join('')}</select></label>`;
  return `<header class="top">${pick}<button class="link muted" data-a="introDone" id="iskip">${t('introSkip')}</button></header>
  <div class="itrack" id="itrack">${P.map(([h, p], i) => `<section class="islide" aria-label="${i + 1} / 3"><div class="iart">${INTRO_ART[i]}</div><h1>${t(h)}</h1><p class="ip">${t(p)}</p></section>`).join('')}</div>
  <div class="idots" aria-hidden="true"><i class="on"></i><i></i><i></i></div>
  <button class="cta" data-a="introNext" id="inext">${t('introNext')}</button>
  <button class="link center muted" data-a="introDone" id="ilater" hidden>${t('introLater')}</button>`;
};
AFTER.intro = () => {
  for (const e of app.querySelectorAll('[style*=animation]')) e.style.animation = ''; // a redraw (new language) keeps the pictures moving
  const tr = $('#itrack');
  let at = -1;
  const page = () => Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
  const show = async () => {
    const i = page();
    if (i === at) return;
    at = i;
    app.querySelectorAll('.idots i').forEach((d, k) => d.classList.toggle('on', k === i));
    tr.querySelectorAll('.islide').forEach((s, k) => {
      s.classList.toggle('here', k === i);
      s.toggleAttribute('inert', k !== i);
    });
    const last = i === 2,
      b = $('#inext');
    $('#iskip').hidden = last;
    $('#ilater').hidden = !last;
    b.dataset.a = last ? 'introLoc' : 'introNext';
    b.textContent = t(last ? 'introAllow' : 'introNext');
    // location already allowed (the introduction opened again from About): nothing to ask, just finish
    if (last) {
      const st = await navigator.permissions?.query?.({ name: 'geolocation' }).catch(() => null);
      if (st?.state === 'granted' && page() === 2) {
        b.textContent = t('introDoneBtn');
        $('#ilater').hidden = true;
      }
    }
  };
  tr.addEventListener('scroll', () => requestAnimationFrame(show), { passive: true });
  $('#ilang').addEventListener('change', e => {
    // new language: the same page again, its words in the new language
    const i = page();
    S.set.lang = e.target.value;
    setLang(S.set.lang);
    saveSet();
    go('intro', false);
    const n = $('#itrack');
    n.scrollLeft = i * n.clientWidth;
  });
  show();
};
const introEnd = () => {
  S.set.intro = 1;
  saveSet();
  const to = S.introFrom || 'home';
  S.introFrom = null;
  delete BACK.intro;
  go(to);
};
Object.assign(ACT, {
  introNext() {
    const tr = $('#itrack');
    tr.scrollTo({
      left: (Math.round(tr.scrollLeft / tr.clientWidth) + 1) * tr.clientWidth,
      behavior: calm.matches ? 'auto' : 'smooth',
    });
  },
  introDone: introEnd,
  // the disclosure has been read on this page; now Android's own question (the answer is the user's consent)
  introLoc(el) {
    el.disabled = true;
    el.textContent = t('locating');
    if (!navigator.geolocation) return introEnd();
    navigator.geolocation.getCurrentPosition(
      p => {
        S.here = { lat: p.coords.latitude, lon: p.coords.longitude, t: Date.now() };
        introEnd();
      },
      () => introEnd(),
      { enableHighAccuracy: false, timeout: 3000, maximumAge: 600000 },
    );
  },
  introAgain() {
    S.introFrom = 'about';
    BACK.intro = 'about';
    go('intro');
  },
});
