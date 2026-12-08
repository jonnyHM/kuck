// A quiz about a past ride, made from what the ride itself stored: no request. Questions: on which side a sight was,
// which of two came first, which of four names was on this ride, how many of a kind there were, when a sight was built,
// which sight a photo shows, and which sight a short description means.
// items: the ride's sights in travel order [{ name, cat, side, built, img, credit, desc }]; others: names of sights from other rides (wrong
// answers for "which was on this ride"); rnd: a random source (tests give their own). Each question:
// { kind, name, cat, options, a } with a = the index of the right option (photo: + img, credit; desc: + desc).
const shuffle = (list, rnd) => {
  const v = [...list];
  for (let i = v.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [v[i], v[j]] = [v[j], v[i]];
  }
  return v;
};
export function makeQuiz(items, others = [], rnd = Math.random, n = 5) {
  const seen = new Set(),
    X = (items || []).filter(x => x.name && !seen.has(x.name) && seen.add(x.name)); // one of each name, in travel order
  if (X.length < 3) return [];
  const pick = list => list[Math.floor(rnd() * list.length)],
    put = (q, right) => {
      const options = shuffle(q.options, rnd);
      return { ...q, options, a: options.indexOf(right) };
    };
  const pool = [...new Set(others)].filter(v => v && !seen.has(v)),
    year = new Date().getFullYear();
  // three wrong names for "which sight is this": others of this ride, the same kind first (harder), then other rides
  const wrong = x => {
    const rest = shuffle(
      X.filter(v => v !== x),
      rnd,
    ).sort((a, b) => (b.cat === x.cat) - (a.cat === x.cat));
    return [...rest.map(v => v.name), ...shuffle(pool, rnd)].slice(0, 3);
  };
  // a description gives the answer away when it repeats a word of the name
  const tells = x => {
    const d = x.desc.toLowerCase();
    return x.name
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .some(w => w.length > 3 && d.includes(w));
  };
  const make = {
    side: () => {
      const x = pick(X.filter(v => v.side === 'L' || v.side === 'R'));
      return x && { kind: 'side', name: x.name, options: ['L', 'R'], a: x.side === 'L' ? 0 : 1 };
    },
    first: () => {
      const i = Math.floor(rnd() * (X.length - 1)),
        j = i + 1 + Math.floor(rnd() * (X.length - 1 - i));
      return put({ kind: 'first', name: X[i].name + '|' + X[j].name, options: [X[i].name, X[j].name] }, X[i].name);
    },
    passed: () => {
      if (pool.length < 3) return null;
      const x = pick(X);
      return put({ kind: 'passed', name: x.name, options: [x.name, ...shuffle(pool, rnd).slice(0, 3)] }, x.name);
    },
    count: () => {
      const by = {};
      for (const x of X) by[x.cat] = (by[x.cat] || 0) + 1;
      const c = pick(Object.keys(by).filter(k => k && by[k] >= 2));
      if (!c) return null;
      const m = by[c],
        lo = Math.max(1, m - Math.floor(rnd() * 4));
      return put({ kind: 'count', name: c, cat: c, options: [lo, lo + 1, lo + 2, lo + 3] }, m);
    },
    photo: () => {
      const x = pick(X.filter(v => v.img));
      if (!x || wrong(x).length < 3) return null;
      return put(
        { kind: 'photo', name: x.name, img: x.img, credit: x.credit || '', options: [x.name, ...wrong(x)] },
        x.name,
      );
    },
    desc: () => {
      const x = pick(X.filter(v => v.desc && v.desc.length >= 12 && !tells(v)));
      if (!x || wrong(x).length < 3) return null;
      return put({ kind: 'desc', name: x.name, desc: x.desc, options: [x.name, ...wrong(x)] }, x.name);
    },
    built: () => {
      const x = pick(X.filter(v => v.built > 0 && v.built <= year));
      if (!x) return null;
      const step = x.built < 1500 ? 150 : x.built < 1850 ? 60 : 25,
        k = Math.floor(rnd() * 4), // where the right year stands among the four
        opts = [0, 1, 2, 3].map(i => x.built + (i - k) * step);
      const over = Math.max(0, opts[3] - year); // nothing built in the future
      return put(
        { kind: 'built', name: x.name, options: opts.map(v => (v === x.built ? v : v - over - (over ? step : 0))) },
        x.built,
      );
    },
  };
  const out = [],
    used = new Set(),
    kinds = shuffle(Object.keys(make), rnd);
  for (let round = 0; round < 2 * n && out.length < n; round++)
    for (const k of kinds) {
      if (out.length >= n) break;
      const q = make[k]();
      if (!q || q.a < 0 || new Set(q.options).size !== q.options.length || used.has(k + ':' + q.name)) continue;
      used.add(k + ':' + q.name);
      out.push(q);
    }
  return out;
}
