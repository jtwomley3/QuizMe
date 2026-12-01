import { PlayNineCard, createPlayNineDeck, shuffleCards } from '../../engine/cards';

export interface PlayNinePlayer {
  id: string;
  name: string;
  isAI: boolean;
  cards: PlayNineCard[]; // 8 cards: 0..3 top row, 4..7 bottom row
  holeScores: number[];
  totalScore: number;
}

export type PlayNineTurnStep =
  | 'flip-initial'
  | 'choose-draw'
  | 'resolve-drawn'
  | 'must-flip'
  | 'hole-over'
  | 'match-over';

export interface PlayNineState {
  holeNumber: number;
  totalHoles: number;
  players: PlayNinePlayer[];
  currentPlayerIdx: number;
  drawPile: PlayNineCard[];
  discardPile: PlayNineCard[];
  heldCard: PlayNineCard | null;
  heldFromDiscard: boolean;
  step: PlayNineTurnStep;
  /** True when player discarded a drawn card with only 1 face-down card left (may skip flipping). */
  canSkipFlip: boolean;
  initialFlipsLeft: number;
  finalTurnTriggerIdx: number | null;
  lastAction: string;
}

export interface PlayNineScoreBreakdown {
  columnScores: number[];
  matchedColumns: boolean[];
  bonus: number;
  total: number;
}

/**
 * Official Play Nine hand scoring (all 8 cards evaluated):
 * - Matching vertical column (top == bottom): 0 pts (except two -5s = -10 pts!)
 * - Bonus for multiple matching non-(-5) columns of the same value:
 *   2 columns (4 of a kind) = -10, 3 columns (6 of a kind) = -15, 4 columns (8 of a kind) = -20
 */
export function scorePlayNineHand(cards: PlayNineCard[], onlyFaceUp = false): PlayNineScoreBreakdown {
  const columnScores: number[] = [];
  const matchedColumns: boolean[] = [];
  const matchValueCounts: Record<number, number> = {};

  for (let col = 0; col < 4; col++) {
    const top = cards[col];
    const bot = cards[col + 4];
    const topVisible = !onlyFaceUp || top.faceUp;
    const botVisible = !onlyFaceUp || bot.faceUp;

    if (topVisible && botVisible && top.value === bot.value) {
      matchedColumns.push(true);
      if (top.value === -5) {
        columnScores.push(-10);
      } else {
        columnScores.push(0);
        matchValueCounts[top.value] = (matchValueCounts[top.value] ?? 0) + 1;
      }
    } else {
      matchedColumns.push(false);
      const sum = (topVisible ? top.value : 0) + (botVisible ? bot.value : 0);
      columnScores.push(sum);
    }
  }

  let bonus = 0;
  for (const count of Object.values(matchValueCounts)) {
    if (count === 2) bonus -= 10;
    else if (count === 3) bonus -= 15;
    else if (count >= 4) bonus -= 20;
  }

  const total = columnScores.reduce((a, b) => a + b, 0) + bonus;
  return { columnScores, matchedColumns, bonus, total };
}

function clonePlayers(players: PlayNinePlayer[]): PlayNinePlayer[] {
  return players.map((p) => ({
    ...p,
    cards: p.cards.map((c) => ({ ...c })),
    holeScores: [...p.holeScores],
  }));
}

function ensureDrawPile(drawPile: PlayNineCard[], discardPile: PlayNineCard[], rng: () => number): {
  drawPile: PlayNineCard[];
  discardPile: PlayNineCard[];
} {
  if (drawPile.length > 0) return { drawPile, discardPile };
  if (discardPile.length <= 1) return { drawPile, discardPile };
  const top = discardPile[discardPile.length - 1];
  const rest = discardPile.slice(0, -1).map((c) => ({ ...c, faceUp: false }));
  return {
    drawPile: shuffleCards(rest, rng),
    discardPile: [top],
  };
}

export function createPlayNineMatch(
  playerSpecs: { name: string; isAI: boolean }[],
  totalHoles: number,
  rng: () => number = Math.random,
): PlayNineState {
  const players: PlayNinePlayer[] = playerSpecs.map((spec, idx) => ({
    id: `p_${idx}`,
    name: spec.name,
    isAI: spec.isAI,
    cards: [],
    holeScores: [],
    totalScore: 0,
  }));

  return dealPlayNineHole(
    {
      holeNumber: 0,
      totalHoles,
      players,
      currentPlayerIdx: 0,
      drawPile: [],
      discardPile: [],
      heldCard: null,
      heldFromDiscard: false,
      step: 'flip-initial',
      canSkipFlip: false,
      initialFlipsLeft: 2,
      finalTurnTriggerIdx: null,
      lastAction: 'Flip 2 cards to start Hole 1!',
    },
    rng,
  );
}

