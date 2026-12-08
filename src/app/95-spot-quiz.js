// Kuck · spot-quiz · The spotting card for children (tick off kinds of sights during the ride) and the quiz about a past ride.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- spotting card ----------
// What there is to find on this trip: for each kind of sight (towns apart) how many, four at most.
const SPOT_MAX = 4;
function spotGoals(p) {
  const n = {};
  for (const L of p?.legs || [])
    for (const x of L.sights || [])
      if (!isOff(L, x) && x.cat !== 'towns') n[x.cat] = Math.min(SPOT_MAX, (n[x.cat] || 0) + 1);
  return CAT_KEYS.filter(k => n[k]).map(k => [k, n[k]]);
}
VIEW.spot = () => {
  const p = S.plan,
    G = spotGoals(p),
    got = p?.spot || {},
    all = G.reduce((a, [, n]) => a + n, 0),
    have = G.reduce((a, [k, n]) => a + Math.min(n, got[k] || 0), 0),
    done = all > 0 && have === all,
    fresh = S.spotFresh; // just opened: the tiles come in one after the other
  S.spotFresh = false;
  return `${top(t('spotT'), S.spotFrom || 'trip')}
    <p class="note left sm">${t('spotSub')}</p>
    ${
      G.length
        ? `<div class="spotbar" role="img" aria-label="${t('spotN', have, all)}"><i style="width:${(100 * have) / all}%"></i></div>
    <div class="row sp spotn"><b>${done ? t('spotAll') : t('spotN', have, all)}</b>${have ? `<button class="link" data-a="spotReset">${t('spotReset')}</button>` : ''}</div>
    <div class="kinds spots mt">${G.map(([k, n], j) => {
      const g = Math.min(n, got[k] || 0);
      return `<button class="kind spotk${g >= n ? ' full' : ''}${fresh ? ' rise' : ''}" style="animation-delay:${Math.min(j, 10) * 0.05}s" data-a="spotTap" data-k="${k}" aria-label="${t('c_' + k)}: ${g} / ${n}"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${CATG[k] || CATG.monuments}"/></svg><span>${t('c_' + k)}</span><span class="pips">${Array.from({ length: n }, (_, i) => `<i class="${i < g ? 'on' : ''}"></i>`).join('')}</span></button>`;
    }).join('')}</div>${done ? `<div class="spotwin"><i>★</i><i>★</i><i>★</i></div>` : ''}`
        : `<p class="note left">${t('spotNone')}</p>`
    }`;
};
Object.assign(ACT, {
  spot() {
    closeMenu();
    S.spotFrom = S.screen === 'summary' ? 'summary' : 'trip';
    S.spotFresh = true;
    go('spot');
  },
  // One more of this kind found; a tap on a full tile empties it again (a slip of the finger). The tile changes where
  // it stands (the new circle pops, the bar grows); only the last one found draws the screen again, with the stars.
  spotTap(el) {
    const p = S.plan,
      k = el.dataset.k,
      G = spotGoals(p),
      n = Object.fromEntries(G)[k] || 0,
      g = Math.min(n, (p.spot ||= {})[k] || 0),
      now = g >= n ? 0 : g + 1;
    p.spot[k] = now;
    tapFb();
    if (S.plans.some(x => x.id === p.id)) savePlan(p);
    const all = G.reduce((a, [, m]) => a + m, 0),
      have = G.reduce((a, [q, m]) => a + Math.min(m, p.spot[q] || 0), 0);
    if (have === all || have === 0 || (now === 1 && have === 1) || $('.spotwin')) {
      go('spot', false); // drawn again (the button, the stars)
      el = $(`.spotk[data-k="${k}"]`);
      for (const e of document.querySelectorAll('.spotwin i')) e.style.animation = '';
    }
    // a redraw switches entrances off on everything: what changes now moves all the same
    for (const e of [el, ...el.querySelectorAll('*'), $('.spotn b')]) e.style.animation = '';
    el.style.animationDelay = '';
    el.querySelectorAll('.pips i').forEach((d, i) => {
      d.classList.toggle('on', i < now);
      d.classList.toggle('new', i === now - 1);
    });
    el.classList.toggle('full', now >= n);
    el.classList.remove('rise', 'bump');
    void el.offsetWidth; // so the little jump plays again on every tap
    el.classList.add('bump');
    $('.spotbar i').style.width = (100 * have) / all + '%';
    const line = $('.spotn b');
    if (have < all) line.textContent = t('spotN', have, all); // at the end the line says so itself
    line.classList.remove('tick');
    void line.offsetWidth;
    line.classList.add('tick'); // the count gives a small hop with it
    el.setAttribute('aria-label', `${t('c_' + k)}: ${now} / ${n}`);
  },
  spotReset() {
    S.plan.spot = {};
    if (S.plans.some(x => x.id === S.plan.id)) savePlan(S.plan);
    go('spot', false);
  },
});
// ---------- quiz about a past ride ----------
// The questions for the ride shown in the summary. Only sights marked as seen on that ride are asked about: one that
// was skipped, hidden in the dark, on the other side, or unticked afterwards never comes up. Photos and short
// descriptions are the ones the ride kept. Wrong names for "which was on this ride" are sights seen on other rides
// that are not in this ride's list at all (seen or not), so no wrong answer is half right.
const quizFor = (m, n = 5) => {
  const mine = new Set(m.items.map(i => i.name));
  return makeQuiz(
    m.items.filter(i => i.seen).map(i => ({ ...i, img: i.w?.img || i.img, credit: i.w?.credit, desc: i.w?.desc })),
    S.hist
      .filter(h => h !== m.src)
      .flatMap(h => (h.items || []).filter(i => i.seen).map(i => i.name))
      .filter(v => !mine.has(v)),
    Math.random,
    n,
  );
};
VIEW.quiz = () => {
  const Z = S.quiz,
    q = Z.qs[Z.i];
  if (!q)
    return `${top(t('quizT'), 'summary')}<div class="quizend"><div class="quizscore"><span id="qsc">0</span> / ${Z.qs.length}</div><h1 class="tight rise d1">${t('qScore', Z.right, Z.qs.length)}</h1><p class="note rise d2">${t(Z.right >= Z.qs.length * 0.6 ? 'qGreat' : 'qSoSo')}</p></div>
    <div class="grow"></div><div class="sumfoot"><div class="row gap"><button class="pill line center" data-a="quiz">${t('qAgain')}</button><button class="pill line center" data-a="quiz" data-n="10">${t('qLong')}</button></div><button class="cta" data-a="go" data-to="summary">${t('done')}</button></div>`;
  const text = {
      side: () => t('qSide', q.name),
      first: () => t('qFirst'),
      passed: () => t('qPassed'),
      count: () => t('qCount', t('c_' + q.cat)),
      built: () => t('qBuilt', q.name),
      photo: () => t('qPhoto'),
      desc: () => t('qDesc'),
    }[q.kind](),
    opt = v => (q.kind === 'side' ? t(v === 'L' ? 'left' : 'right') : String(v));
  return `${top(t('quizT'), 'summary')}
    <div class="quizbar" role="img" aria-label="${t('qOf', Z.i + 1, Z.qs.length)}"><i style="--from:${(100 * Z.i) / Z.qs.length}%;--to:${(100 * (Z.i + 1)) / Z.qs.length}%"></i></div>
    <div class="quizbody"><small class="cap">${t('qOf', Z.i + 1, Z.qs.length)} · ${esc(Z.title)}</small>
    <h1 class="tight quizq rise">${esc(text)}</h1>
    ${q.kind === 'photo' ? `<figure class="quizph rise d1"><img alt=""><figcaption>${esc(q.credit)}</figcaption></figure>` : ''}${q.kind === 'desc' ? `<p class="quizdesc rise d1">“${esc(q.desc.replace(/^./, c => c.toUpperCase()))}”</p>` : ''}
    <div class="quizopts${q.options.length === 4 && q.kind !== 'count' && q.kind !== 'built' ? '' : ' short'}">${q.options.map((v, i) => `<button class="quizopt rise" style="animation-delay:${0.14 + i * 0.07}s" data-a="quizPick" data-i="${i}">${esc(opt(v))}</button>`).join('')}</div></div>`;
};
// the question on screen; a photo comes from the phone's store (or the network). A photo that cannot be shown makes
// its question pointless: it is left out and the next one comes.
function quizShow(push) {
  const Z = S.quiz,
    q = Z.qs[Z.i];
  go('quiz', push, true);
  if (!q) {
    // the end: the score counts up to what was reached
    const el = $('#qsc'),
      t0 = performance.now(),
      step = now => {
        if (!el.isConnected) return;
        const u = Math.min(1, (now - t0) / 700);
        el.textContent = Math.round(Z.right * (1 - (1 - u) ** 3));
        if (u < 1) requestAnimationFrame(step);
      };
    if (calm.matches || !Z.right) el.textContent = Z.right;
    else requestAnimationFrame(step);
    return;
  }
  if (q.kind !== 'photo') return;
  const drop = () => {
    if (S.quiz !== Z || Z.qs[Z.i] !== q || S.screen !== 'quiz') return;
    Z.qs.splice(Z.i, 1);
    quizShow(false);
  };
  imgSrc(q.img)
    .then(src => {
      const im = S.quiz === Z && Z.qs[Z.i] === q && $('.quizph img');
      if (!im) return;
      im.onerror = drop;
      im.src = src;
    })
    .catch(drop);
}
Object.assign(ACT, {
  quiz(el) {
    const m = S.sum;
    S.quiz = { qs: quizFor(m, +el?.dataset?.n || 5), i: 0, right: 0, pick: null, title: m.title };
    quizShow(S.screen !== 'quiz');
  },
  // an answer: the right one is shown (the screen is not drawn again, so a photo stays), then the next question comes
  quizPick(el) {
    const Z = S.quiz,
      q = Z?.qs[Z.i];
    if (!q || Z.pick != null) return;
    Z.pick = +el.dataset.i;
    if (Z.pick === q.a) Z.right++;
    tapFb();
    document.querySelectorAll('.quizopt').forEach((b, i) => {
      b.classList.remove('rise'); // the coming-in is over: the mark has its own movement
      b.style.animationDelay = '';
      b.classList.add(i === q.a ? 'right' : i === Z.pick ? 'wrong' : 'dim');
      if (i === q.a || i === Z.pick)
        b.insertAdjacentHTML('beforeend', `<span class="qmark">${i === q.a ? I.check : I.x}</span>`);
    });
    // the question leaves (back a little, then off to the left) before the next one comes in from the right
    setTimeout(() => S.quiz === Z && S.screen === 'quiz' && $('.quizbody')?.classList.add('quizout'), 1150);
    setTimeout(
      () => {
        if (S.quiz !== Z || S.screen !== 'quiz') return;
        Z.i++;
        Z.pick = null;
        quizShow(false);
      },
      calm.matches ? 1300 : 1560,
    );
  },
});
