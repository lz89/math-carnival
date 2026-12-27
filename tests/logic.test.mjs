import { MOSAICS, createMosaicState, placeMosaicTile } from '../src/logic/mosaicLogic.js';
import { advanceBalance, createBalanceGame, orderAnswer, weighAnswer } from '../src/logic/balanceLogic.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createClassifierState,
  createThemePicker,
  CLASSIFIER_LEVELS,
  CLASSIFIER_THEMES,
  selectStandard,
  placeItemInBin,
  getActiveDetectiveCase,
} from '../src/logic/classifierLogic.js';
import {
  WORLD_WIDTH,
  GOAL_HEIGHT,
  HOLD_REQUIRED_SECONDS,
  createTowerWorld,
  spawnBlock,
  undoLastBlock,
  stepTowerPhysics,
  hasAnyBlockOverlap,
} from '../src/logic/towerLogic.js';
import {
  HANOI_DISC_COUNT,
  HANOI_TIME_LIMIT,
  createHanoiState,
  canMoveDisc,
  moveDisc,
  undoHanoiMove,
  syncHanoiClock,
  tickHanoiTimer,
  getOptimalNextMove,
  getOptimalSolutionSteps,
} from '../src/logic/hanoiLogic.js';
import {
  MATH_CARD_COUNT,
  createMathState,
  drawMathRound,
  submitMathAnswer,
} from '../src/logic/mathLogic.js';
import {
  CLOCK_CARD_COUNT,
  minutesToTime,
  timeToMinutes,
  getClockAngles,
  createClockState,
  stepDialMinutes,
  setMinuteFromAngle,
  shortestAngleDelta,
  checkClockAnswer,
} from '../src/logic/clockLogic.js';
import {
  POKER_LIMIT,
  drawTeamPortraits,
  createPokerState,
  drawPokerCard,
  standPokerTurn,
  chooseAiPokerAction,
} from '../src/logic/pokerLogic.js';
import { progressStore } from '../src/core/storage.js';

function makeSeededRng(seed = 12345) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ==================== Game 1: Classifier ====================
test('Classifier Level 1: enforces valid standard, preserves progress on repeat click, and supports 4-category & animals dual standards', () => {
  const state = createClassifierState('daily', makeSeededRng(1));
  assert.equal(state.unsorted.length, 12);

  // Cannot place item before selecting standard
  const early = placeItemInBin(state, state.unsorted[0].id, 'fruit');
  assert.equal(early.ok, false);

  // Reject invalid standard
  const badStd = selectStandard(state, 'byTaste');
  assert.equal(badStd.ok, false);
  assert.equal(state.mistakes, 1);

  // Accept valid standard
  const okStd = selectStandard(state, 'byUsage');
  assert.equal(okStd.ok, true);

  // Sort 1 item, then click same standard again -> must NOT wipe progress (P2-02 regression)
  const fruit = state.unsorted.find((i) => i.usage === 'fruit');
  assert.equal(placeItemInBin(state, fruit.id, 'fruit').ok, true);
  assert.equal(state.bins.fruit.length, 1);
  const repeat = selectStandard(state, 'byUsage');
  assert.equal(repeat.ok, true);
  assert.equal(repeat.unchanged, true);
  assert.equal(state.bins.fruit.length, 1);

  // Wrong bin increments mistakes
  const anotherFruit = state.unsorted.find((i) => i.usage === 'fruit');
  const wrongDrop = placeItemInBin(state, anotherFruit.id, 'toy');
  assert.equal(wrongDrop.ok, false);
  assert.equal(state.mistakes, 2);

  // Sort remaining items accurately
  for (const item of [...state.unsorted]) {
    const res = placeItemInBin(state, item.id, item.usage);
    assert.equal(res.ok, true);
  }
  assert.equal(state.completed, true);
  assert.equal(state.unsorted.length, 0);

  // Animals theme supports both habitat and leg count standards
  const animLegs = createClassifierState('animals', makeSeededRng(4));
  assert.equal(selectStandard(animLegs, 'byLegs').ok, true);
  for (const item of [...animLegs.unsorted]) {
    assert.equal(placeItemInBin(animLegs, item.id, item.legs).ok, true);
  }
  assert.equal(animLegs.completed, true);
});

