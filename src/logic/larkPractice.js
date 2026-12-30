import { lessons, texts, collections } from './larkLessons.js?v=2.3.0';

export const levels = [
  { id: 'solo', mark: 'A+', label: '独立背诵' },
  { id: 'pause', mark: 'A', label: '略有卡顿，无需提醒' },
  { id: 'prompt', mark: 'B', label: '提醒一两次后背出' },
  { id: 'learning', mark: 'C', label: '还不熟，暂时背不出' },
];

export function availableLevels(hints) {
  return levels.filter(({ id }) => id === 'learning' || (id === 'prompt' ? hints <= 2 : hints === 0));
}

export function firstWords(text) {
  const chars = Array.from(text.replace(/[，。？！“”\s]/gu, ''));
  const length = chars.length <= 4 ? 1 : 2;
  return Array.from(text.trim()).slice(0, length).join('') + '……';
}

export function dailyLesson(date = new Date()) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const deck = [...texts, ...collections];
  return deck[day % deck.length];
}

export function drawLesson(deck, previous, random = Math.random) {
  const candidates = deck.length > 1 ? deck.filter(card => card.id !== previous) : deck;
  return candidates[Math.floor(random() * candidates.length)];
}

export const practiceKey = 'playlearn_lark_practice_v1';
const validLevel = id => levels.some(level => level.id === id) || id === 'practice';

export function cleanPractice(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('语文练习记录格式异常。');
  const clean = {};
  for (const { id } of lessons) {
    if (!Object.hasOwn(input, id)) continue;
    const row = input[id];
    if (!row || !Number.isSafeInteger(row.at) || row.at < 0 || !validLevel(row.level) ||
        typeof row.independent !== 'boolean') throw Error('语文练习记录格式异常。');
    clean[id] = { at: row.at, level: row.level, independent: row.independent || row.level === 'solo' };
  }
  return clean;
}

export function mergePractice(left, right) {
  const result = { ...left };
  for (const [id, row] of Object.entries(right)) {
    const old = left[id];
    result[id] = { ...(!old || row.at > old.at ? row : old), independent: Boolean(row.independent || old?.independent) };
  }
  return result;
}

export function readPractice(storage) {
  return cleanPractice(JSON.parse(storage.getItem(practiceKey) ?? '{}'));
}

export function recordPractice(storage, id, level, at = Date.now()) {
  if (!lessons.some(item => item.id === id) || !validLevel(level)) throw Error('无法识别这次练习。');
  const records = readPractice(storage);
  const record = { at: Math.max(at, (records[id]?.at ?? 0) + 1), level, independent: level === 'solo' };
  const result = mergePractice(records, { [id]: record });
  storage.setItem(practiceKey, JSON.stringify(result));
  return result;
}
