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
    id: 'fish', category: '动物', scene: 'reef', motion: 'swim', name: '小金鱼', action: '小金鱼摇着尾巴游起来啦！',
    tiles: [
      tile('鱼尾', '26,42 61,68 26,94', '#e98d48', 'tail'),
      tile('上半身', '61,68 105,34 140,68', '#ffbd55'),
      tile('下半身', '61,68 140,68 105,99', '#f28a4e'),
      tile('鱼头', '105,34 146,40 171,68 140,68', '#f9a446'),
      tile('下巴', '140,68 171,68 147,90 105,99', '#ffc774'),
    ],
  },
  {
    id: 'butterfly', category: '动物', scene: 'meadow', motion: 'hover', name: '花蝴蝶', action: '花蝴蝶扇扇翅膀，飞去找花了！',
    tiles: [
      tile('左上翅', '30,28 57,22 95,60 95,76 47,66', '#ad85cf', 'wing-left'),
      tile('左下翅', '47,66 95,76 65,108 43,97', '#f2a45b', 'wing-left'),
      tile('身体', '95,60 100,45 105,60 105,79 100,98 95,79', '#62608a'),
      tile('右上翅', '170,28 143,22 105,60 105,76 153,66', '#cf8fb8', 'wing-right'),
      tile('右下翅', '153,66 105,76 135,108 157,97', '#f8bb69', 'wing-right'),
    ],
  },
  {
    id: 'turtle', category: '动物', scene: 'meadow', motion: 'crawl', name: '小乌龟', action: '小乌龟伸伸腿，慢慢向前走！',
    tiles: [
      tile('背甲左', '40,77 57,45 83,33 75,77', '#88b87a'),
      tile('背甲中', '83,33 111,34 136,77 75,77', '#58a684'),
      tile('背甲右', '111,34 139,51 149,77 136,77', '#a2c878'),
      tile('脑袋', '143,61 158,49 175,53 178,66 149,77', '#b9ce80'),
      tile('后脚', '55,77 75,77 65,95 48,95', '#78985d', 'foot-back'),
      tile('前脚', '117,77 136,77 146,93 128,96', '#87a967', 'foot-front'),
    ],
  },
  {
    id: 'rabbit', name: '小野兔', category: '动物', scene: 'meadow', motion: 'hop', action: '小野兔蹬起后腿，跳过草地！',
    tiles: [
      tile('尾巴', '26,76 40,61 52,80 39,90', '#f3d9bd'),
      tile('后腿', '40,81 60,47 86,73 79,96 44,102', '#b97d56'),
      tile('身子', '60,47 105,48 123,70 86,73', '#d5a374'),
      tile('前腿', '86,73 123,70 148,91 136,94', '#c69062'),
      tile('兔头', '105,48 128,37 150,43 159,58 123,70', '#ddb388'),
      tile('长耳朵', '128,37 103,17 98,8 112,9 141,40', '#cc9679'),
    ],
  },
  {
    id: 'dolphin', name: '海豚', category: '动物', scene: 'sea', motion: 'leap', action: '海豚跃出海面，又钻进浪花里！',
    tiles: [
      tile('尾鳍', '21,91 51,84 59,111 43,100', '#799bad'),
      tile('尾柄', '51,84 71,60 88,65 59,100', '#6894ac'),
      tile('背部', '71,60 92,42 127,35 141,50 88,65', '#6595b0'),
      tile('背鳍', '92,42 86,25 112,38', '#50778d'),
      tile('头和吻部', '127,35 149,39 159,49 177,51 174,58 141,56 141,50', '#8ab3c4'),
      tile('胸鳍', '88,65 117,57 105,80 94,86', '#79a1b5'),
    ],
  },
  {
    id: 'ladybird', name: '七星瓢虫', category: '动物', scene: 'meadow', motion: 'crawl', action: '七星瓢虫正沿着草地向前爬。',
    tiles: [
      tile('左边翅鞘', '42,80 46,56 72,34 94,29 103,78', '#e76452'),
      tile('右边翅鞘', '94,29 121,36 144,56 148,73 103,78', '#c44c44'),
      tile('腹部', '42,80 103,78 148,73 136,89 65,95', '#52495a'),
      tile('脑袋', '144,56 161,57 172,72 162,81 148,73', '#535569'),
      tile('后腿', '61,94 77,94 56,106 47,105', '#745e5b'),
      tile('前腿', '119,91 132,90 148,100 145,104', '#705951'),
    ],
  },
  {
    id: 'duck', name: '绿头鸭', category: '动物', scene: 'lake', motion: 'paddle', action: '绿头鸭划着水，在湖上留下一道波纹。',
    tiles: [
      tile('鸭尾', '31,60 60,68 58,84 43,78', '#6e827d'),
      tile('翅膀', '60,68 97,54 119,67 58,84', '#9e8d78'),
      tile('肚子', '58,84 119,67 142,70 127,93 77,95', '#cebba0'),
      tile('脖子', '119,67 126,44 144,46 142,70', '#966e55'),
      tile('绿脑袋', '123,44 121,35 132,24 148,24 157,39 144,46', '#52876d'),
      tile('鸭嘴', '157,37 173,43 157,48 145,46', '#ecb544'),
    ],
  },
  {
    id: 'bee', name: '小蜜蜂', category: '动物', scene: 'meadow', motion: 'hover', action: '小蜜蜂在花丛上飞来飞去。',
    tiles: [
      tile('尾端', '32,75 55,57 61,81 47,87', '#b97c35'),
      tile('金色腹节', '55,57 76,47 84,75 61,81', '#edb84b'),
      tile('深色腹节', '76,47 94,48 104,72 84,75', '#5d5248'),
      tile('胸部', '94,48 118,43 136,58 124,76 104,72', '#d29b49'),
      tile('蜂头', '118,43 139,39 155,50 153,63 136,58', '#85734d'),
      tile('前翅', '94,48 64,18 68,11 91,18 113,44', '#b3d8dd'),
    ],
  },
  {
    id: 'frog', name: '小青蛙', category: '动物', scene: 'pond', motion: 'hop', action: '小青蛙蹬腿一跳，跳到了池塘边！',
    tiles: [
      tile('后腿', '34,91 57,61 83,77 57,95', '#84ad54'),
      tile('脚掌', '34,91 57,95 75,105 37,104', '#a0bd64'),
      tile('脊背', '57,61 112,44 126,62 83,77', '#7da144'),
      tile('肚子', '83,77 126,62 147,73 104,89', '#c3c577'),
      tile('前腿', '104,89 121,82 144,98 156,100 135,104', '#86a358'),
      tile('蛙头', '112,44 128,33 145,32 164,49 160,63 147,73 126,62', '#92b859'),
    ],
  },
  {
    id: 'boat', category: '物品', scene: 'sea', motion: 'sail', name: '小帆船', action: '风来啦，小帆船踏着浪花出发了！',
    tiles: [
      tile('大船帆', '97,18 97,85 46,85', '#f7b84e'),
      tile('小船帆', '103,35 149,85 103,85', '#ed8165'),
      tile('船头', '29,90 78,90 78,112 50,112', '#46a899'),
      tile('船身', '78,90 129,90 129,112 78,112', '#4782aa'),
      tile('船尾', '129,90 169,90 149,112 129,112', '#64b9b0'),
    ],
  },
  {
    id: 'rocket', category: '物品', scene: 'space', motion: 'launch', name: '小火箭', action: '点火！小火箭向星星飞去！',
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
    id: 'balloon', name: '热气球', category: '物品', scene: 'sky', motion: 'float', action: '热气球带着吊篮，随风升上天空。',
    tiles: [
      tile('左侧气囊', '58,42 69,23 86,16 81,48 91,82 72,62', '#e68a62'),
      tile('中间气囊', '86,16 112,16 119,49 108,82 91,82 81,48', '#eebb55'),
      tile('右侧气囊', '112,16 133,24 144,43 130,65 108,82 119,49', '#92a5ca'),
      tile('吊索', '91,82 108,82 106,96 94,96', '#b69773'),
      tile('吊篮', '89,96 112,96 109,111 92,111', '#a47a54'),
    ],
  },
  {
    id: 'train', name: '蒸汽火车', category: '物品', scene: 'rail', motion: 'ride', action: '蒸汽火车沿着铁轨开过山脚。',
    tiles: [
      tile('驾驶室', '28,43 70,43 70,84 28,84', '#a2664f'),
      tile('锅炉', '70,56 137,56 147,69 142,84 70,84', '#657880'),
      tile('烟囱', '117,56 117,42 111,31 137,31 131,41 131,56', '#576375'),
      tile('底架', '26,84 142,84 162,93 27,93', '#b47454'),
      tile('后轮', '39,93 65,93 69,100 61,108 44,108 36,101', '#a9584e'),
      tile('前轮', '110,93 136,93 140,100 132,108 115,108 107,101', '#bc6953'),
    ],
  },
  {
    id: 'bus', name: '城市巴士', category: '物品', scene: 'road', motion: 'ride', action: '红巴士沿着公路驶向下一站。',
    tiles: [
      tile('车尾', '28,50 37,37 57,37 57,86 28,86', '#dc7257'),
      tile('侧窗', '57,37 126,37 126,63 57,63', '#97c5cd'),
      tile('侧板', '57,63 126,63 126,86 57,86', '#e87b5b'),
      tile('车头', '126,37 149,38 164,59 164,86 126,86', '#d86650'),
      tile('后轮', '42,86 62,86 68,94 62,102 43,102 36,94', '#64657a'),
      tile('前轮', '127,86 147,86 153,94 147,102 128,102 121,94', '#585d6a'),
    ],
  },
  {
    id: 'plane', name: '螺旋桨飞机', category: '物品', scene: 'sky', motion: 'glide', action: '小飞机迎着风，掠过了云朵。',
    tiles: [
      tile('尾翼', '30,43 42,40 63,62 44,64', '#e6a942'),
      tile('尾身', '29,62 77,60 92,73 48,74', '#ebbd57'),
      tile('座舱', '77,60 93,43 119,43 135,59', '#8db8c4'),
      tile('机头', '77,60 135,59 158,65 149,75 92,73', '#f2c465'),
      tile('机翼', '92,73 119,74 85,95 59,96', '#d59a38'),
      tile('螺旋桨', '158,65 154,43 160,38 165,82 160,91', '#758390'),
    ],
  },
  {
    id: 'motorboat', name: '快艇', category: '物品', scene: 'sea', motion: 'cruise', action: '快艇劈开波浪，向前驶去！',
    tiles: [
      tile('船舱', '55,66 72,44 98,44 100,66', '#a6c8ca'),
      tile('前窗', '98,44 117,45 138,65 100,66', '#78a6b4'),
      tile('后甲板', '29,66 100,66 100,78 27,78', '#ece0c8'),
      tile('前甲板', '100,66 173,61 158,78 100,78', '#d0d4d1'),
      tile('艇身', '27,78 158,78 140,94 42,96', '#cb6b59'),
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