test('Classifier Level 2: attribute blocks (3 standards) and randomized math expressions (parity/range/op)', () => {
  for (const [stdId, field] of [
    ['byColor', 'color'],
    ['byShape', 'shape'],
    ['bySize', 'size'],
  ]) {
    const s = createClassifierState('shapes', makeSeededRng(2));
    assert.equal(s.unsorted.length, 12);
    assert.equal(selectStandard(s, stdId).ok, true);
    for (const item of [...s.unsorted]) {
      assert.equal(placeItemInBin(s, item.id, item[field]).ok, true);
    }
    assert.equal(s.completed, true);
  }

  const eq = createClassifierState('mathEq', makeSeededRng(5));
  assert.equal(eq.unsorted.length, 12);
  assert.equal(selectStandard(eq, 'byParity').ok, true);
  for (const item of [...eq.unsorted]) {
    assert.equal(placeItemInBin(eq, item.id, item.parity).ok, true);
  }
  assert.equal(eq.completed, true);
});

test('Classifier Level 3 & 4: Carroll 2x2 matrix, Venn 4-region intersection, and Detective Guess-My-Rule', () => {
  // Level 3: Carroll Numbers (2x2 matrix: >15/<=15 x even/odd)
  const carroll = createClassifierState('carrollNumbers', makeSeededRng(8));
  assert.equal(carroll.kind, 'carroll');
  assert.equal(carroll.unsorted.length, 12);
  assert.equal(selectStandard(carroll, 'dualNum').ok, true);
  for (const item of [...carroll.unsorted]) {
    assert.equal(placeItemInBin(carroll, item.id, item.quad).ok, true);
  }
  assert.equal(carroll.completed, true);
  assert.equal(carroll.bins.gt_even.length, 3);
  assert.equal(carroll.bins.lte_odd.length, 3);

  // Level 4: Venn Shapes (4 regions: leftOnly, both, rightOnly, outside)
  const venn = createClassifierState('vennShapes', makeSeededRng(9));
  assert.equal(venn.kind, 'venn');
  assert.equal(selectStandard(venn, 'vennRedTri').ok, true);
  for (const item of [...venn.unsorted]) {
    assert.equal(placeItemInBin(venn, item.id, item.vennRegion).ok, true);
  }
  assert.equal(venn.completed, true);
  assert.ok(venn.bins.both.length >= 2, 'Venn puzzle should include intersection items');
  assert.ok(venn.bins.outside.length >= 2, 'Venn puzzle should include outside items');

  // Level 4: Detective Guess My Rule (3 multi-step cases)
  const det = createClassifierState('detective', makeSeededRng(10));
  assert.equal(det.kind, 'detective');
  for (let i = 0; i < 3; i++) {
    const cur = getActiveDetectiveCase(det);
    assert.ok(cur);
    // Cannot place verify item before deducing rule
    assert.equal(placeItemInBin(det, cur.verifyItems[0].id, cur.verifyItems[0].targetBox).ok, false);
    const validRule = cur.ruleChoices.find((c) => c.valid);
    assert.equal(selectStandard(det, validRule.id).ok, true);
    for (const v of [...cur.verifyItems]) {
      assert.equal(placeItemInBin(det, v.id, v.targetBox).ok, true);
    }
  }
  assert.equal(det.completed, true);
});

test('Every instrument card has a distinct local illustration matching its name', () => {
  const cards = CLASSIFIER_THEMES.music.items;
  assert.equal(new Set(cards.map(card => card.image)).size, cards.length);
  for (const card of cards) {
    assert.match(card.image, /^\.\/src\/assets\/instruments\/[a-z]+\.svg$/);
    const image = readFileSync(new URL('../' + card.image, import.meta.url), 'utf8');
    assert.ok(image.includes(`<title>${card.name}</title>`), card.name);
  }
});

