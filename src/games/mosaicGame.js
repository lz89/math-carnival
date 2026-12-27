import { h, createSvgFromStatic, onKeyActivate } from '../core/dom.js';
import { MOSAICS, createMosaicState, placeMosaicTile } from '../logic/mosaicLogic.js?v=1.4.0';

import { createMosaicScene } from './mosaicScene.js?v=1.5.2';

function tilePicture(tile, size) {
  // A common viewport scale preserves relative sizes when two pieces look alike.
  const x = (tile.width - size) / 2;
  const y = (tile.height - size) / 2;
  return createSvgFromStatic(`<svg viewBox="${x} ${y} ${size} ${size}" aria-hidden="true">
    <polygon points="${tile.local}" fill="${tile.color}" stroke="#494759" stroke-width="2" stroke-linejoin="round"/></svg>`);
}

export function mountMosaicGame(container, { sfx, onPass }) {
  const root = h('section', { className: 'mosaic-studio' });
  container.append(root);
  let state, selected, showAward;
  let puzzleIndex = 0;

  function start(index) {
    puzzleIndex = index;
    const puzzle = MOSAICS[index];
    state = createMosaicState(puzzle);
    selected = null;
    showAward = null;
    const status = h('p', { className: 'mosaic-hint', role: 'status' }, '先点一块彩片，再点图上形状一样的空格。');
    const count = h('span', { className: 'mosaic-count' }, `0 / ${puzzle.tiles.length} 块`);
    const board = createSvgFromStatic(`<svg class="mosaic-board" viewBox="0 0 200 136" role="group" aria-label="${puzzle.name}拼图">
      <g class="mosaic-figure">${puzzle.tiles.map((tile, i) => `<polygon class="mosaic-slot ${tile.part}" points="${tile.points}" data-slot="${i}"
        role="button" tabindex="0" aria-label="第 ${i + 1} 格，${tile.name}"/>`).join('')}

      </g></svg>`);
    const scene = createMosaicScene(puzzle);
    const stage = h('div', { className: 'mosaic-stage' }, board, scene);
    const slots = [...board.querySelectorAll('.mosaic-slot')];
    const tray = h('div', { className: 'mosaic-tray', 'aria-label': '待拼彩片' });
    const actions = h('div', { className: 'mosaic-actions' });
    const buttons = [];
    const tileSize = Math.max(...puzzle.tiles.map(t => Math.max(t.width, t.height))) + 8;
    function pick(i) {
      selected = i;
      buttons.forEach((button, j) => button.setAttribute('aria-pressed', String(j === i)));
      status.textContent = '选好了！在图上找找形状和朝向都一样的空格。';
    }
    function place(slot) {
      if (state.completed || state.placed[slot] !== null) return;
      if (selected === null) {
        status.textContent = '先从下面选一块彩片吧。';
        return;
      }
      if (!placeMosaicTile(state, selected, slot)) {
        status.textContent = '这块放不进去。看看边的长短和尖角朝哪边，再试试。';
        sfx.tick();
        return;
      }
      slots[slot].style.fill = puzzle.tiles[selected].color;
      slots[slot].classList.add('filled');
      slots[slot].setAttribute('tabindex', '-1');
      slots[slot].setAttribute('aria-disabled', 'true');
      buttons[selected].disabled = true;
      buttons[selected].setAttribute('aria-pressed', 'false');
      selected = null;
      const placed = state.placed.filter(value => value !== null).length;
      count.textContent = `${placed} / ${slots.length} 块`;
      if (!state.completed) {
        sfx.pop();
        status.textContent = '正合适！再选一块彩片吧。';
        tray.querySelector('button:not(:disabled)').focus({ preventScroll: true });
        return;
      }
      stage.classList.add('finished');
      scene.setAttribute('role', 'img');
      scene.setAttribute('aria-label', puzzle.action);
      scene.removeAttribute('aria-hidden');
      tray.hidden = true;
      status.textContent = puzzle.action;
      showAward = onPass({
        summary: `你用 ${placed} 块彩片拼出了${puzzle.name}！`,
        bestNote: `拼好了${puzzle.name}`, deferModal: true, onReplay: () => start(index),
      });
      const next = h('button', { type: 'button', className: 'btn btn-primary', onClick: () => start((index + 1) % MOSAICS.length) }, '拼下一幅');
      const pause = h('button', {
        type: 'button', className: 'btn btn-ghost mosaic-pause',
        onClick: () => {
          const paused = scene.classList.toggle('paused');
          pause.textContent = paused ? '继续播放' : '暂停动画';
        },
      }, '暂停动画');
      actions.append(next, pause, h('button', { type: 'button', className: 'btn btn-ghost', onClick: () => showAward?.() }, '查看印章'));
      next.focus({ preventScroll: true });
    }
    slots.forEach((slot, i) => {
      slot.addEventListener('click', () => place(i));
      slot.addEventListener('keydown', onKeyActivate(() => place(i)));
      slot.addEventListener('dragover', e => { if (selected !== null) e.preventDefault(); });
      slot.addEventListener('drop', e => { e.preventDefault(); place(i); });
    });
    for (const i of state.order) {
      const button = h('button', {
        type: 'button', className: 'mosaic-tile', draggable: true, 'aria-pressed': 'false',
        'aria-label': `彩片：${puzzle.tiles[i].name}`,
        onClick: () => pick(i),
        onDragstart: e => { pick(i); e.dataTransfer.setData('text/plain', String(i)); },
      }, tilePicture(puzzle.tiles[i], tileSize));
      buttons[i] = button;
      tray.append(button);
    }
    root.dataset.picture = puzzle.id;
    root.replaceChildren(
      h('header', { className: 'mosaic-header' }, h('h2', {}, '拼块马赛克'), count),
      ...['动物', '物品'].map(category => h('div', { className: 'mosaic-picker', role: 'group', 'aria-label': category },
        h('strong', {}, category),
        ...MOSAICS.flatMap((p, i) => p.category === category ? [h('button', { type: 'button', 'aria-pressed': String(i === index),
          onClick: () => { if (puzzleIndex !== i || state.completed) start(i); } }, p.name)] : []))),
      stage, status, tray, actions,
    );
  }
  start(0);
  return () => root.remove();
}
