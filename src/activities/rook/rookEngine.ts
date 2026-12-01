import {
  ROOK_COLORS,
  RookCard,
  RookColor,
  createRookDeck,
  rookCardPoints,
  rookCardStrength,
  shuffleCards,
} from '../../engine/cards';

export type SeatIndex = 0 | 1 | 2 | 3; // 0=South(You), 1=West, 2=North(Partner), 3=East
export type RookTeam = 'us' | 'them';

export const SEAT_NAMES: Record<SeatIndex, string> = {
  0: 'You',
  1: 'West',
  2: 'Partner',
  3: 'East',
};

export function seatTeam(seat: SeatIndex): RookTeam {
  return seat === 0 || seat === 2 ? 'us' : 'them';
}

export type RookPhase = 'bidding' | 'nest-discard' | 'playing' | 'trick-pause' | 'hand-over' | 'match-over';

export interface TrickPlay {
  seat: SeatIndex;
  card: RookCard;
}

export interface RookHandResult {
  bidTeam: RookTeam;
  bidAmount: number;
  usCaptured: number;
  themCaptured: number;
  nestPoints: number;
  lastTrickWinnerTeam: RookTeam;
  madeBid: boolean;
  usDelta: number;
  themDelta: number;
}

export interface RookState {
  targetScore: number;
  handNumber: number;
  dealer: SeatIndex;
  phase: RookPhase;
  hands: [RookCard[], RookCard[], RookCard[], RookCard[]];
  nest: RookCard[];
  // Bidding
  turnSeat: SeatIndex;
  highBid: number;
  highBidder: SeatIndex | null;
  passed: [boolean, boolean, boolean, boolean];
  // Playing
  trump: RookColor | null;
  trickNumber: number; // 1..10
  currentTrick: TrickPlay[];
  lastTrickWinner: SeatIndex | null;
  usTrickPoints: number;
  themTrickPoints: number;
  // Match totals
  usScore: number;
  themScore: number;
  lastHandResult: RookHandResult | null;
  statusMessage: string;
}

const SUIT_SORT_ORDER: Record<RookColor | 'rook', number> = {
  red: 0,
  green: 1,
  yellow: 2,
  black: 3,
  rook: 4,
};

export function sortRookHand(hand: RookCard[], trump: RookColor | null = null): RookCard[] {
  return [...hand].sort((a, b) => {
    const aTrump = trump && (a.suit === trump || a.suit === 'rook') ? 1 : 0;
    const bTrump = trump && (b.suit === trump || b.suit === 'rook') ? 1 : 0;
    if (aTrump !== bTrump) return bTrump - aTrump;
    if (a.suit !== b.suit) return SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
    return rookCardStrength(b) - rookCardStrength(a);
  });
}

export function effectiveRookSuit(card: RookCard, trump: RookColor): RookColor {
  return card.suit === 'rook' ? trump : card.suit;
}

export function getLegalRookMoves(
  hand: RookCard[],
  currentTrick: TrickPlay[],
  trump: RookColor,
): RookCard[] {
  if (currentTrick.length === 0) return hand;
  const ledSuit = effectiveRookSuit(currentTrick[0].card, trump);
  const matching = hand.filter((c) => effectiveRookSuit(c, trump) === ledSuit);
  return matching.length > 0 ? matching : hand;
}

export function resolveRookTrick(trick: TrickPlay[], trump: RookColor): {
  winner: SeatIndex;
  points: number;
} {
  const ledSuit = effectiveRookSuit(trick[0].card, trump);
  let best = trick[0];
  let bestIsTrump = effectiveRookSuit(best.card, trump) === trump;

  for (let i = 1; i < trick.length; i++) {
    const play = trick[i];
    const suit = effectiveRookSuit(play.card, trump);
    const isTrump = suit === trump;

    if (isTrump && !bestIsTrump) {
      best = play;
      bestIsTrump = true;
    } else if (isTrump && bestIsTrump) {
      if (rookCardStrength(play.card) > rookCardStrength(best.card)) {
        best = play;
      }
    } else if (!bestIsTrump && suit === ledSuit) {
      if (rookCardStrength(play.card) > rookCardStrength(best.card)) {
        best = play;
      }
    }
  }

  const points = trick.reduce((sum, p) => sum + rookCardPoints(p.card), 0);
  return { winner: best.seat, points };
}

