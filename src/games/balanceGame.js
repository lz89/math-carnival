import { h, createSvgFromStatic } from '../core/dom.js';
import { advanceBalance, createBalanceGame, MAX_ANSWER, ORDER_TYPES, orderAnswer, weighAnswer } from '../logic/balanceLogic.js?v=1.5.0';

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

// Fit even a child's overestimate on the pan, keeping groups of five easy to count.
function fillPan(pan, melons, small, fruit) {
  const items = [...Array(melons).fill('melon'), ...Array(small).fill(fruit)];
  const cols = Math.min(5, items.length);
  const rows = Math.ceil(items.length / 5);
  const cell = Math.min(melons ? 49 : 32, 136 / (cols || 1), 70 / (rows || 1));
  pan.replaceChildren(...items.map((type, i) => {
    const row = Math.floor(i / 5);
    const inRow = Math.min(5, items.length - row * 5);
    const x = (i % 5 - inRow / 2) * cell;
    const size = type === 'melon' || !melons ? cell : cell * .72;
    return fruitIcon(type, x + (cell - size) / 2, 84 - row * cell - size, size, size);
  }));
}

function orderText({ order: o, fruit: f, weight: w }) {
  const total = o.melons * w;
  const target = orderAnswer(o, w);
  if (o.type === 'share') return {
    title: '分一分',
    question: `客人只买一半，也就是 ${o.melons} 个西瓜。换成几个${f}一样重？`,
    hint: '把左右两盘的水果都分成一样多的两份，只看其中一份。',
    solution: `${o.clueMelons * w} ÷ 2 = ${target}。西瓜少一半，${f}的个数也少一半。`,
  };
  if (o.type === 'combine') return {
    title: '合起来',
    question: `${o.melons} 个西瓜，再加 ${o.extras} 个${f}。一共相当于几个${f}？`,
    hint: `先把每个西瓜换成 ${w} 个${f}，再算上另外的 ${o.extras} 个。`,
    solution: `${Array(o.melons).fill(w).join(' + ')} + ${o.extras} = ${target}。西瓜换成的和另外的${f}都要算。`,
  };
  return {
    title: '补一补',
    question: `要配出 ${o.melons} 个西瓜的重量。袋里已有 ${o.packed} 个${f}，还要补几个？`,
    hint: '先算一共需要几个。已经装进袋子的，要从总数里去掉。',
    solution: `${Array(o.melons).fill(w).join(' + ')} = ${total}，${total} − ${o.packed} = ${target}。只要补上还缺的部分。`,
  };
}

