// Sights, towns and stations from Wikidata: one small query per ~15 km of track. Each item comes back with
// its type, so it can be turned into the same shape as map data and go through the same analysis.
import { sparql, http, backoff } from './net.js';
import { rad } from './geo.js';

// Wikidata type -> tags the analysis understands (see classify() in sights.js).
const T = {
  castles: [
    ['Q23413', 'Q17715832', 'Q751876', 'Q16560', 'Q57831', 'Q1785071', 'Q57821', 'Q16748868', 'Q82117'],
    { historic: 'castle' },
  ],
  churches: [['Q16970', 'Q2977', 'Q160742', 'Q44613', 'Q108325', 'Q24398318'], { amenity: 'place_of_worship' }],
  // bridges and dams seen beside the line (the bridges the train crosses itself are 'viaducts', from the track data)
  bridges: [
    [
      'Q12280',
      'Q537127',
      'Q1210334',
      'Q181348',
      'Q39486269',
      'Q976622',
      'Q158438',
      'Q18449828',
      'Q12042110',
      'Q5159064',
      'Q3397519',
      'Q3397526',
      'Q158218',
      'Q158555',
      'Q43514341',
    ],
    { man_made: 'bridge' },
  ],
  dams: [['Q12323', 'Q1244922', 'Q350495', 'Q105731'], { waterway: 'dam' }],
  towers: [['Q12518', 'Q274153', 'Q1440300', 'Q11166728', 'Q1068623', 'Q44844', 'Q39715'], { man_made: 'tower' }],
  lakes: [['Q23397', 'Q131681'], { natural: 'water', water: 'lake' }],
  nature: [['Q34038', 'Q150784', 'Q35666', 'Q23442'], { natural: 'cliff' }],
  mountains: [['Q8502', 'Q54050', 'Q207326'], { natural: 'peak' }],
  stadiums: [['Q483110', 'Q1154710', 'Q641226', 'Q37025296', 'Q830528'], { leisure: 'stadium' }],
  monuments: [['Q38720', 'Q4989906', 'Q570116', 'Q5003624'], { historic: 'monument' }],
  industry: [['Q159719', 'Q134447'], { power: 'plant' }],
  windfarms: [['Q194356'], { power: 'generator', 'generator:source': 'wind' }],
  vineyards: [['Q22715'], { landuse: 'vineyard' }],
  towns: [
    ['Q515', 'Q1549591', 'Q3957', 'Q532', 'Q262166', 'Q484170', 'Q2919801', 'Q747074', 'Q2074737'],
    { place: 'town' },
  ],
  stations: [['Q55488'], { railway: 'station' }],
};
const SW = { dams: 'bridges' },
  off = (k, cats) => cats[SW[k] || k] === 2 && k !== 'towns' && k !== 'stations'; // the setting that switches each kind off
const TAGS = {};
for (const [ids, tags] of Object.values(T)) for (const q of ids) TAGS[q] = tags;
// how far each box reaches beyond the track (m): castles and peaks can be seen from further away
const PAD = 3500;

