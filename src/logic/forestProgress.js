import { forestGames, roundPool } from './forestGames.js?v=2.6.0';

export const forestKey = 'playlearn.forest.cards.v1';
export const cardKey = (game, card) => game + '/' + (card.sign || card.word || card.group + '/' + card.syllable);
const known = new Set(forestGames.flatMap(({ id }) => roundPool(id).map(card => cardKey(id, card))));

export function cleanForest(value) {
  if (!Array.isArray(value)) throw Error('语文闯关记录格式异常。');
  return [...new Set(value.filter(key => known.has(key)))];
}

export function readForest(storage) {
  const text = storage.getItem(forestKey);
  return text === null ? [] : cleanForest(JSON.parse(text));
}

export function saveForest(storage, keys) {
  const merged = cleanForest([...readForest(storage), ...keys]);
  storage.setItem(forestKey, JSON.stringify(merged));
  return merged;
}
