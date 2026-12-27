import { h } from '../core/dom.js';
import { DIRECTIONS } from '../logic/deliveryLogic.js?v=1.12.0';
import { challengeNames, createChallenge, driveChallenge } from '../logic/deliveryChallenges.js?v=1.12.0';
import { deliveryIcon } from './deliveryArt.js?v=1.12.0';

const prompts = {
  ice: '一上冰，小车就会一直滑到下一格普通路。在哪里转弯才能到店？',
  repair: '小熊的路线里有一个错箭头。可以先试跑，再点出那一步，换个方向。',
  box: '找找路上重复的花样。把一组箭头装进盒子，让小车照着走几遍。',
};
const failures = {
  tree: '这一步会撞树。', edge: '前面到地图边上了。',
  notAtGoal: '走完了，小车还没停到店门口。', tooLong: '到店前多绕了路。',
};
const nextMode = { ice: 'repair', repair: 'box', box: 'ice' };
const button = (text, style, click) => h('button', { type: 'button', className: style, onClick: click }, text);

export function mountDeliveryChallenge(container, mode, { sfx, showModal, isModalOpen }, switchMode) {
  const root = h('section', { className: 'delivery-station delivery-challenge' });
  container.append(root);
  let timer, round = 0;
  function start() {
    clearTimeout(timer);
    const puzzle = createChallenge(mode, round++);
    const { map, slots, draft = [] } = puzzle;
    let arrows = [...draft], selected = null, repeats = 2, phase = 'edit';
    const board = h('div', { className: 'delivery-map', role: 'img', style: { '--delivery-size': map.size } });
    const truck = h('div', { className: 'delivery-truck' }, deliveryIcon('truck'));
    const tiles = [];
    const rows = [];
    const places = { start: '起点', street: '路', tree: '树', ice: '冰', goal: '小店' };
    for (let y = 0; y < map.size; y++) {
      const names = [];
      for (let x = 0; x < map.size; x++) {
        const cell = y * map.size + x;
        const place = cell === map.start ? 'start' : cell === map.goal ? 'goal' :
          map.trees.includes(cell) ? 'tree' : map.ice?.includes(cell) ? 'ice' : 'street';
        const tile = h('div', { className: 'delivery-cell ' + place },
          place === 'start' ? '起' : place === 'street' ? null : deliveryIcon(place));
        names.push(places[place]);
        tiles.push(tile);
      }
      rows.push(`第 ${y + 1} 行：${names.join('、')}`);
    }
    board.setAttribute('aria-label', rows.join('。'));
    board.append(...tiles, truck);
    function position(cell) {
      truck.style.transform = `translate(${cell % map.size * 100}%, ${Math.floor(cell / map.size) * 100}%)`;
    }
    function rewind() {
      clearTimeout(timer);
      phase = 'edit';
      position(map.start);
      tiles.forEach(tile => tile.classList.remove('visited'));
    }
    const status = h('p', { className: 'delivery-status', role: 'status' });
    const strip = h('div', { className: 'delivery-strip', role: 'group', 'aria-label': '已排的箭头' });
    const meter = h('strong');
    const keys = Object.entries(DIRECTIONS).map(([id, d]) => {
      const key = button(d.arrow, 'delivery-arrow', () => {
        rewind();
        if (mode === 'repair') arrows = [...draft];
        if (selected === null) arrows.push(id);
        else arrows[selected] = id;
        selected = null;
        status.textContent = mode === 'repair' ? '换好了。让小车试试这条路线吧！' : '';
        refresh();
        sfx.click();
      });
      key.setAttribute('aria-label', '向' + d.name);
      return key;
    });
    const times = h('select', { 'aria-label': '重复次数', onChange: e => {
      repeats = Number(e.target.value);
      rewind();
      status.textContent = '';
      refresh();
    } }, ...[2, 3, 4].map(n => h('option', { value: n }, n + ' 次')));
    const reset = button(mode === 'repair' ? '还原原路线' : '重新排', 'btn btn-ghost', () => {
      rewind();
      arrows = [...draft]; selected = null; repeats = 2; times.value = '2';
      status.textContent = mode === 'repair' ? '原来的路线回来了。再找找哪一步走错了。' : '小车回到起点了。';
      refresh();
    });
    const go = button('出发', 'btn btn-primary', play);
    const next = button('去玩' + challengeNames[nextMode[mode]], 'btn btn-ghost', () => switchMode(nextMode[mode]));
    function refresh(active = null) {
      const editing = phase === 'edit';
      meter.textContent = mode === 'repair' ? '只换 1 个箭头' : `${arrows.length} / ${slots} 个箭头`;
      strip.replaceChildren(...arrows.map((id, i) => {
        const key = button(DIRECTIONS[id].arrow, 'delivery-step', () => {
          selected = selected === i ? null : i;
          status.textContent = selected === null ? '' : `点方向键，换掉第 ${i + 1} 个箭头。`;
          if (mode === 'repair' && selected !== null && arrows.some((id, j) => j !== i && id !== draft[j])) {
            status.textContent += '上次换过的箭头会回到原样。';
          }
          refresh();
          strip.children[i].focus({ preventScroll: true });
        });
        key.setAttribute('aria-label', `第 ${i + 1} 个箭头：向${DIRECTIONS[id].name}`);
        key.setAttribute('aria-pressed', String(selected === i));
        key.classList.toggle('current', active === i);
        key.classList.toggle('repaired', mode === 'repair' && id !== draft[i]);
        key.disabled = !editing;
        return key;
      }));
      keys.forEach(key => { key.disabled = !editing || (selected === null && arrows.length >= slots); });
      go.disabled = phase === 'running' || !arrows.length;
      go.textContent = phase === 'done' ? '再来一题' : '出发';
      times.disabled = !editing;
      reset.hidden = phase === 'done';
      next.hidden = phase !== 'done';
    }
    function play() {
      if (phase === 'done') { start(); return; }
      const run = driveChallenge(puzzle, arrows, repeats);
      if (!run) return;
      rewind();
      selected = null;
      phase = 'running';
      status.textContent = '小车出发啦！';
      refresh();
      let index = 0;
      function step() {
        if (isModalOpen()) { timer = setTimeout(step, 180); return; }
        if (index === run.steps.length) {
          if (run.result === 'delivered') {
            phase = 'done'; sfx.correct();
            status.textContent = mode === 'box' ? `送到了！${arrows.map(id => DIRECTIONS[id].arrow).join(' ')} 重复 ${repeats} 次，刚好到店。` : '送到了！这条路线走通啦。';
          } else {
            phase = 'edit'; sfx.wrong();
            const frame = run.steps.at(-1);
            const message = (frame.error ? `第 ${frame.slot + 1} 个箭头：` : '') + failures[run.result];
            status.textContent = message;
            showModal({ badge: '🚚', title: '再看看路线', desc: message,
              actions: [{ label: '回去改箭头', className: 'btn-primary' }] });
          }
          refresh();
          return;
        }
        const frame = run.steps[index++];
        position(frame.cell);
        tiles[frame.cell].classList.add('visited');
        status.textContent = (mode === 'box' ? `第 ${frame.cycle} 遍 · ` : '') +
          `第 ${frame.slot + 1} 个箭头，向${DIRECTIONS[arrows[frame.slot]].name}` +
          (map.ice?.includes(frame.cell) ? '滑！' : '。');
        refresh(frame.slot);
        timer = setTimeout(step, 360);
      }
      step();
    }
    root.replaceChildren(h('header', {}, h('h2', {}, challengeNames[mode]), h('span', { className: 'delivery-ticket' }, '第 ' + round + ' 题')),
      h('h3', {}, prompts[mode]), board,
      h('div', { className: 'delivery-legend' }, map.ice ? h('span', {}, deliveryIcon('ice'), '冰面') : null, h('span', {}, deliveryIcon('tree'), '不能走'), h('span', {}, deliveryIcon('goal'), '小店')),
      h('div', { className: 'delivery-program' },
        h('div', { className: 'delivery-program-head' }, h('b', {}, mode === 'box' ? '盒里的箭头' : '行车路线'), meter),
        strip, h('div', { className: 'delivery-keys' }, keys),
        mode === 'box' ? h('label', { className: 'delivery-repeat' }, '整盒重复 ', times) : null,
        h('div', { className: 'delivery-actions' }, reset, go, next), status));
    position(map.start);
    refresh();
  }
  start();
  return () => { clearTimeout(timer); root.remove(); };
}