test('Classifier theme rotation covers each level before repeating, including manual visits', () => {
  const pick = createThemePicker(makeSeededRng(15));
  for (const { level, themes } of CLASSIFIER_LEVELS) {
    const first = pick(level, themes[1]);
    const cycle = [first, ...Array.from({ length: themes.length - 1 }, () => pick(level))];
    assert.deepEqual(new Set(cycle), new Set(themes));
    assert.notEqual(pick(level), cycle.at(-1));
  }
});

test('Classifier rounds vary card identities and stay solvable under every offered standard', () => {
  const rng = makeSeededRng(42);
  for (const id of CLASSIFIER_LEVELS.flatMap(level => level.themes)) {
    if (id === 'detective') continue;
    const rounds = new Set();
    for (let draw = 0; draw < 16; draw++) {
      const state = createClassifierState(id, rng);
      const ids = state.allItems.map(card => card.id);
      assert.equal(new Set(ids).size, 12, id);
      rounds.add(ids.sort().join('|'));
      for (const standard of state.theme.standards.filter(option => option.valid)) {
        selectStandard(state, standard.id);
        for (const item of [...state.unsorted]) {
          assert.ok(placeItemInBin(state, item.id, item[standard.field]).ok, id);
        }
        assert.ok(state.completed);
        assert.ok(Object.values(state.bins).every(bin => bin.length > 0), id);
      }
    }
    assert.ok(rounds.size > 1, id);
  }
});

// ==================== Game 2: Tower Architect ====================
test('Tower Architect: stacking flat solids centered reaches goal height and passes after 3s hold', () => {
  const world = createTowerWorld();
  const cx = WORLD_WIDTH / 2;

  function settle(steps = 120) {
    let status;
    for (let i = 0; i < steps; i++) {
      status = stepTowerPhysics(world, 1 / 60);
    }
    return status;
  }

  assert.equal(spawnBlock(world, 'cuboid', cx, 'flat').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cube', cx, 'flat').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cylinder', cx, 'flat').ok, true);
  const afterLand = settle(90);

  assert.ok(afterLand.currentHeight >= GOAL_HEIGHT);
  assert.equal(afterLand.meetsGoal, true);
  assert.equal(afterLand.activeCount, 3);

  let finalStatus = afterLand;
  for (let i = 0; i < Math.ceil((HOLD_REQUIRED_SECONDS + 0.5) * 60); i++) {
    finalStatus = stepTowerPhysics(world, 1 / 60);
  }
  assert.equal(finalStatus.passed, true);
});

test('Tower Architect (P1-05 regression): symmetric two-pillar bridge remains completely stable', () => {
  const world = createTowerWorld();
  const settle = (n = 90) => {
    let st;
    for (let i = 0; i < n; i++) {
      st = stepTowerPhysics(world, 1 / 60);
      assert.notEqual(st.event?.type, 'topple', 'Symmetric bridge must NOT topple');
    }
    return st;
  };

  assert.equal(spawnBlock(world, 'cube', 270, 'flat').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cube', 370, 'flat').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cuboid', 320, 'flat').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cylinder', 320, 'flat').ok, true);
  const st = settle(120);

  assert.equal(st.activeCount, 4);
  assert.ok(st.currentHeight >= GOAL_HEIGHT);
  assert.equal(st.meetsGoal, true);
});

test('Tower Architect (P1-04 regression): unrelated side block does NOT count toward 3-block tower requirement', () => {
  const world = createTowerWorld();
  const settle = (n = 90) => {
    let st;
    for (let i = 0; i < n; i++) st = stepTowerPhysics(world, 1 / 60);
    return st;
  };

  // Two tall cuboids reach height 184 >= 175, plus an unrelated cube far to the right at x=480
  assert.equal(spawnBlock(world, 'cuboid', 320, 'tall').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cuboid', 320, 'tall').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cube', 480, 'flat').ok, true);
  const st = settle(90);

  assert.ok(st.currentHeight >= GOAL_HEIGHT);
  assert.equal(st.activeCount, 2, 'Connected tall tower only has 2 blocks');
  assert.equal(st.meetsGoal, false, 'Must NOT pass with disconnected side block');
});

