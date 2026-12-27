// A bridge always shows enough repetitions to recover the missing or damaged tiles.
const patterns = [
  ['AB', 'AAB', 'ABA', 'ABB', 'ABC', 'AABB'],
  ['AAB', 'ABA', 'ABB', 'ABC', 'AABC', 'ABAC', 'ABBC', 'ABCA', 'ABCC', 'AABB'],
  ['AAAB', 'AABA', 'ABAA', 'ABBB', 'ABBA', 'AABB', 'AABC', 'ABAC', 'ABBC', 'ABCA', 'ABCB', 'ABCC', 'ABCD'],
];
export const BRICKS = ['sun', 'leaf', 'drop', 'flower', 'star', 'moon', 'fish', 'heart', 'cloud', 'carrot', 'kite', 'shell'];

function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createBrickRound(level, rng = Math.random, history = []) {
  const recent = history.filter(round => round.level === level).slice(-4);
  const last = history.at(-1);
  const usedPatterns = new Set([...recent.map(round => round.pattern), last?.pattern]);
  const available = patterns[level].filter(pattern => !usedPatterns.has(pattern));
  const pattern = available[Math.floor(rng() * available.length)];
  // Twelve motifs leave at least four fresh choices after excluding two racks.
  const usedBricks = new Set([...(last?.choices ?? []), ...(recent.at(-1)?.choices ?? [])]);
  const palette = shuffle(BRICKS.filter(id => !usedBricks.has(id)), rng).slice(0, 4);
  const unit = Array.from(pattern, letter => palette['ABCD'.indexOf(letter)]);
  const period = unit.length;
  const size = level === 0 ? period * 2 + 2 : period * 3;
  const answer = Array.from({ length: size }, (_, i) => unit[i % period]);
  const given = [...answer];
  if (level === 0) {
    const gaps = [[0, 1], [size - 2, size - 1], [0, size - 1]];
    for (const position of gaps[Math.floor(rng() * gaps.length)]) given[position] = null;
  } else if (level === 1) {
    const positions = shuffle(Array.from({ length: period }, (_, i) => period + i), rng);
    given[positions[0]] = given[positions[1]] = null;
  } else {
    const position = Math.floor(rng() * size);
    const others = [...new Set(unit)].filter(id => id !== given[position]);
    given[position] = others[Math.floor(rng() * others.length)];
  }
  return {
    level, pattern, unit, given, answer, board: [...given], choices: shuffle(palette, rng),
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

export function resetBrickRepair(state) {
  if (state.level !== 2 || state.complete) return false;
  state.board = [...state.given];
  state.repair = null;
  state.selected = null;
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
