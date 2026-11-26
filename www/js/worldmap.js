// The map of all your trips over the country outlines (bundled, offline), with seen sights as dots; for the history
// screen and to share.
import { loadCountries } from './borders.js';

const FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const LIGHT = {
  bg: '#F6F6F3',
  land: '#E8E8E2',
  edge: '#CFCFC8',
  sea: '#F6F6F3',
  line: '#2F5BEA',
  halo: 'rgba(47,91,234,.18)',
  dot: '#2F5BEA',
  ring: '#FFFFFF',
  ink: '#111111',
  mute: '#8A8A85',
};
export const DARK = {
  bg: '#111111',
  land: '#1E1E1E',
  edge: '#333333',
  sea: '#111111',
  line: '#7C9CFF',
  halo: 'rgba(124,156,255,.22)',
  dot: '#7C9CFF',
  ring: '#111111',
  ink: '#EAEAEA',
  mute: '#8F8F8F',
};

// the supporters' map styles: night (dark, glowing route), vintage paper, blueprint (white lines on blue, with a grid)
export const MAPSTYLE = {
  night: {
    bg: '#070B1A',
    land: '#111A33',
    edge: '#22305A',
    sea: '#070B1A',
    line: '#FFD879',
    halo: 'rgba(255,216,121,.28)',
    dot: '#FFF2C4',
    ring: '#070B1A',
    ink: '#F3F1E8',
    mute: '#8C93AD',
    glow: 14,
  },
  paper: {
    bg: '#EFE3C6',
    land: '#E3D2AA',
    edge: '#B59B6A',
    sea: '#EADCBB',
    line: '#8E2F22',
    halo: 'rgba(142,47,34,.16)',
    dot: '#8E2F22',
    ring: '#EFE3C6',
    ink: '#3A2E20',
    mute: '#7D6C52',
    paper: 1,
  },
  blueprint: {
    bg: '#1D4E9E',
    land: '#21569F',
    edge: 'rgba(255,255,255,.55)',
    sea: '#1D4E9E',
    line: '#FFFFFF',
    halo: 'rgba(255,255,255,.18)',
    dot: '#FFFFFF',
    ring: '#1D4E9E',
    ink: '#FFFFFF',
    mute: '#B8CBEB',
    grid: 'rgba(255,255,255,.12)',
  },
};
// The area to show: all trip lines and seen sights, with a margin; never smaller than about 3° across.
function frame(hist) {
  const pts = [];
  for (const h of hist) {
    for (const p of h.path || []) pts.push(p);
    for (const i of h.items || []) if (i.seen && i.lat != null) pts.push([i.lat, i.lon]);
  }
  if (!pts.length) return null;
  let la0 = Infinity,
    la1 = -Infinity,
    lo0 = Infinity,
    lo1 = -Infinity;
  for (const [la, lo] of pts) {
    la0 = Math.min(la0, la);
    la1 = Math.max(la1, la);
    lo0 = Math.min(lo0, lo);
    lo1 = Math.max(lo1, lo);
  }
  const cla = (la0 + la1) / 2,
    clo = (lo0 + lo1) / 2,
    k = Math.cos((cla * Math.PI) / 180);
  // half width and half height, in degrees of latitude: the trips fill the box (with a margin), never closer than 0.6°
  return { cla, clo, k, hx: Math.max(((lo1 - lo0) / 2) * k, 0.6) * 1.18, hy: Math.max((la1 - la0) / 2, 0.6) * 1.18 };
}

