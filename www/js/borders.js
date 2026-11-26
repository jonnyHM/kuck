// Country borders along a route, worked out on the phone from www/data/countries.json (Natural Earth, public domain;
// Europe to about 400 m, elsewhere about 3 km). No request is made.
let DATA = null;
export async function loadCountries(url = new URL('../data/countries.json', import.meta.url)) {
  if (!DATA)
    DATA =
      typeof url === 'string' || url.protocol !== 'file:'
        ? await (await fetch(url)).json()
        : JSON.parse((await import('fs')).readFileSync(url, 'utf8'));
  return DATA;
}
function inRing(r, x, y) {
  // ray casting; r = [x0, y0, x1, y1, …] in 1/1000 degree
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i],
      yi = r[i + 1],
      xj = r[j],
      yj = r[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function countryAt(lat, lon, hint) {
  const x = lon * 1000,
    y = lat * 1000,
    hit = c => lon >= c.b[0] && lon <= c.b[2] && lat >= c.b[1] && lat <= c.b[3] && c.p.some(r => inRing(r, x, y));
  if (hint && hit(hint)) return hint;
  return DATA.find(hit) || null;
}
// [{ s, from: 'LU', to: 'DE' }] for a route { lat, lon, n, step }. Sampled every 250 m; a country must hold for 2 km
// to count (rivers on a border wander across the simplified line), so a crossing is placed where the new one begins.
export async function bordersOf(route) {
  await loadCountries();
  const k = Math.max(1, Math.round(250 / route.step)),
    need = Math.ceil(2000 / (k * route.step)),
    out = [];
  let cur = null,
    cand = null,
    run = 0,
    at = 0;
  for (let i = 0; i < route.n; i += k) {
    const c = countryAt(route.lat[i], route.lon[i], cur);
    if (!c) continue; // where simplified borders overlap, the country you are in wins; over water: unknown
    if (!cur) {
      cur = c;
      continue;
    }
    if (c === cur) {
      cand = null;
      run = 0;
      continue;
    }
    if (c !== cand) {
      cand = c;
      run = 1;
      at = i;
    } else run++;
    if (run >= need) {
      out.push({ s: at * route.step, from: cur.id, to: cand.id });
      cur = cand;
      cand = null;
      run = 0;
    }
  }
  return out;
}
// the country's name in the app's language (the phone's own list of country names; the code if it has none)
export function countryName(id, lang) {
  try {
    return new Intl.DisplayNames([lang, lang === 'lb' ? 'de' : 'en'], { type: 'region' }).of(id) || id;
  } catch {
    return id;
  }
}
