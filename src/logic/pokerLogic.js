// Pure logic for Game 6: 揭秘扑克牌 (Mystery Playing Cards - Multi-limit Blackjack)
// Supports 4 target limits: 6点(入门), 10点(进阶), 15点(高手), 21点(王者).

export const POKER_LIMIT = 6; // Default poster baseline

export const POKER_LEVELS = {
  6: {
    limit: 6,
    label: '6点 · 入门',
    maxCard: 4,
    values: [1, 2, 3, 4],
    desc: '海报原版：牌面 1~4 点，和超过 6 淘汰',
  },
  10: {
    limit: 10,
    label: '10点 · 进阶',
    maxCard: 6,
    values: [1, 2, 3, 4, 5, 6],
    desc: '凑十进阶：牌面 1~6 点，和超过 10 淘汰',
  },
  15: {
    limit: 15,
    label: '15点 · 高手',
    maxCard: 9,
    values: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    desc: '进位加法：牌面 1~9 点，和超过 15 淘汰',
  },
  21: {
    limit: 21,
    label: '21点 · 王者',
    maxCard: 10,
    values: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    desc: '经典二十一点：牌面 1~10 点，和超过 21 淘汰',
  },
};

export const CARD_SUITS = [
  { symbol: '♠', color: 'blue' },
  { symbol: '♥', color: 'red' },
  { symbol: '♣', color: 'blue' },
  { symbol: '♦', color: 'red' },
];

const portraitPools = { boy: [1, 3, 4, 7], girl: [0, 2, 5, 6] };

export function drawTeamPortraits([blue, red], rng = Math.random) {
  if (!Object.hasOwn(portraitPools, blue) || !Object.hasOwn(portraitPools, red)) return null;
  const pick = pool => pool[Math.floor(rng() * pool.length)];
  const first = pick(portraitPools[blue]);
  return [first, pick(portraitPools[red].filter(index => index !== first))];
}

export function getPokerLevel(limit = 10) {
  return POKER_LEVELS[limit] || POKER_LEVELS[10];
}

export function createShuffledDeck(values = [1, 2, 3, 4], rng = Math.random) {
  const deck = [];
  let id = 1;
  for (const suit of CARD_SUITS) {
    for (const value of values) {
      deck.push({
        id: `c${id++}`,
        value,
        suit: suit.symbol,
        color: suit.color,
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function createPokerState(mode = 'ai', rng = Math.random, limit = POKER_LIMIT) {
  const level = getPokerLevel(limit);
  return {
    mode, // 'ai' | 'pvp'
    limit: level.limit,
    cardValues: [...level.values],
    maxCard: level.maxCard,
    deck: createShuffledDeck(level.values, rng),
    players: [
      {
        index: 0,
        name: mode === 'ai' ? '小挑战者（你）' : '蓝队小朋友',
        avatar: mode === 'ai' ? '👧' : '☺',
        cards: [],
        sum: 0,
        stood: false,
        busted: false,
      },
      {
        index: 1,
        name: mode === 'ai' ? '小智伙伴（AI）' : '红队小朋友',
        avatar: mode === 'ai' ? '🤖' : '☺',
        cards: [],
        sum: 0,
        stood: false,
        busted: false,
      },
    ],
    currentPlayer: 0,
    status: 'playing', // 'playing' | 'finished'
    winner: null, // null | 0 | 1 | 'draw'
    reason: '',
    lastDrawnCard: null,
  };
}

function finalizeShowdown(state) {
  state.status = 'finished';
  const [p0, p1] = state.players;
  if (p0.sum > p1.sum) {
    state.winner = 0;
    state.reason = `${p0.name}的牌面之和（${p0.sum}）大于${p1.name}（${p1.sum}），${p0.name}获胜！`;
  } else if (p1.sum > p0.sum) {
    state.winner = 1;
    state.reason = `${p1.name}的牌面之和（${p1.sum}）大于${p0.name}（${p0.sum}），${p1.name}获胜！`;
  } else {
    state.winner = 'draw';
    state.reason = `双方牌面之和都是 ${p0.sum}，打成平局啦！再来一局分胜负！`;
  }
}

function advanceTurn(state) {
  const [p0, p1] = state.players;
  if (p0.stood && p1.stood) {
    finalizeShowdown(state);
    return;
  }
  const other = 1 - state.currentPlayer;
  if (!state.players[other].stood) {
    state.currentPlayer = other;
  }
}

export function drawPokerCard(state) {
  if (state.status !== 'playing') {
    return { ok: false, message: '本局已结束，点击「再来一局」重新开始！' };
  }
  const player = state.players[state.currentPlayer];
  if (player.stood || player.busted) {
    return { ok: false, message: `${player.name}已经停牌，不能再摸牌了。` };
  }
  if (state.deck.length === 0) {
    state.players[0].stood = true;
    state.players[1].stood = true;
    finalizeShowdown(state);
    return { ok: true, finished: true, message: state.reason };
  }

  const card = state.deck.pop();
  player.cards.push(card);
  player.sum += card.value;
  state.lastDrawnCard = { playerIndex: player.index, card };

  if (player.sum > state.limit) {
    player.busted = true;
    state.status = 'finished';
    state.winner = 1 - player.index;
    const winnerName = state.players[state.winner].name;
    state.reason = `${player.name}摸到了 ${card.value}，牌面之和为 ${player.sum}（超过 ${state.limit} 点淘汰），${winnerName}获胜！`;
    return {
      ok: true,
      card,
      busted: true,
      finished: true,
      message: state.reason,
    };
  }

  // Do NOT auto-stand human players so kids practice mental math & decide for themselves!
  advanceTurn(state);

  return {
    ok: true,
    card,
    busted: false,
    finished: state.status === 'finished',
    message: `${player.name}摸到了 ${card.value}。`,
  };
}

export function standPokerTurn(state) {
  if (state.status !== 'playing') {
    return { ok: false, message: '本局已经结束啦！' };
  }
  const player = state.players[state.currentPlayer];
  if (player.cards.length === 0) {
    return { ok: false, message: `${player.name}至少要先摸 1 张牌才能停牌哦！` };
  }
  player.stood = true;
  advanceTurn(state);

  const msg =
    state.status === 'finished'
      ? state.reason
      : `${player.name}选择见好就收（停牌），轮到${state.players[state.currentPlayer].name}！`;

  return {
    ok: true,
    finished: state.status === 'finished',
    message: msg,
  };
}

// Adaptive probability-based AI that scales cleanly across 6 / 10 / 15 / 21 point limits
export function chooseAiPokerAction(state) {
  if (state.status !== 'playing' || state.currentPlayer !== 1) return null;
  const ai = state.players[1];
  const human = state.players[0];

  if (ai.cards.length === 0) return 'draw';
  if (ai.sum >= state.limit) return 'stand';

  const room = state.limit - ai.sum;
  const safeCount = state.cardValues.filter((v) => v <= room).length;
  const safeRatio = safeCount / state.cardValues.length;

  if (human.stood) {
    if (ai.sum > human.sum) return 'stand';
    if (ai.sum < human.sum) return 'draw';
    // Tied with stood human: draw if safe probability >= 55%
    return safeRatio >= 0.55 ? 'draw' : 'stand';
  }

  // Human is still playing
  if (safeRatio >= 0.6) return 'draw';
  if (human.sum > ai.sum && safeRatio >= 0.45) return 'draw';
  return 'stand';
}