export function createRookMatch(targetScore = 300, rng: () => number = Math.random): RookState {
  return dealRookHand(
    {
      targetScore,
      handNumber: 0,
      dealer: 3,
      phase: 'bidding',
      hands: [[], [], [], []],
      nest: [],
      turnSeat: 0,
      highBid: 0,
      highBidder: null,
      passed: [false, false, false, false],
      trump: null,
      trickNumber: 1,
      currentTrick: [],
      lastTrickWinner: null,
      usTrickPoints: 0,
      themTrickPoints: 0,
      usScore: 0,
      themScore: 0,
      lastHandResult: null,
      statusMessage: '',
    },
    rng,
  );
}

export function dealRookHand(prev: RookState, rng: () => number = Math.random): RookState {
  const deck = shuffleCards(createRookDeck(), rng);
  const hands: [RookCard[], RookCard[], RookCard[], RookCard[]] = [
    sortRookHand(deck.slice(0, 10)),
    sortRookHand(deck.slice(10, 20)),
    sortRookHand(deck.slice(20, 30)),
    sortRookHand(deck.slice(30, 40)),
  ];
  const nest = deck.slice(40, 45);
  const nextDealer = ((prev.dealer + 1) % 4) as SeatIndex;
  const firstBidder = ((nextDealer + 1) % 4) as SeatIndex;

  return {
    ...prev,
    handNumber: prev.handNumber + 1,
    dealer: nextDealer,
    phase: 'bidding',
    hands,
    nest,
    turnSeat: firstBidder,
    highBid: 0,
    highBidder: null,
    passed: [false, false, false, false],
    trump: null,
    trickNumber: 1,
    currentTrick: [],
    lastTrickWinner: null,
    usTrickPoints: 0,
    themTrickPoints: 0,
    lastHandResult: null,
    statusMessage: `Hand ${prev.handNumber + 1} dealt! Bidding starts with ${SEAT_NAMES[firstBidder]}.`,
  };
}

function nextActiveBidder(passed: [boolean, boolean, boolean, boolean], after: SeatIndex): SeatIndex {
  for (let step = 1; step <= 4; step++) {
    const candidate = ((after + step) % 4) as SeatIndex;
    if (!passed[candidate]) return candidate;
  }
  return after;
}

function evaluateAiMaxBid(hand: RookCard[]): number {
  let bestSuitScore = 0;
  for (const color of ROOK_COLORS) {
    const inSuit = hand.filter((c) => c.suit === color || c.suit === 'rook');
    let score = inSuit.length * 14;
    for (const c of inSuit) {
      if (c.suit === 'rook') score += 28;
      else if (c.value === 1) score += 20;
      else if (c.value === 14) score += 14;
      else if (c.value === 13) score += 8;
    }
    if (score > bestSuitScore) bestSuitScore = score;
  }
  // Also count off-suit Aces (1s)
  const offOnes = hand.filter((c) => c.value === 1).length;
  const raw = 65 + Math.round(bestSuitScore * 0.65) + offOnes * 8;
  // Round down to nearest 5, clamp 95..155
  return Math.max(95, Math.min(155, Math.floor(raw / 5) * 5));
}

