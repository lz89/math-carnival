// The fruit size stays the same throughout a batch, including retry orders.
export const ORDER_TYPES = ['share', 'combine', 'missing'];
export const MAX_ANSWER = 20;

function choose(items, rng) {
  return items[Math.floor(rng() * items.length)];
}

export function orderAnswer(order, weight) {
  return order.melons * weight + order.extras - order.packed;
}

function drawOrder(type, weight, rng, previousAnswer) {
  const candidates = [];
  for (const melons of (type === 'share' ? [1, 2] : [1, 2, 3])) {
    if (type === 'share') {
      candidates.push({ type, melons, extras: 0, packed: 0, clueMelons: melons * 2 });
    } else if (type === 'combine') {
      for (const extras of [1, 2, 3]) candidates.push({ type, melons, extras, packed: 0, clueMelons: 1 });
    } else if (melons >= 2) {
      for (let packed = 2; packed < melons * weight; packed++) {
        candidates.push({ type, melons, extras: 0, packed, clueMelons: 1 });
      }
    }
  }
  return choose(candidates.filter(order => orderAnswer(order, weight) !== previousAnswer), rng);
}

export function createBalanceGame(rng = Math.random) {
  const weight = choose([2, 3, 4], rng);
  return {
    weight, fruit: choose(['苹果', '橙子'], rng), index: 0,
    order: drawOrder(ORDER_TYPES[0], weight, rng), phase: 'thinking', answer: null,
    firstTry: 0, retried: false,
  };
}

export function weighAnswer(state, answer) {
  if (state.phase !== 'thinking' || !Number.isInteger(answer) || answer < 0 || answer > MAX_ANSWER) return false;
  state.answer = answer;
  if (answer === orderAnswer(state.order, state.weight)) {
    state.phase = 'correct';
    if (!state.retried) state.firstTry++;
  } else {
    state.phase = 'review';
    state.retried = true;
  }
  return true;
}

export function advanceBalance(state, rng = Math.random) {
  if (state.phase !== 'correct' && state.phase !== 'review') return false;
  const retry = state.phase === 'review';
  if (!retry && state.index === ORDER_TYPES.length - 1) {
    state.phase = 'complete';
    return true;
  }
  const oldAnswer = orderAnswer(state.order, state.weight);
  if (!retry) {
    state.index++;
    state.retried = false;
  }
  state.order = drawOrder(ORDER_TYPES[state.index], state.weight, rng, retry ? oldAnswer : null);
  state.phase = 'thinking';
  state.answer = null;
  return true;
}
