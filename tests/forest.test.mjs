import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { forestLessons, wordBank, wordRecording } from '../src/logic/forestLessons.js';
import { forestGames, roundPool, newRound, bridge, sounds, radicals } from '../src/logic/forestGames.js';
import { cleanForest, saveForest, readForest, forestKey, cardKey } from '../src/logic/forestProgress.js';
import { exportProgress, mergeProgress } from '../src/core/transfer.js';

test('Each supplied lesson has eight spoken word cards and a playable full lesson', () => {
  assert.deepEqual(forestLessons.map(row => row.number), Array.from({ length: 14 }, (_, i) => i + 1));
  assert.equal(wordBank.size, 110);
  for (const row of forestLessons) {
    const deck = newRound('pinyin', String(row.number));
    assert.equal(deck.length, 8);
    assert.deepEqual(new Set(deck), new Set(row.words));
    for (const item of deck) {
      assert.equal(item.pinyin.split(' ').length, [...item.word].length);
      assert.equal(wordBank.get(item.word).pinyin, item.pinyin);
      assert.ok(statSync(new URL('../' + wordRecording(item.word), import.meta.url)).size > 3000);
    }
  }
});
test('Rounds have unique cards and the listening and construction choices have one solution', () => {
  for (const { id } of forestGames) {
    assert.equal(newRound(id).length, 5);
    const pool = roundPool(id), keys = pool.map(card => cardKey(id, card));
    assert.equal(new Set(keys).size, pool.length);
    assert.deepEqual(cleanForest(keys), keys);
  }
  for (const card of sounds) {
    assert.equal(card.answer, wordBank.get(card.word).pinyin);
    assert.equal(card.options.length, new Set(card.options).size);
    assert.ok(card.options.includes(card.answer));
    assert.ok(card.options.every(pinyin => pinyin.split(' ').length === [...card.word].length));
  }
  for (const card of bridge) {
    const tiles = [...card.parts, ...card.extras];
    assert.equal(tiles.length, new Set(tiles).size);
    const answer = card.parts.join('').replace(/^([jqx])ü/, '$1u');
    assert.equal(answer, card.answer);
    assert.equal(card.parts.length, ({ 两拼: 2, 三拼: 3, 整体认读: 1, 特殊韵母: 1 })[card.group]);
  }
  for (const card of radicals) assert.equal(new Set([...card.family, ...card.others]).size, 8);
});
test('Forest progress survives reimport, merges disjoint cards and accepts earlier progress files', () => {
  function memory() {
    const map = new Map();
    return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
  }
  const old = memory(), fresh = memory();
  saveForest(old, ['sounds/紫色', 'pinyin/大米']);
  saveForest(fresh, ['radicals/氵']);
  const data = exportProgress(old);
  for (let i = 0; i < 2; i++) mergeProgress(fresh, data);
  assert.deepEqual(readForest(fresh), ['radicals/氵', 'sounds/紫色', 'pinyin/大米']);
  const previous = { ...data }; delete previous.forest;
  mergeProgress(fresh, previous);
  assert.equal(readForest(fresh).length, 3);
  assert.throws(() => mergeProgress(fresh, { ...data, forest: {} }));
  fresh.setItem(forestKey, 'bad');
  assert.throws(() => saveForest(fresh, ['pinyin/大米']));
  assert.equal(fresh.getItem(forestKey), 'bad');
});

test('Page 110 preserves all 29 signs and examples alongside the earlier extra card', () => {
  const page = roundPool('radicals', '课本第 110 页');
  assert.equal(page.map(card => card.sign).join(''), '亻八人⺈勹丷讠阝土扌艹口囗彡犭夂门氵宀辶女纟木日月灬禾穴⺮');
  assert.equal(page.map(card => card.examples).join(''), '作件公今会兔包句关前说话院地把打莲花叶喝国回影彩狗夏冬闪问江流家它进这奶妹绿红树桥晚明朋点秋和空笔答');
  assert.deepEqual(cleanForest(['radicals/虫', 'radicals/氵']), ['radicals/虫', 'radicals/氵']);
  for (const row of page) assert.ok([...row.examples].every(ch => row.family.includes(ch)));
});

test('Tone rounds cover every sheet and preserve the umlaut when determining the tone', () => {
  for (const row of forestLessons) {
    const group = String(row.number);
    const cards = roundPool('tones', group);
    assert.ok(cards.length >= 5);
    assert.ok(cards.every(card => card.answer));
    assert.equal(newRound('tones', group).length, 5);
  }
  for (const [syllable, label] of [['ǖ','一'], ['ǘ','二'], ['ǚ','三'], ['ǜ','四'], ['è','四'], ['é','二']]) {
    assert.equal(roundPool('tones').find(card => card.syllable === syllable).answer[0], label);
  }
});
