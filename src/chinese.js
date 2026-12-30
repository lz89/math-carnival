import { forestMenu, mountForestGame } from './games/forest.js?v=2.5.0';
import { forestGames } from './logic/forestGames.js?v=2.5.0';
import { h } from './core/dom.js';
import { lessons, shelves, shelfNames } from './logic/larkLessons.js?v=2.3.0';
import { levels, firstWords, availableLevels, dailyLesson, drawLesson, readPractice, recordPractice } from './logic/larkPractice.js?v=2.3.0';
import { sceneNames, createLarkScene } from './games/larkScenes.js?v=2.3.0';
import { passageParagraphs, passageRecording } from './logic/larkReading.js?v=2.4.0';

const stageNames = { read: '整篇朗读', cue: '看图接句', solo: '整篇独背' };
const childNotes = {
  solo: '这次你从头到尾自己背下来了！', pause: '想了一会儿，你自己接上了！',
  prompt: '借一点提示，你把课文接上了。', learning: '我们找到下次要练的地方啦。',
  practice: '今天开口练过啦，下次再来讲给我听。',
};
const action = (text, click, kind = 'lark-light', attrs = {}) =>
  h('button', { type: 'button', className: kind, onClick: click, ...attrs }, text);
const art = (icon, css = '') => h('span', { className: css, 'aria-hidden': 'true' }, icon);
const illustration = (card, className = '') => h('img', {
  src: './src/assets/lark/' + card.id + '.jpg?v=2.4.1', alt: '', className, loading: 'lazy',
});
const lessonLink = (item, label, css) => h('a', { className: css, href: '#' + item.id }, label);
const levelName = id => levels.find(level => level.id === id)?.label ?? '练过一遍';

