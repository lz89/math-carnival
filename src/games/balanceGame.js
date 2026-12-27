import { h, createSvgFromStatic } from '../core/dom.js';
import { createBalanceGame, deliverOrder, moveFruit, PAN_CAPACITY, weightDifference } from '../logic/balanceLogic.js';

// The two hanging pans stay level while the beam turns around the central pin.
const scaleDrawing = `<svg viewBox="0 0 500 220" aria-hidden="true" class="fruit-scale">
  <defs>
    <symbol id="balance-melon" viewBox="0 0 50 40">
      <ellipse cx="25" cy="22" rx="22" ry="15" fill="#70bb69" stroke="#275c47" stroke-width="2"/>
      <path d="M12 11q-10 10 0 21 M21 8q-9 14 0 28 M30 8q8 14 0 28 M38 11q9 10 0 21" fill="none" stroke="#36794c" stroke-width="3"/>
      <path d="M45 18q6-8 1-11" fill="none" stroke="#36794c" stroke-width="2"/>
    </symbol>
    <symbol id="balance-apple" viewBox="0 0 32 36">
      <path d="M16 11Q5 5 3 17Q1 26 9 32Q13 35 16 32Q24 37 29 24Q35 5 16 11Z" fill="#ef6954" stroke="#983f39" stroke-width="1.8"/>
      <path d="M16 12q0-6 4-10" stroke="#70543d" fill="none" stroke-width="2.5"/>
      <path d="M17 8Q8 8 8 2Q15 1 17 8" fill="#578d48"/><path d="M8 16q-2 3-1 6" fill="none" stroke="#ffc6a7" stroke-width="2"/>
    </symbol>
    <symbol id="balance-orange" viewBox="0 0 32 36">
      <circle cx="16" cy="21" r="13" fill="#ffad37" stroke="#b86a26" stroke-width="1.8"/>
      <path d="M16 9Q16 2 26 2Q25 9 16 9" fill="#48865b"/><path d="M8 18q0-3 3-4" fill="none" stroke="#ffe1a3" stroke-width="2.5"/>
    </symbol>
  </defs>
  <ellipse cx="250" cy="201" rx="196" ry="9" fill="#e7ddc6"/>
  <path d="M235 190l10-128q5-17 10 0l11 128" fill="#4d9181" stroke="#315f59" stroke-width="3"/>
  <path d="M210 188q40-14 80 0l7 11h-94z" fill="#50877a" stroke="#315f59" stroke-width="3"/>
  <g class="balance-beam"><path d="M108 62q141-12 284 0v5q-142-7-284 0z" fill="#c38a46" stroke="#785632" stroke-width="3"/></g>
  <circle cx="250" cy="61" r="9" fill="#f7c15a" stroke="#785632" stroke-width="3"/>
  ${[108,392].map(x => `<g transform="translate(${x} 62)"><g class="balance-pan">
    <circle r="4" fill="#755735"/>
    <path d="M0 2l-78 83M0 2l78 83" fill="none" stroke="#a17d50" stroke-width="2.6"/>
    <g class="balance-load"></g>
    <path d="M-79 83h158q-12 17-38 18h-82q-25-2-38-18z" fill="#f2bc67" stroke="#936336" stroke-width="3"/>
  </g></g>`).join('')}
</svg>`;

function fruitIcon(type, x, y, width, height) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  for (const [key, value] of Object.entries({ href: '#balance-' + type, x, y, width, height })) {
    icon.setAttribute(key, value);
  }
  return icon;
}

