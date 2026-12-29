import { GAMES } from './games/registry.js?v=1.12.0';
import { sfx } from './core/sound.js';
import { progressStore } from './core/storage.js';
import { launchConfetti } from './core/confetti.js';
import { h, clearEl, createSvgFromStatic } from './core/dom.js';

import { mountClassifierGame } from './games/classifierGame.js?v=1.1.2';
import { mountTowerGame } from './games/towerGame.js';
import { mountHanoiGame } from './games/hanoiGame.js';
import { mountMathGame } from './games/mathGame.js';
import { mountClockGame } from './games/clockGame.js';
import { mountPokerGame } from './games/pokerGame.js?v=1.14.0';

import { mountBalanceGame } from './games/balanceGame.js?v=1.5.1';

import { mountMosaicGame } from './games/mosaicGame.js?v=1.5.2';

import { mountDeliveryGame } from './games/deliveryGame.js?v=1.12.0';

import { mountBrickGame } from './games/brickGame.js?v=1.10.1';

const MOUNT_MAP = {
  bricks: mountBrickGame,
  delivery: mountDeliveryGame,
  mosaic: mountMosaicGame,
  balance: mountBalanceGame,
  classifier: mountClassifierGame,
  tower: mountTowerGame,
  hanoi: mountHanoiGame,
  math: mountMathGame,
  clock: mountClockGame,
  poker: mountPokerGame,
};

const topbarEl = document.querySelector('.topbar');
const appMain = document.getElementById('app-main');
const btnHome = document.getElementById('btn-home');
const btnPassport = document.getElementById('btn-passport');
const btnSound = document.getElementById('btn-sound');
const btnVoice = document.getElementById('btn-voice');
const stampCountEl = document.getElementById('stamp-count');

const modalBackdrop = document.getElementById('modal-backdrop');
const modalBadge = document.getElementById('modal-badge');
const modalTitle = document.getElementById('modal-title');
const modalDesc = document.getElementById('modal-desc');
const modalExtra = document.getElementById('modal-extra');
const modalActions = document.getElementById('modal-actions');

let activeGameId = null;
let activeCleanup = null;
let activeMountToken = 0;
let lastFocusedBeforeModal = null;

function isModalOpen() {
  return !modalBackdrop.classList.contains('hidden');
}

function syncSettingsUI() {
  const settings = progressStore.getSettings();
  sfx.setSoundEnabled(settings.sound);
  sfx.setVoiceEnabled(settings.voice);
  btnSound.setAttribute('aria-pressed', String(settings.sound));
  btnSound.textContent = settings.sound ? '🔊' : '🔇';
  btnVoice.setAttribute('aria-pressed', String(settings.voice));
  btnVoice.textContent = settings.voice ? '🗣️' : '🤫';
}

function updateStampCount() {
  const stamps = progressStore.getStamps();
  const count = GAMES.filter((g) => Boolean(stamps[g.id])).length;
  stampCountEl.textContent = `${count} / ${GAMES.length}`;
  return { stamps, count };
}

function closeModal() {
  modalBackdrop.classList.add('hidden');
  clearEl(modalExtra);
  clearEl(modalActions);
  if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function' && lastFocusedBeforeModal.isConnected) {
    lastFocusedBeforeModal.focus();
  }
  lastFocusedBeforeModal = null;
}

function showModal({ badge, title, desc, extraNode = null, actions = [] }) {
  lastFocusedBeforeModal = document.activeElement;
  modalBadge.textContent = badge;
  modalTitle.textContent = title;
  modalDesc.textContent = desc;
  clearEl(modalExtra);
  if (extraNode) modalExtra.appendChild(extraNode);
  clearEl(modalActions);
  let firstBtn = null;
  for (const act of actions) {
    const btn = h(
      'button',
      {
        type: 'button',
        className: `btn ${act.className || ''}`,
        onClick: () => {
          sfx.click();
          closeModal();
          if (act.onClick) act.onClick();
        },
      },
      act.label,
    );
    if (!firstBtn) firstBtn = btn;
    modalActions.appendChild(btn);
  }
  modalBackdrop.classList.remove('hidden');
  firstBtn?.focus();
}

