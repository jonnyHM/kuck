// Kuck · recap video · "Your year on rails" drawn frame by frame and saved as an MP4 to share (1080 × 1920, 30 frames a s).
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
// ---------- drawing ----------
// The same pages as the story on screen, with the same timings and curves, drawn on a canvas at a given moment.
// Sizes are in the story's own units (a phone 390 wide; the video is 390 × 693 of them, scaled to 1080 × 1920).
const VW = 390,
  VH = 693.33,
  VS = 1080 / 390,
  FPS = 30;
// cubic-bezier(x1, y1, x2, y2) as in CSS: progress over time
function bez(x1, y1, x2, y2) {
  const B = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0,
      hi = 1,
      t = x;
    for (let i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      if (B(x1, x2, t) < x) lo = t;
      else hi = t;
    }
    return B(y1, y2, t);
  };
}
const EZ = {
  ease: bez(0.2, 0.8, 0.2, 1),
  drive: bez(0.25, 0.1, 0.2, 1),
  rise: bez(0.2, 1.25, 0.4, 1),
  pop: bez(0.3, 1.5, 0.5, 1),
  grow: bez(0.3, 1.4, 0.5, 1),
  pop6: bez(0.3, 1.6, 0.5, 1),
  draw: bez(0.45, 0, 0.25, 1),
  out: bez(0.5, 0, 0.75, 0),
  fall: bez(0.3, 0.2, 0.6, 1),
  lin: x => Math.max(0, Math.min(1, x)),
  eo: bez(0, 0, 0.58, 1),
};
// an animation like a CSS one: time t since the page appeared, a delay, a length; keyframes [at 0..1, value] with the
// curve applied in each step (as CSS does); before its start it shows its first frame (fill "both")
function kf(t, delay, dur, frames, ez) {
  const x = Math.max(0, Math.min(1, (t - delay) / dur));
  for (let i = 1; i < frames.length; i++) {
    const [a, va] = frames[i - 1],
      [b, vb] = frames[i];
    if (x <= b || i === frames.length - 1) {
      const k = ez((x - a) / (b - a || 1));
      return Array.isArray(va) ? va.map((v, j) => v + (vb[j] - v) * k) : va + (vb - va) * k;
    }
  }
  return frames.at(-1)[1];
}
const yfont = (w, px) => `${w} ${px}px ${getComputedStyle(document.body).fontFamily}`;
const lineCount = (g, s, w) => {
  let n = 1,
    line = '';
  for (const wd of String(s).split(' ')) {
    const tr = line ? line + ' ' + wd : wd;
    if (g.measureText(tr).width > w && line) {
      n++;
      line = wd;
    } else line = tr;
  }
  return n;
}; // lines the text will take at this font
function wrapText(g, s, x, y, w, lh) {
  const lines = [];
  for (const para of String(s).split('\n')) {
    let line = '';
    for (const wd of para.split(' ')) {
      const tr = line ? line + ' ' + wd : wd;
      if (g.measureText(tr).width > w && line) {
        lines.push(line);
        line = wd;
      } else line = tr;
    }
    lines.push(line);
  }
  lines.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return lines.length;
}
const hueOf = k =>
  ({ open: 226, km: 212, months: 250, sights: 200, most: 262, long: 218, miles: 276, end: 236 })[k] ?? 226;
