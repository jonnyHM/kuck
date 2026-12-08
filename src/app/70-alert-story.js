// Kuck · alert-story · The alert, the detail sheet of a sight, voice, and the storyteller (one story at a time).
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- alert + detail sheet ----------
function openAlert(x, auto, until) {
  const R = S.ride,
    sd = flip(x.side),
    e = wikiOf(x);
  R.alert = x;
  R.alertAuto = !!auto;
  // the photo, when the sight has one (saved with the trip, so offline too); the photo button hides or shows it, remembered
  alertEl.innerHTML = `<div class="row sp"><small class="cap" id="acap"></small><span class="row">${e?.img ? `<button class="ic aphb" data-a="aPhoto" aria-label="${t('aPhoto')}" aria-pressed="${S.set.aphoto !== false}">${I.photo}</button>` : ''}<button class="ic" data-a="dismiss" aria-label="${t('close')}">${I.x}</button></span></div>
  <div class="mid">${mine(x) ? '' : `<small class="cap across rise">${t('across')}</small>`}<div class="lookrow"><span class="pop">${I[sd](104)}</span><h1 class="rise d1">${t('look' + sd)}</h1></div><div class="nmrow"><div class="nmtx"><div class="rise d2 nm">${esc(label(x))}</div><div class="rise d3">${esc(alertHint(x))}</div></div>${e?.img ? `<figure class="aph rise d3" data-a="aZoom" role="button" aria-label="${t('aZoom')}"><img alt=""><figcaption>${esc(e.credit || '')}</figcaption></figure>` : ''}</div><div class="rise d3 afacts">${factChips(x)}</div></div>
  ${
    e
      ? `<div class="card rise d4"><p class="clamp2">${esc(e.extract)}</p><div class="row"><button class="pill" data-a="listen">${I.play}${t('listen')}</button><button class="pill ghost" data-a="more">${t('readMore')} →</button></div></div>`
      : wikiKey(x) && e !== null
        ? `<button class="pill ghost rise d4" data-a="more">${t('readMore')} →</button>`
        : ''
  }
  <p class="anext" id="anext" hidden aria-live="polite"></p><button class="cta inv" data-a="seenIt">${t(R.seen.has(x.id) ? 'close' : 'seenIt')}</button>${R.seen.has(x.id) ? '' : `<button class="link center missed" data-a="missedIt">${t('missedIt')}</button>`}`;
  alertEl.style.setProperty('--ox', sd === 'L' ? '0%' : sd === 'R' ? '100%' : '50%');
  alertEl.classList.toggle('nophoto', S.set.aphoto === false);
  alertEl.classList.remove('phzoom');
  alertEl.hidden = false;
  if (e?.img)
    imgSrc(e.img).then(src => {
      const im = R.alert === x && alertEl.querySelector('.aph img');
      if (!im) return;
      im.onerror = () => im.closest('.aph')?.remove();
      im.src = src;
    });
  requestAnimationFrame(fitPhoto);
  if (auto && !sheetEl.hidden) {
    sheetEl.hidden = true;
    sheetEl.classList.remove('small');
  } // the sight is now: it comes before an open article
  if (auto) {
    signal(x);
    tell(
      x,
      S.set.speak
        ? [
            ...(mine(x) ? [] : [t('across')]),
            t('look' + sd),
            ...(whereWord(x) ? [whereWord(x).replace(/^./, c => c.toUpperCase())] : []),
            label(x),
            ...(descOf(wikiOf(x), x) ? [descOf(wikiOf(x), x)] : []),
            ...factList(x),
          ].join('. ')
        : '',
      x.score >= 9,
      { until },
    );
  }
}
// The photo gets the room left on the screen. Where that is under 110 px (a small phone, the "Next" line showing),
// a strip would cut most of it away: it is shown whole instead, as a square beside the name.
function fitPhoto() {
  const f = alertEl.querySelector('.aph');
  if (!f || alertEl.hidden) return;
  alertEl.classList.remove('phthumb');
  const h = f.getBoundingClientRect().height;
  alertEl.classList.toggle('phthumb', h > 0 && h < 110);
}
addEventListener('resize', () => requestAnimationFrame(fitPhoto));

