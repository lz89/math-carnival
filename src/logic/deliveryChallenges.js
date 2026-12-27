import { DIRECTIONS, runDelivery } from './deliveryLogic.js?v=1.12.0';

export const challengeNames = { ice: '冰面快递', repair: '修好错路线', box: '箭头收纳盒' };
const directions = Object.keys(DIRECTIONS);
const rotate = { up: 'right', right: 'down', down: 'left', left: 'up' };

// S is the depot, G the shop, ~ ice, and # a tree.
const iceMaps = [
  ['S~~.', '.#.G', '#..#', '.#..'],
  ['S~~.#', '~##~.', '~..~#', '.~..G', '.#.#.'],
  ['S~...', '~#.##', '..~~.', '.#.#~', '....G'],
];
const iceLimits = [2, 3, 4];

function streetMap(path) {
  let x = 0, y = 0;
  const points = [[x, y]];
  for (const id of path) {
    x += DIRECTIONS[id].dx;
    y += DIRECTIONS[id].dy;
    points.push([x, y]);
  }
  const size = Math.max(4, x + 1, y + 1);
  const rows = Array.from({ length: size }, () => Array(size).fill('#'));
  for (const [px, py] of points) rows[py][px] = '.';
  rows[0][0] = 'S';
  rows[y][x] = 'G';
  return rows;
}

export function createChallenge(mode, round = 0, rng = Math.random) {
  let rows, limit, slots, draft;
  const turns = mode === 'ice' && round === 0 ? 0 : Math.floor(rng() * 4);
  const turn = id => {
    for (let i = 0; i < turns; i++) id = rotate[id];
    return id;
  };
  if (mode === 'ice') {
    const layout = round === 0 ? 0 : 1 + (round - 1) % 2;
    rows = iceMaps[layout];
    limit = iceLimits[layout];
  } else if (mode === 'repair') {
    const paths = ['RRDRD', 'DRDRRD', 'RDDRRD', 'DRRDDR'];
    const path = Array.from(paths[Math.floor(rng() * paths.length)], ch => ch === 'R' ? 'right' : 'down');
    rows = streetMap(path);
    draft = path.map(turn);
    const index = Math.floor(rng() * draft.length);
    const wrong = directions.filter(id => id !== draft[index]);
    draft[index] = wrong[Math.floor(rng() * wrong.length)];
    limit = path.length;
  } else {
    const patterns = [['right','down'], ['down','right'], ['right','right','down'], ['right','down','down'], ['down','right']];
    const unit = patterns[round % patterns.length];
    const repeats = [2, 3, 2, 2, 4][round % patterns.length];
    const path = Array.from({ length: repeats }, () => unit).flat();
    slots = unit.length;
    rows = streetMap(path);
    limit = path.length;
  }
  const size = rows.length;
  const map = { size, limit, trees: [], pickup: null, secondPickup: null, start: null, goal: null };
  if (mode === 'ice') map.ice = [];
  rows.forEach((row, y) => Array.from(row).forEach((ch, x) => {
    let col = x, line = y;
    for (let i = 0; i < turns; i++) [col, line] = [size - 1 - line, col];
    const cell = line * size + col;
    if (ch === '#') map.trees.push(cell);
    if (ch === '~') map.ice.push(cell);
    if (ch === 'S') map.start = cell;
    if (ch === 'G') map.goal = cell;
  }));
  return { mode, map, draft, slots: slots ?? limit };
}

export function driveChallenge(puzzle, arrows, repeats = 1) {
  const { mode, map, draft, slots } = puzzle;
  if (!arrows.length || arrows.length > slots || !arrows.every(id => Object.hasOwn(DIRECTIONS, id))) return null;
  if (mode === 'repair' && (arrows.length !== draft.length || arrows.filter((id, i) => id !== draft[i]).length > 1)) return null;
  if (mode === 'box' && ![2, 3, 4].includes(repeats)) return null;
  const route = mode === 'box' ? Array.from({ length: repeats }, () => arrows).flat() : arrows;
  const run = runDelivery(map, route);
  return {
    result: run.result,
    steps: run.steps.map((frame, i) => {
      const index = frame.commandIndex ?? i;
      return { ...frame, slot: index % arrows.length, cycle: Math.floor(index / arrows.length) + 1 };
    }),
  };
}