// The view that fits all trips into box: centre and pixels per degree of latitude.
export function fitView(hist, box) {
  const F = frame(hist);
  if (!F) return null;
  return { cla: F.cla, clo: F.clo, s: Math.min(box.w / (2 * F.hx), box.h / (2 * F.hy)) };
}
// Draws into box {x, y, w, h} with view {cla, clo, s} (default: all trips fitted). Returns the view, or null when there
// is nothing to draw.
export async function drawTrips(g, box, hist, pal = LIGHT, scale = 1, view = null) {
  const V = view || fitView(hist, box);
  if (!V) return null;
  const C = await loadCountries();
  const k = Math.cos((Math.max(-60, Math.min(60, V.cla)) * Math.PI) / 180),
    s = V.s,
    cx = box.x + box.w / 2,
    cy = box.y + box.h / 2;
  let off = 0;
  const xy = (la, lo) => [cx + (lo + off - V.clo) * k * s, cy - (la - V.cla) * s];
  const offs = [-360, 0, 360].filter(o => Math.abs(V.clo - o) < 180 + box.w / 2 / s / k + 1);
  const dLa = box.h / 2 / s + 1,
    dLo = box.w / 2 / s / k + 1;
  g.save();
  g.beginPath();
  g.rect(box.x, box.y, box.w, box.h);
  g.clip();
  g.fillStyle = pal.sea;
  g.fillRect(box.x, box.y, box.w, box.h);
  if (pal.grid) {
    g.strokeStyle = pal.grid;
    g.lineWidth = 1 * scale;
    const st = 24 * scale;
    g.beginPath();
    for (let x = box.x; x < box.x + box.w; x += st) {
      g.moveTo(x, box.y);
      g.lineTo(x, box.y + box.h);
    }
    for (let y = box.y; y < box.y + box.h; y += st) {
      g.moveTo(box.x, y);
      g.lineTo(box.x + box.w, y);
    }
    g.stroke();
  }
  g.lineJoin = 'round';
  g.lineWidth = 1 * scale;
  g.fillStyle = pal.land;
  g.strokeStyle = pal.edge;
  for (off of offs)
    for (const c of C) {
      const [b0, b1, b2, b3] = c.b;
      if (b2 + off < V.clo - dLo || b0 + off > V.clo + dLo || b3 < V.cla - dLa || b1 > V.cla + dLa) continue;
      g.beginPath();
      for (const r of c.p) {
        let px = 1e9,
          py = 1e9;
        for (let i = 0; i < r.length; i += 2) {
          const [x, y] = xy(r[i + 1] / 1000, r[i] / 1000);
          if (!i) {
            g.moveTo(x, y);
            px = x;
            py = y;
          } else if (Math.abs(x - px) + Math.abs(y - py) >= 1 || i >= r.length - 2) {
            g.lineTo(x, y);
            px = x;
            py = y;
          }
        }
      }
      g.fill('evenodd');
      g.stroke();
    }
  if (pal.paper) {
    let r = 7;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < (box.w * box.h) / 90; i++) {
      g.fillStyle = `rgba(110,80,40,${rnd() * 0.07})`;
      g.fillRect(box.x + rnd() * box.w, box.y + rnd() * box.h, 1.5 * scale, 1.5 * scale);
    } // the grain of old paper
    const v = g.createRadialGradient(cx, cy, Math.min(box.w, box.h) * 0.3, cx, cy, Math.max(box.w, box.h) * 0.75);
    v.addColorStop(0, 'rgba(120,80,30,0)');
    v.addColorStop(1, 'rgba(120,80,30,.22)');
    g.fillStyle = v;
    g.fillRect(box.x, box.y, box.w, box.h);
  }
  // trips: a soft wide line under a sharp one; seen sights on top
  g.lineCap = 'round';
  if (pal.glow) {
    g.shadowColor = pal.line;
    g.shadowBlur = pal.glow * scale;
  }
  for (const [w, col] of [
    [9 * scale, pal.halo],
    [3 * scale, pal.line],
  ]) {
    g.lineWidth = w;
    g.strokeStyle = col;
    for (off of offs)
      for (const h of hist) {
        const P = h.path || [];
        if (P.length < 2) continue;
        g.beginPath();
        P.forEach(([la, lo], i) => {
          const [x, y] = xy(la, lo);
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        });
        g.stroke();
      }
  }
  g.shadowBlur = 0;
  for (off of offs)
    for (const h of hist)
      for (const i of h.items || [])
        if (i.seen && i.lat != null) {
          const [x, y] = xy(i.lat, i.lon);
          if (x < box.x - 5 || x > box.x + box.w + 5 || y < box.y - 5 || y > box.y + box.h + 5) continue;
          g.beginPath();
          g.arc(x, y, 3.2 * scale, 0, 2 * Math.PI);
          g.fillStyle = pal.dot;
          g.fill();
          g.lineWidth = 1.2 * scale;
          g.strokeStyle = pal.ring;
          g.stroke();
        }
  g.restore();
  return V;
}

// The picture to share. t: { kicker, title, stats, brand, line } in the user's language.
export async function drawTripsCard(hist, t, pal = LIGHT) {
  const W = 1080,
    H = 1350,
    M = 84,
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = pal.bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = pal.line;
  g.font = `600 30px ${FONT}`;
  g.fillText(t.kicker.toUpperCase(), M, 120);
  g.fillStyle = pal.ink;
  g.font = `700 64px ${FONT}`;
  g.fillText(t.title, M, 200);
  g.fillStyle = pal.mute;
  g.font = `400 32px ${FONT}`;
  g.fillText(t.stats, M, 254);
  const box = { x: M, y: 300, w: W - 2 * M, h: H - 300 - 170 };
  g.save();
  g.beginPath();
  g.roundRect?.(box.x, box.y, box.w, box.h, 28);
  g.clip();
  await drawTrips(g, box, hist, pal, 2.2);
  g.restore();
  g.fillStyle = pal.ink;
  g.font = `800 40px ${FONT}`;
  g.fillText(t.brand, M, H - 76);
  const bw = g.measureText(t.brand).width;
  g.fillStyle = pal.mute;
  g.font = `400 28px ${FONT}`;
  g.fillText(t.line, M + bw + 20, H - 78);
  return c;
}