export function boxes(route, km = 10) {
  const per = Math.round((km * 1000) / route.step),
    out = [];
  for (let a = 0; a < route.n; a += per) {
    let s = 90,
      n = -90,
      w = 180,
      e = -180;
    for (let i = a; i < Math.min(route.n, a + per + 1); i++) {
      s = Math.min(s, route.lat[i]);
      n = Math.max(n, route.lat[i]);
      w = Math.min(w, route.lon[i]);
      e = Math.max(e, route.lon[i]);
    }
    const dy = PAD / 110540,
      dx = PAD / (111320 * Math.cos(rad((s + n) / 2)));
    out.push([s - dy, w - dx, n + dy, e + dx]);
  }
  return out;
}
const query = ([s, w, n, e], lang, cats) => {
  const ids = Object.entries(T)
    .filter(([k]) => !off(k, cats))
    .flatMap(([, [q]]) => q);
  // no names here: looking up names for every item in a city box is what made this slow (13 s instead of 3 s)
  return `SELECT ?item ?loc ?links ?c ?ele ?pop WHERE {
  SERVICE wikibase:box { ?item wdt:P625 ?loc . bd:serviceParam wikibase:cornerSouthWest "Point(${w.toFixed(4)} ${s.toFixed(4)})"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(${e.toFixed(4)} ${n.toFixed(4)})"^^geo:wktLiteral . }
  VALUES ?c { ${ids.map(q => 'wd:' + q).join(' ')} } ?item wdt:P31 ?c . ?item wikibase:sitelinks ?links .
  OPTIONAL { ?item wdt:P2044 ?ele } OPTIONAL { ?item wdt:P1082 ?pop } }`;
};
// Sights from Wikidata in map-data shape. QLever answers up to 30 boxes at once; anything it refuses falls back to
// query.wikidata.org (3 at a time).
const QLEVER = 'https://qlever.dev/api/wikidata';
let qlDown = 0;
// Two steps (places, then their names and facts) are much faster than one query: 4-5 s + 1.5 s instead of 18-21 s.
const PFX =
  'PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX geof: <http://www.opengis.net/def/function/geosparql/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>';
const qlFind = (bs, cats) => {
  const ids = Object.entries(T)
    .filter(([k]) => !off(k, cats))
    .flatMap(([, [q]]) => q);
  const f = bs
    .map(
      ([s, w, n, e]) =>
        `(?lat > ${s.toFixed(4)} && ?lat < ${n.toFixed(4)} && ?lon > ${w.toFixed(4)} && ?lon < ${e.toFixed(4)})`,
    )
    .join(' || ');
  // first everything inside one box around the whole stretch (four comparisons per place), only then the exact boxes:
  // measured 1.6 to 2.5 s instead of 5.8 to 7.1 s for the same answer (3 runs each, Luxembourg → Koblenz)
  const S = Math.min(...bs.map(b => b[0])),
    W = Math.min(...bs.map(b => b[1])),
    N = Math.max(...bs.map(b => b[2])),
    E = Math.max(...bs.map(b => b[3]));
  return `${PFX}
SELECT ?item ?loc ?links ?c WHERE { { SELECT ?item ?loc ?c ?lat ?lon WHERE { VALUES ?c { ${ids.map(q => 'wd:' + q).join(' ')} } ?item wdt:P31 ?c . ?item wdt:P625 ?loc .
  BIND(geof:latitude(?loc) AS ?lat) BIND(geof:longitude(?loc) AS ?lon) FILTER(?lat > ${S.toFixed(4)} && ?lat < ${N.toFixed(4)} && ?lon > ${W.toFixed(4)} && ?lon < ${E.toFixed(4)}) } }
  FILTER(${f}) ?item wikibase:sitelinks ?links }`;
};
const qlFacts = (ids, lang) => `${PFX}
SELECT ?item ?ele ?pop ?l1 ?l2 ?inc ?h ?whs WHERE { VALUES ?item { ${ids.map(q => 'wd:' + q).join(' ')} }
  OPTIONAL { ?item wdt:P2044 ?ele } OPTIONAL { ?item wdt:P1082 ?pop }
  OPTIONAL { ?item rdfs:label ?l1 FILTER(LANG(?l1) = "${lang}") } OPTIONAL { ?item rdfs:label ?l2 FILTER(LANG(?l2) = "en") }
  OPTIONAL { ?item wdt:P571 ?inc } OPTIONAL { ?item wdt:P2048 ?h } OPTIONAL { ?item wdt:P1435 wd:Q9259 . BIND(1 AS ?whs) } }`;
