// The ride card: a 1080×1350 picture of a finished ride to share, with times, trains, the route map and the best
// sights. Drawn on the phone.
import { loadCountries } from './borders.js';
const W = 1080,
  H = 1350,
  BLUE = '#2F5BEA',
  INK = '#111111',
  MUTE = '#8A8A85',
  BG = '#F6F6F3',
  LAND = '#ECECE6',
  EDGE = '#D6D6CF';
const FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// t: { kicker, title, date, when, trains, stats, seenTitle, brand, line } — the words, already in the user's language
export async function drawCard(sum, t) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = BG;
  g.fillRect(0, 0, W, H);
  const M = 84;
  // heading
  g.fillStyle = BLUE;
  g.font = `600 30px ${FONT}`;
  g.fillText(t.kicker.toUpperCase(), M, 118);
  g.fillStyle = INK;
  g.font = `700 60px ${FONT}`;
  const lines = wrap(g, t.title, W - 2 * M).slice(0, 2);
  lines.forEach((l, i) => g.fillText(l, M, 192 + i * 70));
  let y0 = 192 + (lines.length - 1) * 70 + 58;
  g.fillStyle = INK;
  g.font = `600 34px ${FONT}`;
  g.fillText(fit(g, [t.date, t.when].filter(Boolean).join(' · '), W - 2 * M), M, y0);
  if (t.trains) {
    y0 += 46;
    g.fillStyle = MUTE;
    g.font = `500 30px ${FONT}`;
    g.fillText(fit(g, t.trains, W - 2 * M), M, y0);
  }
  // the best sights seen: each name once, highest score first
  const seen = new Map();
  for (const i of (sum.items || []).filter(i => i.seen))
    if (!seen.has(i.name) || (i.score || 0) > (seen.get(i.name).score || 0)) seen.set(i.name, i);
  const best = [...seen.values()].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 4);
  const below = 90 + (best.length ? 64 + best.length * 56 : 0) + 70;
  const box = { x: M, y: y0 + 40, w: W - 2 * M, h: H - 130 - below - (y0 + 40) };
  const P = sum.path || [],
    items = (sum.items || []).filter(i => i.lat != null);
  if (P.length > 1) {
    const all = [...P, ...items.map(i => [i.lat, i.lon])],
      k = Math.cos(((all.reduce((a, p) => a + p[0], 0) / all.length) * Math.PI) / 180);
    const xs = all.map(p => p[1] * k),
      ys = all.map(p => -p[0]),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y1 = Math.min(...ys),
      y2 = Math.max(...ys);
    const sc = Math.min(box.w / Math.max(x1 - x0, 1e-6), box.h / Math.max(y2 - y1, 1e-6)) * 0.78;
    const ox = box.x + (box.w - (x1 - x0) * sc) / 2,
      oy = box.y + (box.h - (y2 - y1) * sc) / 2;
    const xy = (lat, lon) => [ox + (lon * k - x0) * sc, oy + (-lat - y1) * sc];
    // the countries around, in a rounded box
    g.save();
    round(g, box.x, box.y, box.w, box.h, 28);
    g.clip();
    g.fillStyle = '#F1F1EC';
    g.fillRect(box.x, box.y, box.w, box.h);
    try {
      const C = await loadCountries();
      g.fillStyle = LAND;
      g.strokeStyle = EDGE;
      g.lineWidth = 2;
      const la0 = -(y2 + box.h / sc),
        la1 = -(y1 - box.h / sc),
        lo0 = (x0 - box.w / sc) / k,
        lo1 = (x1 + box.w / sc) / k;
      for (const cn of C) {
        const [b0, b1, b2, b3] = cn.b;
        if (b2 < lo0 || b0 > lo1 || b3 < la0 || b1 > la1) continue;
        g.beginPath();
        for (const r of cn.p)
          for (let i = 0; i < r.length; i += 2) {
            const [x, y] = xy(r[i + 1] / 1000, r[i] / 1000);
            i ? g.lineTo(x, y) : g.moveTo(x, y);
          }
        g.fill('evenodd');
        g.stroke();
      }
    } catch {
      /* no outlines: the plain box */
    }
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = 'rgba(47,91,234,.18)';
    g.lineWidth = 26;
    path(
      g,
      P.map(p => xy(p[0], p[1])),
    );
    g.strokeStyle = BLUE;
    g.lineWidth = 9;
    path(
      g,
      P.map(p => xy(p[0], p[1])),
    );
    // sights seen: one dot each, and none on top of another (at most one per 30 px)
    const put = [];
    for (const i of [...items].filter(i => i.seen).sort((a, b) => (b.score || 0) - (a.score || 0))) {
      const [x, y] = xy(i.lat, i.lon);
      if (put.some(([px, py]) => Math.hypot(px - x, py - y) < 30)) continue;
      put.push([x, y]);
      dot(g, x, y, 11, '#fff', BLUE, 5);
    }
    // start, changes and destination, with their names
    const [sx, sy] = xy(...P[0]),
      [ex, ey] = xy(...P.at(-1)),
      labels = [
        [sx, sy, t.from, 'start'],
        ...(t.stops || []).filter(s => s.lat != null).map(s => [...xy(s.lat, s.lon), s.name, 'chg']),
        [ex, ey, t.to, 'end'],
      ];
    for (const [x, y, , kind] of labels)
      kind === 'chg'
        ? dot(g, x, y, 12, '#fff', INK, 6)
        : kind === 'end'
          ? dot(g, x, y, 18, INK, '#fff', 6)
          : dot(g, x, y, 16, '#fff', INK, 7);
    g.font = `600 30px ${FONT}`;
    for (const [x, y, name] of labels) {
      if (!name) continue;
      const w = g.measureText(name).width,
        left = x + 28 + w > box.x + box.w - 16,
        tx = left ? x - 28 - w : x + 28;
      g.lineWidth = 8;
      g.strokeStyle = '#F1F1EC';
      g.strokeText(name, tx, y + 10);
      g.fillStyle = INK;
      g.fillText(name, tx, y + 10);
    }
    g.restore();
  }
  // numbers and the best sights seen
  let y = box.y + box.h + 90;
  g.fillStyle = INK;
  g.font = `700 52px ${FONT}`;
  g.fillText(t.stats, M, y);
  if (best.length) {
    y += 64;
    g.fillStyle = MUTE;
    g.font = `600 26px ${FONT}`;
    g.fillText(t.seenTitle.toUpperCase(), M, y);
    g.font = `500 36px ${FONT}`;
    for (const i of best) {
      y += 56;
      dot(g, M + 12, y - 12, 9, BLUE, BLUE, 0);
      g.fillStyle = INK;
      g.fillText(fit(g, i.name, W - 2 * M - 40), M + 40, y);
    }
  }
  // the app
  g.fillStyle = INK;
  g.font = `800 40px ${FONT}`;
  g.fillText(t.brand, M, H - 76);
  const bw = g.measureText(t.brand).width;
  g.fillStyle = MUTE;
  g.font = `400 28px ${FONT}`;
  g.fillText(t.line, M + bw + 20, H - 78);
  return c;
}
function round(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function path(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}
function dot(g, x, y, r, fill, ring, w) {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.fillStyle = fill;
  g.fill();
  if (w) {
    g.lineWidth = w;
    g.strokeStyle = ring;
    g.stroke();
  }
}
function wrap(g, s, w) {
  const out = [];
  let cur = '';
  for (const word of String(s).split(' ')) {
    const n = cur ? cur + ' ' + word : word;
    if (g.measureText(n).width > w && cur) {
      out.push(cur);
      cur = word;
    } else cur = n;
  }
  if (cur) out.push(cur);
  return out;
}
function fit(g, s, w) {
  if (g.measureText(s).width <= w) return s;
  while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1);
  return s + '…';
}

