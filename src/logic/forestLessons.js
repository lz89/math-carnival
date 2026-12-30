// Each row follows the illustrated word table on the corresponding practice sheet.
function lesson(number, sounds, words, activity) {
  return { number, sounds, activity, words: words.split('|').map(pair => {
    const [word, pinyin] = pair.split('/');
    return { word, pinyin };
  }) };
}

export const forestLessons = [
  lesson(1, 'a o e', '老师/lǎo shī|课堂/kè táng|我/wǒ|唱歌/chàng gē|阿姨/ā yí|阿妈/ā mā|鹅/é|饿了/è le', '上学或回家时，找找路牌上的拼音，读给家人听。'),
  lesson(2, 'i u ü', '衣服/yī fu|椅子/yǐ zi|数字/shù zì|兔子/tù zi|小鱼/xiǎo yú|雨衣/yǔ yī|玉米/yù mǐ|一起/yì qǐ', '看看食品包装，你能找到哪个拼音？'),
  lesson(3, 'b p m f', '爸爸/bà ba|妈妈/mā ma|大米/dà mǐ|大马/dà mǎ|跑步/pǎo bù|爬山/pá shān|泼水/pō shuǐ|广播/guǎng bō', '打开书包，找一个带拼音的东西，读给家人听。'),
  lesson(4, 'd t n l', '大地/dà dì|马路/mǎ lù|泥土/ní tǔ|弟弟/dì di|大树/dà shù|图书/tú shū|路灯/lù dēng|女孩/nǚ hái', '下次走过教室或图书角，读读门牌上的拼音。'),
  lesson(5, 'g k h', '哥哥/gē ge|荷花/hé huā|画画/huà huà|西瓜/xī guā|火苗/huǒ miáo|苹果/píng guǒ|喝水/hē shuǐ|姑姑/gū gu', '翻一本带拼音的书，找一找 g、k、h。'),
  lesson(6, 'j q x', '打鼓/dǎ gǔ|下棋/xià qí|搭积木/dā jī mù|小鸡/xiǎo jī|汽车/qì chē|大桥/dà qiáo|大象/dà xiàng|洗衣服/xǐ yī fu', '看看教室里的东西，哪个名字里有 j、q 或 x？'),
  lesson(7, 'z c s', '写字/xiě zì|词语/cí yǔ|句子/jù zi|紫色/zǐ sè|沙子/shā zi|草丛/cǎo cóng|洒水/sǎ shuǐ|四个/sì gè', '用 z、c、s 各说一个你会的词。'),
  lesson(8, 'zh ch sh r', '扫地/sǎo dì|擦桌子/cā zhuō zi|折纸/zhé zhǐ|读书/dú shū|值日/zhí rì|狮子/shī zi|竹子/zhú zi|热水/rè shuǐ', '挑两样家里的东西，和家人一起写拼音标签。'),
  lesson(9, 'y w', '鸭子/yā zi|乌鸦/wū yā|蚂蚁/mǎ yǐ|下雨/xià yǔ|屋子/wū zi|娃娃/wá wa|牙齿/yá chǐ|钓鱼/diào yú', '把自己的名字写成拼音，画上你喜欢的小图。'),
  lesson(10, 'ai ei ui', '萝卜/luó bo|白菜/bái cài|鸭梨/yā lí|西瓜/xī guā|排队/pái duì|妹妹/mèi mei|乌龟/wū guī|围巾/wéi jīn', '问问家人的名字怎么拼，选一个写在纸上。'),
  lesson(11, 'ao ou iu', '小桥/xiǎo qiáo|流水/liú shuǐ|垂柳/chuí liǔ|桃花/táo huā|小猫/xiǎo māo|小狗/xiǎo gǒu|皮球/pí qiú|游泳/yóu yǒng', '用拼音给家人写一句谢谢。'),
  lesson(12, 'ie üe er', '雪花飘/xuě huā piāo|夜色美/yè sè měi|椰子/yē zi|耳朵/ěr duo|月亮/yuè liang|蝴蝶/hú dié|树叶/shù yè|爷爷/yé ye', '用拼音给好朋友留一句悄悄话。'),
  lesson(13, 'an en in un ün', '蓝天/lán tiān|白云/bái yún|草原/cǎo yuán|森林/sēn lín|天安门/tiān ān mén|轮船/lún chuán|金鱼/jīn yú|认真/rèn zhēn', '用拼音写一句夸自己的话。'),
  lesson(14, 'ang eng ing ong', '游泳/yóu yǒng|滑冰/huá bīng|骑自行车/qí zì xíng chē|打乒乓球/dǎ pīng pāng qiú|蜜蜂/mì fēng|星星/xīng xing|彩虹/cǎi hóng|灯笼/dēng long', '打开一本拼音书，找一个带后鼻音的词，读给家人听。'),
];

export const wordBank = new Map(forestLessons.flatMap(row => row.words.map(item => [item.word, item])));
export function wordRecording(word) {
  const id = Array.from(word, ch => ch.codePointAt(0).toString(16)).join('-');
  return './src/assets/forest-voice/' + id + '.mp3';
}