// one request to QLever; busy for a moment (429): one more try. The facts go as a form (the list of places is long).
async function ql(q, form) {
  const go = () =>
    form ? http(QLEVER, { query: q }, 45000) : http(`${QLEVER}?query=${encodeURIComponent(q)}`, null, 45000);
  const r = await go().catch(async e => {
    if (!/429/.test(e.message)) throw e;
    await backoff(e, 1500);
    return go();
  });
  if (!r?.results?.bindings) throw new Error('qlever');
  return r;
}
export async function wikidataSights(route, lang, cats = {}, onBox = () => {}, onStart = () => {}) {
  const els = new Map(),
    bx = boxes(route),
    queue = [];
  const left = new Map(bx.map((_, k) => [k, 1])); // open parts per original box (a split box has 4)
  let done = 0,
    active = 0;
  const one = async ({ b, k, depth }) => {
    if (!depth) onStart(k, bx.length);
    let r;
    try {
      r = await sparql(query(b, lang, cats), depth < 2 ? 20000 : 45000, depth >= 2);
    } catch (e) {
      // slow or refused: a city box holds thousands of items, so ask its four quarters instead
      if (depth >= 2) throw e;
      const [s, w, n, e2] = b,
        my = (s + n) / 2,
        mx = (w + e2) / 2;
      for (const q of [
        [s, w, my, mx],
        [s, mx, my, e2],
        [my, w, n, mx],
        [my, mx, n, e2],
      ])
        queue.push({ b: q, k, depth: depth + 1 });
      left.set(k, left.get(k) + 3);
      return;
    }
    const mine = parse(r);
    left.set(k, left.get(k) - 1);
    onBox(left.get(k) === 0 ? ++done : done, bx.length, mine, left.get(k) === 0 ? k : -1);
  };
  const parse = r => {
    const mine = [];
    for (const x of r.results.bindings) {
      const id = x.item.value.split('/').pop(),
        m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/i.exec(x.loc.value),
        c = x.c.value.split('/').pop();
      if (!m || els.has(id) || !TAGS[c]) continue;
      const tags = { ...TAGS[c], name: x.l1?.value || x.l2?.value || '', wikidata: id, _links: +x.links.value };
      if (r.head?.vars?.includes('l1')) tags._nm = 1; // asked together with the names (QLever): no separate name lookup needed
      if (x.ele) tags.ele = String(Math.round(+x.ele.value));
      if (x.pop) tags.population = String(Math.round(+x.pop.value));
      // facts for the story: year built (from "inception"), height in m, UNESCO World Heritage
      const yr = x.inc && /^(-?)0*(\d{1,4})-/.exec(x.inc.value);
      if (yr) tags.built = (yr[1] ? -1 : 1) * +yr[2];
      if (x.h && +x.h.value > 3 && +x.h.value < 1000) tags.height = String(Math.round(+x.h.value));
      if (x.whs) tags['heritage:operator'] = 'whc';
      if (tags.place)
        tags.place =
          +tags.population > 100000
            ? 'city'
            : +tags.population > 8000 || c === 'Q3957' || c === 'Q515'
              ? 'town'
              : 'village';
      const el = { type: 'node', id: 'w' + id, lat: +m[2], lon: +m[1], tags };
      els.set(id, el);
      mine.push(el);
    }
    return mine;
  };
  // names and facts for the places just found (step 2), 900 places per request; then towns get their size
  const facts = async (mine, cls) => {
    const by = new Map(mine.map(el => [el.tags.wikidata, el])),
      ids = [...by.keys()];
    for (let i = 0; i < ids.length; i += 900) {
      const r = await ql(qlFacts(ids.slice(i, i + 900), lang), true);
      for (const x of r.results.bindings) {
        const tags = by.get(x.item.value.split('/').pop())?.tags;
        if (!tags) continue;
        if (!tags.name) tags.name = x.l1?.value || x.l2?.value || '';
        if (x.ele && !tags.ele) tags.ele = String(Math.round(+x.ele.value));
        if (x.pop && !tags.population) tags.population = String(Math.round(+x.pop.value));
        const yr = x.inc && tags.built == null && /^(-?)0*(\d{1,4})-/.exec(x.inc.value);
        if (yr) tags.built = (yr[1] ? -1 : 1) * +yr[2];
        if (x.h && !tags.height && +x.h.value > 3 && +x.h.value < 1000) tags.height = String(Math.round(+x.h.value));
        if (x.whs) tags['heritage:operator'] = 'whc';
      }
    }
    for (const el of mine) {
      const tags = el.tags,
        c = cls.get(tags.wikidata);
      tags._nm = 1;
      if (tags.place)
        tags.place =
          +tags.population > 100000
            ? 'city'
            : +tags.population > 8000 || c === 'Q3957' || c === 'Q515'
              ? 'town'
              : 'village';
    }
  };
  const take = async (r, grp) => {
    // one QLever answer for a group of boxes: each box reports its own places
    const cls = new Map();
    for (const x of r.results.bindings) {
      const id = x.item.value.split('/').pop();
      if (!cls.has(id)) cls.set(id, x.c.value.split('/').pop());
    }
    const mine = parse(r),
      inBox = ([s, w, n, e], el) => el.lat > s && el.lat < n && el.lon > w && el.lon < e;
    try {
      await facts(mine, cls);
    } catch (e) {
      for (const el of mine) els.delete(el.tags.wikidata);
      throw e;
    } // no facts: this stretch goes the slow way, complete
    for (const j of grp) {
      left.set(j.k, 0);
      onBox(
        ++done,
        bx.length,
        mine.filter(el => inBox(j.b, el) && !el._g && (el._g = 1)),
        j.k,
      );
    }
    for (const el of mine) delete el._g;
  };
  // QLever first, up to 30 boxes (~300 km) per query (few requests: the server answers 429 when they come too quickly), 2 at a time; what fails goes to the box-by-box queue below
  const groups = [];
  for (let k = 0; k < bx.length; k += 30) groups.push(bx.slice(k, k + 30).map((b, j) => ({ b, k: k + j, depth: 0 })));
  await Promise.all(
    [0, 1].map(async w => {
      for (let g = w; g < groups.length; g += 2) {
        const grp = groups[g];
        if (qlDown >= 2) {
          queue.push(...grp);
          continue;
        }
        for (const j of grp) onStart(j.k, bx.length);
        try {
          const r = await ql(
            qlFind(
              grp.map(j => j.b),
              cats,
            ),
          );
          await take(r, grp);
          qlDown = 0;
        } catch {
          qlDown++;
          queue.push(...grp);
        }
      }
    }),
  );
  // Wikidata's own service, box by box: up to 3 requests at the same time (Wikimedia asks for no more than 3 in parallel)
  const worker = async () => {
    for (;;) {
      const job = queue.shift();
      if (!job) {
        if (!active) return;
        await new Promise(r => setTimeout(r, 200));
        continue;
      }
      active++;
      try {
        await one(job);
      } finally {
        active--;
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return [...els.values()];
}
// Names, only for the items that matter (the candidates that passed the window check, towns, stations):
// one query per 200 items, in the user's language, else English, else the item's default name.
export async function wikidataNames(els, ids, lang) {
  const want = [...ids].filter(Boolean),
    byId = new Map(els.map(e => [e.tags.wikidata, e]));
  const parts = [];
  for (let i = 0; i < want.length; i += 200) parts.push(want.slice(i, i + 200));
  let next = 0;
  const worker = async () => {
    while (next < parts.length) {
      const part = parts[next++];
      const r = await sparql(
        `SELECT ?item ?l1 ?l2 ?l3 WHERE { VALUES ?item { ${part.map(q => 'wd:' + q).join(' ')} }
      OPTIONAL { ?item rdfs:label ?l1 FILTER(lang(?l1) = "${lang}") } OPTIONAL { ?item rdfs:label ?l2 FILTER(lang(?l2) = "en") } OPTIONAL { ?item rdfs:label ?l3 FILTER(lang(?l3) = "mul") } }`,
        30000,
      );
      for (const b of r.results.bindings) {
        const e = byId.get(b.item.value.split('/').pop());
        if (e) e.tags.name = b.l1?.value || b.l2?.value || b.l3?.value || '';
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}