test('Tower Architect (P1-03 regression): refuses spawning overlapping blocks when tower reaches ceiling', () => {
  const world = createTowerWorld();
  const settle = (n = 90) => {
    for (let i = 0; i < n; i++) stepTowerPhysics(world, 1 / 60);
  };

  assert.equal(spawnBlock(world, 'cuboid', 320, 'tall').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cuboid', 320, 'tall').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cube', 320, 'flat').ok, true);
  settle(90);
  assert.equal(spawnBlock(world, 'cube', 320, 'flat').ok, true);
  settle(90);
  // 5th block in same column has insufficient headroom -> must be rejected cleanly
  const blocked = spawnBlock(world, 'cylinder', 320, 'flat');
  assert.equal(blocked.ok, false);
  assert.equal(hasAnyBlockOverlap(world.blocks.filter((b) => !b.fallen)), false);
});

test('Tower Architect: stacking a block on top of a sphere causes instability / topple', () => {
  const world = createTowerWorld();
  const cx = WORLD_WIDTH / 2;

  spawnBlock(world, 'sphere', cx, 'flat');
  for (let i = 0; i < 80; i++) stepTowerPhysics(world, 1 / 60);

  spawnBlock(world, 'cube', cx + 5, 'flat');
  let sawTopple = false;
  for (let i = 0; i < 140; i++) {
    const st = stepTowerPhysics(world, 1 / 60);
    if (st.event?.type === 'topple') sawTopple = true;
  }
  assert.equal(sawTopple, true);
  assert.equal(world.passed, false);

  const beforeInv = world.inventory.cube;
  assert.equal(undoLastBlock(world), true);
  assert.equal(world.inventory.cube, beforeInv + 1);
});

// ==================== Game 3: Tower of Hanoi ====================
test('Hanoi: enforces small-on-big rule, wall-clock 60s timeout (P1-02), undo, and 15-move solver', () => {
  const state = createHanoiState(HANOI_DISC_COUNT);
  assert.deepEqual(state.pegs, [[4, 3, 2, 1], [], []]);
  assert.equal(state.timeLeft, HANOI_TIME_LIMIT);

  const t0 = 1_000_000;
  assert.equal(moveDisc(state, 0, 1, t0).ok, true);

  const illegal = canMoveDisc(state, 0, 1, t0 + 1000);
  assert.equal(illegal.ok, false);
  assert.equal(illegal.ruleViolation, true);

  assert.equal(undoHanoiMove(state, t0 + 2000), true);
  assert.deepEqual(state.pegs, [[4, 3, 2, 1], [], []]);

  // Solve from start using getOptimalNextMove -> exact 15 moves
  let steps = 0;
  while (!state.won && steps < 30) {
    const next = getOptimalNextMove(state, 2);
    assert.ok(next);
    const res = moveDisc(state, next.from, next.to, t0 + 3000 + steps * 500);
    assert.equal(res.ok, true);
    steps += 1;
  }
  assert.equal(state.won, true);
  assert.equal(steps, 15);
  assert.deepEqual(state.pegs[2], [4, 3, 2, 1]);

  // Wall-clock timeout regression (P1-02): even with zero interval callbacks, advancing real time >= 60s expires game
  const timed = createHanoiState(4);
  moveDisc(timed, 0, 1, t0);
  const after61s = moveDisc(timed, 0, 2, t0 + 61_000);
  assert.equal(after61s.ok, false);
  assert.equal(timed.timedOut, true);
  assert.equal(undoHanoiMove(timed, t0 + 61_500), false);
  assert.equal(syncHanoiClock(timed, t0 + 62_000).timeLeft, 0);

  // Virtual tick helper still works deterministically
  const ticked = createHanoiState(4);
  moveDisc(ticked, 0, 1, t0);
  tickHanoiTimer(ticked, 60);
  assert.equal(ticked.timedOut, true);

  // Higher difficulty levels: 5 discs (31 moves, 120s) & 6 discs (63 moves, 240s)
  for (const [discs, expectedMoves, expectedTime] of [
    [5, 31, 120],
    [6, 63, 240],
  ]) {
    const hard = createHanoiState(discs);
    assert.equal(hard.timeLimit, expectedTime);
    assert.equal(hard.optimalMoves, expectedMoves);
    let count = 0;
    while (!hard.won && count < expectedMoves + 5) {
      const m = getOptimalNextMove(hard, 2);
      assert.ok(m);
      assert.equal(moveDisc(hard, m.from, m.to, t0 + count * 500).ok, true);
      count += 1;
    }
    assert.equal(hard.won, true);
    assert.equal(count, expectedMoves);
  }

  // Optimal solution step list generation: 4->15, 5->31, 7->127
  const steps4 = getOptimalSolutionSteps(4);
  assert.equal(steps4.length, 15);
  assert.equal(steps4[0].step, 1);
  assert.equal(steps4[0].disc, 1);
  assert.equal(steps4[0].from, 0);
  assert.equal(steps4[0].to, 1);
  assert.equal(getOptimalSolutionSteps(5).length, 31);
  assert.equal(getOptimalSolutionSteps(7).length, 127);

  // Untimed practice mode: never expires even after 10 minutes
  const practice = createHanoiState(4, { timed: false });
  assert.equal(practice.timed, false);
  assert.equal(practice.timeLimit, null);
  assert.equal(moveDisc(practice, 0, 1, t0).ok, true);
  const after10Min = syncHanoiClock(practice, t0 + 600_000);
  assert.equal(after10Min.timedOut, false);
  assert.equal(after10Min.elapsedMs, 600_000);
  assert.equal(undoHanoiMove(practice, t0 + 601_000), true);
  let pSteps = 0;
  while (!practice.won && pSteps < 20) {
    const m = getOptimalNextMove(practice, 2);
    assert.equal(moveDisc(practice, m.from, m.to, t0 + 602_000 + pSteps * 1000).ok, true);
    pSteps += 1;
  }
  assert.equal(practice.won, true);
  assert.equal(practice.timedOut, false);
});

