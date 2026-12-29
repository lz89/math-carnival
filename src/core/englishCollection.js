import { letters, vocabulary } from '../logic/englishCards.js?v=1.15.0';

export const cardKey = (letter, word) => letter + '/' + word;
const knownCards = new Set(letters.flatMap(l => vocabulary[l].map(([word]) => cardKey(l, word))));
const storageKey = 'english_carnival_seen_v1';
export function readSeen() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) return new Set(saved.filter(id => knownCards.has(id)));
  } catch { /* Collection still works for this visit. */ }
  return new Set();
}

export function rememberCard(seen, letter, word) {
  seen.add(cardKey(letter, word));
  try { localStorage.setItem(storageKey, JSON.stringify([...seen])); } catch { /* Keep this visit's collection. */ }
}
