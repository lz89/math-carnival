import { h, clearEl } from '../core/dom.js';
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  TABLE_Y,
  TABLE_LEFT,
  TABLE_RIGHT,
  GOAL_Y,
  GOAL_HEIGHT,
  HOLD_REQUIRED_SECONDS,
  MIN_BLOCKS_FOR_PASS,
  SOLID_CATALOG,
  getSolidSpec,
  getNextOrientation,
  clampSpawnX,
  createTowerWorld,
  canSpawnBlock,
  spawnBlock,
  undoLastBlock,
  stepTowerPhysics,
} from '../logic/towerLogic.js';

const FIXED_DT = 1 / 60;

function drawBlock25D(ctx, block, alpha = 1) {
  const def = SOLID_CATALOG[block.type];
  const { w, h: bh } = block;
  const hw = w / 2;
  const hh = bh / 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(block.x, block.y);
  ctx.rotate(block.angle || 0);

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#2d336b';

  if (block.type === 'sphere') {
    const r = Math.min(hw, hh);
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.12, 0, 0, r);
    grad.addColorStop(0, '#c3fae8');
    grad.addColorStop(0.35, def.topColor);
    grad.addColorStop(0.8, def.color);
    grad.addColorStop(1, def.sideColor);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.24, r * 0.14, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  } else if (block.type === 'cylinder') {
    if (block.orientation === 'lying') {
      const capR = hh;
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, w, bh, capR);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(-hw + capR * 0.5, -hh + 6, w - capR * 1.4, 8);

      ctx.beginPath();
      ctx.ellipse(hw - capR * 0.55, 0, capR * 0.45, capR * 0.92, 0, 0, Math.PI * 2);
      ctx.fillStyle = def.topColor;
      ctx.fill();
      ctx.stroke();
    } else {
      const ry = 8;
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh + ry);
      ctx.lineTo(-hw, hh - ry);
      ctx.ellipse(0, hh - ry, hw, ry, 0, Math.PI, 0, true);
      ctx.lineTo(hw, -hh + ry);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-hw + 7, -hh + ry + 3, 10, bh - ry * 2 - 6);

      ctx.beginPath();
      ctx.ellipse(0, -hh + ry, hw, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = def.topColor;
      ctx.fill();
      ctx.stroke();
    }
  } else {
    const depth = 9;
    ctx.fillStyle = def.topColor;
    ctx.beginPath();
    ctx.moveTo(-hw, -hh);
    ctx.lineTo(-hw + depth, -hh - depth * 0.65);
    ctx.lineTo(hw + depth, -hh - depth * 0.65);
    ctx.lineTo(hw, -hh);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = def.sideColor;
    ctx.beginPath();
    ctx.moveTo(hw, -hh);
    ctx.lineTo(hw + depth, -hh - depth * 0.65);
    ctx.lineTo(hw + depth, hh - depth * 0.65);
    ctx.lineTo(hw, hh);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, w, bh, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-hw + 6, -hh + 6, w - 12, 8);
  }

  ctx.restore();
}