function closeAlert() {
  if (ST.cur?.x && ST.cur.x === S.ride?.alert) {
    cutStory();
    next();
  }
  alertEl.hidden = true;
  if (S.ride) {
    S.ride.alert = null;
    S.ride.key = '';
  }
}
// A photo that does not load: a kept copy is dropped and the web one tried; if that fails too, the photo area goes
// (no broken-picture sign) and so does its credit.
function photoFail() {
  const im = sheetEl.querySelector('.photo img');
  if (!im) return;
  im.onerror = () => {
    if (im.src.startsWith('blob:') && im.dataset.img) {
      store.del('img', im.dataset.img).catch(() => {});
      im.src = im.dataset.img;
      return;
    }
    const p = im.closest('.photo');
    im.remove();
    p?.querySelector('small')?.remove();
    p?.classList.add('none');
  };
}
async function openSheet(x, title) {
  if (S.sheetX !== x) S.readOn = null; // the long text is opened per place
  S.sheetX = x;
  S.sheetT = title;
  // opened ("Read more"): the three sentences "Listen" reads, then the story parts, which go on from the fourth, so nothing is there twice
  const draw = (e, src) => {
    const open = !!e && S.readOn === wikiKey(x);
    sheetEl.innerHTML = `<div class="photo ${e === undefined || (e?.img && !src) ? 'shimmer' : e?.img ? '' : 'none'}">${src ? `<img src="${src}" alt="" data-img="${esc(e.img)}">` : ''}<button class="ic round" data-a="closeSheet" aria-label="${t('back')}">${I.back}</button>${e?.credit ? `<small>${esc(e.credit)}</small>` : ''}</div>
    <div class="body sheet-in">${title ? `<small class="cap">${title}</small>` : x.side ? `<small class="side sm">${flip(x.side) === 'R' ? '' : I[flip(x.side)](16)}${sideWord(flip(x.side))}${flip(x.side) === 'R' ? I.R(16) : ''}</small>` : ''}
    <h1 class="tight">${esc(e?.title || label(x))}</h1>${factChips(x)}
    ${
      e
        ? `<div class="row gap wrap"><button class="pill dark" data-a="listen">${I.play}${t('listen')}</button>${e.more?.length === 0 ? '' : `<button class="pill line" data-a="story"${e.more === undefined ? ' data-net' : ''}>${storyLabel(x, e)}</button><button class="pill ghost playall" data-a="storyAll" hidden>${t('playAll')}</button>`}</div>${descOf(e, x) ? `<p class="desc">${esc(descOf(e, x))}</p>` : ''}<p class="${open ? 'fulltext' : 'clamp6'}">${esc(
            open && e.more?.length
              ? e.extract
                  .split(/(?<=[.!?])\s+/)
                  .slice(0, 3)
                  .join(' ')
              : e.extract,
          )}</p>${open ? (e.more || []).map((p, k) => `<p class="fulltext part" data-part="${k}">${esc(p)}</p>`).join('') : ''}${e.more?.length !== 0 || e.extract.length > 280 ? `<button class="link blue readon" data-a="readOn"${e.more === undefined ? ' data-net' : ''}>${t(open ? 'readLess' : 'readMore')}</button>` : ''}${foreign(e) ? `<p class="note left sm lang">${t('textIn', langName(e.lang), langName(S.set.lang))}</p>` : ''}<a class="link blue" data-net href="${esc(e.url)}" target="_blank" rel="noopener">${t('fullArticle')} →</a><small class="wlic">Wikipedia · <a data-net href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></small>`
        : e === undefined
          ? `<div class="sk-lines" aria-label="${t('loading')}"><i class="shimmer"></i><i class="shimmer"></i><i class="shimmer"></i><i class="shimmer w60"></i></div>`
          : `<p class="muted">${t('noText')}</p>`
    }
    <div class="grow"></div>${(L => (L && x.s0 != null && x.cat !== 'towns' && L.sights.includes(x) ? `<button class="pill line skipb" data-a="skipSight">${t(isOff(L, x) ? 'include' : 'skipIt')}</button><p class="note left sm">${t(isOff(L, x) ? 'skippedSub' : 'skipSub')}</p>` : ''))(legOf(x))}${e ? `<p class="note left">${t('textBy')}</p>` : ''}</div>`;
  };
  sheetEl.classList.remove('small');
  sheetEl.hidden = false;
  let e = wikiOf(x);
  draw(e);
  if (e === undefined && online()) {
    // text missing in this language: one request, then kept
    await fetchWiki([x], S.set.lang, wikiCache()).catch(() => {});
    e = wikiOf(x) ?? null;
    if (S.plan && !S.ride?.live) store.put('kv', 'plan:' + S.plan.id, S.plan);
  }
  if (foreign(e) && e.desc === undefined && x.wikidata && online()) {
    // a text stored before descriptions were kept: one small request, then kept
    e.desc = (await fetchDesc([x.wikidata], S.set.lang).catch(() => ({})))[x.wikidata] ?? undefined;
    if (e.desc !== undefined && S.plan && !S.ride?.live) store.put('kv', 'plan:' + S.plan.id, S.plan);
  }
  // the text arrived: shown only if this sight's sheet is still the one open (closed and a menu opened meanwhile: the
  // late text used to replace the menu)
  const mine = () => S.sheetX === x && !sheetEl.hidden && !!sheetEl.querySelector(':scope > .photo');
  if (mine()) {
    const src = e?.img ? await imgSrc(e.img) : '';
    if (mine()) {
      draw(e ?? null, src);
      photoFail();
    }
  }
  syncPlay();
}
// "look back": said only when the sight will not come into the natural line of sight. Facing forward, that is a sight
// already behind when its view begins. Facing backward, a sight that is still ahead of the train when its view ends.
// Everything else needs no word: one looks out and the sight comes past.
function whereWord(x) {
  const R = S.ride,
    r = R?.T?.r;
  if (!r?.lat || x.s0 == null) return '';
  const s0 = Math.max(R.T.s || 0, x.s0),
    w = R.back ? lookWhere(r, x, Math.max(s0, x.s1 ?? s0)) === 'ahead' : lookWhere(r, x, s0) === 'behind';
  return w ? t('hBack') : '';
}
// the small line of an alert: distance and height, where to look, and a low sun behind the sight
function alertHint(x) {
  const R = S.ride,
    r = R?.T?.r,
    p = [hint(x), whereWord(x)];
  if (r?.lat && x.s0 != null && sunOut(R.legs?.[R.i]) && againstSun(r, x, Math.max(R.T.s || 0, x.s0), Date.now()))
    p.push(t('hSun'));
  return p.filter(Boolean).join(' · ');
}
// Vibration says the side, so the phone can stay in the pocket: one long buzz = left, two short = right, three short =
// both sides; four quick ones = a stop is coming up. Times in ms: on, off, on, ...
const BUZZ = { L: [600], R: [220, 160, 220], B: [220, 160, 220, 160, 220], stop: [120, 100, 120, 100, 120, 100, 120] };
function buzz(p) {
  const P = native() ? Cap()?.Plugins : null;
  if (P?.Buzz) return void P.Buzz.pattern({ ms: p }).catch(() => {}); // the app's own plugin: one call for the whole pattern
  if (P?.Haptics) {
    let at = 0;
    p.forEach((ms, i) => {
      if (i % 2 === 0) setTimeout(() => P.Haptics.vibrate({ duration: ms }).catch(() => {}), at);
      at += ms;
    });
    return;
  }
  navigator.vibrate?.(p);
}
function signal(sight) {
  // vibration and the short beep are switched on and off on their own, apart from voice and melody. At a sight, a
  // supporter's chosen chime is the beep: it rings before the voice or melody (in run), or alone when both are off.
  if (S.set.vib) buzz(sight ? BUZZ[sight.side === 'B' ? 'B' : flip(sight.side)] || BUZZ.L : BUZZ.stop);
  if (!S.set.beep) return;
  if (sight && chimeKind()) {
    if (tellMode() === 'off') music.chime(chimeKind());
    return;
  }
  beep();
}
function beep() {
  // the standard short signal: two quick tones
  try {
    const A = (S.audio ||= new AudioContext());
    [660, 880].forEach((f, i) => {
      const o = A.createOscillator(),
        g = A.createGain();
      o.frequency.value = f;
      o.connect(g);
      g.connect(A.destination);
      const s = A.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.25, s + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.3);
      o.start(s);
      o.stop(s + 0.32);
    });
  } catch {
    /* no audio */
  }
}
// Voice "Automatic": the phone's best voice for the app's language, chosen by its name (exact variant first; online
// when connected). A voice picked by hand wins.
const VO = { lang: '', list: null };
async function voices() {
  const P = Cap()?.Plugins?.TextToSpeech,
    loc = LOCALE[S.set.lang];
  if (VO.list && VO.lang === loc) return VO.list;
  let list = [];
  try {
    list =
      native() && P
        ? (await P.getSupportedVoices()).voices.map((v, i) => ({
            i,
            name: v.name || v.voiceURI || '',
            lang: v.lang || '',
            local: v.localService,
          }))
        : [];
  } catch {
    /* none */
  }
  if (list.length) {
    VO.list = list;
    VO.lang = loc;
  }
  return list;
}
function rankVoices(list, loc, on) {
  const pre = loc.slice(0, 2).toLowerCase(),
    norm = x => String(x).toLowerCase().replace('_', '-');
  return list
    .filter(v => norm(v.lang).startsWith(pre) || norm(v.name).startsWith(pre))
    .map(v => {
      const n = norm(v.name),
        net = /network/.test(n) || v.local === false;
      return {
        ...v,
        net,
        sc:
          (norm(v.lang) === loc.toLowerCase() || n.startsWith(loc.toLowerCase()) ? 4 : 0) +
          (net ? (on ? 3 : -100) : 1) +
          (/-language$/.test(n) ? -1 : 0),
      };
    })
    .sort((a, b) => b.sc - a.sc || a.i - b.i);
}
async function autoVoice() {
  const r = rankVoices(await voices(), LOCALE[S.set.lang], online());
  return r[0] && r[0].sc > -50 ? r[0] : null;
}
// A Wikipedia text is in the app's language when an article exists, else in English, else in whatever language there is.
const foreign = e => !!e?.lang && e.lang !== S.set.lang;
// A place with no article in the user's language still gets one line: Wikidata's description, or its kind and nearest
// town.
function descOf(e, x) {
  if (!foreign(e)) return '';
  if (e.desc) return e.desc[0].toUpperCase() + e.desc.slice(1);
  const kind = x?.cat ? t('one_' + x.cat) : '';
  if (!kind || kind.startsWith('one_')) return '';
  const at = x.sMin ?? x.s0,
    town =
      at == null
        ? null
        : (legOf(x)?.towns || [])
            .map(w => ({ w, d: at < w.s0 ? w.s0 - at : at > w.s1 ? at - w.s1 : 0 }))
            .filter(o => o.d <= 3000)
            .sort((a, b) => a.d - b.d)[0]?.w;
  return town ? t('kindNear', kind, label(town)) : kind;
}
// the phone's own names for languages; some phones have none for Luxembourgish (they answer "lb"), so the app's own
const LBNAME = {
  en: 'Luxembourgish',
  de: 'Luxemburgisch',
  fr: 'Luxembourgeois',
  it: 'Lussemburghese',
  pt: 'Luxemburguês',
  lb: 'Lëtzebuergesch',
};
const langName = l => {
  let n = '';
  try {
    n = new Intl.DisplayNames([loc()], { type: 'language' }).of(l);
  } catch {
    /* none */
  }
  return n && n.toLowerCase() !== l ? n : l === 'lb' ? LBNAME[S.set.lang] || LBNAME.en : n || l;
};
const CAN = {};
async function canSpeak(l) {
  // does this phone have a voice for that language?
  if (l in CAN) return CAN[l];
  const P = Cap()?.Plugins?.TextToSpeech,
    tag = LOCALE[l] || l;
  let ok = false;
  try {
    if (native() && P) ok = !!(await P.isLanguageSupported({ lang: tag })).supported;
    else {
      const v = globalThis.speechSynthesis?.getVoices() || [];
      ok = v.some(x => x.lang.toLowerCase().startsWith(l));
    }
  } catch {
    ok = false;
  }
  return (CAN[l] = ok);
}
// reading speed, chosen per language (some voices speak fast, a foreign language is easier to follow a little slower)
const RATES = [0.8, 0.9, 1, 1.15, 1.3],
  rateOf = lg => (RATES.includes(+S.set.rates?.[lg]) ? +S.set.rates[lg] : 1);
