import { cleanForest, readForest, saveForest } from '../logic/forestProgress.js?v=2.5.0';
import { STORAGE_KEY, transferSourceKey, sanitizeStampRecord } from './storage.js?v=2.1.0';
import { seenStorageKey, isKnownCard } from './englishCollection.js?v=2.2.0';
import { GAMES } from '../games/registry.js?v=1.12.0';

import { readPractice, cleanPractice, mergePractice, practiceKey } from '../logic/larkPractice.js?v=2.3.0';

const format = 'playlearn-progress-v1';
const sourceId = /^[a-f0-9]{32}$/;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function readLocal(storage) {
  const math = JSON.parse(storage.getItem(STORAGE_KEY));
  const cards = JSON.parse(storage.getItem(seenStorageKey)) ?? [];
  if ((math !== null && (!isRecord(math) || !isRecord(math.stamps))) || !Array.isArray(cards)) {
    throw Error('这个浏览器的学习记录格式异常。');
  }
  return { math, cards, forest: readForest(storage), recitations: readPractice(storage) };
}

function cleanStamps(stamps) {
  const clean = {};
  for (const { id } of GAMES) {
    if (!Object.hasOwn(stamps, id)) continue;
    const rec = sanitizeStampRecord(stamps[id]);
    if (!rec || !Number.isSafeInteger(rec.count)) throw Error('印章记录格式异常。');
    delete rec.importedCounts;
    clean[id] = rec;
  }
  return clean;
}

export function validateTransfer(data) {
  if (data?.format !== format || typeof data.source !== 'string' || !sourceId.test(data.source) ||
      !isRecord(data.stamps) || !Array.isArray(data.cards) ||
      !(data.settings === null || (isRecord(data.settings) &&
        typeof data.settings.sound === 'boolean' && typeof data.settings.voice === 'boolean'))) {
    throw Error('请选择小天地导出的进度文件。');
  }
  return {
    format, source: data.source, stamps: cleanStamps(data.stamps),
    cards: [...new Set(data.cards.filter(isKnownCard))],
    forest: cleanForest(data.forest === undefined ? [] : data.forest),
    recitations: cleanPractice(data.recitations === undefined ? {} : data.recitations),
    settings: data.settings && { sound: data.settings.sound, voice: data.settings.voice },
  };
}

export function exportProgress(storage) {
  const { math, cards, recitations, forest } = readLocal(storage);
  let source = storage.getItem(transferSourceKey);
  if (!sourceId.test(source)) {
    // getRandomValues also works on the HTTP LAN preview.
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    source = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
    storage.setItem(transferSourceKey, source);
  }
  return validateTransfer({ format, source, stamps: math?.stamps ?? {}, cards, recitations, forest,
    settings: math ? { sound: math.settings?.sound ?? true, voice: math.settings?.voice ?? false } : null });
}

export function mergeProgress(storage, input) {
  const data = validateTransfer(input);
  const { math, cards, recitations } = readLocal(storage);
  const state = math ?? { stamps: {}, settings: data.settings ?? { sound: true, voice: false } };
  for (const [id, old] of Object.entries(data.stamps)) {
    const here = sanitizeStampRecord(state.stamps[id]);
    const imported = here?.importedCounts ?? {};
    const added = Math.max(0, old.count - (imported[data.source] ?? 0));
    const latest = !here || old.passedAt > here.passedAt ? old : here;
    const best = !here || (old.bestScore ?? -Infinity) > (here.bestScore ?? -Infinity) ? old :
      old.bestScore === here.bestScore ? latest : here;
    const count = (here?.count ?? 0) + added;
    if (!Number.isSafeInteger(count)) throw Error('过关次数超出范围。');
    state.stamps[id] = { ...latest, bestScore: best.bestScore, bestNote: best.bestNote, count,
      importedCounts: { ...imported, [data.source]: Math.max(old.count, imported[data.source] ?? 0) } };
  }
  // The merges are idempotent, including retries after an interrupted write.
  if (data.forest.length) saveForest(storage, data.forest);
  if (Object.keys(data.recitations).length) {
    storage.setItem(practiceKey, JSON.stringify(mergePractice(recitations, data.recitations)));
  }
  if (data.cards.length) storage.setItem(seenStorageKey, JSON.stringify([...new Set([...cards, ...data.cards])]));
  if (data.settings || Object.keys(data.stamps).length) storage.setItem(STORAGE_KEY, JSON.stringify(state));
}