export function mountBalanceGame(container, { sfx, onPass, showModal }) {
  let state = createBalanceGame();
  const board = createSvgFromStatic(scaleDrawing);
  const beam = board.querySelector('.balance-beam');
  const pans = [...board.querySelectorAll('.balance-pan')];
  const [left, right] = board.querySelectorAll('.balance-load');
  const stage = h('span', { className: 'balance-ticket' });
  const clue = h('p', { className: 'balance-clue' });
  const question = h('h3', { className: 'balance-question', id: 'balance-question' });
  const caption = h('p', { className: 'balance-caption' });
  const hint = h('p', { className: 'balance-hint', id: 'balance-hint' });
  const feedback = h('p', { className: 'balance-feedback', role: 'status' });
  const input = h('input', {
    className: 'balance-number', type: 'text', inputmode: 'numeric', autocomplete: 'off',
    'aria-labelledby': 'balance-question', placeholder: '？',
  });
  const submit = h('button', { className: 'btn btn-primary', type: 'submit' }, '验一验');
  const help = h('button', {
    className: 'btn btn-ghost', type: 'button', 'aria-controls': 'balance-hint',
    onClick: () => {
      hint.hidden = !hint.hidden;
      help.setAttribute('aria-expanded', String(!hint.hidden));
      help.textContent = hint.hidden ? '给我一点提示' : '收起提示';
    },
  });
  const form = h('form', {
    className: 'balance-answer', onSubmit: e => {
      e.preventDefault();
      const raw = input.value.trim().normalize('NFKC');
      if (!/^\d+$/.test(raw) || Number(raw) > MAX_ANSWER) {
        feedback.textContent = `请填一个 0 到 ${MAX_ANSWER} 之间的整数。`;
        input.focus();
        return;
      }
      if (!weighAnswer(state, Number(raw))) return;
      if (state.phase === 'correct') sfx.correct();
      else sfx.wrong();
      render();
      next.focus({ preventScroll: true });
      if (state.phase === 'review') {
        const target = orderAnswer(state.order, state.weight);
        showModal({
          badge: '⚖️',
          title: state.answer < target ? '还没称平，右盘轻了！' : '还没称平，右盘重了！',
          desc: `你填了 ${state.answer} 个，正确答案是 ${target} 个。`,
          extraNode: h('p', {}, orderText(state).solution),
          actions: [
            { label: '再试一道同类题', className: 'btn-primary', onClick: nextOrder },
            { label: '再看看天平', className: 'btn-ghost' },
          ],
        });
      }
    },
  }, input, h('span', {}, '个'), submit, help);
  const next = h('button', {
    className: 'btn btn-success', type: 'button', onClick: nextOrder,
  });

  function nextOrder() {
    if (state.phase === 'complete') return restart();
    if (!advanceBalance(state)) return;
    if (state.phase === 'complete') {
      render();
      onPass({
        summary: `你会把水果分成两份、合起来算，还能算出袋里缺几个！三单中有 ${state.firstTry} 单一次算对。`,
        bestNote: `三单完成 · ${state.firstTry} 单一次算对`, score: state.firstTry, onReplay: restart,
      });
    } else {
      render();
      input.focus({ preventScroll: true });
    }
  }
  const root = h('section', { className: 'fruit-stall' },
    h('header', { className: 'fruit-stall-heading' }, h('h2', {}, '天平水果摊'), stage),
    h('div', { className: 'fruit-stall-counter' }, clue, board, caption, question, form, hint, feedback, next));
  container.appendChild(root);

  function restart() {
    state = createBalanceGame();
    render();
    input.focus({ preventScroll: true });
  }

  function render() {
    const { order, weight, fruit, phase } = state;
    const thinking = phase === 'thinking';
    const correct = phase === 'correct' || phase === 'complete';
    const words = orderText(state);
    const difference = thinking ? 0 : state.answer - orderAnswer(order, weight);
    const angle = Math.max(-11, Math.min(11, difference * 4));
    const radians = angle * Math.PI / 180;
    beam.style.transform = `rotate(${angle}deg)`;
    pans.forEach((pan, i) => {
      const arm = i === 0 ? -142 : 142;
      pan.style.transform = `translate(${arm * (Math.cos(radians) - 1)}px, ${arm * Math.sin(radians)}px)`;
    });
    const icon = fruit === '苹果' ? 'apple' : 'orange';
    fillPan(left, thinking ? order.clueMelons : order.melons, thinking ? 0 : order.extras, icon);
    const rightCount = thinking ? order.clueMelons * weight : order.packed + state.answer;
    fillPan(right, 0, rightCount, icon);
    stage.textContent = `第 ${state.index + 1} / ${ORDER_TYPES.length} 单 · ${words.title}`;
    clue.textContent = `称重线索：${order.clueMelons} 个西瓜和 ${order.clueMelons * weight} 个${fruit}一样重。`;
    caption.textContent = thinking ? '天平上是已经称好的一份。' :
      `左盘：${order.melons} 个西瓜${order.extras ? `和 ${order.extras} 个${fruit}` : ''}　｜　右盘：${rightCount} 个${fruit}${order.packed ? `（已有 ${order.packed} + 你补的 ${state.answer}）` : ''}`;
    question.textContent = words.question;
    form.hidden = !thinking;
    hint.textContent = words.hint;
    hint.hidden = true;
    help.setAttribute('aria-expanded', 'false');
    help.textContent = '给我一点提示';
    feedback.textContent = thinking ? '' :
      `${correct ? '称平了！' : difference < 0 ? '右盘轻了。' : '右盘重了。'}${words.solution}`;
    feedback.dataset.result = thinking ? '' : correct ? 'correct' : 'review';
    next.hidden = thinking;
    next.textContent = phase === 'complete' ? '再摆一次摊' : phase === 'review' ? '再试一道同类题' :
      state.index === ORDER_TYPES.length - 1 ? '领取印章' : '接下一单';
    if (thinking) input.value = '';
  }
  render();
  return () => root.remove();
}