export function dealPlayNineHole(prev: PlayNineState, rng: () => number = Math.random): PlayNineState {
  const deck = shuffleCards(createPlayNineDeck(), rng);
  let cursor = 0;

  const players = clonePlayers(prev.players).map((p) => {
    const hand = deck.slice(cursor, cursor + 8).map((c) => ({ ...c, faceUp: false }));
    cursor += 8;
    // AI players automatically flip 2 starting cards
    if (p.isAI) {
      hand[0].faceUp = true;
      hand[5].faceUp = true;
    }
    return { ...p, cards: hand };
  });

  const firstDiscard = { ...deck[cursor++], faceUp: true };
  const drawPile = deck.slice(cursor);
  const nextHole = prev.holeNumber + 1;

  const firstHumanNeedingFlip = players.findIndex((p) => !p.isAI);
  const needsInitialFlip = firstHumanNeedingFlip >= 0;

  return {
    holeNumber: nextHole,
    totalHoles: prev.totalHoles,
    players,
    currentPlayerIdx: needsInitialFlip ? firstHumanNeedingFlip : 0,
    drawPile,
    discardPile: [firstDiscard],
    heldCard: null,
    heldFromDiscard: false,
    step: needsInitialFlip ? 'flip-initial' : 'choose-draw',
    canSkipFlip: false,
    initialFlipsLeft: needsInitialFlip ? 2 : 0,
    finalTurnTriggerIdx: null,
    lastAction: needsInitialFlip
      ? `Hole ${nextHole}: ${players[firstHumanNeedingFlip].name}, flip 2 cards face-up!`
      : `Hole ${nextHole} begins!`,
  };
}

export function flipInitialCard(state: PlayNineState, cardIndex: number): PlayNineState {
  if (state.step !== 'flip-initial') return state;
  const players = clonePlayers(state.players);
  const player = players[state.currentPlayerIdx];
  if (!player || cardIndex < 0 || cardIndex >= 8 || player.cards[cardIndex].faceUp) return state;

  player.cards[cardIndex].faceUp = true;
  const remaining = state.initialFlipsLeft - 1;

  if (remaining > 0) {
    return {
      ...state,
      players,
      initialFlipsLeft: remaining,
      lastAction: `${player.name}: flip 1 more card!`,
    };
  }

  // Check if another human player still needs initial 2 flips
  const nextHuman = players.findIndex(
    (p, idx) => idx > state.currentPlayerIdx && !p.isAI && p.cards.filter((c) => c.faceUp).length < 2,
  );
  if (nextHuman >= 0) {
    return {
      ...state,
      players,
      currentPlayerIdx: nextHuman,
      initialFlipsLeft: 2,
      lastAction: `${players[nextHuman].name}, flip 2 cards face-up!`,
    };
  }

  return {
    ...state,
    players,
    currentPlayerIdx: 0,
    step: 'choose-draw',
    canSkipFlip: false,
    initialFlipsLeft: 0,
    lastAction: `${players[0].name}’s turn — draw from deck or take discard.`,
  };
}

export function drawFromPile(state: PlayNineState, fromDiscard: boolean, rng: () => number = Math.random): PlayNineState {
  if (state.step !== 'choose-draw') return state;
  const { drawPile: dp0, discardPile: disc0 } = ensureDrawPile(state.drawPile, state.discardPile, rng);
  const drawPile = [...dp0];
  const discardPile = [...disc0];

  let drawn: PlayNineCard | undefined;
  if (fromDiscard) {
    drawn = discardPile.pop();
  } else {
    drawn = drawPile.pop();
  }
  if (!drawn) return state;

  const heldCard: PlayNineCard = { ...drawn, faceUp: true };
  const playerName = state.players[state.currentPlayerIdx].name;

  return {
    ...state,
    drawPile,
    discardPile,
    heldCard,
    heldFromDiscard: fromDiscard,
    step: 'resolve-drawn',
    canSkipFlip: false,
    lastAction: fromDiscard
      ? `${playerName} took ${heldCard.value} — tap a card to replace it.`
      : `${playerName} drew ${heldCard.value} — swap with any card or discard it.`,
  };
}

