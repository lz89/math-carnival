import { h } from '../core/dom.js';

// Portraits are in reading order on the four-column, two-row sheet.
const portraits = [
  '双马尾女孩', '卷发男孩', '圆眼镜女孩', '棒球帽男孩',
  '短发男孩', '丸子头女孩', '花夹女孩', '圆眼镜男孩',
];
const chosen = [0, 4];
const teamNames = ['蓝队', '红队'];
const storageKey = team => 'math_carnival_poker_portrait_v1_' + team;

for (const team of chosen.keys()) {
  try {
    const saved = localStorage.getItem(storageKey(team));
    if (saved !== null && portraits[Number(saved)] && String(Number(saved)) === saved) {
      chosen[team] = Number(saved);
    }
  } catch { /* Use this session's choices when browser storage is unavailable. */ }
}

function portrait(index) {
  return h('span', {
    className: 'poker-portrait', 'aria-hidden': 'true',
    style: { backgroundPosition: (index % 4) * 100 / 3 + '% ' + Math.floor(index / 4) * 100 + '%' },
  });
}

export function teamAvatarButton(team, showModal) {
  const name = teamNames[team];
  const trigger = h('button', { type: 'button', className: 'poker-avatar-trigger', 'aria-haspopup': 'dialog', onClick: open });
  function update() {
    trigger.replaceChildren(portrait(chosen[team]), h('span', {}, '换头像'));
    trigger.setAttribute('aria-label', `${name}换头像，当前是${portraits[chosen[team]]}`);
  }
  function open() {
    const choices = portraits.map((label, i) =>
      h('label', { className: 'poker-avatar-option' },
        h('input', { type: 'radio', name: 'poker-portrait', value: i, checked: chosen[team] === i }),
        portrait(i), h('span', {}, label)));
    const grid = h('div', { className: 'poker-avatar-grid', role: 'radiogroup', 'aria-label': name + '头像' }, choices);
    showModal({
      badge: name === '蓝队' ? '🔵' : '🔴', title: name + '选头像', desc: '挑一个你喜欢的小朋友吧！', extraNode: grid,
      actions: [
        { label: '选好了', className: 'btn-primary', onClick: () => {
          chosen[team] = Number(grid.querySelector('input:checked').value);
          try { localStorage.setItem(storageKey(team), String(chosen[team])); } catch { /* Keep the choice in memory. */ }
          update();
        } },
        { label: '取消', className: 'btn-ghost' },
      ],
    });
    grid.querySelector('input:checked').focus();
  }
  update();
  return trigger;
}
