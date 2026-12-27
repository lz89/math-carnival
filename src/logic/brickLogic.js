// A bridge always shows enough repetitions to recover the missing or damaged tiles.
const patterns = [
  [[0, 1], [0, 0, 1], [0, 1, 2]],
  [[0, 1, 1], [0, 1, 2], [0, 0, 1, 2], [0, 1, 0, 2]],
  [[0, 1, 0, 2], [0, 1, 2, 1], [0, 0, 1, 1], [0, 1, 2, 3]],
];
export const BRICKS = ['sun', 'leaf', 'drop', 'flower', 'star'];

function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createBrickRound(level, rng = Math.random) {
  const palette = shuffle(BRICKS, rng).slice(0, 4);
  const template = patterns[level][Math.floor(rng() * patterns[level].length)];
  const unit = template.map(i => palette[i]);
  const period = unit.length;
  const size = level === 0 ? period * 2 + 2 : period * 3;
  const answer = Array.from({ length: size }, (_, i) => unit[i % period]);
  const given = [...answer];
  if (level === 0) {
    given[size - 2] = given[size - 1] = null;
  } else if (level === 1) {
    const positions = shuffle(Array.from({ length: period }, (_, i) => period + i), rng);
    given[positions[0]] = given[positions[1]] = null;
  } else {
    const position = Math.floor(rng() * size);
    const others = [...new Set(unit)].filter(id => id !== given[position]);
    given[position] = others[Math.floor(rng() * others.length)];
  }
  return {
    level, unit, given, answer, board: [...given], choices: shuffle(palette, rng),
    selected: level === 2 ? null : given.indexOf(null), repair: null, complete: false,
  };
}

export function selectBrick(state, position) {
  if (state.complete || !Number.isInteger(position) || position < 0 || position >= state.given.length) return false;
  if (state.level !== 2 && state.given[position] !== null) return false;
  state.selected = position;
  return true;
}

export function layBrick(state, id) {
  const at = state.selected;
  if (state.complete || at === null || !state.choices.includes(id)) return false;
  if (state.level === 2) {
    if (state.repair !== null) state.board[state.repair] = state.given[state.repair];
    state.repair = id === state.given[at] ? null : at;
  }
  state.board[at] = id;
  const next = state.board.indexOf(null);
  if (next >= 0) state.selected = next;
  return true;
}

export function readyToCheck(state) {
  return !state.complete && (state.level === 2 ? state.repair !== null : !state.board.includes(null));
}

export function checkBridge(state) {
  if (!readyToCheck(state)) return false;
  state.complete = state.board.every((id, i) => id === state.answer[i]);
  return state.complete;
}