// ==================== Game 4: Mental Math ====================
test('Mental Math (P2-04 regression): always draws 3 distinct cards even under degenerate RNG', () => {
  const constRng = () => 0;
  const sConst = createMathState('within10');
  const cConst = drawMathRound(sConst, constRng, 1000);
  assert.equal(cConst.length, MATH_CARD_COUNT);
  const uniq = new Set(cConst.map((c) => c.expression));
  assert.equal(uniq.size, MATH_CARD_COUNT);

  const rng = makeSeededRng(42);
  const state = createMathState('within10');
  const cards = drawMathRound(state, rng, 1000);

  assert.equal(cards.length, MATH_CARD_COUNT);
  for (const c of cards) {
    assert.ok(c.answer >= 0 && c.answer <= 10);
  }
  assert.ok(cards.some((c) => c.op === '+'));
  assert.ok(cards.some((c) => c.op === '-'));

  const r1 = submitMathAnswer(state, cards[0].answer, 2000);
  assert.equal(r1.isCorrect, true);
  const r2 = submitMathAnswer(state, cards[1].answer, 3000);
  assert.equal(r2.isCorrect, true);
  const r3 = submitMathAnswer(state, cards[2].answer, 4500);
  assert.equal(r3.finished, true);
  assert.equal(r3.passed, true);

  // One wrong answer should NOT pass
  const failState = createMathState('within20');
  const cards2 = drawMathRound(failState, rng, 1000);
  submitMathAnswer(failState, cards2[0].answer, 2000);
  submitMathAnswer(failState, cards2[1].answer + 1, 3000);
  const last = submitMathAnswer(failState, cards2[2].answer, 4000);
  assert.equal(last.finished, true);
  assert.equal(last.passed, false);
  assert.equal(last.correctCount, 2);
});

