import { h } from '../core/dom.js';

// Reading order on the four-column, two-row portrait sheet.
const names = ['双马尾小朋友', '卷发小朋友', '圆框眼镜小朋友', '棒球帽小朋友',
  '短发小朋友', '丸子头小朋友', '花夹小朋友', '波浪发眼镜小朋友'];

export function teamPortrait(index) {
  return h('span', {
    className: 'poker-portrait', role: 'img', 'aria-label': names[index],
    style: { backgroundPosition: (index % 4) * 100 / 3 + '% ' + Math.floor(index / 4) * 100 + '%' },
  });
}

export function playerSetup(choices, onStart) {
  const start = h('button', { type: 'button', className: 'btn btn-primary btn-lg',
    disabled: choices.includes(null), onClick: onStart }, '开始游戏');
  const teams = ['蓝队', '红队'].map((name, team) =>
    h('fieldset', { className: 'poker-setup-team' },
      h('legend', { className: 'poker-player-name team-' + (team === 0 ? 'blue' : 'red') }, name + '小朋友'),
      h('span', { className: 'poker-neutral-face', 'aria-label': '待揭晓头像', role: 'img' }, '☺'),
      h('div', { className: 'poker-setup-options' },
        ...[['boy', '男生'], ['girl', '女生']].map(([value, label]) =>
          h('label', {}, h('input', { type: 'radio', name: 'poker-seat-' + team, value,
            checked: choices[team] === value, onChange: () => {
              choices[team] = value;
              start.disabled = choices.includes(null);
            } }), label)))));
  return h('section', { className: 'poker-setup' }, h('h3', {}, '你是谁？'),
    h('p', {}, '两位小朋友各选一下，开始游戏就能看到自己的头像啦！'),
    h('div', { className: 'poker-setup-teams' }, teams), start);
}
