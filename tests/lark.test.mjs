import assert from 'node:assert/strict';
import test from 'node:test';
import { statSync } from 'node:fs';
import { lessons, shelves } from '../src/logic/larkLessons.js';
import { passageParagraphs, passageRecording } from '../src/logic/larkReading.js';
import { availableLevels, dailyLesson, drawLesson, firstWords, practiceKey, recordPractice, readPractice } from '../src/logic/larkPractice.js';
import { exportProgress, mergeProgress } from '../src/core/transfer.js';

function memory() {
  const values = new Map();
  return { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
}

test('Each source passage has its original text in order, picture clues and a whole recording', () => {
  assert.deepEqual(shelves.map(s => s.length), [9, 8, 5]);
  assert.equal(new Set(lessons.map(l => l.id)).size, 22);
  for (const lesson of lessons) {
    const paragraphs = passageParagraphs(lesson);
    const recording = passageRecording(lesson);
    if (shelves[2].includes(lesson)) {
      assert.deepEqual(paragraphs, []);
      assert.equal(recording, null);
      continue;
    }
    assert.ok(paragraphs.every(p => p.trim()));
    assert.equal(paragraphs.join('').replaceAll('\n', ''), lesson.lines.map(line => line.text).join(''));
    assert.ok(statSync(new URL('../' + recording, import.meta.url)).size > 10000);
    assert.ok(statSync(new URL('../src/assets/lark/' + lesson.id + '.jpg', import.meta.url)).size > 1000);
    assert.ok(lesson.lines.length >= 3);
    for (const { picture, cue, text } of lesson.lines) {
      assert.ok(picture && cue && text);
      assert.ok(firstWords(text).replace(/……$/, '').length < text.length);
    }
  }
  const snow = lessons.find(l => l.id === 'snow');
  assert.equal(snow.lines.slice(2, 6).map(l => l.text).join(''), '小鸡画竹叶，小狗画梅花，小鸭画枫叶，小马画月牙。');
  assert.equal(lessons.find(l => l.id === 'tails').lines.length, 12);
  assert.deepEqual(passageParagraphs(lessons.find(l => l.id === 'tails')).map(p => p.split('\n').length), [3,3,3,3]);
  assert.equal(passageParagraphs(lessons.find(l => l.id === 'autumn')).length, 3);
});

test('A daily passage stays available at bedtime, and drawing avoids immediate repeats', () => {
  const morning = new Date(2027, 0, 7, 8);
  assert.equal(dailyLesson(morning), dailyLesson(new Date(2027, 0, 7, 22)));
  const cycle = Array.from({ length: 17 }, (_, i) => dailyLesson(new Date(2027, 0, 7 + i)).id);
  assert.equal(new Set(cycle).size, 17);
  for (const deck of shelves) for (const prev of deck) {
    assert.notEqual(drawLesson(deck, prev.id, () => 0), prev);
    assert.ok(deck.includes(drawLesson(deck, prev.id, () => .999)));
  }
});

test('Bare recitation never awards an independent grade for a prompted attempt', () => {
  assert.deepEqual(availableLevels(0).map(l => l.mark), ['A+', 'A', 'B', 'C']);
  assert.deepEqual(availableLevels(1).map(l => l.mark), ['B','C']);
  assert.deepEqual(availableLevels(2).map(l => l.mark), ['B','C']);
  assert.deepEqual(availableLevels(3).map(l => l.mark), ['C']);
  assert.equal(firstWords('鹅，鹅，鹅，'), '鹅……');
  assert.equal(firstWords('啊！秋天来了！'), '啊！……');
});

test('Chinese records survive reload, merge repeatedly, and accept older transfer files', () => {
  const a = memory(), b = memory();
  recordPractice(a, 'snow', 'solo', 1);
  recordPractice(a, 'snow', 'pause', 3);
  recordPractice(b, 'snow', 'learning', 4);
  recordPractice(b, 'sea', 'practice', 2);
  recordPractice(a, 'moon', 'prompt', 5);
  const data = exportProgress(a);
  for (let i = 0; i < 2; i++) mergeProgress(b, data);
  assert.deepEqual(readPractice(b), {
    snow: { at: 4, level: 'learning', independent: true }, moon: { at: 5, level: 'prompt', independent: false },
    sea: { at: 2, level: 'practice', independent: false },
  });
  const old = { ...data }; delete old.recitations;
  const before = b.getItem(practiceKey); mergeProgress(b, old);
  assert.equal(b.getItem(practiceKey), before);
  assert.throws(() => mergeProgress(b, { ...old, recitations: { moon: { level: 'bogus' } } }));
  assert.equal(b.getItem(practiceKey), before);
});
