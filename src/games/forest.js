import { toneLabels } from '../logic/forestTones.js?v=2.6.0';
import { h } from '../core/dom.js';
import { shuffleArray } from '../logic/classifierLogic.js';
import { forestGames, newRound, roundPool } from '../logic/forestGames.js?v=2.6.0';
import { forestLessons, wordRecording } from '../logic/forestLessons.js?v=2.6.0';
import { cardKey, readForest, saveForest } from '../logic/forestProgress.js?v=2.6.0';

const button = (text, onClick, className = 'lark-light', attrs = {}) =>
  h('button', { type: 'button', className, onClick, ...attrs }, text);
const primary = (text, click) => button(text, click, 'lark-primary');
const icon = (text, cls = '') => h('span', { className: cls, 'aria-hidden': 'true' }, text);
const back = () => h('a', { href: '#library', className: 'shelf-back' }, '← 回语文乐园');

export function forestMenu() {
  return h('section', { className: 'forest-menu', 'aria-label': '语文小游戏' },
    forestGames.map(game => h('a', { href: '#' + game.id, className: 'forest-link ' + game.color },
      icon(game.symbol, 'forest-symbol'), h('div', {}, h('strong', {}, game.title), h('small', {}, game.intro)), icon('›'))),
    h('a', { href: '#rhymeshelf', className: 'forest-link fern' },
      icon('📖', 'forest-symbol'), h('div', {}, h('strong', {}, '日有所诵'), h('small', {}, '听五首童谣，看图接句，合上书自己背。')), icon('›')));
}

