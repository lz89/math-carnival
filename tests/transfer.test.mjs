import assert from 'node:assert/strict';
import test from 'node:test';
import { exportProgress, mergeProgress } from '../src/core/transfer.js';
import { STORAGE_KEY, progressStore } from '../src/core/storage.js';
import { seenStorageKey } from '../src/core/englishCollection.js';

function store() {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}
const stamp = (count, passedAt, bestScore, note) => ({ count, passedAt, bestScore, bestNote: note, lastNote: note });
const settings = { sound: false, voice: true };

test('Migration merges stamps, settings and letter-specific cards and imports each pass once', () => {
  const from = store(), to = store();
  const original = { settings, stamps: { tower: stamp(3, 10, -1, '旧最佳'), poker: stamp(2, 9, null, '已过关') } };
  from.setItem(STORAGE_KEY, JSON.stringify(original));
  from.setItem(seenStorageKey, '["D/duck","U/duck","U/duck","private"]');
  const localSettings = { sound: true, voice: false };
  to.setItem(STORAGE_KEY, JSON.stringify({ settings: localSettings, stamps: { tower: stamp(4, 20, -3, '新一轮') } }));
  to.setItem(seenStorageKey, '["D/duck","A/ant"]');
  const snapshot = exportProgress(from);
  assert.equal(snapshot.source, exportProgress(from).source);
  for (let i = 0; i < 2; i++) mergeProgress(to, snapshot);
  let math = JSON.parse(to.getItem(STORAGE_KEY));
  assert.equal(math.stamps.tower.count, 7);
  assert.equal(math.stamps.tower.bestNote, '旧最佳');
  assert.equal(math.stamps.tower.lastNote, '新一轮');
  assert.equal(math.stamps.poker.count, 2);
  assert.deepEqual(math.settings, localSettings);
  assert.deepEqual(JSON.parse(to.getItem(seenStorageKey)), ['D/duck','A/ant','U/duck']);
  assert.deepEqual(JSON.parse(from.getItem(STORAGE_KEY)), original);
  globalThis.window = { localStorage: to };
  try {
    progressStore.recordPass('tower', '新最佳', 0);
    snapshot.stamps.tower.count++;
    mergeProgress(to, snapshot);
    math = JSON.parse(to.getItem(STORAGE_KEY));
    assert.equal(math.stamps.tower.count, 9);
    assert.equal(math.stamps.tower.bestNote, '新最佳');
  } finally { delete globalThis.window; progressStore._reloadForTest(); }
});

test('Migration can retry after a partial write and preserves old settings on a fresh site', () => {
  const from = store(), to = store();
  from.setItem(STORAGE_KEY, JSON.stringify({ settings, stamps: { math: stamp(2, 20, 2, '过关') } }));
  from.setItem(seenStorageKey, '["A/ant"]');
  const snapshot = exportProgress(from);
  const unreliable = { ...to, setItem(key, value) {
    if (key === STORAGE_KEY) throw Error('quota');
    to.setItem(key, value);
  } };
  assert.throws(() => mergeProgress(unreliable, snapshot), /quota/);
  mergeProgress(to, snapshot);
  assert.deepEqual(JSON.parse(to.getItem(STORAGE_KEY)).settings, settings);
  assert.equal(JSON.parse(to.getItem(STORAGE_KEY)).stamps.math.count, 2);
  assert.deepEqual(JSON.parse(to.getItem(seenStorageKey)), ['A/ant']);
  assert.throws(() => mergeProgress(to, { ...snapshot, source: '__proto__' }));
  to.setItem(STORAGE_KEY, 'damaged');
  assert.throws(() => mergeProgress(to, snapshot));
  assert.equal(to.getItem(STORAGE_KEY), 'damaged');
});