export function mountBalanceGame(container, { sfx, onPass }) {
  let state = createBalanceGame();
  const board = createSvgFromStatic(scaleDrawing);
  const beam = board.querySelector('.balance-beam');
  const pans = [...board.querySelectorAll('.balance-pan')];
  const [left, right] = board.querySelectorAll('.balance-load');
  const stage = h('span', { className: 'balance-ticket' });
  const question = h('h3', { className: 'balance-question' });
  const hint = h('p', { className: 'balance-hint' });
  const leftLabel = h('span');
  const rightLabel = h('span');
  const status = h('p', { className: 'balance-status', role: 'status' });

  function adjust(amount) {
    if (moveFruit(state, amount)) {
      sfx.pop();
      render();
    }
  }

  const minus = h('button', { type: 'button', className: 'btn btn-ghost', onClick: () => adjust(-1) });
  const plus = h('button', { type: 'button', className: 'btn btn-warning', onClick: () => adjust(1) });
  const deliver = h('button', { type: 'button', className: 'btn btn-success', onClick: finishOrder }, '交给客人');
  const root = h('section', { className: 'fruit-stall' },
    h('header', { className: 'fruit-stall-heading' }, h('h2', {}, '天平水果摊'), stage),
    h('div', { className: 'fruit-stall-counter' }, question, hint, board,
      h('div', { className: 'balance-labels' }, leftLabel, rightLabel), status,
      h('div', { className: 'balance-buttons' }, minus, plus, deliver)));
  container.appendChild(root);

  function finishOrder() {
    if (state.completed) return restart();
    if (!deliverOrder(state)) return;
    render();
    if (state.completed) {
      onPass({
        summary: `你称出了 1 个西瓜和 ${state.unitWeight} 个${state.smallFruit}一样重，还帮三位客人配好了水果！`,
        bestNote: '称准了三单水果',
        onReplay: restart,
      });
    } else {
      sfx.correct();
      plus.focus();
    }
  }

  function restart() {
    state = createBalanceGame();
    render();
    plus.focus();
  }

  function render() {
    const { smallFruit, index, count } = state;
    const order = state.orders[index];
    const difference = weightDifference(state);
    const angle = Math.max(-11, Math.min(11, difference * 4));
    const radians = angle * Math.PI / 180;
    beam.style.transform = `rotate(${angle}deg)`;
    pans.forEach((pan, i) => {
      const arm = i === 0 ? -142 : 142;
      pan.style.transform = `translate(${arm * (Math.cos(radians) - 1)}px, ${arm * Math.sin(radians)}px)`;
    });
    const fruit = smallFruit === '苹果' ? 'apple' : 'orange';
    left.replaceChildren();
    for (let i = 0; i < order.melons; i++) {
      const x = order.melons === 2 ? i * 62 - 65 : order.extras ? -50 : -35;
      left.append(fruitIcon('melon', x, 32, 68, 55));
    }
    if (order.extras) left.append(fruitIcon(fruit, 18, 49, 32, 36));
    right.replaceChildren();
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 5);
      const columns = Math.min(5, count - row * 5);
      const x = ((i % 5) - (columns - 1) / 2) * 23 - 14;
      right.append(fruitIcon(fruit, x, 55 - row * 23, 28, 30));
    }
    const load = `${order.melons} 个西瓜` + (order.extras ? `和 1 个${smallFruit}` : '');
    stage.textContent = `第 ${index + 1} / ${state.orders.length} 单`;
    question.textContent = `几个${smallFruit}和${load}一样重？`;
    hint.textContent = index === 0 ? '猜一猜，再往右盘放水果试试看。' :
      `刚才称过：1 个西瓜和 ${state.unitWeight} 个${smallFruit}一样重。`;
    leftLabel.textContent = `左盘 · ${load}`;
    rightLabel.textContent = `右盘 · ${count} 个${smallFruit}`;
    status.textContent = difference === 0 ? '两个盘子一样高，一样重啦！' :
      difference < 0 ? '左盘低，西瓜这边更重。右盘再放一个试试。' : '右盘低，这边更重。试试拿走一个。';
    minus.textContent = `− 拿走一个`;
    plus.textContent = `+ 放一个${smallFruit}`;
    minus.disabled = state.completed || count === 0;
    plus.disabled = state.completed || count === PAN_CAPACITY;
    deliver.disabled = difference !== 0;
    deliver.textContent = state.completed ? '再摆一次摊' : '交给客人';
  }
  render();
  return () => root.remove();
}
