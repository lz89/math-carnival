// Times are integer game minutes. A bridge slot [start, end) is free at end.
export const MAX_DELAY = 3;
export const CROSSING = 2;

export function createDispatchMissions(rng = Math.random) {
  return [0, 1, 2].map(level => {
    const approach = 1 + Math.floor(rng() * 2);
    const exit = 1 + Math.floor(rng() * 2);
    const direct = approach + CROSSING + exit;
    const closedFor = level === 2 ? 1 + Math.floor(rng() * 2) : 0;
    const detour = level === 0 ? null : direct + closedFor + 1;
    const urgent = { name: '面包店', due: direct + closedFor, exact: false };
    const second = level === 2
      ? { name: '冷藏站', due: detour + 1, exact: true }
      : { name: '花店', due: level === 0 ? direct + CROSSING : detour, exact: false };
    return {
      level, approach, exit, detour, closure: closedFor ? [approach, approach + closedFor] : null,
      orders: rng() < .5 ? [urgent, second] : [second, urgent],
    };
  });
}

export function dispatchTrip(mission, { route, delay }) {
  if (!Number.isInteger(delay) || delay < 0 || delay > MAX_DELAY) throw new RangeError('发车时间无效');
  if (route === 'river' && mission.detour !== null) {
    return { route, delay, arrival: delay + mission.detour, entry: null, leave: null };
  }
  if (route !== 'bridge') throw new RangeError('路线未开放');
  const entry = delay + mission.approach;
  const leave = entry + CROSSING;
  return { route, delay, entry, leave, arrival: leave + mission.exit };
}

export function checkDispatch(mission, plans) {
  const trips = plans.map(plan => dispatchTrip(mission, plan));
  const problems = [];
  const [a, b] = trips;
  if (a.entry !== null && b.entry !== null && Math.max(a.entry,b.entry) < Math.min(a.leave,b.leave)) {
    problems.push({ kind: 'crowded', time: Math.max(a.entry,b.entry) });
  }
  trips.forEach((trip, car) => {
    const { due, exact } = mission.orders[car];
    if (mission.closure && trip.entry !== null) {
      const [start, end] = mission.closure;
      if (Math.max(start,trip.entry) < Math.min(end,trip.leave)) {
        problems.push({ kind: 'closed', time: Math.max(start,trip.entry), car });
      }
    }
    if (trip.arrival > due) problems.push({ kind: 'late', time: due, car });
    if (exact && trip.arrival < due) problems.push({ kind: 'early', time: trip.arrival, car });
  });
  const issue = problems.sort((a,b) => a.time - b.time)[0] ?? null;
  return { trips, issue, end: issue?.time ?? Math.max(a.arrival,b.arrival) };
}
