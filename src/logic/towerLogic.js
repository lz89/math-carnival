// Pure 2D rigid-body stacking physics for Game 2: 搭高建筑师 (Tower-Building Architect)
// Teaches real 1st-grade 3D solid intuition: flat faces stack stably, curved faces (sphere / lying cylinder) roll & destabilize!

export const WORLD_WIDTH = 640;
export const WORLD_HEIGHT = 400;
export const TABLE_Y = 344;
export const TABLE_LEFT = 76;
export const TABLE_RIGHT = 564;
export const GOAL_HEIGHT = 175; // Must reach >= 175px above table (y <= TABLE_Y - 175 = 169)
export const GOAL_Y = TABLE_Y - GOAL_HEIGHT;
export const HOLD_REQUIRED_SECONDS = 3.0;
export const MIN_BLOCKS_FOR_PASS = 3;

const GRAVITY = 960;
const MIN_SPAWN_TOP_MARGIN = 10;
const OVERLAP_TOLERANCE = 3;

export const SOLID_CATALOG = {
  cuboid: {
    type: 'cuboid',
    name: '长方体',
    color: '#4dabf7',
    sideColor: '#228be6',
    topColor: '#74c0fc',
    initialCount: 2,
    rotatable: true,
    orientations: {
      flat: { w: 118, h: 42, mass: 2.2, flatBottom: true, flatTop: true, rolls: false },
      tall: { w: 48, h: 92, mass: 2.2, flatBottom: true, flatTop: true, rolls: false },
    },
  },
  cube: {
    type: 'cube',
    name: '正方体',
    color: '#ffd43b',
    sideColor: '#fab005',
    topColor: '#ffe066',
    initialCount: 2,
    rotatable: false,
    orientations: {
      flat: { w: 62, h: 62, mass: 1.8, flatBottom: true, flatTop: true, rolls: false },
    },
  },
  cylinder: {
    type: 'cylinder',
    name: '圆柱',
    color: '#ff6b6b',
    sideColor: '#e03131',
    topColor: '#ff8787',
    initialCount: 2,
    rotatable: true,
    orientations: {
      flat: { w: 56, h: 72, mass: 1.6, flatBottom: true, flatTop: true, rolls: false },
      lying: { w: 78, h: 48, mass: 1.6, flatBottom: false, flatTop: false, rolls: true },
    },
  },
  sphere: {
    type: 'sphere',
    name: '球体',
    color: '#51cf66',
    sideColor: '#2f9e44',
    topColor: '#8ce99a',
    initialCount: 2,
    rotatable: false,
    orientations: {
      flat: { w: 52, h: 52, mass: 1.2, flatBottom: false, flatTop: false, rolls: true },
    },
  },
};

export function getSolidSpec(type, orientation = 'flat') {
  const def = SOLID_CATALOG[type];
  if (!def) throw new Error(`Unknown solid type: ${type}`);
  return def.orientations[orientation] || def.orientations.flat;
}

export function getNextOrientation(type, currentOrientation) {
  const def = SOLID_CATALOG[type];
  if (!def || !def.rotatable) return 'flat';
  const keys = Object.keys(def.orientations);
  const idx = keys.indexOf(currentOrientation);
  return keys[(idx + 1) % keys.length];
}

// Unified horizontal clamping used by BOTH preview rendering and actual spawning (P2-09)
export function clampSpawnX(x, blockWidth) {
  const edgeMargin = 12;
  const minX = TABLE_LEFT + blockWidth / 2 - edgeMargin;
  const maxX = TABLE_RIGHT - blockWidth / 2 + edgeMargin;
  return Math.max(minX, Math.min(maxX, x));
}

export function createTowerWorld() {
  const inventory = {};
  for (const [type, def] of Object.entries(SOLID_CATALOG)) {
    inventory[type] = def.initialCount;
  }
  return {
    blocks: [],
    inventory,
    nextId: 1,
    stableHoldSeconds: 0,
    currentHeight: 0,
    connectedTowerCount: 0,
    passed: false,
    lastEvent: null, // { type: 'land' | 'roll' | 'topple' | 'pass', message: string }
  };
}

export function canSpawnBlock(world, type) {
  return Boolean(world.inventory[type] && world.inventory[type] > 0);
}

function blocksOverlap(a, b, tolerance = OVERLAP_TOLERANCE) {
  const horiz = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
  const vert = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
  return horiz > tolerance && vert > tolerance;
}

