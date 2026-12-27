// Both trucks travel one road segment per second. Only the bridge has a stop.
export function createDeliveryRaces(rng = Math.random) {
  const steps = 3 + Math.floor(rng() * 3);
  const depth = 1 + Math.floor(rng() * 2);
  const detour = 2 * depth;
  const waits = [detour - 1, detour, detour + 1 + Math.floor(rng() * 2)];
  for (let i = waits.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [waits[i], waits[j]] = [waits[j], waits[i]];
  }
  return waits.map(wait => ({ steps, depth, wait, stop: Math.ceil(steps / 2) }));
}

export function raceTimes({ steps, depth, wait }) {
  const bridge = steps + wait;
  const river = steps + 2 * depth;
  return { bridge, river, winner: bridge < river ? 'bridge' : river < bridge ? 'river' : 'tie' };
}

export function raceFrame(race, elapsed) {
  const t = Math.max(0, elapsed);
  const { bridge, river } = raceTimes(race);
  const waiting = t >= race.stop && t < race.stop + race.wait;
  const bridgeX = Math.min(t, race.stop) + Math.max(0, t - race.stop - race.wait);
  const riverX = Math.max(0, Math.min(race.steps, t - race.depth));
  const riverY = Math.max(0, Math.min(t, race.depth, river - t));
  return {
    bridgeX: Math.min(race.steps, bridgeX), riverX, riverY,
    waitLeft: waiting ? Math.ceil(race.stop + race.wait - t) : 0,
    bridgeArrived: t >= bridge, riverArrived: t >= river,
  };
}