export function mountTowerGame(container, { game, sfx, onPass }) {
  let world = createTowerWorld();
  let selectedType = 'cuboid';
  let orientation = 'flat';
  let hoverX = WORLD_WIDTH / 2;
  let pointerInside = false;
  let pointerDownInfo = null; // { id, clientX, clientY }
  let rafId = null;
  let lastTs = 0;
  let accumulator = 0;
  let passTriggered = false;
  let lastCountdownSec = -1;
  let destroyed = false;
  let roundToken = 0;
  const pendingTimers = new Set();

  let lastRenderedHeight = -1;
  let lastRenderedCount = -1;
  let lastHoldText = '';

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

  const heightMetric = h('span', { className: 'metric-pill' }, `📏 高度 0 / ${GOAL_HEIGHT}`);
  const blocksMetric = h('span', { className: 'metric-pill' }, `🧱 高塔积木 0 / ${MIN_BLOCKS_FOR_PASS} 块`);
  const feedbackEl = h(
    'div',
    { className: 'feedback-banner' },
    '选一个立体图形，点击画布上方即可轻轻放下！提示：宽大平平的底座最稳哦。',
  );
  const holdBadge = h('div', { className: 'tower-hold-badge hidden' }, '');

  const canvas = h('canvas', {
    className: 'tower-canvas',
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
  });
  const ctx = canvas.getContext('2d');

  const paletteWrap = h('div', { className: 'solid-palette' });
  const btnRotate = h(
    'button',
    {
      type: 'button',
      className: 'btn btn-warning',
      style: { width: '100%' },
      onClick: () => {
        sfx.click();
        orientation = getNextOrientation(selectedType, orientation);
        updateControls();
      },
    },
    '🔄 旋转摆放方向',
  );

  const btnUndo = h(
    'button',
    {
      type: 'button',
      className: 'btn btn-ghost btn-sm',
      onClick: () => {
        if (undoLastBlock(world)) {
          sfx.click();
          roundToken += 1;
          clearPendingTimers();
          passTriggered = false;
          lastCountdownSec = -1;
          setTip('已撤回上一块积木，继续精心搭建吧！', '');
          updateControls();
        }
      },
    },
    '↩️ 撤销一块',
  );

  const btnReset = h(
    'button',
    {
      type: 'button',
      className: 'btn btn-ghost btn-sm',
      onClick: () => {
        sfx.click();
        resetWorld();
      },
    },
    '🔄 重新搭建',
  );

  function setTip(text, tone = '') {
    if (feedbackEl.textContent !== text) {
      feedbackEl.textContent = text;
    }
    const nextCls = `feedback-banner ${tone}`.trim();
    if (feedbackEl.className !== nextCls) {
      feedbackEl.className = nextCls;
    }
  }

  function pickNextAvailableType() {
    if (canSpawnBlock(world, selectedType)) return;
    const order = ['cuboid', 'cube', 'cylinder', 'sphere'];
    const found = order.find((t) => canSpawnBlock(world, t));
    if (found) {
      selectedType = found;
      orientation = 'flat';
    }
  }

  function updateControls() {
    clearEl(paletteWrap);
    const icons = {
      cuboid: '🟦',
      cube: '🟨',
      cylinder: '🟥',
      sphere: '🟢',
    };
    for (const [type, def] of Object.entries(SOLID_CATALOG)) {
      const left = world.inventory[type] || 0;
      const active = selectedType === type && left > 0;
      const btn = h(
        'button',
        {
          type: 'button',
          className: `solid-btn ${active ? 'active' : ''}`,
          disabled: left === 0,
          onClick: () => {
            sfx.click();
            selectedType = type;
            orientation = 'flat';
            updateControls();
          },
        },
        h('span', { style: { fontSize: '24px' } }, icons[type]),
        h('span', { style: { fontSize: '14px' } }, def.name),
        h('span', { className: 'solid-count' }, `剩 ${left} 个`),
      );
      paletteWrap.appendChild(btn);
    }

    const def = SOLID_CATALOG[selectedType];
    const orientLabel =
      selectedType === 'cuboid'
        ? orientation === 'flat'
          ? '横放（宽稳）'
          : '竖放（更高）'
        : selectedType === 'cylinder'
          ? orientation === 'flat'
            ? '竖放（平底稳）'
            : '横放（会滚动）'
          : '无需旋转';

    btnRotate.disabled = !def?.rotatable || !canSpawnBlock(world, selectedType);
    btnRotate.textContent = def?.rotatable ? `🔄 切换方向：${orientLabel}` : '🔄 当前图形无需旋转';
    btnUndo.disabled = world.blocks.length === 0;
  }

  function resetWorld() {
    roundToken += 1;
    clearPendingTimers();
    world = createTowerWorld();
    selectedType = 'cuboid';
    orientation = 'flat';
    passTriggered = false;
    lastCountdownSec = -1;
    accumulator = 0;
    pointerDownInfo = null;
    lastHoldText = '';
    holdBadge.classList.add('hidden');
    setTip('选一个立体图形，点击桌面上方放下积木，超过虚线并稳稳保持3秒即过关！', '');
    updateControls();
  }

  function getCanvasX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return WORLD_WIDTH / 2;
    const scaleX = WORLD_WIDTH / rect.width;
    const rawX = (clientX - rect.left) * scaleX;
    const spec = getSolidSpec(selectedType, orientation);
    return clampSpawnX(rawX, spec.w);
  }

  canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
    pointerInside = true;
    hoverX = getCanvasX(e.clientX);
  });

  canvas.addEventListener('pointerleave', () => {
    pointerInside = false;
  });

  // Distinguish intentional click/tap from scroll gesture and ignore secondary mouse buttons (P2-10)
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    hoverX = getCanvasX(e.clientX);
    pointerInside = true;
    pointerDownInfo = {
      id: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
    };
  });

  canvas.addEventListener('pointercancel', () => {
    pointerDownInfo = null;
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointerDownInfo || e.pointerId !== pointerDownInfo.id) return;
    const dy = Math.abs(e.clientY - pointerDownInfo.clientY);
    const dx = Math.abs(e.clientX - pointerDownInfo.clientX);
    pointerDownInfo = null;

    // Ignore vertical touch scroll gestures
    if (e.pointerType === 'touch' && dy > 22 && dy > dx) return;

    hoverX = getCanvasX(e.clientX);
    if (passTriggered) return;
    if (!canSpawnBlock(world, selectedType)) {
      sfx.wrong();
      setTip('没有更多这种积木啦，试试选别的立体图形或者撤销重搭！', 'warn');
      return;
    }
    const res = spawnBlock(world, selectedType, hoverX, orientation);
    if (res.ok) {
      sfx.pop();
      pickNextAvailableType();
      updateControls();
      renderCanvas();
    } else {
      sfx.wrong();
      setTip(`⚠️ ${res.message}`, 'warn');
    }
  });

  function renderCanvas() {
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle sky grid
    ctx.strokeStyle = 'rgba(77, 171, 247, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 32; x < WORLD_WIDTH; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, TABLE_Y);
      ctx.stroke();
    }
    for (let y = 32; y < TABLE_Y; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }

    // Target height dashed line
    ctx.save();
    ctx.setLineDash([10, 7]);
    ctx.strokeStyle = world.currentHeight >= GOAL_HEIGHT ? '#2f9e44' : '#e8590c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(26, GOAL_Y);
    ctx.lineTo(WORLD_WIDTH - 26, GOAL_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = world.currentHeight >= GOAL_HEIGHT ? '#d3f9d8' : '#fff4e6';
    ctx.strokeStyle = world.currentHeight >= GOAL_HEIGHT ? '#2f9e44' : '#e8590c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(18, GOAL_Y - 26, 134, 24, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = world.currentHeight >= GOAL_HEIGHT ? '#2b8a3e' : '#d9480f';
    ctx.font = 'bold 12px "PingFang SC", sans-serif';
    ctx.fillText('🏁 过关高度线', 30, GOAL_Y - 10);
    ctx.restore();

    // Wooden desk surface
    ctx.fillStyle = '#e5b372';
    ctx.strokeStyle = '#6e4214';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(TABLE_LEFT, TABLE_Y, TABLE_RIGHT - TABLE_LEFT, 26, 8);
    ctx.fill();
    ctx.stroke();

    // Desk legs
    ctx.fillStyle = '#c98e49';
    ctx.fillRect(TABLE_LEFT + 28, TABLE_Y + 26, 22, WORLD_HEIGHT - TABLE_Y - 26);
    ctx.strokeRect(TABLE_LEFT + 28, TABLE_Y + 26, 22, WORLD_HEIGHT - TABLE_Y - 26);
    ctx.fillRect(TABLE_RIGHT - 50, TABLE_Y + 26, 22, WORLD_HEIGHT - TABLE_Y - 26);
    ctx.strokeRect(TABLE_RIGHT - 50, TABLE_Y + 26, 22, WORLD_HEIGHT - TABLE_Y - 26);

    // Ghost drop preview using identical clampSpawnX as actual spawn (P2-09)
    if (canSpawnBlock(world, selectedType) && !passTriggered) {
      const spec = getSolidSpec(selectedType, orientation);
      const gx = clampSpawnX(hoverX, spec.w);
      const gy = Math.max(spec.h / 2 + 10, 52);

      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(45, 51, 107, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy + spec.h / 2);
      ctx.lineTo(gx, TABLE_Y);
      ctx.stroke();
      ctx.restore();

      drawBlock25D(
        ctx,
        {
          type: selectedType,
          orientation,
          x: gx,
          y: gy,
          w: spec.w,
          h: spec.h,
          angle: 0,
        },
        pointerInside ? 0.62 : 0.35,
      );
    }

    const drawOrder = [...world.blocks].sort((a, b) => b.y - a.y);
    for (const blk of drawOrder) {
      drawBlock25D(ctx, blk, blk.fallen ? 0.55 : 1);
    }
  }

  function loop(ts) {
    if (destroyed) return;
    if (!lastTs) lastTs = ts;
    // Fixed timestep accumulator: keeps 3s stability countdown accurate even on 15-30 FPS tablets (P2-08)
    const frameDt = Math.min(0.12, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    accumulator += frameDt;

    let status = null;
    while (accumulator >= FIXED_DT) {
      const stepStatus = stepTowerPhysics(world, FIXED_DT);
      accumulator -= FIXED_DT;
      if (stepStatus.event) {
        if (stepStatus.event.type === 'land') {
          sfx.thud();
        } else if (stepStatus.event.type === 'topple' || stepStatus.event.type === 'roll') {
          sfx.tumble();
          setTip(`⚠️ ${stepStatus.event.message}`, 'warn');
        }
      }
      status = stepStatus;
    }

    if (status) {
      if (status.currentHeight !== lastRenderedHeight) {
        lastRenderedHeight = status.currentHeight;
        heightMetric.textContent = `📏 高度 ${status.currentHeight} / ${GOAL_HEIGHT}`;
      }
      if (status.activeCount !== lastRenderedCount) {
        lastRenderedCount = status.activeCount;
        blocksMetric.textContent = `🧱 高塔积木 ${status.activeCount} / ${MIN_BLOCKS_FOR_PASS} 块`;
      }

      if (status.meetsGoal && !passTriggered) {
        const remain = Math.max(0, HOLD_REQUIRED_SECONDS - status.stableHoldSeconds);
        const secCeil = Math.ceil(remain);
        const nextText = `✨ 稳稳保持不倒：${remain.toFixed(1)} 秒`;
        if (nextText !== lastHoldText) {
          lastHoldText = nextText;
          holdBadge.textContent = nextText;
        }
        holdBadge.classList.remove('hidden');
        if (secCeil !== lastCountdownSec && secCeil > 0) {
          lastCountdownSec = secCeil;
          sfx.countdownBeep(false);
        }
        setTip('太高太稳啦！保持3秒不倒就能过关！', 'ok');
      } else if (!passTriggered) {
        if (lastHoldText !== '') {
          lastHoldText = '';
          holdBadge.classList.add('hidden');
        }
        lastCountdownSec = -1;
      }

      if (status.passed && !passTriggered) {
        passTriggered = true;
        const snapshotHeight = status.currentHeight;
        const snapshotBlocks = status.activeCount;
        holdBadge.textContent = '🎉 又高又稳！过关啦！';
        holdBadge.classList.remove('hidden');
        setTip('🎉 恭喜！你的立体图形高塔又高又稳！', 'ok');
        scheduleTimer(() => {
          onPass({
            summary: `你用 ${snapshotBlocks} 块立体图形搭出了高达 ${snapshotHeight} 的稳固高塔，坚持 3 秒纹丝不动！`,
            bestNote: `稳固高度 ${snapshotHeight}`,
            score: snapshotHeight,
            onReplay: () => resetWorld(),
          });
        }, 360);
      }
    }

    renderCanvas();
    rafId = requestAnimationFrame(loop);
  }

  const header = h(
    'div',
    { className: 'game-header-card' },
    h(
      'div',
      { className: 'game-title-block' },
      h('h2', {}, `${game.emoji} ${game.title}`),
      h('p', { className: 'game-rule-pill' }, `闯关规则：${game.rule}`),
    ),
    h('div', { className: 'game-metrics' }, heightMetric, blocksMetric, btnUndo, btnReset),
  );

  const stage = h(
    'section',
    { className: 'stage-card' },
    feedbackEl,
    h('div', { style: { height: '12px' } }),
    h(
      'div',
      { className: 'tower-layout' },
      h('div', { className: 'tower-canvas-wrap' }, canvas, holdBadge),
      h(
        'div',
        { className: 'tower-panel' },
        h('div', { style: { fontSize: '15px', fontWeight: '900' } }, '🧱 选择指定立体图形：'),
        paletteWrap,
        btnRotate,
        h(
          'div',
          { className: 'tower-tip-box' },
          h('strong', {}, '💡 建筑师小秘诀：'),
          h('div', {}, '1. 长方体、正方体和竖放的圆柱有平平的面，搭在下面最稳当，也可以搭成双柱小桥！'),
          h('div', {}, '2. 球体和横放的圆柱表面弯弯的，容易滚走，上面放积木会滑倒哦！'),
          h('div', {}, `3. 用至少 ${MIN_BLOCKS_FOR_PASS} 块相连的立体图形搭超过虚线，并稳稳保持 3 秒即过关！`),
        ),
      ),
    ),
  );

  root.appendChild(header);
  root.appendChild(stage);
  updateControls();
  renderCanvas();
  rafId = requestAnimationFrame(loop);

  return () => {
    destroyed = true;
    roundToken += 1;
    clearPendingTimers();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}
