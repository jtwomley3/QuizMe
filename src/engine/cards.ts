/**
 * Shared Card Deck primitives supporting:
 * - Standard 52-card deck (Solitaire)
 * - Play Nine 108-card Golf deck (0..12 x 8, -5 x 4)
 * - Partnership Rook 45-card deck (Red/Green/Yellow/Black 1, 5..14 + Rook Bird)
 */

export function shuffleCards<T>(cards: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---------- Standard 52-Card Deck ----------
export type StandardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type StandardRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface StandardCard {
  id: string;
  suit: StandardSuit;
  rank: StandardRank;
  faceUp: boolean;
}

export const STANDARD_SUITS: StandardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const SUIT_SYMBOL: Record<StandardSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export function isRedSuit(suit: StandardSuit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function formatStandardRank(rank: StandardRank): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export function createStandardDeck(faceUp = false): StandardCard[] {
  const deck: StandardCard[] = [];
  for (const suit of STANDARD_SUITS) {
    for (let r = 1; r <= 13; r++) {
      deck.push({
        id: `${suit}_${r}`,
        suit,
        rank: r as StandardRank,
        faceUp,
      });
    }
  }
  return deck;
}

// ---------- Play Nine 108-Card Deck ----------
export interface PlayNineCard {
  id: string;
  value: number; // -5, or 0..12
  faceUp: boolean;
}

export function createPlayNineDeck(): PlayNineCard[] {
  const deck: PlayNineCard[] = [];
  let seq = 0;
  // 8 copies of 0..12 (104 cards)
  for (let val = 0; val <= 12; val++) {
    for (let copy = 0; copy < 8; copy++) {
      deck.push({ id: `p9_${val}_${seq++}`, value: val, faceUp: false });
    }
  }
  // 4 copies of -5 Hole-in-One (4 cards -> 108 total)
  for (let copy = 0; copy < 4; copy++) {
    deck.push({ id: `p9_m5_${seq++}`, value: -5, faceUp: false });
  }
  return deck;
}

// ---------- Partnership Rook 45-Card Deck ----------
export type RookColor = 'red' | 'green' | 'yellow' | 'black';

export interface RookCard {
  id: string;
  suit: RookColor | 'rook';
  value: number; // 1 (high), 5..14, or 0 for Rook Bird
}

export const ROOK_COLORS: RookColor[] = ['red', 'green', 'yellow', 'black'];
export const ROOK_VALUES = [1, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;

export function createRookDeck(): RookCard[] {
  const deck: RookCard[] = [];
  for (const color of ROOK_COLORS) {
    for (const val of ROOK_VALUES) {
      deck.push({ id: `rook_${color}_${val}`, suit: color, value: val });
    }
  }
  deck.push({ id: 'rook_bird', suit: 'rook', value: 0 });
  return deck;
}

export function rookCardPoints(card: RookCard): number {
  if (card.suit === 'rook') return 20;
  if (card.value === 1) return 15;
  if (card.value === 14 || card.value === 10) return 10;
  if (card.value === 5) return 5;
  return 0;
}

/**
 * Strength order within a suit: 1 (Ace/High) > 14 > 13 > ... > 5.
 * Rook Bird is the highest trump (strength 100).
 */
export function rookCardStrength(card: RookCard): number {
  if (card.suit === 'rook') return 100;
  if (card.value === 1) return 15;
  return card.value;
}
