export const STORAGE_KEY = 'math_carnival_progress_v1';

export const transferSourceKey = 'playlearn_transfer_source_v1';

function createDefaultState() {
  return {
    stamps: {}, // { [gameId]: { passedAt, bestNote, lastNote, bestScore, count } }
    settings: {
      sound: true,
      voice: false,
    },
  };
}

export function sanitizeStampRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const passedAt = typeof raw.passedAt === 'number' && Number.isFinite(raw.passedAt) ? raw.passedAt : Date.now();
  const bestNote = typeof raw.bestNote === 'string' && raw.bestNote.trim() ? raw.bestNote.slice(0, 60) : '已过关';
  const lastNote = typeof raw.lastNote === 'string' && raw.lastNote.trim() ? raw.lastNote.slice(0, 60) : bestNote;
  const bestScore = typeof raw.bestScore === 'number' && Number.isFinite(raw.bestScore) ? raw.bestScore : null;
  const count = typeof raw.count === 'number' && Number.isInteger(raw.count) && raw.count > 0 ? raw.count : 1;
  const stamp = { passedAt, bestNote, lastNote, bestScore, count };
  if (raw.importedCounts) {
    const entries = Object.entries(raw.importedCounts).filter(([id, n]) =>
      /^[a-f0-9]{32}$/.test(id) && Number.isSafeInteger(n) && n > 0);
    if (entries.length) stamp.importedCounts = Object.fromEntries(entries);
  }
  return stamp;
}

export function readStoredProgress() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createDefaultState();
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const stamps = {};
    if (parsed && typeof parsed.stamps === 'object' && parsed.stamps) {
      for (const [gameId, rec] of Object.entries(parsed.stamps)) {
        const clean = sanitizeStampRecord(rec);
        if (clean && !Object.hasOwn(Object.prototype, gameId)) stamps[gameId] = clean;
      }
    }
    return {
      stamps,
      settings: {
        sound: parsed?.settings?.sound !== undefined ? Boolean(parsed.settings.sound) : true,
        voice: parsed?.settings?.voice !== undefined ? Boolean(parsed.settings.voice) : false,
      },
    };
  } catch {
    return createDefaultState();
  }
}

// Authoritative in-memory session state (survives localStorage write errors!)
let memoryState = readStoredProgress();
let persistedOk = true;

function refreshBeforeWrite() {
  if (!persistedOk || typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(STORAGE_KEY) !== null) memoryState = readStoredProgress();
  } catch { /* Keep this session's state when storage is unavailable. */ }
}

function persistToStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      persistedOk = false;
      return false;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
    persistedOk = true;
    return true;
  } catch {
    persistedOk = false;
    return false;
  }
}

export const progressStore = {
  isPersisted() {
    return persistedOk;
  },
  load() {
    return structuredClone(memoryState);
  },
  getStamps() {
    return structuredClone(memoryState.stamps);
  },
  hasStamp(gameId) {
    return Boolean(memoryState.stamps[gameId]);
  },
  // `score` is a comparable numeric quality metric where HIGHER is better (e.g., tower height, or -elapsedMs, or -mistakes)
  recordPass(gameId, bestNote = '已过关', score = null) {
    refreshBeforeWrite();
    const prev = memoryState.stamps[gameId];
    const hasNewScore = typeof score === 'number' && Number.isFinite(score);
    const hasPrevScore = prev && typeof prev.bestScore === 'number' && Number.isFinite(prev.bestScore);

    let chosenBestNote = bestNote || prev?.bestNote || '已过关';
    let chosenBestScore = hasNewScore ? score : prev?.bestScore ?? null;

    if (prev) {
      if (hasNewScore && hasPrevScore) {
        if (score >= prev.bestScore) {
          chosenBestNote = bestNote || prev.bestNote;
          chosenBestScore = score;
        } else {
          chosenBestNote = prev.bestNote;
          chosenBestScore = prev.bestScore;
        }
      } else if (hasPrevScore && !hasNewScore) {
        chosenBestNote = prev.bestNote;
        chosenBestScore = prev.bestScore;
      }
    }

    memoryState.stamps[gameId] = {
      ...(prev?.importedCounts && { importedCounts: prev.importedCounts }),
      passedAt: Date.now(),
      bestNote: chosenBestNote,
      lastNote: bestNote || '已过关',
      bestScore: chosenBestScore,
      count: (prev?.count || 0) + 1,
    };

    const persisted = persistToStorage();
    return { stamps: structuredClone(memoryState.stamps), persisted };
  },
  resetAllStamps() {
    refreshBeforeWrite();
    memoryState.stamps = {};
    if (persistToStorage()) {
      try { window.localStorage.removeItem(transferSourceKey); } catch { /* Stamps were cleared. */ }
    }
  },
  getSettings() {
    return { ...memoryState.settings };
  },
  updateSettings(partial) {
    refreshBeforeWrite();
    memoryState.settings = { ...memoryState.settings, ...partial };
    persistToStorage();
    return { ...memoryState.settings };
  },
  // Used by unit tests to re-hydrate cleanly
  _reloadForTest() {
    memoryState = readStoredProgress();
    persistedOk = true;
  },
};