export function submitRookBid(state: RookState, amount: number | 'pass'): RookState {
  if (state.phase !== 'bidding') return state;
  const seat = state.turnSeat;
  const passed: [boolean, boolean, boolean, boolean] = [...state.passed];
  let highBid = state.highBid;
  let highBidder = state.highBidder;
  let msg = '';

  if (amount === 'pass') {
    passed[seat] = true;
    msg = `${SEAT_NAMES[seat]} passed.`;
  } else {
    const minValid = highBid === 0 ? 100 : highBid + 5;
    if (amount < minValid || amount > 180 || amount % 5 !== 0) return state;
    highBid = amount;
    highBidder = seat;
    msg = `${SEAT_NAMES[seat]} bid ${amount}!`;
  }

  const remainingBidders = ([0, 1, 2, 3] as SeatIndex[]).filter((s) => !passed[s]);

  // If everyone passed with no bid, dealer takes the bid at 100
  if (remainingBidders.length === 0) {
    highBidder = state.dealer;
    highBid = 100;
  }

  // Bidding finishes when 1 active bidder remains (and a bid exists, or forced on last bidder)
  if (remainingBidders.length <= 1 && (highBidder !== null || remainingBidders.length === 1)) {
    const winner = highBidder ?? remainingBidders[0];
    const finalBid = highBid === 0 ? 100 : highBid;
    const hands: [RookCard[], RookCard[], RookCard[], RookCard[]] = [
      [...state.hands[0]],
      [...state.hands[1]],
      [...state.hands[2]],
      [...state.hands[3]],
    ];
    hands[winner] = sortRookHand([...hands[winner], ...state.nest]);

    const nextState: RookState = {
      ...state,
      hands,
      nest: [],
      passed,
      highBid: finalBid,
      highBidder: winner,
      turnSeat: winner,
      phase: 'nest-discard',
      statusMessage: `${SEAT_NAMES[winner]} won the bid (${finalBid}) and picked up the Nest!`,
    };

    // If AI won the bid, auto-discard 5 cards & declare trump
    if (winner !== 0) {
      return runAiNestSelection(nextState);
    }
    return nextState;
  }

  const nextSeat = nextActiveBidder(passed, seat);
  return {
    ...state,
    passed,
    highBid,
    highBidder,
    turnSeat: nextSeat,
    statusMessage: `${msg} ${SEAT_NAMES[nextSeat]}’s turn to bid.`,
  };
}

export function runAiBidStep(state: RookState): RookState {
  if (state.phase !== 'bidding' || state.turnSeat === 0) return state;
  const maxBid = evaluateAiMaxBid(state.hands[state.turnSeat]);
  const nextMin = state.highBid === 0 ? 100 : state.highBid + 5;
  // Don't unnecessarily outbid partner unless holding a monster hand
  const partnerIsHigh =
    state.highBidder !== null && seatTeam(state.highBidder) === seatTeam(state.turnSeat);
  if (partnerIsHigh && maxBid < state.highBid + 20) {
    return submitRookBid(state, 'pass');
  }
  if (nextMin <= maxBid) {
    return submitRookBid(state, nextMin);
  }
  return submitRookBid(state, 'pass');
}

export function confirmNestAndTrump(
  state: RookState,
  discardIds: string[],
  trump: RookColor,
): RookState {
  if (state.phase !== 'nest-discard' || state.highBidder === null) return state;
  if (discardIds.length !== 5) return state;

  const winner = state.highBidder;
  const winnerHand = state.hands[winner];
  const discardSet = new Set(discardIds);
  const nest = winnerHand.filter((c) => discardSet.has(c.id));
  const kept = winnerHand.filter((c) => !discardSet.has(c.id));
  if (nest.length !== 5 || kept.length !== 10) return state;

  const hands: [RookCard[], RookCard[], RookCard[], RookCard[]] = [
    sortRookHand(winner === 0 ? kept : state.hands[0], trump),
    sortRookHand(winner === 1 ? kept : state.hands[1], trump),
    sortRookHand(winner === 2 ? kept : state.hands[2], trump),
    sortRookHand(winner === 3 ? kept : state.hands[3], trump),
  ];

  return {
    ...state,
    hands,
    nest,
    trump,
    phase: 'playing',
    turnSeat: winner,
    trickNumber: 1,
    currentTrick: [],
    statusMessage: `Trump is ${trump.toUpperCase()}! ${SEAT_NAMES[winner]} leads Trick 1.`,
  };
}