async function speak(text, lg = S.set.lang) {
  const own = lg === S.set.lang;
  text = sayable(text, lg); // years, units and durations written the way they are said
  const P = Cap()?.Plugins?.TextToSpeech,
    lang = LOCALE[lg] || lg,
    rate = rateOf(lg);
  try {
    music.duck(true);
    if (native() && P) {
      await P.stop().catch(() => {});
      const vo = S.set.voices?.[lg],
        v = !own
          ? vo != null && vo !== ''
            ? { i: +vo }
            : null
          : S.set.voice !== ''
            ? { i: +S.set.voice }
            : await autoVoice(); // another language: the voice chosen for it, else the phone's own
      try {
        await P.speak({ text, lang, rate, ...(v ? { voice: v.i } : {}) });
      } catch (e) {
        if (!v?.net) throw e;
        VO.list = VO.list?.filter(x => x.i !== v.i) || null;
        await P.speak({ text, lang, rate });
      } // the online voice failed (no connection after all): the phone's own voice says it
    } else if (globalThis.speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = rate;
      const k = own ? S.set.voice : S.set.voices?.[lg],
        v = k != null && k !== '' ? speechSynthesis.getVoices()[+k] : null;
      if (v) u.voice = v;
      await new Promise(r => {
        u.onend = u.onerror = r;
        speechSynthesis.speak(u);
        setTimeout(r, 30000);
      });
    }
  } catch {
    /* no voice for this language on this phone */
  } finally {
    music.duck(false);
  }
}