export function hasAnyBlockOverlap(blocks) {
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      if (blocksOverlap(blocks[i], blocks[j], OVERLAP_TOLERANCE)) {
        return true;
      }
    }
  }
  return false;
}

export function spawnBlock(world, type, x, orientation = 'flat') {
  if (!canSpawnBlock(world, type)) {
    return { ok: false, message: '这种立体图形已经用完啦！' };
  }
  const spec = getSolidSpec(type, orientation);
  const clampedX = clampSpawnX(x, spec.w);

  // Find highest non-fallen block whose horizontal extent overlaps this spawn column
  let highestNear = TABLE_Y;
  for (const b of world.blocks) {
    if (b.fallen) continue;
    const overlap = Math.min(clampedX + spec.w / 2, b.x + b.w / 2) - Math.max(clampedX - spec.w / 2, b.x - b.w / 2);
    if (overlap > -8) {
      highestNear = Math.min(highestNear, b.y - b.h / 2);
    }
  }

  // Ensure sufficient vertical headroom so the new block NEVER spawns inside an existing block (P1-03)
  const idealDropY = highestNear - spec.h / 2 - 26;
  const minAllowedY = MIN_SPAWN_TOP_MARGIN + spec.h / 2;
  if (highestNear - spec.h - 4 < MIN_SPAWN_TOP_MARGIN) {
    return { ok: false, message: '这一列已经搭到最高处啦！换个位置放置，或者稳稳保持 3 秒过关吧！' };
  }
  const dropY = Math.max(minAllowedY, Math.min(idealDropY, TABLE_Y - spec.h / 2 - 48));

  const candidate = {
    id: world.nextId,
    type,
    orientation: SOLID_CATALOG[type].orientations[orientation] ? orientation : 'flat',
    x: clampedX,
    y: dropY,
    w: spec.w,
    h: spec.h,
    mass: spec.mass,
    flatBottom: spec.flatBottom,
    flatTop: spec.flatTop,
    rolls: spec.rolls,
    vx: 0,
    vy: 0,
    angle: 0,
    va: 0,
    resting: false,
    fallen: false,
    supportedByIds: [],
  };

  // Explicit AABB intersection guard against all active blocks (resting OR falling)
  for (const existing of world.blocks) {
    if (existing.fallen) continue;
    if (blocksOverlap(candidate, existing, 1)) {
      return { ok: false, message: '上方还有积木正在下落或空间不足，请稍等一秒再放！' };
    }
  }

  world.nextId += 1;
  world.inventory[type] -= 1;
  world.blocks.push(candidate);
  world.stableHoldSeconds = 0;
  return { ok: true, block: candidate };
}

export function undoLastBlock(world) {
  if (world.blocks.length === 0) return false;
  const removed = world.blocks.pop();
  world.inventory[removed.type] = (world.inventory[removed.type] || 0) + 1;
  for (const b of world.blocks) {
    if (!b.fallen) {
      b.resting = false;
      b.supportedByIds = [];
    }
  }
  world.stableHoldSeconds = 0;
  world.passed = false;
  return true;
}

function getHorizontalOverlap(a, b) {
  const left = Math.max(a.x - a.w / 2, b.x - b.w / 2);
  const right = Math.min(a.x + a.w / 2, b.x + b.w / 2);
  return { left, right, width: right - left };
}

