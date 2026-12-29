import { cardKey, readSeen, rememberCard } from './core/englishCollection.js?v=2.1.0';
import { h } from './core/dom.js';
import { letters, vocabulary, totalCards, makeDeck, illustrations, recallMessage } from './logic/englishCards.js?v=1.15.0';
import { animalAction, createEnglishAudio } from './core/englishAudio.js?v=2.1.0';

const button = (label, fn, className = '') => h('button', { type:'button', className, onClick:fn }, label);
function dictionaryLink(word) {
  const headword = word === 'grapes' ? 'grape' : word.toLowerCase();
  const slug = encodeURIComponent(headword.replaceAll(' ', '-'));
  return h('a', { className: 'dictionary-link', target: '_blank', rel: 'noopener noreferrer',
    href: 'https://dictionary.cambridge.org/us/dictionary/english/' + slug + (word === 'A' ? '?q=a-a' : ''),
    'aria-label': word + '，打开剑桥词典，点 US 听美音' },
    word === 'grapes' ? '去剑桥听 grape（单数）↗' : '剑桥词典 · 点 US 听 ↗');
}

function letterTools(letter, audio) {
  return h('div', { className: 'letter-tools' },
    button('听字母 ♪', () => audio.speak(letter), 'quiet'), dictionaryLink(letter));
}

function illustration([word,, symbol]) {
  const tile = illustrations.get(word);
  if (tile) return h('span', { className:'word-picture sheet-' + tile.page, 'aria-hidden':'true',
    style:{ backgroundPosition: (tile.column * 100 / 3) + '% ' + (tile.row * 100 / 3) + '%' } });
  if (['rabbit','turtle'].includes(word)) return h('img', { className:'word-picture', alt:'', src:'./src/assets/mosaic/' + word + '.webp' });
  return h('span', { className:'word-symbol', 'aria-hidden':'true' }, symbol);
}

function spelling(word, letter) {
  return h('span', { lang:'en' }, ...Array.from(word, c =>
    c.toUpperCase() === letter ? h('mark', {}, c) : c));
}

