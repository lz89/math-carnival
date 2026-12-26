import { h, clearEl, onKeyActivate } from '../core/dom.js';
import {
  HANOI_DISC_COUNT,
  HANOI_LEVELS,
  PEG_NAMES,
  getHanoiLevel,
  createHanoiState,
  getTopDisc,
  syncHanoiClock,
  moveDisc,
  undoHanoiMove,
  getOptimalNextMove,
  getOptimalSolutionSteps,
} from '../logic/hanoiLogic.js';

const DRAG_MIME = 'application/x-hanoi-peg';

const DEMO_SPEEDS = [
  { id: 'slow', label: '慢速', stepMs: 1100 },
  { id: 'normal', label: '正常', stepMs: 650 },
  { id: 'fast', label: '快速', stepMs: 280 },
];

function formatSec(sec) {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatCountdownSec(sec) {
  const safe = Math.max(0, Math.ceil(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getDiscWidthPercent(size, discCount) {
  if (discCount <= 1) return 60;
  const minW = discCount >= 6 ? 30 : 38;
  const maxW = 92;
  return Math.round(minW + ((size - 1) / (discCount - 1)) * (maxW - minW));
}

export function mountHanoiGame(container, { game, sfx, onPass }) {
  let discCount = HANOI_DISC_COUNT;
  let timedMode = true; // true = 限时挑战, false = 不限时练习
  let state = createHanoiState(discCount, { timed: timedMode });
  let selectedPeg = null;
  let shakingPeg = null;
  let hintMove = null;
  let feedback = {
    text: '点击圆盘（或拖拽到目标柱子），首次移动开始计时！可上方切换「不限时练习」或 5~7 层难度。',
    tone: '',
  };
  let timerId = null;
  let lastBeepSec = -1;
  let destroyed = false;
  let roundToken = 0;
  const pendingTimers = new Set();

  // Optimal Demo playback state
  let demoActive = false;
  let demoPlaying = false;
  let demoPaused = false;
  let demoFinished = false;
  let demoSpeedId = 'normal';
  let demoSteps = [];
  let demoStepIndex = 0;
  let showStepsList = false;

  // Direct DOM refs so 200ms timer ticks NEVER rebuild peg/disc nodes mid-drag
  let timerPillEl = null;
  let timerBarEl = null;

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

  function getDemoStepMs() {
    return DEMO_SPEEDS.find((s) => s.id === demoSpeedId)?.stepMs || 650;
  }

  function updateTimerDisplayOnly() {
    if (demoActive) return;
    const res = syncHanoiClock(state, Date.now());

    if (!state.timed) {
      if (timerPillEl) {
        timerPillEl.textContent = `🧘 练习 ${formatSec(res.elapsedMs / 1000)}`;
        timerPillEl.className = 'metric-pill';
      }
      if (timerBarEl) {
        timerBarEl.style.width = '100%';
        timerBarEl.className = 'hanoi-timer-bar';
      }
      return;
    }

    const limitMs = state.timeLimit * 1000;
    const pct = Math.max(0, (res.remainingMs / limitMs) * 100);
    const lowTime = res.timeLeft <= 15 && state.started && !state.won;

    if (timerPillEl) {
      timerPillEl.textContent = `⏱️ ${formatCountdownSec(res.timeLeft)}`;
      timerPillEl.className = `metric-pill ${lowTime ? 'timer-warn' : ''}`.trim();
    }
    if (timerBarEl) {
      timerBarEl.style.width = `${pct}%`;
      timerBarEl.className = `hanoi-timer-bar ${lowTime ? 'low' : ''}`.trim();
    }

    if (state.started && !state.won && !res.timedOut && res.timeLeft <= 10 && res.timeLeft > 0 && res.timeLeft !== lastBeepSec) {
      lastBeepSec = res.timeLeft;
      sfx.countdownBeep(false);
    }

    if (res.timedOut) {
      stopTimer();
      sfx.wrong();
      selectedPeg = null;
      hintMove = null;
      feedback = { text: '⏰ 倒计时结束啦！可以切换「不限时练习」慢慢熟悉，或点「重新挑战」再来一次！', tone: 'err' };
      render();
    }
  }

  function ensureTimerRunning() {
    if (demoActive || timerId !== null || state.won || state.timedOut) return;
    timerId = setInterval(() => {
      if (destroyed) {
        stopTimer();
        return;
      }
      updateTimerDisplayOnly();
    }, 200);
  }

  function onVisibilityChange() {
    if (!destroyed && !demoActive && state.started && !state.won && !state.timedOut) {
      updateTimerDisplayOnly();
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  function exitDemoAndReset(nextDiscCount = discCount, nextTimed = timedMode) {
    roundToken += 1;
    clearPendingTimers();
    stopTimer();
    demoActive = false;
    demoPlaying = false;
    demoPaused = false;
    demoFinished = false;
    demoSteps = [];
    demoStepIndex = 0;

    discCount = nextDiscCount;
    timedMode = nextTimed;
    state = createHanoiState(discCount, { timed: timedMode });
    selectedPeg = null;
    shakingPeg = null;
    hintMove = null;
    lastBeepSec = -1;
    const level = getHanoiLevel(discCount);
    feedback = {
      text: timedMode
        ? `【限时挑战 · ${level.label}】把 ${level.discs} 层圆盘从 A柱 移到 C柱（首次移动开始 ${formatCountdownSec(level.timeLimit)} 倒计时）。`
        : `【不限时练习 · ${level.label}】没有时间限制，慢慢思考每一步，把 ${level.discs} 层圆盘全部移到 C柱 吧！`,
      tone: '',
    };
    render();
  }

  function runOneDemoStep(autoContinue = false) {
    if (!demoActive || demoStepIndex >= demoSteps.length) {
      demoPlaying = false;
      demoPaused = false;
      demoFinished = true;
      selectedPeg = null;
      hintMove = null;
      feedback = {
        text: `🎬 最佳步骤演示完成！${state.discCount} 层汉诺塔最少仅需 ${demoSteps.length} 步，点击「我学会了，开始挑战」试试吧！`,
        tone: 'ok',
      };
      render();
      return;
    }

    const step = demoSteps[demoStepIndex];
    const stepMs = getDemoStepMs();
    const liftMs = Math.max(90, Math.round(stepMs * 0.42));
    const settleMs = Math.max(100, stepMs - liftMs);

    selectedPeg = step.from;
    hintMove = step;
    feedback = {
      text: `🎬 演示第 ${step.step} / ${demoSteps.length} 步：把 ${step.disc} 号圆盘从 ${step.fromName} 移到 ${step.toName}`,
      tone: 'ok',
    };
    render();

    scheduleTimer(() => {
      if (!demoActive) return;
      const popped = state.pegs[step.from].pop();
      state.pegs[step.to].push(popped);
      state.moves += 1;
      demoStepIndex += 1;
      selectedPeg = null;
      hintMove = null;
      sfx.pop();

      if (demoStepIndex >= demoSteps.length) {
        demoPlaying = false;
        demoPaused = false;
        demoFinished = true;
        sfx.correct();
        feedback = {
          text: `🎬 最佳步骤演示完成！${state.discCount} 层汉诺塔最少仅需 ${demoSteps.length} 步，点击「我学会了，开始挑战」试试吧！`,
          tone: 'ok',
        };
        render();
        return;
      }

      render();
      if (autoContinue && demoPlaying && !demoPaused) {
        scheduleTimer(() => {
          if (demoActive && demoPlaying && !demoPaused) {
            runOneDemoStep(true);
          }
        }, settleMs);
      }
    }, liftMs);
  }

  function startDemo(fromStart = true) {
    roundToken += 1;
    clearPendingTimers();
    stopTimer();

    if (fromStart) {
      state = createHanoiState(discCount, { timed: timedMode });
    }
    demoSteps = getOptimalSolutionSteps(state, 2);
    demoStepIndex = 0;
    demoActive = true;
    demoPlaying = true;
    demoPaused = false;
    demoFinished = demoSteps.length === 0;
    showStepsList = true;
    selectedPeg = null;
    hintMove = null;

    if (demoFinished) {
      demoPlaying = false;
      feedback = { text: '当前所有圆盘已经都在 C柱 啦！', tone: 'ok' };
      render();
      return;
    }

    sfx.click();
    runOneDemoStep(true);
  }

  function toggleDemoPause() {
    if (!demoActive || demoFinished) return;
    sfx.click();
    if (demoPlaying && !demoPaused) {
      roundToken += 1;
      clearPendingTimers();
      demoPaused = true;
      demoPlaying = false;
      selectedPeg = null;
      hintMove = null;
      feedback = {
        text: `⏸️ 已暂停演示（当前第 ${demoStepIndex} / ${demoSteps.length} 步），可点「单步演示」或「继续播放」。`,
        tone: '',
      };
      render();
    } else {
      demoPaused = false;
      demoPlaying = true;
      runOneDemoStep(true);
    }
  }

  function stepDemoOnce() {
    if (!demoActive || demoFinished) return;
    roundToken += 1;
    clearPendingTimers();
    demoPlaying = false;
    demoPaused = true;
    runOneDemoStep(false);
  }

  function attemptMove(fromPeg, toPeg) {
    if (demoActive) return;
    const res = moveDisc(state, fromPeg, toPeg, Date.now());
    hintMove = null;
    if (!res.ok) {
      if (res.samePeg) {
        selectedPeg = null;
        render();
        return;
      }
      sfx.wrong();
      if (state.timedOut) {
        stopTimer();
        selectedPeg = null;
        feedback = { text: '⏰ 倒计时结束啦！可以切换「不限时练习」，或点「重新挑战」再来一次！', tone: 'err' };
        render();
        return;
      }
      shakingPeg = fromPeg;
      feedback = { text: `⚠️ ${res.reason}`, tone: 'warn' };
      render();
      scheduleTimer(() => {
        shakingPeg = null;
      }, 400);
      return;
    }

    ensureTimerRunning();
    sfx.pop();
    selectedPeg = null;

    if (res.won) {
      stopTimer();
      const snapshotDiscs = state.discCount;
      const snapshotOptimal = state.optimalMoves;
      const snapshotMoves = state.moves;
      const snapshotElapsedMs = state.elapsedMs;
      const snapshotTimed = state.timed;
      const usedSec = Math.max(0.1, Number((snapshotElapsedMs / 1000).toFixed(1)));
      feedback = {
        text: snapshotTimed
          ? `🎉 太厉害了！仅用 ${snapshotMoves} 步、耗时 ${usedSec} 秒完成 ${snapshotDiscs} 层限时汉诺塔！`
          : `🎉 练习完成！你用 ${snapshotMoves} 步、耗时 ${usedSec} 秒成功将 ${snapshotDiscs} 层圆盘全部移到 C柱！`,
        tone: 'ok',
      };
      render();
      scheduleTimer(() => {
        onPass({
          summary: snapshotTimed
            ? `你在限时内成功将 ${snapshotDiscs} 层汉诺塔从 A柱 移到 C柱（共 ${snapshotMoves} 步，用时 ${usedSec} 秒，最少步数为 ${snapshotOptimal} 步）！`
            : `你在不限时练习模式下完成了 ${snapshotDiscs} 层汉诺塔（共 ${snapshotMoves} 步，用时 ${usedSec} 秒，最少步数为 ${snapshotOptimal} 步），接下来可以试试限时挑战！`,
          bestNote: snapshotTimed
            ? `${snapshotDiscs}层 · ${snapshotMoves}步 · ${usedSec}秒`
            : `${snapshotDiscs}层练习 · ${snapshotMoves}步`,
          // Timed completions always outrank untimed practice in best-score comparison
          score: (snapshotTimed ? 1_000_000_000 : 0) + snapshotDiscs * 10_000_000 - (snapshotMoves * 100_000 + snapshotElapsedMs),
          onReplay: () => exitDemoAndReset(snapshotDiscs, snapshotTimed),
        });
      }, 320);
    } else {
      feedback = {
        text: `已将 ${res.disc} 号圆盘移到 ${PEG_NAMES[toPeg]}（当前第 ${state.moves} 步）。`,
        tone: '',
      };
      render();
    }
  }

  function handlePegClick(pegIdx) {
    if (demoActive) return;
    syncHanoiClock(state, Date.now());
    if (state.timedOut) {
      stopTimer();
      selectedPeg = null;
      feedback = { text: '⏰ 倒计时结束啦！点击「重新挑战」再来一次！', tone: 'err' };
      render();
      return;
    }
    if (state.won) return;

    if (selectedPeg === null) {
      const top = getTopDisc(state, pegIdx);
      if (top === null) {
        sfx.wrong();
        feedback = { text: `${PEG_NAMES[pegIdx]}现在是空的，请先点一个有圆盘的柱子哦！`, tone: 'warn' };
        render();
        return;
      }
      sfx.click();
      selectedPeg = pegIdx;
      feedback = { text: `已拿起 ${PEG_NAMES[pegIdx]} 的 ${top} 号圆盘，请点击目标柱子放下！`, tone: '' };
      render();
    } else {
      attemptMove(selectedPeg, pegIdx);
    }
  }

  function handleShowHint() {
    if (demoActive) return;
    syncHanoiClock(state, Date.now());
    if (state.won || state.timedOut) {
      render();
      return;
    }
    const move = getOptimalNextMove(state, 2);
    if (!move) return;
    sfx.click();
    hintMove = move;
    selectedPeg = move.from;
    feedback = {
      text: `💡 最优提示：把 ${PEG_NAMES[move.from]} 顶部的 ${move.disc} 号圆盘移到 ${PEG_NAMES[move.to]}！`,
      tone: 'ok',
    };
    render();
  }

  function render() {
    clearEl(root);

    const level = getHanoiLevel(state.discCount);
    const timerPercent = demoActive
      ? demoSteps.length > 0
        ? (demoStepIndex / demoSteps.length) * 100
        : 100
      : !state.timed
        ? 100
        : Math.max(0, (state.remainingMs / (state.timeLimit * 1000)) * 100);
    const lowTime = !demoActive && state.timed && state.timeLeft <= 15 && state.started && !state.won;

    const timerLabel = demoActive
      ? `🎬 演示 ${demoStepIndex}/${demoSteps.length}`
      : state.timed
        ? `⏱️ ${formatCountdownSec(state.timeLeft)}`
        : `🧘 练习 ${formatSec(state.elapsedMs / 1000)}`;

    timerPillEl = h('span', { className: `metric-pill ${lowTime ? 'timer-warn' : ''}`.trim() }, timerLabel);
    timerBarEl = h('div', {
      className: `hanoi-timer-bar ${lowTime ? 'low' : ''}`.trim(),
      style: { width: `${timerPercent}%` },
    });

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
        timerPillEl,
        h('span', { className: 'metric-pill' }, `👣 ${state.moves} 步（最优${state.optimalMoves}步）`),
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-sm btn-success',
            onClick: () => startDemo(true),
          },
          demoActive ? '🎬 重新演示' : '🎬 最佳演示',
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-sm btn-warning',
            disabled: demoActive || state.won || state.timedOut,
            onClick: handleShowHint,
          },
          '💡 提示一步',
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-sm btn-ghost',
            disabled: demoActive || state.history.length === 0 || state.won || state.timedOut,
            onClick: () => {
              if (undoHanoiMove(state, Date.now())) {
                sfx.click();
                selectedPeg = null;
                hintMove = null;
                feedback = { text: '已撤回上一步，继续加油！', tone: '' };
                render();
              } else if (state.timedOut) {
                stopTimer();
                feedback = { text: '⏰ 倒计时结束啦，无法撤销！请重新挑战。', tone: 'err' };
                render();
              }
            },
          },
          '↩️ 撤销',
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-sm btn-primary',
            onClick: () => {
              sfx.click();
              exitDemoAndReset(discCount, timedMode);
            },
          },
          '🔄 重新开始',
        ),
      ),
    );

    const levelRow = h(
      'div',
      { className: 'toolbar-row', style: { marginBottom: '12px' } },
      h(
        'div',
        { className: 'segmented', role: 'tablist', 'aria-label': '汉诺塔层数难度' },
        ...Object.values(HANOI_LEVELS).map((lv) =>
          h(
            'button',
            {
              type: 'button',
              className: lv.discs === discCount ? 'active' : '',
              onClick: () => {
                if (lv.discs !== discCount) {
                  sfx.click();
                  exitDemoAndReset(lv.discs, timedMode);
                }
              },
            },
            lv.label,
          ),
        ),
      ),
      h(
        'div',
        { className: 'segmented', role: 'tablist', 'aria-label': '计时模式选择' },
        h(
          'button',
          {
            type: 'button',
            className: timedMode ? 'active' : '',
            onClick: () => {
              if (!timedMode) {
                sfx.click();
                exitDemoAndReset(discCount, true);
              }
            },
          },
          '⏱️ 限时挑战',
        ),
        h(
          'button',
          {
            type: 'button',
            className: !timedMode ? 'active' : '',
            onClick: () => {
              if (timedMode) {
                sfx.click();
                exitDemoAndReset(discCount, false);
              }
            },
          },
          '🧘 不限时练习',
        ),
      ),
      h(
        'span',
        { style: { fontSize: '13px', fontWeight: '700', color: '#4e5685' } },
        timedMode ? level.desc : `练习模式：不限时间，${level.discs}层最少需 ${level.optimalMoves} 步`,
      ),
    );

    const demoBar = demoActive
      ? h(
          'div',
          { className: 'hanoi-demo-bar' },
          h(
            'div',
            { className: 'hanoi-demo-controls' },
            !demoFinished
              ? h(
                  'button',
                  { type: 'button', className: 'btn btn-sm btn-warning', onClick: toggleDemoPause },
                  demoPlaying && !demoPaused ? '⏸️ 暂停演示' : '▶️ 继续演示',
                )
              : null,
            !demoFinished
              ? h(
                  'button',
                  { type: 'button', className: 'btn btn-sm btn-ghost', onClick: stepDemoOnce },
                  '⏭️ 单步演示',
                )
              : null,
            h(
              'div',
              { className: 'segmented', role: 'tablist', 'aria-label': '演示速度' },
              ...DEMO_SPEEDS.map((sp) =>
                h(
                  'button',
                  {
                    type: 'button',
                    className: sp.id === demoSpeedId ? 'active' : '',
                    onClick: () => {
                      sfx.click();
                      demoSpeedId = sp.id;
                      render();
                    },
                  },
                  sp.label,
                ),
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'btn btn-sm btn-ghost',
                onClick: () => {
                  sfx.click();
                  showStepsList = !showStepsList;
                  render();
                },
              },
              showStepsList ? '🙈 收起步骤表' : '📋 展开步骤表',
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'btn btn-sm btn-primary',
                onClick: () => {
                  sfx.click();
                  exitDemoAndReset(discCount, timedMode);
                },
              },
              '🚀 我学会了，开始挑战',
            ),
          ),
        )
      : null;

    const pegsRow = h(
      'div',
      { className: 'hanoi-pegs', dataset: { discs: String(state.discCount) } },
      ...[0, 1, 2].map((pegIdx) => {
        const discs = state.pegs[pegIdx];
        const isHintTarget = hintMove && hintMove.to === pegIdx;

        const zone = h(
          'div',
          {
            className: `hanoi-peg-zone ${pegIdx === 2 ? 'goal-peg' : ''} ${isHintTarget ? 'target-hover' : ''}`.trim(),
            role: 'button',
            tabIndex: demoActive ? -1 : 0,
            'aria-label': `${PEG_NAMES[pegIdx]}，当前有 ${discs.length} 个圆盘`,
            onClick: () => handlePegClick(pegIdx),
            onKeydown: onKeyActivate(() => handlePegClick(pegIdx)),
            onDragover: (e) => {
              if (demoActive) return;
              e.preventDefault();
              zone.classList.add('target-hover');
            },
            onDragleave: () => {
              zone.classList.remove('target-hover');
            },
            onDrop: (e) => {
              if (demoActive) return;
              e.preventDefault();
              zone.classList.remove('target-hover');
              const raw = e.dataTransfer?.getData(DRAG_MIME);
              if (typeof raw !== 'string' || !/^[012]$/.test(raw.trim())) {
                return;
              }
              const fromPeg = Number(raw.trim());
              attemptMove(fromPeg, pegIdx);
            },
          },
          h('div', { className: 'hanoi-rod' }),
          h(
            'div',
            { className: 'hanoi-disc-stack' },
            ...discs.map((size, idx) => {
              const isTop = idx === discs.length - 1;
              const isLifted = isTop && selectedPeg === pegIdx;
              const isShaking = isTop && shakingPeg === pegIdx;
              return h(
                'div',
                {
                  className: `hanoi-disc size-${size} ${isLifted ? 'lifted' : ''} ${isShaking ? 'shake' : ''}`.trim(),
                  style: { width: `${getDiscWidthPercent(size, state.discCount)}%` },
                  draggable: !demoActive && isTop && !state.won && !state.timedOut,
                  onDragstart: (e) => {
                    if (demoActive || !isTop || state.won || state.timedOut) {
                      e.preventDefault();
                      return;
                    }
                    selectedPeg = pegIdx;
                    e.dataTransfer?.setData(DRAG_MIME, String(pegIdx));
                  },
                },
                `${size}`,
              );
            }),
          ),
        );
        return zone;
      }),
    );

    let stepsPanel = null;
    if (demoActive && showStepsList && demoSteps.length > 0) {
      const chips = demoSteps.map((s, idx) => {
        const isDone = idx < demoStepIndex;
        const isCurrent = idx === demoStepIndex && !demoFinished;
        return h(
          'div',
          {
            className: `hanoi-step-chip ${isCurrent ? 'current' : isDone ? 'done' : ''}`.trim(),
          },
          h('span', { className: 'hanoi-step-num' }, isDone ? '✓' : String(s.step)),
          h('span', {}, `${s.disc}号: ${s.fromName[0]}→${s.toName[0]}`),
        );
      });
      stepsPanel = h(
        'div',
        { className: 'hanoi-steps-panel' },
        h(
          'div',
          { className: 'hanoi-steps-head' },
          `📋 ${state.discCount} 层汉诺塔完整最佳移动步骤（共 ${demoSteps.length} 步，仅演示不计入通关印章）：`,
        ),
        h('div', { className: 'hanoi-steps-grid' }, ...chips),
      );
    }

    const stage = h(
      'section',
      { className: 'stage-card' },
      levelRow,
      h('div', { className: `feedback-banner ${feedback.tone}`.trim() }, feedback.text),
      demoBar,
      h('div', { style: { height: '12px' } }),
      h(
        'div',
        { className: 'hanoi-stage' },
        h('div', { className: 'hanoi-timer-bar-wrap' }, timerBarEl),
        pegsRow,
        h(
          'div',
          { className: 'hanoi-base' },
          h('span', {}, 'A柱（起点）'),
          h('span', {}, 'B柱（中转）'),
          h('span', {}, 'C柱（终点）'),
        ),
      ),
      stepsPanel,
    );

    root.appendChild(header);
    root.appendChild(stage);

    if (stepsPanel) {
      const currentChip = stepsPanel.querySelector('.hanoi-step-chip.current');
      currentChip?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }

  render();

  return () => {
    destroyed = true;
    roundToken += 1;
    clearPendingTimers();
    stopTimer();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