// ==================== Game 5: Time Master ====================
test('Time Master: supports halfHour, quarterHour, fiveMin, and anyMin modes with exact clockwork math', () => {
  const rng = makeSeededRng(99);

  // Mode 1: halfHour (:00 and :30)
  const sHalf = createClockState('halfHour', rng);
  assert.equal(sHalf.cards.length, CLOCK_CARD_COUNT);
  for (const c of sHalf.cards) {
    assert.ok(c.minute === 0 || c.minute === 30);
  }
  assert.ok(sHalf.cards.some((c) => c.minute === 0));
  assert.ok(sHalf.cards.some((c) => c.minute === 30));

  // Mode 2: quarterHour (:00, :15, :30, :45)
  const sQuarter = createClockState('quarterHour', rng);
  for (const c of sQuarter.cards) {
    assert.equal(c.minute % 15, 0);
  }
  assert.ok(sQuarter.cards.some((c) => c.minute === 15 || c.minute === 45));

  // Mode 3: fiveMin (default, includes non-half-hour 5-min ticks)
  const sFive = createClockState('fiveMin', rng);
  for (const c of sFive.cards) {
    assert.equal(c.minute % 5, 0);
  }
  assert.ok(sFive.cards.some((c) => c.minute % 30 !== 0));

  // Mode 4: anyMin (exact 1-min precision, includes non-5-min ticks)
  const sAny = createClockState('anyMin', rng);
  for (const c of sAny.cards) {
    assert.ok(c.minute >= 0 && c.minute <= 59);
  }
  assert.ok(sAny.cards.some((c) => c.minute % 5 !== 0));

  // Verify exact angles for arbitrary times
  const a945 = getClockAngles(9, 45);
  assert.equal(a945.minuteAngle, 270);
  assert.equal(a945.hourAngle, 292.5);

  const a307 = getClockAngles(3, 7);
  assert.equal(a307.minuteAngle, 42);
  assert.equal(a307.hourAngle, 93.5);

  // Verify 1-minute wrap backward across 12:00 -> 11:59
  sAny.dialMinutes = timeToMinutes(12, 0);
  const prevMin = stepDialMinutes(sAny, -1);
  assert.equal(prevMin.hour, 11);
  assert.equal(prevMin.minute, 59);

  // Verify shortest angle wrap across 355 -> 5 is +10 deg
  assert.equal(shortestAngleDelta(355, 5), 10);
  assert.equal(shortestAngleDelta(5, 355), -10);

  // Verify minute angle snap within hour
  sFive.dialMinutes = timeToMinutes(4, 0);
  const afterAngle = setMinuteFromAngle(sFive, 120); // 120 deg = 20 min
  assert.equal(afterAngle.hour, 4);
  assert.equal(afterAngle.minute, 20);

  // Solve all 3 cards in anyMin mode
  for (let i = 0; i < CLOCK_CARD_COUNT; i++) {
    const target = sAny.cards[sAny.activeIndex];
    sAny.dialMinutes = target.totalMinutes;
    const res = checkClockAnswer(sAny);
    assert.equal(res.ok, true);
    if (i === CLOCK_CARD_COUNT - 1) {
      assert.equal(res.passed, true);
    }
  }
  assert.equal(sAny.passed, true);
  assert.deepEqual(minutesToTime(0), { hour: 12, minute: 0, totalMinutes: 0 });
});

