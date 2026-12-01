// Rules of a ride that depend on the vehicle one sits in at a given place (train or bus, by part of the leg), kept
// apart from the screens so they can be tested on their own.
export const BUS_VMAX = 36, // m/s: a coach on a motorway
  RAIL_VMAX = 97,
  RETRY = 60000; // a re-route that found nothing is not tried again sooner than this

// Is the stretch at s metres ridden by bus? P: the leg's parts ([{ a, b, bus }], see parts() in the app); whole: the
// answer for a leg without parts.
export const busAt = (P, s, whole) => {
  const p = P.find(q => s >= q.a && s < q.b);
  return p ? !!p.bus : !!whole;
};
export const vmaxAt = (P, s, whole) => (busAt(P, s, whole) ? BUS_VMAX : RAIL_VMAX);
// Changes of direction count on the rail parts only: a bus turning round in a village is not a train reversing.
export const railRevs = (rv, P, whole) => rv.filter(s => !busAt(P, s, whole));

// Off the planned line (the tracker's `deviated`): what now?
// On a bus: wait. No road map is stored, and the timetable would only give the planned way again, so the planned
// route is kept, alerts pause, and the ride goes on when the bus is back on it ("resume", with where it left).
// On a train: re-route, on the stored tracks or online; after a try, not again before RETRY.
// st: { off, from, tried } (kept by the caller between fixes). Returns { act, st, from? }.
export function detour(st, { deviated, bus, s, now }) {
  st = { off: false, from: 0, tried: -Infinity, ...st };
  if (!deviated) return st.off ? { act: 'resume', from: st.from, st: { ...st, off: false } } : { act: null, st };
  if (bus) return st.off ? { act: null, st } : { act: 'pause', st: { ...st, off: true, from: s } };
  if (now - st.tried < RETRY) return { act: null, st };
  return { act: 'reroute', st: { ...st, tried: now } };
}
// The sights whose stretch ended while the bus was off the line (between `from` and `to` metres): not announced, and
// not counted as seen.
export const passedOff = (sights, from, to) => sights.filter(x => x.s1 > from && x.s1 <= to).map(x => x.id);