function resolveStability(world) {
  const resting = world.blocks.filter((b) => b.resting && !b.fallen);
  if (resting.length === 0) return;

  const supportersOf = new Map();
  const childrenOf = new Map();
  for (const b of resting) {
    supportersOf.set(b.id, []);
    childrenOf.set(b.id, []);
  }

  for (const b of resting) {
    const bottom = b.y + b.h / 2;
    if (Math.abs(bottom - TABLE_Y) <= 2.5 && b.x + b.w / 2 > TABLE_LEFT && b.x - b.w / 2 < TABLE_RIGHT) {
      supportersOf.get(b.id).push('TABLE');
    }
    for (const other of resting) {
      if (other.id === b.id) continue;
      const otherTop = other.y - other.h / 2;
      if (Math.abs(bottom - otherTop) <= 3.0) {
        const ov = getHorizontalOverlap(b, other);
        if (ov.width > 2) {
          supportersOf.get(b.id).push(other.id);
          childrenOf.get(other.id).push(b.id);
        }
      }
    }
    b.supportedByIds = supportersOf.get(b.id);
  }

  const byId = new Map(resting.map((b) => [b.id, b]));

  // Top-down static equilibrium load sharing (fixes multi-support bridge double-counting, P1-05!)
  // Each block starts with its own mass at its own center x.
  const loadMass = new Map();
  const loadMoment = new Map();
  for (const b of resting) {
    loadMass.set(b.id, b.mass);
    loadMoment.set(b.id, b.mass * b.x);
  }

  function destabilizeWithDependents(rootId, dir, vxMag, vaMag) {
    const queue = [rootId];
    const visited = new Set([rootId]);
    while (queue.length > 0) {
      const id = queue.shift();
      const blk = byId.get(id);
      if (!blk || !blk.resting) continue;
      blk.resting = false;
      blk.vx = dir * vxMag;
      blk.vy = -20;
      blk.va = dir * vaMag;
      for (const cid of childrenOf.get(id) || []) {
        if (!visited.has(cid)) {
          visited.add(cid);
          queue.push(cid);
        }
      }
    }
  }

  // Process from top to bottom so upper loads flow accurately into lower supports
  const sortedTopDown = [...resting].sort((a, b) => a.y - b.y);

  for (const b of sortedTopDown) {
    if (!b.resting) continue;
    const supps = (supportersOf.get(b.id) || []).filter((sid) => sid === 'TABLE' || byId.get(sid)?.resting);
    if (supps.length === 0) {
      b.resting = false;
      continue;
    }

    // Rule 1: Resting directly on a curved top (sphere or lying cylinder) -> instant slip/topple!
    const curvedSupp = supps
      .filter((sid) => sid !== 'TABLE')
      .map((sid) => byId.get(sid))
      .find((sb) => sb && !sb.flatTop);

    if (curvedSupp) {
      const dir = b.x >= curvedSupp.x ? 1 : -1;
      destabilizeWithDependents(b.id, dir, 95 + Math.abs(b.x - curvedSupp.x) * 1.4, 2.6);
      world.lastEvent = {
        type: 'topple',
        message: '球体和横放的圆柱表面弯弯的，上面搭积木会滚倒哦！试试用平平的面当底座。',
      };
      world.stableHoldSeconds = 0;
      continue;
    }

    // Rule 2: Rolling block (sphere / lying cylinder) placed on top of another block -> rolls off if off-center!
    if (b.rolls && !supps.includes('TABLE')) {
      const suppBlock = byId.get(supps[0]);
      if (suppBlock) {
        const offset = b.x - suppBlock.x;
        if (Math.abs(offset) > 4) {
          const dir = offset >= 0 ? 1 : -1;
          destabilizeWithDependents(b.id, dir, 115, 3.8);
          world.lastEvent = {
            type: 'roll',
            message: `${SOLID_CATALOG[b.type].name}容易滚动！放在高处很容易滚下来哦。`,
          };
          world.stableHoldSeconds = 0;
          continue;
        }
      }
    }

    // Rule 3: Compute horizontal support span for block b & check its cumulative center of mass
    const blockContacts = [];
    let suppLeft = Infinity;
    let suppRight = -Infinity;
    for (const sid of supps) {
      if (sid === 'TABLE') {
        const l = Math.max(b.x - b.w / 2, TABLE_LEFT);
        const r = Math.min(b.x + b.w / 2, TABLE_RIGHT);
        if (r > l) {
          suppLeft = Math.min(suppLeft, l);
          suppRight = Math.max(suppRight, r);
        }
      } else {
        const sb = byId.get(sid);
        if (!sb) continue;
        const ov = getHorizontalOverlap(b, sb);
        if (ov.width > 0) {
          suppLeft = Math.min(suppLeft, ov.left);
          suppRight = Math.max(suppRight, ov.right);
          blockContacts.push({ id: sid, left: ov.left, right: ov.right, mid: (ov.left + ov.right) / 2 });
        }
      }
    }

    const totalMass = loadMass.get(b.id) || b.mass;
    const comX = totalMass > 0 ? (loadMoment.get(b.id) || b.mass * b.x) / totalMass : b.x;

    const margin = Math.min(4, (suppRight - suppLeft) * 0.15);
    const safeLeft = suppLeft + margin;
    const safeRight = suppRight - margin;

    if (comX < safeLeft || comX > safeRight) {
      const dir = comX < safeLeft ? -1 : 1;
      const overhang = dir < 0 ? safeLeft - comX : comX - safeRight;
      destabilizeWithDependents(
        b.id,
        dir,
        72 + Math.min(90, overhang * 2.2),
        2.2 + Math.min(2.5, overhang * 0.05),
      );
      world.lastEvent = {
        type: 'topple',
        message: '重心偏出底座啦，积木塔倒下咯！试着把上面一块对准中心放。',
      };
      world.stableHoldSeconds = 0;
      continue;
    }

    // Block b is in equilibrium -> propagate its vertical load downward to supporting blocks
    if (blockContacts.length === 1) {
      const target = blockContacts[0];
      loadMass.set(target.id, (loadMass.get(target.id) || 0) + totalMass);
      loadMoment.set(target.id, (loadMoment.get(target.id) || 0) + totalMass * comX);
    } else if (blockContacts.length >= 2) {
      // Static lever-law distribution across leftmost and rightmost contact supports
      blockContacts.sort((u, v) => u.mid - v.mid);
      const leftC = blockContacts[0];
      const rightC = blockContacts[blockContacts.length - 1];
      const span = rightC.mid - leftC.mid;
      const ratioR = span > 0.5 ? Math.max(0, Math.min(1, (comX - leftC.mid) / span)) : 0.5;
      const ratioL = 1 - ratioR;

      const massL = totalMass * ratioL;
      const massR = totalMass * ratioR;

      loadMass.set(leftC.id, (loadMass.get(leftC.id) || 0) + massL);
      loadMoment.set(leftC.id, (loadMoment.get(leftC.id) || 0) + massL * leftC.mid);

      loadMass.set(rightC.id, (loadMass.get(rightC.id) || 0) + massR);
      loadMoment.set(rightC.id, (loadMoment.get(rightC.id) || 0) + massR * rightC.mid);
    }
  }
}