function mount(root) {
  let forest, item, mode, index, shown, hints, selectedHint, visibleHint, result, audio;
  let shelf = 0, previousDraw, storageMessage = '', records = {};
  function refreshRecords() {
    try { records = readPractice(localStorage); }
    catch { storageMessage = '浏览器暂时无法读取练习记录，仍可继续练习。'; }
  }
  function stopAudio() {
    if (!audio) return;
    audio.onplay = audio.onpause = audio.onended = audio.onerror = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio = null;
  }
  function narration() {
    const status = h('span', { className: 'voice-status', role: 'status' });
    const player = h('audio', { preload: 'none', src: passageRecording(item) });
    audio = player;
    const label = '▶ 听整篇朗读';
    let attempt = 0;
    function failed() {
      if (audio !== player) return;
      button.textContent = label;
      status.textContent = '录音暂时未能播放，点一下再试试。';
    }
    const button = action(label, () => {
      const currentAttempt = ++attempt;
      if (!player.paused) { player.pause(); return; }
      status.textContent = '';
      if (player.error) player.load();
      player.play().catch(() => {
        if (currentAttempt === attempt) failed();
      });
    }, 'lark-listen');
    player.onplay = player.onpause = player.onended = () => {
      if (player.error || status.textContent) button.textContent = label;
      else if (player.ended) button.textContent = '↻ 再听一遍';
      else if (!player.paused) button.textContent = 'Ⅱ 暂停朗读';
      else button.textContent = player.currentTime > 0 ? '▶ 继续朗读' : label;
    };
    player.onerror = failed;
    return h('div', { className: 'voice-control' }, player, button, status);
  }
  function navigate(event) {
    forest?.destroy(); forest = null;
    stopAudio(); refreshRecords();
    const game = forestGames.find(entry => location.hash === '#' + entry.id);
    item = lessons.find(card => '#' + card.id === location.hash);
    if (item) shelf = shelves.findIndex(cards => cards.includes(item));
    mode = 'read'; index = 0; shown = false; hints = 0; result = null;
    if (game) forest = mountForestGame(root, game);
    else render();
    if (event) { root.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  function enter(next) {
    mode = next; index = 0; shown = false;
    if (next === 'solo') { hints = 0; selectedHint = 0; visibleHint = ''; }
    render();
    root.focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start' });
  }
  function switchLine(n) { index = n; shown = false; render(); }
  function save(level) {
    try {
      records = recordPractice(localStorage, item.id, level);
      storageMessage = '';
    } catch { storageMessage = '本次练习未能保存到浏览器。'; }
    result = level; mode = 'result'; render();
  }
  function parentJournal() {
    const rows = lessons.filter(card => records[card.id]).sort((a, b) => records[b.id].at - records[a.id].at);
    return h('details', { className: 'lark-journal' }, h('summary', {}, '家长练习记录'),
      rows.length ? h('ul', {}, rows.map(card => h('li', {}, lessonLink(card, card.title, 'journal-link'),
        h('span', {}, new Date(records[card.id].at).toLocaleDateString('zh-CN') + ' · ' + levelName(records[card.id].level))))) :
        h('p', {}, '孩子背完一篇后，可以在这里查看最近一次的表现。'));
  }
  function tile(card) {
    const record = records[card.id];
    let note = sceneNames[card.id] || card.credit || '整篇朗读';
    if (record) note = record.independent ? '曾独立背出 ✓' : '已练习 · 再来一次';
    return h('a', { className: 'lesson-tile', href: '#' + card.id }, card.lines.length ? illustration(card, 'tile-art') : art(card.icon, 'tile-art'),
      h('span', { className: 'tile-copy' }, h('strong', {}, card.title), h('small', {}, note)), art('›', 'tile-arrow'));
  }
  function library() {
    const today = dailyLesson();
    const deck = shelves[shelf];
    return [h('section', { className: 'lark-cover' },
      h('div', { className: 'cover-panel' }, h('h1', {}, '百灵故事林'), h('p', {}, '来读一首诗，听一对近音，或去树林里找字。'),
        lessonLink(today, '练今日一篇 →', 'lark-primary'), h('small', {}, '今日篇目 · ' + today.title)),
      h('img', { className: 'library-cover-art', src: './src/assets/lark/lark-garden.jpg', alt: '' })),
      forestMenu(),
      h('section', { className: 'lark-library' }, h('div', { className: 'library-heading' }, h('h2', {}, '课文小百灵 · 背诵书架'),
        action('抽一篇 ↻', () => { const card = drawLesson(deck, previousDraw); previousDraw = card.id; location.hash = card.id; })),
      h('div', { className: 'shelf-tabs', 'aria-label': '选择书架' }, shelves.map((cards, i) =>
        action(shelfNames[i] + ' · ' + cards.length, () => { shelf = i; render(); }, 'shelf-tab', { 'aria-pressed': String(shelf === i) }))),
      shelf === 2 && h('p', { className: 'shelf-note' }, '从《日有所诵》抽题。打开自己的书读熟，合上书再背。'),
      h('div', { className: 'lesson-grid' }, deck.map(tile))),
      parentJournal()];
  }
  function practiceHeader() {
    return h('header', { className: 'practice-heading' }, h('a', { href: '#library', className: 'shelf-back' }, '← 回书架'),
      h('div', {}, h('p', { className: 'lark-kicker' }, '课文小百灵 · ' + shelfNames[shelf]), h('h1', {}, item.title),
        item.credit && h('small', {}, item.credit)));
  }
  function steps() {
    const keys = item.lines.length ? ['read', 'cue', 'solo'] : ['read', 'solo'];
    return h('nav', { className: 'stage-tabs', 'aria-label': '练习方式' }, keys.map((key, i) => {
      const current = key === mode || (key === 'solo' && mode === 'judge') || (key === 'cue' && mode === 'scene');
      return action((i + 1) + ' · ' + (!item.lines.length && key === 'read' ? '打开纸书' : stageNames[key]),
        () => enter(key), 'stage-tab', { 'aria-current': current ? 'step' : null, disabled: key === mode });
    }));
  }
  function bookRead() {
    return h('section', { className: 'practice-sheet paper-card' }, art(item.icon, 'clue-icon'),
      h('h2', {}, '翻开《日有所诵》'), h('p', {}, '找到《' + item.title + '》，和家人一起读一遍。读熟后，把书合上。'),
      action('合上书，开始背', () => enter('solo'), 'lark-primary'));
  }
  function progressStrip() {
    return h('div', { className: 'line-progress', 'aria-hidden': 'true' }, item.lines.map((_, i) =>
      h('i', { className: i <= index ? 'filled' : '' })));
  }
  function passage() {
    return h('div', { className: 'passage-text' }, passageParagraphs(item).map(text => h('p', {}, text)));
  }
  function sceneLink() {
    return sceneNames[item.id] && action('玩一玩 · ' + sceneNames[item.id], () => enter('scene'), 'scene-link');
  }
  function reading() {
    return h('section', { className: 'practice-sheet reading-sheet', 'aria-label': '整篇朗读' },
      narration(), illustration(item, 'reading-art'), passage(),
      h('div', { className: 'reading-actions' },
        action('合上书，试着背', () => enter('solo'), 'lark-primary'), sceneLink()));
  }
  function pictureClues() {
    const clue = item.lines[index], last = index === item.lines.length - 1;
    return h('section', { className: 'practice-sheet' },
      h('div', { className: 'scene-legend' }, h('strong', {}, '看线索，说下一句'), h('span', {}, (index + 1) + ' / ' + item.lines.length)),
      progressStrip(), h('div', { className: 'clue-window' }, illustration(item)),
      h('div', { className: 'clue-caption' }, art(clue.picture, 'clue-symbol'),
        h('h2', { className: 'clue-question', 'aria-live': 'polite' }, clue.cue)),
      shown ? h('p', { className: 'recite-line revealed-line' }, clue.text) : action('说好了，翻开对一对', () => { shown = true; render(); }),
      h('div', { className: 'turn-actions' }, action('上一句', () => switchLine(index - 1), 'lark-light', { disabled: index === 0 }),
        action(last ? '合上图，整篇背' : '下一句 →', () => last ? enter('solo') : switchLine(index + 1), 'lark-primary')),
      sceneLink());
  }
  function solo() {
    const cueSelect = h('select', { 'aria-label': '需要提示的句子', onChange: e => {
      selectedHint = Number(e.target.value); visibleHint = ''; hintLine.textContent = ''; hintButton.textContent = '看这句开头';
    } }, item.lines.map((_, i) => h('option', { value: i, selected: selectedHint === i }, '第 ' + (i + 1) + ' 句')));
    const hintLine = h('p', { className: 'hint-line', role: 'status' }, visibleHint);
    const hintCount = h('small', {}, '本轮已看 ' + hints + ' 次');
    const hintButton = action('看这句开头', () => {
      if (visibleHint) {
        visibleHint = '';
      } else {
        hints++;
        visibleHint = firstWords(item.lines[selectedHint].text);
      }
      hintLine.textContent = visibleHint;
      hintButton.textContent = visibleHint ? '收起句首' : '看这句开头';
      hintCount.textContent = '本轮已看 ' + hints + ' 次';
    });
    return h('section', { className: 'practice-sheet solo-sheet' }, art('📕', 'closed-book'),
      h('h2', {}, '现在，整篇背给家人听'), h('p', {}, '从第一句开始。慢慢想，家人会等你。'),
      action('背好了，请家人听评', () => { mode = 'judge'; render(); }, 'lark-primary'),
      item.lines.length > 0 && h('details', { className: 'hint-box' }, h('summary', {}, '我想看一点提示'),
        h('div', { className: 'hint-controls' }, cueSelect, hintButton), hintLine, hintCount),
      !item.lines.length && h('small', {}, '需要时，请家人从纸书里提示句首。'));
  }
  function judge() {
    const choices = availableLevels(hints);
    return h('section', { className: 'practice-sheet judge-sheet' }, h('h2', {}, '请家人记下这一次'),
      h('p', {}, '按刚才整篇背诵的表现选择，也算上家人口头给的提示。'),
      hints > 0 && h('p', { className: 'hint-note' }, '这轮看过 ' + hints + ' 次句首提示。'),
      h('div', { className: 'judge-options' }, choices.map(({ id, mark, label }) =>
        action([h('strong', {}, mark), ' ' + label], () => save(id)))),
      action('只记练习，下次再评', () => save('practice'), 'scene-link'),
      item.lines.length > 0 && h('details', { className: 'whole-text' }, h('summary', {}, '家长核对原文'), passage()));
  }
  function finish() {
    return h('section', { className: 'practice-sheet result-sheet' }, art('🪶', 'clue-icon'),
      h('h2', {}, childNotes[result]), h('p', {}, '睡前还可以再背一遍《' + item.title + '》。'),
      action('再背一次', () => enter('solo'), 'lark-primary'), h('a', { href: '#library', className: 'lark-light' }, '回书架'));
  }
  function render() {
    stopAudio();
    if (!item) { root.replaceChildren(...library()); }
    else {
      let panel;
      if (mode === 'solo') panel = solo();
      else if (mode === 'judge') panel = judge();
      else if (mode === 'result') panel = finish();
      else if (mode === 'cue') panel = pictureClues();
      else if (mode === 'scene') panel = createLarkScene(item, () => enter('solo'));
      else panel = item.lines.length ? reading() : bookRead();
      root.replaceChildren(practiceHeader(), ...(mode === 'result' ? [] : [steps()]), panel);
    }
    if (storageMessage) root.append(h('p', { role: 'status' }, storageMessage));
  }
  window.addEventListener('hashchange', navigate);
  navigate();
  return { destroy() { forest?.destroy(); stopAudio(); window.removeEventListener('hashchange', navigate); } };
}

const root = document.querySelector('#lark');
let app = mount(root);
window.addEventListener('pagehide', () => app.destroy());
window.addEventListener('pageshow', event => { if (event.persisted) app = mount(root); });