function finishPlayerTurn(
  state: PlayNineState,
  players: PlayNinePlayer[],
  discardPile: PlayNineCard[],
  actionNote: string,
): PlayNineState {
  const curIdx = state.currentPlayerIdx;
  const curPlayer = players[curIdx];
  const allRevealed = curPlayer.cards.every((c) => c.faceUp);

  let finalTrigger = state.finalTurnTriggerIdx;
  let note = actionNote;
  if (finalTrigger === null && allRevealed) {
    finalTrigger = curIdx;
    note = `${curPlayer.name} flipped all 8 cards! Final turn for everyone else!`;
  }

  const nextIdx = (curIdx + 1) % players.length;

  // Hole ends when turn circles back to the player who triggered the final round
  if (finalTrigger !== null && nextIdx === finalTrigger) {
    const scoredPlayers = players.map((p) => {
      const revealedCards = p.cards.map((c) => ({ ...c, faceUp: true }));
      const breakdown = scorePlayNineHand(revealedCards, false);
      return {
        ...p,
        cards: revealedCards,
        holeScores: [...p.holeScores, breakdown.total],
        totalScore: p.totalScore + breakdown.total,
      };
    });

    const isMatchOver = state.holeNumber >= state.totalHoles;
    return {
      ...state,
      players: scoredPlayers,
      discardPile,
      heldCard: null,
      heldFromDiscard: false,
      canSkipFlip: false,
      finalTurnTriggerIdx: finalTrigger,
      step: isMatchOver ? 'match-over' : 'hole-over',
      lastAction: isMatchOver
        ? `Match complete after ${state.totalHoles} holes!`
        : `Hole ${state.holeNumber} complete! Check the scorecard.`,
    };
  }

  return {
    ...state,
    players,
    discardPile,
    heldCard: null,
    heldFromDiscard: false,
    canSkipFlip: false,
    currentPlayerIdx: nextIdx,
    finalTurnTriggerIdx: finalTrigger,
    step: 'choose-draw',
    lastAction: note,
  };
}

export function swapHeldCard(state: PlayNineState, cardIndex: number): PlayNineState {
  if (state.step !== 'resolve-drawn' || !state.heldCard) return state;
  if (cardIndex < 0 || cardIndex >= 8) return state;

  const players = clonePlayers(state.players);
  const player = players[state.currentPlayerIdx];
  const replaced = { ...player.cards[cardIndex], faceUp: true };
  player.cards[cardIndex] = { ...state.heldCard, faceUp: true };

  const discardPile = [...state.discardPile, replaced];
  const note = `${player.name} placed ${state.heldCard.value} and discarded ${replaced.value}.`;
  return finishPlayerTurn(state, players, discardPile, note);
}

/**
 * Discard a card drawn from the face-down Draw Pile.
 * Official Play Nine Rule:
 * - If 2+ face-down cards remain: player MUST flip 1 face-down card.
 * - If exactly 1 face-down card remains: player may EITHER flip their last card (ending/triggering final turn)
 *   OR keep it hidden and skip flipping (ending their turn without triggering the end of the hole).
 */
export function discardHeldCard(state: PlayNineState): PlayNineState {
  if (state.step !== 'resolve-drawn' || !state.heldCard || state.heldFromDiscard) return state;
  const players = clonePlayers(state.players);
  const player = players[state.currentPlayerIdx];
  const discardPile = [...state.discardPile, { ...state.heldCard, faceUp: true }];
  const faceDownCount = player.cards.filter((c) => !c.faceUp).length;

  if (faceDownCount === 0) {
    return finishPlayerTurn(
      state,
      players,
      discardPile,
      `${player.name} discarded ${state.heldCard.value}.`,
    );
  }

  const canSkipFlip = faceDownCount === 1;
  return {
    ...state,
    players,
    discardPile,
    heldCard: null,
    heldFromDiscard: false,
    step: 'must-flip',
    canSkipFlip,
    lastAction: canSkipFlip
      ? `${player.name} discarded ${state.heldCard.value} — flip your last card OR skip flipping!`
      : `${player.name} discarded ${state.heldCard.value} — tap 1 face-down card to flip!`,
  };
}

export function flipAfterDiscard(state: PlayNineState, cardIndex: number): PlayNineState {
  if (state.step !== 'must-flip') return state;
  const players = clonePlayers(state.players);
  const player = players[state.currentPlayerIdx];
  if (!player || cardIndex < 0 || cardIndex >= 8 || player.cards[cardIndex].faceUp) return state;

  player.cards[cardIndex].faceUp = true;
  const revealedVal = player.cards[cardIndex].value;
  return finishPlayerTurn(
    state,
    players,
    state.discardPile,
    `${player.name} flipped ${revealedVal}.`,
  );
}

/**
 * Official Play Nine last-card rule: when only 1 face-down card remains after discarding
 * a drawn card, the player may choose NOT to flip it and end their turn without ending the hole.
 */