function runAiNestSelection(state: RookState): RookState {
  const seat = state.highBidder!;
  const hand = state.hands[seat];

  // Pick strongest/longest suit as Trump
  let bestSuit: RookColor = 'red';
  let bestScore = -1;
  for (const color of ROOK_COLORS) {
    const suited = hand.filter((c) => c.suit === color);
    const sc =
      suited.length * 15 +
      suited.reduce((s, c) => s + (c.value === 1 ? 15 : c.value >= 12 ? 8 : 2), 0);
    if (sc > bestScore) {
      bestScore = sc;
      bestSuit = color;
    }
  }

  // Keep trump + Rook Bird + high 1s/14s; discard 5 lowest non-trump cards
  const scoredForDiscard = hand.map((c) => {
    const isTrump = c.suit === bestSuit || c.suit === 'rook';
    const keepValue =
      (isTrump ? 100 : 0) +
      rookCardStrength(c) * 2 +
      (c.value === 1 ? 25 : 0) -
      (rookCardPoints(c) > 0 && c.value <= 10 && !isTrump ? 4 : 0);
    return { card: c, keepValue };
  });
  scoredForDiscard.sort((a, b) => a.keepValue - b.keepValue);
  const discardIds = scoredForDiscard.slice(0, 5).map((x) => x.card.id);

  return confirmNestAndTrump(state, discardIds, bestSuit);
}

export function playRookCard(state: RookState, cardId: string): RookState {
  if (state.phase !== 'playing' || !state.trump) return state;
  const seat = state.turnSeat;
  const hand = state.hands[seat];
  const legal = getLegalRookMoves(hand, state.currentTrick, state.trump);
  const chosen = legal.find((c) => c.id === cardId);
  if (!chosen) return state;

  const hands: [RookCard[], RookCard[], RookCard[], RookCard[]] = [
    [...state.hands[0]],
    [...state.hands[1]],
    [...state.hands[2]],
    [...state.hands[3]],
  ];
  hands[seat] = hand.filter((c) => c.id !== cardId);

  const currentTrick: TrickPlay[] = [...state.currentTrick, { seat, card: chosen }];

  if (currentTrick.length < 4) {
    const nextSeat = ((seat + 1) % 4) as SeatIndex;
    return {
      ...state,
      hands,
      currentTrick,
      turnSeat: nextSeat,
      statusMessage: `${SEAT_NAMES[seat]} played ${chosen.suit === 'rook' ? 'Rook Bird' : `${chosen.suit.toUpperCase()} ${chosen.value}`}.`,
    };
  }

  // Trick complete -> pause briefly so players can see all 4 cards before clearing
  const { winner, points } = resolveRookTrick(currentTrick, state.trump);
  return {
    ...state,
    hands,
    currentTrick,
    lastTrickWinner: winner,
    phase: 'trick-pause',
    statusMessage: `${SEAT_NAMES[winner]} wins Trick ${state.trickNumber}${points > 0 ? ` (+${points} pts!)` : ''}`,
  };
}

