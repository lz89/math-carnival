import { letters, vocabulary } from '../logic/englishCards.js?v=2.2.0';

// Keep the original collection ID when teaching the dictionary headword grape.
export const cardKey = (letter, word) => letter === 'G' && word === 'grape' ? 'G/grapes' : letter + '/' + word;
const knownCards = new Set(letters.flatMap(l => vocabulary[l].map(([word]) => cardKey(l, word))));
export const seenStorageKey = 'english_carnival_seen_v1';
export const isKnownCard = id => knownCards.has(id);

export function readSeen() {
  try {
    const saved = JSON.parse(localStorage.getItem(seenStorageKey));
    if (Array.isArray(saved)) return new Set(saved.filter(isKnownCard));
  } catch { /* Collection still works for this visit. */ }
  return new Set();
}

export function rememberCard(seen, letter, word) {
  for (const id of readSeen()) seen.add(id);
  seen.add(cardKey(letter, word));
  try { localStorage.setItem(seenStorageKey, JSON.stringify([...seen])); } catch { /* Keep this visit's collection. */ }
}
