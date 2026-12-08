// Weather along a leg at the time the train passes: fog, heavy rain or snow hide most sights.
// Open-Meteo forecast API (no key; free for non-commercial use; data CC BY 4.0): one request for up to 8 points.
import { http } from './net.js';
export const WX_URL = 'https://api.open-meteo.com/v1/forecast';
// WMO weather codes: 45/48 fog; 65/67 heavy rain; 73/75/86 snow; 82 violent showers; 95+ thunderstorm
const kindOf = (code, vis, rain) =>
  code === 45 || code === 48 || (vis != null && vis < 1500)
    ? 'fog'
    : [73, 75, 85, 86].includes(code)
      ? 'snow'
      : [65, 67, 82, 95, 96, 99].includes(code) || rain >= 3
        ? 'rain'
        : null;
// points: [{ s, lat, lon, t }] (t = when the train is there, ms). Returns { bad, cloud }: bad = [{ s, kind, vis }] for the
// points with poor visibility, cloud = the mean cloud cover along the leg in percent (null when unknown); or null when
// the forecast does not reach that far (16 days) or the request fails.
export const legWeather = async points => (await legSky(points))?.bad ?? null;
export async function legSky(points) {
  const now = Date.now(),
    last = Math.max(...points.map(p => p.t)),
    days = Math.ceil((last - now) / 86400e3) + 1;
  if (!points.length || days > 16 || last < now - 3600e3) return null;
  const qs = new URLSearchParams({
    latitude: points.map(p => p.lat.toFixed(3)).join(','),
    longitude: points.map(p => p.lon.toFixed(3)).join(','),
    hourly: 'visibility,weather_code,precipitation,cloud_cover',
    forecast_days: String(Math.max(1, days)),
    timezone: 'UTC',
  });
  let r;
  try {
    r = await http(`${WX_URL}?${qs}`, null, 12000);
  } catch {
    return null;
  }
  const list = Array.isArray(r) ? r : [r],
    out = [],
    cl = [];
  points.forEach((p, i) => {
    const h = list[i]?.hourly;
    if (!h?.time) return;
    const k = h.time.findIndex(x => Math.abs(Date.parse(x + ':00Z') - p.t) <= 1800e3);
    if (k < 0) return;
    const kind = kindOf(h.weather_code?.[k], h.visibility?.[k], h.precipitation?.[k] || 0);
    if (kind) out.push({ s: p.s, kind, vis: h.visibility?.[k] ?? null });
    if (h.cloud_cover?.[k] != null) cl.push(h.cloud_cover[k]);
  });
  return { bad: out, cloud: cl.length ? Math.round(cl.reduce((a, b) => a + b, 0) / cl.length) : null };
}
