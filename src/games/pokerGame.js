import { teamPortrait, playerSetup } from './pokerAvatars.js?v=1.14.0';
import { h, clearEl, onKeyActivate } from '../core/dom.js';
import {
  POKER_LEVELS,
  getPokerLevel,
  drawTeamPortraits,
  createPokerState,
  drawPokerCard,
  standPokerTurn,
  chooseAiPokerAction,
} from '../logic/pokerLogic.js?v=1.14.0';

function renderCardPips(card) {
  if (card.value <= 3) {
    return h('div', { className: 'card-pips' }, card.suit.repeat(card.value));
  }
  if (card.value <= 6) {
    const topCount = Math.ceil(card.value / 2);
    const botCount = card.value - topCount;
    return h(
      'div',
      { className: 'card-pips two-rows' },
      h('div', {}, card.suit.repeat(topCount)),
      h('div', {}, card.suit.repeat(botCount)),
    );
  }
  return h('div', { className: 'card-pips' }, `${card.suit} × ${card.value}`);
}

function renderPlayingCard(card, teamColor, isNewest = false) {
  return h(
    'div',
    { className: `playing-card team-${teamColor} ${isNewest ? 'is-new' : ''}`.trim() },
    h('div', { className: 'card-corner' }, `${card.value}${card.suit}`),
    h('div', { className: 'card-center' }, String(card.value)),
    renderCardPips(card),
    h('div', { className: 'card-corner bottom' }, `${card.value}${card.suit}`),
  );
}