// ---- the supporters' ticket: the ride as an old cardboard train ticket (1080×1350), stamped with the date ----
// t: { from, to, date, when, km, seen, of, best: [names], no, stamp, kick, seat, brand, seenTitle }
export function drawTicket(t) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const SERIF = 'Georgia, "Noto Serif", "Times New Roman", serif',
    MONO = '"Courier Prime", "Courier New", "Noto Sans Mono", monospace';
  // the table it lies on
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#3A3129');
  bg.addColorStop(1, '#221C17');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const X = 110,
    Y = 190,
    TW = W - 220,
    TH = 900;
  g.save();
  g.translate(W / 2, Y + TH / 2);
  g.rotate(-0.025);
  g.translate(-W / 2, -(Y + TH / 2));
  g.shadowColor = 'rgba(0,0,0,.45)';
  g.shadowBlur = 40;
  g.shadowOffsetY = 18;
  // cardboard, with the punched stub at the top
  const card = () => {
    g.beginPath();
    round(g, X, Y, TW, TH, 26);
  };
  card();
  g.fillStyle = '#E8DCBC';
  g.fill();
  g.shadowColor = 'transparent';
  g.save();
  card();
  g.clip();
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${90 + Math.random() * 60},${70 + Math.random() * 40},40,${Math.random() * 0.05})`;
    g.fillRect(X + Math.random() * TW, Y + Math.random() * TH, 2 + Math.random() * 3, 1);
  } // fibres
  g.fillStyle = '#B5452F';
  g.fillRect(X, Y, TW, 112); // the coloured band
  g.fillStyle = '#F6EED8';
  g.font = `700 30px ${SERIF}`;
  g.textAlign = 'center';
  g.fillText((t.brand + ' · ' + t.kick).toUpperCase(), W / 2, Y + 50);
  g.font = `400 24px ${MONO}`;
  g.fillText(t.seat.toUpperCase(), W / 2, Y + 88);
  g.restore();
  // the perforation under the band
  g.fillStyle = '#2C251F';
  for (let x = X + 26; x < X + TW - 20; x += 26) {
    g.beginPath();
    g.arc(x, Y + 150, 4.5, 0, 7);
    g.fill();
  }
  g.textAlign = 'left';
  const ink = '#2B241D',
    faded = 'rgba(43,36,29,.55)';
  g.fillStyle = faded;
  g.font = `600 22px ${MONO}`;
  g.fillText('FROM', X + 56, Y + 222);
  g.fillText('TO', X + 56, Y + 376);
  g.fillStyle = ink;
  g.font = `700 64px ${SERIF}`;
  g.fillText(fit(g, t.from, TW - 112), X + 56, Y + 290);
  g.fillText(fit(g, t.to, TW - 112), X + 56, Y + 444);
  // an arrow from the one to the other
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(X + 74, Y + 310);
  g.lineTo(X + 74, Y + 350);
  g.moveTo(X + 62, Y + 338);
  g.lineTo(X + 74, Y + 350);
  g.lineTo(X + 86, Y + 338);
  g.stroke();
  // details
  g.strokeStyle = 'rgba(43,36,29,.35)';
  g.lineWidth = 2;
  g.setLineDash([10, 8]);
  g.beginPath();
  g.moveTo(X + 56, Y + 492);
  g.lineTo(X + TW - 56, Y + 492);
  g.stroke();
  g.setLineDash([]);
  const cell = (k, v, x) => {
    g.fillStyle = faded;
    g.font = `600 20px ${MONO}`;
    g.fillText(k.toUpperCase(), x, Y + 540);
    g.fillStyle = ink;
    g.font = `700 36px ${SERIF}`;
    g.fillText(v, x, Y + 586);
  };
  cell(t.dateK, t.date, X + 56);
  cell(t.timeK, t.when, X + 360);
  cell('km', String(t.km || '–'), X + 620);
  g.fillStyle = faded;
  g.font = `600 20px ${MONO}`;
  g.fillText(t.seenTitle.toUpperCase(), X + 56, Y + 650);
  g.fillStyle = ink;
  g.font = `400 32px ${SERIF}`;
  (t.best || []).slice(0, 3).forEach((n, i) => g.fillText('· ' + fit(g, n, TW - 380), X + 56, Y + 700 + i * 44));
  if (t.more) {
    g.fillStyle = faded;
    g.font = `italic 400 28px ${SERIF}`;
    g.fillText(t.more, X + 56, Y + 700 + Math.min(3, t.best.length) * 44);
  }
  g.fillStyle = faded;
  g.font = `400 22px ${MONO}`;
  g.fillText('No. ' + t.no, X + 56, Y + TH - 40);
  // the stamp: a round violet ink stamp, a little crooked and uneven
  const sx = X + TW - 190,
    sy = Y + 735;
  g.save();
  g.translate(sx, sy);
  g.rotate(0.22);
  g.globalAlpha = 0.78;
  g.strokeStyle = '#5A3F8E';
  g.fillStyle = '#5A3F8E';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, 118, 0, 7);
  g.stroke();
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, 100, 0, 7);
  g.stroke();
  g.textAlign = 'center';
  let fs = 22;
  do g.font = `700 ${fs}px ${MONO}`;
  while (g.measureText(t.stamp.toUpperCase()).width > 160 && --fs > 12);
  g.fillText(t.stamp.toUpperCase(), 0, -48);
  g.font = `700 40px ${SERIF}`;
  g.fillText(t.date, 0, 12);
  g.font = `700 24px ${MONO}`;
  g.fillText(t.seen, 0, 56);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = Math.random() * 0.5;
    g.beginPath();
    g.arc((Math.random() - 0.5) * 240, (Math.random() - 0.5) * 240, Math.random() * 3, 0, 7);
    g.fill();
  } // the ink did not take everywhere
  g.restore();
  g.restore();
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(246,238,216,.7)';
  g.font = `600 28px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(t.line, W / 2, H - 80);
  return c;
}