function mountEnglish(root) {
  const seen = readSeen();
  const decks = Object.fromEntries(letters.map(l => [l, makeDeck(vocabulary[l])]));
  const randomLetter = makeDeck(letters);
  const quizLetters = makeDeck(letters);
  const notice = h('p', { className:'audio-notice', role:'status' });
  const audio = createEnglishAudio(message => { notice.textContent = message; });
  let mode = 'practice', letter = 'A', card, quiz;
  function stop() { audio.stop(); notice.textContent = ''; }
  function draw(l) {
    stop();
    letter = l;
    card = decks[l]();
    rememberCard(seen, l, card[0]);
    render();
  }
  function newQuiz() {
    stop();
    quiz = { letter: quizLetters(), stage:'recall', read:null, count:null };
    render();
  }
  function switchTo(next) {
    if (next === mode) return;
    stop();
    mode = next;
    if (next === 'quiz' && !quiz) newQuiz(); else render();
  }
  function practice() {
    const [word, meaning] = card;
    const action = animalAction(word);
    const art = illustration(card);
    const actor = h('span', { className:'actor motion-' + (action?.motion || 'nod') }, art);
    function animate() {
      // Restart the short CSS sequence on each intentional tap.
      actor.classList.remove('moving');
      void actor.offsetWidth;
      actor.classList.add('moving');
    }
    const scene = h('button', { type:'button', className:'picture-stage', 'aria-label':meaning + '，' + (action?.label || '听单词'),
      onClick:() => { animate(); if (action) audio.effect(action.effect); else audio.speak(word); } }, actor);
    actor.classList.add('moving');
    const wordCard = h('article', { className:'word-card', 'aria-label':letter + ' 的单词卡' },
      h('div', { className:'card-top' }, h('strong', { lang:'en' }, letter + letter.toLowerCase()),
        letterTools(letter, audio)),
      scene,
      h('div', { className:'word-caption', 'aria-live':'polite' },
        h('h2', {}, spelling(word, letter)), h('p', {}, meaning)),
      h('div', { className:'card-tools' }, button('▷ 听单词', () => { animate(); audio.speak(word); }, 'listen'),
        action ? button(action.label, () => { animate(); audio.effect(action.effect); }, 'quiet') : null),
      dictionaryLink(word));
    const options = letters.map(l => h('button', { type:'button', lang:'en', 'aria-pressed':String(letter === l),
      'aria-label':'抽 ' + l + ' 的词卡', onClick:() => draw(l) }, l, h('small', {}, l.toLowerCase())));
    const currentSeen = vocabulary[letter].filter(([w]) => seen.has(cardKey(letter,w))).length;
    return h('div', { className:'practice-layout' },
      h('section', { className:'card-column' }, wordCard,
        h('div', { className:'draw-actions' }, button('再抽一张 ' + letter + ' 卡 →', () => draw(letter), 'primary'),
          button('随机字母', () => draw(randomLetter()), 'secondary'))),
      h('aside', { className:'alphabet-panel' }, h('div', { className:'panel-head' }, h('h2', {}, '选个字母'), h('span', {}, 'A — Z')),
        h('div', { className:'alphabet-grid', role:'group', 'aria-label':'字母卡组' }, options),
        h('div', { className:'collection' }, h('strong', {}, letter + ' 卡组'),
          h('span', {}, '已见 ' + currentSeen + ' / ' + vocabulary[letter].length + ' 张'),
          h('progress', { value:currentSeen, max:vocabulary[letter].length, 'aria-label':letter + ' 卡组已见数量' }))));
  }

  function challenge() {
    const l = quiz.letter;
    const reveal = () => { stop(); quiz.stage = 'check'; render(); };
    const headline = h('div', { className:'quiz-letter', lang:'en' }, l, h('span', {}, l.toLowerCase()));
    if (quiz.stage === 'recall') return h('section', { className:'quiz-card' },
      h('h2', {}, '读字母，说单词'), headline,
      h('p', {}, '先读出这个字母，再说出 3 个相关单词。还能想到第 4 个吗？'),
      button('说好了，翻卡核对 →', reveal, 'primary'));
    const reference = h('div', { className:'reference-grid', 'aria-label':'参考词卡' },
      ...vocabulary[l].map(c => h('div', { className:'reference-word' },
        h('button', { type:'button', className:'mini-card', 'aria-label':'听 ' + c[0],
          onClick:() => audio.speak(c[0]) }, illustration(c), h('b', {}, spelling(c[0], l)), h('small', {}, c[1])),
        dictionaryLink(c[0]))));
    const next = button('记下这一轮', () => { quiz.stage = 'result'; render(); }, 'primary');
    function choices(title, values, field) {
      return h('fieldset', {}, h('legend', {}, title), ...values.map(([value,label]) =>
        h('label', {}, h('input', { type:'radio', name:field, checked:quiz[field] === value,
          onChange:() => { quiz[field] = value; next.disabled = quiz.read === null || quiz.count === null; } }), label)));
    }
    next.disabled = quiz.read === null || quiz.count === null;
    return h('section', { className:'quiz-card' }, h('div', { className:'panel-head' },
      h('h2', {}, l + l.toLowerCase() + ' · ' + (quiz.stage === 'result' ? '挑战结果' : '参考词卡')),
      letterTools(l, audio)),
      reference,
      quiz.stage === 'result' ? h('div', { className:'quiz-result', role:'status' },
        h('p', {}, recallMessage(quiz.read, quiz.count)), button('挑战下一个字母 →', newQuiz, 'primary')) :
        h('div', { className:'quiz-record' }, h('p', {}, '回想翻卡前的表现，请小朋友或家长记录。其他相关单词也算。'),
          choices('字母认读', [[true,'读对了'],[false,'还要练']], 'read'),
          choices('自己说出了几个不同的单词？', [[0,'0'],[1,'1'],[2,'2'],[3,'3'],[4,'4 个以上']], 'count'), next));
  }

  function render() {
    root.replaceChildren(h('div', { className:'page-head' },
      h('h1', {}, mode === 'practice' ? '字母抽卡屋' : '字母小挑战'),
      h('span', { className:'total-seen' }, '已见 ', h('b', {}, seen.size), ' / ' + totalCards + ' 张')),
      h('nav', { className:'modes', 'aria-label':'英语玩法' },
        ...[['practice','抽卡学词'],['quiz','随机认读挑战']].map(([id,label]) => h('button', { type:'button',
          'aria-pressed':String(mode === id), onClick:() => switchTo(id) }, label))),
      mode === 'practice' ? practice() : challenge(), notice);
  }
  draw(letter);
  return { destroy() { audio.destroy(); root.replaceChildren(); }, stop };
}

const english = mountEnglish(document.getElementById('english'));
window.addEventListener('pagehide', event => {
  if (event.persisted) english.stop(); else english.destroy();
});
