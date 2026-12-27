// Card pools for the themed rounds. Each visible label carries the clues needed to sort it.
const colors = ['#e7f5ff', '#fff4e6', '#ebfbee', '#f3f0ff'];

function makeBins(entries) {
  return entries.map(([id, label, emoji], index) => ({ id, label, emoji, color: colors[index] }));
}

function collectionTheme(id, name, subtitle, rule, groups, distractor, cardVisual = emoji => ({ emoji })) {
  return {
    id, name, subtitle, level: 1, kind: 'bins', sampleField: 'group',
    standards: [
      { id: 'group', label: rule, valid: true, field: 'group', bins: makeBins(groups) },
      { id: 'other', ...distractor, valid: false },
    ],
    items: groups.flatMap(([group, , , cards]) => cards.map(([name, visual]) => ({
      id: name, name, group, ...cardVisual(visual),
    }))),
  };
}

const music = collectionTheme('music', '小小乐团', '认一认乐器，把乐器送到对应的排练区。', '按演奏方式分', [
  ['blow', '吹奏', '🌬️', [['长笛', 'flute'], ['小号', 'trumpet'], ['萨克斯', 'saxophone'], ['口琴', 'harmonica'], ['唢呐', 'suona']]],
  ['pluck', '拨弦', '🖐️', [['吉他', 'guitar'], ['竖琴', 'harp'], ['琵琶', 'pipa'], ['古筝', 'guzheng'], ['尤克里里', 'ukulele']]],
  ['strike', '敲击', '🥁', [['小军鼓', 'snare'], ['锣', 'gong'], ['木琴', 'xylophone'], ['三角铁', 'triangle'], ['定音鼓', 'timpani']]],
], { label: '按乐曲快慢分', rejectReason: '同一件乐器可以演奏快曲和慢曲。试着模仿它的演奏动作吧！' }, slug => ({ image: `./src/assets/instruments/${slug}.svg` }));

const home = collectionTheme('home', '小小收纳员', '搬家啦！把散落的物品送回合适的地方。', '按物品用途分', [
  ['kitchen', '炊具餐具', '🍴', [['煎锅', '🍳'], ['汤锅', '🍲'], ['筷子', '🥢'], ['餐叉', '🍴'], ['汤匙', '🥄']]],
  ['clothes', '衣帽鞋袜', '👕', [['外套', '🧥'], ['袜子', '🧦'], ['手套', '🧤'], ['帽子', '🧢'], ['运动鞋', '👟']]],
  ['tools', '维修工具', '🧰', [['锤子', '🔨'], ['扳手', '🔧'], ['螺丝刀', '🪛'], ['手锯', '🪚'], ['钳子', '🛠️']]],
], { label: '按购买日期分', rejectReason: '卡片上没有购买日期。想想每件物品可以用来做什么。' });

const times = [];
for (let hour = 6; hour <= 19; hour++) {
  for (const minute of ['00', '30']) {
    const name = `${hour}:${minute}`;
    const morning = hour < 12;
    const whole = minute === '00';
    times.push({
      id: name, name, badgeText: name, period: morning ? 'am' : 'pm', minute,
      region: morning ? (whole ? 'both' : 'leftOnly') : (whole ? 'rightOnly' : 'outside'),
    });
  }
}

const timetable = {
  id: 'timetable', name: '车站时刻表', subtitle: '读一读发车时刻，试试用两种方法给车次分组。',
  level: 2, kind: 'bins', items: times, sampleField: 'region',
  standards: [
    { id: 'period', label: '按中午 12 点前后分', valid: true, field: 'period',
      bins: makeBins([['am', '12 点以前', '🌅'], ['pm', '12 点及以后', '☀️']]) },
    { id: 'minute', label: '按整点或半点分', valid: true, field: 'minute',
      bins: makeBins([['00', '整点', '🕒'], ['30', '半点', '🕞']]) },
  ],
};

const rows = [{ id: 'red', label: '红牌' }, { id: 'blue', label: '蓝牌' }];
const cols = [{ id: 'odd', label: '单数' }, { id: 'even', label: '双数' }];
const numberCards = {
  id: 'numberCards', name: '彩色号码牌', subtitle: '先看牌的颜色找行，再看号码的单双找列。',
  level: 3, kind: 'carroll', rows, cols, sampleField: 'cell',
  items: rows.flatMap(row => Array.from({ length: 20 }, (_, i) => ({
    id: `${row.id}_${i + 1}`, name: `${row.label} ${i + 1}`,
    emoji: row.id === 'red' ? '🟥' : '🟦', cell: `${row.id}_${(i + 1) % 2 ? 'odd' : 'even'}`,
  }))),
  standards: [
    { id: 'cell', label: '同时看牌色和号码单双', valid: true, field: 'cell',
      bins: makeBins(rows.flatMap(row => cols.map(col => [`${row.id}_${col.id}`, row.label + ' · ' + col.label, '🎫']))) },
    { id: 'color', label: '只看牌色', valid: false, rejectReason: '牌色能帮你找到行，还要看号码是单数还是双数才能找到列。' },
  ],
};

const clockVenn = {
  id: 'clockVenn', name: '时刻交集', subtitle: '左圈收上午的时刻，右圈收整点。上午的整点应该放在哪里？',
  level: 4, kind: 'venn', items: times, sampleField: 'region',
  leftLabel: '上午（12 点前）', rightLabel: '整点', bothLabel: '上午的整点', outsideLabel: '圈外（两个条件都不满足）',
  standards: [
    { id: 'region', label: '左圈看上午，右圈看整点', valid: true, field: 'region',
      bins: makeBins([['leftOnly', '上午的半点', '🌅'], ['both', '上午的整点', '✨'], ['rightOnly', '12 点及以后的整点', '🕒'], ['outside', '12 点及以后的半点', '📦']]) },
    { id: 'hours', label: '只看小时数', valid: false, rejectReason: '9:00 和 9:30 都在上午，但只有 9:00 是整点。' },
  ],
};

export const extraThemes = { home, music, timetable, numberCards, clockVenn };