// ---------- the story around a sight ----------
// Short facts from Wikidata ("Built 1180 · UNESCO World Heritage · 120 m high"), shown on the card and spoken.
function factList(x) {
  const f = x.fx || {},
    out = [],
    nf = n => n.toLocaleString(loc());
  if (f.whc) out.push(t('fWhc'));
  if (f.built) out.push(t('fBuilt', f.built < 0 ? t('bc', -f.built) : f.built));
  if (f.h && x.cat !== 'mountains') out.push(t('fHigh', nf(f.h)));
  if (f.pop && x.cat === 'towns') out.push(t('fPop', nf(f.pop)));
  return out;
}
const factChips = x => {
  const f = factList(x);
  return f.length ? `<div class="facts">${f.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : '';
};
// "Tell me more": the next part of the article, sentence by sentence; a sight coming up pauses it and "Continue story"
// goes on.
const storyAt = x => (S.storyAt ||= {})[wikiKey(x)] || 0;
const storyLeft = x => {
  const e = wikiOf(x);
  return e?.more ? e.more.length - storyAt(x) : 0;
}; // parts not started yet
// tell the next part of a sight's story (or what was left of a part cut off); all: then go on to the end
function storyGo(x, all) {
  const e = wikiOf(x),
    k = wikiKey(x),
    parts = e?.more;
  if (!parts?.length) return;
  const o = { prio: 100, music: false, story: k, lang: e.lang, all };
  if (S.storyRest?.k === k) {
    const r = S.storyRest.text;
    S.storyRest = null;
    tell(x, r, false, o);
    return syncPlay();
  }
  let i = storyAt(x);
  if (i >= parts.length) i = 0; // all of it was heard: it starts again
  S.storyAt[k] = i + 1;
  S.storyRest = null;
  tell(x, parts[i], false, o);
  syncPlay();
}
// The story button says what a tap does: the next part ("Tell me more · 2/3"), the rest of a part that was stopped
// ("Continue story"), or the story from the start once all of it was heard. While a part is being told it shows which.
const storyLabel = (x, e) => {
  const i = storyAt(x),
    n = e.more?.length,
    k = wikiKey(x);
  if (ST.cur?.story === k && ST.cur.x === x) return t('storyPart', Math.max(1, i), n || 1);
  return S.storyRest?.k === k
    ? `${I.play}${t('contStory')}`
    : n && i >= n
      ? `${I.play}${t('storyAgain')}`
      : `${I.play}${t('tellMore')}${n && i ? ` · ${i + 1}/${n}` : ''}`;
};
// ---------- the storyteller: one story at a time ----------
// A story is a melody with the voice over it. A more important one fades the current one out; otherwise it waits for
// the voice to end.
const ST = { wait: null, n: 0 };
{
  let cur = null;
  Object.defineProperty(ST, 'cur', {
    get: () => cur,
    set(v) {
      cur = v;
      queueMicrotask(syncPlay);
    },
  });
}
// the Listen button says what it does right now: "Listen", or "Stop" while something about this sight is being said
function syncPlay() {
  const x = !sheetEl.hidden ? S.sheetX : S.ride?.alert,
    on = !!ST.cur && !!x && ST.cur.x === x;
  const e = x && wikiOf(x); // the story button follows too: "Part 2 of 3" while it is told, then what a tap does next
  if (e && e.more !== undefined)
    for (const b of document.querySelectorAll('[data-a=story]')) {
      if (b.querySelector('.spin')) continue;
      b.innerHTML = storyLabel(x, e);
      b.disabled = !!ST.cur?.story && ST.cur.x === x;
    }
  {
    const k = x && ST.cur?.story && ST.cur.x === x ? storyAt(x) - 1 : -1;
    for (const p of document.querySelectorAll('#sheet [data-part]')) p.classList.toggle('now', +p.dataset.part === k);
  } // the part being told is marked in the text
  for (const b of document.querySelectorAll('[data-a=listen]')) {
    if (b.classList.contains('playing') === on) continue;
    b.classList.toggle('playing', on);
    b.innerHTML = (on ? I.stopSq : I.play) + t(on ? 'stopPlay' : 'listen');
  }
  // "Play all": while a part is told and more parts follow, and the rest is not already asked for
  const c = ST.cur,
    can = !!c?.story && !c.all && !c.cut && !!c.x && storyLeft(c.x) > 0;
  for (const b of document.querySelectorAll('#sheet [data-a=storyAll]')) {
    const h = !(can && c.x === S.sheetX);
    if (b.hidden !== h) b.hidden = h;
  } // only on a change: the watcher of 'hidden' calls this again
  nowPill(on);
}
// Something is being told or played but its page is not open (closed, or another screen): a small pill shows what,
// a tap on the name opens its page again, a tap on the square stops it (and what was waiting to be told after it).
function nowPill(shown) {
  let el = $('#nowp');
  const c = ST.cur,
    want = !!c && !shown && !c.cut;
  if (!want) {
    if (el && !el.hidden) {
      el.classList.remove('on');
      setTimeout(() => {
        if (!ST.cur || el.classList.contains('on') === false) el.hidden = true;
      }, 250);
    }
    return;
  }
  if (!el) {
    document.body.insertAdjacentHTML('beforeend', '<div id="nowp" hidden role="status"></div>');
    el = $('#nowp');
  }
  const name = c.x ? label(c.x) : 'Kuck';
  const all = !!c.story && !c.all && !!c.x && storyLeft(c.x) > 0,
    key = name + (all ? '+' : '');
  if (el.dataset.k !== key) {
    el.dataset.k = key;
    el.innerHTML = `<button class="np" data-a="nowOpen"><span class="wv" aria-hidden="true">${I.wave}</span><span class="nm">${esc(name)}</span></button>${all ? `<button class="all" data-a="storyAll">${t('playAll')}</button>` : ''}<button class="ic" data-a="nowStop" aria-label="${t('stopPlay')}">${I.stopSq}</button>`;
  }
  if (el.hidden) {
    el.hidden = false;
    void el.offsetWidth;
  }
  el.classList.add('on');
}
new MutationObserver(() => syncPlay()).observe(document.body, {
  subtree: true,
  attributes: true,
  attributeFilter: ['hidden'],
});
const nap = ms => new Promise(r => setTimeout(r, ms));
function stopVoice() {
  try {
    const P = Cap()?.Plugins?.TextToSpeech;
    if (native() && P) P.stop().catch(() => {});
    else globalThis.speechSynthesis?.cancel();
  } catch {
    /* no voice */
  }
}
function tell(x, text, full, o = {}) {
  // o.prio (default: the sight's score), o.until: when the sight leaves view (ms)
  const job = {
      x,
      text,
      full,
      prio: o.prio ?? x?.score ?? 0,
      until: o.until ?? Infinity,
      music: o.music,
      story: o.story,
      lang: o.lang,
      then: o.then,
      all: o.all,
    },
    c = ST.cur;
  if (!c) return run(job);
  if (c.story && !job.story) {
    c.yield = true;
    if (!ST.wait || job.prio > ST.wait.prio) ST.wait = job;
    return;
  } // a story makes room after its sentence
  if (job.prio >= c.prio + 2) {
    cutStory();
    ST.wait = null;
    ST.n++;
    const n = ST.n;
    return nap(700).then(() => {
      if (ST.n === n && !ST.cur) run(job);
    });
  }
  if (!ST.wait || job.prio > ST.wait.prio) ST.wait = job;
  if (c.voiced) handOver(c);
}
// Stopped in the middle of a story part (Stop, or the page was closed): what was not told yet is kept, from the
// sentence that was cut off, and the button offers "Continue story".
function cutStory() {
  const c = ST.cur;
  if (!c) return;
  c.cut = true;
  if (c.story && c.sn && c.si < c.sn.length) S.storyRest = { k: c.story, text: c.sn.slice(c.si).join(' ') };
  ST.cur = null;
  music.stop();
  stopVoice();
}
async function run(job) {
  const n = ++ST.n,
    gone = () => job.cut || ST.n !== n;
  ST.cur = job;
  if (job.x && chimeKind() && S.set.beep && tellMode() !== 'off') {
    await music.chime(chimeKind());
    if (gone()) return;
  } // the supporter's chime first, in place of the beep
  const t0 = Date.now(),
    m =
      S.set.music !== 'off' && job.x && job.music !== false && job.until - t0 > 8000
        ? await music.play(job.x, job.full && S.set.music === 'full')
        : 0;
  if (gone()) return;
  if (job.story) {
    const sn = (job.sn = job.text.split(/(?<=[.!?])\s+/));
    job.si = 0;
    for (let i = 0; i < sn.length; i++) {
      job.si = i;
      if (job.yield) {
        S.storyRest = { k: job.story, text: sn.slice(i).join(' ') };
        const b = $('[data-a=story]'),
          e = job.x && wikiOf(job.x);
        if (b && e && S.sheetX === job.x) {
          b.innerHTML = storyLabel(job.x, e);
          b.disabled = false;
        }
        break;
      }
      await speak(sn[i], job.lang);
      if (gone()) return;
      job.si = i + 1;
    }
    // the whole story was asked for ("Play all", or a long press on "Tell me more"): the next part follows after a breath
    if (job.all && !job.yield && job.x && storyLeft(job.x) > 0) {
      await nap(700);
      if (gone()) return;
      ST.cur = null;
      return storyGo(job.x, true);
    }
  } else if (job.text) {
    await nap(m ? 1600 : 0);
    if (gone()) return;
    await speak(job.text);
    if (gone()) return;
    if (job.then) {
      await speak(job.then.text, job.then.lang);
      if (gone()) return;
    }
  }
  job.voiced = true;
  if (ST.wait) return handOver(job);
  await nap(Math.max(0, t0 + m * 1000 - Date.now()));
  if (gone()) return;
  ST.cur = null;
  next();
}
function handOver(job) {
  // the voice is done: let the melody fade, then the waiting story
  if (job.handing) return;
  job.handing = true;
  music.stop();
  nap(900).then(() => {
    if (ST.cur === job) {
      ST.cur = null;
      next();
    }
  });
}
function next() {
  const w = ST.wait;
  ST.wait = null;
  if (w && Date.now() < w.until - 2000) run(w);
}
globalThis.__kuck = {
  wagon: (k, c, c2) => wagonSVG(k, c, c2),
  loco: () => LOCO,
  tell,
  ST,
  G,
  speak: (a, b) => speak(a, b),
  rideView: () => rideView(),
  timeAt: (L, x) => timeAt(L, x),
  openSheet: x => openSheet(x),
  openAlert: (x, auto) => openAlert(x, auto),
  go: (a, b) => go(a, b),
  rankVoices,
  softDelete: id => softDelete(id),
  JOBS,
  dl,
  loadWiki: p => loadWiki(p),
  playJob: j => playJob(j),
  finds: (P, e) => finds(P, e),
  get wm() {
    return WM;
  },
  wmDraw: () => drawWmap(),
  noteAhead: () => noteAhead(),
  lockNote: (x, dt) => lockNote(x, dt),
}; // for the tests

async function toggleOff(x) {
  const L = legOf(x);
  if (!L) return;
  L.off ||= {};
  if (L.off[x.id]) delete L.off[x.id];
  else L.off[x.id] = 1;
  if (S.plan && !S.ride?.live) await savePlan(S.plan);
  if (S.ride) {
    if (S.ride.alert === x) closeAlert();
    S.ride.key = '';
  }
  if (S.screen === 'trip') go('trip', false);
  toast(`${I.check} ${t(L.off[x.id] ? 'skipDone' : 'inclDone', esc(label(x)))}`);
  setTimeout(() => toast(), 2200);
}
(() => {
  // trip screen: swipe a sight sideways (either way) to skip it, swipe again to include it; it follows the finger
  let li = null,
    x0 = 0,
    y0 = 0,
    dx = 0,
    lock = null;
  const back = e => {
    e.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1), opacity .25s';
    e.style.transform = '';
    e.style.opacity = '';
  };
  document.addEventListener(
    'touchstart',
    e => {
      li = S.screen === 'trip' && sheetEl.hidden ? e.target.closest?.('.later.tap li') : null;
      if (!li) return;
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      dx = 0;
      lock = null;
      li.style.transition = 'none';
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    e => {
      if (!li) return;
      const p = e.touches[0],
        mx = p.clientX - x0,
        my = p.clientY - y0;
      if (lock == null && Math.abs(mx) + Math.abs(my) > 10) lock = Math.abs(mx) > Math.abs(my) * 1.3 ? 'x' : 'y';
      if (lock !== 'x') return;
      dx = mx;
      li.style.transform = `translateX(${dx * 0.8}px)`;
      li.style.opacity = Math.abs(dx) > 80 ? 0.45 : 1;
    },
    { passive: true },
  );
  document.addEventListener('touchcancel', () => {
    if (li) {
      back(li);
      li = null;
    }
  });
  document.addEventListener('touchend', () => {
    if (!li) return;
    const e = li;
    li = null;
    back(e);
    if (lock !== 'x') return;
    S.swiped = Date.now(); // a swipe is not a tap
    const x = S.plan?.legs[S.legI]?.sights[+e.dataset.i];
    if (Math.abs(dx) > 80 && x) {
      try {
        Cap()?.Plugins?.Haptics?.impact?.({ style: 'LIGHT' });
      } catch {
        /* no haptics */
      }
      setTimeout(() => toggleOff(x), 120);
    }
  });
})();