export function skipLastCardFlip(state: PlayNineState): PlayNineState {
  if (state.step !== 'must-flip' || !state.canSkipFlip) return state;
  const players = clonePlayers(state.players);
  const player = players[state.currentPlayerIdx];
  const faceDownCount = player.cards.filter((c) => !c.faceUp).length;
  if (faceDownCount !== 1) return state;

  return finishPlayerTurn(
    state,
    players,
    state.discardPile,
    `${player.name} kept their last card hidden and skipped flipping.`,
  );
}

/**
 * Evaluates the best slot (0..7) for a candidate card value for an AI player.
 * Returns { slot, benefit } where positive benefit means swapping improves the hand.
 */
function evaluateCardPlacement(cards: PlayNineCard[], val: number): { slot: number; benefit: number } {
  // 1. Look for a vertical match opportunity!
  for (let col = 0; col < 4; col++) {
    const top = cards[col];
    const bot = cards[col + 4];
    const alreadyMatched = top.faceUp && bot.faceUp && top.value === bot.value;
    if (alreadyMatched) continue;

    if (top.faceUp && top.value === val) {
      const savings = val === -5 ? 12 : top.value + (bot.faceUp ? bot.value : 6);
      return { slot: col + 4, benefit: savings };
    }
    if (bot.faceUp && bot.value === val) {
      const savings = val === -5 ? 12 : bot.value + (top.faceUp ? top.value : 6);
      return { slot: col, benefit: savings };
    }
  }

  // 2. Replace the highest unmatched face-up card if `val` is meaningfully lower
  let bestSlot = -1;
  let bestBenefit = -999;

  for (let i = 0; i < 8; i++) {
    const partner = cards[i < 4 ? i + 4 : i - 4];
    const cur = cards[i];
    if (cur.faceUp && partner.faceUp && cur.value === partner.value) continue; // protect pairs

    const expectedCurrent = cur.faceUp ? cur.value : 5.5;
    const benefit = expectedCurrent - val;
    if (benefit > bestBenefit) {
      bestBenefit = benefit;
      bestSlot = i;
    }
  }

  return { slot: bestSlot, benefit: bestBenefit };
}

/**
 * Executes a complete smart turn for the current AI player,
 * including using the official last-card skip rule when holding a high visible score.
 */
export function runPlayNineAiTurn(state: PlayNineState, rng: () => number = Math.random): PlayNineState {
  const player = state.players[state.currentPlayerIdx];
  if (!player || !player.isAI || state.step !== 'choose-draw') return state;

  const topDiscard = state.discardPile[state.discardPile.length - 1];
  const discardEval = topDiscard
    ? evaluateCardPlacement(player.cards, topDiscard.value)
    : { slot: -1, benefit: -999 };

  if (topDiscard && discardEval.slot >= 0 && (discardEval.benefit >= 4 || topDiscard.value <= 2)) {
    const afterDraw = drawFromPile(state, true, rng);
    return swapHeldCard(afterDraw, discardEval.slot);
  }

  // Draw from face-down deck
  const afterDraw = drawFromPile(state, false, rng);
  if (!afterDraw.heldCard) return afterDraw;

  const drawnEval = evaluateCardPlacement(
    afterDraw.players[afterDraw.currentPlayerIdx].cards,
    afterDraw.heldCard.value,
  );
  if (drawnEval.slot >= 0 && drawnEval.benefit > 0.5) {
    return swapHeldCard(afterDraw, drawnEval.slot);
  }

  const afterDiscard = discardHeldCard(afterDraw);
  if (afterDiscard.step === 'must-flip') {
    const curPlayer = afterDiscard.players[afterDiscard.currentPlayerIdx];
    const remainingDown = curPlayer.cards
      .map((c, idx) => (!c.faceUp ? idx : -1))
      .filter((idx) => idx >= 0);

    // If only 1 face-down card remains, decide whether to go out or skip flipping!
    if (afterDiscard.canSkipFlip && remainingDown.length === 1) {
      const visibleTotal = scorePlayNineHand(curPlayer.cards, true).total;
      const shouldGoOut =
        afterDiscard.finalTurnTriggerIdx !== null || visibleTotal <= 12 || rng() < 0.25;
      if (!shouldGoOut) {
        return skipLastCardFlip(afterDiscard);
      }
    }

    if (remainingDown.length > 0) {
      const pickIdx = remainingDown[Math.floor(rng() * remainingDown.length)];
      return flipAfterDiscard(afterDiscard, pickIdx);
    }
  }

  return afterDiscard;
}
