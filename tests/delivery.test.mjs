import { createDeliveryRaces, raceFrame, raceTimes } from "../src/logic/deliveryRace.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeliveryMap, DIRECTIONS, runDelivery } from '../src/logic/deliveryLogic.js';

// Search full (cell, cargo) states independently, including passing the shop before pickup.
function shortestRoute(map) {
  const queue = [{ x: map.start % map.size, y: Math.floor(map.start / map.size), cargo: 0, route: [] }];
  const stops = [map.pickup, map.secondPickup].filter(Number.isInteger);
  const seen = new Set();
  for (const { x, y, cargo, route } of queue) {
    const cell = y * map.size + x;
    if (cell === map.goal && cargo === (1 << stops.length) - 1) return route;
    const key = cell + ':' + cargo;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const [id, { dx, dy }] of Object.entries(DIRECTIONS)) {
      const nx = x + dx, ny = y + dy, next = ny * map.size + nx;
      if (nx >= 0 && nx < map.size && ny >= 0 && ny < map.size && !map.trees.includes(next)) {
        const index = stops.indexOf(next);
        queue.push({ x: nx, y: ny, cargo: index < 0 ? cargo : cargo | (1 << index), route: [...route, id] });
      }
    }
  }
}

test('Delivery maps: all three orders have a route within budget and accurate shortest length', () => {
  let seed = 7;
  const rng = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
  for (const level of [0, 1, 2]) {
    const variants = new Set();
    for (let i = 0; i < 80; i++) {
      const map = createDeliveryMap(level, rng);
      const route = shortestRoute(map);
      assert.equal(route.length, map.shortest);
      assert.ok(route.length <= map.limit);
      if (level === 2) assert.equal(route.length, map.limit);
      assert.equal(map.pickup !== null, level >= 1);
      assert.equal(map.secondPickup !== null, level === 2);
      if (level === 2) {
        const leg = (start, goal) => shortestRoute({ ...map, start, goal, pickup: null, secondPickup: null }).length;
        const between = leg(map.pickup, map.secondPickup);
        const a = leg(map.start, map.pickup) + between + leg(map.secondPickup, map.goal);
        const b = leg(map.start, map.secondPickup) + between + leg(map.pickup, map.goal);
        assert.notEqual(a, b);
        assert.equal(Math.min(a, b), map.limit);
        assert.ok(map.limit >= 6 && map.limit <= 12);
      }
      assert.equal(runDelivery(map, route).result, 'delivered');
      variants.add(JSON.stringify(map));
    }
    assert.ok(variants.size > 1);
  }
});

test('Delivery instructions stop at a blocked step and require pickup before finishing', () => {
  const map = { size: 3, start: 0, trees: [3], pickup: 2, goal: 1, limit: 5 };
  assert.equal(runDelivery(map, ['right']).result, 'noParcel');
  assert.equal(runDelivery(map, ['right', 'right']).result, 'notAtGoal');
  assert.equal(runDelivery(map, ['right', 'right', 'left']).result, 'delivered');
  assert.deepEqual(runDelivery(map, ['down', 'right']).steps, [{ cell: 0, loaded: false, error: 'tree' }]);
  assert.equal(runDelivery(map, ['right', 'right', 'right']).result, 'edge');
});

test('Delivery races change only the wait and cover both winners and a tie', () => {
  for (const sample of [0, .2, .5, .72, .99]) {
    const races = createDeliveryRaces(() => sample);
    const outcomes = races.map(raceTimes);
    assert.deepEqual(new Set(outcomes.map(r => r.winner)), new Set(['bridge', 'river', 'tie']));
    for (const [i, race] of races.entries()) {
      assert.equal(race.steps, races[0].steps);
      assert.equal(race.depth, races[0].depth);
      assert.equal(race.stop, races[0].stop);
      const { bridge, river } = outcomes[i];
      assert.equal(bridge, race.steps + race.wait);
      assert.equal(river, race.steps + 2 * race.depth);
      for (let time = 0; time <= Math.max(bridge, river) + 1; time += .5) {
        const f = raceFrame(race, time);
        const waiting = time >= race.stop && time < race.stop + race.wait;
        assert.equal(f.waitLeft > 0, waiting);
        if (waiting) assert.equal(f.bridgeX, race.stop);
        assert.equal(f.bridgeX === race.steps, time >= bridge);
        assert.equal(f.riverX === race.steps && f.riverY === 0, time >= river);
        assert.equal(f.bridgeArrived, time >= bridge);
        assert.equal(f.riverArrived, time >= river);
      }
    }
  }
});

test('Double pickup needs both distinct parcels, in either order, within budget', () => {
  const map = { size: 3, start: 0, pickup: 1, secondPickup: 3, goal: 4, trees: [], limit: 4 };
  assert.equal(runDelivery(map, ['right', 'down']).result, 'noParcel');
  assert.equal(runDelivery(map, ['right', 'left', 'right', 'down']).result, 'noParcel');
  assert.equal(runDelivery(map, ['right', 'left', 'down', 'right']).result, 'delivered');
  assert.equal(runDelivery(map, ['down', 'up', 'right', 'down']).result, 'delivered');
  assert.equal(runDelivery(map, ['down', 'up', 'right', 'down', 'up', 'down']).result, 'tooLong');
});
