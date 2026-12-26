// Pure logic for Game 5: 时间小达人 (Little Time Master)
// Supports 4 precision modes: 整时/半时 (30m), 整刻钟 (15m), 5分钟刻度 (5m, default), 精确到1分钟 (1m).

export const CLOCK_CARD_COUNT = 3;
export const MINUTES_PER_DIAL = 720; // 12 hours * 60 minutes

export const CLOCK_MODES = {
  halfHour: {
    id: 'halfHour',
    label: '整时 / 半时',
    stepMinutes: 30,
    desc: '只出整时（:00）与半时（:30）',
  },
  quarterHour: {
    id: 'quarterHour',
    label: '整刻钟',
    stepMinutes: 15,
    desc: '包含 :00、:15、:30、:45',
  },
  fiveMin: {
    id: 'fiveMin',
    label: '5分钟刻度',
    stepMinutes: 5,
    desc: '覆盖 00、05、10 … 55 全表盘大格',
  },
  anyMin: {
    id: 'anyMin',
    label: '精确到1分钟',
    stepMinutes: 1,
    desc: '00~59 任意分钟精准拨表',
  },
};

export function getClockMode(modeId = 'fiveMin') {
  return CLOCK_MODES[modeId] || CLOCK_MODES.fiveMin;
}

export function normalizeDialMinutes(totalMinutes) {
  const rounded = Math.round(totalMinutes);
  return ((rounded % MINUTES_PER_DIAL) + MINUTES_PER_DIAL) % MINUTES_PER_DIAL;
}

export function minutesToTime(totalMinutes) {
  const normalized = normalizeDialMinutes(totalMinutes);
  const hourRaw = Math.floor(normalized / 60);
  const hour = hourRaw === 0 ? 12 : hourRaw;
  const minute = normalized % 60;
  return { hour, minute, totalMinutes: normalized };
}

export function timeToMinutes(hour, minute) {
  const h = ((hour % 12) + 12) % 12; // 12 -> 0, 1 -> 1 ... 11 -> 11
  const m = ((minute % 60) + 60) % 60;
  return h * 60 + m;
}

export function snapMinutesToStep(totalMinutes, stepMinutes = 1) {
  const step = Math.max(1, stepMinutes);
  const snapped = Math.round(totalMinutes / step) * step;
  return normalizeDialMinutes(snapped);
}

export function formatClockTime(hour, minute) {
  return `${hour}:${String(minute).padStart(2, '0')}`;
}

export function formatClockChinese(hour, minute) {
  if (minute === 0) return `${hour}时整`;
  if (minute === 15) return `${hour}时15分（一刻）`;
  if (minute === 30) return `${hour}时30分（半时）`;
  if (minute === 45) return `${hour}时45分（三刻）`;
  return `${hour}时${minute}分`;
}

// Accurate analog clock angles in degrees (0 deg = 12 o'clock, clockwise)
export function getClockAngles(hour, minute) {
  const minuteAngle = (minute % 60) * 6;
  const hourAngle = ((hour % 12) + (minute % 60) / 60) * 30;
  return { hourAngle, minuteAngle };
}

export function drawClockCards(modeId = 'fiveMin', count = CLOCK_CARD_COUNT, rng = Math.random) {
  const mode = getClockMode(modeId);
  const step = mode.stepMinutes;

  const allValues = [];
  for (let m = 0; m < MINUTES_PER_DIAL; m += step) {
    allValues.push(m);
  }

  const pickFrom = (pool, used) => {
    const avail = pool.filter((v) => !used.has(v));
    if (avail.length === 0) return null;
    const chosen = avail[Math.floor(rng() * avail.length)];
    used.add(chosen);
    return chosen;
  };

  const used = new Set();
  const chosenMinutes = [];

  // Ensure rich variety in each 3-card draw
  if (mode.id === 'halfHour' && count >= 2) {
    const wholes = allValues.filter((v) => v % 60 === 0);
    const halves = allValues.filter((v) => v % 60 === 30);
    chosenMinutes.push(pickFrom(wholes, used));
    chosenMinutes.push(pickFrom(halves, used));
  } else if (mode.id === 'quarterHour' && count >= 2) {
    const quarters = allValues.filter((v) => v % 60 === 15 || v % 60 === 45);
    const others = allValues.filter((v) => v % 60 === 0 || v % 60 === 30);
    chosenMinutes.push(pickFrom(quarters, used));
    chosenMinutes.push(pickFrom(others, used));
  } else if (mode.id === 'fiveMin' && count >= 2) {
    // Guarantee at least two non-half-hour 5-minute times so kids truly practice full 5-min ticks!
    const nonHalf = allValues.filter((v) => v % 30 !== 0);
    chosenMinutes.push(pickFrom(nonHalf, used));
    chosenMinutes.push(pickFrom(nonHalf, used));
  } else if (mode.id === 'anyMin' && count >= 2) {
    // Guarantee at least two non-5-minute times so 1-minute precision shines!
    const nonFive = allValues.filter((v) => v % 5 !== 0);
    chosenMinutes.push(pickFrom(nonFive, used));
    chosenMinutes.push(pickFrom(nonFive, used));
  }

  while (chosenMinutes.length < count) {
    const picked = pickFrom(allValues, used);
    if (picked === null) break;
    chosenMinutes.push(picked);
  }

  // Shuffle order
  for (let i = chosenMinutes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [chosenMinutes[i], chosenMinutes[j]] = [chosenMinutes[j], chosenMinutes[i]];
  }

  return chosenMinutes.map((totalMinutes) => {
    const { hour, minute } = minutesToTime(totalMinutes);
    return {
      totalMinutes,
      hour,
      minute,
      label: formatClockTime(hour, minute),
      zhLabel: formatClockChinese(hour, minute),
      solved: false,
    };
  });
}