function showPassportModal() {
  const { stamps, count } = updateStampCount();
  const allCleared = count === GAMES.length;

  const grid = h(
    'div',
    { className: 'passport-grid' },
    ...GAMES.map((g) => {
      const record = stamps[g.id];
      return h(
        'div',
        { className: `passport-row ${record ? 'earned' : ''}` },
        h('span', { style: { fontSize: '20px' } }, record ? '🏅' : '⬜'),
        h(
          'div',
          {},
          h('div', {}, g.title),
          h(
            'div',
            { style: { fontSize: '11px', color: '#6b7280', fontWeight: '600' } },
            record ? `最佳：${record.bestNote}` : '尚未过关',
          ),
        ),
      );
    }),
  );

  const storageNotice = !progressStore.isPersisted()
    ? h(
        'p',
        { style: { fontSize: '12px', color: '#d9480f', marginTop: '10px', fontWeight: '700' } },
        '⚠️ 当前浏览器禁止本地存储，印章仅在本次打开期间保留。',
      )
    : null;

  showModal({
    badge: allCleared ? '👑' : '📘',
    title: allCleared ? '数学游园会总冠军！' : '我的闯关集章护照',
    desc: allCleared
      ? `太了不起啦！你已经集齐全部 ${GAMES.length} 枚闯关印章，获得「趣味数学游园会总冠军」荣誉！`
      : `当前已收集 ${count} / ${GAMES.length} 枚印章，继续挑战剩下项目吧！`,
    extraNode: h('div', {}, grid, storageNotice),
    actions: [
      { label: '继续游玩', className: 'btn-primary' },
      ...(count > 0
        ? [
            {
              label: '清空印章记录',
              className: 'btn-ghost',
              onClick: () => {
                progressStore.resetAllStamps();
                updateStampCount();
                if (!activeGameId) renderHub();
              },
            },
          ]
        : []),
    ],
  });
}

function handleGamePass(
  mountToken,
  gameId,
  { summary = '闯关成功！', bestNote = '已过关', score = null, onReplay, deferModal = false } = {},
) {
  // Guard against stale async settlement callbacks from an unmounted or superseded game session
  if (mountToken !== activeMountToken || activeGameId !== gameId) {
    return null;
  }

  const prevCount = GAMES.filter((g) => progressStore.hasStamp(g.id)).length;
  const { persisted } = progressStore.recordPass(gameId, bestNote, score);
  const { count } = updateStampCount();
  const game = GAMES.find((g) => g.id === gameId);

  sfx.win();
  launchConfetti(count === GAMES.length ? 150 : 95);
  sfx.speak(`太棒了！${game?.title || ''}闯关成功！`);

  const justCompletedAll = prevCount < GAMES.length && count === GAMES.length;

  const openPassModal = () => {
    const actions = [];
    if (typeof onReplay === 'function') {
      actions.push({
        label: '再玩一次',
        className: 'btn-warning',
        onClick: () => {
          if (mountToken === activeMountToken && activeGameId === gameId) {
            onReplay();
          } else {
            openGame(gameId);
          }
        },
      });
    }
    const nextGame = GAMES.find((g) => !progressStore.hasStamp(g.id));
    if (nextGame) {
      actions.push({
        label: `挑战下一关：${nextGame.title}`,
        className: 'btn-success',
        onClick: () => openGame(nextGame.id),
      });
    }
    actions.push({
      label: '返回游园会大厅',
      className: 'btn-primary',
      onClick: () => renderHub(),
    });

    const persistWarn = persisted ? '' : '（提示：浏览器存储受限，本枚印章仅在本次会话有效）';

    showModal({
      badge: justCompletedAll ? '👑' : '🏆',
      title: justCompletedAll ? '全通关！总冠军诞生！' : `${game?.title || ''} 过关啦！`,
      desc: justCompletedAll
        ? `${summary} 恭喜你集齐全部 ${GAMES.length} 枚游园会印章！${persistWarn}`
        : `${summary} 获得「${game?.title}」金色印章一枚（当前集章 ${count}/${GAMES.length}）。${persistWarn}`,
      actions,
    });
  };

  if (!deferModal) {
    openPassModal();
  }
  return openPassModal;
}

function cleanupActiveGame() {
  activeMountToken += 1;
  closeModal();
  if (typeof activeCleanup === 'function') {
    try {
      activeCleanup();
    } catch {
      // Ignore teardown errors
    }
  }
  activeCleanup = null;
}