// ==================== Game 6: Mystery Poker ====================
test('Mystery Poker: enforces <=6 bust rule, showdown comparison, and AI decisions', () => {
  const state = createPokerState('pvp', makeSeededRng(7));
  state.deck.push(
    { id: 't4', value: 3, suit: '♥', color: 'red' },
    { id: 't3', value: 3, suit: '♠', color: 'blue' },
    { id: 't2', value: 4, suit: '♦', color: 'red' },
    { id: 't1', value: 2, suit: '♣', color: 'blue' },
  );

  assert.equal(standPokerTurn(state).ok, false);

  assert.equal(drawPokerCard(state).ok, true); // P0 -> 2
  assert.equal(drawPokerCard(state).ok, true); // P1 -> 4
  assert.equal(drawPokerCard(state).ok, true); // P0 -> 5

  const bustRes = drawPokerCard(state); // P1 -> 7 > 6
  assert.equal(bustRes.busted, true);
  assert.equal(state.status, 'finished');
  assert.equal(state.winner, 0);
  assert.ok(state.players[1].sum > POKER_LIMIT);

  const aiState = createPokerState('ai', makeSeededRng(11));
  aiState.deck.push(
    { id: 'a2', value: 4, suit: '♥', color: 'red' },
    { id: 'a1', value: 3, suit: '♠', color: 'blue' },
  );
  drawPokerCard(aiState);
  assert.equal(chooseAiPokerAction(aiState), 'draw');
  drawPokerCard(aiState);
  standPokerTurn(aiState);
  assert.equal(chooseAiPokerAction(aiState), 'stand');
  standPokerTurn(aiState);
  assert.equal(aiState.status, 'finished');
  assert.equal(aiState.winner, 1);

  // Higher target limits: 10, 15, 21 with scaled decks & adaptive AI
  const s21 = createPokerState('ai', makeSeededRng(21), 21);
  assert.equal(s21.limit, 21);
  assert.equal(s21.deck.length, 40);
  s21.deck.push(
    { id: 'x4', value: 8, suit: '♥', color: 'red' },
    { id: 'x3', value: 10, suit: '♠', color: 'blue' },
    { id: 'x2', value: 9, suit: '♦', color: 'red' },
    { id: 'x1', value: 7, suit: '♣', color: 'blue' },
  );
  drawPokerCard(s21); // P0 -> 7
  drawPokerCard(s21); // AI -> 9 (room 12 -> 100% safe -> draw)
  assert.equal(s21.players[0].sum, 7);
  assert.equal(s21.players[1].sum, 9);
  drawPokerCard(s21); // P0 -> 17
  assert.equal(chooseAiPokerAction(s21), 'draw');
  drawPokerCard(s21); // AI -> 17
  standPokerTurn(s21); // P0 stands at 17
  // Tied at 17 with room 4/10 (0.4 < 0.55) -> AI stands for safe draw rather than reckless bust
  assert.equal(chooseAiPokerAction(s21), 'stand');

  // Human hitting exact limit is NOT auto-stood (allows self-counting!)
  const s10 = createPokerState('pvp', makeSeededRng(10), 10);
  s10.deck.push(
    { id: 'y3', value: 6, suit: '♥', color: 'red' },
    { id: 'y2', value: 5, suit: '♠', color: 'blue' },
    { id: 'y1', value: 4, suit: '♣', color: 'blue' },
  );
  drawPokerCard(s10); // P0 -> 4
  drawPokerCard(s10); // P1 -> 5
  drawPokerCard(s10); // P0 -> 10 (exact limit)
  assert.equal(s10.players[0].sum, 10);
  assert.equal(s10.players[0].stood, false, 'Should not auto-stand human at exact limit');
});

// ==================== Storage Fallback & Best Score (P1-10 & P2-17) ====================
test('Storage (P1-10 & P2-17 regression): keeps stamps in memory when storage throws & keeps true best score', () => {
  progressStore.resetAllStamps();
  // In Node environment, window.localStorage is undefined (simulates storage write failure!)
  const first = progressStore.recordPass('tower', '稳固高度 246', 246);
  assert.equal(first.persisted, false);
  assert.equal(progressStore.hasStamp('tower'), true);
  assert.equal(progressStore.getStamps().tower.bestNote, '稳固高度 246');

  // A worse run (176) must NOT overwrite the better bestNote (246)
  progressStore.recordPass('tower', '稳固高度 176', 176);
  assert.equal(progressStore.getStamps().tower.bestNote, '稳固高度 246');
  assert.equal(progressStore.getStamps().tower.lastNote, '稳固高度 176');

  // A strictly better run (260) updates bestNote
  progressStore.recordPass('tower', '稳固高度 260', 260);
  assert.equal(progressStore.getStamps().tower.bestNote, '稳固高度 260');
});

