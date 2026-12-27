import { extraThemes } from './classifierThemes.js?v=1.1.1';

// Pure logic for Game 1: 火眼分类师 (Sharp-Eyed Classifier)
// 4 Progressive Difficulty Tiers inspired by elementary math classification pedagogy:
// Level 1 (入门): Single-attribute sorting (生活百宝箱 4类 / 动物大百科 双标准)
// Level 2 (进阶): 3-attribute blocks (颜色/形状/大小) & Math Expressions (运算/单双/大小)
// Level 3 (高手): Carroll Diagram 2×2 Dual-Dimension Matrix (图形双维度 / 数字单双×大小)
// Level 4 (王者): Venn Diagram 4-Region Intersection (图形交集 / 数字交集) & Guess My Rule (逆向猜标准破案)

export function shuffleArray(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateMathExpressionItems(rng) {
  // One card per result band, parity and operation, all within 20.
  const items = [];
  for (const [range, min, max] of [['low', 2, 5], ['mid', 6, 10], ['high', 11, 18]]) {
    for (const parity of ['odd', 'even']) {
      const first = min % 2 === Number(parity === 'odd') ? min : min + 1;
      const possibilities = Math.floor((max - first) / 2) + 1;
      for (const op of ['+', '-']) {
        const result = first + 2 * Math.floor(rng() * possibilities);
        const limit = op === '+' ? result - 1 : 20 - result;
        const b = 1 + Math.floor(rng() * limit);
        const a = op === '+' ? result - b : result + b;
        items.push({
          id: `eq_${a}${op}${b}`, name: `${a} ${op} ${b}`, badgeText: `${a}${op}${b}`,
          opType: op === '+' ? 'add' : 'sub', parity, range, result,
        });
      }
    }
  }
  return items;
}

function generateNumberQuadItems(threshold, rng) {
  // Balanced 3 items per quadrant: (gt/lte) x (even/odd) = 12 numbers in 1..30
  const buckets = {
    gt_even: [],
    gt_odd: [],
    lte_even: [],
    lte_odd: [],
  };
  for (let n = 1; n <= 30; n++) {
    const key = `${n > threshold ? 'gt' : 'lte'}_${n % 2 === 0 ? 'even' : 'odd'}`;
    buckets[key].push(n);
  }
  const items = [];
  for (const [quad, pool] of Object.entries(buckets)) {
    const chosen = shuffleArray(pool, rng).slice(0, 3);
    for (const n of chosen) {
      const isGt = n > threshold;
      const isEven = n % 2 === 0;
      const vennRegion =
        isGt && isEven
          ? 'both'
          : isGt && !isEven
            ? 'leftOnly'
            : !isGt && isEven
              ? 'rightOnly'
              : 'outside';
      items.push({
        id: `num_${n}`,
        name: `数字 ${n}`,
        badgeText: String(n),
        number: n,
        quad,
        vennRegion,
      });
    }
  }
  return shuffleArray(items, rng);
}

function generateAttributeBlocks(rng, count = 12) {
  const colors = [
    { id: 'red', name: '红', hex: '#ff6b6b' },
    { id: 'blue', name: '蓝', hex: '#4dabf7' },
    { id: 'yellow', name: '黄', hex: '#fcc419' },
  ];
  const shapes = [
    { id: 'circle', name: '圆' },
    { id: 'square', name: '方' },
    { id: 'triangle', name: '三角' },
  ];
  const sizes = [
    { id: 'big', name: '大' },
    { id: 'small', name: '小' },
  ];

  const all = [];
  for (const c of colors) {
    for (const s of shapes) {
      for (const z of sizes) {
        const isRed = c.id === 'red';
        const isBig = z.id === 'big';
        const isTriangle = s.id === 'triangle';
        all.push({
          id: `${c.id}_${s.id}_${z.id}`,
          name: `${z.name}${c.name}${s.name}`,
          color: c.id,
          colorHex: c.hex,
          shape: s.id,
          size: z.id,
          carrollKey: `${isBig ? 'big' : 'small'}_${isRed ? 'red' : 'notRed'}`,
          vennRegion:
            isRed && isTriangle
              ? 'both'
              : isRed && !isTriangle
                ? 'leftOnly'
                : !isRed && isTriangle
                  ? 'rightOnly'
                  : 'outside',
        });
      }
    }
  }

  // Ensure balanced coverage when sampling 12 out of 18
  const shuffled = shuffleArray(all, rng);
  if (count >= all.length) return shuffled;

  // Guarantee at least 2 items per Venn/Carroll region for rich puzzles
  const byRegion = { both: [], leftOnly: [], rightOnly: [], outside: [] };
  for (const it of shuffled) {
    byRegion[it.vennRegion].push(it);
  }
  const picked = [];
  const used = new Set();
  const take = (arr, n) => {
    let k = 0;
    for (const it of arr) {
      if (k >= n) break;
      if (!used.has(it.id)) {
        used.add(it.id);
        picked.push(it);
        k += 1;
      }
    }
  };
  take(byRegion.both, 2);
  take(byRegion.leftOnly, 3);
  take(byRegion.rightOnly, 3);
  take(byRegion.outside, 4);
  for (const it of shuffled) {
    if (picked.length >= count) break;
    if (!used.has(it.id)) {
      used.add(it.id);
      picked.push(it);
    }
  }
  return shuffleArray(picked, rng);
}

// ==================== Detective Cases for Level 4: Guess My Rule ====================
const DETECTIVE_CASES = [
  {
    id: 'det_parity',
    title: '神秘数字盒',
    prompt: '观察已经分好的两个盒子，推理出隐藏的分类标准！',
    boxes: [
      {
        id: 'even',
        label: 'A号秘密盒',
        color: '#e7f5ff',
        examples: [
          { id: 'ex_2', name: '2', badgeText: '2' },
          { id: 'ex_8', name: '8', badgeText: '8' },
          { id: 'ex_14', name: '14', badgeText: '14' },
        ],
      },
      {
        id: 'odd',
        label: 'B号秘密盒',
        color: '#fff4e6',
        examples: [
          { id: 'ex_3', name: '3', badgeText: '3' },
          { id: 'ex_9', name: '9', badgeText: '9' },
          { id: 'ex_17', name: '17', badgeText: '17' },
        ],
      },
    ],
    ruleChoices: [
      { id: 'parity', label: '按单双数分（A盒双数 / B盒单数）', valid: true },
      { id: 'size10', label: '按大于10和小于10分', valid: false, rejectReason: '看仔细哦！A盒里既有2也有14，不是按10来分的。' },
      { id: 'digits', label: '按一位数和两位数分', valid: false, rejectReason: 'A盒和B盒里都同时有一位数和两位数哦！' },
    ],
    verifyItems: [
      { id: 'v_12', name: '数字 12', badgeText: '12', targetBox: 'even' },
      { id: 'v_15', name: '数字 15', badgeText: '15', targetBox: 'odd' },
    ],
  },
  {
    id: 'det_sum',
    title: '算式密码箱',
    prompt: '先算出盒子里每个算式的得数，发现它们的共同秘密！',
    boxes: [
      {
        id: 'eq8',
        label: 'A号秘密盒',
        color: '#ebfbee',
        examples: [
          { id: 'ex_s1', name: '3+5', badgeText: '3+5' },
          { id: 'ex_s2', name: '10-2', badgeText: '10-2' },
          { id: 'ex_s3', name: '4+4', badgeText: '4+4' },
        ],
      },
      {
        id: 'eq6',
        label: 'B号秘密盒',
        color: '#f3f0ff',
        examples: [
          { id: 'ex_s4', name: '2+4', badgeText: '2+4' },
          { id: 'ex_s5', name: '9-3', badgeText: '9-3' },
          { id: 'ex_s6', name: '1+5', badgeText: '1+5' },
        ],
      },
    ],
    ruleChoices: [
      { id: 'sum', label: '按算式得数分（A盒得数8 / B盒得数6）', valid: true },
      { id: 'op', label: '按加法和减法分', valid: false, rejectReason: 'A盒和B盒里都既有加法也有减法哦！算一算它们的得数吧。' },
      { id: 'firstNum', label: '按第一个数字大小分', valid: false, rejectReason: 'A盒里有3也有10，规律藏在计算结果里哦！' },
    ],
    verifyItems: [
      { id: 'v_s1', name: '12 - 4', badgeText: '12-4', targetBox: 'eq8' },
      { id: 'v_s2', name: '3 + 3', badgeText: '3+3', targetBox: 'eq6' },
    ],
  },
  {
    id: 'det_shape_edge',
    title: '图形边线实验室',
    prompt: '仔细观察两组图形的边缘线条，找出隐藏分类规则！',
    boxes: [
      {
        id: 'straight',
        label: 'A号秘密盒',
        color: '#fff9db',
        examples: [
          { id: 'ex_g1', name: '红方', colorHex: '#ff6b6b', shape: 'square', size: 'big' },
          { id: 'ex_g2', name: '蓝三角', colorHex: '#4dabf7', shape: 'triangle', size: 'small' },
          { id: 'ex_g3', name: '黄方', colorHex: '#fcc419', shape: 'square', size: 'small' },
        ],
      },
      {
        id: 'curved',
        label: 'B号秘密盒',
        color: '#e7f5ff',
        examples: [
          { id: 'ex_g4', name: '红圆', colorHex: '#ff6b6b', shape: 'circle', size: 'small' },
          { id: 'ex_g5', name: '蓝圆', colorHex: '#4dabf7', shape: 'circle', size: 'big' },
          { id: 'ex_g6', name: '黄圆', colorHex: '#fcc419', shape: 'circle', size: 'big' },
        ],
      },
    ],
    ruleChoices: [
      { id: 'edge', label: '按边的曲直分（A盒直边图形 / B盒曲边圆形）', valid: true },
      { id: 'color', label: '按颜色分', valid: false, rejectReason: '两个盒子里红、蓝、黄三种颜色都有哦！' },
      { id: 'size', label: '按大小分', valid: false, rejectReason: '两个盒子里都有大号和小号图形，再看看它们的边线！' },
    ],
    verifyItems: [
      { id: 'v_g1', name: '大黄三角', colorHex: '#fcc419', shape: 'triangle', size: 'big', targetBox: 'straight' },
      { id: 'v_g2', name: '大红圆', colorHex: '#ff6b6b', shape: 'circle', size: 'big', targetBox: 'curved' },
    ],
  },
];

// ==================== Levels & Themes Catalog ====================
export const CLASSIFIER_LEVELS = [
  {
    level: 1,
    id: 'lv1',
    label: '⭐ 入门 · 单维分类',
    desc: '从生活物品、动物和乐器中找出分类标准',
    themes: ['daily', 'animals', 'home', 'music'],
  },
  {
    level: 2,
    id: 'lv2',
    label: '⭐⭐ 进阶 · 多维与算式',
    desc: '同一批物品按3种不同标准分类，或边口算边分类！',
    themes: ['shapes', 'mathEq', 'timetable'],
  },
  {
    level: 3,
    id: 'lv3',
    label: '⭐⭐⭐ 高手 · 双维矩阵',
    desc: '卡罗尔表（2×2矩阵）：同时按两个条件交叉定位！',
    themes: ['carrollShapes', 'carrollNumbers', 'numberCards'],
  },
  {
    level: 4,
    id: 'lv4',
    label: '⭐⭐⭐⭐ 王者 · 交集与破案',
    desc: '韦恩图交集（既…又…/圈外）与逆向猜神秘标准！',
    themes: ['vennShapes', 'vennNumbers', 'detective', 'clockVenn'],
  },
];

export const CLASSIFIER_THEMES = {
  ...extraThemes,
  daily: {
    id: 'daily',
    sampleField: 'usage',
    level: 1,
    kind: 'bins',
    name: '生活百宝箱（4类）',
    subtitle: '把 12 件物品按用途分进 4 个收纳箱',
    standards: [
      {
        id: 'byUsage',
        label: '按用途分（水果 / 文具 / 玩具 / 交通工具）',
        valid: true,
        field: 'usage',
        bins: [
          { id: 'fruit', label: '水果篮', emoji: '🧺', color: '#e7f5ff' },
          { id: 'stationery', label: '文具盒', emoji: '✏️', color: '#fff4e6' },
          { id: 'toy', label: '玩具箱', emoji: '🧸', color: '#ebfbee' },
          { id: 'vehicle', label: '车库区', emoji: '🚦', color: '#f3f0ff' },
        ],
      },
      {
        id: 'byTaste',
        label: '按甜咸味道分',
        valid: false,
        rejectReason: '铅笔、飞机和小熊可不能尝味道哦！想想它们各自的用途吧。',
      },
      {
        id: 'byLegs',
        label: '按腿的数量分',
        valid: false,
        rejectReason: '这些物品都不是小动物，没有腿哦！',
      },
    ],
    items: [
      { id: 'apple', name: '红苹果', emoji: '🍎', usage: 'fruit' },
      { id: 'banana', name: '黄香蕉', emoji: '🍌', usage: 'fruit' },
      { id: 'grape', name: '紫葡萄', emoji: '🍇', usage: 'fruit' },
      { id: 'pencil', name: '铅笔', emoji: '✏️', usage: 'stationery' },
      { id: 'ruler', name: '直尺', emoji: '📏', usage: 'stationery' },
      { id: 'book', name: '课本', emoji: '📘', usage: 'stationery' },
      { id: 'bear', name: '泰迪熊', emoji: '🧸', usage: 'toy' },
      { id: 'blocks', name: '积木', emoji: '🧱', usage: 'toy' },
      { id: 'ball', name: '足球', emoji: '⚽', usage: 'toy' },
      { id: 'car', name: '小汽车', emoji: '🚗', usage: 'vehicle' },
      { id: 'plane', name: '大飞机', emoji: '✈️', usage: 'vehicle' },
      { id: 'ship', name: '轮船', emoji: '🚢', usage: 'vehicle' },
      { id: 'train', name: '火车', emoji: '🚆', usage: 'vehicle' },
      { id: 'bus', name: '公交车', emoji: '🚌', usage: 'vehicle' },
      { id: 'yoyo', name: '悠悠球', emoji: '🪀', usage: 'toy' },
      { id: 'kite', name: '风筝', emoji: '🪁', usage: 'toy' },
      { id: 'paperclip', name: '回形针', emoji: '📎', usage: 'stationery' },
      { id: 'crayon', name: '蜡笔', emoji: '🖍️', usage: 'stationery' },
      { id: 'peach', name: '桃子', emoji: '🍑', usage: 'fruit' },
      { id: 'pear', name: '梨', emoji: '🍐', usage: 'fruit' },
    ],
  },

  animals: {
    id: 'animals',
    sampleField: 'legs',
    level: 1,
    kind: 'bins',
    name: '动物大百科（双标准）',
    subtitle: '12 种动物，既可以按生活环境分，也可以按腿的数量分！',
    standards: [
      {
        id: 'byHabitat',
        label: '按生活环境分（空中 / 陆地 / 水中）',
        valid: true,
        field: 'habitat',
        bins: [
          { id: 'sky', label: '空中飞翔', emoji: '☁️', color: '#e7f5ff' },
          { id: 'land', label: '陆地奔跑', emoji: '🌿', color: '#ebfbee' },
          { id: 'water', label: '水中畅游', emoji: '🌊', color: '#e3fafc' },
        ],
      },
      {
        id: 'byLegs',
        label: '按腿的数量分（0条 / 2条 / 4条 / 6条）',
        valid: true,
        field: 'legs',
        bins: [
          { id: '0', label: '0 条腿', emoji: '〰️', color: '#e7f5ff' },
          { id: '2', label: '2 条腿', emoji: '✌️', color: '#fff9db' },
          { id: '4', label: '4 条腿', emoji: '🐾', color: '#ebfbee' },
          { id: '6', label: '6 条腿（昆虫）', emoji: '🐞', color: '#fff0f6' },
        ],
      },
      {
        id: 'byPrice',
        label: '按文具价格分',
        valid: false,
        rejectReason: '小动物不是文具哦！仔细想想它们住在哪里，或者有几条腿。',
      },
    ],
    items: [
      { id: 'whale', name: '鲸鱼', emoji: '🐳', habitat: 'water', legs: '0' },
      { id: 'fish', name: '热带鱼', emoji: '🐠', habitat: 'water', legs: '0' },
      { id: 'snail', name: '蜗牛', emoji: '🐌', habitat: 'land', legs: '0' },
      { id: 'eagle', name: '老鹰', emoji: '🦅', habitat: 'sky', legs: '2' },
      { id: 'parrot', name: '鹦鹉', emoji: '🦜', habitat: 'sky', legs: '2' },
      { id: 'rooster', name: '公鸡', emoji: '🐓', habitat: 'land', legs: '2' },
      { id: 'lion', name: '狮子', emoji: '🦁', habitat: 'land', legs: '4' },
      { id: 'rabbit', name: '小兔', emoji: '🐰', habitat: 'land', legs: '4' },
      { id: 'turtle', name: '海龟', emoji: '🐢', habitat: 'water', legs: '4' },
      { id: 'butterfly', name: '蝴蝶', emoji: '🦋', habitat: 'sky', legs: '6' },
      { id: 'bee', name: '蜜蜂', emoji: '🐝', habitat: 'sky', legs: '6' },
      { id: 'ant', name: '蚂蚁', emoji: '🐜', habitat: 'land', legs: '6' },
      { id: 'mosquito', name: '蚊子', emoji: '🦟', habitat: 'sky', legs: '6' },
      { id: 'ladybug', name: '瓢虫', emoji: '🐞', habitat: 'land', legs: '6' },
      { id: 'elephant', name: '大象', emoji: '🐘', habitat: 'land', legs: '4' },
      { id: 'zebra', name: '斑马', emoji: '🦓', habitat: 'land', legs: '4' },
      { id: 'dove', name: '鸽子', emoji: '🕊️', habitat: 'sky', legs: '2' },
      { id: 'owl', name: '猫头鹰', emoji: '🦉', habitat: 'sky', legs: '2' },
      { id: 'dolphin', name: '海豚', emoji: '🐬', habitat: 'water', legs: '0' },
      { id: 'shark', name: '鲨鱼', emoji: '🦈', habitat: 'water', legs: '0' },
    ],
  },

  shapes: {
    id: 'shapes',
    level: 2,
    kind: 'bins',
    name: '属性魔方图形馆（3标准）',
    subtitle: '12 块大小不一的彩色图形，支持按颜色、按形状、按大小 3 种标准！',
    standards: [
      {
        id: 'byColor',
        label: '按颜色分（红色 / 蓝色 / 黄色）',
        valid: true,
        field: 'color',
        bins: [
          { id: 'red', label: '红色组', emoji: '🔴', color: '#fff5f5' },
          { id: 'blue', label: '蓝色组', emoji: '🔵', color: '#e7f5ff' },
          { id: 'yellow', label: '黄色组', emoji: '🟡', color: '#fff9db' },
        ],
      },
      {
        id: 'byShape',
        label: '按形状分（圆形 / 正方形 / 三角形）',
        valid: true,
        field: 'shape',
        bins: [
          { id: 'circle', label: '圆形组', emoji: '⭕', color: '#f3f0ff' },
          { id: 'square', label: '正方形组', emoji: '⬜', color: '#e6fcf5' },
          { id: 'triangle', label: '三角形组', emoji: '🔺', color: '#fff4e6' },
        ],
      },
      {
        id: 'bySize',
        label: '按大小分（大号图形 / 小号图形）',
        valid: true,
        field: 'size',
        bins: [
          { id: 'big', label: '大号图形', emoji: '⬆️', color: '#fff9db' },
          { id: 'small', label: '小号图形', emoji: '⬇️', color: '#e7f5ff' },
        ],
      },
      {
        id: 'byWeight',
        label: '按轻重分',
        valid: false,
        rejectReason: '卡片上看不出轻重哦！试试观察它们的颜色、形状或大小。',
      },
    ],
    generateItems: (rng) => generateAttributeBlocks(rng, 12),
  },

  mathEq: {
    id: 'mathEq',
    level: 2,
    kind: 'bins',
    name: '口算算式分类屋（3标准）',
    subtitle: '先口算再分类！可按运算符号、得数单双或得数大小来分！',
    standards: [
      {
        id: 'byParity',
        label: '按得数单双分（得数是双数 / 得数是单数）',
        valid: true,
        field: 'parity',
        bins: [
          { id: 'even', label: '得数是双数（偶数）', emoji: '2️⃣', color: '#e7f5ff' },
          { id: 'odd', label: '得数是单数（奇数）', emoji: '1️⃣', color: '#fff4e6' },
        ],
      },
      {
        id: 'byRange',
        label: '按得数大小分（≤5 / 6~10 / >10）',
        valid: true,
        field: 'range',
        bins: [
          { id: 'low', label: '得数 5 及以内', emoji: '🌱', color: '#ebfbee' },
          { id: 'mid', label: '得数 6 ~ 10', emoji: '🌻', color: '#fff9db' },
          { id: 'high', label: '得数大于 10', emoji: '🚀', color: '#fff0f6' },
        ],
      },
      {
        id: 'byOp',
        label: '按运算符号分（加法 / 减法）',
        valid: true,
        field: 'opType',
        bins: [
          { id: 'add', label: '加法算式（+）', emoji: '➕', color: '#e7f5ff' },
          { id: 'sub', label: '减法算式（-）', emoji: '➖', color: '#f3f0ff' },
        ],
      },
    ],
    generateItems: (rng) => generateMathExpressionItems(rng),
  },

  carrollShapes: {
    id: 'carrollShapes',
    level: 3,
    kind: 'carroll',
    name: '图形双维矩阵（大小 × 颜色）',
    subtitle: '同时判断【大/小】和【是否红色】，精准放进 2×2 矩阵的对应格子！',
    rows: [
      { id: 'big', label: '大号图形' },
      { id: 'small', label: '小号图形' },
    ],
    cols: [
      { id: 'red', label: '是红色 🔴' },
      { id: 'notRed', label: '不是红色 🔵🟡' },
    ],
    standards: [
      {
        id: 'dualSizeColor',
        label: '双重标准：同时按【大小】和【是否红色】分',
        valid: true,
        field: 'carrollKey',
        bins: [
          { id: 'big_red', label: '大号 · 红色', emoji: '🔴', color: '#fff5f5' },
          { id: 'big_notRed', label: '大号 · 非红色', emoji: '🔵', color: '#e7f5ff' },
          { id: 'small_red', label: '小号 · 红色', emoji: '🔸', color: '#fff0f6' },
          { id: 'small_notRed', label: '小号 · 非红色', emoji: '🔹', color: '#f3f0ff' },
        ],
      },
      {
        id: 'singleOnly',
        label: '只按形状分（不管大小和颜色）',
        valid: false,
        rejectReason: '双维矩阵有行和列两个条件，需要同时看【大小】和【是否红色】哦！',
      },
    ],
    generateItems: (rng) => generateAttributeBlocks(rng, 12),
  },

  carrollNumbers: {
    id: 'carrollNumbers',
    level: 3,
    kind: 'carroll',
    name: '数字侦探矩阵（大小 × 单双）',
    subtitle: '每次随机抽 12 个数字，同时按【是否大于15】和【单双数】填入 2×2 矩阵！',
    rows: [
      { id: 'gt', label: '大于 15' },
      { id: 'lte', label: '小于或等于 15' },
    ],
    cols: [
      { id: 'even', label: '双数（偶数）' },
      { id: 'odd', label: '单数（奇数）' },
    ],
    standards: [
      {
        id: 'dualNum',
        label: '双重标准：同时按【是否大于15】和【单双数】分',
        valid: true,
        field: 'quad',
        bins: [
          { id: 'gt_even', label: '大于15 · 双数', emoji: '🚀', color: '#e7f5ff' },
          { id: 'gt_odd', label: '大于15 · 单数', emoji: '⭐', color: '#fff4e6' },
          { id: 'lte_even', label: '≤15 · 双数', emoji: '🌱', color: '#ebfbee' },
          { id: 'lte_odd', label: '≤15 · 单数', emoji: '🌼', color: '#fff9db' },
        ],
      },
      {
        id: 'wrongNum',
        label: '只按数字笔画多少分',
        valid: false,
        rejectReason: '数学分类看的是数字的数学特征：大小（与15比较）和单双数哦！',
      },
    ],
    generateItems: (rng) => generateNumberQuadItems(15, rng),
  },

  vennShapes: {
    id: 'vennShapes',
    level: 4,
    kind: 'venn',
    name: '韦恩图交集（图形集合）',
    subtitle: '左圈装红色、右圈装三角形：红三角放中间交集，既不红也不是三角的放圈外！',
    leftLabel: '🔴 红色图形',
    rightLabel: '🔺 三角形',
    bothLabel: '✨ 既是红色又是三角形',
    outsideLabel: '📦 圈外（都不是）',
    standards: [
      {
        id: 'vennRedTri',
        label: '韦恩图集合标准：左圈【红色】∩ 右圈【三角形】',
        valid: true,
        field: 'vennRegion',
        bins: [
          { id: 'leftOnly', label: '仅红色（非三角）', emoji: '🔴', color: '#fff5f5' },
          { id: 'both', label: '中间交集（红三角）', emoji: '✨', color: '#fff3bf' },
          { id: 'rightOnly', label: '仅三角形（非红）', emoji: '🔺', color: '#e7f5ff' },
          { id: 'outside', label: '圈外（既不红也非三角）', emoji: '📦', color: '#f1f3f5' },
        ],
      },
      {
        id: 'vennWrong',
        label: '所有图形随便放进左右两个圈',
        valid: false,
        rejectReason: '韦恩图讲究不重不漏：同时满足两个条件要放中间重叠区，都不满足要放圈外！',
      },
    ],
    generateItems: (rng) => generateAttributeBlocks(rng, 12),
  },

  vennNumbers: {
    id: 'vennNumbers',
    level: 4,
    kind: 'venn',
    name: '韦恩图交集（数字集合）',
    subtitle: '左圈装【大于10】、右圈装【双数】：既大于10又是双数放中间，其余精准归位！',
    leftLabel: '🚀 大于 10',
    rightLabel: '2️⃣ 双数（偶数）',
    bothLabel: '✨ 大于10 且 双数',
    outsideLabel: '📦 圈外（≤10 的单数）',
    standards: [
      {
        id: 'vennGt10Even',
        label: '韦恩图集合标准：左圈【大于10】∩ 右圈【双数】',
        valid: true,
        field: 'vennRegion',
        bins: [
          { id: 'leftOnly', label: '仅大于10（单数）', emoji: '🚀', color: '#fff4e6' },
          { id: 'both', label: '中间交集（>10且双数）', emoji: '✨', color: '#fff3bf' },
          { id: 'rightOnly', label: '仅双数（≤10）', emoji: '2️⃣', color: '#e7f5ff' },
          { id: 'outside', label: '圈外（≤10的单数）', emoji: '📦', color: '#f1f3f5' },
        ],
      },
      {
        id: 'vennNumWrong',
        label: '只看个位是不是0',
        valid: false,
        rejectReason: '仔细看两个圆圈的标签哦：左边是【大于10】，右边是【双数】！',
      },
    ],
    generateItems: (rng) => generateNumberQuadItems(10, rng),
  },

  detective: {
    id: 'detective',
    level: 4,
    kind: 'detective',
    name: '火眼破案（猜神秘标准）',
    subtitle: '高阶逆向推理！根据已分好的秘密盒子，倒推出隐藏标准并归类新物品！',
    cases: DETECTIVE_CASES,
  },
};

// Draw every theme in a level before refilling its deck. Manual picks count as visits.
export function createThemePicker(rng = Math.random) {
  const decks = new Map();
  const lastPlayed = new Map();
  return (level, requested) => {
    const themes = CLASSIFIER_LEVELS.find(entry => entry.level === level).themes;
    let deck = decks.get(level);
    if (!deck?.length) {
      deck = shuffleArray(themes, rng);
      if (deck[0] === lastPlayed.get(level) && deck.length > 1) {
        [deck[0], deck[1]] = [deck[1], deck[0]];
      }
    }
    const selected = requested ?? deck[0];
    decks.set(level, deck.filter(id => id !== selected));
    lastPlayed.set(level, selected);
    return selected;
  };
}

function sampleThemeCards(theme, rng) {
  const groups = new Map();
  for (const item of theme.items) {
    const key = item[theme.sampleField];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const perGroup = 12 / groups.size;
  return Array.from(groups.values()).flatMap(pool => shuffleArray(pool, rng).slice(0, perGroup));
}

export function createClassifierState(themeId = 'daily', rng = Math.random) {
  const theme = CLASSIFIER_THEMES[themeId] || CLASSIFIER_THEMES.daily;

  if (theme.kind === 'detective') {
    const cases = shuffleArray(theme.cases, rng).map((c) => ({
      ...c,
      ruleChoices: shuffleArray(c.ruleChoices, rng),
      verifyItems: shuffleArray(c.verifyItems, rng).map((v) => ({ ...v })),
      boxes: c.boxes.map((b) => ({ ...b, examples: [...b.examples], placed: [] })),
    }));
    return {
      themeId: theme.id,
      level: theme.level,
      kind: 'detective',
      theme,
      cases,
      caseIndex: 0,
      ruleSolved: false,
      mistakes: 0,
      completed: false,
    };
  }

  const rawItems = typeof theme.generateItems === 'function' ? theme.generateItems(rng) : sampleThemeCards(theme, rng);
  return {
    themeId: theme.id,
    level: theme.level,
    kind: theme.kind, // 'bins' | 'carroll' | 'venn'
    theme: { ...theme, standards: shuffleArray(theme.standards, rng) },
    chosenStandardId: null,
    unsorted: shuffleArray(rawItems, rng),
    allItems: rawItems,
    bins: {},
    mistakes: 0,
    completed: false,
  };
}

export function getChosenStandard(state) {
  if (state.kind === 'detective') return null;
  if (!state.chosenStandardId) return null;
  return state.theme.standards.find((s) => s.id === state.chosenStandardId) || null;
}

export function selectStandard(state, standardId) {
  if (state.kind === 'detective') {
    return guessDetectiveRule(state, standardId);
  }
  const std = state.theme.standards.find((s) => s.id === standardId);
  if (!std) {
    return { ok: false, message: '未找到该分类标准。' };
  }
  if (!std.valid) {
    state.mistakes += 1;
    return { ok: false, message: std.rejectReason };
  }
  if (state.chosenStandardId === std.id) {
    return {
      ok: true,
      unchanged: true,
      standard: std,
      message: `当前分类标准正是【${std.label}】，继续把剩余物品放进对应区域吧！`,
    };
  }
  state.chosenStandardId = std.id;
  state.bins = {};
  for (const bin of std.bins) {
    state.bins[bin.id] = [];
  }
  if (state.unsorted.length !== state.allItems.length) {
    state.unsorted = [...state.allItems];
    state.completed = false;
  }
  return {
    ok: true,
    standard: std,
    message: `太棒了！你确定了分类标准：【${std.label}】，现在把物品准确归位吧！`,
  };
}

export function placeItemInBin(state, itemId, binId) {
  if (state.kind === 'detective') {
    return placeDetectiveItem(state, itemId, binId);
  }
  const std = getChosenStandard(state);
  if (!std) {
    return { ok: false, message: '请先在第一步说出并选择你的分类标准哦！' };
  }
  const idx = state.unsorted.findIndex((it) => it.id === itemId);
  if (idx === -1) {
    return { ok: false, message: '该物品已经分类完成啦。' };
  }
  const targetBin = std.bins.find((b) => b.id === binId);
  if (!targetBin) {
    return { ok: false, message: '目标分类区域不存在。' };
  }

  const item = state.unsorted[idx];
  const expectedBinId = item[std.field];
  if (expectedBinId !== binId) {
    state.mistakes += 1;
    return {
      ok: false,
      item,
      message: `再想想哦！按照【${std.label}】，“${item.name}”应该放进哪个区域呢？`,
    };
  }

  state.unsorted.splice(idx, 1);
  state.bins[binId].push(item);

  const remaining = state.unsorted.length;
  if (remaining === 0) {
    state.completed = true;
  }

  return {
    ok: true,
    item,
    completed: state.completed,
    remaining,
    message: state.completed
      ? `全部 ${state.allItems.length} 件物品分类准确！闯关成功！`
      : `放对啦！“${item.name}”属于【${targetBin.label}】（还剩 ${remaining} 件）。`,
  };
}

// ==================== Detective Mode Actions ====================
export function getActiveDetectiveCase(state) {
  if (state.kind !== 'detective') return null;
  return state.cases[state.caseIndex] || null;
}

export function guessDetectiveRule(state, ruleId) {
  const cur = getActiveDetectiveCase(state);
  if (!cur) return { ok: false, message: '所有破案线索已完成！' };
  const choice = cur.ruleChoices.find((c) => c.id === ruleId);
  if (!choice) return { ok: false, message: '选项无效。' };
  if (!choice.valid) {
    state.mistakes += 1;
    return { ok: false, message: choice.rejectReason };
  }
  state.ruleSolved = true;
  return {
    ok: true,
    choice,
    message: `🔍 推理正确！秘密标准正是【${choice.label}】！现在把下方 2 件新证物放进正确的盒子验证吧！`,
  };
}

export function placeDetectiveItem(state, itemId, boxId) {
  const cur = getActiveDetectiveCase(state);
  if (!cur) return { ok: false, message: '所有破案线索已完成！' };
  if (!state.ruleSolved) {
    return { ok: false, message: '请先推理并选出隐藏的分类标准，再归类新证物哦！' };
  }
  const idx = cur.verifyItems.findIndex((it) => it.id === itemId);
  if (idx === -1) return { ok: false, message: '该证物已归位。' };

  const item = cur.verifyItems[idx];
  const box = cur.boxes.find((b) => b.id === boxId);
  if (!box) return { ok: false, message: '目标盒子不存在。' };

  if (item.targetBox !== boxId) {
    state.mistakes += 1;
    return {
      ok: false,
      item,
      message: `再核对一下刚才破译的规则哦，“${item.name}”应该放进哪个秘密盒呢？`,
    };
  }

  cur.verifyItems.splice(idx, 1);
  box.placed.push(item);

  if (cur.verifyItems.length === 0) {
    const isLastCase = state.caseIndex >= state.cases.length - 1;
    if (isLastCase) {
      state.completed = true;
      return {
        ok: true,
        item,
        caseCleared: true,
        completed: true,
        message: '🏆 太厉害了！三道神秘分类案件全部推理成功并验证无误！',
      };
    }
    state.caseIndex += 1;
    state.ruleSolved = false;
    return {
      ok: true,
      item,
      caseCleared: true,
      completed: false,
      message: `✅ ${cur.title} 破案成功！进入下一案：${state.cases[state.caseIndex].title}！`,
    };
  }

  return {
    ok: true,
    item,
    caseCleared: false,
    completed: false,
    message: `✅ 验证正确！还剩 ${cur.verifyItems.length} 件新证物等待归位。`,
  };
}
