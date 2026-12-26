import { h, clearEl, createSvgFromStatic } from '../core/dom.js';
import {
  CLOCK_CARD_COUNT,
  CLOCK_MODES,
  getClockMode,
  minutesToTime,
  snapMinutesToStep,
  formatClockTime,
  getClockAngles,
  createClockState,
  stepDialMinutes,
  setMinuteFromAngle,
  shortestAngleDelta,
  checkClockAnswer,
} from '../logic/clockLogic.js';

function createPersistentClockSvg() {
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const isHour = i % 5 === 0;
    const deg = i * 6;
    const r1 = isHour ? 80 : 85;
    const r2 = 91;
    const rad = ((deg - 90) * Math.PI) / 180;
    const x1 = (110 + r1 * Math.cos(rad)).toFixed(2);
    const y1 = (110 + r1 * Math.sin(rad)).toFixed(2);
    const x2 = (110 + r2 * Math.cos(rad)).toFixed(2);
    const y2 = (110 + r2 * Math.sin(rad)).toFixed(2);
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${isHour ? '#252b5c' : '#94a3b8'}" stroke-width="${isHour ? 3 : 1.5}" stroke-linecap="round"/>`;
  }

  let numbers = '';
  for (let n = 1; n <= 12; n++) {
    const rad = ((n * 30 - 90) * Math.PI) / 180;
    const nx = (110 + 65 * Math.cos(rad)).toFixed(2);
    const ny = (110 + 65 * Math.sin(rad) + 6).toFixed(2);
    numbers += `<text x="${nx}" y="${ny}" text-anchor="middle" font-size="17.5" font-weight="900" fill="#252b5c">${n}</text>`;
  }

  // Subtle 5-minute outer ring labels (00, 05, 10 ... 55) on blue bezel so kids can learn 5-min & 1-min ticks clearly!
  let minBadges = '';
  for (let m = 0; m < 60; m += 5) {
    const rad = ((m * 6 - 90) * Math.PI) / 180;
    const mx = (110 + 98 * Math.cos(rad)).toFixed(2);
    const my = (110 + 98 * Math.sin(rad) + 3).toFixed(2);
    minBadges += `<text x="${mx}" y="${my}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#ffffff">${String(m).padStart(2, '0')}</text>`;
  }

  const svg = createSvgFromStatic(`
    <svg class="clock-svg" viewBox="0 0 220 220" role="application" aria-label="可拖动时针和分针的互动时钟">
      <circle cx="110" cy="110" r="106" fill="#339af0" stroke="#2d336b" stroke-width="4.5"/>
      ${minBadges}
      <circle cx="110" cy="110" r="91" fill="#ffffff" stroke="#2d336b" stroke-width="3"/>
      ${ticks}
      ${numbers}
      <g data-hand="minute" transform="rotate(0 110 110)">
        <line x1="110" y1="120" x2="110" y2="35" stroke="#1c7ed6" stroke-width="5.2" stroke-linecap="round"/>
        <circle cx="110" cy="39" r="4.5" fill="#4dabf7" stroke="#2d336b" stroke-width="1.8"/>
      </g>
      <g data-hand="hour" transform="rotate(0 110 110)">
        <line x1="110" y1="118" x2="110" y2="60" stroke="#fa5252" stroke-width="8" stroke-linecap="round"/>
        <circle cx="110" cy="63" r="4.5" fill="#ff8787" stroke="#2d336b" stroke-width="1.8"/>
      </g>
      <circle cx="110" cy="110" r="8" fill="#ffd43b" stroke="#2d336b" stroke-width="3"/>
    </svg>
  `);

  return {
    svg,
    minuteHand: svg.querySelector('[data-hand="minute"]'),
    hourHand: svg.querySelector('[data-hand="hour"]'),
  };
}

// Distance from point (px, py) to segment (ax, ay)-(bx, by) in SVG viewBox coordinates
function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

