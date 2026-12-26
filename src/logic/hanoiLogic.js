// Pure logic for Game 3: 挑战汉诺塔 (Tower of Hanoi Challenge)
// Default poster rule: 限时1分钟，4层汉诺塔从A柱移到C柱，每次只能移动一个圆盘，只能小盘压大盘。
// Supports selectable difficulty tiers (4 / 5 / 6 / 7 discs) AND untimed practice mode.

export const HANOI_DISC_COUNT = 4;
export const HANOI_TIME_LIMIT = 60; // seconds (default 4-disc level)
export const PEG_NAMES = ['A柱', 'B柱', 'C柱'];

export const HANOI_LEVELS = {
  4: {
    discs: 4,
    label: '4层 · 标准',
    timeLimit: 60,
    optimalMoves: 15,
    desc: '游园会标准规则：限时 1 分钟，最少 15 步',
  },
  5: {
    discs: 5,
    label: '5层 · 进阶',
    timeLimit: 120,
    optimalMoves: 31,
    desc: '进阶挑战：限时 2 分钟，最少 31 步',
  },
  6: {
    discs: 6,
    label: '6层 · 大师',
    timeLimit: 240,
    optimalMoves: 63,
    desc: '大师挑战：限时 4 分钟，最少 63 步',
  },
  7: {
    discs: 7,
    label: '7层 · 王者',
    timeLimit: 480,
    optimalMoves: 127,
    desc: '极限王者：限时 8 分钟，最少 127 步',
  },
};

export function getHanoiLevel(discCount = HANOI_DISC_COUNT) {
  return HANOI_LEVELS[discCount] || {
    discs: discCount,
    label: `${discCount}层`,
    timeLimit: Math.max(60, ((1 << discCount) - 1) * 4),
    optimalMoves: (1 << discCount) - 1,
    desc: `${discCount}层挑战`,
  };
}

export function createHanoiState(discCount = HANOI_DISC_COUNT, { timed = true } = {}) {
  const level = getHanoiLevel(discCount);
  const initialPeg = [];
  for (let size = level.discs; size >= 1; size--) {
    initialPeg.push(size);
  }
  const isTimed = Boolean(timed);
  return {
    discCount: level.discs,
    timed: isTimed,
    timeLimit: isTimed ? level.timeLimit : null,
    optimalMoves: level.optimalMoves,
    pegs: [initialPeg, [], []], // Index 0 = A柱, 1 = B柱, 2 = C柱; end of array = top disc
    moves: 0,
    history: [], // { from, to, disc }
    timeLeft: isTimed ? level.timeLimit : null,
    remainingMs: isTimed ? level.timeLimit * 1000 : null,
    startedAt: null,
    deadlineAt: null,
    elapsedMs: 0,
    started: false,
    won: false,
    timedOut: false,
  };
}

export function getTopDisc(state, pegIndex) {
  const peg = state.pegs[pegIndex];
  if (!peg || peg.length === 0) return null;
  return peg[peg.length - 1];
}

// Recompute true wall-clock elapsed / remaining time
export function syncHanoiClock(state, now = Date.now()) {
  if (!state.started || state.won || state.timedOut) {
    return {
      timeLeft: state.timeLeft,
      remainingMs: state.remainingMs,
      elapsedMs: state.elapsedMs,
      timedOut: state.timedOut,
    };
  }

  // Untimed practice mode: never times out, only records positive elapsed time
  if (!state.timed) {
    state.elapsedMs = state.startedAt !== null ? Math.max(0, now - state.startedAt) : 0;
    return {
      timeLeft: null,
      remainingMs: null,
      elapsedMs: state.elapsedMs,
      timedOut: false,
    };
  }

  if (state.deadlineAt === null) {
    return {
      timeLeft: state.timeLeft,
      remainingMs: state.remainingMs,
      elapsedMs: state.elapsedMs,
      timedOut: state.timedOut,
    };
  }

  const limitMs = state.timeLimit * 1000;
  const remainingMs = Math.max(0, state.deadlineAt - now);
  state.remainingMs = remainingMs;
  state.timeLeft = Math.ceil(remainingMs / 1000);
  state.elapsedMs = Math.min(limitMs, Math.max(0, now - state.startedAt));
  if (remainingMs <= 0) {
    state.timedOut = true;
    state.timeLeft = 0;
  }
  return {
    timeLeft: state.timeLeft,
    remainingMs: state.remainingMs,
    elapsedMs: state.elapsedMs,
    timedOut: state.timedOut,
  };
}

export function canMoveDisc(state, fromPeg, toPeg, now = Date.now()) {
  syncHanoiClock(state, now);
  if (state.won || state.timedOut) {
    return { ok: false, reason: state.timedOut ? '倒计时已结束，请重新挑战！' : '本局已结束，请点击重新挑战。' };
  }
  if (!Number.isInteger(fromPeg) || !Number.isInteger(toPeg) || fromPeg < 0 || fromPeg > 2 || toPeg < 0 || toPeg > 2) {
    return { ok: false, reason: '柱子编号无效。' };
  }
  if (fromPeg === toPeg) {
    return { ok: false, reason: '放回原柱子。', samePeg: true };
  }
  const disc = getTopDisc(state, fromPeg);
  if (disc === null) {
    return { ok: false, reason: `${PEG_NAMES[fromPeg]}上没有圆盘哦！` };
  }
  const destTop = getTopDisc(state, toPeg);
  if (destTop !== null && disc > destTop) {
    return { ok: false, reason: '规则提醒：只能小盘压大盘，不能把大圆盘放到小圆盘上面哦！', ruleViolation: true };
  }
  return { ok: true, disc };
}

