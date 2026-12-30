// Two ten-item rows per sheet. Repeated items are intentional reading practice.
const rows = [
  'ā ǒ ǎ è ē á ò é à ó á à ō è ǎ ó ò è ǎ é',
  'ī ú ù ǐ ū ǜ í ǔ ǖ ì ú ǐ ǚ ū ì ǘ ù í ǔ ǖ',
  'bā pó mǎ fā bō pí mǐ fù bù mū fó bà pá mù pō bí mā fǎ bī pǐ',
  'dà tǎ nǎ lā dī tí nǐ lù dù tā ná lí dì tú nǚ lǜ dé tè dǔ lì',
  'gā kǎ hā gē kē hē gū kǔ hǔ gǔ kā hǎ gé kù hù guā kuā huā guǒ huǒ',
  'jī qí xǐ jù qù xū jǐ qī xī jú xǔ jiā qià xiá qí jù jī xī qū jià',
  'zǎ cā sā zé cè sù zì cí sī zǔ cù sǎ zī cì sī zí cū sē zī sǐ',
  'zhā chá shā rè zhī chī shī rì zhú chē shā zhè chǎ rǔ zhí shí chǐ shǎ zhù rú',
  'yā yá yǎ yà wā wá wǎ wà yī wū yú yǔ yù wō wǒ wò yí wú wǔ yì',
  'āi éi uǐ ài ěi uī ái èi uí ǎi uì ēi ái uī ài éi uí èi ǎi ěi',
  'āo óu iǔ ào ǒu iū áo òu iú ǎo iù ōu áo iū ào óu iú òu ǎo ǒu',
  'iē üé ěr iè üě ér iě üè èr ié üē ēr ér iě üè ié iē üé ěr üě',
  'ān én ǐn ùn ǘn àn ēn ǔn ìn ǚn ín án èn ǎn ūn ǜn īn ún ǖn ěn',
  'āng éng ǐng òng áng ēng ìng ōng ǎng íng èng óng àng īng ēng ǐng òng éng īng ǒng',
];

export const toneLabels = ['一声 ˉ', '二声 ˊ', '三声 ˇ', '四声 ˋ'];

export const tones = rows.flatMap((row, index) =>
  [...new Set(row.split(' '))].map(syllable => {
    const accent = syllable.normalize('NFD').match(/[\u0304\u0301\u030c\u0300]/u)[0];
    const tone = '\u0304\u0301\u030c\u0300'.indexOf(accent);
    return { group: String(index + 1), syllable, answer: toneLabels[tone] };
  }));
