// Each polygon is both a cut-out in the board and a movable tile.
// Its key ignores location and vertex order, so identical tiles can swap places.
function tile(name, points, color, part = '') {
  const vertices = points.split(' ').map(point => point.split(',').map(Number));
  const xs = vertices.map(([x]) => x);
  const ys = vertices.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const local = vertices.map(([px, py]) => [px - x, py - y].join(','));
  return {
    name, points, color, part, key: [...local].sort().join(' '),
    local: local.join(' '), width: Math.max(...xs) - x, height: Math.max(...ys) - y,
  };
}

export const MOSAICS = [
  {
    id: 'fish', name: '小金鱼', action: '小金鱼摇着尾巴游起来啦！',
    tiles: [
      tile('鱼尾', '26,42 61,68 26,94', '#e98d48', 'tail'),
      tile('上半身', '61,68 105,34 140,68', '#ffbd55'),
      tile('下半身', '61,68 140,68 105,99', '#f28a4e'),
      tile('鱼头', '105,34 146,40 171,68 140,68', '#f9a446'),
      tile('下巴', '140,68 171,68 147,90 105,99', '#ffc774'),
    ],
  },
  {
    id: 'boat', name: '小帆船', action: '风来啦，小帆船踏着浪花出发了！',
    tiles: [
      tile('大船帆', '97,18 97,85 46,85', '#f7b84e'),
      tile('小船帆', '103,35 149,85 103,85', '#ed8165'),
      tile('船头', '29,90 78,90 78,112 50,112', '#46a899'),
      tile('船身', '78,90 129,90 129,112 78,112', '#4782aa'),
      tile('船尾', '129,90 169,90 149,112 129,112', '#64b9b0'),
    ],
  },
  {
    id: 'butterfly', name: '花蝴蝶', action: '花蝴蝶扇扇翅膀，飞去找花了！',
    tiles: [
      tile('左上翅', '30,28 57,22 95,60 95,76 47,66', '#ad85cf', 'wing-left'),
      tile('左下翅', '47,66 95,76 65,108 43,97', '#f2a45b', 'wing-left'),
      tile('身体', '95,60 100,45 105,60 105,79 100,98 95,79', '#62608a'),
      tile('右上翅', '170,28 143,22 105,60 105,76 153,66', '#cf8fb8', 'wing-right'),
      tile('右下翅', '153,66 105,76 135,108 157,97', '#f8bb69', 'wing-right'),
    ],
  },
  {
    id: 'rocket', name: '小火箭', action: '点火！小火箭向星星飞去！',
    tiles: [
      tile('尖顶', '100,12 119,40 81,40', '#ed806d'),
      tile('上舱', '81,40 119,40 119,65 81,65', '#8ccbd1'),
      tile('下舱', '81,65 119,65 119,90 81,90', '#57a7b6'),
      tile('左翼', '81,61 81,90 60,102 64,79', '#e99763'),
      tile('右翼', '119,61 136,79 140,102 119,90', '#eeab6a'),
      tile('喷口', '85,90 115,90 111,101 89,101', '#626584'),
    ],
  },
  {
    id: 'turtle', name: '小乌龟', action: '小乌龟伸伸腿，慢慢向前走！',
    tiles: [
      tile('背甲左', '40,77 57,45 83,33 75,77', '#88b87a'),
      tile('背甲中', '83,33 111,34 136,77 75,77', '#58a684'),
      tile('背甲右', '111,34 139,51 149,77 136,77', '#a2c878'),
      tile('脑袋', '143,61 158,49 175,53 178,66 149,77', '#b9ce80'),
      tile('后脚', '55,77 75,77 65,95 48,95', '#78985d', 'foot-back'),
      tile('前脚', '117,77 136,77 146,93 128,96', '#87a967', 'foot-front'),
    ],
  },
];

export function createMosaicState(puzzle, rng = Math.random) {
  const order = puzzle.tiles.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { puzzle, order, placed: Array(order.length).fill(null), completed: false };
}

export function placeMosaicTile(state, piece, slot) {
  const { tiles } = state.puzzle;
  if (!Number.isInteger(piece) || !Number.isInteger(slot) || !tiles[piece] || !tiles[slot] ||
      state.completed || state.placed[slot] !== null || state.placed.includes(piece) ||
      tiles[piece].key !== tiles[slot].key) return false;
  state.placed[slot] = piece;
  state.completed = state.placed.every(value => value !== null);
  return true;
}
