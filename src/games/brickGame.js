import { h, createSvgFromStatic } from '../core/dom.js';
import { createBrickRound, selectBrick, layBrick, resetBrickRepair, readyToCheck, checkBridge } from '../logic/brickLogic.js?v=1.10.1';

const motifs = {
  sun: ['太阳', '#ffd36b', '#86541e', '<circle cx="16" cy="16" r="6"/><path d="M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3M6 26l3-3M23 9l3-3" fill="none" stroke-width="2.5"/>'],
  leaf: ['叶子', '#a5d59c', '#315e42', '<path d="M5 24Q2 5 28 4Q29 26 9 26Z"/><path d="M6 28L22 10" fill="none" stroke="#eaf3ce" stroke-width="2"/>'],
  drop: ['水滴', '#9edbe7', '#2c627c', '<path d="M16 2Q13 9 7 16Q1 29 16 30Q30 29 26 18Z"/><path d="M10 20q-1 5 4 6" fill="none" stroke="#daf6f4" stroke-width="2"/>'],
  flower: ['小花', '#efa9bb', '#913f61', '<g><circle cx="16" cy="9" r="6"/><circle cx="23" cy="15" r="6"/><circle cx="20" cy="23" r="6"/><circle cx="11" cy="23" r="6"/><circle cx="8" cy="14" r="6"/></g><circle cx="16" cy="16" r="4" fill="#ffe9b4"/>'],
  star: ['星星', '#cbb9e4', '#625081', '<path d="m16 2 4.2 8.8 9.7 1.4-7 6.9 1.6 9.7L16 24l-8.5 4.8 1.6-9.7-7-6.9 9.7-1.4z"/>'],
  moon: ['月亮', '#c0c9f1', '#494473', '<path d="M23 3A13 13 0 1 0 28 23 14 14 0 0 1 23 3Z"/>'],
  fish: ['小鱼', '#93dacc', '#246a6a', '<path d="M3 16Q12 1 23 13l6-5v16l-6-5Q12 31 3 16Z"/><circle cx="10" cy="14" r="1.8" fill="white"/>'],
  heart: ['爱心', '#ffb2a9', '#a43d48', '<path d="M16 28 5 17C-2 7 9 0 16 10 23 0 34 7 27 17Z"/>'],
  cloud: ['白云', '#adcef5', '#466884', '<path d="M7 24a6 6 0 0 1-1-12 8 8 0 0 1 15-2 7 7 0 0 1 2 14Z" fill="#fffcf3" stroke-width="2"/>'],
  carrot: ['萝卜', '#ffd6a6', '#a25629', '<path d="M4 28Q10 5 19 10q9 7-15 18Z" fill="#ef893d"/><path d="m20 11 0-7m1 7 6-7m-5 8 7-2" fill="none" stroke="#427044" stroke-width="3"/>'],
  kite: ['风筝', '#f3c6dd', '#873f74', '<path d="m15 2 11 9-9 11L5 12Z"/><path d="m6 12 19-1M15 3l2 18" stroke="#ffe3ab"/><path d="M17 22q-3 6 2 5t4 3" fill="none" stroke-width="2"/>'],
  shell: ['贝壳', '#f2c5aa', '#93563e', '<path d="M11 26 3 14Q2 8 8 9q1-6 7-4 5-4 9 2 7-1 6 7l-9 12Z"/><path d="m9 12 6 11m1-14 1 14m7-12-5 12" stroke="#ffe3c2" stroke-width="2"/>'],
};
const tasks = [
  ['接着铺', '看看铺好的砖怎么重复，再把桥边空着的两格补上。'],
  ['补缺口', '桥中间少了两块。看看缺口前后的砖，把花纹接起来。'],
  ['找错砖', '有一块砖打乱了规律。先点出它，再换上合适的砖。'],
];

function icon(id) {
  const [, , ink, drawing] = motifs[id];
  return createSvgFromStatic(`<svg viewBox="0 0 32 32" aria-hidden="true" fill="${ink}" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round">${drawing}</svg>`);
}

const historyKey = 'math_carnival_brick_history_v1';
let history = [];
try {
  const saved = JSON.parse(localStorage.getItem(historyKey));
  if (Array.isArray(saved)) history = saved.slice(-12).filter(round =>
    Number.isInteger(round?.level) && typeof round.pattern === 'string' &&
    Array.isArray(round.choices) && round.choices.length === 4);
} catch { /* In-memory history also supports browsers with storage disabled. */ }

