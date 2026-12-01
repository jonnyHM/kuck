// Follows the phone along the route, battery-light: rare GPS while cruising, position predicted in between, precise GPS
// only before a sight.
import { fastDist } from './geo.js';
import { native } from './net.js';
import { NAME } from './config.js';

// Start listening for positions. Returns { stop(), setMode('cruise'|'approach') }.
export async function gps(onFix, onErr, saver = true) {
  let mode = 'cruise',
    id = null,
    bg = null;
  const opt = () => ({ dist: !saver || mode === 'approach' ? 15 : 150, hi: !saver || mode === 'approach' });
  const start = async () => {
    if (native() && (bg ||= globalThis.Capacitor.registerPlugin?.('BackgroundGeolocation'))) {
      if (id) await bg.removeWatcher({ id }).catch(() => {});
      id = await bg.addWatcher(
        {
          backgroundTitle: NAME,
          backgroundMessage: '← →',
          requestPermissions: true,
          stale: false,
          distanceFilter: opt().dist,
        },
        (l, e) =>
          e
            ? onErr?.(e)
            : l &&
              onFix({
                lat: l.latitude,
                lon: l.longitude,
                speed: l.speed,
                heading: l.bearing,
                acc: l.accuracy,
                t: l.time || Date.now(),
              }),
      );
    } else if (navigator.geolocation) {
      if (id != null) navigator.geolocation.clearWatch(id);
      id = navigator.geolocation.watchPosition(
        p =>
          onFix({
            lat: p.coords.latitude,
            lon: p.coords.longitude,
            speed: p.coords.speed,
            heading: p.coords.heading,
            acc: p.coords.accuracy,
            t: p.timestamp,
          }),
        e => onErr?.(e),
        { enableHighAccuracy: opt().hi, maximumAge: opt().hi ? 1000 : 10000 },
      );
    } else onErr?.(new Error('nogps'));
  };
  await start();
  return {
    setMode(m) {
      if (m !== mode) {
        mode = m;
        if (saver) start();
      }
    },
    check() {
      return start().catch(e => onErr?.(e));
    },
    settings() {
      return bg?.openSettings?.();
    },
    stop() {
      if (bg && id) bg.removeWatcher({ id }).catch(() => {});
      else if (id != null) navigator.geolocation?.clearWatch(id);
      id = null;
    },
  };
}