export function getInitialDialMinutesForTarget(targetMinutes) {
  // Start at 12:00 (0), or 6:00 (360) if target is already 12:00
  return targetMinutes === 0 ? 360 : 0;
}

export function createClockState(modeId = 'fiveMin', rng = Math.random) {
  const mode = getClockMode(modeId);
  const cards = drawClockCards(mode.id, CLOCK_CARD_COUNT, rng);
  return {
    modeId: mode.id,
    stepMinutes: mode.stepMinutes,
    cards,
    activeIndex: 0,
    dialMinutes: getInitialDialMinutesForTarget(cards[0].totalMinutes),
    mistakes: 0,
    passed: false,
  };
}

export function stepDialMinutes(state, deltaMinutes) {
  state.dialMinutes = normalizeDialMinutes(state.dialMinutes + deltaMinutes);
  return minutesToTime(state.dialMinutes);
}

// Set minute within current hour from pointer angle (0 deg = 12 o'clock), snapped to mode step
export function setMinuteFromAngle(state, angleDegrees) {
  const norm = ((angleDegrees % 360) + 360) % 360;
  const rawMin = Math.round(norm / 6) % 60;
  const snappedMin = Math.round(rawMin / state.stepMinutes) * state.stepMinutes;
  const finalMin = ((snappedMin % 60) + 60) % 60;
  const currentHourIndex = Math.floor(state.dialMinutes / 60); // 0..11
  state.dialMinutes = normalizeDialMinutes(currentHourIndex * 60 + finalMin);
  return minutesToTime(state.dialMinutes);
}

// Compute shortest signed angle difference in degrees (-180..180]
export function shortestAngleDelta(fromDeg, toDeg) {
  let delta = ((toDeg - fromDeg) % 360 + 360) % 360;
  if (delta > 180) delta -= 360;
  return delta;
}

export function checkClockAnswer(state) {
  if (state.passed) {
    return { ok: true, passed: true, message: '三道时间题已全部答对！' };
  }
  const target = state.cards[state.activeIndex];
  const current = minutesToTime(state.dialMinutes);

  if (state.dialMinutes === target.totalMinutes) {
    target.solved = true;
    const isLast = state.activeIndex >= state.cards.length - 1;
    if (isLast) {
      state.passed = true;
      return {
        ok: true,
        passed: true,
        target,
        current,
        message: `🎉 答对啦！${target.label} 拨得非常准确，三题全部通关！`,
      };
    }

    state.activeIndex += 1;
    const nextCard = state.cards[state.activeIndex];
    if (state.dialMinutes === nextCard.totalMinutes) {
      state.dialMinutes = getInitialDialMinutesForTarget(nextCard.totalMinutes);
    }
    return {
      ok: true,
      passed: false,
      target,
      current,
      nextCard,
      message: `✅ 拨对啦！${target.label} 准确无误，请继续拨下一张：${nextCard.label}！`,
    };
  }

  state.mistakes += 1;
  const curLabel = formatClockTime(current.hour, current.minute);
  let tip = '';
  if (current.hour === target.hour && current.minute !== target.minute) {
    tip = `提示：短红针（时针）已经对了！再调一调长蓝针（分针）到 ${String(target.minute).padStart(2, '0')} 分哦。`;
  } else if (current.minute === target.minute && current.hour !== target.hour) {
    tip = `提示：长蓝针（分针）已经对准啦！再调一调短红针（时针）到 ${target.hour} 时。`;
  } else if (target.minute === 0) {
    tip = '提示：整时的时候，长蓝针（分针）要指向 12 哦！';
  } else if (target.minute === 30) {
    tip = '提示：半时的时候，长蓝针（分针）指向 6，短红针在两个数字正中间！';
  } else {
    tip = '提示：长蓝针每走 1 大格是 5 分钟，每走 1 小格是 1 分钟！';
  }

  return {
    ok: false,
    passed: false,
    target,
    current,
    message: `你现在拨出的是 ${curLabel}，离 ${target.label} 还差一点点。${tip}`,
  };
}