export function mountBrickGame(container, { sfx, onPass, showModal }) {
  let level, state, mistakes, openAward;
  const root = h('section', { className: 'brick-yard' });
  container.append(root);

  function start(index) {
    level = index;
    state = createBrickRound(level, Math.random, history);
    history = [...history.slice(-11), { level, pattern: state.pattern, choices: state.choices }];
    try { localStorage.setItem(historyKey, JSON.stringify(history)); } catch { /* Keep playing in memory. */ }
    if (index === 0) { mistakes = 0; openAward = null; }
    const [title, prompt] = tasks[level];
    const hint = h('button', { type: 'button', className: 'btn btn-sm btn-ghost', onClick: () => {
      hint.hidden = true;
      board.classList.add('brick-grouped');
      status.textContent = `每 ${state.unit.length} 块是一组。带棕色边的是每组的第一块，从那里开始比一比。`;
    } }, '给我一点提示');
    const count = state.board.length;
    const board = h('div', { className: 'brick-deck', role: 'group', 'aria-label': '按编号从小到大读桥砖',
      style: { '--tiles': count, '--half': Math.ceil(count / 2) } });
    const scene = h('div', { className: 'brick-river' },
      h('div', { className: 'brick-bank near', 'aria-hidden': 'true' }),
      h('div', { className: 'brick-bank far', 'aria-hidden': 'true' }),
      h('div', { className: 'brick-bunny', 'aria-hidden': 'true' },
        h('img', { src: './src/assets/mosaic/rabbit.webp', alt: '', draggable: false })),
      board);
    const tiles = state.board.map((_, i) => {
      const editable = level === 2 || state.given[i] === null;
      const el = h(editable ? 'button' : 'div', {
        className: 'bridge-tile', type: editable ? 'button' : undefined, role: editable ? undefined : 'img',
        dataset: { start: i % state.unit.length === 0 },
      });
      if (editable) el.addEventListener('click', () => {
        if (!selectBrick(state, i)) return;
        sfx.click(); refresh();
      });
      board.append(el);
      return el;
    });
    const status = h('p', { className: 'brick-status', role: 'status' });
    const rack = h('div', { className: 'brick-rack', role: 'group', 'aria-label': '选择砖块' },
      ...state.choices.map(id => h('button', {
        type: 'button', className: 'brick-choice', style: { '--brick': motifs[id][1] },
        onClick: () => {
          if (state.selected === null) {
            status.textContent = '先点桥上你想换掉的那块砖。';
            return;
          }
          if (layBrick(state, id)) { sfx.pop(); refresh(); }
        },
      }, icon(id), motifs[id][0])));
    function resetBridge() {
      if (!resetBrickRepair(state)) return;
      board.classList.remove('brick-grouped');
      hint.hidden = false;
      refresh();
      status.textContent = '砖块都回到原位了。再找找，哪一块和别组不一样？';
      tiles[0].focus();
    }
    const resetLabel = '重置这座桥';
    const reset = level === 2 ? h('button', {
      type: 'button', className: 'btn btn-sm btn-ghost', onClick: resetBridge,
    }, resetLabel) : null;
    const check = h('button', { type: 'button', className: 'btn btn-primary', onClick: () => {
      if (state.complete) {
        if (level === tasks.length - 1) openAward?.();
        else { start(level + 1); root.querySelector('.brick-title').focus(); }
        return;
      }
      if (!readyToCheck(state)) return;
      if (!checkBridge(state)) {
        mistakes++;
        const message = level === 2 ? '换完后还有花纹接不上。找两组相同的砖，看看另一组里哪个位置不一样。' :
          '桥上的花纹还没接上。把完整的一组念出来，再看看你补的两块能不能接上。';
        status.textContent = message;
        sfx.wrong();
        const actions = [{ label: '回去改一改', className: 'btn-primary' }];
        if (reset) actions.push({ label: resetLabel, onClick: resetBridge });
        showModal({ badge: '🧱', title: '再看看这座桥', desc: message, actions });
        return;
      }
      refresh();
      hint.hidden = true; rack.hidden = true;
      if (reset) reset.hidden = true;
      scene.classList.add('crossed');
      board.classList.add('brick-grouped');
      status.textContent = `铺好了！每 ${state.unit.length} 块一组：${state.unit.map(id => motifs[id][0]).join('、')}。小兔过桥啦！`;
      check.textContent = level === tasks.length - 1 ? '查看印章' : '去下一座桥';
      if (level === tasks.length - 1) {
        openAward = onPass({ summary: '你接好了桥边的花纹、补齐了缺口，还找到了错砖。三座花纹桥都修好啦！',
          bestNote: mistakes === 0 ? '三座桥一次铺对' : '修好了三座花纹桥', score: -mistakes,
          deferModal: true, onReplay: () => start(0) });
      } else sfx.correct();
    } }, '检查桥面');
    function refresh() {
      tiles.forEach((el, i) => {
        const id = state.board[i];
        const label = id ? motifs[id][0] : '缺口';
        el.setAttribute('aria-label', `第 ${i+1} 块：${label}`);
        el.style.setProperty('--brick', id ? motifs[id][1] : '#fff8df');
        el.classList.toggle('gap', !id);
        el.replaceChildren(id ? icon(id) : h('b', {}, '？'), h('small', {}, String(i+1)));
        if (el.tagName === 'BUTTON') {
          el.disabled = state.complete;
          el.setAttribute('aria-pressed', String(!state.complete && state.selected === i));
        }
      });
      check.disabled = !state.complete && !readyToCheck(state);
      status.textContent = state.selected === null ? '点一下你认为铺错的砖。' :
        readyToCheck(state) ? '可以检查了，也可以点桥砖再修改。' : `现在给第 ${state.selected + 1} 格选一块砖。`;
    }
    root.replaceChildren(h('header', {}, h('h2', {}, '彩砖铺路队'), h('b', {}, `第 ${level+1} / 3 座桥`)),
      h('h3', { className: 'brick-title', tabIndex: -1 }, title), h('p', { className: 'brick-prompt' }, prompt),
      scene, status, rack, h('div', { className: 'brick-actions' }, hint, reset, check));
    refresh();
  }
  start(0);
  return () => root.remove();
}
