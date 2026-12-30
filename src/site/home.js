import { h } from '../core/dom.js';
import { subjects } from './subjects.js?v=2.6.1';
import { GAMES } from '../games/registry.js?v=1.12.0';
import { readStoredProgress } from '../core/storage.js?v=2.1.0';
import { readSeen } from '../core/englishCollection.js?v=2.2.0';
import { totalCards } from '../logic/englishCards.js?v=2.2.0';

import { readForest } from '../logic/forestProgress.js?v=2.6.0';
import { readPractice } from '../logic/larkPractice.js?v=2.6.0';

const summaries = {
  chinese: () => {
    let practiced = 0, cards = 0;
    try { practiced = Object.keys(readPractice(localStorage)).length; } catch { /* Still show the games. */ }
    try { cards = readForest(localStorage).length; } catch { /* Still show the bookshelf. */ }
    return practiced || cards ? `背诵 ${practiced} 篇 · 闯关 ${cards} 张` : '5 个小游戏 · 22 张背诵卡';
  },
  math: () => {
    const { stamps } = readStoredProgress();
    const collected = GAMES.filter(game => Object.hasOwn(stamps, game.id)).length;
    return collected ? `已集 ${collected} / ${GAMES.length} 枚印章` : `${GAMES.length} 个闯关游戏`;
  },
  english: () => {
    const collected = readSeen().size;
    return collected ? `已见 ${collected} / ${totalCards} 张词卡` : `A–Z · ${totalCards} 张词卡`;
  },
};
function renderSubjects() {
  document.querySelector('#subject-list').replaceChildren(...subjects.map(subject => {
    const summary = summaries[subject.id]?.();
    return h('a', { className: 'subject-card', href: './' + subject.page, dataset: { theme: subject.theme } },
      h('div', { className: 'subject-copy' },
        h('h3', {}, subject.name), h('p', {}, subject.description),
        h('span', { className: 'subject-action' }, subject.action, ' →')),
      h('span', { className: 'subject-picture', style: { backgroundPosition: subject.art }, 'aria-hidden': 'true' }),
      summary ? h('span', { className: 'subject-summary' }, summary) : null);
  }));
}
renderSubjects();
window.addEventListener('pageshow', event => {
  if (event.persisted) renderSubjects();
});
