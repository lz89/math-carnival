import { h, clearEl, createSvgFromStatic, onKeyActivate } from '../core/dom.js';
import {
  CLASSIFIER_LEVELS,
  CLASSIFIER_THEMES,
  createClassifierState,
  createThemePicker,
  getChosenStandard,
  getActiveDetectiveCase,
  selectStandard,
  placeItemInBin,
} from '../logic/classifierLogic.js?v=1.1.2';

const DRAG_MIME = 'application/x-classifier-item';

function renderItemVisual(item, compact = false) {
  if (item.image) {
    // The adjacent card label already names the instrument for screen readers.
    return h('img', {
      className: 'instrument-image', src: item.image, alt: '', draggable: false,
    });
  }
  if (item.emoji) {
    return h('div', { className: 'sort-item-icon' }, item.emoji);
  }
  if (item.badgeText) {
    return h(
      'div',
      { className: `sort-item-math ${compact ? 'compact' : ''}`.trim() },
      item.badgeText,
    );
  }
  const isSmall = item.size === 'small';
  const dim = compact ? (isSmall ? 18 : 28) : isSmall ? 24 : 40;
  let svgStr = '';
  if (item.shape === 'circle') {
    svgStr = `<svg viewBox="0 0 44 44" width="${dim}" height="${dim}"><circle cx="22" cy="22" r="16" fill="${item.colorHex}" stroke="#2d336b" stroke-width="3.2"/></svg>`;
  } else if (item.shape === 'square') {
    svgStr = `<svg viewBox="0 0 44 44" width="${dim}" height="${dim}"><rect x="7" y="7" width="30" height="30" rx="5" fill="${item.colorHex}" stroke="#2d336b" stroke-width="3.2"/></svg>`;
  } else {
    svgStr = `<svg viewBox="0 0 44 44" width="${dim}" height="${dim}"><polygon points="22,6 38,37 6,37" fill="${item.colorHex}" stroke="#2d336b" stroke-width="3.2" stroke-linejoin="round"/></svg>`;
  }
  return h('div', { className: 'sort-item-icon' }, createSvgFromStatic(svgStr));
}