// ---- the supporters' postcard: one sight as an old picture postcard (1500×1000) ----
// p: { name, img (a loaded Image or null), credit, hello, msg: [lines], date, brand, value }
export function drawPostcard(p) {
  const PW = 1500,
    PH = 1000,
    c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const g = c.getContext('2d');
  const SERIF = 'Georgia, "Noto Serif", "Times New Roman", serif',
    MONO = '"Courier Prime", "Courier New", "Noto Sans Mono", monospace';
  const bg = g.createLinearGradient(0, 0, PW, PH);
  bg.addColorStop(0, '#3A3129');
  bg.addColorStop(1, '#221C17');
  g.fillStyle = bg;
  g.fillRect(0, 0, PW, PH);
  const X = 70,
    Y = 70,
    CW = PW - 140,
    CH = PH - 140;
  g.save();
  g.translate(PW / 2, PH / 2);
  g.rotate(0.018);
  g.translate(-PW / 2, -PH / 2);
  g.shadowColor = 'rgba(0,0,0,.45)';
  g.shadowBlur = 40;
  g.shadowOffsetY = 18;
  g.fillStyle = '#F3EBD8';
  g.beginPath();
  round(g, X, Y, CW, CH, 10);
  g.fill();
  g.shadowColor = 'transparent';
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = `rgba(120,90,50,${Math.random() * 0.045})`;
    g.fillRect(X + Math.random() * CW, Y + Math.random() * CH, 2 + Math.random() * 3, 1);
  } // paper fibres
  // the picture side (left), with a white border
  const PX = X + 36,
    PY = Y + 36,
    PWd = 760,
    PHt = CH - 72 - 34;
  g.fillStyle = '#FFFFFF';
  g.fillRect(PX - 10, PY - 10, PWd + 20, PHt + 20);
  g.save();
  g.beginPath();
  g.rect(PX, PY, PWd, PHt);
  g.clip();
  let drawn = false;
  if (p.img)
    try {
      const s = Math.max(PWd / p.img.width, PHt / p.img.height),
        w = p.img.width * s,
        h = p.img.height * s;
      g.filter = 'sepia(.25) saturate(1.1) contrast(1.05)';
      g.drawImage(p.img, PX + (PWd - w) / 2, PY + (PHt - h) / 2, w, h);
      g.filter = 'none';
      drawn = true;
    } catch {
      drawn = false;
    }
  if (!drawn) {
    // no photo: a drawn landscape with the railway
    const sky = g.createLinearGradient(0, PY, 0, PY + PHt);
    sky.addColorStop(0, '#F7C98B');
    sky.addColorStop(0.55, '#F3A86B');
    sky.addColorStop(1, '#C9744B');
    g.fillStyle = sky;
    g.fillRect(PX, PY, PWd, PHt);
    g.fillStyle = '#FFE6B0';
    g.beginPath();
    g.arc(PX + PWd * 0.68, PY + PHt * 0.42, 70, 0, 7);
    g.fill();
    const hill = (y, a, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(PX, PY + PHt);
      for (let x = 0; x <= PWd; x += 10)
        g.lineTo(PX + x, PY + y + Math.sin(x / 120 + a) * 30 + Math.sin(x / 47 + a * 2) * 10);
      g.lineTo(PX + PWd, PY + PHt);
      g.fill();
    };
    hill(PHt * 0.55, 1, '#8E5A3C');
    hill(PHt * 0.68, 3, '#6E4430');
    hill(PHt * 0.8, 5, '#4E3024');
    g.strokeStyle = '#2A1A14';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(PX, PY + PHt * 0.9);
    g.lineTo(PX + PWd, PY + PHt * 0.9);
    g.stroke();
  }
  const sh = g.createLinearGradient(0, PY + PHt * 0.5, 0, PY + PHt);
  sh.addColorStop(0, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = sh;
  g.fillRect(PX, PY, PWd, PHt);
  g.fillStyle = '#FFF6E2';
  g.textAlign = 'left';
  g.font = `italic 400 34px ${SERIF}`;
  g.fillText(p.hello, PX + 36, PY + PHt - 130);
  g.font = `700 64px ${SERIF}`;
  let fs = 64;
  while (g.measureText(p.name).width > PWd - 72 && fs > 36) g.font = `700 ${(fs -= 2)}px ${SERIF}`;
  g.fillText(fit(g, p.name, PWd - 72), PX + 36, PY + PHt - 56);
  g.restore();
  if (p.credit) {
    g.fillStyle = 'rgba(43,36,29,.6)';
    g.font = `400 16px ${SERIF}`;
    g.textAlign = 'left';
    g.fillText(fit(g, 'Photo: ' + p.credit, PWd), PX, PY + PHt + 36);
  }
  // the writing side: a divider, the message on ruled lines, the stamp and the postmark
  const RX = PX + PWd + 60;
  g.strokeStyle = 'rgba(43,36,29,.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(RX - 26, PY + 40);
  g.lineTo(RX - 26, PY + PHt - 40);
  g.stroke();
  const SX = X + CW - 36 - 160,
    SY = PY + 6; // the stamp: a perforated edge, the Kuck window inside
  g.fillStyle = '#FFFDF6';
  g.beginPath();
  g.rect(SX, SY, 160, 196);
  g.fill();
  g.fillStyle = '#F3EBD8';
  for (let i = 0; i <= 10; i++)
    for (const [x, y] of [
      [SX + i * 16, SY],
      [SX + i * 16, SY + 196],
    ]) {
      g.beginPath();
      g.arc(x, y, 5, 0, 7);
      g.fill();
    }
  for (let i = 0; i <= 12; i++)
    for (const [x, y] of [
      [SX, SY + i * 16.3],
      [SX + 160, SY + i * 16.3],
    ]) {
      g.beginPath();
      g.arc(x, y, 5, 0, 7);
      g.fill();
    }
  g.fillStyle = '#2F5BEA';
  g.fillRect(SX + 14, SY + 14, 132, 168);
  g.fillStyle = '#fff';
  g.beginPath();
  round(g, SX + 34, SY + 56, 92, 60, 14);
  g.fill();
  g.strokeStyle = '#2F5BEA';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(SX + 104, SY + 86);
  g.lineTo(SX + 58, SY + 86);
  g.moveTo(SX + 71, SY + 73);
  g.lineTo(SX + 58, SY + 86);
  g.lineTo(SX + 71, SY + 99);
  g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.font = `700 22px ${SERIF}`;
  g.fillText(p.brand.toUpperCase(), SX + 80, SY + 152);
  g.font = `700 18px ${MONO}`;
  g.fillText(p.value, SX + 80, SY + 40);
  // the postmark over the stamp's corner: a ring with the date, and wavy lines
  g.save();
  g.translate(SX - 20, SY + 150);
  g.rotate(-0.2);
  g.globalAlpha = 0.7;
  g.strokeStyle = '#2B2B33';
  g.fillStyle = '#2B2B33';
  g.lineWidth = 3.5;
  g.beginPath();
  g.arc(0, 0, 70, 0, 7);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 58, 0, 7);
  g.stroke();
  g.textAlign = 'center';
  g.font = `700 16px ${MONO}`;
  g.fillText(p.brand.toUpperCase(), 0, -28);
  g.font = `700 22px ${MONO}`;
  g.fillText(p.date, 0, 8);
  g.font = `700 14px ${MONO}`;
  g.fillText('✦', 0, 36);
  g.lineWidth = 3;
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    for (let x = 70; x < 190; x += 4) g.lineTo(x, -30 + k * 20 + Math.sin(x / 14) * 6);
    g.stroke();
  }
  g.restore();
  // the message, in a handwriting-like italic on ruled lines
  g.textAlign = 'left';
  const LY = PY + 330;
  for (let i = 0; i < 5; i++) {
    g.strokeStyle = 'rgba(43,36,29,.3)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(RX, LY + i * 74);
    g.lineTo(X + CW - 40, LY + i * 74);
    g.stroke();
  }
  g.fillStyle = '#1F3B8A';
  g.font = `italic 400 34px ${SERIF}`;
  p.msg.slice(0, 5).forEach((m, i) => g.fillText(fit(g, m, X + CW - 40 - RX), RX + 4, LY - 16 + i * 74));
  g.restore();
  return c;
}