// Trace connected tower blocks from every peak block reaching GOAL_HEIGHT down to TABLE (P1-04)
function computeConnectedTowerStats(activeResting) {
  if (activeResting.length === 0) {
    return { highestHeight: 0, peakTowerBlockCount: 0 };
  }

  const byId = new Map(activeResting.map((b) => [b.id, b]));
  let highestTop = TABLE_Y;
  for (const b of activeResting) {
    highestTop = Math.min(highestTop, b.y - b.h / 2);
  }
  const highestHeight = Math.max(0, Math.round(TABLE_Y - highestTop));

  // Find all blocks reaching the goal line (or the single tallest block if below goal)
  const qualifyingPeaks = activeResting.filter((b) => TABLE_Y - (b.y - b.h / 2) >= GOAL_HEIGHT);
  const seeds =
    qualifyingPeaks.length > 0
      ? qualifyingPeaks
      : [activeResting.reduce((best, cur) => (cur.y - cur.h / 2 < best.y - best.h / 2 ? cur : best))];

  let maxComponentSize = 0;
  for (const peak of seeds) {
    const visited = new Set();
    const stack = [peak.id];
    let touchesTable = false;

    while (stack.length > 0) {
      const id = stack.pop();
      if (visited.has(id)) continue;
      visited.add(id);
      const blk = byId.get(id);
      if (!blk) continue;
      for (const sid of blk.supportedByIds || []) {
        if (sid === 'TABLE') {
          touchesTable = true;
        } else if (byId.has(sid) && !visited.has(sid)) {
          stack.push(sid);
        }
      }
    }

    if (touchesTable) {
      maxComponentSize = Math.max(maxComponentSize, visited.size);
    }
  }

  return { highestHeight, peakTowerBlockCount: maxComponentSize };
}

