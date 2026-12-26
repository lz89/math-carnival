import { h, clearEl } from '../core/dom.js';
import {
  MATH_CARD_COUNT,
  createMathState,
  drawMathRound,
  submitMathAnswer,
} from '../logic/mathLogic.js';

export function mountMathGame(container, { game, sfx, isModalOpen, onPass }) {
  let state = createMathState('within10');
  let feedback = { text: '点击「抽取三张口算题卡」开始快速口答挑战！', tone: '' };
  let liveSec = '0.0';
  let timerId = null;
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

  function stopTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    timerId = setInterval(() => {
      if (destroyed) {
        stopTimer();
        return;
      }
      if (state.phase === 'playing' && state.startedAt) {
        liveSec = ((Date.now() - state.startedAt) / 1000).toFixed(1);
        const pill = root.querySelector('#math-timer-pill');
        if (pill) pill.textContent = `⏱️ ${liveSec} 秒`;
      }
    }, 100);
  }

  function startNewRound() {
    if (destroyed) return;
    roundToken += 1;
    clearPendingTimers();
    sfx.cardFlip();
    drawMathRound(state);
    liveSec = '0.0';
    feedback = { text: '题卡已翻开！请大声口答并点选/输入第 1 张题卡答案。', tone: '' };
    startTimer();
    render();
  }

  function switchMode(nextMode) {
    if (state.mode === nextMode) return;
    roundToken += 1;
    clearPendingTimers();
    sfx.click();
    stopTimer();
    state = createMathState(nextMode);
    liveSec = '0.0';
    feedback = {
      text: `已切换到【${nextMode === 'within10' ? '10以内加减法' : '20以内加减法'}】，点击抽取三张题卡吧！`,
      tone: '',
    };
    render();
  }

  function handleAnswerSubmit(value) {
    const res = submitMathAnswer(state, value);
    if (!res.ok) {
      sfx.wrong();
      feedback = { text: `💡 ${res.message}`, tone: 'warn' };
      render();
      return;
    }

    if (res.isCorrect) {
      sfx.correct();
    } else {
      sfx.wrong();
    }

    if (res.finished) {
      stopTimer();
      const snapshotSec = res.elapsedSec.toFixed(1);
      const snapshotElapsedMs = state.elapsedMs;
      const snapshotModeLabel = state.mode === 'within10' ? '10以内' : '20以内';
      liveSec = snapshotSec;

      if (res.passed) {
        feedback = {
          text: `🎉 三张口算题卡全部答对！总用时 ${snapshotSec} 秒，口算小神童！`,
          tone: 'ok',
        };
        render();
        scheduleTimer(() => {
          onPass({
            summary: `你快速答完三张${snapshotModeLabel}口算题卡，全部答对，用时 ${snapshotSec} 秒！`,
            bestNote: `${snapshotModeLabel}全对 · ${snapshotSec}秒`,
            score: -snapshotElapsedMs,
            onReplay: () => startNewRound(),
          });
        }, 320);
      } else {
        feedback = {
          text: `本轮答对 ${res.correctCount} / ${MATH_CARD_COUNT} 题，需要全部答对才能过关哦！再抽三张挑战吧！`,
          tone: 'warn',
        };
        render();
      }
    } else {
      feedback = res.isCorrect
        ? { text: `✅ 第 ${res.answeredIndex + 1} 题答对！继续回答第 ${state.activeIndex + 1} 张题卡！`, tone: 'ok' }
        : {
            text: `❌ 第 ${res.answeredIndex + 1} 题正确答案是 ${res.card.answer}，先把剩下的答完再挑战下一组！`,
            tone: 'err',
          };
      render();
    }
  }

  function handleDigitInput(digit) {
    if (state.phase !== 'playing') return;
    if (state.inputBuffer.length >= 2) return;
    sfx.click();
    state.inputBuffer += String(digit);
    render();
  }

  function handleBackspace() {
    if (state.phase !== 'playing' || !state.inputBuffer) return;
    sfx.click();
    state.inputBuffer = state.inputBuffer.slice(0, -1);
    render();
  }

  function onKeyDown(e) {
    // Isolate background keyboard input when modal dialog is open (P2-16)
    if (destroyed || state.phase !== 'playing' || isModalOpen?.()) return;
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      handleDigitInput(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handleBackspace();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (state.inputBuffer !== '') {
        handleAnswerSubmit(state.inputBuffer);
      }
    }
  }

  document.addEventListener('keydown', onKeyDown);

  function render() {
    clearEl(root);

    const header = h(
      'div',
      { className: 'game-header-card' },
      h(
        'div',
        { className: 'game-title-block' },
        h('h2', {}, `${game.emoji} ${game.title}`),
        h('p', { className: 'game-rule-pill' }, `闯关规则：${game.rule}`),
      ),
      h(
        'div',
        { className: 'game-metrics' },
        h('span', { id: 'math-timer-pill', className: 'metric-pill' }, `⏱️ ${liveSec} 秒`),
        h('span', { className: 'metric-pill' }, `✅ 答对 ${state.correctCount} / ${MATH_CARD_COUNT}`),
      ),
    );

    const modeRow = h(
      'div',
      { className: 'toolbar-row', style: { marginBottom: '12px' } },
      h(
        'div',
        { className: 'segmented', role: 'tablist', 'aria-label': '口算难度选择' },
        h(
          'button',
          {
            type: 'button',
            className: state.mode === 'within10' ? 'active' : '',
            onClick: () => switchMode('within10'),
          },
          '10以内加减法（推荐）',
        ),
        h(
          'button',
          {
            type: 'button',
            className: state.mode === 'within20' ? 'active' : '',
            onClick: () => switchMode('within20'),
          },
          '20以内加减法（进阶）',
        ),
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'btn btn-primary',
          onClick: startNewRound,
        },
        state.phase === 'ready' ? '🃏 抽取三张口算题卡' : '🃏 再抽三张新题卡',
      ),
    );

    const cardsRow = h(
      'div',
      { className: 'math-cards-row' },
      ...(state.phase === 'ready'
        ? [0, 1, 2].map((i) =>
            h(
              'button',
              {
                type: 'button',
                className: 'math-card facedown',
                style: { cursor: 'pointer' },
                onClick: startNewRound,
              },
              h('div', { style: { fontSize: '36px' } }, '❓'),
              h('div', { style: { fontSize: '15px', fontWeight: '900' } }, `第 ${i + 1} 张题卡`),
              h('div', { style: { fontSize: '12px', opacity: '0.9' } }, '点击翻开'),
            ),
          )
        : state.cards.map((card, idx) => {
            const isActive = state.phase === 'playing' && idx === state.activeIndex;
            const cls =
              card.isCorrect === true
                ? 'correct'
                : card.isCorrect === false
                  ? 'wrong'
                  : isActive
                    ? 'active'
                    : '';

            let slotText = '?';
            if (card.userAnswer !== null) {
              slotText = String(card.userAnswer);
            } else if (isActive && state.inputBuffer !== '') {
              slotText = state.inputBuffer;
            }

            return h(
              'div',
              { className: `math-card ${cls}`.trim() },
              h(
                'div',
                { style: { fontSize: '12px', fontWeight: '800', color: '#6b7280' } },
                `题卡 ${idx + 1}`,
              ),
              h('div', { className: 'math-eq' }, card.expression),
              h('div', { className: 'math-ans-slot' }, slotText),
              card.isCorrect === true
                ? h('div', { style: { fontSize: '13px', fontWeight: '900', color: '#2b8a3e' } }, '✅ 答对啦')
                : card.isCorrect === false
                  ? h(
                      'div',
                      { style: { fontSize: '13px', fontWeight: '900', color: '#c92a2a' } },
                      `正确答案：${card.answer}`,
                    )
                  : isActive
                    ? h('div', { style: { fontSize: '12px', fontWeight: '800', color: '#e8590c' } }, '👆 请作答')
                    : h('div', { style: { fontSize: '12px', fontWeight: '700', color: '#adb5bd' } }, '等待作答'),
            );
          })),
    );

    let inputPad = null;
    if (state.phase === 'playing') {
      if (state.mode === 'within10') {
        inputPad = h(
          'div',
          {},
          h(
            'div',
            {
              style: {
                textAlign: 'center',
                fontSize: '13px',
                fontWeight: '800',
                color: '#4e5685',
                marginBottom: '10px',
              },
            },
            '大声口答后，直接点击答案数字即可提交（也支持键盘输入后按回车）：',
          ),
          h(
            'div',
            { className: 'math-quick-pad' },
            ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) =>
              h(
                'button',
                {
                  type: 'button',
                  className: 'math-num-btn',
                  onClick: () => handleAnswerSubmit(num),
                },
                String(num),
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'math-num-btn action',
                disabled: state.inputBuffer === '',
                onClick: () => handleAnswerSubmit(state.inputBuffer),
              },
              '确认',
            ),
          ),
        );
      } else {
        inputPad = h(
          'div',
          { className: 'math-quick-pad' },
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((num) =>
            h(
              'button',
              {
                type: 'button',
                className: 'math-num-btn',
                onClick: () => handleDigitInput(num),
              },
              String(num),
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'math-num-btn action',
              onClick: handleBackspace,
            },
            '⌫ 退格',
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'math-num-btn submit',
              disabled: state.inputBuffer === '',
              onClick: () => handleAnswerSubmit(state.inputBuffer),
            },
            '✅ 确认答案',
          ),
        );
      }
    }

    const stage = h(
      'section',
      { className: 'stage-card' },
      modeRow,
      h('div', { className: `feedback-banner ${feedback.tone}`.trim() }, feedback.text),
      cardsRow,
      inputPad,
    );

    root.appendChild(header);
    root.appendChild(stage);
  }

  render();

  return () => {
    destroyed = true;
    roundToken += 1;
    clearPendingTimers();
    stopTimer();
    document.removeEventListener('keydown', onKeyDown);
  };
}