// ---- the supporters' passport: one ink stamp per country seen from the window (1080×1350) ----
// p: { title, sub, brand, stamps: [{ code, name, date, n, home }], more, homeW, tripsW }
export function drawPassport(p, page = 0) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const SERIF = 'Georgia, "Noto Serif", "Times New Roman", serif',
    MONO = '"Courier Prime", "Courier New", "Noto Sans Mono", monospace';
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1B2C4F');
  bg.addColorStop(1, '#0E182E');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H); // the passport's cover behind the page
  const X = 70,
    Y = 70,
    PW = W - 140,
    PH = H - 140;
  g.shadowColor = 'rgba(0,0,0,.5)';
  g.shadowBlur = 36;
  g.shadowOffsetY = 14;
  g.fillStyle = '#F1EAD6';
  g.beginPath();
  round(g, X, Y, PW, PH, 18);
  g.fill();
  g.shadowColor = 'transparent';
  g.save();
  g.beginPath();
  round(g, X, Y, PW, PH, 18);
  g.clip();
  g.strokeStyle = 'rgba(80,110,150,.10)';
  g.lineWidth = 1.2; // the fine wavy security pattern of a passport page
  for (let k = 0; k < 60; k++) {
    g.beginPath();
    for (let x = X; x <= X + PW; x += 6) g.lineTo(x, Y + k * 22 + Math.sin(x / 40 + k * 0.6) * 9);
    g.stroke();
  }
  g.restore();
  g.fillStyle = '#7A2E1E';
  g.textAlign = 'center';
  g.font = `700 22px ${MONO}`;
  g.fillText(p.brand.toUpperCase() + ' · PASSPORT · PASSEPORT · PASS', W / 2, Y + 64);
  g.fillStyle = '#2B241D';
  g.font = `700 50px ${SERIF}`;
  g.fillText(fit(g, p.title, PW - 80), W / 2, Y + 132);
  g.fillStyle = 'rgba(43,36,29,.6)';
  g.font = `400 26px ${SERIF}`;
  g.fillText(fit(g, p.sub, PW - 80), W / 2, Y + 174);
  const INKS = ['#6B3FA0', '#B5452F', '#2E6B4E', '#2F4F9E', '#8A5A12', '#1F6F7A'],
    cols = 3,
    cw = PW / cols,
    ch = 270,
    top = Y + 220;
  const hash = s => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  p.stamps.slice(page * 9, page * 9 + 9).forEach((s, i) => {
    const h = hash(s.code),
      cx = X + cw * (i % cols) + cw / 2 + ((h % 30) - 15),
      cy = top + ch * Math.floor(i / cols) + ch / 2 - 20 + ((h >> 5) % 24) - 12,
      ink = INKS[h % INKS.length],
      shape = (h >> 3) % 3;
    g.save();
    g.translate(cx, cy);
    g.rotate(((((h >> 7) % 30) - 15) * Math.PI) / 180);
    g.scale(0.86, 0.86);
    g.globalAlpha = 0.82;
    g.strokeStyle = ink;
    g.fillStyle = ink;
    if (shape === 0) {
      g.lineWidth = 5;
      g.beginPath();
      g.arc(0, 0, 110, 0, 7);
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 94, 0, 7);
      g.stroke();
    } else if (shape === 1) {
      g.lineWidth = 5;
      g.beginPath();
      round(g, -125, -88, 250, 176, 14);
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      round(g, -113, -76, 226, 152, 8);
      g.stroke();
    } else {
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(0, 0, 128, 90, 0, 0, 7);
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, 0, 112, 76, 0, 0, 7);
      g.stroke();
    }
    g.textAlign = 'center';
    let fs = 22;
    do g.font = `700 ${fs}px ${MONO}`;
    while (g.measureText(s.name.toUpperCase()).width > 170 && --fs > 12);
    g.fillText(s.name.toUpperCase(), 0, -44);
    g.font = `700 58px ${SERIF}`;
    g.fillText(s.code, 0, 18);
    g.font = `700 18px ${MONO}`;
    g.fillText(s.date, 0, 48);
    g.font = `700 15px ${MONO}`;
    g.fillText(s.home ? p.homeW : p.tripsW(s.n), 0, 70);
    g.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 140; k++) {
      g.globalAlpha = Math.random() * 0.5;
      g.beginPath();
      g.arc((Math.random() - 0.5) * 260, (Math.random() - 0.5) * 200, Math.random() * 3, 0, 7);
      g.fill();
    } // where the ink did not take
    g.restore();
  });
  const pages = Math.max(1, Math.ceil(p.stamps.length / 9));
  if (pages > 1) {
    g.fillStyle = 'rgba(43,36,29,.6)';
    g.textAlign = 'center';
    g.font = `700 26px ${MONO}`;
    g.fillText(`— ${page + 1} / ${pages} —`, W / 2, Y + PH - 150);
  }
  // the machine-readable lines at the foot of the page, as on a real passport. An easter egg: the holder is
  // Lucilinburhuc, the "little castle" Count Siegfried acquired in 963, where Luxembourg began; the number is 963.
  g.fillStyle = 'rgba(30,26,22,.78)';
  g.textAlign = 'left';
  g.font = `700 29px ${MONO}`;
  const mrz = ['P<LUXLUCILINBURHUC<<SIEGFRIED', 'L0963<<<<<LUX0963<<KUCK'].map(l => l.padEnd(44, '<'));
  mrz.forEach((l, i) => {
    let x = X + 44;
    const step = (PW - 88) / l.length;
    for (const ch of l) {
      g.fillText(ch, x, Y + PH - 86 + i * 44);
      x += step;
    }
  });
  return c;
}