export function moveDisc(state, fromPeg, toPeg, now = Date.now()) {
  const check = canMoveDisc(state, fromPeg, toPeg, now);
  if (!check.ok) return check;

  if (!state.started) {
    state.started = true;
    state.startedAt = now;
    if (state.timed) {
      const limitMs = state.timeLimit * 1000;
      state.deadlineAt = now + limitMs;
      state.remainingMs = limitMs;
      state.timeLeft = state.timeLimit;
    }
  }

  const disc = state.pegs[fromPeg].pop();
  state.pegs[toPeg].push(disc);
  state.moves += 1;
  state.history.push({ from: fromPeg, to: toPeg, disc });

  if (state.pegs[2].length === state.discCount) {
    state.won = true;
    if (state.timed) {
      const limitMs = state.timeLimit * 1000;
      state.elapsedMs = Math.min(limitMs, Math.max(0, now - state.startedAt));
      state.remainingMs = Math.max(0, state.deadlineAt - now);
      state.timeLeft = Math.ceil(state.remainingMs / 1000);
    } else {
      state.elapsedMs = Math.max(0, now - state.startedAt);
    }
  }

  return {
    ok: true,
    disc,
    moves: state.moves,
    won: state.won,
    elapsedSec: Number((state.elapsedMs / 1000).toFixed(1)),
  };
}

export function undoHanoiMove(state, now = Date.now()) {
  syncHanoiClock(state, now);
  if (state.won || state.timedOut || state.history.length === 0) {
    return false;
  }
  const last = state.history.pop();
  const popped = state.pegs[last.to].pop();
  state.pegs[last.from].push(popped);
  state.moves = Math.max(0, state.moves - 1);
  return true;
}

export function tickHanoiTimer(state, deltaSeconds = 1) {
  if (!state.started || state.won || state.timedOut) {
    return { timeLeft: state.timeLeft, timedOut: state.timedOut };
  }
  const deltaMs = Math.max(0, deltaSeconds * 1000);
  if (!state.timed) {
    state.elapsedMs += deltaMs;
    return { timeLeft: null, timedOut: false };
  }
  if (state.deadlineAt !== null) {
    state.deadlineAt -= deltaMs;
    state.startedAt -= deltaMs;
  }
  state.remainingMs = Math.max(0, state.remainingMs - deltaMs);
  state.timeLeft = Math.ceil(state.remainingMs / 1000);
  if (state.remainingMs <= 0) {
    state.timedOut = true;
    state.timeLeft = 0;
  }
  return { timeLeft: state.timeLeft, timedOut: state.timedOut };
}

// Compute the mathematically shortest next move from ANY legal Tower of Hanoi state to targetPeg (default 2 = C柱)
export function getOptimalNextMove(state, targetPeg = 2) {
  const discPeg = new Map();
  for (let p = 0; p < 3; p++) {
    for (const d of state.pegs[p]) {
      discPeg.set(d, p);
    }
  }

  function solveFor(discSize, goal) {
    if (discSize < 1) return null;
    const current = discPeg.get(discSize);
    if (current === undefined) return null;
    if (current === goal) {
      return solveFor(discSize - 1, goal);
    }
    const aux = 3 - current - goal;
    const subMove = solveFor(discSize - 1, aux);
    if (subMove) return subMove;
    return { from: current, to: goal, disc: discSize };
  }

  return solveFor(state.discCount, targetPeg);
}

// Generate the complete optimal move sequence from any legal state (or fresh level state) to targetPeg
export function getOptimalSolutionSteps(stateOrDiscCount, targetPeg = 2) {
  const sim =
    typeof stateOrDiscCount === 'number'
      ? createHanoiState(stateOrDiscCount)
      : {
          discCount: stateOrDiscCount.discCount,
          pegs: stateOrDiscCount.pegs.map((peg) => [...peg]),
        };

  const maxSteps = (1 << sim.discCount) + 4;
  const steps = [];

  for (let i = 0; i < maxSteps; i++) {
    if (sim.pegs[targetPeg].length === sim.discCount) break;
    const move = getOptimalNextMove(sim, targetPeg);
    if (!move) break;
    const popped = sim.pegs[move.from].pop();
    sim.pegs[move.to].push(popped);
    steps.push({
      step: steps.length + 1,
      disc: move.disc,
      from: move.from,
      to: move.to,
      fromName: PEG_NAMES[move.from],
      toName: PEG_NAMES[move.to],
      label: `第 ${steps.length + 1} 步：${move.disc}号盘 ${PEG_NAMES[move.from]} → ${PEG_NAMES[move.to]}`,
    });
  }

  return steps;
}
