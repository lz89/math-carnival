import { shuffleArray } from './classifierLogic.js';
import { forestLessons, wordBank } from './forestLessons.js?v=2.5.0';

export const forestGames = [
  { id: 'pinyin', title: '拼音小喇叭', symbol: '📯', color: 'fern', art: 'lark-garden', intro: '读一张拼音卡，翻开听听自己读得怎么样。' },
  { id: 'sounds', title: '萤火虫听音会', symbol: '✨', color: 'night', art: 'moon', intro: '听清一个词，为它点亮写对拼音的萤火虫。' },
  { id: 'bridge', title: '音节搭桥', symbol: '🪵', color: 'water', art: 'lotus', intro: '把音节木板依次铺好，让小鸟走到对岸。' },
  { id: 'radicals', title: '偏旁小侦探', symbol: '🔎', color: 'ochre', art: 'autumn', intro: '认出偏旁，说两个字，再找出藏在字卡里的伙伴。' },
];

function sound(word, group, other1, other2, hint) {
  const { pinyin } = wordBank.get(word);
  return { word, group, answer: pinyin, options: [pinyin, other1, other2], hint };
}
export const sounds = [
  sound('玉米', '声调', 'yú mǐ', 'yǔ mǐ', '听第一个音，是往下落，还是往上扬？'),
  sound('兔子', '声调', 'tú zi', 'tǔ zi', '听「兔」的声调，「子」要读得轻。'),
  sound('荷花', '声调', 'hè huā', 'hé huà', '听「荷」往上扬，再听「花」平平的声音。'),
  sound('西瓜', '声调', 'xǐ guā', 'xī guà', '听听两个音是不是都平平的。'),
  sound('耳朵', '声调', 'ér duo', 'èr duo', '注意第一个音的声调。'),
  sound('跑步', '声母', 'bǎo bù', 'pǎo pù', '试试轻轻把手放在嘴前，留心 p 和 b 的气流。'),
  sound('泥土', '声母', 'lí tǔ', 'ní dǔ', '听两个声母，留心 n 和 l、t 和 d。'),
  sound('紫色', '声母', 'zhǐ sè', 'zǐ shè', '留心 z 和 s，两个音都用平舌。'),
  sound('折纸', '声母', 'zé zhǐ', 'zhé zǐ', '留心两个音开头的 zh。'),
  sound('汽车', '声母', 'jì chē', 'qì cē', '第一个音送气，第二个音翘舌。'),
  sound('女孩', '韵母', 'nǔ hái', 'nǚ huái', '听听「女」的 ü，嘴唇拢圆。'),
  sound('围巾', '韵母', 'wéi jīng', 'wái jīn', '先辨 ei，再听「巾」的前鼻音。'),
  sound('滑冰', '韵母', 'huá bīn', 'huó bīng', '「冰」以 ng 收尾。'),
  sound('流水', '韵母', 'lóu shuǐ', 'liú suǐ', '听第一个音是 iu 还是 ou，再听第二个声母。'),
  sound('彩虹', '韵母', 'cǎi héng', 'kǎi hóng', '听「虹」结尾的 ong。'),
  sound('皮球', '韵母', 'pí qiū', 'pí qiáo', '留心「球」里的 iu。'),
];
// The complete tone-marked syllable is the answer. Whole-reading syllables stay intact.
function plank(word, index, group, parts, extras, hint) {
  return { word, glyph: [...word][index], answer: wordBank.get(word).pinyin.split(' ')[index],
    group, parts: parts.split(' '), extras: extras.split(' '), hint };
}
export const bridge = [
  plank('跑步', 0, '两拼', 'p ǎo', 'b óu', '先放声母 p，再放带调的韵母。'),
  plank('泥土', 0, '两拼', 'n í', 'l ǐ', '先找声母 n，再接二声的 í。'),
  plank('女孩', 0, '两拼', 'n ǚ', 'l ǔ', 'n 跟 ü 相拼，ü 上两点要保留。'),
  plank('滑冰', 1, '两拼', 'b īng', 'p īn', '冰的韵母是后鼻音。'),
  plank('雪花飘', 0, '两拼', 'x üě', 's iě', 'x 遇到 üe，拼写时去掉 ü 上两点。'),
  plank('金鱼', 0, '两拼', 'j īn', 'q īng', '金的韵母是前鼻音。'),
  plank('搭积木', 1, '两拼', 'j ī', 'q í', '先放声母，再放一声的 ī。'),
  plank('西瓜', 1, '三拼', 'g u ā', 'k i', '先 g，再 u，最后接 ā。'),
  plank('荷花', 1, '三拼', 'h u ā', 'g i', '中间有个介母 u。'),
  plank('小桥', 1, '三拼', 'q i áo', 'j ǎo', '桥的介母是 i，韵母 áo 向上扬。'),
  plank('火苗', 0, '三拼', 'h u ǒ', 'k i', '声轻、介快、韵母响。'),
  plank('下棋', 0, '三拼', 'x i à', 'q á', '下是四声，声调标在 a 上。'),
  plank('狮子', 0, '整体认读', 'shī', 'sī shí', '整个音节直接读，留心翘舌和一声。'),
  plank('词语', 0, '整体认读', 'cí', 'chí cì', '整个音节直接读，留心平舌和二声。'),
  plank('小鱼', 1, '整体认读', 'yú', 'yǔ wú', '读「鱼」时，把 yú 作为一个整体。'),
  plank('月亮', 0, '整体认读', 'yuè', 'yè yué', '在 yuè 中，ü 的两点省去了。'),
  plank('数字', 1, '整体认读', 'zì', 'zhì zǐ', '字是平舌、四声。'),
  plank('耳朵', 0, '特殊韵母', 'ěr', 'ér èr', 'er 可以自己成为音节。耳读三声。'),
];

function radical(sign, name, family, others) {
  return { sign, name, family: [...family], others: [...others] };
}
export const radicals = [
  radical('氵', '三点水', '河海江湖', '日林明山'), radical('木', '木字旁', '林树村桥', '河吃妈草'),
  radical('口', '口字旁', '吃喝叫唱', '手木大小'), radical('亻', '单人旁', '你他休们', '妈江明草'),
  radical('艹', '草字头', '花草苗芽', '你吃村明'), radical('扌', '提手旁', '打拍拉提', '河村明妈'),
  radical('女', '女字旁', '妈姐妹奶', '林花喝打'), radical('讠', '言字旁', '说话语讲', '江树唱妈'),
  radical('日', '日字旁', '明时晴晚', '林河妈打'), radical('虫', '虫字旁', '蚂蚁虾虹', '妈花树灯'),
  radical('辶', '走之', '过远近边', '吃草灯妈'), radical('纟', '绞丝旁', '红绿纸线', '唱花灯河'),
];

export function roundPool(game, group = '') {
  if (game === 'pinyin') {
    const lesson = forestLessons.find(row => String(row.number) === group);
    return lesson ? lesson.words : [...wordBank.values()];
  }
  const pool = { bridge, sounds, radicals }[game];
  return group ? pool.filter(row => row.group === group) : pool;
}

export function newRound(game, group = '', random = Math.random) {
  const count = game === 'pinyin' && group ? 8 : 5;
  return shuffleArray(roundPool(game, group), random).slice(0, count);
}