export function mountPokerGame(container, { game, sfx, onPass }) {
  let mode = 'ai';
  let targetLimit = 10; // Elevated default challenge (6 / 10 / 15 / 21 selectable!)
  let autoCalc = false; // Default OFF: encourage kids to calculate mentally!
  let state = createPokerState(mode, Math.random, targetLimit);
  let portraits = null;
  let choices = [null, null];
  let openPassModalFn = null;
  let feedback = {
    text: '当前目标上限 10 点（可上方切换 6 / 10 / 15 / 21 点），默认关闭自动算点数，请自己口算哦！',
    tone: '',
  };
  let destroyed = false;
  let roundToken = 0;
  const pendingTimers = new Set();

  const root = h('div', { className: 'game-shell' });
  container.appendChild(root);

  function scheduleTimer(fn, ms) {
    const token = roundToken;
    const id = setTimeout(() => {
      pendingTimers.delete(id);
      if (destroyed || token !== roundToken) return;
      fn();
    }, ms);
    pendingTimers.add(id);
    return id;
  }

  function clearPendingTimers() {
    for (const id of pendingTimers) {
      clearTimeout(id);
    }
    pendingTimers.clear();
  }

  function reset(nextMode = mode, nextLimit = targetLimit) {
    roundToken += 1;
    clearPendingTimers();
    if (mode !== nextMode || portraits) choices = [null, null];
    portraits = null;
    mode = nextMode;
    targetLimit = nextLimit;
    openPassModalFn = null;
    state = createPokerState(mode, Math.random, targetLimit);
    const lv = getPokerLevel(targetLimit);
    feedback = {
      text:
        mode === 'ai'
          ? `新的一局【${lv.label}】！牌面 1~${lv.maxCard} 点，和超过 ${lv.limit} 点淘汰。你先手，点「摸一张牌」开始！`
          : `双人对战【${lv.label}】！牌面 1~${lv.maxCard} 点，和超过 ${lv.limit} 点淘汰。蓝队先手！`,
      tone: '',
    };
    render();
  }

  function formatDrawFeedback(player, card) {
    if (autoCalc) {
      return `${player.name}摸到了 ${card.value}，当前牌面之和为 ${player.sum}。`;
    }
    return `${player.name}摸到了 ${card.value}（已摸 ${player.cards.length} 张，请自己算算现在一共几点哦！）。`;
  }

  function formatStandFeedback(player) {
    const nextName = state.players[state.currentPlayer].name;
    if (autoCalc) {
      return `${player.name}选择见好就收（停在 ${player.sum} 点），轮到${nextName}！`;
    }
    return `${player.name}选择见好就收（停牌），轮到${nextName}！`;
  }

  function handleMatchEnd() {
    if (state.status !== 'finished') return;
    if (state.winner === 'draw') {
      sfx.click();
      render();
      return;
    }

    const snapshotReason = state.reason;
    const snapshotMode = mode;
    const snapshotLimit = state.limit;
    const winnerPlayer = state.players[state.winner];
    const p0Sum = state.players[0].sum;
    const winnerSum = winnerPlayer.sum;

    // Defer modal so the celebration popup NEVER covers the cards or busted arithmetic reveal!
    if (snapshotMode === 'ai') {
      if (state.winner === 0) {
        openPassModalFn = onPass({
          summary: snapshotReason,
          bestNote: `${snapshotLimit}点人机胜 · ${p0Sum}点`,
          score: snapshotLimit * 1000 + p0Sum,
          deferModal: true,
          onReplay: () => reset('ai', snapshotLimit),
        });
      } else {
        sfx.wrong();
      }
    } else {
      openPassModalFn = onPass({
        summary: `双人对决精彩结束！${snapshotReason}`,
        bestNote: `${snapshotLimit}点双人对决 · ${winnerPlayer.name}胜`,
        score: snapshotLimit * 1000 + winnerSum,
        deferModal: true,
        onReplay: () => reset('pvp', snapshotLimit),
      });
    }
    render();
  }

  function scheduleAiIfNeeded() {
    if (mode !== 'ai' || state.status !== 'playing' || state.currentPlayer !== 1) return;
    scheduleTimer(() => {
      if (state.status !== 'playing' || state.currentPlayer !== 1) return;
      const aiPlayer = state.players[1];
      const action = chooseAiPokerAction(state);
      if (action === 'draw') {
        const res = drawPokerCard(state);
        sfx.cardFlip();
        if (res.busted) {
          feedback = { text: `💥 ${res.message}`, tone: 'ok' };
        } else if (res.finished) {
          feedback = { text: `🏁 ${state.reason}`, tone: 'ok' };
        } else {
          feedback = { text: `🤖 ${formatDrawFeedback(aiPlayer, res.card)}`, tone: '' };
        }
      } else {
        const res = standPokerTurn(state);
        sfx.click();
        feedback = {
          text: res.finished ? `🏁 ${state.reason}` : `🤖 ${formatStandFeedback(aiPlayer)}`,
          tone: res.finished ? 'ok' : '',
        };
      }
      render();
      if (state.status === 'finished') {
        handleMatchEnd();
      } else {
        scheduleAiIfNeeded();
      }
    }, 760);
  }

  function handleDraw(expectedPlayerIndex) {
    if (state.status !== 'playing') return;
    // Strictly bind each side's button to its own player index so double-taps can NEVER draw for opponent
    if (state.currentPlayer !== expectedPlayerIndex) return;
    if (mode === 'ai' && state.currentPlayer === 1) return;

    const actingPlayer = state.players[state.currentPlayer];
    const res = drawPokerCard(state);
    if (!res.ok) {
      sfx.wrong();
      feedback = { text: res.message, tone: 'warn' };
      render();
      return;
    }

    sfx.cardFlip();
    if (res.busted) {
      sfx.wrong();
      feedback = { text: `💥 ${res.message}`, tone: 'err' };
    } else if (res.finished) {
      feedback = { text: `🏁 ${state.reason}`, tone: 'ok' };
    } else {
      feedback = { text: formatDrawFeedback(actingPlayer, res.card), tone: '' };
    }

    render();
    if (res.finished) {
      handleMatchEnd();
    } else {
      scheduleAiIfNeeded();
    }
  }

  function handleStand(expectedPlayerIndex) {
    if (state.status !== 'playing') return;
    if (state.currentPlayer !== expectedPlayerIndex) return;
    if (mode === 'ai' && state.currentPlayer === 1) return;

    const actingPlayer = state.players[state.currentPlayer];
    const res = standPokerTurn(state);
    if (!res.ok) {
      sfx.wrong();
      feedback = { text: `💡 ${res.message}`, tone: 'warn' };
      render();
      return;
    }

    sfx.click();
    feedback = {
      text: res.finished ? `🏁 ${state.reason}` : `✋ ${formatStandFeedback(actingPlayer)}`,
      tone: res.finished ? 'ok' : '',
    };
    render();

    if (res.finished) {
      handleMatchEnd();
    } else {
      scheduleAiIfNeeded();
    }
  }

  function renderPlayerZone(player) {
    const isTurn = state.status === 'playing' && state.currentPlayer === player.index;
    const isFinished = state.status === 'finished';
    const isWinner = isFinished && state.winner === player.index;
    const isLoser = isFinished && state.winner !== null && state.winner !== 'draw' && state.winner !== player.index;
    const isDraw = isFinished && state.winner === 'draw';

    const showMathNow = autoCalc || isFinished;
    let eqText = '尚未摸牌';
    if (player.cards.length > 0) {
      if (showMathNow) {
        const expr =
          player.cards.length === 1
            ? `和为 ${player.sum}`
            : `${player.cards.map((c) => c.value).join(' + ')} = ${player.sum}`;
        eqText = isFinished && !autoCalc ? `揭晓：${expr}` : expr;
      } else {
        eqText = `已摸 ${player.cards.length} 张 · 自行口算`;
      }
    }

    const sumClass =
      showMathNow && player.sum > state.limit
        ? 'danger'
        : showMathNow && player.sum === state.limit
          ? 'perfect'
          : '';

    let statusText = '';
    if (player.busted) statusText = `💥 合计 ${player.sum} 点（超过 ${state.limit} 点淘汰）`;
    else if (isFinished && isWinner) statusText = `🏆 合计 ${player.sum} 点获胜！`;
    else if (isFinished && isDraw) statusText = `🤝 合计 ${player.sum} 点平局`;
    else if (isFinished) statusText = `合计 ${player.sum} 点`;
    else if (player.stood) statusText = '✋ 已停牌';
    else if (isTurn) statusText = mode === 'ai' && player.index === 1 ? '🤔 正在思考...' : '👉 轮到你操作';
    else statusText = '⏳ 等待对方';

    const teamColor = player.index === 0 ? 'blue' : 'red';
    const isAiSide = mode === 'ai' && player.index === 1;
    const canAct = state.status === 'playing' && isTurn && !isAiSide;
    const drawBtnClass = teamColor === 'blue' ? 'btn-primary' : 'btn-danger';

    const playerActionBar =
      state.status === 'playing' && !isAiSide
        ? h(
            'div',
            { className: 'poker-side-actions' },
            h(
              'button',
              {
                type: 'button',
                className: `btn ${drawBtnClass}`,
                disabled: !canAct,
                onClick: () => handleDraw(player.index),
              },
              teamColor === 'blue' ? '🃏 摸一张牌' : '🃏 摸一张牌',
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'btn btn-warning',
                disabled: !canAct || player.cards.length === 0,
                onClick: () => handleStand(player.index),
              },
              '✋ 停牌',
            ),
          )
        : null;

    const verdictBadge = isWinner
      ? h('span', { className: 'poker-verdict win', 'aria-label': '获胜' }, '胜')
      : isLoser
        ? h('span', { className: 'poker-verdict lose', 'aria-label': '失败' }, '负')
        : isDraw
          ? h('span', { className: 'poker-verdict draw', 'aria-label': '平局' }, '平')
          : null;

    const lastDrawnId =
      state.lastDrawnCard && state.lastDrawnCard.playerIndex === player.index
        ? state.lastDrawnCard.card.id
        : null;

    return h(
      'div',
      {
        className: `poker-player-zone team-${teamColor} ${isTurn ? 'active-turn' : ''} ${player.busted ? 'busted' : ''} ${
          isWinner ? 'winner' : ''
        }`.trim(),
      },
      h(
        'div',
        { className: 'poker-player-head' },
        h(
          'div',
          { className: 'poker-player-title-group' },
          mode === 'pvp' ? teamPortrait(portraits[player.index]) : null,
          h('div', { className: `poker-player-name team-${teamColor}` },
            mode === 'pvp' ? player.name : `${player.avatar} ${player.name}`),
          verdictBadge,
        ),
        h('span', { className: `poker-sum-pill ${sumClass}`.trim() }, eqText),
      ),
      h(
        'div',
        { className: 'poker-hand' },
        ...(player.cards.length > 0
          ? player.cards.map((c) => renderPlayingCard(c, teamColor, c.id === lastDrawnId))
          : [
              h(
                'span',
                { style: { fontSize: '13px', color: '#868e96', fontWeight: '700', margin: 'auto' } },
                '还没有摸牌哦',
              ),
            ]),
      ),
      h(
        'div',
        { style: { fontSize: '12.5px', fontWeight: '800', color: player.busted ? '#c92a2a' : '#4e5685', marginTop: 'auto' } },
        statusText,
      ),
      playerActionBar,
    );
  }

  function render() {
    clearEl(root);
    const activePlayer = state.players[state.currentPlayer];
    const needsSetup = mode === 'pvp' && !portraits;
    const levelDef = getPokerLevel(targetLimit);

    const header = h(
      'div',
      { className: 'game-header-card' },
      h(
        'div',
        { className: 'game-title-block' },
        h('h2', {}, `${game.emoji} ${game.title}`),
        h('p', { className: 'game-rule-pill' }, `闯关规则：${levelDef.desc}（牌面之和大的获胜，平局重赛）`),
      ),
      h(
        'div',
        { className: 'game-metrics' },
        h('span', { className: 'metric-pill' }, `🎴 余牌 ${state.deck.length} 张`),
        h('span', { className: 'metric-pill' }, `🚫 上限 ${state.limit} 点`),
        h(
          'button',
          {
            type: 'button',
            className: `btn btn-sm ${autoCalc ? 'btn-warning' : 'btn-ghost'}`,
            'aria-pressed': String(autoCalc),
            onClick: () => {
              sfx.click();
              autoCalc = !autoCalc;
              render();
            },
          },
          autoCalc ? '🧮 自动算点数：开' : '🧠 自动算点数：关（自己算）',
        ),
      ),
    );

    // Difficulty limit bar (6 / 10 / 15 / 21)
    const limitBar = h(
      'div',
      { className: 'toolbar-row', style: { marginBottom: '10px' } },
      h(
        'div',
        { className: 'segmented', role: 'tablist', 'aria-label': '点数上限难度' },
        ...Object.values(POKER_LEVELS).map((lv) =>
          h(
            'button',
            {
              type: 'button',
              className: lv.limit === targetLimit ? 'active' : '',
              onClick: () => {
                if (lv.limit !== targetLimit) {
                  sfx.click();
                  reset(mode, lv.limit);
                }
              },
            },
            lv.label,
          ),
        ),
      ),
      h(
        'div',
        { className: 'segmented', role: 'tablist', 'aria-label': '对战模式' },
        h(
          'button',
          {
            type: 'button',
            className: mode === 'ai' ? 'active' : '',
            onClick: () => {
              if (mode !== 'ai') {
                sfx.click();
                reset('ai', targetLimit);
              }
            },
          },
          '🤖 人机对战',
        ),
        h(
          'button',
          {
            type: 'button',
            className: mode === 'pvp' ? 'active' : '',
            onClick: () => {
              if (mode !== 'pvp') {
                sfx.click();
                reset('pvp', targetLimit);
              }
            },
          },
          '👫 双人对战',
        ),
      ),
      needsSetup ? null : h(
        'button',
        {
          type: 'button',
          className: 'btn btn-sm btn-ghost',
          onClick: () => {
            sfx.click();
            reset(mode, targetLimit);
          },
        },
        '🔄 重新发牌',
      ),
    );

    if (needsSetup) {
      root.append(header, h('section', { className: 'stage-card' }, limitBar, playerSetup(choices, () => {
        portraits = drawTeamPortraits(choices);
        if (!portraits) return;
        sfx.click();
        render();
        root.querySelector('.poker-side-actions button')?.focus({ preventScroll: true });
      })));
      return;
    }

    const activeTeam = state.currentPlayer === 0 ? 'blue' : 'red';
    const deckClickable = state.status === 'playing' && mode === 'ai' && state.currentPlayer === 0;
    const deckActionLabel =
      state.status !== 'playing'
        ? '本局结束'
        : mode === 'pvp'
          ? activeTeam === 'blue'
            ? '⬅️ 蓝队回合'
            : '红队回合 ➡️'
          : activeTeam === 'blue'
            ? '点我摸牌'
            : 'AI思考中';

    const deckStack = h(
      'div',
      {
        className: `deck-stack team-${activeTeam} ${!deckClickable ? 'disabled' : ''}`.trim(),
        role: deckClickable ? 'button' : 'status',
        tabIndex: deckClickable ? 0 : -1,
        'aria-label': deckClickable ? '点击摸一张牌' : `当前为${activePlayer.name}回合`,
        onClick: deckClickable ? () => handleDraw(0) : null,
        onKeydown: deckClickable ? onKeyActivate(() => handleDraw(0)) : null,
      },
      h('div', {}, h('div', { style: { fontSize: '24px' } }, '🃏'), h('div', {}, deckActionLabel)),
    );

    const controls =
      state.status === 'playing'
        ? null
        : h(
            'div',
            { className: 'poker-controls' },
            h(
              'button',
              {
                type: 'button',
                className: 'btn btn-success btn-lg',
                onClick: () => {
                  sfx.click();
                  reset(mode, targetLimit);
                },
              },
              '🎴 再来一局',
            ),
            typeof openPassModalFn === 'function'
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-warning btn-lg',
                    onClick: () => {
                      sfx.click();
                      openPassModalFn();
                    },
                  },
                  '🏆 已获印章 · 查看奖状 / 下一关',
                )
              : null,
          );

    const stage = h(
      'section',
      { className: 'stage-card' },
      limitBar,
      h('div', { className: `feedback-banner ${feedback.tone}`.trim() }, feedback.text),
      h('div', { style: { height: '12px' } }),
      h(
        'div',
        { className: 'poker-table' },
        h(
          'div',
          { className: 'poker-arena' },
          renderPlayerZone(state.players[0]),
          h(
            'div',
            { className: 'poker-deck-col' },
            deckStack,
            h(
              'div',
              { style: { fontSize: '12px', fontWeight: '900', color: '#5c340b', textAlign: 'center' } },
              `牌面 1~${state.maxCard} · 余 ${state.deck.length} 张`,
            ),
          ),
          renderPlayerZone(state.players[1]),
        ),
        controls,
      ),
    );

    root.appendChild(header);
    root.appendChild(stage);
  }

  render();

  return () => {
    destroyed = true;
    roundToken += 1;
    clearPendingTimers();
  };
}