test('Fruit scale: an estimate must be submitted before feedback or advancement', () => {
  for (let seed = 1; seed <= 32; seed++) {
    const rng = makeSeededRng(seed * 997);
    const state = createBalanceGame(rng);
    for (const type of ['share', 'combine', 'missing']) {
      const order = state.order;
      assert.equal(order.type, type);
      assert.equal(advanceBalance(state, rng), false);
      for (const invalid of [null, '', NaN, 1.5, -1, 21]) assert.equal(weighAnswer(state, invalid), false);
      const answer = type === 'share' ? order.clueMelons * state.weight / 2 :
        order.melons * state.weight + order.extras - order.packed;
      assert.ok(answer > 0 && answer <= 20);
      assert.ok(weighAnswer(state, answer));
      assert.equal(state.phase, 'correct');
      assert.equal(weighAnswer(state, answer), false);
      assert.ok(advanceBalance(state, rng));
    }
    assert.equal(state.phase, 'complete');
    assert.equal(state.firstTry, 3);
    assert.equal(advanceBalance(state, rng), false);
  }
});

test('Fruit scale: reviewing a worked answer requires a fresh same-skill calculation', () => {
  const rng = makeSeededRng(43);
  const state = createBalanceGame(rng);
  for (const type of ['share', 'combine', 'missing']) {
    const oldAnswer = orderAnswer(state.order, state.weight);
    assert.ok(weighAnswer(state, 0));
    assert.equal(state.phase, 'review');
    assert.equal(weighAnswer(state, oldAnswer), false);
    assert.ok(advanceBalance(state, rng));
    assert.equal(state.order.type, type);
    assert.equal(state.answer, null);
    const freshAnswer = orderAnswer(state.order, state.weight);
    assert.notEqual(freshAnswer, oldAnswer);
    assert.ok(weighAnswer(state, freshAnswer));
    assert.ok(advanceBalance(state, rng));
  }
  assert.equal(state.phase, 'complete');
  assert.equal(state.firstTry, 0);
});

test('Mosaic: every picture fits once, and rejected attempts preserve progress', () => {
  for (const puzzle of MOSAICS) {
    const state = createMosaicState(puzzle, makeSeededRng(5));
    const wrong = puzzle.tiles.findIndex(t => t.key !== puzzle.tiles[0].key);
    assert.equal(placeMosaicTile(state, wrong, 0), false);
    assert.ok(state.placed.every(p => p === null));
    for (const i of state.order) {
      assert.ok(placeMosaicTile(state, i, i));
      assert.equal(placeMosaicTile(state, i, i), false);
    }
    assert.ok(state.completed);
    assert.deepEqual(new Set(state.placed), new Set(state.order));
  }
});

test('Mosaic: either congruent cabin piece fits either rocket opening, once per piece', () => {
  const state = createMosaicState(MOSAICS.find(p => p.id === 'rocket'));
  assert.ok(placeMosaicTile(state, 2, 1));
  assert.equal(placeMosaicTile(state, 2, 2), false);
  assert.equal(placeMosaicTile(state, 1, 1), false);
  assert.ok(placeMosaicTile(state, 1, 2));
});

test('Each mosaic reveals its own locally packaged WebP illustration', () => {
  const ids = MOSAICS.map(puzzle => puzzle.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    const file = readFileSync(new URL(`../src/assets/mosaic/${id}.webp`, import.meta.url));
    assert.equal(file.toString('ascii', 8, 12), 'WEBP', id);
  }
});

test('Poker deals distinct portraits matching each child’s choice only after both choose', () => {
  assert.equal(drawTeamPortraits([null, 'girl']), null);
  assert.equal(drawTeamPortraits(['boy', null]), null);
  const pools = { boy: [1, 3, 4, 7], girl: [0, 2, 5, 6] };
  for (const blue of Object.keys(pools)) for (const red of Object.keys(pools)) {
    const seen = new Set();
    for (const sample of [0, 0.25, 0.5, 0.99]) {
      const [a, b] = drawTeamPortraits([blue, red], () => sample);
      assert.ok(pools[blue].includes(a) && pools[red].includes(b));
      assert.notEqual(a, b);
      seen.add(a);
    }
    assert.equal(seen.size, 4);
  }
});