export function mountForestGame(root, game) {
  const id = game.id;
  let group = id === 'radicals' ? '课本第 110 页' : '', deck = [], index = 0, missed = [], phase = 'intro', player, voiceControl, live = true;
  let choices, selected, revealed, done, helped, lastMiss, note, saved, storageNote = '';
  try { saved = new Set(readForest(localStorage)); } catch { saved = new Set(); }
  const current = () => deck[index];

  function stopAudio() {
    if (!player) return;
    player.onerror = player.onended = null;
    player.pause(); player.removeAttribute('src'); player.load(); player = null;
  }
  function listen(word) {
    if (voiceControl) return voiceControl;
    const status = h('span', { className: 'forest-audio-note', role: 'status' });
    const play = button('▶ 听读音', () => {
      stopAudio();
      status.textContent = '';
      const voice = new Audio(wordRecording(word));
      player = voice;
      const fail = () => {
        if (!live || player !== voice) return;
        status.replaceChildren('读音没播出来，可以再点一次。');
        if (id === 'sounds') status.append(button('看词语提示', () => {
          helped = true;
          status.textContent = '词语是「' + word + '」，试试把它拼出来。';
        }, 'scene-link'));
      };
      voice.onerror = fail;
      voice.play().catch(fail);
    }, 'lark-listen');
    voiceControl = h('div', { className: 'forest-voice' }, play, status);
    return voiceControl;
  }
  function begin(cards) {
    deck = cards; index = 0; missed = []; phase = 'play'; prepare();
  }
  function prepare() {
    stopAudio(); voiceControl = null;
    const card = current();
    note = ''; lastMiss = ''; revealed = false; done = false; helped = false; selected = [];
    if (id === 'sounds') choices = shuffleArray(card.options);
    if (id === 'bridge') choices = shuffleArray([...card.parts, ...card.extras]);
    if (id === 'radicals') {
      const examples = [...card.examples];
      if (examples.length === 1) examples.push(shuffleArray(card.family.slice(1))[0]);
      choices = shuffleArray([...examples, ...shuffleArray(card.others).slice(0, 2)]);
    }
    render(true);
  }
  function advance() {
    if (helped) missed.push(current());
    const key = cardKey(id, current());
    saved.add(key);
    try { saveForest(localStorage, [key]); storageNote = ''; }
    catch { storageNote = '浏览器这次没能保存记录。'; }
    index++;
    if (index < deck.length) prepare();
    else { stopAudio(); voiceControl = null; phase = 'result'; render(true); }
  }
  function next() { return primary(index === deck.length - 1 ? '看这一轮的收获' : '下一张 →', advance); }
  function feedback(message, success = false) {
    return h('p', { className: 'forest-note' + (success ? ' success' : ''), role: 'status' }, message);
  }
  function flip() {
    revealed = true; render(true);
  }
  function oral() {
    const card = current();
    return [h('p', {}, '看拼音，把词读给家人听。'),
      h('div', { className: 'forest-flash' }, h('strong', { lang: 'zh-Latn', className: 'forest-spelling' }, card.pinyin),
        revealed && h('span', { className: 'forest-word' }, card.word)),
      revealed ? [listen(card.word), h('p', {}, '刚才读得怎么样？'),
        h('div', { className: 'forest-actions' }, primary('我自己读出来了', advance),
          button('还想再练', () => { helped = true; advance(); }))] : primary('读好了，翻卡', flip)];
  }
  function chooseAnswer(value) {
    if (done || selected.includes(value)) return;
    selected.push(value);
    done = value === current().answer;
    lastMiss = done ? '' : value;
    if (!done) helped = true;
    if (id === 'tones') {
      note = done ? current().syllable + ' · ' + value : '再看一眼头顶的调号，试着用手比一比。';
    } else {
      note = done ? '点亮啦！' + current().word + ' · ' + value : '再听一遍，留心' + current().group + '。';
    }
    render();
  }
  function choiceButtons(options) {
    return h('div', { className: 'forest-choices ' + (id === 'tones' ? 'tone-choices' : 'sound-choices') }, options.map(value =>
      button(value, () => chooseAnswer(value), 'forest-choice', {
        disabled: done || selected.includes(value), 'data-match': done && value === current().answer ? 'yes' : null,
        'data-retry': selected.includes(value) && value !== current().answer ? 'yes' : null,
      })));
  }
  function singTone() {
    return [h('p', {}, '大声读一读，这是第几声？'),
      h('div', { className: 'forest-flash' }, h('strong', { className: 'forest-spelling' }, current().syllable)),
      choiceButtons(toneLabels), feedback(note, done), done && next()];
  }
  function listening() {
    return [h('p', {}, '听听小鸟说了什么，再点亮对应的拼音。'),
      h('div', { className: 'forest-night' + (done ? ' lit' : '') }, icon(done ? '✦　✦　✦' : '✧　✧　✧', 'fireflies'), listen(current().word)),
      choiceButtons(choices), feedback(note, done), done && h('p', { className: 'forest-tip' }, current().hint), done && next()];
  }
  function place(value) {
    if (done || selected.includes(value)) return;
    const card = current();
    lastMiss = '';
    if (value === card.parts[selected.length]) {
      selected.push(value); done = selected.length === card.parts.length;
      note = done ? '接通啦！' + card.glyph + ' 读 ' + card.answer + '。' : '接上了，再放下一块。';
    } else { helped = true; lastMiss = value; note = card.hint; }
    render();
  }
  function building() {
    const card = current();
    return [h('p', {}, card.group + ' · ' + (card.parts.length === 1 ? '选出整块音节木板。' : '依次选木板，把这个字拼出来。')),
      h('div', { className: 'forest-target' }, h('small', {}, '「' + card.word + '」的'), h('strong', {}, card.glyph), listen(card.word)),
      h('div', { className: 'forest-stream', 'aria-label': '已放置的木板' }, h('span', { className: 'forest-bank' }, selected.length === 0 && icon('🐦', 'bridge-bird')), card.parts.map((_, i) =>
        h('span', { className: 'plank' + (selected[i] ? ' placed' : '') }, selected[i] || '·',
          !done && selected.length === i + 1 && icon('🐦', 'bridge-bird'))),
        h('span', { className: 'forest-bank' }, icon('⚑'), done && icon('🐦', 'bridge-bird'))),
      done && card.parts.join('') !== card.answer && h('p', {}, card.parts.join(' + ') + ' → ' + card.answer + '。' + card.hint),
      h('div', { className: 'forest-choices' }, choices.map(value => button(value, () => place(value), 'forest-choice', {
        disabled: done || selected.includes(value), 'data-match': selected.includes(value) ? 'yes' : null, 'data-retry': lastMiss === value ? 'yes' : null,
      }))), feedback(note, done), done && next()];
  }
  function investigate(value) {
    if (done || selected.includes(value)) return;
    const card = current();
    lastMiss = '';
    if (!card.family.includes(value)) { helped = true; lastMiss = value; note = '看看字形，再找找「' + card.sign + '」藏在哪里。'; }
    else {
      selected.push(value); done = selected.length === 2;
      note = done ? card.name + '的伙伴还有「' + card.family.filter(ch => !selected.includes(ch)).join('」「') + '」。' : '找到一个啦，再找一个！';
    }
    render();
  }
  function detective() {
    const card = current();
    return [h('p', {}, revealed ? '在下面找出两个带这个偏旁的字。' : '先说偏旁的名字，再说两个带它的字。'),
      h('div', { className: 'forest-radical' }, h('strong', {}, card.sign), revealed && h('span', {}, card.name)),
      revealed ? [h('p', { className: 'forest-found' }, '已找到 ' + selected.length + ' / 2 个'), h('div', { className: 'forest-choices radical-choices' }, choices.map(value =>
        button(value, () => investigate(value), 'forest-choice', { disabled: done || selected.includes(value), 'data-match': selected.includes(value) ? 'yes' : null, 'data-retry': lastMiss === value ? 'yes' : null }))),
        feedback(note, done),
        done && [h('p', {}, '请家人回想，翻卡前说出来了吗？'), h('div', { className: 'forest-actions' },
          primary('说出名字和两个字', advance), button('还想再练', () => { helped = true; advance(); }))]] :
        primary('说好了，翻卡找伙伴', flip)];
  }
  function groups() {
    if (id === 'radicals') return ['课本第 110 页', '左栏', '右栏', '拓展'].map(key => [key, key]);
    if (id === 'pinyin' || id === 'tones') return forestLessons.map(row => [String(row.number), '第 ' + row.number + ' 课 · ' + row.sounds]);
    return [...new Set(roundPool(id).map(card => card.group).filter(Boolean))].map(key => [key, key]);
  }
  function radicalTable() {
    const rows = roundPool('radicals', '课本第 110 页');
    return h('details', { className: 'forest-table' }, h('summary', {}, '课本第 110 页 · 点一个偏旁单独练'),
      h('div', {}, rows.map(card => button([h('strong', {}, card.sign), h('span', {}, card.name),
        h('small', {}, card.examples)], () => begin([card]), 'lark-light'))));
  }
  function intro() {
    const options = groups();
    const pool = roundPool(id, group);
    const count = Math.min(pool.length, id === 'pinyin' && group ? 8 : 5);
    const practiced = pool.filter(card => saved.has(cardKey(id, card))).length;
    return [h('div', { className: 'forest-start' },
      h('img', { src: './src/assets/lark/' + game.art + '.jpg', alt: '' }),
      h('div', {}, h('p', {}, game.intro), options.length > 0 && h('label', { className: 'forest-select' },
        id === 'pinyin' || id === 'tones' ? '选一课' : '想练什么', h('select', { onChange: e => { group = e.target.value; render(); root.querySelector('select').focus(); } },
          [['', '混合练习'], ...options].map(([value, label]) => h('option', { value, selected: value === group }, label)))),
        primary('开始玩 · ' + count + ' 张', () => begin(newRound(id, group))),
        h('small', {}, '这一组已练 ' + practiced + ' / ' + pool.length + ' 张'))), id === 'radicals' && radicalTable()];
  }
  function result() {
    const activity = id === 'pinyin' && forestLessons.find(row => String(row.number) === group)?.activity;
    return [icon('🪶', 'forest-finish-icon'), h('h2', {}, '收好这一轮的羽毛'),
      h('p', {}, '练完 ' + deck.length + ' 张' + (missed.length ? '，还有 ' + missed.length + ' 张值得再试试。' : '，每一张都顺利过关啦！')),
      missed.length > 0 && h('p', { className: 'forest-review-words' }, missed.map(card => card.word || card.sign || card.syllable).join(' · ')),
      h('div', { className: 'forest-actions' }, missed.length > 0 && primary('只练这几张', () => begin(shuffleArray(missed))),
        button('再抽一轮', () => begin(newRound(id, group))), button('重新选关', () => { phase = 'intro'; render(true); })),
      activity && h('p', { className: 'forest-life' }, '今天去找找　' + activity), storageNote && feedback(storageNote)];
  }
  function render(focus = false) {
    const previous = root.contains(document.activeElement) ? document.activeElement.textContent : '';
    const screens = { pinyin: oral, tones: singTone, sounds: listening, bridge: building, radicals: detective };
    root.replaceChildren(h('div', { className: 'forest-page ' + game.color }, back(),
      h('header', { className: 'forest-heading' }, icon(game.symbol, 'forest-symbol'), h('h1', {}, game.title)),
      h('section', { className: 'forest-board', tabindex: '-1', 'aria-label': game.title },
        phase === 'play' ? [h('div', { className: 'forest-round' }, h('span', {}, '第 ' + (index + 1) + ' / ' + deck.length + ' 张'),
          h('progress', { value: index + 1, max: deck.length, 'aria-label': '本轮进度' })), ...screens[id]()] :
          phase === 'intro' ? intro() : result())));
    if (focus) root.querySelector('.forest-board').focus({ preventScroll: true });
    else if (previous && phase === 'play') {
      const buttons = [...root.querySelectorAll('button:enabled')];
      const target = buttons.find(b => b.textContent === previous) ||
        (done && root.querySelector('.lark-primary')) || root.querySelector('.forest-choice:enabled');
      target?.focus({ preventScroll: true });
    }
  }
  render();
  return { destroy() { live = false; stopAudio(); } };
}