export function mountClassifierGame(container, { game, sfx, onPass }) {
  let activeLevel = 1;
  const pickTheme = createThemePicker();
  let themeId = pickTheme(activeLevel);
  let state = createClassifierState(themeId);
  let selectedItemId = null;
  let feedback = { text: '第一步：观察下面的物品，先说出并选择正确的分类标准吧！顶部可随时升级到高手/王者难度。', tone: '' };
  let wrongFlashStdId = null;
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

  function reset(level = activeLevel, requestedTheme) {
    roundToken += 1;
    clearPendingTimers();
    themeId = pickTheme(level, requestedTheme);
    const theme = CLASSIFIER_THEMES[themeId] || CLASSIFIER_THEMES.daily;
    activeLevel = theme.level;
    state = createClassifierState(themeId);
    selectedItemId = null;
    wrongFlashStdId = null;
    feedback = {
      text:
        state.kind === 'detective'
          ? '🔍 火眼破案开始！先观察两个秘密盒里已分好的线索，猜出隐藏的分类标准！'
          : `第一步：观察【${theme.name}】里的全部物品，先说出并选择正确的分类标准吧！`,
      tone: '',
    };
    render();
  }

  function handleSelectStandard(stdId) {
    const res = selectStandard(state, stdId);
    if (!res.ok) {
      sfx.wrong();
      wrongFlashStdId = stdId;
      feedback = { text: `🤔 ${res.message}`, tone: 'warn' };
      render();
      scheduleTimer(() => {
        wrongFlashStdId = null;
      }, 400);
      return;
    }
    if (res.unchanged) {
      sfx.click();
      feedback = { text: `👍 ${res.message}`, tone: '' };
      render();
      return;
    }
    sfx.correct();
    selectedItemId = null;
    feedback = { text: `✨ ${res.message}`, tone: 'ok' };
    render();
  }

  function triggerPass() {
    const levelObj = CLASSIFIER_LEVELS.find((l) => l.level === state.level);
    const snapshotThemeName = state.theme.name;
    const snapshotLevel = state.level;
    const snapshotMistakes = state.mistakes;
    const std = getChosenStandard(state);
    const snapshotStdLabel = std?.label || '神秘推理标准';
    const tierTag = levelObj ? `Lv.${snapshotLevel}` : '';
    const bestNote =
      snapshotMistakes === 0
        ? `${tierTag} ${snapshotThemeName} · 零失误`
        : `${tierTag} ${snapshotThemeName} · 已通关`;
    // Higher difficulty tier always outranks lower tiers in passport best record
    const score = snapshotLevel * 10_000 - snapshotMistakes;

    const summary =
      state.kind === 'detective'
        ? `你在王者难度【${snapshotThemeName}】中成功破译了全部 3 道神秘分类标准并准确验证！`
        : `你在【${snapshotThemeName}】中确立了分类标准【${snapshotStdLabel}】，并把全部 ${state.allItems.length} 件物品完美归位！`;

    scheduleTimer(() => {
      onPass({
        summary,
        bestNote,
        score,
        onReplay: () => reset(snapshotLevel),
      });
    }, 320);
  }

  function handleDropToBin(itemId, binId) {
    const res = placeItemInBin(state, itemId, binId);
    if (!res.ok) {
      sfx.wrong();
      feedback = { text: `💡 ${res.message}`, tone: 'warn' };
      render();
      return;
    }
    sfx.pop();
    selectedItemId = null;
    feedback = { text: `🎉 ${res.message}`, tone: 'ok' };
    render();

    if (res.completed) {
      triggerPass();
    }
  }

  function makeDropTargetHandlers(targetEl, binId) {
    const activate = () => {
      if (selectedItemId) {
        handleDropToBin(selectedItemId, binId);
      }
    };
    targetEl.addEventListener('click', activate);
    targetEl.addEventListener('keydown', onKeyActivate(activate));
    targetEl.addEventListener('dragover', (e) => {
      e.preventDefault();
      targetEl.classList.add('drop-hover');
    });
    targetEl.addEventListener('dragleave', () => {
      targetEl.classList.remove('drop-hover');
    });
    targetEl.addEventListener('drop', (e) => {
      e.preventDefault();
      targetEl.classList.remove('drop-hover');
      const draggedId = e.dataTransfer?.getData(DRAG_MIME) || e.dataTransfer?.getData('text/plain');
      if (draggedId && draggedId.trim()) {
        handleDropToBin(draggedId.trim(), binId);
      }
    });
  }

function shouldShowItemLabel(item) {
  if (!item.badgeText) return true;
  const cleanName = String(item.name || '').replace(/\s+/g, '');
  const cleanBadge = String(item.badgeText).replace(/\s+/g, '');
  return cleanName !== cleanBadge && cleanName !== `数字${cleanBadge}`;
}

function renderPlacedItems(items, emptyPrompt) {
    if (items.length === 0) {
      return [
        h(
          'span',
          {
            style: {
              fontSize: '12px',
              color: '#7c86a8',
              fontWeight: '700',
              margin: 'auto',
              textAlign: 'center',
            },
          },
          selectedItemId ? '点这里放入 👇' : emptyPrompt,
        ),
      ];
    }
    return items.map((it) =>
      h(
        'div',
        { className: 'sort-item in-bin' },
        renderItemVisual(it, true),
        shouldShowItemLabel(it) ? h('span', { className: 'sort-item-name' }, it.name) : null,
      ),
    );
  }

  function renderUnsortedTray(items, canDrag, promptTitle) {
    const tray = h(
      'div',
      { className: 'item-tray' },
      ...(items.length > 0
        ? items.map((it) => {
            const isSelected = selectedItemId === it.id;
            const toggleSelect = () => {
              if (!canDrag) {
                sfx.wrong();
                feedback = {
                  text:
                    state.kind === 'detective'
                      ? '👆 请先推理并选出正确的神秘分类标准，再验证新证物哦！'
                      : '👆 请先在第一步选择分类标准，再开始归类哦！',
                  tone: 'warn',
                };
                render();
                return;
              }
              sfx.click();
              selectedItemId = isSelected ? null : it.id;
              feedback = {
                text: selectedItemId
                  ? `已选中「${it.name}」，请点击上方对应区域放入（也支持直接拖拽）！`
                  : '点击或拖拽物品，放进对应的分类区域吧！',
                tone: '',
              };
              render();
            };

            return h(
              'div',
              {
                className: `sort-item ${isSelected ? 'selected' : ''}`.trim(),
                draggable: Boolean(canDrag),
                tabIndex: 0,
                role: 'button',
                'aria-label': `选择物品 ${it.name}`,
                'aria-pressed': String(isSelected),
                onClick: toggleSelect,
                onKeydown: onKeyActivate(toggleSelect),
                onDragstart: (e) => {
                  if (!canDrag) {
                    e.preventDefault();
                    return;
                  }
                  selectedItemId = it.id;
                  e.dataTransfer?.setData(DRAG_MIME, it.id);
                  e.dataTransfer?.setData('text/plain', it.id);
                },
              },
              renderItemVisual(it, false),
              shouldShowItemLabel(it) ? h('span', { className: 'sort-item-name' }, it.name) : null,
            );
          })
        : [
            h(
              'div',
              { style: { fontSize: '16px', fontWeight: '900', color: '#2b8a3e', margin: 'auto' } },
              '🎊 全部物品都整齐归位啦！',
            ),
          ]),
    );

    return h(
      'div',
      {},
      h(
        'div',
        { style: { fontSize: '14px', fontWeight: '900', marginBottom: '8px', color: '#252b5c' } },
        promptTitle,
      ),
      tray,
    );
  }

  // ==================== Specialized Boards ====================
  function renderBinsBoard(chosenStd) {
    const colCount = chosenStd.bins.length;
    const grid = h('div', {
      className: `classifier-bins cols-${colCount}`,
    });
    for (const bin of chosenStd.bins) {
      const itemsInBin = state.bins[bin.id] || [];
      const binEl = h(
        'div',
        {
          className: 'sort-bin',
          role: 'button',
          tabIndex: 0,
          'aria-label': `分类篮子：${bin.label}，已放入 ${itemsInBin.length} 件`,
          style: { '--bin-bg': bin.color },
        },
        h(
          'div',
          { className: 'sort-bin-head' },
          h('span', {}, `${bin.emoji} ${bin.label}`),
          h('span', { style: { fontSize: '12px', color: '#4e5685' } }, `${itemsInBin.length} 件`),
        ),
        h('div', { className: 'sort-bin-items' }, ...renderPlacedItems(itemsInBin, '拖入或点选放入')),
      );
      makeDropTargetHandlers(binEl, bin.id);
      grid.appendChild(binEl);
    }
    return grid;
  }

  function renderCarrollBoard(chosenStd) {
    const { rows, cols } = state.theme;
    const binById = new Map(chosenStd.bins.map((b) => [b.id, b]));

    const table = h(
      'div',
      { className: 'carroll-grid', role: 'grid', 'aria-label': '卡罗尔双维度分类矩阵' },
      // Top-left corner header
      h('div', { className: 'carroll-corner' }, '行 \\ 列'),
      ...cols.map((c) => h('div', { className: 'carroll-col-head' }, c.label)),
    );

    for (const r of rows) {
      table.appendChild(h('div', { className: 'carroll-row-head' }, r.label));
      for (const c of cols) {
        const binId = `${r.id}_${c.id}`;
        const binMeta = binById.get(binId);
        const itemsInCell = state.bins[binId] || [];
        const cellEl = h(
          'div',
          {
            className: 'sort-bin carroll-cell',
            role: 'button',
            tabIndex: 0,
            'aria-label': `${r.label}且${c.label}，已有 ${itemsInCell.length} 件`,
            style: { '--bin-bg': binMeta?.color || '#f8f9fa' },
          },
          h(
            'div',
            { className: 'sort-bin-head' },
            h('span', { style: { fontSize: '13px' } }, binMeta?.label || binId),
            h('span', { style: { fontSize: '12px', color: '#4e5685' } }, `${itemsInCell.length} 件`),
          ),
          h('div', { className: 'sort-bin-items' }, ...renderPlacedItems(itemsInCell, '满足行+列双条件')),
        );
        makeDropTargetHandlers(cellEl, binId);
        table.appendChild(cellEl);
      }
    }

    return table;
  }

  function renderVennBoard(chosenStd) {
    const t = state.theme;
    const makeZone = (binId, cls, title, subtitle) => {
      const itemsInZone = state.bins[binId] || [];
      const el = h(
        'div',
        {
          className: `venn-zone ${cls}`,
          role: 'button',
          tabIndex: 0,
          'aria-label': `${title}，已有 ${itemsInZone.length} 件`,
        },
        h(
          'div',
          { className: 'venn-zone-head' },
          h('span', {}, title),
          h('span', { className: 'venn-count' }, `${itemsInZone.length} 件`),
        ),
        h('div', { className: 'venn-zone-sub' }, subtitle),
        h('div', { className: 'sort-bin-items' }, ...renderPlacedItems(itemsInZone, '放这里')),
      );
      makeDropTargetHandlers(el, binId);
      return el;
    };

    const circlesRow = h(
      'div',
      { className: 'venn-circles-row' },
      makeZone('leftOnly', 'venn-left', t.leftLabel, '只满足左边条件'),
      makeZone('both', 'venn-both', t.bothLabel, '重叠交集：两边都满足！'),
      makeZone('rightOnly', 'venn-right', t.rightLabel, '只满足右边条件'),
    );

    const outsideZone = makeZone('outside', 'venn-outside', t.outsideLabel, '两个圈的条件都不满足，放在圈外');

    return h('div', { className: 'venn-board' }, circlesRow, outsideZone);
  }

  function renderDetectiveStage() {
    const cur = getActiveDetectiveCase(state);
    if (!cur) return null;

    const boxesGrid = h(
      'div',
      { className: 'classifier-bins cols-2' },
      ...cur.boxes.map((box) => {
        const boxEl = h(
          'div',
          {
            className: 'sort-bin',
            role: 'button',
            tabIndex: 0,
            'aria-label': `${box.label}`,
            style: { '--bin-bg': box.color },
          },
          h(
            'div',
            { className: 'sort-bin-head' },
            h('span', {}, `📦 ${box.label}`),
            h(
              'span',
              { style: { fontSize: '12px', color: '#4e5685' } },
              `线索 ${box.examples.length} + 验证 ${box.placed.length}`,
            ),
          ),
          h(
            'div',
            { className: 'sort-bin-items' },
            ...box.examples.map((ex) =>
              h(
                'div',
                { className: 'sort-item in-bin clue-item' },
                renderItemVisual(ex, true),
                shouldShowItemLabel(ex) ? h('span', { className: 'sort-item-name' }, ex.name) : null,
              ),
            ),
            ...box.placed.map((pl) =>
              h(
                'div',
                { className: 'sort-item in-bin verified-item' },
                renderItemVisual(pl, true),
                shouldShowItemLabel(pl)
                  ? h('span', { className: 'sort-item-name' }, `✓ ${pl.name}`)
                  : h('span', { className: 'sort-item-name', style: { color: '#2b8a3e' } }, '✓ 已验证'),
              ),
            ),
          ),
        );
        makeDropTargetHandlers(boxEl, box.id);
        return boxEl;
      }),
    );

    const ruleStep = h(
      'div',
      { className: 'classifier-step-box' },
      h(
        'p',
        { className: 'classifier-step-title' },
        state.ruleSolved
          ? `✅ ${cur.title}（${state.caseIndex + 1} / ${state.cases.length}）：已破译秘密标准！`
          : `🕵️ ${cur.title}（${state.caseIndex + 1} / ${state.cases.length}）：${cur.prompt}`,
      ),
      h(
        'div',
        { className: 'standard-choices' },
        ...cur.ruleChoices.map((ch) =>
          h(
            'button',
            {
              type: 'button',
              className: `standard-btn ${state.ruleSolved && ch.valid ? 'chosen' : ''} ${
                wrongFlashStdId === ch.id ? 'wrong-flash' : ''
              }`.trim(),
              disabled: state.ruleSolved && !ch.valid,
              onClick: () => handleSelectStandard(ch.id),
            },
            state.ruleSolved && ch.valid ? `✓ ${ch.label}` : ch.label,
          ),
        ),
      ),
    );

    const verifyTray = renderUnsortedTray(
      cur.verifyItems,
      state.ruleSolved,
      state.ruleSolved
        ? '🧪 第二步：把下面 2 件新证物按你破译的规则放进对应秘密盒验证：'
        : '🔒 先破译上面的秘密分类标准，才能解锁验证证物：',
    );

    return h('div', {}, boxesGrid, ruleStep, verifyTray);
  }

  function render() {
    clearEl(root);
    const levelDef = CLASSIFIER_LEVELS.find((l) => l.level === activeLevel) || CLASSIFIER_LEVELS[0];

    const progressText =
      state.kind === 'detective'
        ? `🕵️ 案件 ${state.caseIndex + 1} / ${state.cases.length}`
        : `📦 已分类 ${state.allItems.length - state.unsorted.length} / ${state.allItems.length}`;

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
        h('span', { className: 'metric-pill' }, progressText),
        h('button', {
          type: 'button',
          className: 'btn btn-sm btn-warning',
          onClick: () => { sfx.click(); reset(); },
        }, '🎲 随机换主题'),
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-sm btn-warning',
            onClick: () => {
              sfx.click();
              reset(activeLevel, themeId);
            },
          },
          '本主题换一批',
        ),
      ),
    );

    // Level selector (4 progressive tiers)
    const levelBar = h(
      'div',
      { className: 'classifier-level-bar', role: 'tablist', 'aria-label': '分类难度选择' },
      ...CLASSIFIER_LEVELS.map((lv) =>
        h(
          'button',
          {
            type: 'button',
            className: `level-pill-btn ${lv.level === activeLevel ? 'active' : ''}`.trim(),
            onClick: () => {
              if (lv.level !== activeLevel) {
                sfx.click();
                reset(lv.level);
              }
            },
          },
          lv.label,
        ),
      ),
    );

    // Sub-theme selector within active level
    const themeSwitch = h(
      'div',
      { className: 'toolbar-row', style: { marginBottom: '12px' } },
      h(
        'div',
        { className: 'segmented', role: 'tablist', 'aria-label': '当前难度主题' },
        ...levelDef.themes.map((tid) => {
          const t = CLASSIFIER_THEMES[tid];
          return h(
            'button',
            {
              type: 'button',
              className: tid === themeId ? 'active' : '',
              onClick: () => {
                if (tid !== themeId) {
                  sfx.click();
                  reset(activeLevel, tid);
                }
              },
            },
            t.name,
          );
        }),
      ),
      h('span', { style: { fontSize: '13px', fontWeight: '700', color: '#4e5685' } }, state.theme.subtitle),
    );

    const feedbackEl = h('div', { className: `feedback-banner ${feedback.tone}`.trim() }, feedback.text);

    let bodyNode = null;
    if (state.kind === 'detective') {
      bodyNode = renderDetectiveStage();
    } else {
      const chosenStd = getChosenStandard(state);
      const step1 = h(
        'div',
        { className: 'classifier-step-box' },
        h(
          'p',
          { className: 'classifier-step-title' },
          chosenStd ? '✅ 第一步：已选定分类标准（请大声说出标准！）' : '🗣️ 第一步：请先大声说出并选择分类标准',
        ),
        h(
          'div',
          { className: 'standard-choices' },
          ...state.theme.standards.map((std) =>
            h(
              'button',
              {
                type: 'button',
                className: `standard-btn ${chosenStd?.id === std.id ? 'chosen' : ''} ${
                  wrongFlashStdId === std.id ? 'wrong-flash' : ''
                }`.trim(),
                onClick: () => handleSelectStandard(std.id),
              },
              chosenStd?.id === std.id ? `✓ ${std.label}` : std.label,
            ),
          ),
        ),
      );

      let boardNode = null;
      if (chosenStd) {
        if (state.kind === 'carroll') {
          boardNode = renderCarrollBoard(chosenStd);
        } else if (state.kind === 'venn') {
          boardNode = renderVennBoard(chosenStd);
        } else {
          boardNode = renderBinsBoard(chosenStd);
        }
      }

      const trayNode = renderUnsortedTray(
        state.unsorted,
        Boolean(chosenStd),
        chosenStd
          ? '🧺 待分类物品（支持拖拽到区域，或先点物品再点区域）：'
          : '👀 观察待分类的物品：',
      );

      bodyNode = h('div', {}, step1, boardNode, trayNode);
    }

    const stage = h(
      'section',
      { className: 'stage-card' },
      levelBar,
      themeSwitch,
      feedbackEl,
      h('div', { style: { height: '12px' } }),
      bodyNode,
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
