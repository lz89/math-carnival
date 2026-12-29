import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vocabulary, illustrations, letters, totalCards, makeDeck, recallMessage } from '../src/logic/englishCards.js';
import { cardKey, isKnownCard } from '../src/core/englishCollection.js';
import { pronunciationUrl } from '../src/core/cambridgePronunciation.js';
import { animalAction, createEnglishAudio } from '../src/core/englishAudio.js';

const classroom = [
  'ant|apple|alligator','bear|bird|ball','cow|cat|car','dog|duck|door','elephant|egg|red',
  'frog|fish|flower','giraffe|goose|goat','hen|horse|hat','insect|Indian|igloo','jellyfish|juice|jam',
  'kangaroo|kite|king','lion|lamp|look','monkey|moon|mouse','nightingale|nurse|nest','ox|octopus|orange',
  'pig|panda|pen','queen bee|question|quilt','rabbit|robot|run','snake|sun|see','tiger|turtle|tall',
  'duck|umbrella|underwear','dove|van|violin','swan|window|witch','fox|box|six','yak|yo-yo|yellow','zebra|zoo|zero',
];
test('Letter packs contain the classroom examples, distinct words and a picture for every card', () => {
  assert.equal(letters.join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  letters.forEach((l,i) => {
    const cards = vocabulary[l], words = cards.map(([w])=>w);
    assert.deepEqual(words.slice(0,3),classroom[i].split('|'));
    assert.ok(new Set(words).size === words.length && words.length >= 4);
    for (const [w,meaning,symbol] of cards) {
      assert.ok(meaning && w.toUpperCase().includes(l));
      assert.ok(symbol || illustrations.has(w));
    }
    assert.ok(animalAction(words[0]));
  });
  assert.equal(totalCards,109);
  for (let i=1; i<=3; i++) {
    const data=readFileSync(new URL('../src/assets/english/sheet-'+i+'.jpg',import.meta.url));
    assert.equal(data.readUInt16BE(),0xffd8);
  }
});
test('Every letter name and word has a non-silent locally packaged English pronunciation', () => {
  const words=[...letters.map(l=>'letter '+l),...Object.values(vocabulary).flat().map(([w])=>w)];
  for(const word of new Set(words)){
    const file=word.toLowerCase().replaceAll(' ','-')+'.wav';
    const data=readFileSync(new URL('../src/assets/english/voice/'+file,import.meta.url));
    assert.equal(data.toString('ascii',0,4),'RIFF');
    assert.equal(data.toString('ascii',8,12),'WAVE');
    const start=data.indexOf('data')+8;
    assert.ok(start>=16 && data.length>start+4000);
    let peak=0;
    for(let i=start; i+1<data.length; i+=2) peak=Math.max(peak,Math.abs(data.readInt16LE(i)));
    assert.ok(peak>1000,word);
  }
});
test('Word and letter draws exhaust each pack and avoid back-to-back repeats', () => {
  for(const pack of [...Object.values(vocabulary),letters]){
    const draw=makeDeck(pack,()=>.4);
    let previous;
    for(let cycle=0;cycle<3;cycle++){
      const next=Array.from({length:pack.length},draw);
      assert.deepEqual(new Set(next),new Set(pack));
      assert.notEqual(next[0],previous);
      previous=next.at(-1);
    }
  }
});
test('Recall feedback separates recognizing the letter from the number of words recalled',()=>{
  assert.match(recallMessage(false,4),/再听/);
  assert.match(recallMessage(true,2),/2 个词/);
  assert.match(recallMessage(true,3),/第 4 个/);
  assert.match(recallMessage(true,4),/4 个以上/);
});

test('The Cambridge US catalog covers every word and isolated letter, including homographs', () => {
  const words = new Set([...letters, ...Object.values(vocabulary).flat().map(([word]) => word)]);
  for (const word of words) {
    const url = pronunciationUrl(word);
    assert.match(url, /^\.\/src\/assets\/english\/cambridge-us\/[-\w]+\.mp3$/);
    const recording = readFileSync(new URL('../' + url, import.meta.url));
    assert.equal(recording.toString('ascii', 0, 3), 'ID3', word);
    assert.ok(recording.length > 1400, word);
  }
  assert.match(pronunciationUrl('A'), /a_01_00\.mp3$/);
  assert.match(pronunciationUrl('W'), /w\.mp3$/);
  assert.match(pronunciationUrl('Z'), /z\.mp3$/);
  assert.match(pronunciationUrl('dove'), /dove_01_00\.mp3$/);
  assert.equal(pronunciationUrl('unknown word'), null);
  assert.equal(cardKey('G', 'grape'), 'G/grapes');
  assert.ok(isKnownCard('G/grapes'));
});

test('Original audio buttons always retry Cambridge and the backup requires its own current action', async () => {
  const clips = [], notices = [];
  let blocked = false;
  globalThis.Audio = class {
    constructor() { clips.push(this); }
    play() {
      return blocked ? Promise.reject(new DOMException('Blocked', 'NotAllowedError')) : Promise.resolve();
    }
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  };
  let backup;
  const player = createEnglishAudio((message, action) => {
    notices.push(message);
    backup = action;
  });
  try {
    player.speak('Z');
    const first = clips.at(-1), oldError = first.onerror;
    assert.equal(first.src, pronunciationUrl('Z'));
    player.speak('dove');
    assert.equal(first.paused, true);
    oldError();
    const word = clips.at(-1);
    assert.equal(word.src, pronunciationUrl('dove'));
    word.onplaying();
    assert.ok(notices.every(message => message === ''), 'Original audio should load and play without flashing a notice');
    word.onerror();
    assert.match(notices.at(-1), /原声/);
    const previousBackup = backup;
    player.speak('dove');
    assert.equal(notices.at(-1), '', 'Retry clears the previous error immediately');
    assert.equal(clips.at(-1).src, pronunciationUrl('dove'));
    const count = clips.length;
    previousBackup();
    assert.equal(clips.length, count);
    clips.at(-1).onerror();
    backup();
    assert.match(clips.at(-1).src, /voice\/dove\.wav/);
    assert.match(notices.at(-1), /加载/);
    clips.at(-1).onerror();
    assert.match(notices.at(-1), /备用读音/);
    assert.equal(backup, undefined);
    player.speak('A');
    assert.equal(clips.at(-1).src, pronunciationUrl('A'));
    clips.at(-1).onerror();
    player.speak('C');
    assert.equal(clips.at(-1).src, pronunciationUrl('C'));
    clips.at(-1).onended();
    assert.equal(notices.at(-1), '');
    assert.equal(clips.at(-1).onerror, null);
    blocked = true;
    player.speak('Z');
    await Promise.resolve();
    assert.match(notices.at(-1), /浏览器暂未允许/);
    assert.equal(backup, undefined);
  } finally {
    player.destroy();
    delete globalThis.Audio;
  }
});
