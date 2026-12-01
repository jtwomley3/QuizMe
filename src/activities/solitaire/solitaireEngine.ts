import {
  StandardCard,
  createStandardDeck,
  isRedSuit,
  shuffleCards,
} from '../../engine/cards';

export type DrawCount = 1 | 3;

export type SolitaireSource =
  | { zone: 'waste' }
  | { zone: 'foundation'; pileIndex: number }
  | { zone: 'tableau'; colIndex: number; cardIndex: number };

export type SolitaireTarget =
  | { zone: 'foundation'; pileIndex: number }
  | { zone: 'tableau'; colIndex: number };

export interface SolitaireState {
  drawCount: DrawCount;
  stock: StandardCard[];
  waste: StandardCard[];
  foundations: [StandardCard[], StandardCard[], StandardCard[], StandardCard[]];
  tableau: StandardCard[][]; // 7 columns
  moves: number;
  score: number;
  won: boolean;
}

function cloneState(s: SolitaireState): SolitaireState {
  return {
    drawCount: s.drawCount,
    stock: s.stock.map((c) => ({ ...c })),
    waste: s.waste.map((c) => ({ ...c })),
    foundations: [
      s.foundations[0].map((c) => ({ ...c })),
      s.foundations[1].map((c) => ({ ...c })),
      s.foundations[2].map((c) => ({ ...c })),
      s.foundations[3].map((c) => ({ ...c })),
    ],
    tableau: s.tableau.map((col) => col.map((c) => ({ ...c }))),
    moves: s.moves,
    score: s.score,
    won: s.won,
  };
}

export function createSolitaireGame(
  drawCount: DrawCount = 1,
  rng: () => number = Math.random,
): SolitaireState {
  const deck = shuffleCards(createStandardDeck(false), rng);
  let cursor = 0;

  const tableau: StandardCard[][] = [];
  for (let col = 0; col < 7; col++) {
    const column: StandardCard[] = [];
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[cursor++], faceUp: row === col };
      column.push(card);
    }
    tableau.push(column);
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  return {
    drawCount,
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    moves: 0,
    score: 0,
    won: false,
  };
}

export function canPlaceOnFoundation(card: StandardCard, foundation: StandardCard[]): boolean {
  if (foundation.length === 0) return card.rank === 1;
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function canPlaceOnTableau(card: StandardCard, column: StandardCard[]): boolean {
  if (column.length === 0) return card.rank === 13;
  const top = column[column.length - 1];
  if (!top.faceUp) return false;
  return isRedSuit(top.suit) !== isRedSuit(card.suit) && card.rank === top.rank - 1;
}

export function drawFromStock(state: SolitaireState): SolitaireState {
  if (state.won) return state;
  const next = cloneState(state);

  if (next.stock.length === 0) {
    if (next.waste.length === 0) return state;
    // Recycle waste back into stock preserving order
    next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
    next.waste = [];
    next.moves += 1;
    next.score = Math.max(0, next.score - (next.drawCount === 1 ? 20 : 0));
    return next;
  }

  const count = Math.min(next.drawCount, next.stock.length);
  for (let i = 0; i < count; i++) {
    const drawn = next.stock.pop()!;
    drawn.faceUp = true;
    next.waste.push(drawn);
  }
  next.moves += 1;
  return next;
}

function getMovingCards(state: SolitaireState, source: SolitaireSource): StandardCard[] {
  if (source.zone === 'waste') {
    if (state.waste.length === 0) return [];
    return [state.waste[state.waste.length - 1]];
  }
  if (source.zone === 'foundation') {
    const pile = state.foundations[source.pileIndex];
    if (!pile || pile.length === 0) return [];
    return [pile[pile.length - 1]];
  }
  const col = state.tableau[source.colIndex];
  if (!col || source.cardIndex < 0 || source.cardIndex >= col.length) return [];
  const slice = col.slice(source.cardIndex);
  if (slice.length === 0 || !slice[0].faceUp) return [];
  return slice;
}

export function canMoveSolitaire(
  state: SolitaireState,
  source: SolitaireSource,
  target: SolitaireTarget,
): boolean {
  const moving = getMovingCards(state, source);
  if (moving.length === 0) return false;

  if (target.zone === 'foundation') {
    if (moving.length !== 1) return false;
    if (source.zone === 'foundation' && source.pileIndex === target.pileIndex) return false;
    return canPlaceOnFoundation(moving[0], state.foundations[target.pileIndex]);
  }

  if (source.zone === 'tableau' && source.colIndex === target.colIndex) return false;
  return canPlaceOnTableau(moving[0], state.tableau[target.colIndex]);
}

export function moveSolitaire(
  state: SolitaireState,
  source: SolitaireSource,
  target: SolitaireTarget,
): SolitaireState {
  if (!canMoveSolitaire(state, source, target)) return state;
  const next = cloneState(state);

  let moving: StandardCard[] = [];
  let flippedBonus = 0;

  if (source.zone === 'waste') {
    moving = [next.waste.pop()!];
  } else if (source.zone === 'foundation') {
    moving = [next.foundations[source.pileIndex].pop()!];
  } else {
    const col = next.tableau[source.colIndex];
    moving = col.splice(source.cardIndex);
    if (col.length > 0 && !col[col.length - 1].faceUp) {
      col[col.length - 1].faceUp = true;
      flippedBonus = 5;
    }
  }

  if (target.zone === 'foundation') {
    next.foundations[target.pileIndex].push(moving[0]);
    next.score += 10 + flippedBonus;
  } else {
    next.tableau[target.colIndex].push(...moving);
    if (source.zone === 'waste') next.score += 5;
    else if (source.zone === 'foundation') next.score = Math.max(0, next.score - 10);
    next.score += flippedBonus;
  }

  next.moves += 1;
  next.won = next.foundations.every((f) => f.length === 13);
  return next;
}

export function findAutoTarget(
  state: SolitaireState,
  source: SolitaireSource,
): SolitaireTarget | null {
  // 1. Always prefer placing onto a matching foundation if legal
  for (let f = 0; f < 4; f++) {
    const target: SolitaireTarget = { zone: 'foundation', pileIndex: f };
    if (canMoveSolitaire(state, source, target)) return target;
  }
  // 2. Prefer non-empty tableau columns first, then empty tableau columns (for Kings)
  for (let c = 0; c < 7; c++) {
    if (state.tableau[c].length === 0) continue;
    const target: SolitaireTarget = { zone: 'tableau', colIndex: c };
    if (canMoveSolitaire(state, source, target)) return target;
  }
  for (let c = 0; c < 7; c++) {
    if (state.tableau[c].length > 0) continue;
    // Avoid pointlessly shuffling a King from index 0 of one empty-base column to another empty column
    if (source.zone === 'tableau' && source.cardIndex === 0) continue;
    const target: SolitaireTarget = { zone: 'tableau', colIndex: c };
    if (canMoveSolitaire(state, source, target)) return target;
  }
  return null;
}

export function canAutoCompleteSolitaire(state: SolitaireState): boolean {
  if (state.won) return false;
  if (state.stock.length > 0 || state.waste.length > 0) return false;
  return state.tableau.every((col) => col.every((c) => c.faceUp));
}

export function stepAutoCompleteSolitaire(state: SolitaireState): SolitaireState {
  if (state.won) return state;
  // Find lowest-rank top tableau card that can move to a foundation
  let bestCol = -1;
  let bestRank = 99;
  let bestFound = -1;

  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    for (let f = 0; f < 4; f++) {
      if (canPlaceOnFoundation(top, state.foundations[f]) && top.rank < bestRank) {
        bestRank = top.rank;
        bestCol = c;
        bestFound = f;
      }
    }
  }

  if (bestCol >= 0 && bestFound >= 0) {
    return moveSolitaire(
      state,
      { zone: 'tableau', colIndex: bestCol, cardIndex: state.tableau[bestCol].length - 1 },
      { zone: 'foundation', pileIndex: bestFound },
    );
  }
  return state;
}

