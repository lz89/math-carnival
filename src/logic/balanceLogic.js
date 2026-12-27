// Weight is measured in units of the small fruit. One batch keeps the same ratio.
export const PAN_CAPACITY = 10;

export function createBalanceGame(rng = Math.random) {
  const unitWeight = 2 + Math.floor(rng() * 3);
  return {
    smallFruit: rng() < 0.5 ? '苹果' : '橙子',
    unitWeight,
    orders: [
      { melons: 1, extras: 0, start: 0 },
      { melons: 2, extras: 0, start: 0 },
      { melons: 1, extras: 1, start: unitWeight + 3 },
    ],
    index: 0,
    count: 0,
    completed: false,
  };
}

export function weightDifference(state) {
  const order = state.orders[state.index];
  return state.count - (order.melons * state.unitWeight + order.extras);
}

export function moveFruit(state, amount) {
  if (state.completed || (amount !== 1 && amount !== -1)) return false;
  const next = state.count + amount;
  if (next < 0 || next > PAN_CAPACITY) return false;
  state.count = next;
  return true;
}

export function deliverOrder(state) {
  if (state.completed || weightDifference(state) !== 0) return false;
  if (state.index + 1 === state.orders.length) {
    state.completed = true;
  } else {
    state.index += 1;
    state.count = state.orders[state.index].start;
  }
  return true;
}