export function collectCompletedTrick(state: RookState): RookState {
  if (state.phase !== 'trick-pause' || !state.trump || state.lastTrickWinner === null) return state;
  const { winner, points } = resolveRookTrick(state.currentTrick, state.trump);
  const winTeam = seatTeam(winner);

  let usTrickPoints = state.usTrickPoints + (winTeam === 'us' ? points : 0);
  let themTrickPoints = state.themTrickPoints + (winTeam === 'them' ? points : 0);

  if (state.trickNumber >= 10) {
    // Award Nest points to winner of Trick 10
    const nestPoints = state.nest.reduce((s, c) => s + rookCardPoints(c), 0);
    if (winTeam === 'us') usTrickPoints += nestPoints;
    else themTrickPoints += nestPoints;

    const bidTeam = seatTeam(state.highBidder ?? 0);
    const bidAmount = state.highBid;
    const bidCaptured = bidTeam === 'us' ? usTrickPoints : themTrickPoints;
    const madeBid = bidCaptured >= bidAmount;

    const usDelta =
      bidTeam === 'us' ? (madeBid ? usTrickPoints : -bidAmount) : usTrickPoints;
    const themDelta =
      bidTeam === 'them' ? (madeBid ? themTrickPoints : -bidAmount) : themTrickPoints;

    const usScore = state.usScore + usDelta;
    const themScore = state.themScore + themDelta;
    const matchEnded =
      state.targetScore <= 0 ||
      usScore >= state.targetScore ||
      themScore >= state.targetScore;

    const lastHandResult: RookHandResult = {
      bidTeam,
      bidAmount,
      usCaptured: usTrickPoints,
      themCaptured: themTrickPoints,
      nestPoints,
      lastTrickWinnerTeam: winTeam,
      madeBid,
      usDelta,
      themDelta,
    };

    return {
      ...state,
      currentTrick: [],
      usTrickPoints,
      themTrickPoints,
      usScore,
      themScore,
      lastHandResult,
      phase: matchEnded ? 'match-over' : 'hand-over',
      statusMessage: madeBid
        ? `${bidTeam === 'us' ? 'Your team' : 'Opponents'} made the ${bidAmount} bid!`
        : `${bidTeam === 'us' ? 'Your team was' : 'Opponents were'} SET on ${bidAmount}!`,
    };
  }

  return {
    ...state,
    currentTrick: [],
    usTrickPoints,
    themTrickPoints,
    trickNumber: state.trickNumber + 1,
    turnSeat: winner,
    phase: 'playing',
    statusMessage: `Trick ${state.trickNumber + 1} — ${SEAT_NAMES[winner]} leads.`,
  };
}

export function runAiPlayStep(state: RookState): RookState {
  if (state.phase !== 'playing' || !state.trump || state.turnSeat === 0) return state;
  const seat = state.turnSeat;
  const legal = getLegalRookMoves(state.hands[seat], state.currentTrick, state.trump);
  if (legal.length === 0) return state;

  const myTeam = seatTeam(seat);
  let pick = legal[0];

  if (state.currentTrick.length === 0) {
    // Lead highest non-trump 1/14, or strong trump if holding many trumps
    const sorted = [...legal].sort((a, b) => rookCardStrength(b) - rookCardStrength(a));
    pick = sorted[0];
  } else {
    const currentWin = resolveRookTrick(state.currentTrick, state.trump);
    const partnerWinning = seatTeam(currentWin.winner) === myTeam;

    if (partnerWinning) {
      // Throw points if safe (last seat) or play lowest non-point card
      if (state.currentTrick.length === 3) {
        const pointCards = legal
          .filter((c) => rookCardPoints(c) > 0 && c.suit !== state.trump && c.suit !== 'rook')
          .sort((a, b) => rookCardPoints(b) - rookCardPoints(a));
        if (pointCards.length > 0) pick = pointCards[0];
        else pick = [...legal].sort((a, b) => rookCardStrength(a) - rookCardStrength(b))[0];
      } else {
        pick = [...legal].sort((a, b) => rookCardStrength(a) - rookCardStrength(b))[0];
      }
    } else {
      // Try to beat the current winning card with the cheapest winning card
      const winningPlays = legal.filter((c) => {
        const sim = resolveRookTrick([...state.currentTrick, { seat, card: c }], state.trump!);
        return sim.winner === seat;
      });
      if (winningPlays.length > 0) {
        winningPlays.sort((a, b) => rookCardStrength(a) - rookCardStrength(b));
        pick = winningPlays[0];
      } else {
        // Can't win: dump lowest non-point card
        const sortedDump = [...legal].sort(
          (a, b) => rookCardPoints(a) - rookCardPoints(b) || rookCardStrength(a) - rookCardStrength(b),
        );
        pick = sortedDump[0];
      }
    }
  }

  return playRookCard(state, pick.id);
}