export interface SolitaireHint {
  source: SolitaireSource | 'stock';
  target?: SolitaireTarget;
  description: string;
}

export function findSolitaireHint(state: SolitaireState): SolitaireHint | null {
  // 1. Any card -> Foundation
  if (state.waste.length > 0) {
    for (let f = 0; f < 4; f++) {
      if (canMoveSolitaire(state, { zone: 'waste' }, { zone: 'foundation', pileIndex: f })) {
        return { source: { zone: 'waste' }, target: { zone: 'foundation', pileIndex: f }, description: 'Move Waste card to Foundation' };
      }
    }
  }
  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    if (col.length === 0) continue;
    const src: SolitaireSource = { zone: 'tableau', colIndex: c, cardIndex: col.length - 1 };
    for (let f = 0; f < 4; f++) {
      if (canMoveSolitaire(state, src, { zone: 'foundation', pileIndex: f })) {
        return { source: src, target: { zone: 'foundation', pileIndex: f }, description: 'Move Tableau card to Foundation' };
      }
    }
  }

  // 2. Tableau stack move that reveals a face-down card or frees an empty column
  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    const firstFaceUp = col.findIndex((card) => card.faceUp);
    if (firstFaceUp < 0) continue;
    const src: SolitaireSource = { zone: 'tableau', colIndex: c, cardIndex: firstFaceUp };
    for (let dest = 0; dest < 7; dest++) {
      if (dest === c) continue;
      // Don't suggest moving a King from col bottom to another empty col
      if (firstFaceUp === 0 && state.tableau[dest].length === 0) continue;
      if (canMoveSolitaire(state, src, { zone: 'tableau', colIndex: dest })) {
        return { source: src, target: { zone: 'tableau', colIndex: dest }, description: 'Move Tableau stack' };
      }
    }
  }

  // 3. Waste -> Tableau
  if (state.waste.length > 0) {
    for (let dest = 0; dest < 7; dest++) {
      if (canMoveSolitaire(state, { zone: 'waste' }, { zone: 'tableau', colIndex: dest })) {
        return { source: { zone: 'waste' }, target: { zone: 'tableau', colIndex: dest }, description: 'Play Waste card onto Tableau' };
      }
    }
  }

  // 4. Draw from stock
  if (state.stock.length > 0 || state.waste.length > 0) {
    return { source: 'stock', description: 'Tap Stock to draw' };
  }
  return null;
}
