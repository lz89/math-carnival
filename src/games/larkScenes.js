import { h } from '../core/dom.js';

export const sceneNames = { snow: '雪地猜脚印', lotus: '小鱼游莲池', tails: '尾巴问答会' };

const tracks = [
  ['chick', '🐥', '竹叶', 2], ['pup', '🐶', '梅花', 3],
  ['duck', '🦆', '枫叶', 4], ['pony', '🐴', '月牙', 5],
];
const directions = [['东', 'east', '→'], ['西', 'west', '←'], ['南', 'south', '↓'], ['北', 'north', '↑']];
const pairs = [[0, 3], [1, 4], [2, 5], [6, 9], [7, 10], [8, 11]];
const action = (label, click, primary = false) => h('button', { type: 'button', className: primary ? 'lark-primary' : 'lark-light', onClick: click }, label);

export function createLarkScene(lesson, finish) {
  const stage = h('section', { className: 'lark-play' });
  let turn = 0, revealed = false, childAsks = true;
  function next(total) {
    if (turn + 1 === total) { finish(); return; }
    turn++; revealed = false; render();
  }
  function uncover() { revealed = true; render(); }
  function advance(total) { return action(turn + 1 === total ? '合上图，试着背' : '继续玩 →', () => next(total), true); }
  function snow() {
    if (turn === tracks.length) {
      return [h('div', { className: 'burrow-field', 'aria-hidden': 'true' },
        h('span', { className: 'burrow-door' }, revealed ? '🐸' : '')),
        revealed && h('p', { className: 'frog-question' }, lesson.lines[8].text),
        h('h2', {}, revealed ? lesson.lines[9].text : '雪地里还少了谁？'),
        h('p', {}, revealed ? '把青蛙的那一问一答连起来说一遍。' : '到洞口看看。想起课文最后的一问一答了吗？'),
        revealed ? advance(tracks.length + 1) : action('轻轻看一眼', uncover, true)];
    }
    const [kind, animal, drawing, idx] = tracks[turn];
    const trail = h('div', { className: 'snow-trail', 'aria-label': drawing + '形的脚印' },
      ...[1, 2, 3, 4].map(() => h('span', { className: 'print ' + kind }, h('i'), h('b'), h('em'), h('s'), h('u'))));
    return [h('div', { className: 'snow-field' }, trail, revealed && h('span', { className: 'snow-visitor', 'aria-hidden': 'true' }, animal)),
      h('h2', {}, revealed ? lesson.lines[idx].text.replace(/[，。]$/, '。') : '谁在雪地里画了画？'),
      h('p', {}, revealed ? '再连起来说说，谁画了什么？' : '看看脚印的形状，把你想到的那句说出来。'),
      revealed ? advance(tracks.length + 1) : action('请小画家出来', uncover, true)];
  }
  function lotus() {
    const [dir, pos] = directions[turn];
    const message = h('p', { role: 'status' }, revealed ? lesson.lines[3 + turn].text : '先说这一句，再点莲叶的' + dir + '边。');
    const pond = h('div', { className: 'lotus-pond' },
      h('span', { className: 'pond-leaf', 'aria-hidden': 'true' }, '🪷'),
      h('span', { className: 'pond-fish ' + (revealed ? pos : 'center'), 'aria-hidden': 'true' }, '🐟'));
    for (const [word, side, arrow] of directions) {
      pond.append(h('button', { type: 'button', className: 'compass ' + side, disabled: revealed, onClick: () => {
        if (word === dir) uncover();
        else message.textContent = '那里是' + word + '边。看看方向，再找一找' + dir + '边。';
      } }, arrow + ' ' + word));
    }
    return [pond, h('h2', {}, '带小鱼游到' + dir + '边'), message, revealed && advance(directions.length)];
  }
  function tails() {
    const [question, answer] = pairs[turn];
    return [h('div', { className: 'tail-stage', 'aria-hidden': 'true' },
      h('span', {}, revealed ? lesson.lines[answer].picture : lesson.lines[question].picture)),
      h('div', { className: 'switch-role' }, h('strong', {}, childAsks ? '孩子问，家人答' : '家人问，孩子答'),
        action('交换角色', () => { childAsks = !childAsks; render(); })),
      h('h2', {}, lesson.lines[question].text),
      h('p', { className: revealed ? 'scene-answer' : '' }, revealed ? lesson.lines[answer].text : '一个人开口问，另一个人用课文里的话回答。'),
      revealed ? advance(pairs.length) : action('揭晓小动物', uncover, true)];
  }
  function render() {
    const count = { snow: tracks.length + 1, lotus: directions.length, tails: pairs.length }[lesson.id];
    const body = { snow, lotus, tails }[lesson.id]();
    stage.replaceChildren(h('div', { className: 'scene-legend' }, h('strong', {}, sceneNames[lesson.id]), h('span', {}, (turn + 1) + ' / ' + count)),
      ...body.filter(Boolean));
  }
  render();
  return stage;
}
