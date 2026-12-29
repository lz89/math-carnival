// The first three entries of each group follow the classroom sheet, including interior letters.
export const vocabulary = {
  A: [['ant','蚂蚁'], ['apple','苹果','🍎'], ['alligator','短吻鳄'], ['airplane','飞机','✈️']],
  B: [['bear','熊'], ['bird','鸟'], ['ball','球','⚽'], ['banana','香蕉','🍌']],
  C: [['cow','奶牛'], ['cat','猫'], ['car','汽车','🚗'], ['cake','蛋糕','🍰']],
  D: [['dog','狗'], ['duck','鸭子'], ['door','门'], ['drum','鼓','🥁']],
  E: [['elephant','大象'], ['egg','鸡蛋','🥚'], ['red','红色','🔴'], ['ear','耳朵','👂'], ['eye','眼睛','👁️']],
  F: [['frog','青蛙'], ['fish','鱼'], ['flower','花','🌷'], ['foot','脚','🦶']],
  G: [['giraffe','长颈鹿'], ['goose','鹅'], ['goat','山羊'], ['grapes','葡萄','🍇']],
  H: [['hen','母鸡'], ['horse','马'], ['hat','帽子','🎩'], ['hand','手','✋']],
  I: [['insect','昆虫'], ['Indian','印度的','🇮🇳'], ['igloo','冰屋'], ['ice cream','冰淇淋','🍦']],
  J: [['jellyfish','水母'], ['juice','果汁'], ['jam','果酱'], ['jacket','夹克','🧥']],
  K: [['kangaroo','袋鼠'], ['kite','风筝','🪁'], ['king','国王','🤴'], ['key','钥匙','🔑']],
  L: [['lion','狮子'], ['lamp','台灯'], ['look','看','👀'], ['lemon','柠檬','🍋']],
  M: [['monkey','猴子'], ['moon','月亮','🌙'], ['mouse','老鼠'], ['milk','牛奶','🥛']],
  N: [['nightingale','夜莺'], ['nurse','护士','🧑‍⚕️'], ['nest','鸟巢'], ['nose','鼻子','👃']],
  O: [['ox','公牛'], ['octopus','章鱼'], ['orange','橙子','🍊'], ['owl','猫头鹰','🦉']],
  P: [['pig','猪'], ['panda','大熊猫'], ['pen','笔'], ['pear','梨','🍐']],
  Q: [['queen bee','蜂后'], ['question','问题','❓'], ['quilt','拼布被'], ['quiet','安静的','🤫']],
  R: [['rabbit','兔子','🐇'], ['robot','机器人','🤖'], ['run','跑','🏃'], ['rain','雨','🌧️']],
  S: [['snake','蛇'], ['sun','太阳','☀️'], ['see','看见','👁️'], ['star','星星','⭐']],
  T: [['tiger','老虎'], ['turtle','龟','🐢'], ['tall','高的','🦒'], ['tree','树','🌳']],
  U: [['duck','鸭子'], ['umbrella','雨伞','☂️'], ['underwear','内裤','🩲'], ['up','向上','⬆️'], ['unicorn','独角兽','🦄']],
  V: [['dove','鸽子'], ['van','厢式车','🚐'], ['violin','小提琴','🎻'], ['vest','背心'], ['vase','花瓶']],
  W: [['swan','天鹅'], ['window','窗户','🪟'], ['witch','女巫','🧙‍♀️'], ['water','水','💧'], ['watermelon','西瓜','🍉']],
  X: [['fox','狐狸'], ['box','盒子','📦'], ['six','六','6'], ['x-ray','X 光片'], ['xylophone','木琴']],
  Y: [['yak','牦牛'], ['yo-yo','悠悠球'], ['yellow','黄色','🟡'], ['yarn','毛线','🧶']],
  Z: [['zebra','斑马'], ['zoo','动物园','🦁🐘'], ['zero','零','0'], ['zipper','拉链','🤐']],
};

export const letters = Object.keys(vocabulary);
export const totalCards = Object.values(vocabulary).reduce((sum, cards) => sum + cards.length, 0);

const sheets = [
  'ant alligator bear bird cow cat dog duck elephant frog fish giraffe goose goat hen horse'.split(' '),
  ['insect','jellyfish','kangaroo','lion','monkey','mouse','nightingale','ox','octopus','pig','panda','queen bee','snake','tiger','yak','zebra'],
  ['dove','swan','fox','igloo','quilt','vest','xylophone','x-ray','jam','nest','pen','door','juice','lamp','vase','yo-yo'],
];
export const illustrations = new Map(sheets.flatMap((sheet, page) => sheet.map((word, i) =>
  [word, { page: page + 1, column: i % 4, row: Math.floor(i / 4) }])));

// Shuffle a complete pack before dealing again. Also avoid repeating across pack boundaries.
export function makeDeck(cards, random = Math.random) {
  let pack = [], last;
  return () => {
    if (!pack.length) {
      pack = [...cards];
      for (let i = pack.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [pack[i], pack[j]] = [pack[j], pack[i]];
      }
      const end = pack.length - 1;
      if (end > 0 && pack[end] === last) [pack[0], pack[end]] = [pack[end], pack[0]];
    }
    last = pack.pop();
    return last;
  };
}

export function recallMessage(readLetter, count) {
  if (!readLetter) return '再听一遍字母名，跟着读一次。';
  if (count >= 4) return '认对了字母，还说出了 4 个以上的词！';
  if (count === 3) return '认对了字母，说出了 3 个词！再记一个就能挑战第 4 个。';
  return `认对了字母，说出了 ${count} 个词。挑一张卡，再记一个吧！`;
}
