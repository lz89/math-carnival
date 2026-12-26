// Pure logic for Game 4: 口算大闯关 (Mental Arithmetic Challenge)
// Poster rule: 抽取三张口算题卡，快速口答，全部答对即过关。

export const MATH_CARD_COUNT = 3;

function buildCandidatePool(mode, op) {
  const maxVal = mode === 'within20' ? 20 : 10;
  const pool = [];
  if (op === '+') {
    for (let a = 1; a <= maxVal - 1; a++) {
      for (let b = 1; b <= maxVal - a; b++) {
        pool.push({
          a,
          b,
          op: '+',
          expression: `${a} + ${b} = ?`,
          answer: a + b,
          userAnswer: null,
          isCorrect: null,
        });
      }
    }
  } else {
    for (let a = 2; a <= maxVal; a++) {
      for (let b = 1; b <= a - 1; b++) {
        pool.push({
          a,
          b,
          op: '-',
          expression: `${a} - ${b} = ?`,
          answer: a - b,
          userAnswer: null,
          isCorrect: null,
        });
      }
    }
  }
  return pool;
}

function drawFromPoolWithoutReplacement(pool, rng) {
  const idx = Math.floor(rng() * pool.length);
  const clamped = Math.max(0, Math.min(pool.length - 1, idx));
  return pool.splice(clamped, 1)[0];
}

// Guaranteed finite-pool sampling without replacement: ALWAYS produces exact `count` distinct cards (P2-04)
export function generateMathCards(mode = 'within10', count = MATH_CARD_COUNT, rng = Math.random) {
  const addPool = buildCandidatePool(mode, '+');
  const subPool = buildCandidatePool(mode, '-');

  const ops =
    count >= 3
      ? ['+', '-', rng() < 0.5 ? '+' : '-']
      : Array.from({ length: count }, () => (rng() < 0.5 ? '+' : '-'));

  for (let i = ops.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ops[i], ops[j]] = [ops[j], ops[i]];
  }

  const cards = [];
  for (let i = 0; i < count; i++) {
    const preferred = ops[i] === '+' ? addPool : subPool;
    const fallback = ops[i] === '+' ? subPool : addPool;
    const source = preferred.length > 0 ? preferred : fallback;
    if (source.length === 0) break;
    cards.push(drawFromPoolWithoutReplacement(source, rng));
  }

  return cards;
}

export function createMathState(mode = 'within10') {
  return {
    mode,
    phase: 'ready', // 'ready' | 'playing' | 'finished'
    cards: [],
    activeIndex: 0,
    inputBuffer: '',
    correctCount: 0,
    passed: false,
    startedAt: null,
    elapsedMs: 0,
  };
}

export function drawMathRound(state, rng = Math.random, now = Date.now()) {
  state.cards = generateMathCards(state.mode, MATH_CARD_COUNT, rng);
  state.phase = 'playing';
  state.activeIndex = 0;
  state.inputBuffer = '';
  state.correctCount = 0;
  state.passed = false;
  state.startedAt = now;
  state.elapsedMs = 0;
  return state.cards;
}

export function submitMathAnswer(state, rawAnswer, now = Date.now()) {
  if (state.phase !== 'playing') {
    return { ok: false, message: '请先抽取三张口算题卡！' };
  }
  const num = Number(rawAnswer);
  if (rawAnswer === '' || rawAnswer === null || rawAnswer === undefined || !Number.isInteger(num)) {
    return { ok: false, message: '请输入一个整数答案哦！' };
  }

  const card = state.cards[state.activeIndex];
  if (!card) return { ok: false, message: '题目索引无效。' };

  card.userAnswer = num;
  card.isCorrect = num === card.answer;
  if (card.isCorrect) {
    state.correctCount += 1;
  }

  state.inputBuffer = '';
  const answeredIndex = state.activeIndex;
  const isLast = state.activeIndex >= state.cards.length - 1;

  if (isLast) {
    state.phase = 'finished';
    state.elapsedMs = state.startedAt ? Math.max(100, now - state.startedAt) : 0;
    // Strictly require exact MATH_CARD_COUNT cards all answered correctly
    state.passed = state.cards.length === MATH_CARD_COUNT && state.correctCount === MATH_CARD_COUNT;
  } else {
    state.activeIndex += 1;
  }

  return {
    ok: true,
    answeredIndex,
    card,
    isCorrect: card.isCorrect,
    finished: isLast,
    passed: state.passed,
    correctCount: state.correctCount,
    elapsedSec: Number((state.elapsedMs / 1000).toFixed(1)),
  };
}