export class Tracker {
  constructor(route) {
    this.r = route;
    this.i = 0;
    this.s = 0;
    this.v = 0;
    this.off = 0;
    this.offSince = 0;
    this.fixS = 0;
    this.fixT = 0;
    this.has = false;
    this.deviated = false;
  }
  // Snap a GPS fix to the route. Looks near the last position first, everywhere only if that fails.
  // Where the route passes the same place more than once (a road driven out and back, a loop), several stretches are
  // about as close as the nearest one. Then the stretch running the way the phone is heading is taken, or, without a
  // heading, the one nearest to where the route position was expected.
  fix({ lat, lon, speed, heading, acc, t }) {
    const { r } = this,
      p = [lat, lon],
      ac = Math.max(5, acc > 0 ? acc : 20), // accuracy in metres (68 %), as the phone reports it
      dt = (t - this.fixT) / 1000,
      want = this.has && dt > 0 && dt <= 300 ? (this.fixS + this.v * Math.min(dt, 60)) / r.step : null,
      hd = speed > 3 && heading != null && heading >= 0 && r.head ? heading : null;
    const turn = i => Math.abs(((r.head[i] - hd + 540) % 360) - 180);
    const scan = (a, b) => {
      const lo = Math.max(0, a),
        hi = Math.min(r.n - 1, b),
        ds = new Float64Array(hi - lo + 1);
      let bi = -1,
        bd = Infinity;
      for (let i = lo; i <= hi; i++) {
        const d = (ds[i - lo] = fastDist(p, [r.lat[i], r.lon[i]]));
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      // the stretches about as close as the nearest point (within the fix accuracy): [nearest point, first, last]
      const runs = [];
      let cur = -1,
        from = 0;
      for (let i = lo; i <= hi + 1; i++) {
        if (i <= hi && ds[i - lo] <= bd + ac) {
          if (cur < 0) from = i;
          if (cur < 0 || ds[i - lo] < ds[cur - lo]) cur = i;
        } else if (cur >= 0) {
          runs.push([cur, from, i - 1]);
          cur = -1;
        }
      }
      if (runs.length > 1) {
        // runs the way the phone is heading: at a corner the points just before and after count too
        const fits = ([, a0, a1]) => {
          for (let i = Math.max(0, a0 - 2); i <= Math.min(r.n - 1, a1 + 2); i++) if (turn(i) <= 60) return true;
          return false;
        };
        let pool = hd == null ? runs : runs.filter(fits);
        if (!pool.length) pool = runs;
        const near = pool.map(x => x[0]);
        if (near.length === 1) bi = near[0];
        else if (want != null) bi = near.reduce((x, y) => (Math.abs(y - want) < Math.abs(x - want) ? y : x));
        else if (!near.includes(bi)) bi = near[0];
        bd = ds[bi - lo];
      }
      return [bi, bd];
    };
    let [i, d] = this.has ? scan(this.i - 20, this.i + 120) : [-1, Infinity];
    if (d > 400 + ac) [i, d] = scan(0, r.n - 1);
    const sm = i * r.step;
    // A small Kalman filter for position and speed along the line; a fix far outside both (4 σ) is left out unless five
    // in a row agree.
    let s,
      gv = speed != null && speed >= 0 && ac <= 50 ? speed : null;
    const vmax = this.vmax || 97;
    if (gv != null && gv > vmax) gv = null;
    if (!this.has || !(dt > 0) || dt > 300) {
      s = sm;
      this.v = gv ?? (this.has ? this.v : 0);
      this.P = [ac * ac, 0, 100];
      this.rej = 0;
      this.fresh = true;
    }
    // After a gap of 25 s or more, start again from this fix with the phone's speed, or the measured one, or the old
    // one.
    else if (dt >= 25 || this.lost) {
      const mean = (sm - this.fixS) / dt;
      s = sm;
      this.v = gv ?? (mean >= 0 && mean <= vmax ? mean : Math.min(this.fixV || 0, vmax));
      this.P = [ac * ac, 0, 25];
      this.rej = 0;
      this.fresh = true;
    } else {
      let [p00, p01, p11] = this.P || [ac * ac, 0, 100];
      const q = 0.49,
        d2 = dt * dt;
      s = Math.min(r.len, this.fixS + this.v * dt);
      p00 += 2 * dt * p01 + d2 * p11 + (q * d2 * d2) / 4;
      p01 += dt * p11 + (q * d2 * dt) / 2;
      p11 += q * d2;
      const y = sm - s,
        S0 = p00 + ac * ac;
      if (y * y > 16 * S0 && (this.rej || 0) < 5) this.rej = (this.rej || 0) + 1;
      else {
        this.rej = 0;
        const k0 = p00 / S0,
          k1 = p01 / S0;
        s += k0 * y;
        this.v += k1 * y;
        p11 -= k1 * p01;
        p01 *= 1 - k0;
        p00 *= 1 - k0;
      }
      if (gv != null) {
        const y2 = gv - this.v,
          S1 = p11 + 1,
          k0 = p01 / S1,
          k1 = p11 / S1;
        s += k0 * y2;
        this.v += k1 * y2;
        p00 -= k0 * p01;
        p01 -= k0 * p11;
        p11 -= k1 * p11;
      }
      this.v = Math.max(0, Math.min(vmax, this.v));
      s = Math.max(0, Math.min(r.len, s));
      this.P = [p00, p01, Math.max(p11, 0.01)];
    }
    this.s = this.fixS = s;
    this.i = Math.round(s / r.step);
    this.fixT = t;
    this.gpsT = t;
    this.guess = false;
    this.lost = false;
    this.fixV = this.v;
    this.off = d;
    this.acc = ac;
    this.weakSince = ac > 100 ? this.weakSince || t : 0;
    this.has = true;
    // Off the route for 30 s -> tell the app to re-route (once, until we are back on a route). A blurred fix is not "off".
    if (d > 300 + ac) {
      if (!this.offSince) this.offSince = t;
      else if (t - this.offSince > 30000 && !this.deviated) this.deviated = true;
    } else {
      this.offSince = 0;
      this.deviated = false;
    }
  }
  // Predict the position between fixes (at most 60 s ahead of the last fix).
  tick(now = Date.now()) {
    if (!this.has) return;
    // With the battery saver a fix comes every ~150 m. Twice that interval without one: the train is slowing or standing.
    // In a tunnel there are no fixes at all: keep going at the last speed for up to 2 min.
    const el = (now - this.fixT) / 1000,
      r = this.r,
      i0 = Math.round(this.fixS / r.step),
      i1 = Math.min(r.n - 1, Math.round((this.fixS + this.v * 60) / r.step));
    // In a tunnel: on at the speed it went in with, to the far end and 20 s beyond (a 10 km tunnel at 30 m/s takes
    // over 5 min; with the old 2-min limit the train stood still inside and the countdown to daylight grew).
    let tun = -1;
    if (r.tun) for (let i = i0; i <= i1 && tun < 0; i++) if (r.tun[i]) tun = i;
    let tEnd = tun;
    if (tun >= 0) while (tEnd < r.n - 1 && r.tun[tEnd + 1]) tEnd++;
    const lim =
      this.v <= 1
        ? 0
        : tun >= 0
          ? Math.min(900, Math.max(120, (tEnd * r.step - this.fixS) / this.v + 20))
          : Math.min(60, 300 / this.v + 3);
    this.s = Math.min(this.r.len, this.fixS + this.v * Math.min(el, lim));
    if (el > lim + 10) {
      this.v = 0;
      if (el > 60) this.lost = true;
    } // over a minute without a fix: the speed is unknown, not zero
    this.i = Math.round(this.s / this.r.step);
  }
  // Simulation for testing at home: move along the route at `mult` times 108 km/h.
  simStep(mult, dt = 1) {
    this.has = true;
    this.v = 30 * mult;
    this.s = Math.min(this.r.len, this.s + this.v * dt);
    this.fixS = this.s;
    this.fixT = Date.now();
    this.i = Math.round(this.s / this.r.step);
    this.off = 0;
  }
}
