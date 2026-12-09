// Kuck · navigation · Moving between screens: transitions, theme, back.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- navigation ----------
const BACK = {
  quiz: 'summary',
  perks: 'support',
  rideset: 'settings',
  support: 'about',
  gen: 'home',
  trip: 'home',
  history: 'home',
  filters: 'settings',
  hidden: 'filters',
  sound: 'settings',
  about: 'settings',
  data: 'settings',
  licences: 'about',
  terms: 'about',
  privacy: 'about',
  summary: 'home',
  year: 'history',
  miles: 'history',
};
// Screen changes: the old screen slides away while the new one slides in; elements with the same data-vt on both
// screens travel to their new place.
const DEPTH = {
  perks: 4,
  rideset: 2,
  passport: 4,
  support: 3,
  home: 0,
  history: 1,
  settings: 1,
  gen: 1,
  trip: 2,
  filters: 2,
  sound: 2,
  about: 2,
  data: 2,
  licences: 3,
  terms: 3,
  privacy: 3,
  intro: 3,
  year: 2,
  miles: 2,
  ride: 3,
  summary: 4,
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// Theme: light, dark, or the phone's own setting ("auto"). Dark is the class "dk" on <html>; the colours are in the CSS.
const sysDark = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dk = S.set.theme === 'dark' || ((S.set.theme || 'auto') === 'auto' && sysDark.matches);
  document.documentElement.classList.toggle('dk', dk);
  if (typeof applyAccent === 'function') applyAccent();
  try {
    localStorage.setItem('kuck-theme', S.set.theme || 'auto');
  } catch {
    /* private mode */
  }
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', dk ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dk ? '#121212' : '#F7F7F5');
  // the strip behind the phone's status bar (and the navigation bar) takes the same background
  if (native())
    Cap()
      ?.Plugins?.KeepAlive?.bars?.({ color: dk ? '#121212' : '#F7F7F5', dark: dk })
      ?.catch?.(() => {});
}
sysDark.addEventListener?.('change', () => applyTheme());
// play: a redraw of the same screen that brings new content (the next quiz question) plays its entrances
function go(screen, push = true, play = false) {
  const from = S.screen,
    move = from !== screen && app.isConnected && !calm.matches && app.innerHTML;
  if (from === 'gen' && screen !== 'gen') leaveGen();
  if (from === 'year' && screen !== 'year') leaveYear();
  if (from === 'summary' && ['home', 'history', 'miles'].includes(screen)) supAskSoon(); // the ride's summary is done with
  let ghost = null,
    rects = null;
  if (move) {
    rects = new Map(
      [...app.querySelectorAll('[data-vt]')]
        .filter(e => e.dataset.vt)
        .map(e => [e.dataset.vt, e.getBoundingClientRect()]),
    );
    ghost = app.cloneNode(true);
    ghost.removeAttribute('id');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.classList.add('scr-old');
    for (const e of ghost.querySelectorAll('[id]')) e.removeAttribute('id');
    document.body.appendChild(ghost);
    ghost.scrollTop = app.scrollTop;
  }
  const keep = from === screen ? app.scrollTop : 0; // redrawing the same screen (a tap on a setting): stay where you are
  const lists = from === screen ? snapLists() : null,
    picks = from === screen ? snapPicks() : null;
  S.screen = screen;
  app.className = 's-' + screen;
  app.innerHTML = VIEW[screen]();
  if (from === screen && !play)
    for (const e of app.querySelectorAll('*'))
      if (!e.matches('.spin,.shimmer,.skel,.skel *')) e.style.animation = 'none'; // a redraw does not replay entrance animations
  AFTER[screen]?.(from === screen); // true when the same screen is drawn again (a tap on it)
  app.scrollTop = keep;
  if (S.hl) {
    const r = app.querySelector(`[data-k="${S.hl}"]`)?.closest('.opt');
    S.hl = null; // opened from a link: the setting meant is shown and lit up
    if (r) {
      r.scrollIntoView({ block: 'center' });
      const lit = {
        backgroundColor: 'color-mix(in srgb, var(--blue) 16%, transparent)',
        boxShadow: '0 0 0 2px var(--blue)',
        borderRadius: '12px',
      };
      r.animate(
        [
          { ...lit, backgroundColor: 'transparent', boxShadow: '0 0 0 2px transparent' },
          { ...lit, offset: 0.15 },
          { ...lit, offset: 0.55 },
          { ...lit, backgroundColor: 'transparent', boxShadow: '0 0 0 2px transparent' },
        ],
        { duration: calm.matches ? 2400 : 3000, delay: 300, easing: 'ease-out' },
      );
    }
  }
  if (lists) playLists(lists);
  if (picks) playPicks(picks);
  if (push) history.pushState({ screen }, '');
  if (!move) return;
  const kind =
    screen === 'gen' || screen === 'ride' ? 'up' : (DEPTH[screen] ?? 1) >= (DEPTH[from] ?? 1) ? 'fwd' : 'back';
  for (const [k, r0] of rects) {
    // connected elements: from where they were to where they are
    const el = app.querySelector(`[data-vt="${CSS.escape(k)}"]`);
    if (!el) continue;
    const r1 = el.getBoundingClientRect();
    if (!r1.width) continue;
    ghost.querySelector(`[data-vt="${CSS.escape(k)}"]`)?.style.setProperty('visibility', 'hidden');
    el.animate(
      [{ transform: `translate(${r0.left - r1.left}px,${r0.top - r1.top}px)` }, { transform: 'none' }], // moves only: text keeps its shape
      { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    el.dataset.vtMoved = '1';
  }
  ghost.classList.add('out-' + kind);
  app.classList.add('in-' + kind);
  for (const e of app.querySelectorAll('[data-vt-moved]')) e.style.animation = 'none';
  clearTimeout(go.t);
  go.t = setTimeout(() => {
    ghost.remove();
    app.classList.remove('in-' + kind);
    for (const e of app.querySelectorAll('[data-vt-moved]')) {
      e.style.animation = '';
      delete e.dataset.vtMoved;
    }
  }, 420);
  setTimeout(() => ghost.remove(), 600);
}
// One back for everything: Android's back gesture/button, the in-app swipe and browser history.
// Returns false only on the home screen (the app may then close); during a ride it goes to the background instead.
function back() {
  if (popOpen()) {
    popClose();
    return true;
  }
  const open = [...document.querySelectorAll('.sug')].find(u => u.children.length); // station suggestions: close them first
  if (open || document.activeElement?.matches?.('.stops input')) {
    for (const u of document.querySelectorAll('.sug')) u.innerHTML = '';
    document.activeElement?.blur?.();
    return true;
  }
  if (!sheetEl.hidden) {
    closeMenu();
    globalThis.speechSynthesis?.cancel();
    return true;
  }
  if (!alertEl.hidden) {
    ACT.dismiss();
    return true;
  }
  const to =
    (S.screen === 'settings' || (S.screen === 'summary' && S.sum?.peek)) && S.ride
      ? 'ride'
      : S.screen === 'settings'
        ? 'home'
        : S.screen === 'ride'
          ? null
          : S.screen === 'passport'
            ? S.ppFrom || 'miles'
            : S.screen === 'spot'
              ? S.spotFrom || 'trip'
              : BACK[S.screen];
  if (to) {
    go(to, false);
    return true;
  }
  return S.screen === 'ride' ? 'ride' : false;
}
addEventListener('popstate', () => {
  if (back()) history.pushState({}, '');
});
Cap()?.Plugins?.App?.addListener('resume', () => {
  recheckExact();
  setTimeout(recheckExact, 1500);
}); // the phone may report the new permission a moment late
Cap()?.Plugins?.App?.addListener('backButton', () => {
  const r = back(),
    A = Cap().Plugins.App;
  if (r === true) return;
  // leaving the app takes two back gestures within 2.5 s, so one swipe too many does not close it
  if (Date.now() - (S.leaveAt || 0) < 2500) {
    S.leaveAt = 0;
    toast();
    return r === 'ride' ? A.minimizeApp() : A.exitApp();
  }
  S.leaveAt = Date.now();
  toast(t(r === 'ride' ? 'leaveRide' : 'leaveApp'));
  clearTimeout(S.leaveT);
  S.leaveT = setTimeout(() => {
    if (Date.now() - S.leaveAt >= 2400) toast();
  }, 2500);
});
const top = (title, to) =>
  `<header class="top"><button class="link" data-a="go" data-to="${to}">${I.back}${esc(title)}</button></header>`;
// Segmented switch: the thumb slides from where it was last time (S.segAt).
// Lists drawn again: rows matched by data-id glide to their new place, new rows slide in, removed rows fade out.
const LISTSEL = 'ul.later > li[data-id]';
const snapLists = () =>
  new Map(
    [...app.querySelectorAll(LISTSEL)].map(e => [
      e.dataset.id,
      { r: e.getBoundingClientRect(), el: e, off: e.classList.contains('off') },
    ]),
  );
function playLists(old) {
  if (!old?.size) return;
  const seen = new Set(),
    ease = 'cubic-bezier(.2,.8,.2,1)';
  for (const e of app.querySelectorAll(LISTSEL)) {
    const o = old.get(e.dataset.id);
    e.style.animation = 'none';
    if (calm.matches) continue;
    if (o) {
      seen.add(e.dataset.id);
      const dy = o.r.top - e.getBoundingClientRect().top;
      if (Math.abs(dy) > 1)
        e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: ease });
      if (o.off !== e.classList.contains('off')) {
        strike(e, !o.off);
      }
    } else
      e.animate(
        [
          { opacity: 0, transform: 'translateX(-14px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 300, delay: 260, easing: ease, fill: 'backwards' },
      );
  } // after the others have made room
  if (calm.matches) return;
  for (const [id, o] of old)
    if (!seen.has(id) && o.r.height && o.r.bottom > 0 && o.r.top < innerHeight) {
      const u = document.createElement('ul');
      u.className = 'later ghostrow';
      u.setAttribute('aria-hidden', 'true');
      u.style.cssText = `position:fixed;left:${o.r.left}px;top:${o.r.top}px;width:${o.r.width}px;margin:0;padding:0;pointer-events:none;z-index:5`;
      o.el.style.animation = 'none';
      u.appendChild(o.el);
      document.body.appendChild(u);
      u.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateX(28px)' },
        ],
        { duration: 300, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' },
      ).finished.then(
        () => u.remove(),
        () => u.remove(),
      );
    }
}
// Choices drawn again (a colour, an icon, a train, a chime, a map, a frame…): the one just chosen pops and its ring or
// border grows in from the old look, the one left fades back; both from the styles they had before the redraw.
const PICKSEL = 'button[data-a][data-k]',
  PROPS = ['borderColor', 'boxShadow', 'outlineColor', 'outlineOffset', 'color', 'backgroundColor'];
const look = e => {
  const c = getComputedStyle(e);
  return Object.fromEntries([...PROPS, 'outlineStyle', 'outlineWidth'].map(p => [p, c[p]]));
};
const pickKey = e => `${e.dataset.a}|${e.dataset.k}|${e.dataset.v ?? ''}`;
const snapPicks = () =>
  new Map(
    [...app.querySelectorAll(PICKSEL)]
      .filter(e => !e.closest('.seg'))
      .map(e => [
        pickKey(e),
        { on: e.classList.contains('on'), me: look(e), kid: e.firstElementChild ? look(e.firstElementChild) : null },
      ]),
  );
function playPicks(old) {
  if (calm.matches) return;
  for (const e of app.querySelectorAll(PICKSEL)) {
    const o = old.get(pickKey(e)),
      on = e.classList.contains('on');
    if (!o || o.on === on) continue;
    for (const [el, was] of [
      [e, o.me],
      [e.firstElementChild, o.kid],
    ]) {
      if (!el || !was) continue;
      const now = look(el),
        from = {},
        to = {};
      for (const p of PROPS)
        if (was[p] !== now[p]) {
          from[p] = was[p];
          to[p] = now[p];
        }
      if (was.outlineStyle === 'none' && now.outlineStyle !== 'none') {
        from.outline = `${now.outlineWidth} ${now.outlineStyle} transparent`;
        from.outlineOffset = '7px';
        to.outlineColor = now.outlineColor;
        to.outlineOffset = now.outlineOffset;
        delete from.outlineColor;
      }
      if (Object.keys(to).length)
        el.animate([from, to], { duration: on ? 340 : 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    if (on)
      e.animate([{ scale: 1 }, { scale: 0.9, offset: 0.3 }, { scale: 1.05, offset: 0.7 }, { scale: 1 }], {
        duration: 420,
        easing: 'ease-out',
      });
  }
}
// Every button gives way a little under the finger (small ones more than wide ones) and springs back on release.
// Buttons that already have their own pressed look keep it.
const OWNPRESS = '.cta,.chip,.pill,.qk,.recap,.seg button,.item,.opt,.place,:disabled';
let pressed = null;
document.addEventListener(
  'pointerdown',
  ev => {
    const b = ev.target.closest?.('button');
    if (!b || b.matches(OWNPRESS) || calm.matches) return;
    const r = b.getBoundingClientRect(),
      k = 1 - Math.min(0.06, 6 / Math.max(r.width, r.height, 1));
    pressed = b;
    b.animate([{ scale: 1 }, { scale: k }], { duration: 110, easing: 'ease-out', fill: 'forwards' });
  },
  { passive: true },
);
const release = () => {
  const b = pressed;
  pressed = null;
  if (!b?.isConnected) return;
  const s = getComputedStyle(b).scale;
  b.getAnimations().forEach(a => a.effect?.getKeyframes?.().some(f => 'scale' in f) && a.cancel());
  b.animate([{ scale: s === 'none' ? 1 : s }, { scale: 1.015, offset: 0.6 }, { scale: 1 }], {
    duration: 260,
    easing: 'ease-out',
  });
};
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, release, { passive: true });
const segOpen = (key, n, i) => {
  const f = S.segAt[key] ?? i;
  S.segAt[key] = i;
  return `<div class="seg" style="--n:${n};--i:${i};--f:${f}">`;
};
const seg = (k, opts, cur) =>
  `${segOpen(
    k,
    opts.length,
    Math.max(
      0,
      opts.findIndex(([v]) => v === cur),
    ),
  )}${opts.map(([v, l]) => `<button class="${v === cur ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
// what is heard at a sight: voice and melody, one of them, or neither (kept as two settings: speak, music)
const tellMode = () =>
  S.set.speak ? (S.set.music !== 'off' ? 'both' : 'voice') : S.set.music !== 'off' ? 'melody' : 'off';
// bytes as megabytes with one decimal in the app's language (0.3 MB, 12 MB)
const mbText = b =>
  b > 0 && b < 5e4
    ? '< ' + (0.1).toLocaleString(S.set.lang) + ' MB' // something stored, but less than 0.1 MB: not "0 MB"
    : (b >= 9.95e6 ? Math.round(b / 1e6) : Math.round(b / 1e5) / 10).toLocaleString(S.set.lang) + ' MB';
// Quiet coach: no sound of any kind, vibration on. What was set before is kept and comes back when it is switched off.
const QUIET = { speak: false, music: 'off', beep: false, vib: true, arrMel: 'off' };
function setQuiet(on) {
  const s = S.set;
  if (on && !s.quiet) {
    s.quietWas = Object.fromEntries(Object.keys(QUIET).map(k => [k, s[k]]));
    if (s.music !== 'off') s.mlevel = s.music;
    Object.assign(s, QUIET);
    stopVoice();
    music.stop();
  } else if (!on && s.quiet) {
    Object.assign(s, s.quietWas || {});
    delete s.quietWas;
  }
  s.quiet = !!on;
  saveSet();
}
const toggle = (k, title, sub) =>
  `<label class="opt"><span><b>${t(title)}</b><small>${t(sub)}</small></span><input type="checkbox" data-k="${k}" ${S.set[k] ? 'checked' : ''}></label>`;
// A row skipped: a line is drawn through its name from the left; included again: the line draws back. The line is the
// real strike-through of a copy of the name laid over it and uncovered bit by bit, so it ends exactly where the
// lasting one is (a separate line across the row overshot the name and then jumped back).
function strike(li, on) {
  const g = li.querySelector('.g');
  if (!g) return;
  const c = g.cloneNode(true);
  c.querySelectorAll('small').forEach(x => x.remove());
  c.className = 'strk';
  c.setAttribute('aria-hidden', 'true');
  // how far the name reaches: the widest line of its text
  const r = document.createRange(),
    box = g.getBoundingClientRect();
  let w = 0;
  for (const n of g.childNodes) {
    if (n.nodeName === 'SMALL') continue;
    r.selectNode(n);
    for (const q of r.getClientRects()) w = Math.max(w, q.right - box.left);
  }
  const hide = Math.max(0, box.width - w),
    cut = x => `inset(-4px ${x}px -4px 0)`;
  g.append(c);
  li.classList.add('strike');
  const frames = [{ clipPath: cut(box.width) }, { clipPath: cut(hide) }];
  c.animate(on ? frames : frames.reverse(), {
    duration: on ? 380 : 300,
    easing: on ? 'cubic-bezier(0.3, 0.7, 0.3, 1)' : 'cubic-bezier(0.5, 0, 0.8, 0.4)',
    fill: 'both',
  }).onfinish = () => {
    c.remove();
    li.classList.remove('strike');
  };
}
