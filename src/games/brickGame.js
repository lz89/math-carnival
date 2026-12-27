import { h, createSvgFromStatic } from '../core/dom.js';
import { createBrickRound, selectBrick, layBrick, readyToCheck, checkBridge } from '../logic/brickLogic.js';

const motifs = {
  sun: ['太阳', '#ffd36b', '#86541e', '<circle cx="16" cy="16" r="6"/><path d="M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3M6 26l3-3M23 9l3-3" fill="none" stroke-width="2.5"/>'],
  leaf: ['叶子', '#a5d59c', '#315e42', '<path d="M5 24Q2 5 28 4Q29 26 9 26Z"/><path d="M6 28L22 10" fill="none" stroke="#eaf3ce" stroke-width="2"/>'],
  drop: ['水滴', '#9edbe7', '#2c627c', '<path d="M16 2Q13 9 7 16Q1 29 16 30Q30 29 26 18Z"/><path d="M10 20q-1 5 4 6" fill="none" stroke="#daf6f4" stroke-width="2"/>'],
  flower: ['小花', '#efa9bb', '#913f61', '<g><circle cx="16" cy="9" r="6"/><circle cx="23" cy="15" r="6"/><circle cx="20" cy="23" r="6"/><circle cx="11" cy="23" r="6"/><circle cx="8" cy="14" r="6"/></g><circle cx="16" cy="16" r="4" fill="#ffe9b4"/>'],
  star: ['星星', '#cbb9e4', '#625081', '<path d="m16 2 4.2 8.8 9.7 1.4-7 6.9 1.6 9.7L16 24l-8.5 4.8 1.6-9.7-7-6.9 9.7-1.4z"/>'],
};
const tasks = [
  ['接着铺', '前面的砖怎么重复？把桥尾的两块接上。'],
  ['补缺口', '桥中间少了两块。看看缺口前后的砖，把花纹接起来。'],
  ['找错砖', '有一块砖打乱了规律。先点出它，再换上合适的砖。'],
];

function icon(id) {
  const [, , ink, drawing] = motifs[id];
  return createSvgFromStatic(`<svg viewBox="0 0 32 32" aria-hidden="true" fill="${ink}" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round">${drawing}</svg>`);
}

export function mountBrickGame(container, { sfx, onPass, showModal }) {
  let level, state, mistakes, openAward;
  const root = h('section', { className: 'brick-yard' });
  container.append(root);

  function start(index) {
    level = index;
    state = createBrickRound(level);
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
          '桥上的花纹还没接上。把前面的一组念出来，再对着你补的两块读一遍。';
        status.textContent = message;
        sfx.wrong();
        showModal({ badge: '🧱', title: '再看看这座桥', desc: message,
          actions: [{ label: '回去改一改', className: 'btn-primary' }] });
        return;
      }
      refresh();
      hint.hidden = true; rack.hidden = true;
      scene.classList.add('crossed');
      board.classList.add('brick-grouped');
      status.textContent = `铺好了！每 ${state.unit.length} 块一组：${state.unit.map(id => motifs[id][0]).join('、')}。小兔过桥啦！`;
      check.textContent = level === tasks.length - 1 ? '查看印章' : '去下一座桥';
      if (level === tasks.length - 1) {
        openAward = onPass({ summary: '你接好了桥尾、补齐了缺口，还找到了错砖。三座花纹桥都修好啦！',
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
      scene, status, rack, h('div', { className: 'brick-actions' }, hint, check));
    refresh();
  }
  start(0);
  return () => root.remove();
}
