// Second source for rivers, tunnels, bridges and the like: OpenStreetMap on QLever, used when Overpass does not answer.
// Results come back in Overpass's shape.
import { http, backoff } from './net.js';
import { QLEVER_OSM } from './config.js';

const PRE =
  'PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:> PREFIX geo: <http://www.opengis.net/ont/geosparql#> PREFIX geof: <http://www.opengis.net/def/function/geosparql/> ';
// boxes of about 15 km of route each, widened by `pad` degrees
function boxes(route, pad) {
  const per = Math.round(15000 / route.step),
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
    out.push([s - pad, w - pad * 1.5, n + pad, e + pad * 1.5]);
  }
  return out;
}
const inBoxes = bs =>
  'BIND(geof:centroid(?wkt) AS ?c) BIND(geof:latitude(?c) AS ?la) BIND(geof:longitude(?c) AS ?lo) FILTER(' +
  bs
    .map(
      ([s, w, n, e]) =>
        `(?la > ${s.toFixed(4)} && ?la < ${n.toFixed(4)} && ?lo > ${w.toFixed(4)} && ?lo < ${e.toFixed(4)})`,
    )
    .join(' || ') +
  ')';
const GEOM = '?w geo:hasGeometry/geo:asWKT ?wkt . ';
const opt = (...ks) => ks.map(k => `OPTIONAL { ?w osmkey:${k} ?${k.replace(/\W/g, '_')} } `).join('');

// the kinds: [name, the tags asked for (become the element's tags), pattern, pad in degrees]
function kinds(prefs, o) {
  const c = prefs.cats || {},
    on = k => c[k] !== 2,
    K = [];
  const flags = sel =>
    `${sel} { ?w osmkey:tunnel ?tunnel } UNION { ?w osmkey:bridge ?bridge } UNION { ?w osmkey:cutting ?cutting } `;
  if (o.rails)
    K.push([
      'rail',
      ['tunnel', 'bridge', 'cutting', 'bridge:name'],
      flags('?w osmkey:railway "rail" .') + opt('bridge:name'),
      0.004,
      { railway: 'rail' },
    ]);
  if (o.roads)
    K.push([
      'road',
      ['tunnel', 'bridge', 'cutting', 'bridge:name', 'highway'],
      '?w osmkey:highway ?highway . FILTER(?highway IN ("motorway","trunk","primary","secondary","tertiary","unclassified","motorway_link","trunk_link","primary_link")) ' +
        flags('') +
        opt('bridge:name'),
      0.004,
      {},
    ]);
  if (on('rivers') || on('viaducts'))
    K.push([
      'river',
      ['waterway', 'name', 'wikidata'],
      '?w osmkey:waterway ?waterway . FILTER(?waterway IN ("river","canal")) ?w osmkey:name ?name . ' + opt('wikidata'),
      0.012,
      {},
    ]);
  if (on('lakes'))
    K.push([
      'lake',
      ['water', 'name', 'wikidata'],
      '?w osmkey:natural "water" ; osmkey:name ?name ; osmkey:water ?water . FILTER(?water IN ("lake","reservoir","lagoon")) ' +
        opt('wikidata'),
      0.02,
      { natural: 'water' },
    ]);
  if (on('vineyards')) K.push(['vine', [], '?w osmkey:landuse "vineyard" . ', 0.008, { landuse: 'vineyard' }]);
  K.push([
    'wall',
    ['wall', 'barrier'],
    '{ ?w osmkey:wall "noise_barrier" } UNION { ?w osmkey:barrier "noise_barrier" } ' + opt('wall', 'barrier'),
    0.002,
    {},
  ]);
  return K;
}
const ring = s =>
  s
    .split(',')
    .map(p => {
      const [lon, lat] = p.trim().split(/\s+/).map(Number);
      return { lat, lon };
    })
    .filter(p => isFinite(p.lat) && isFinite(p.lon));
// WKT -> list of point lists (a line; a polygon's outer ring; every outer ring of a multipolygon)
export function wktLines(wkt) {
  const t = wkt.trim(),
    up = t.slice(0, t.indexOf('(')).trim().toUpperCase(),
    body = t.slice(t.indexOf('('));
  if (up === 'LINESTRING') return [ring(body.slice(1, -1))];
  if (up === 'POLYGON') return [ring(body.slice(2, body.indexOf(')')))];
  if (up === 'MULTIPOLYGON') return [...body.matchAll(/\(\(([^()]*)\)/g)].map(m => ring(m[1]));
  if (up === 'MULTILINESTRING') return [...body.matchAll(/\(([^()]*)\)/g)].map(m => ring(m[1]));
  return [];
}
function toElements(rows, keys, fixed) {
  const out = new Map();
  for (const r of rows) {
    const m = /\/(way|relation)\/(\d+)$/.exec(r.w?.value || '');
    if (!m || !r.wkt) continue;
    const id = m[1][0] + m[2],
      e = out.get(id) || { type: m[1], id: +m[2], tags: { ...fixed } };
    for (const k of keys) {
      const v = r[k.replace(/\W/g, '_')]?.value;
      if (v) e.tags[k] = k === 'wikidata' ? v.replace(/^.*\//, '') : v;
    }
    if (!out.has(id)) {
      const ls = wktLines(r.wkt.value).filter(l => l.length > 1);
      if (!ls.length) continue;
      if (ls.length === 1) {
        e.type = 'way';
        e.geometry = ls[0];
      } else {
        e.type = 'relation';
        e.members = ls.map(geometry => ({ geometry }));
      }
      out.set(id, e);
    }
  }
  return [...out.values()];
}
// All extras along the route. Two queries at a time; a kind that fails is tried once more, then it throws.
export async function osmExtras(route, prefs, o = {}) {
  const K = kinds(prefs, o),
    out = [];
  let i = 0;
  const one = async ([, keys, pat, pad, fixed]) => {
    const vars = ['w', 'wkt', ...keys.map(k => k.replace(/\W/g, '_'))],
      q = `${PRE}SELECT ${vars.map(v => '?' + v).join(' ')} WHERE { ${pat}${GEOM}${inBoxes(boxes(route, pad))} } LIMIT 6000`;
    const run = () => http(`${QLEVER_OSM}?query=${encodeURIComponent(q)}`, null, 45000);
    const r = await run().catch(async e => {
      await backoff(e, 2500);
      return run();
    });
    out.push(...toElements(r.results?.bindings || [], keys, fixed));
  };
  await Promise.all(
    [0, 1].map(async () => {
      while (i < K.length && !o.stop?.()) await one(K[i++]); // stop(): the answer came from elsewhere meanwhile
    }),
  );
  return out;
}