function renderHub() {
  cleanupActiveGame();
  activeGameId = null;
  btnHome.classList.add('hidden');
  topbarEl?.classList.remove('in-game');
  clearEl(appMain);

  const { stamps, count } = updateStampCount();

  const banner = h(
    'section',
    { className: 'hub-banner' },
    h(
      'div',
      {},
      h('h2', {}, count === GAMES.length ? `🎉 恭喜通关全部 ${GAMES.length} 大游园会挑战！` : '🎈 欢迎来到趣味数学游园会！'),
      h(
        'p',
        {},
        count === GAMES.length
          ? '你已经是数学小达人啦，可以随时重新挑战任意关卡刷新纪录！'
          : `选择任意一个闯关摊位开始挑战，集齐 ${GAMES.length} 枚金色印章赢取总冠军奖状！`,
      ),
    ),
    h(
      'div',
      { className: 'stamp-dots', title: `已集章 ${count}/${GAMES.length}` },
      ...GAMES.map((g) =>
        h(
          'div',
          {
            className: `stamp-dot ${stamps[g.id] ? 'earned' : ''}`,
            title: `${g.title}${stamps[g.id] ? '（已过关）' : ''}`,
          },
          stamps[g.id] ? '⭐' : g.emoji,
        ),
      ),
    ),
  );

  const grid = h(
    'section',
    { className: 'booth-grid', 'aria-label': '游园会关卡' },
    ...GAMES.map((game) => {
      const record = stamps[game.id];
      const card = h(
        'button',
        {
          type: 'button',
          className: 'booth-card',
          style: { '--booth-tint': game.tint },
          onClick: () => {
            sfx.click();
            openGame(game.id);
          },
        },
        h(
          'div',
          { className: 'booth-head' },
          h(
            'div',
            { className: 'booth-title-wrap' },
            h(
              'div',
              { className: 'booth-tag-row' },
              h('span', { className: 'booth-tag' }, `${game.emoji} ${game.tag}`),
              record ? h('span', { className: 'pass-stamp' }, '★ 已过关') : null,
            ),
            h('h3', { className: 'booth-title' }, game.title),
          ),
          h('div', { className: 'booth-art' }, createSvgFromStatic(game.svg)),
        ),
        h('p', { className: 'booth-rule' }, h('strong', {}, '闯关规则：'), game.rule),
        h(
          'div',
          { className: 'booth-footer' },
          h(
            'span',
            { className: `booth-status ${record ? 'cleared' : ''}` },
            record ? `🏅 最佳：${record.bestNote}` : '待挑战 · 点击进入',
          ),
          h('span', { className: 'btn btn-sm btn-primary' }, record ? '再玩一次 →' : '开始闯关 →'),
        ),
      );
      return card;
    }),
  );

  appMain.appendChild(banner);
  appMain.appendChild(h('a', { className: 'english-entry', href: './english.html' },
    h('span', {}, 'Aa　英语嘉年华'), h('span', {}, '去抽单词卡 →')));
  appMain.appendChild(grid);
}

function openGame(gameId) {
  const game = GAMES.find((g) => g.id === gameId);
  const mountFn = MOUNT_MAP[gameId];
  if (!game || !mountFn) {
    renderHub();
    return;
  }

  cleanupActiveGame();
  const mountToken = activeMountToken;
  activeGameId = gameId;
  btnHome.classList.remove('hidden');
  topbarEl?.classList.add('in-game');
  clearEl(appMain);

  activeCleanup = mountFn(appMain, {
    game,
    sfx,
    isModalOpen,
    showModal,
    onPass: (info) => handleGamePass(mountToken, gameId, info),
    onBack: () => renderHub(),
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

btnHome.addEventListener('click', () => {
  sfx.click();
  renderHub();
});

btnPassport.addEventListener('click', () => {
  sfx.click();
  showPassportModal();
});

btnSound.addEventListener('click', () => {
  const next = !sfx.isSoundEnabled();
  progressStore.updateSettings({ sound: next });
  syncSettingsUI();
  if (next) sfx.pop();
});

btnVoice.addEventListener('click', () => {
  const next = !sfx.isVoiceEnabled();
  progressStore.updateSettings({ voice: next });
  syncSettingsUI();
  if (next) sfx.speak('语音鼓励已开启，小朋友加油！');
});

modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) {
    closeModal();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isModalOpen()) {
    closeModal();
  }
});

syncSettingsUI();
renderHub();
