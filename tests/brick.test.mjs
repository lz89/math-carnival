import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrickRound, selectBrick, layBrick, readyToCheck, checkBridge } from '../src/logic/brickLogic.js';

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
