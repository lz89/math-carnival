import { h } from '../core/dom.js';
import { createDeliveryMap, DIRECTIONS, runDelivery } from '../logic/deliveryLogic.js?v=1.12.0';

import { deliveryIcon as icon } from './deliveryArt.js?v=1.12.0';
import { mountDeliveryChallenge } from './deliveryChallenge.js?v=1.12.0';
import { challengeNames } from '../logic/deliveryChallenges.js?v=1.12.0';

const orders = ['送到小店', '先取再送', '双份包裹'];
const messages = {
  edge: '这一步会开出地图。', tree: '这一步前面有树，得绕过去。',
  noParcel: '地图上还有纸箱。让小车经过每个纸箱，取齐后再停在小店。',
  notAtGoal: '箭头用完了，小车还没停在店门口。',
};

export function mountDeliveryGame(container, { sfx, showModal, onPass, isModalOpen }) {
  let level = 0;
  let map, route, cursor, selected, timer, phase;
  const title = h('span', { className: 'delivery-ticket' });
  const instruction = h('h3');
  const board = h('div', { className: 'delivery-map', role: 'img' });
  const truck = h('div', { className: 'delivery-truck' }, icon('truck'));
  const status = h('p', { className: 'delivery-status', role: 'status' });
  const meter = h('strong');
  const strip = h('div', { className: 'delivery-strip', role: 'group', 'aria-label': '我的行车指令' });
  const button = (label, style, fn) => h('button', { type: 'button', className: style, onClick: fn }, label);
  const arrows = Object.entries(DIRECTIONS).map(([id, d]) => {
    const key = button(d.arrow, 'delivery-arrow', () => add(id));
    key.setAttribute('aria-label', '向' + d.name + '一格');
    return key;
  });
  const remove = button('删一步', 'btn btn-ghost', () => {
    route.splice(selected ?? route.length - 1, 1);
    edit();
  });
  const clear = button('清空', 'btn btn-ghost', () => { route = []; edit(); });
  const go = button('出发', 'btn btn-primary', () => {
    if (phase === 'done') return newMap(level === 2 ? 0 : level + 1);
    if (phase === 'edit' && route.length) play();
  });
  const root = h('section', { className: 'delivery-station' },
    h('header', {}, h('h2', {}, '小小送货员'), title),
    instruction, board,
    h('div', { className: 'delivery-legend' }, ...[['truck','起点'],['tree','不能走'],['pickup','取货处'],['goal','小店']].map(([id,text]) =>
      h('span', { className: 'legend-' + id }, icon(id), text))),
    h('div', { className: 'delivery-program' },
      h('div', { className: 'delivery-program-head' }, h('b', {}, '我的路线'), meter),
      strip, h('div', { className: 'delivery-keys' }, ...arrows),
      h('div', { className: 'delivery-actions' }, remove, clear, go), status));
  const extra = h('div');
  let closeChallenge;
  const modes = { orders: '送货集章', ...challengeNames };
  const modeButtons = Object.entries(modes).map(([id, label]) => button(label, 'delivery-mode', () => switchMode(id)));
  const menu = h('nav', { className: 'delivery-modes', 'aria-label': '选择送货玩法' }, modeButtons);
  container.append(menu, root, extra);

  function switchMode(id) {
    closeChallenge?.();
    closeChallenge = null;
    if (phase === 'running') {
      clearTimeout(timer);
      phase = 'edit';
      edit();
    }
    root.hidden = id !== 'orders';
    Object.keys(modes).forEach((key, i) => {
      modeButtons[i].setAttribute('aria-pressed', String(key === id));
      modeButtons[i].disabled = key === id;
    });
    if (root.hidden) closeChallenge = mountDeliveryChallenge(extra, id, { sfx, showModal, isModalOpen }, switchMode);
  }

  function position(cell) {
    truck.style.transform = `translate(${cell % map.size * 100}%, ${Math.floor(cell / map.size) * 100}%)`;
  }
  function edit(message = '每个箭头走一格。点路线里的箭头，可以换掉它。') {
    selected = null;
    cursor = -1;
    position(map.start);
    board.querySelectorAll('.visited').forEach(c => c.classList.remove('visited'));
    status.textContent = message;
    controls();
  }
  function newMap(index) {
    clearTimeout(timer);
    level = index;
    phase = 'edit';
    route = [];
    map = createDeliveryMap(level);
    title.textContent = `第 ${level + 1} / 3 单 · ${orders[level]}`;
    instruction.textContent = [ '包裹已装车，绕开树，开到小店。', '先到纸箱处取货，再把车停在小店。', `两个纸箱都要取，先去哪一个？用 ${map.limit} 步取齐，再停到小店。` ][level];
    board.style.setProperty('--delivery-size', map.size);
    const cells = Array.from({ length: map.size ** 2 }, (_, cell) => {
      const place = map.trees.includes(cell) ? 'tree' : cell === map.goal ? 'goal' : (cell === map.pickup || cell === map.secondPickup) ? 'pickup' : null;
      return h('div', { className: 'delivery-cell ' + (place || 'street') }, place ? icon(place) : cell === map.start ? '起' : '');
    });
    const location = c => `第${Math.floor(c / map.size) + 1}行第${c % map.size + 1}列`;
    board.setAttribute('aria-label', `${map.size}行${map.size}列。从${location(map.start)}出发。小店在${location(map.goal)}。${map.pickup === null ? '' : '取货处在' + [map.pickup, map.secondPickup].filter(Number.isInteger).map(location).join('和') + '。'}树在${map.trees.map(location).join('、')}。`);
    board.replaceChildren(...cells, truck);
    root.querySelector('.legend-pickup').hidden = map.pickup === null;
    edit();
  }
  function add(id) {
    if (phase !== 'edit') return;
    if (selected !== null) route[selected] = id;
    else if (route.length < map.limit) route.push(id);
    edit();
    sfx.click();
  }
  function controls() {
    const editing = phase === 'edit';
    meter.textContent = `${route.length} / ${map.limit} 步`;
    strip.replaceChildren(...route.map((id, i) => {
      const key = button(DIRECTIONS[id].arrow, 'delivery-step', () => {
        selected = selected === i ? null : i;
        status.textContent = selected === null ? '继续添加箭头吧。' : `正在改第 ${i + 1} 步。点方向键替换，或点「删一步」。`;
        controls();
        strip.children[i].focus({ preventScroll: true });
      });
      key.disabled = !editing;
      key.setAttribute('aria-label', `第 ${i + 1} 步：向${DIRECTIONS[id].name}`);
      key.setAttribute('aria-pressed', String(selected === i));
      key.classList.toggle('current', cursor === i);
      return key;
    }));
    for (const key of arrows) key.disabled = !editing || (selected === null && route.length >= map.limit);
    remove.disabled = clear.disabled = !editing || route.length === 0;
    go.disabled = phase === 'running' || !route.length;
    go.textContent = phase === 'done' ? (level === 2 ? '再送一轮' : '接下一单') : '出发';
  }
  function play() {
    const run = runDelivery(map, route);
    phase = 'running';
    cursor = -1;
    board.querySelectorAll('.visited').forEach(c => c.classList.remove('visited'));
    position(map.start);
    status.textContent = '小车出发啦！';
    controls();
    function step() {
      if (isModalOpen()) { timer = setTimeout(step, 250); return; }
      if (cursor + 1 === run.steps.length) {
        if (run.result === 'delivered') {
          phase = 'done';
          controls();
          status.textContent = '送到了！包裹交给店主啦。';
          if (level === 2) onPass({ summary: `三单都送到了，最后一单只走了 ${map.shortest} 步！`, bestNote: '三单送达 · 找到最短路线', onReplay: () => newMap(0) });
          else { sfx.correct(); go.focus({ preventScroll: true }); }
        } else {
          phase = 'edit';
          const failed = run.result === 'tree' || run.result === 'edge';
          selected = failed ? cursor : null;
          status.textContent = level === 2 && run.result === 'notAtGoal' && route.length === map.limit
            ? '步数用完了，还没到小店。试试先去另一个纸箱，或找一条更短的路。'
            : (failed ? `第 ${cursor + 1} 步：` : '') + messages[run.result];
          controls();
          sfx.wrong();
          showModal({ badge: '🚚', title: '路线要改一改', desc: status.textContent,
            actions: [{ label: '回去改路线', className: 'btn-primary' }] });
        }
        return;
      }
      const frame = run.steps[++cursor];
      position(frame.cell);
      const tile = board.children[frame.cell];
      const collected = !frame.error && tile.matches('.pickup:not(.visited)');
      tile.classList.add('visited');
      status.textContent = collected ? (frame.loaded ? '包裹取齐了，去小店！' : '拿到一个包裹，还有一个！') : `第 ${cursor + 1} 步：向${DIRECTIONS[route[cursor]].name}。`;
      controls();
      timer = setTimeout(step, 450);
    }
    timer = setTimeout(step, 320);
  }
  newMap(0);
  switchMode('orders');
  return () => { clearTimeout(timer); closeChallenge?.(); menu.remove(); root.remove(); extra.remove(); };
}
