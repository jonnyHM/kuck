// Motion sensors during a ride: shaking tells moving from standing (level learned per phone), turning gives a heading
// to place the train in tunnels.
export function motion() {
  let g = null,
    vib = 0,
    floor = Infinity,
    lastT = 0,
    yaw = 0,
    rot = 0,
    state = null,
    since = 0,
    cand = null;
  const hist = []; // [time ms, heading change since start, degrees]
  const on = e => {
    const a = e.accelerationIncludingGravity,
      w = e.rotationRate,
      t = performance.now();
    if (!a || a.x == null) return;
    const dt = lastT ? Math.min(0.2, (t - lastT) / 1000) : 0.02;
    lastT = t;
    if (!g) g = [a.x, a.y, a.z];
    const kg = 1 - Math.exp(-dt / 1);
    for (let i = 0; i < 3; i++) g[i] += kg * ([a.x, a.y, a.z][i] - g[i]); // gravity: low-pass, 1 s
    const lin =
      e.acceleration && e.acceleration.x != null
        ? [e.acceleration.x, e.acceleration.y, e.acceleration.z]
        : [a.x - g[0], a.y - g[1], a.z - g[2]];
    const kv = 1 - Math.exp(-dt / 2);
    vib += kv * (lin[0] ** 2 + lin[1] ** 2 + lin[2] ** 2 - vib);
    if (w && w.alpha != null) {
      const gn = Math.hypot(...g) || 1,
        wv = [w.beta || 0, w.gamma || 0, w.alpha || 0]; // device x, y, z (deg/s)
      yaw += ((wv[0] * g[0] + wv[1] * g[1] + wv[2] * g[2]) / gn) * dt;
      rot += kv * (Math.hypot(...wv) - rot);
    }
    const r = Math.sqrt(vib);
    floor = Math.min(floor === Infinity ? r : floor * (1 + 0.0005 * dt * 50), r); // the quietest level, creeping up ~2.5 %/s
    // moving: clearly above the quiet level for 6 s, without the phone being turned about (hand); standing: near it for 10 s
    const now = Date.now(),
      want = r > Math.max(0.05, floor * 3) && rot < 25 ? true : r < Math.max(0.03, floor * 1.8) ? false : null;
    if (want !== cand) {
      cand = want;
      since = now;
    }
    if (cand != null && now - since > (cand ? 6000 : 10000)) state = cand;
    if (!hist.length || now - hist.at(-1)[0] >= 500) {
      hist.push([now, yaw]);
      while (hist.length && now - hist[0][0] > 180000) hist.shift();
    }
  };
  addEventListener('devicemotion', on);
  return {
    stop() {
      removeEventListener('devicemotion', on);
    },
    get moving() {
      return state;
    }, // true, false, or null (not known yet / unclear)
    get level() {
      return Math.sqrt(vib);
    },
    get quiet() {
      return floor;
    },
    hist,
  };
}

// Where on the line the turns of the last minutes fit best; returns the best shift (up to ±range m) when there are
// curves enough to tell.
export function matchCurves(hist, route, pos, sign, range = 1500, span = 120000) {
  const now = Date.now(),
    H = hist.filter(h => now - h[0] <= span);
  if (H.length < 30 || !route.head) return null;
  const head = i => route.head[Math.max(0, Math.min(route.n - 1, i))],
    step = route.step;
  const unwrap = d => ((d + 540) % 360) - 180;
  const turnTrack = (s0, s1) => {
    let sum = 0;
    for (let i = Math.round(s0 / step); i < Math.round(s1 / step); i++) sum += unwrap(head(i + 1) - head(i));
    return sum;
  };
  const meas = H.map(h => sign * (h[1] - H[0][1])),
    ps = H.map(h => pos(h[0]));
  if (Math.max(...meas) - Math.min(...meas) < 20) return null; // too straight to tell
  const cost = off => {
    let c = 0,
      acc = 0;
    for (let k = 1; k < H.length; k++) {
      acc += turnTrack(ps[k - 1] + off, ps[k] + off);
      c += (acc - meas[k]) ** 2;
    }
    return c / H.length;
  };
  let best = 0,
    bc = cost(0);
  const c0 = bc;
  for (let off = -range; off <= range; off += 50) {
    const c = cost(off);
    if (c < bc) {
      bc = c;
      best = off;
    }
  }
  return bc < c0 * 0.6 && bc < 100 ? { off: best, err: Math.sqrt(bc) } : null; // the fit within about 10° on average
}
// While GPS is good: does the phone's turning go with the track's heading (+1) or against it (-1)? Correlates the two
// over the last 2 minutes; null while the stretch is too straight.
export function learnSign(hist, route, pos) {
  const now = Date.now(),
    H = hist.filter(h => now - h[0] <= 120000);
  if (H.length < 30 || !route.head) return null;
  const head = s => route.head[Math.max(0, Math.min(route.n - 1, Math.round(s / route.step)))];
  let sxy = 0,
    tot = 0;
  for (let k = 1; k < H.length; k++) {
    const m = H[k][1] - H[k - 1][1],
      tr = ((head(pos(H[k][0])) - head(pos(H[k - 1][0])) + 540) % 360) - 180;
    sxy += m * tr;
    tot += Math.abs(tr);
  }
  return tot > 20 ? Math.sign(sxy) || null : null; // at least 20° of turning in the 2 minutes
}
