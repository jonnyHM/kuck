// New tunes written the way the old ones are: each takes the bar plan (chords, rhythm, length) of a tune of the kind
// it is modelled on, and a new melody that moves like that kind's melodies (which step follows which, learned from them).
import { writeFileSync } from 'node:fs';
import { _bank, _triad, _sem } from '../www/js/music.js';
const SC = { a: [0, 2, 3, 5, 7, 8, 10], d: [0, 2, 3, 5, 7, 9, 10], i: [0, 2, 4, 5, 7, 9, 11] };
const pairs = a => {
  const o = [];
  for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]);
  return o;
};
let seed = 20261123;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const REF = {
  stadium: ['monument', 'arrive'],
  tower: ['mountain'],
  dam: ['water', 'nature'],
  townview: ['bridge', 'vine'],
  works: ['bridge'],
};
const KIND = { stadium: 'theme', tower: 'theme', dam: 'song', townview: 'dance', works: 'dance' },
  RK = {
    monument: 'theme',
    arrive: 'theme',
    mountain: 'theme',
    water: 'song',
    nature: 'song',
    bridge: 'dance',
    vine: 'song',
  };
const feat = (s, d) => {
  const tot = d.reduce((a, b) => a + b, 0);
  let tn = 0,
    lp = 0,
    rp = 0,
    pd = 0,
    big = 0;
  for (let i = 1; i < s.length; i++) {
    const v = Math.floor(s[i]) - Math.floor(s[i - 1]);
    if (Math.abs(v) > 1) lp++;
    if (Math.abs(v) > 4) big++;
    if (!v) rp++;
    if (v && pd && Math.sign(v) !== pd) tn++;
    if (v) pd = Math.sign(v);
  }
  let acc = 0,
    at = 0,
    mx = -99;
  s.forEach((x, i) => {
    if (x > mx) {
      mx = x;
      at = acc;
    }
    acc += d[i];
  });
  return { tn, lp: lp / (s.length - 1), rp, big, pk: at / tot, span: Math.max(...s) - Math.min(...s) };
};
function check(T, kind) {
  // the bank's own rules (tests/musicbank.test.mjs)
  const sc = SC[T.m],
    ch = kind === 'song' ? T.c.map(c => [c, 6]) : pairs(T.c),
    mel = pairs(T.t);
  let bad = 0;
  const lc = ch.reduce((a, x) => a + x[1], 0),
    lm = mel.reduce((a, x) => a + x[1], 0);
  if (Math.abs(lc - lm) > 1e-9) return 0;
  const pc = d => ((_sem(sc, d) % 12) + 12) % 12,
    last = mel.at(-1);
  if (pc(last[0]) !== 0 || Math.floor(ch.at(-1)[0]) !== 0) return 0;
  const long = kind === 'song' ? 3 : 1;
  let on = 0,
    b = 0;
  const at = bt => {
    let t = 0;
    for (const x of ch) {
      if (bt < t + x[1] - 1e-9) return x;
      t += x[1];
    }
    return ch.at(-1);
  };
  const inCh = (d, bt) =>
    _triad(sc, at(bt)[0])
      .map(x => ((x % 12) + 12) % 12)
      .includes(pc(d));
  mel.forEach(([d, len], i) => {
    if (inCh(d, b)) on += len;
    else {
      const nx = mel[i + 1],
        pv = mel[i - 1],
        step = nx && Math.abs(Math.ceil(nx[0]) - Math.ceil(d)) <= 1 && inCh(nx[0], b + len),
        dip = nx && pv && nx[0] === pv[0] && Math.abs(nx[0] - d) <= 2;
      const quick = nx && len <= (kind === 'song' ? 1 : 0.5) && Math.abs(nx[0] - d) <= 2.5 && inCh(nx[0], b + len);
      if (len > long || !(step || dip || quick)) bad++;
    }
    b += len;
  });
  const ds = mel.map(x => x[0]),
    lo = Math.min(...ds),
    hi = Math.max(...ds);
  return !bad && on / lm >= 0.74 && hi - lo <= 12 && lo >= -4 && hi <= 10 ? on / lm : 0;
}
const used = new Set(
  Object.entries(_bank)
    .filter(([k]) => !REF[k])
    .flatMap(([, L]) => L.map(T => T.t.join())),
);
const out = {};
for (const [style, refs] of Object.entries(REF)) {
  const kind = KIND[style],
    tpl = refs.flatMap(r =>
      RK[r] === kind || (kind === 'dance' && r === 'bridge') ? _bank[r].map(T => ({ ...T, from: r })) : [],
    );
  const mels = refs.flatMap(r => _bank[r].map(T => pairs(T.t)));
  // which move follows which (two moves back), the first notes and the closing moves, all from the model tunes
  const tr = new Map(),
    starts = [],
    ends = [],
    F = [];
  for (const m of mels) {
    const s = m.map(x => Math.floor(x[0])),
      iv = s.slice(1).map((x, i) => x - s[i]);
    starts.push(s[0]);
    ends.push(iv.slice(-2).join());
    iv.forEach((v, i) => {
      for (const key of [`${iv[i - 2] ?? 'x'},${iv[i - 1] ?? 'x'}`, `${iv[i - 1] ?? 'x'}`]) {
        if (!tr.has(key)) tr.set(key, []);
        tr.get(key).push(v);
      }
    });
    F.push(
      feat(
        s,
        m.map(x => x[1]),
      ),
    );
  }
  const rng = k => {
    const v = F.map(f => f[k]).sort((a, b) => a - b);
    return [v[Math.floor(v.length * 0.08)], v[Math.ceil(v.length * 0.92) - 1]];
  };
  const R = { tn: rng('tn'), lp: rng('lp'), pk: rng('pk'), span: rng('span') },
    maxRp = Math.max(...F.map(f => f.rp)),
    maxBig = Math.max(...F.map(f => f.big));
  const endSet = new Set(ends),
    picked = [],
    heads = new Set();
  // the kinds that share a model differ in which of its plans they take: the town view the brighter ones, the works the darker
  let T0 = tpl.slice();
  if (style === 'townview') T0 = [...tpl.filter(T => T.m === 'i'), ...tpl.filter(T => T.m !== 'i')];
  if (style === 'works') T0 = [...tpl.filter(T => T.m !== 'i'), ...tpl.filter(T => T.m === 'i')];
  if (style === 'stadium')
    T0 = tpl.slice().sort((a, b) => pairs(b.t).filter(x => x[1] % 1).length - pairs(a.t).filter(x => x[1] % 1).length); // the livelier rhythms
  for (let round = 0; picked.length < 25 && round < 4; round++)
    for (const P of T0) {
      if (picked.length >= 25) break;
      if (round === 0 && picked.some(p => p.src === P)) continue;
      const d = pairs(P.t).map(x => x[1]),
        old = pairs(P.t).map(x => Math.floor(x[0])),
        ch = kind === 'song' ? P.c.map(c => [c, 6]) : pairs(P.c);
      const chAt = bt => {
        let t = 0;
        for (const x of ch) {
          if (bt < t + x[1] - 1e-9) return x[0];
          t += x[1];
        }
        return ch.at(-1)[0];
      };
      let best = null;
      for (let tryN = 0; tryN < 6000; tryN++) {
        const s = [starts[Math.floor(rnd() * starts.length)]],
          iv = [];
        for (let i = 1; i < d.length; i++) {
          const pool = (rnd() < 0.8 && tr.get(`${iv[i - 3] ?? 'x'},${iv[i - 2] ?? 'x'}`)) ||
            tr.get(`${iv[i - 2] ?? 'x'}`) || [1, -1];
          const v = pool[Math.floor(rnd() * pool.length)];
          iv.push(v);
          s.push(s[i - 1] + v);
        }
        if (!endSet.has(iv.slice(-2).join())) continue;
        const last = s.at(-1);
        if (last !== 0 && last !== 7) continue;
        // over a chord made major (the dominant in minor) its third is raised in the melody too
        let b = 0;
        const t = [];
        s.forEach((x, i) => {
          const c = chAt(b);
          t.push(c % 1 && (((x - Math.floor(c) - 2) % 7) + 7) % 7 === 0 ? x + 0.5 : x, d[i]);
          b += d[i];
        });
        const T = { m: P.m, c: P.c, t };
        const on = check(T, kind);
        if (!on) continue;
        const f = feat(s, d);
        if (
          f.tn < R.tn[0] ||
          f.tn > R.tn[1] ||
          f.lp < R.lp[0] ||
          f.lp > R.lp[1] ||
          f.pk < R.pk[0] ||
          f.pk > R.pk[1] ||
          f.span < R.span[0] ||
          f.span > R.span[1] ||
          f.rp > Math.min(1, maxRp) ||
          f.big > maxBig
        )
          continue;
        if (style === 'tower' && f.span < 7) continue; // a tower's tune reaches high
        const same = s.filter((x, i) => x === old[i]).length / s.length;
        if (same > 0.4) continue; // a new melody, not the model's again
        const head = s.slice(0, 4).join();
        if (heads.has(head) || used.has(t.join())) continue;
        // the best of the tries: bars that answer each other (the same shape again a little higher or lower)
        const h = s.length >> 1;
        let ans = 0;
        for (let i = 1; i < h; i++) if (Math.sign(s[i] - s[i - 1]) === Math.sign(s[h + i] - s[h + i - 1])) ans++;
        const sc = ans / Math.max(1, h - 1) + on * 0.5 + rnd() * 0.2;
        if (!best || sc > best.sc) best = { sc, T, head };
        if (tryN > 2500 && best) break;
      }
      if (best) {
        picked.push({ ...best.T, src: P });
        heads.add(best.head);
        used.add(best.T.t.join());
      }
    }
  out[style] = picked.map(({ m, c, t }) => ({ m, c, t }));
  console.log(style, 'templates', tpl.length, 'written', picked.length, 'ranges', JSON.stringify(R));
}
writeFileSync('/tmp/gen/picked2.json', JSON.stringify(out));