export function mountClockGame(container, { game, sfx, onPass }) {
  let modeId = 'fiveMin';
  let state = createClockState(modeId);
  let showDigitalHint = false;
  let activePointerId = null;
  let dragTarget = 'minute'; // 'minute' | 'hour'
  let lastPointerAngle = 0;
  let rawDragMinutes = state.dialMinutes;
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

  // Persistent SVG & DOM references so dragging NEVER destroys the captured SVG element
  const { svg: svgEl, hourHand, minuteHand } = createPersistentClockSvg();
  const progressPill = h('span', { className: 'metric-pill' }, `🎯 进度 0 / ${CLOCK_CARD_COUNT}`);
  const btnHintToggle = h('button', { type: 'button', className: 'btn btn-sm btn-ghost' }, '👀 显示辅助数字');
  const btnRefreshCards = h('button', { type: 'button', className: 'btn btn-sm btn-primary' }, '🃏 换三张卡片');
  const modeBarEl = h('div', { className: 'segmented', role: 'tablist', 'aria-label': '时间难度模式' });
  const modeDescEl = h('span', { style: { fontSize: '13px', fontWeight: '700', color: '#4e5685' } }, '');
  const feedbackEl = h('div', { className: 'feedback-banner' }, '');
  const digitalHintEl = h('div', { className: 'metric-pill hidden', style: { background: '#fff9db' } }, '');
  const cardsStripEl = h('div', { className: 'time-cards-strip' });
  const targetValEl = h('div', { style: { fontSize: '34px', fontWeight: '900', color: '#1c7ed6', margin: '4px 0' } }, '');
  const targetZhEl = h('div', { style: { fontSize: '13px', fontWeight: '800', color: '#5c4614' } }, '');
  const stepGridEl = h('div', { className: 'clock-step-grid' });
  const btnConfirm = h(
    'button',
    { type: 'button', className: 'btn btn-success btn-lg', style: { width: '100%' } },
    '✅ 我拨好啦！确认提交',
  );

  function setFeedback(text, tone = '') {
    feedbackEl.textContent = text;
    feedbackEl.className = `feedback-banner ${tone}`.trim();
  }

  function updateClockHandsOnly() {
    const current = minutesToTime(state.dialMinutes);
    const { hourAngle, minuteAngle } = getClockAngles(current.hour, current.minute);
    hourHand.setAttribute('transform', `rotate(${hourAngle} 110 110)`);
    minuteHand.setAttribute('transform', `rotate(${minuteAngle} 110 110)`);

    if (showDigitalHint) {
      digitalHintEl.textContent = `当前表盘：${formatClockTime(current.hour, current.minute)}`;
      digitalHintEl.classList.remove('hidden');
    } else {
      digitalHintEl.classList.add('hidden');
    }
  }

  function rebuildStepButtons() {
    clearEl(stepGridEl);
    const disabled = state.passed;

    const addBtn = (label, delta, cls) => {
      stepGridEl.appendChild(
        h(
          'button',
          {
            type: 'button',
            className: `btn ${cls}`,
            disabled,
            onClick: () => applyStep(delta),
          },
          label,
        ),
      );
    };

    addBtn('⏪ 减 1 小时', -60, 'btn-ghost');
    addBtn('加 1 小时 ⏩', 60, 'btn-ghost');

    if (modeId === 'halfHour') {
      addBtn('◀ 减半小时', -30, 'btn-warning');
      addBtn('加半小时 ▶', 30, 'btn-warning');
    } else if (modeId === 'quarterHour') {
      addBtn('◀ 减 15 分', -15, 'btn-warning');
      addBtn('加 15 分 ▶', 15, 'btn-warning');
    } else if (modeId === 'fiveMin') {
      addBtn('◀ 减 5 分', -5, 'btn-warning');
      addBtn('加 5 分 ▶', 5, 'btn-warning');
    } else {
      // anyMin: both 5-min coarse & 1-min fine buttons
      addBtn('◀ 减 5 分', -5, 'btn-warning');
      addBtn('加 5 分 ▶', 5, 'btn-warning');
      addBtn('− 1 分钟', -1, 'btn-ghost btn-sm');
      addBtn('+ 1 分钟', 1, 'btn-ghost btn-sm');
    }
  }

  function updateModeBar() {
    clearEl(modeBarEl);
    for (const m of Object.values(CLOCK_MODES)) {
      modeBarEl.appendChild(
        h(
          'button',
          {
            type: 'button',
            className: m.id === modeId ? 'active' : '',
            onClick: () => {
              if (m.id !== modeId) {
                sfx.click();
                reset(m.id);
              }
            },
          },
          m.label,
        ),
      );
    }
    modeDescEl.textContent = getClockMode(modeId).desc;
  }

  function updateCardsAndControls() {
    const solvedCount = state.cards.filter((c) => c.solved).length;
    progressPill.textContent = `🎯 进度 ${solvedCount} / ${CLOCK_CARD_COUNT}`;
    btnHintToggle.textContent = showDigitalHint ? '🙈 隐藏辅助数字' : '👀 显示辅助数字';

    updateModeBar();
    clearEl(cardsStripEl);
    for (let idx = 0; idx < state.cards.length; idx++) {
      const card = state.cards[idx];
      const tagText =
        card.minute === 0
          ? '整时'
          : card.minute === 30
            ? '半时'
            : card.minute === 15 || card.minute === 45
              ? '整刻'
              : `${card.minute}分`;
      cardsStripEl.appendChild(
        h(
          'div',
          {
            className: `time-card-chip ${card.solved ? 'done' : idx === state.activeIndex ? 'active' : ''}`.trim(),
          },
          h('div', { className: 'time-card-sub' }, card.solved ? '✅ 已答对' : `第 ${idx + 1} 题`),
          h('div', { className: 'time-card-value' }, card.label),
          h('div', { className: 'time-card-sub' }, tagText),
        ),
      );
    }

    const activeCard = state.cards[state.activeIndex];
    targetValEl.textContent = state.passed ? '全部完成' : activeCard?.label || '';
    targetZhEl.textContent = state.passed ? '🎉 三道时间题全部答对！' : activeCard?.zhLabel || '';

    btnConfirm.disabled = state.passed;
    rebuildStepButtons();
    updateClockHandsOnly();
  }

  function endDrag() {
    activePointerId = null;
  }

  function reset(nextModeId = modeId) {
    roundToken += 1;
    clearPendingTimers();
    endDrag();
    modeId = nextModeId;
    state = createClockState(modeId);
    rawDragMinutes = state.dialMinutes;
    const modeLabel = getClockMode(modeId).label;
    setFeedback(`已抽取三张【${modeLabel}】卡片！请拨出第 1 题：${state.cards[0].label}。`, '');
    updateCardsAndControls();
  }

  function applyStep(deltaMinutes) {
    if (state.passed) return;
    stepDialMinutes(state, deltaMinutes);
    rawDragMinutes = state.dialMinutes;
    sfx.tick();
    updateClockHandsOnly();
  }

  function getPointerSvgInfo(e) {
    const rect = svgEl.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 220;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 220;
    const dx = sx - 110;
    const dy = sy - 110;
    const dist = Math.hypot(dx, dy);
    const angleDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
    return { sx, sy, dist, angleDeg };
  }

  // Decide whether the user grabbed the short red hour hand or the long blue minute hand
  function detectGrabbedHand(sx, sy) {
    const current = minutesToTime(state.dialMinutes);
    const { hourAngle, minuteAngle } = getClockAngles(current.hour, current.minute);
    const hRad = ((hourAngle - 90) * Math.PI) / 180;
    const mRad = ((minuteAngle - 90) * Math.PI) / 180;
    const hTipX = 110 + 53 * Math.cos(hRad);
    const hTipY = 110 + 53 * Math.sin(hRad);
    const mTipX = 110 + 80 * Math.cos(mRad);
    const mTipY = 110 + 80 * Math.sin(mRad);

    const dHour = distToSegment(sx, sy, 110, 110, hTipX, hTipY);
    const dMin = distToSegment(sx, sy, 110, 110, mTipX, mTipY);

    if (dHour < 20 && dHour < dMin) {
      return 'hour';
    }
    return 'minute';
  }

  svgEl.addEventListener('pointerdown', (e) => {
    if (state.passed || activePointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const info = getPointerSvgInfo(e);
    if (info.dist < 12) return;

    e.preventDefault();
    activePointerId = e.pointerId;
    try {
      svgEl.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic capture errors
    }

    dragTarget = detectGrabbedHand(info.sx, info.sy);
    lastPointerAngle = info.angleDeg;

    if (dragTarget === 'minute') {
      // Tap/grab on minute ring immediately aligns minute hand to that angle cleanly
      const prev = state.dialMinutes;
      setMinuteFromAngle(state, info.angleDeg);
      rawDragMinutes = state.dialMinutes;
      if (state.dialMinutes !== prev) {
        sfx.tick();
        updateClockHandsOnly();
      }
    } else {
      rawDragMinutes = state.dialMinutes;
    }
  });

  svgEl.addEventListener('pointermove', (e) => {
    if (activePointerId === null || e.pointerId !== activePointerId || state.passed) return;
    const info = getPointerSvgInfo(e);
    if (info.dist < 12) return;

    const deltaDeg = shortestAngleDelta(lastPointerAngle, info.angleDeg);
    lastPointerAngle = info.angleDeg;

    // Real 12:1 geared clockwork: minute hand 6 deg = 1 min; hour hand 1 deg = 2 min!
    const deltaMinutes = dragTarget === 'hour' ? deltaDeg * 2 : deltaDeg / 6;
    rawDragMinutes += deltaMinutes;

    const prev = state.dialMinutes;
    state.dialMinutes = snapMinutesToStep(rawDragMinutes, state.stepMinutes);
    if (state.dialMinutes !== prev) {
      sfx.tick();
      updateClockHandsOnly();
    }
  });

  svgEl.addEventListener('pointerup', (e) => {
    if (e.pointerId === activePointerId) endDrag();
  });
  svgEl.addEventListener('pointercancel', (e) => {
    if (e.pointerId === activePointerId) endDrag();
  });
  svgEl.addEventListener('lostpointercapture', () => {
    endDrag();
  });

  btnHintToggle.addEventListener('click', () => {
    sfx.click();
    showDigitalHint = !showDigitalHint;
    updateCardsAndControls();
  });

  btnRefreshCards.addEventListener('click', () => {
    sfx.click();
    reset(modeId);
  });

  btnConfirm.addEventListener('click', () => {
    const res = checkClockAnswer(state);
    if (res.ok) {
      sfx.correct();
      setFeedback(res.message, 'ok');
      updateCardsAndControls();
      if (res.passed) {
        const snapshotLabels = state.cards.map((c) => c.label).join('、');
        const snapshotMistakes = state.mistakes;
        const snapshotMode = getClockMode(modeId);
        const bestNote =
          snapshotMistakes === 0
            ? `${snapshotMode.label} · 满分通关`
            : `${snapshotMode.label} · 三题拨准`;
        const score = (60 - snapshotMode.stepMinutes) * 100 - snapshotMistakes;
        const replayMode = modeId;
        scheduleTimer(() => {
          onPass({
            summary: `你在【${snapshotMode.label}】模式下准确拨出了全部三张时间卡片（${snapshotLabels}）！`,
            bestNote,
            score,
            onReplay: () => reset(replayMode),
          });
        }, 320);
      }
    } else {
      sfx.wrong();
      setFeedback(`🤔 ${res.message}`, 'warn');
    }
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
    h('div', { className: 'game-metrics' }, progressPill, btnHintToggle, btnRefreshCards),
  );

  const stage = h(
    'section',
    { className: 'stage-card' },
    h('div', { className: 'toolbar-row', style: { marginBottom: '12px' } }, modeBarEl, modeDescEl),
    feedbackEl,
    h('div', { style: { height: '14px' } }),
    h(
      'div',
      { className: 'clock-layout' },
      h(
        'div',
        { className: 'clock-wrap' },
        svgEl,
        h(
          'div',
          { style: { fontSize: '12.5px', fontWeight: '800', color: '#4e5685', textAlign: 'center', lineHeight: '1.55' } },
          h('div', {}, '🔵 拖长蓝针调分钟（过12点自动进退小时）'),
          h('div', {}, '🔴 拖短红针快调小时'),
        ),
        digitalHintEl,
      ),
      h(
        'div',
        {},
        h(
          'div',
          { style: { fontSize: '14px', fontWeight: '900', marginBottom: '8px' } },
          '🃏 抽取的三张时间卡片：',
        ),
        cardsStripEl,
        h(
          'div',
          {
            style: {
              padding: '9px 12px',
              borderRadius: '14px',
              background: '#f7fbff',
              border: '2px solid #d5e5f5',
              marginBottom: '10px',
              textAlign: 'center',
            },
          },
          h('div', { style: { fontSize: '12.5px', fontWeight: '800', color: '#4e5685' } }, '当前要拨出的时间：'),
          targetValEl,
          targetZhEl,
        ),
        stepGridEl,
        btnConfirm,
      ),
    ),
  );

  root.appendChild(header);
  root.appendChild(stage);
  setFeedback(
    `请拨动蓝色时钟（支持直接拖时针/分针，或点击右侧按钮），拨出第 1 题：${state.cards[0].label}！`,
    '',
  );
  updateCardsAndControls();

  return () => {
    destroyed = true;
    roundToken += 1;
    clearPendingTimers();
    endDrag();
  };
}
