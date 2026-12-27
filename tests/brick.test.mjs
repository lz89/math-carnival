import test from 'node:test';
import assert from 'node:assert/strict';
import { BRICKS, createBrickRound, selectBrick, layBrick, resetBrickRepair, readyToCheck, checkBridge } from '../src/logic/brickLogic.js';

function randomFrom(seed) {
  return () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32;
}

test('Bridges: every generated round has a unique completion under its repeating rule', () => {
  const rng = randomFrom(91);
  for (const level of [0, 1, 2]) {
    const variants = new Set();
    for (let i=0; i<80; i++) {
      const s = createBrickRound(level, rng);
      const solutions = new Set();
      // Enumerate plausible repeating groups independently from the answer key.
      const visible = s.given.filter(id => id !== null).length;
      for (let n = 2; n <= Math.min(4, Math.floor(visible/2)); n++) {
        for (let mask=0; mask<s.choices.length ** n; mask++) {
          const pattern = Array.from({length:n}, (_, j) => s.choices[Math.floor(mask / 4 ** j) % 4]);
          const sequence = s.given.map((_, j) => pattern[j % n]);
          const errors = sequence.filter((id, j) => s.given[j] !== null && s.given[j] !== id).length;
          if (errors === (level === 2 ? 1 : 0)) solutions.add(sequence.join('/'));
        }
      }
      assert.deepEqual([...solutions], [s.answer.join('/')]);
      variants.add(s.given.join('/'));
      assert.equal(readyToCheck(s), false);
      for (const j of s.answer.keys()) {
        if (s.given[j] !== s.answer[j]) {
          assert.ok(selectBrick(s,j));
          assert.ok(layBrick(s,s.answer[j]));
        }
      }
      assert.ok(checkBridge(s));
      assert.equal(checkBridge(s), false);
      assert.equal(layBrick(s,s.choices[0]), false);
    }
    assert.ok(variants.size>1);
  }
});

test('Repair: a mistaken replacement can be moved to the actual broken tile', () => {
  const s = createBrickRound(2, randomFrom(2));
  const wrong = s.given.findIndex((id,i)=>id!==s.answer[i]);
  const other = (wrong+1)%s.board.length;
  selectBrick(s,other);
  layBrick(s,s.choices.find(id=>id!==s.given[other]));
  assert.equal(checkBridge(s),false);
  selectBrick(s,wrong);
  layBrick(s,s.answer[wrong]);
  assert.equal(s.board[other],s.given[other]);
  assert.ok(checkBridge(s));
});

test('Replay deals fresh motifs and recent rules stay out of rotation', () => {
  const seeded = randomFrom(73);
  for (const rng of [seeded, () => 0]) {
    let history = [];
    const starts = new Set();
    const motifs = new Set();
    for (let i = 0; i < 240; i++) {
      // Include interrupted games that repeatedly return to the first bridge.
      const level = [0, 1, 2, 0, 0, 1, 2][i % 7];
      const round = createBrickRound(level, rng, history);
      const previous = history.filter(entry => entry.level === level).slice(-4);
      assert.ok(!previous.some(entry => entry.pattern === round.pattern));
      assert.notEqual(round.pattern, history.at(-1)?.pattern);
      assert.equal(new Set(round.choices).size, 4);
      for (const entry of [history.at(-1), previous.at(-1)]) {
        assert.ok(round.choices.every(id => !entry?.choices.includes(id)));
      }
      round.unit.forEach(id => motifs.add(id));
      if (level === 0) starts.add(round.pattern);
      history = [...history.slice(-11), { level, pattern: round.pattern, choices: round.choices }];
    }
    assert.ok(starts.size >= 5);
    if (rng === seeded) assert.deepEqual(motifs, new Set(BRICKS));
  }
});

test('The opening bridge can extend left, right or both ways', () => {
  const ends = new Set();
  const rng = randomFrom(22);
  for (let i = 0; i < 60; i++) {
    const { given } = createBrickRound(0, rng);
    assert.equal(given.filter(tile => tile === null).length, 2);
    ends.add([given[0] === null, given.at(-1) === null].join('/'));
  }
  assert.deepEqual(ends, new Set(['true/false', 'false/true', 'true/true']));
});

test('Reset restores the same repair puzzle after a selection or a failed check', () => {
  const round = createBrickRound(2, randomFrom(34));
  const original = structuredClone(round);
  const broken = round.given.findIndex((id, i) => id !== round.answer[i]);
  const other = (broken + 1) % round.board.length;

  selectBrick(round, other);
  assert.ok(resetBrickRepair(round));
  assert.deepEqual(round, original);

  selectBrick(round, other);
  layBrick(round, round.choices.find(id => id !== round.given[other]));
  assert.ok(readyToCheck(round));
  assert.equal(checkBridge(round), false);
  assert.ok(resetBrickRepair(round));
  assert.deepEqual(round, original);
  assert.equal(readyToCheck(round), false);

  selectBrick(round, broken);
  layBrick(round, round.answer[broken]);
  assert.ok(checkBridge(round));
  assert.equal(resetBrickRepair(round), false);
  assert.ok(round.complete);
});