export function stepTowerPhysics(world, dtRaw) {
  const dt = Math.min(0.033, Math.max(0.001, dtRaw));
  world.lastEvent = null;

  // Integrate non-resting blocks (sort bottom-to-top so lower falling blocks advance before upper ones)
  const movingBlocks = world.blocks.filter((b) => !b.resting).sort((a, b) => b.y - a.y);

  for (const b of movingBlocks) {
    const prevY = b.y;
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.va * dt;

    // Air / rolling damping
    b.vx *= Math.pow(0.92, dt * 60);
    b.va *= Math.pow(0.95, dt * 60);

    // Prevent penetration against lower blocks (both resting AND slower falling blocks, P1-03)
    const canLandFlat = Math.abs(b.angle) < 0.45 && Math.abs(b.vx) < 70;
    let landed = false;

    if (b.vy >= 0 && canLandFlat) {
      let bestTop = Infinity;
      let hitBlock = null;
      for (const other of world.blocks) {
        if (other.id === b.id || other.fallen) continue;
        const ov = getHorizontalOverlap(b, other);
        if (ov.width > 4) {
          const otherTop = other.y - other.h / 2;
          const prevBottom = prevY + b.h / 2;
          const currBottom = b.y + b.h / 2;
          if (prevBottom <= otherTop + 8 && currBottom >= otherTop && otherTop < bestTop) {
            bestTop = otherTop;
            hitBlock = other;
          }
        }
      }

      if (hitBlock) {
        b.y = bestTop - b.h / 2;
        if (hitBlock.resting) {
          b.vy = 0;
          b.vx = 0;
          b.angle = 0;
          b.va = 0;
          b.resting = true;
          landed = true;
          world.lastEvent = { type: 'land', message: '' };
        } else {
          // Match lower falling block's downward velocity instead of tunneling through it
          b.vy = Math.min(b.vy, hitBlock.vy);
        }
      }
    }

    // Check landing on the wooden table
    if (!landed && b.vy >= 0) {
      const onTableX = b.x + b.w * 0.35 > TABLE_LEFT && b.x - b.w * 0.35 < TABLE_RIGHT;
      if (onTableX && b.y + b.h / 2 >= TABLE_Y && prevY + b.h / 2 <= TABLE_Y + 14) {
        b.y = TABLE_Y - b.h / 2;
        b.vy = 0;

        if (b.rolls && Math.abs(b.vx) > 6) {
          b.angle += (b.vx * dt) / (b.h / 2);
          b.vx *= Math.pow(0.96, dt * 60);
        } else if (Math.abs(b.angle) < 0.45 && Math.abs(b.vx) < 60) {
          b.vx = 0;
          b.angle = 0;
          b.va = 0;
          b.resting = true;
          world.lastEvent = { type: 'land', message: '' };
        } else {
          b.vx *= 0.94;
          if (Math.abs(b.vx) < 12) {
            b.vx = 0;
            b.va = 0;
            b.fallen = true;
            b.resting = true;
          }
        }
      }
    }

    // Fell off screen completely
    if (b.y - b.h / 2 > WORLD_HEIGHT + 80 || b.x < -120 || b.x > WORLD_WIDTH + 120) {
      b.fallen = true;
      b.resting = true;
      b.vx = 0;
      b.vy = 0;
    }
  }

  // Evaluate structural stability across all resting blocks
  resolveStability(world);

  // Compute connected tower metrics (P1-04) & verify zero solid overlap (P1-03)
  const activeResting = world.blocks.filter(
    (b) => b.resting && !b.fallen && b.x >= TABLE_LEFT && b.x <= TABLE_RIGHT,
  );
  const anyMoving = world.blocks.some((b) => !b.resting && !b.fallen);
  const { highestHeight, peakTowerBlockCount } = computeConnectedTowerStats(activeResting);
  const overlapped = hasAnyBlockOverlap(activeResting);

  world.currentHeight = highestHeight;
  world.connectedTowerCount = peakTowerBlockCount;

  const meetsGoal =
    !anyMoving &&
    !overlapped &&
    peakTowerBlockCount >= MIN_BLOCKS_FOR_PASS &&
    world.currentHeight >= GOAL_HEIGHT;

  if (meetsGoal) {
    world.stableHoldSeconds = Math.min(HOLD_REQUIRED_SECONDS, world.stableHoldSeconds + dt);
    if (world.stableHoldSeconds >= HOLD_REQUIRED_SECONDS && !world.passed) {
      world.passed = true;
      world.lastEvent = {
        type: 'pass',
        message: '又高又稳！搭高建筑师闯关成功！',
      };
    }
  } else {
    world.stableHoldSeconds = 0;
  }

  return {
    currentHeight: world.currentHeight,
    meetsGoal,
    anyMoving,
    overlapped,
    stableHoldSeconds: world.stableHoldSeconds,
    passed: world.passed,
    activeCount: peakTowerBlockCount,
    totalRestingCount: activeResting.length,
    event: world.lastEvent,
  };
}
