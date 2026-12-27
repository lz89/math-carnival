import test from 'node:test';
import assert from 'node:assert/strict';
import { createChallenge, driveChallenge } from '../src/logic/deliveryChallenges.js';
import { DIRECTIONS } from '../src/logic/deliveryLogic.js';

const directions = Object.keys(DIRECTIONS);
function* programs(slots, prefix = []) {
  if (!slots) yield prefix;
  else for (const id of directions) yield* programs(slots - 1, [...prefix, id]);
}

test('Ice uses one command until dry ground and stops at an obstacle or edge', () => {
  const intro = createChallenge('ice');
  const run = driveChallenge(intro, ['right','down']);
  assert.equal(run.result, 'delivered');
  assert.deepEqual(run.steps.map(f => [f.cell, f.slot]), [[1,0],[2,0],[3,0],[7,1]]);
  for (const [trees, result, cell] of [[[2], 'tree', 1], [[], 'edge', 3]]) {
    const puzzle = { ...intro, map: { ...intro.map, ice: [1,2,3], trees } };
    const frame = driveChallenge(puzzle, ['right']).steps.at(-1);
    assert.deepEqual([frame.error, frame.cell, frame.slot], [result, cell, 0]);
  }
  for (let round = 0; round < 3; round++) {
    for (const sample of [0,.25,.5,.75]) {
      const p = createChallenge('ice', round, () => sample);
      const wins = [...programs(p.slots)].map(seq => driveChallenge(p, seq)).filter(run => run.result === 'delivered');
      assert.ok(wins.length);
      assert.ok(wins.every(run => run.steps.some(f => p.map.ice.includes(f.cell))));
    }
  }
});

test('Every broken route has exactly one single-arrow repair', () => {
  for (const turns of [0,.25,.5,.75]) for (const layout of [0,.25,.5,.75]) {
    for (let index = 0; index < 6; index++) for (const wrong of [0,.4,.8]) {
      const samples = [turns, layout, (index + .1) / 6, wrong];
      const p = createChallenge('repair', 0, () => samples.shift());
      assert.notEqual(driveChallenge(p, p.draft).result, 'delivered');
      let wins = 0;
      p.draft.forEach((_, i) => {
        for (const id of directions) {
          const trial = [...p.draft];
          trial[i] = id;
          if (driveChallenge(p, trial).result === 'delivered') wins++;
        }
      });
      assert.equal(wins, 1);
      assert.equal(driveChallenge(p, p.draft.slice(1)), null);
      assert.equal(driveChallenge(p, p.draft.map(id => id === 'up' ? 'down' : 'up')), null);
    }
  }
});

test('Box orders require a repeated group and highlight its individual arrows on each pass', () => {
  const counts = new Set();
  for (let round = 0; round < 5; round++) for (const sample of [0,.25,.5,.75]) {
    const p = createChallenge('box', round, () => sample);
    const wins = [];
    for (const route of programs(p.slots)) for (const repeat of [2,3,4]) {
      const run = driveChallenge(p, route, repeat);
      if (run.result !== 'delivered') continue;
      wins.push(run);
      counts.add(repeat);
      assert.deepEqual(run.steps.map(f => [f.slot, f.cycle]), Array.from({length: repeat * route.length},
        (_, i) => [i % route.length, 1 + Math.floor(i / route.length)]));
    }
    assert.equal(wins.length, 1);
    assert.equal(driveChallenge(p, ['right'], 1), null);
    assert.equal(driveChallenge(p, Array(p.slots + 1).fill('right'), 2), null);
  }
  assert.deepEqual(counts, new Set([2,3,4]));
});
