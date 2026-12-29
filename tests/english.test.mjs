import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vocabulary, illustrations, letters, totalCards, makeDeck, recallMessage } from '../src/logic/englishCards.js';
import { animalAction } from '../src/core/englishAudio.js';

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

test('Letters always play the single-letter clip and words prefer a natural US voice', async () => {
  const spoken = [], clips = [];
  let voices = [{ name: 'Basic', lang: 'en-US' }, { name: 'Enhanced', lang: 'en_US' }];
  globalThis.window = { speechSynthesis: { getVoices: () => voices, cancel() {},
    speak(utterance) { spoken.push(utterance); utterance.onstart(); } } };
  window.SpeechSynthesisUtterance = globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  globalThis.Audio = class {
    constructor(url) { clips.push(url); }
    play() { return Promise.resolve(); }
    pause() {}
  };
  const { createEnglishAudio } = await import('../src/core/englishAudio.js');
  const player = createEnglishAudio(assert.fail);
  try {
    player.speak('ant');
    assert.equal(spoken[0].text, 'ant');
    assert.equal(spoken[0].voice.name, 'Enhanced');
    for (const letter of letters) player.speak(letter);
    assert.equal(spoken.length, 1);
    assert.deepEqual(clips, letters.map(l => './src/assets/english/voice/letter-' + l.toLowerCase() + '.wav?v=2.1.0'));
    voices = [{ name: 'Natural', lang: 'en-US' }];
    player.speak('apple');
    assert.equal(spoken.at(-1).text, 'apple');
  } finally {
    player.destroy();
    delete globalThis.Audio; delete globalThis.SpeechSynthesisUtterance; delete globalThis.window;
  }
});
