// A cell is numbered from left to right, then top to bottom.
export const DIRECTIONS = {
  up: { dx: 0, dy: -1, arrow: '↑', name: '上' },
  down: { dx: 0, dy: 1, arrow: '↓', name: '下' },
  left: { dx: -1, dy: 0, arrow: '←', name: '左' },
  right: { dx: 1, dy: 0, arrow: '→', name: '右' },
};

export function deliveryNeighbor(size, cell, direction) {
  const step = DIRECTIONS[direction];
  const x = cell % size + step.dx;
  const y = Math.floor(cell / size) + step.dy;
  return x < 0 || y < 0 || x >= size || y >= size ? null : y * size + x;
}

function distances(map, start) {
  const queue = [start];
  const dist = Array(map.size ** 2).fill(-1);
  dist[start] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const direction of Object.keys(DIRECTIONS)) {
      const next = deliveryNeighbor(map.size, cell, direction);
      if (next === null || map.trees.includes(next) || dist[next] !== -1) continue;
      dist[next] = dist[cell] + 1;
      queue.push(next);
    }
  }
  return dist;
}

// Compare both pickup orders on actual roads. Keep trips short enough to program by hand.
function planDoublePickup(map, cells, fromStart) {
  const roads = cells.filter(cell => fromStart[cell] >= 0 && cell !== map.start);
  const from = new Map(roads.map(cell => [cell, distances(map, cell)]));
  let shortestTrip;
  for (const first of roads) {
    for (const second of roads) {
      const between = from.get(first)[second];
      if (between < 2) continue;
      for (const goal of roads) {
        if (goal === first || goal === second) continue;
        const viaFirst = fromStart[first] + between + from.get(second)[goal];
        const viaSecond = fromStart[second] + between + from.get(first)[goal];
        const shortest = Math.min(viaFirst, viaSecond);
        if (viaFirst === viaSecond) continue;
        const trip = { pickup: first, secondPickup: second, goal, shortest, limit: shortest };
        if (shortest >= 6 && shortest <= 12) return trip;
        if (!shortestTrip || shortest < shortestTrip.shortest) shortestTrip = trip;
      }
    }
  }
  return shortestTrip;
}

export function createDeliveryMap(level, rng = Math.random) {
  const size = level === 0 ? 4 : 5;
  const cells = Array.from({ length: size ** 2 }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const start = cells[0];
  const map = { size, start, trees: [], pickup: null, secondPickup: null, goal: null, shortest: 0, limit: 0 };
  // Only plant a tree if the park's remaining roads are still connected.
  const treeCount = [2, 4, 6][level];
  for (const candidate of cells.slice(1)) {
    map.trees.push(candidate);
    const reachable = distances(map, start).filter(d => d >= 0).length;
    if (reachable + map.trees.length !== cells.length) map.trees.pop();
    if (map.trees.length === treeCount) break;
  }
  const fromStart = distances(map, start);
  if (level === 2) return { ...map, ...planDoublePickup(map, cells, fromStart) };
  if (level === 1) map.pickup = cells.find(c => fromStart[c] >= 2);
  const fromLoad = map.pickup === null ? fromStart : distances(map, map.pickup);
  map.goal = cells.find(c => c !== start && fromLoad[c] >= (level === 0 ? 3 : 2));
  map.shortest = fromLoad[map.goal] + (map.pickup === null ? 0 : fromStart[map.pickup]);
  map.limit = map.shortest + (level === 0 ? 6 : 3);
  return map;
}

export function runDelivery(map, route) {
  let cell = map.start;
  const remaining = new Set([map.pickup, map.secondPickup].filter(Number.isInteger));
  const steps = [];
  for (const [commandIndex, direction] of route.entries()) {
    do {
      const next = deliveryNeighbor(map.size, cell, direction);
      const error = next === null ? 'edge' : map.trees.includes(next) ? 'tree' : null;
      if (!error) {
        cell = next;
        remaining.delete(cell);
      }
      const frame = { cell, loaded: remaining.size === 0, error };
      if (map.ice) frame.commandIndex = commandIndex;
      steps.push(frame);
      if (error) return { steps, result: error };
    } while (map.ice?.includes(cell));
  }
  if (remaining.size) return { steps, result: 'noParcel' };
  if (cell !== map.goal) return { steps, result: 'notAtGoal' };
  return { steps, result: route.length > map.limit ? 'tooLong' : 'delivered' };
}