// the locomotive of the app as a picture (white and light blue), without its wheels: they are drawn turning
const LOCO_IMG = {};
function locoImg(k = trainKind()) {
  if (LOCO_IMG[k]) return LOCO_IMG[k];
  const H = locoHTML(k),
    svg = H.slice(H.indexOf('<svg'), H.indexOf('</svg>') + 6)
      .replace(/<g class="wh\d+">.*?<\/g>/g, '')
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="176" height="166" ')
      .replace('>', '><style>.lk{fill:#fff}.lb{fill:#A9BEFF}.lw{fill:#2F5BEA}</style>');
  const im = (LOCO_IMG[k] = new Image());
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return im;
}
function wheel(g, x, y, r, a) {
  g.save();
  g.translate(x, y);
  g.rotate((a * Math.PI) / 180);
  g.beginPath();
  g.arc(0, 0, r - 2, 0, 7);
  g.fillStyle = '#1D3FAF';
  g.fill();
  g.lineWidth = 4 * 0.75;
  g.strokeStyle = '#fff';
  g.stroke();
  g.beginPath();
  g.moveTo(-r + 3, 0);
  g.lineTo(r - 3, 0);
  g.moveTo(0, -r + 3);
  g.lineTo(0, r - 3);
  g.lineWidth = 2.5 * 0.75;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 3 * 0.75, 0, 7);
  g.fillStyle = '#fff';
  g.fill();
  g.restore();
}
// a figure counting up as on screen (slow start and end, from 0.25 s), then its squash when it lands
const countAt = (tt, to, ms) => {
  const k = Math.max(0, Math.min(1, (tt - 0.25) / (ms / 1000))),
    e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
  return Math.round(to * e);
};
function bigNum(g, tt, v, x, y, size, ms, unit, unitDelay) {
  const s = kf(
      tt,
      0.25 + ms / 1000,
      0.55,
      [
        [0, [1, 1]],
        [0.3, [1.1, 0.9]],
        [0.6, [0.97, 1.04]],
        [1, [1, 1]],
      ],
      EZ.ease,
    ),
    a = kf(
      tt,
      0.1,
      0.6,
      [
        [0, 0],
        [1, 1],
      ],
      EZ.ease,
    ),
    dy = kf(
      tt,
      0.1,
      0.6,
      [
        [0, 26],
        [1, 0],
      ],
      EZ.ease,
    );
  g.save();
  g.globalAlpha *= a;
  g.translate(x, y + dy);
  g.scale(s[0], s[1]);
  g.font = yfont(800, size);
  g.fillStyle = '#fff';
  const txt = countAt(tt, v, ms).toLocaleString(loc());
  g.fillText(txt, 0, 0);
  const w = g.measureText(txt).width;
  g.restore();
  if (unit)
    rise(g, tt, unitDelay, () => {
      g.font = yfont(750, size * 0.42);
      g.fillText(unit, x + w + 8, y);
    });
}
function rise(g, tt, d, draw) {
  const a = kf(
      tt,
      d,
      0.75,
      [
        [0, 0],
        [1, 1],
      ],
      EZ.rise,
    ),
    dy = kf(
      tt,
      d,
      0.75,
      [
        [0, 26],
        [1, 0],
      ],
      EZ.rise,
    );
  if (a <= 0) return;
  g.save();
  g.globalAlpha *= Math.min(1, a);
  g.translate(0, dy);
  g.fillStyle = '#fff';
  draw();
  g.restore();
}
const pathLen = d => {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  return p;
};
// the height of the map on the last page: what is left above the goodbye (28 between them), 150 to 330; kept per name
let END_H = null;
function endMapH() {
  if (END_H?.[0] === byeText()) return END_H[1];
  const g = new OffscreenCanvas(1, 1).getContext('2d');
  g.font = yfont(700, 44);
  const base = VH - 70,
    textTop = base - 40 - (lineCount(g, byeText(), VW - 48) - 1) * 49 - 44;
  END_H = [byeText(), Math.max(150, Math.min(330, textTop - 28 - (110 + 24)))];
  return END_H[1];
}
// one page at time tt since it appeared
function drawPage(g, R, pg, tt, imgs) {
  const L = 24,
    W = VW - 48,
    base = VH - 70; // left edge, width, where the big figure sits
  const text = (s, x, y, w, size, weight = 700, lh = 1.12, op = 1) => {
    g.font = yfont(weight, size);
    g.globalAlpha *= op;
    const n = wrapText(g, s, x, y, w, size * lh);
    g.globalAlpha /= op;
    return n;
  };
  if (pg.k === 'open') {
    const x0 =
        L +
        30 +
        kf(
          tt,
          0.15,
          2,
          [
            [0, 468],
            [0.82, -10],
            [1, 0],
          ],
          EZ.drive,
        ),
      yb = 110 + 70 + 180 - 10;
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fillRect(0, yb + 2, VW, 3);
    // smoke (three puffs, each 1.1 s, rising behind the chimney)
    if (trainKind() === 'steam')
      for (let i = 0; i < 3; i++) {
        const q = ((((tt - i * 0.37) % 1.1) + 1.1) % 1.1) / 1.1,
          e = EZ.eo(q);
        g.save();
        g.globalAlpha = 0.55 * (1 - e);
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(x0 + 28 + 8 + 54 * e, yb - 125 + 14 + 8 - 30 * e, 8 * (0.5 + 1.8 * e), 0, 7);
        g.fill();
        g.restore();
      }
    const li = locoImg();
    if (li.complete) g.drawImage(li, x0, yb - 125, 132, 125);
    const a18 = kf(
        tt,
        0.15,
        2,
        [
          [0, 2240],
          [0.82, -48],
          [1, 0],
        ],
        EZ.drive,
      ),
      a12 = kf(
        tt,
        0.15,
        2,
        [
          [0, 3590],
          [0.82, -76],
          [1, 0],
        ],
        EZ.drive,
      );
    for (const [cx, cy, r] of TRAIN_WHEELS[trainKind()])
      wheel(g, x0 + cx * 0.75, yb - 125 + cy * 0.75, r * 0.75, r > 12 ? a18 : (a12 * 12) / r);
    for (let i = 0; i < 3; i++) {
      const bx = kf(
          tt,
          1.75 + i * 0.07,
          0.5,
          [
            [0, 0],
            [0.4, -7],
            [1, 0],
          ],
          EZ.ease,
        ),
        sx = kf(
          tt,
          1.75 + i * 0.07,
          0.5,
          [
            [0, 1],
            [0.4, 0.96],
            [1, 1],
          ],
          EZ.ease,
        ),
        x = x0 + 132 + 6 + i * 84 + bx,
        y = yb - 9 - 58;
      g.save();
      g.translate(x, y);
      g.scale(sx, 1);
      g.fillStyle = 'rgba(255,255,255,.88)';
      g.beginPath();
      g.roundRect(0, 0, 78, 58, 8);
      g.fill();
      g.restore();
      for (const wx of [18, 60]) {
        g.beginPath();
        g.arc(x + wx, yb - 9 + 2, 8, 0, 7);
        g.fillStyle = '#1D3FAF';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#fff';
        g.stroke();
      }
    }
    const nm = yrName(),
      up = nm ? 40 : 0;
    rise(g, tt, 1.9, () => {
      g.font = yfont(650, 15);
      g.globalAlpha *= 0.9;
      g.fillText(t2u(yrTitle()), L, base - 110 - up);
    });
    rise(g, tt, 2.05, () => {
      g.font = yfont(800, 120);
      g.fillText(String(R.y), L - 4, base - up);
    });
    if (nm)
      rise(g, tt, 2.25, () => {
        g.font = yfont(700, 28);
        let s = nm;
        while (g.measureText(s).width > W && s.length > 2) s = s.slice(0, -2) + '…';
        g.fillText(s, L, base);
      });
    return;
  }
  if (pg.k === 'end') {
    if (imgs.map) {
      // the year's trips on the map, coming in slowly (as on screen: 1.6 s, from a little larger); it ends 28 above the goodbye
      const mh = endMapH(),
        a = kf(
          tt,
          0,
          1.6,
          [
            [0, 0],
            [1, 1],
          ],
          EZ.ease,
        ),
        z = kf(
          tt,
          0,
          1.6,
          [
            [0, 1.12],
            [1, 1],
          ],
          EZ.ease,
        );
      g.save();
      g.globalAlpha *= a;
      g.translate(L + W / 2, 110 + 24 + mh / 2);
      g.scale(z, z);
      g.translate(-W / 2, -mh / 2);
      g.beginPath();
      g.roundRect(0, 0, W, mh, 20);
      g.clip();
      g.fillStyle = 'rgba(255,255,255,.05)';
      g.fillRect(0, 0, W, mh);
      g.drawImage(imgs.map, 0, 0, W, mh);
      g.restore();
    }
    for (let i = 0; i < 26; i++) {
      const x = (((i * 37) % 100) / 100) * VW,
        r = (i * 53) % 360,
        p = kf(
          tt,
          i * 0.07,
          3.4,
          [
            [0, [0, 0, 0, 1]],
            [0.5, [18, VH * 0.45, r, 1]],
            [1, [-10, VH * 0.92, 2 * r, 0]],
          ],
          EZ.fall,
        );
      if (tt < i * 0.07) continue;
      g.save();
      g.globalAlpha = 0.9 * p[3];
      g.translate(x + p[0], -20 + p[1]);
      g.rotate((p[2] * Math.PI) / 180);
      g.fillStyle = i % 3 === 0 ? '#FFD25A' : i % 4 === 0 ? '#A9BEFF' : '#fff';
      if (i % 4 === 0) {
        g.beginPath();
        g.arc(0, 0, 3.5, 0, 7);
        g.fill();
      } else g.fillRect(-4.5, -7, 9, 14);
      g.restore();
    }
    g.font = yfont(700, 44);
    const bye = byeText(),
      lines = lineCount(g, bye, W);
    rise(g, tt, 0.15, () => text(bye, L, base - 40 - (lines - 1) * 49, W, 44));
    rise(g, tt, 0.5, () => text(t('ryBye2', R.y + 1), L, base, W, 17, 500, 1.3, 0.85));
    return;
  }
  // the pages with a big figure: the picture above, the figure, its title and line below
  const lay = () => {
    g.font = yfont(700, 30);
    const h2n = Math.max(1, Math.ceil(g.measureText(pg.h2).width / W));
    return { yNum: base - 26 - (pg.p ? 26 : 0) - h2n * 34, h2n };
  };
  const { yNum } = lay();
  if (pg.k === 'km') {
    const d = 'M-10 90 C60 90 70 30 140 40 S230 110 310 60',
      P = pathLen(d),
      len = P.getTotalLength(),
      k = kf(
        tt,
        0.2,
        1.8,
        [
          [0, 0],
          [1, 1],
        ],
        EZ.draw,
      ),
      s = W / 300;
    g.save();
    g.translate(L, 100);
    g.scale(s, s);
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.setLineDash([len * k, len]);
    g.stroke(new Path2D(d));
    g.setLineDash([]);
    const pt = P.getPointAtLength(len * k);
    g.beginPath();
    g.arc(pt.x, pt.y, 9, 0, 7);
    g.fillStyle = '#fff';
    g.fill();
    g.restore();
    bigNum(g, tt, R.km, L, yNum, 96, 1400, 'km', 0.5);
  } else if (pg.k === 'months') {
    const mx = Math.max(1, ...R.months),
      best = R.months.indexOf(mx),
      bw = (W - 66) / 12,
      bottom = 110 + 40 + 190 - 20;
    R.months.forEach((v, m) => {
      const h = (v / mx) * 150 + 4,
        sc =
          kf(
            tt,
            0.3 + m * 0.06,
            0.7,
            [
              [0, 0],
              [1, 1],
            ],
            EZ.grow,
          ) *
          (m === best
            ? kf(
                tt,
                1.5,
                0.9,
                [
                  [0, 1],
                  [0.5, 1.08],
                  [1, 1],
                ],
                EZ.ease,
              )
            : 1),
        x = L + m * (bw + 6);
      g.fillStyle = m === best ? '#fff' : 'rgba(255,255,255,.38)';
      g.beginPath();
      g.roundRect(x, bottom - h * sc, bw, h * sc, [6, 6, 3, 3]);
      g.fill();
      g.font = yfont(500, 11);
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.textAlign = 'center';
      g.fillText(t2u(MONTH(m).replace('.', '')), x + bw / 2, bottom + 16);
      g.textAlign = 'left';
    });
    bigNum(g, tt, R.trips, L, yNum, 96, 1400);
  } else if (pg.k === 'sights') {
    const tw = (W - 24) / 3,
      th = 122; // room for a two-line name ("Castles and forts")
    R.top.slice(0, 6).forEach(([c, v], i) => {
      const x = L + (i % 3) * (tw + 12),
        y = 110 + 34 + Math.floor(i / 3) * (th + 12),
        s = kf(
          tt,
          0.5 + i * 0.09,
          0.6,
          [
            [0, 0.4],
            [1, 1],
          ],
          EZ.pop,
        ),
        rot = kf(
          tt,
          0.5 + i * 0.09,
          0.6,
          [
            [0, -10],
            [1, 0],
          ],
          EZ.pop,
        ),
        a = kf(
          tt,
          0.5 + i * 0.09,
          0.6,
          [
            [0, 0],
            [1, 1],
          ],
          EZ.pop,
        );
      if (tt < 0.5 + i * 0.09) return;
      g.save();
      g.globalAlpha = Math.min(1, a);
      g.translate(x + tw / 2, y + th / 2);
      g.rotate((rot * Math.PI) / 180);
      g.scale(s, s);
      g.translate(-tw / 2, -th / 2);
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.beginPath();
      g.roundRect(0, 0, tw, th, 16);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.18)';
      g.beginPath();
      g.arc(12 + 17, 12 + 17, 17, 0, 7);
      g.fill();
      g.save();
      g.translate(12 + 7, 12 + 7);
      g.scale(20 / 24, 20 / 24);
      g.strokeStyle = '#fff';
      g.lineWidth = 1.8;
      g.lineCap = g.lineJoin = 'round';
      g.stroke(new Path2D(CATG[c] || CATG.monuments));
      g.restore();
      g.fillStyle = '#fff';
      g.font = yfont(700, 24);
      g.fillText(String(v), 12, 12 + 34 + 26);
      g.font = yfont(500, 12);
      g.globalAlpha *= 0.9;
      wrapText(g, t('c_' + c), 12, 12 + 34 + 44, tw - 24, 15);
      g.restore();
    });
    bigNum(g, tt, R.sights, L, yNum, 96, 1400);
  } else if (pg.k === 'most') {
    const cx = VW / 2,
      cy = 110 + 30 + 85,
      p = kf(
        tt,
        0.15,
        0.9,
        [
          [0, [0, -120, 0.9, 0.9]],
          [0.55, [1, 0, 1.08, 0.9]],
          [0.75, [1, 0, 0.97, 1.04]],
          [1, [1, 0, 1, 1]],
        ],
        EZ.ease,
      );
    g.save();
    g.globalAlpha = p[0];
    g.translate(cx, cy + p[1]);
    g.scale(p[2], p[3]);
    g.beginPath();
    g.arc(0, 0, 85, 0, 7);
    g.save();
    g.clip();
    const im = imgs.most;
    if (im) {
      const z = 1 + 0.18 * (1 - EZ.eo(Math.min(1, tt / 6))),
        sz = 170 * z,
        ar = im.width / im.height,
        w = ar > 1 ? sz * ar : sz,
        h = ar > 1 ? sz : sz / ar;
      g.drawImage(im, -w / 2, -h / 2, w, h);
    } else {
      g.fillStyle = 'rgba(255,255,255,.15)';
      g.fillRect(-85, -85, 170, 170);
      g.save();
      g.scale(56 / 24, 56 / 24);
      g.translate(-12, -12);
      g.strokeStyle = '#fff';
      g.lineWidth = 1.8;
      g.lineCap = g.lineJoin = 'round';
      g.stroke(new Path2D(CATG[R.mostCat] || CATG.monuments));
      g.restore();
    }
    g.restore();
    g.lineWidth = 5;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.arc(0, 0, 87.5, 0, 7);
    g.stroke();
    g.restore();
    const n = Math.min(R.most[1], 12),
      tw = n * 5 + (n - 1) * 8;
    for (let i = 0; i < n; i++) {
      const s = kf(
        tt,
        0.9 + i * 0.12,
        0.35,
        [
          [0, 0],
          [1, 1],
        ],
        EZ.pop6,
      );
      g.fillStyle = '#fff';
      g.beginPath();
      g.roundRect(cx - tw / 2 + i * 13, cy + 85 + 20 + 30 - 30 * s, 5, 30 * s, 3);
      g.fill();
    }
    bigNum(g, tt, R.most[1], L, yNum, 96, 600, '×', 0);
  } else if (pg.k === 'miles') {
    // one row per milestone, popping in one after another
    R.miles.slice(0, 6).forEach((m, i) => {
      const y = 110 + 24 + i * 56,
        d = 0.4 + i * 0.1,
        sc = kf(
          tt,
          d,
          0.6,
          [
            [0, 0.4],
            [1, 1],
          ],
          EZ.pop,
        ),
        a = kf(
          tt,
          d,
          0.6,
          [
            [0, 0],
            [1, 1],
          ],
          EZ.pop,
        );
      if (tt < d) return;
      g.save();
      g.globalAlpha = Math.min(1, a);
      g.translate(L + W / 2, y + 23);
      g.scale(sc, sc);
      g.translate(-W / 2, -23);
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.beginPath();
      g.roundRect(0, 0, W, 46, 14);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.18)';
      g.beginPath();
      g.arc(23, 23, 15, 0, 7);
      g.fill();
      if (m.type === 'country') {
        g.fillStyle = '#fff';
        g.font = yfont(400, 17);
        g.textAlign = 'center';
        g.fillText(flag(m.id), 23, 29);
        g.textAlign = 'left';
      } else if (imgs.miles?.[i]?.complete) g.drawImage(imgs.miles[i], 13, 13, 20, 20);
      g.fillStyle = '#fff';
      g.font = yfont(600, 15);
      let s = mileText(m)[0];
      while (g.measureText(s).width > W - 60 && s.length > 4) s = s.slice(0, -2) + '…';
      g.fillText(s, 48, 28);
      g.restore();
    });
    bigNum(g, tt, R.miles.length, L, yNum, 96, 1400);
  } else if (pg.k === 'long') {
    const svg = pathSVG(R.long.path),
      d = svg.match(/ d="([^"]+)"/)?.[1];
    if (d) {
      const P = pathLen(d),
        len = P.getTotalLength(),
        k = kf(
          tt,
          0.3,
          2.2,
          [
            [0, 0],
            [1, 1],
          ],
          EZ.draw,
        ),
        s = W / 300,
        a = P.getPointAtLength(0),
        b = P.getPointAtLength(len);
      g.save();
      g.translate(L, 110 + 30);
      g.scale(s, s);
      g.lineCap = g.lineJoin = 'round';
      const p2 = new Path2D(d);
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.lineWidth = 7;
      g.stroke(p2);
      g.strokeStyle = '#fff';
      g.lineWidth = 4;
      g.setLineDash([len * k, len + 1]);
      g.stroke(p2);
      g.setLineDash([]);
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(a.x, a.y, 6, 0, 7);
      g.fill();
      const e = kf(
        tt,
        2.4,
        0.5,
        [
          [0, 0],
          [1, 1],
        ],
        EZ.pop6,
      );
      if (e > 0) {
        g.beginPath();
        g.arc(b.x, b.y, 7 * e, 0, 7);
        g.fill();
      }
      const q = P.getPointAtLength(len * k);
      g.fillStyle = '#FFD25A';
      g.beginPath();
      g.arc(q.x, q.y, 7, 0, 7);
      g.fill();
      g.restore();
    }
    bigNum(g, tt, R.long.km, L, yNum, 96, 1400, 'km', 0.4);
  }
  rise(g, tt, pg.k === 'most' ? 0.5 : pg.k === 'long' ? 0.7 : pg.k === 'km' ? 0.9 : 0.6, () =>
    text(pg.h2, L, yNum + 44, W, 30),
  );
  if (pg.p)
    rise(g, tt, pg.k === 'most' ? 0.8 : pg.k === 'long' ? 1 : pg.k === 'km' ? 1.2 : 1.9, () => {
      g.font = yfont(700, 30);
      const n = Math.max(1, Math.ceil(g.measureText(pg.h2).width / W));
      text(pg.p, L, yNum + 44 + n * 34 + 6, W, 17, 500, 1.3, 0.85);
    });
}
const t2u = s => s.toLocaleUpperCase(loc());
// the texts of each page for the drawing (the same as on screen)
function pageTexts(R, P) {
  return P.map(pg => ({
    ...pg,
    ...({
      km: { h2: t('ryKm'), p: t('ryTrips', R.trips) },
      months: (() => {
        const mx = Math.max(1, ...R.months);
        return { h2: t('trips'), p: t('ryBusiest', MONTHL(R.months.indexOf(mx)), mx) };
      })(),
      sights: { h2: t('rySights') },
      miles: { h2: t('ryMiles') },
      most: R.most ? { h2: R.most[0], p: t('ryMost') } : {},
      long: R.long
        ? {
            h2: R.long.title,
            p: t('ryLong') + (R.dur ? ` · ${hmDur(R.dur)}` : '') + (R.late ? ` · ${t('ryLate', R.late)}` : ''),
          }
        : {},
    }[pg.k] || {}),
  }));
}
// the whole video at time t: background (its colour moving to the next page's), progress bars, title, pages (the old
// one leaving while the new one comes in), and the app's name at the bottom
function drawFrame(g, R, P, t, imgs) {
  const PG = PAGE_MS / 1000,
    i = Math.min(P.length - 1, Math.floor(t / PG)),
    lt = t - i * PG;
  const h0 = i ? hueOf(P[i - 1].k) : hueOf(P[0].k),
    h = h0 + (hueOf(P[i].k) - h0) * EZ.ease(Math.min(1, lt / 1.1));
  g.setTransform(VS, 0, 0, VS, 0, 0);
  g.globalAlpha = 1;
  const gr = g.createLinearGradient(0, 0, VW * 0.55, VH);
  gr.addColorStop(0, `hsl(${h} 82% 56%)`);
  gr.addColorStop(1, `hsl(${h + 8} 72% 24%)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, VW, VH);
  const bw = (VW - 48 - 4 * (P.length - 1)) / P.length;
  P.forEach((_, k) => {
    const x = 24 + k * (bw + 4),
      f = k < i ? 1 : k > i ? 0 : Math.min(1, lt / PG);
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.beginPath();
    g.roundRect(x, 18, bw, 3, 2);
    g.fill();
    if (f) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.roundRect(x, 18, bw * f, 3, 2);
      g.fill();
    }
  });
  const gold = goldOn(),
    au = gold && g.createLinearGradient(0, 0, VW, VH);
  if (au) {
    au.addColorStop(0, '#FFE7A3');
    au.addColorStop(0.5, '#E9B949');
    au.addColorStop(1, '#FFF1C7');
  }
  g.fillStyle = gold ? au : '#fff';
  g.font = yfont(650, 16);
  g.fillText(`Kuck · ${R.y}${yrName() ? ' · ' + yrName() : ''}`, 24, 50);
  if (gold) {
    g.save();
    g.strokeStyle = au;
    g.lineWidth = 2;
    g.globalAlpha = 0.9;
    g.beginPath();
    g.roundRect(9, 9, VW - 18, VH - 18, 18);
    g.stroke();
    g.restore();
  } // the gold edition: a thin gold frame
  if (i > 0 && lt < 0.42) {
    // the page before, leaving: a small lift, then away to the left
    const q = lt / 0.42,
      p = kf(
        q,
        0,
        1,
        [
          [0, [0, 0, 1, 1]],
          [0.28, [0, 5, 1.012, 1]],
          [1, [-50, -14, 0.96, 0]],
        ],
        EZ.out,
      );
    g.save();
    g.globalAlpha = p[3];
    g.translate(VW / 2 + p[0], VH / 2 + p[1]);
    g.scale(p[2], p[2]);
    g.translate(-VW / 2, -VH / 2);
    drawPage(g, R, P[i - 1], PG + lt, imgs);
    g.restore();
  }
  const a = kf(
      lt,
      0,
      0.6,
      [
        [0, 0],
        [1, 1],
      ],
      EZ.ease,
    ),
    dx = kf(
      lt,
      0,
      0.6,
      [
        [0, 34],
        [1, 0],
      ],
      EZ.ease,
    );
  g.save();
  g.globalAlpha = a;
  g.translate(dx, 0);
  drawPage(g, R, P[i], lt, imgs);
  g.restore();
  g.globalAlpha = 0.75;
  g.fillStyle = gold ? au : '#fff';
  g.font = yfont(600, 13);
  g.textAlign = 'center';
  g.fillText(gold ? 'Kuck · ' + supWord() : 'Kuck', VW / 2, VH - 22);
  g.textAlign = 'left';
  g.globalAlpha = 1; // supWord(): t is the time in here
}
// ---------- making the video ----------
// Music is rendered first, then each frame is drawn and encoded in the background; a notification or message says when
// it is ready.
const VID_NOTE = 21;
async function loadImg(src) {
  if (!src) return null;
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.src = src;
  try {
    await im.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 2;
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0, 2, 2);
    x.getImageData(0, 0, 1, 1);
    return im;
  } catch {
    return null;
  } // not allowed in a video (another site's picture without permission): the drawing instead
}
const nextTask = () =>
  new Promise(r => {
    const c = new MessageChannel();
    c.port1.onmessage = () => r();
    c.port2.postMessage(0);
  });
async function pickConfig(list, Enc) {
  for (const c of list) {
    const s = await Enc.isConfigSupported(c).catch(() => null);
    if (s?.supported) return s.config;
  }
  return null;
}
function yrxTick() {
  const X = S.yrx;
  if (!X) return;
  for (const e of document.querySelectorAll('[data-yrx-p]')) {
    e.style.setProperty('--p', X.p);
    e.style.setProperty('--d', (X.p * Math.max(0, e.clientWidth - 40)).toFixed(1));
  } // --d: px rolled (the wheels)
  for (const e of document.querySelectorAll('[data-yrx-t]')) e.textContent = Math.round(X.p * 100) + '%';
}
// the video is ready: the train stops and lets off steam, then the loader turns into the Share button
function yrxDone(X) {
  X.state = 'done';
  X.arrive = 1;
  yrxRedraw();
  vidReady();
  setTimeout(() => {
    // the pill turns white while its content fades (same shape as the button), then the button's label comes in
    const pr = S.screen === 'year' && $('#ybtm .yprog');
    if (!pr) {
      X.arrive = 0;
      return yrxRedraw();
    }
    pr.style.height = pr.offsetHeight + 'px';
    pr.style.overflow = 'hidden';
    void pr.offsetHeight;
    pr.style.height = '56px'; // down to the button's height
    pr.classList.add('morph');
    setTimeout(() => {
      X.arrive = 0;
      X.born = 1;
      yrxRedraw();
      X.born = 0;
    }, 400);
  }, 1100);
}
function yrxRedraw() {
  const b = $('#ybtm');
  if (b && S.screen === 'year') b.innerHTML = yearBtm();
  if (S.screen === 'history') go('history', false);
}
async function yearExport(withMusic) {
  await FONTS;
  if (S.yrx?.state === 'run') return;
  if (!globalThis.VideoEncoder || !globalThis.OffscreenCanvas) return popup(t('vidNoSupport'), null, 'video');
  const R = S.yr.R,
    P = pageTexts(R, S.yr.P),
    k = S.yr.k,
    X = (S.yrx = { y: R.y, p: 0.02, state: 'run', stop: false });
  yrxRedraw();
  const PG = PAGE_MS / 1000,
    dur = P.length * PG + 0.8,
    frames = Math.round(dur * FPS),
    W = 1080,
    H = 1920;
  try {
    const { Muxer, ArrayBufferTarget } = await import('./vendor/mp4-muxer.mjs');
    const vcfg = await pickConfig(
      ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'].flatMap(codec =>
        ['prefer-hardware', 'no-preference'].map(hw => ({
          codec,
          width: W,
          height: H,
          bitrate: 5e6,
          framerate: FPS,
          hardwareAcceleration: hw,
          avc: { format: 'avc' },
        })),
      ),
      VideoEncoder,
    );
    if (!vcfg) throw new Error('codec');
    let acfg = null,
      audio = null;
    if (withMusic && globalThis.AudioEncoder) {
      acfg = await pickConfig(
        [
          { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 },
          { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 },
        ],
        AudioEncoder,
      );
      if (acfg) {
        audio = await music.recapRender(k, P.length, PG, 48000);
        X.p = 0.08;
        yrxTick();
      }
    }
    const target = new ArrayBufferTarget();
    const mux = new Muxer({
      target,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
      video: { codec: 'avc', width: W, height: H, frameRate: FPS },
      ...(audio
        ? { audio: { codec: acfg.codec === 'opus' ? 'opus' : 'aac', numberOfChannels: 2, sampleRate: 48000 } }
        : {}),
    });
    let fail = null;
    const venc = new VideoEncoder({
      output: (c, m) => mux.addVideoChunk(c, m),
      error: e => {
        fail = e;
      },
    });
    venc.configure(vcfg);
    if (audio) {
      // the music, cut to the video's length with a short fade at the end, in pieces of 1024 samples
      const aenc = new AudioEncoder({
        output: (c, m) => mux.addAudioChunk(c, m),
        error: e => {
          fail = e;
        },
      });
      aenc.configure(acfg);
      const n = Math.min(audio.length, Math.round(dur * 48000)),
        L0 = audio.getChannelData(0),
        R0 = audio.getChannelData(1),
        fade = 48000 * 0.6;
      for (let s = 0; s < n; s += 1024) {
        const m = Math.min(1024, n - s),
          d = new Float32Array(m * 2);
        for (let i = 0; i < m; i++) {
          const f = Math.min(1, (n - s - i) / fade);
          d[i] = L0[s + i] * f;
          d[m + i] = R0[s + i] * f;
        }
        const ad = new AudioData({
          format: 'f32-planar',
          sampleRate: 48000,
          numberOfFrames: m,
          numberOfChannels: 2,
          timestamp: Math.round((s / 48000) * 1e6),
          data: d,
        });
        aenc.encode(ad);
        ad.close();
      }
      await aenc.flush();
      aenc.close();
    }
    const svgImg = async svg => {
      const im = new Image();
      im.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(
          svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g, '#fff'),
        );
      await im.decode().catch(() => {});
      return im;
    };
    const cv = new OffscreenCanvas(W, H),
      g = cv.getContext('2d'),
      imgs = {
        map: R.paths ? await yearMap(new OffscreenCanvas(1, 1), VW - 48, endMapH(), VS) : null,
        most: await loadImg(R.img),
        miles: await Promise.all(R.miles.slice(0, 6).map(m => (m.type === 'country' ? null : svgImg(mileIcon(m))))),
      };
    await locoImg()
      .decode?.()
      .catch(() => {});
    const a0 = X.p;
    for (let f = 0; f < frames; f++) {
      if (X.stop) throw new Error('stopped');
      if (fail) throw fail;
      drawFrame(g, R, P, f / FPS, imgs);
      const vf = new VideoFrame(cv, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      venc.encode(vf, { keyFrame: f % 60 === 0 });
      vf.close();
      while (venc.encodeQueueSize > 4) await new Promise(r => venc.addEventListener('dequeue', r, { once: true }));
      if (f % 3 === 0) {
        X.p = a0 + ((0.97 - a0) * f) / frames;
        yrxTick();
        await nextTask();
      }
    }
    await venc.flush();
    venc.close();
    mux.finalize();
    if (fail) throw fail;
    X.blob = new Blob([target.buffer], { type: 'video/mp4' });
    X.name = `kuck-${R.y}${
      yrName()
        ? '-' +
          yrName()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
        : ''
    }.mp4`;
    if (native()) X.uri = await saveVideo(X.blob, X.name);
    X.p = 1;
    yrxTick();
    await new Promise(r => setTimeout(r, 450)); // the train reaches the end of its track
    yrxDone(X); // it stops and lets off steam, then Share
  } catch (e) {
    console.warn('recap video:', e?.message || e);
    const stopped = X.stop;
    S.yrx = null;
    yrxRedraw();
    if (!stopped) popup(t(e?.message === 'codec' ? 'vidNoSupport' : 'vidFail'), null, 'video');
  }
}
// saved in the app's cache, a piece at a time (a whole video at once would be too large for the bridge to the phone)
async function saveVideo(blob, name) {
  const FS = Cap()?.Plugins?.Filesystem;
  if (!FS) return null;
  const b64 = async part => {
    const s = await new Promise(r => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result);
      fr.readAsDataURL(part);
    });
    return s.slice(s.indexOf(',') + 1);
  };
  const step = 3 * 1024 * 1024;
  for (let i = 0; i < blob.size; i += step) {
    const data = await b64(blob.slice(i, i + step));
    if (!i) await FS.writeFile({ path: name, data, directory: 'CACHE' });
    else await FS.appendFile({ path: name, data, directory: 'CACHE' });
  }
  return (await FS.getUri({ path: name, directory: 'CACHE' })).uri;
}
async function vidReady() {
  tapFb();
  const LN = LNs();
  if (document.hidden && LN) {
    try {
      await LN.schedule({
        notifications: [{ id: VID_NOTE, title: t('vidReadyT', S.yrx.y), body: t('vidReadyB'), extra: { video: 1 } }],
      });
    } catch {
      /* no notifications */
    }
  }
  // in the story itself the loader turns into the Share button: no message on top of it
  else if (S.screen !== 'year')
    toast(
      `<span>${t('vidReadyT', S.yrx.y)}</span><button class="link blue" data-a="yearVideoShare">${t('vidShare')}</button>`,
    );
}
async function shareVideo(el) {
  const X = S.yrx;
  if (!X?.blob && !X?.uri) return;
  if (el) el.disabled = true;
  try {
    const P = Cap()?.Plugins;
    if (native() && P?.Share && X.uri) await P.Share.share({ title: `Kuck · ${X.y}`, files: [X.uri] });
    else {
      const file = new File([X.blob], X.name, { type: 'video/mp4' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `Kuck · ${X.y}` });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = X.name;
        a.click();
      }
    }
  } catch {
    /* share closed */
  } finally {
    if (el) el.disabled = false;
  }
}
