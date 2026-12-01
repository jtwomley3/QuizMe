import {
  StandardRank,
  createPlayNineDeck,
  createRookDeck,
  createStandardDeck,
  rookCardPoints,
} from '../src/engine/cards';
import {
  createPlayNineMatch,
  discardHeldCard,
  drawFromPile,
  flipAfterDiscard,
  flipInitialCard,
  runPlayNineAiTurn,
  scorePlayNineHand,
  skipLastCardFlip,
  swapHeldCard,
} from '../src/activities/play-nine/playNineEngine';
import {
  collectCompletedTrick,
  confirmNestAndTrump,
  createRookMatch,
  getLegalRookMoves,
  playRookCard,
  resolveRookTrick,
  runAiBidStep,
  runAiPlayStep,
  submitRookBid,
} from '../src/activities/rook/rookEngine';
import {
  SolitaireState,
  canAutoCompleteSolitaire,
  canPlaceOnFoundation,
  canPlaceOnTableau,
  createSolitaireGame,
  drawFromStock,
  stepAutoCompleteSolitaire,
} from '../src/activities/solitaire/solitaireEngine';

describe('Shared Card Decks', () => {
  it('creates exact Standard (52), Play Nine (108), and Rook (45 / 180 pts) decks', () => {
    const std = createStandardDeck();
    expect(std).toHaveLength(52);
    expect(new Set(std.map((c) => c.id)).size).toBe(52);

    const p9 = createPlayNineDeck();
    expect(p9).toHaveLength(108);
    expect(p9.filter((c) => c.value === -5)).toHaveLength(4);
    expect(p9.filter((c) => c.value === 7)).toHaveLength(8);

    const rook = createRookDeck();
    expect(rook).toHaveLength(45);
    expect(rook.reduce((sum, c) => sum + rookCardPoints(c), 0)).toBe(180);
  });
});

describe('Play Nine Engine', () => {
  const mkHand = (vals: number[]) =>
    vals.map((v, i) => ({ id: `c_${i}`, value: v, faceUp: true }));

  it('cancels vertical pairs to 0, preserves -5 pairs as -10, and applies multi-column bonuses', () => {
    // Col0: (7,7)=0, Col1: (-5,-5)=-10, Col2: (3,4)=7, Col3: (10,2)=12 -> total 9
    const b1 = scorePlayNineHand(mkHand([7, -5, 3, 10, 7, -5, 4, 2]));
    expect(b1.columnScores).toEqual([0, -10, 7, 12]);
    expect(b1.bonus).toBe(0);
    expect(b1.total).toBe(9);

    // 2 matching columns of 5s -> -10 bonus
    const b2 = scorePlayNineHand(mkHand([5, 5, 1, 2, 5, 5, 3, 4]));
    expect(b2.bonus).toBe(-10);
    expect(b2.total).toBe(0 + 0 + 4 + 6 - 10);

    // 3 matching columns of 8s -> -15 bonus
    const b3 = scorePlayNineHand(mkHand([8, 8, 8, 1, 8, 8, 8, 2]));
    expect(b3.bonus).toBe(-15);
    expect(b3.total).toBe(3 - 15);

    // 4 matching columns of 9s -> -20 bonus
    const b4 = scorePlayNineHand(mkHand([9, 9, 9, 9, 9, 9, 9, 9]));
    expect(b4.bonus).toBe(-20);
    expect(b4.total).toBe(-20);
  });

  it('runs initial flips, draw/swap, draw/discard/flip, and AI turns cleanly', () => {
    let s = createPlayNineMatch(
      [
        { name: 'You', isAI: false },
        { name: 'Bot', isAI: true },
      ],
      3,
    );
    expect(s.step).toBe('flip-initial');
    s = flipInitialCard(s, 0);
    s = flipInitialCard(s, 4);
    expect(s.step).toBe('choose-draw');

    // Human draws from deck and swaps slot 1
    s = drawFromPile(s, false);
    expect(s.step).toBe('resolve-drawn');
    s = swapHeldCard(s, 1);
    expect(s.currentPlayerIdx).toBe(1);

    // AI takes its turn and hands control back to Human
    s = runPlayNineAiTurn(s);
    expect(s.currentPlayerIdx).toBe(0);

    // Human draws from deck, discards it, and flips a face-down card
    s = drawFromPile(s, false);
    s = discardHeldCard(s);
    expect(s.step).toBe('must-flip');
    expect(s.canSkipFlip).toBe(false); // still >1 face-down card left
    const faceDownIdx = s.players[0].cards.findIndex((c) => !c.faceUp);
    s = flipAfterDiscard(s, faceDownIdx);
    expect(s.currentPlayerIdx).toBe(1);
  });

  it('allows skipping the final card flip when only 1 face-down card remains until someone flips out', () => {
    let s = createPlayNineMatch(
      [
        { name: 'Alice', isAI: false },
        { name: 'Bob', isAI: false },
      ],
      3,
    );
    // Complete initial flips for both players
    s = flipInitialCard(s, 0);
    s = flipInitialCard(s, 1);
    s = flipInitialCard(s, 0);
    s = flipInitialCard(s, 1);
    expect(s.step).toBe('choose-draw');

    // Set both players to have 7 face-up cards and exactly 1 face-down card (index 7)
    s = {
      ...s,
      players: s.players.map((p) => ({
        ...p,
        cards: p.cards.map((c, idx) => ({ ...c, faceUp: idx !== 7 })),
      })),
    };

    // Alice draws from deck, discards, and chooses to SKIP flipping her last card
    s = drawFromPile(s, false);
    s = discardHeldCard(s);
    expect(s.step).toBe('must-flip');
    expect(s.canSkipFlip).toBe(true);
    s = skipLastCardFlip(s);
    expect(s.finalTurnTriggerIdx).toBeNull(); // Hole did NOT end!
    expect(s.players[0].cards[7].faceUp).toBe(false);
    expect(s.currentPlayerIdx).toBe(1);

    // Bob also draws, discards, and SKIPS flipping his last card
    s = drawFromPile(s, false);
    s = discardHeldCard(s);
    expect(s.canSkipFlip).toBe(true);
    s = skipLastCardFlip(s);
    expect(s.finalTurnTriggerIdx).toBeNull();
    expect(s.players[1].cards[7].faceUp).toBe(false);
    expect(s.currentPlayerIdx).toBe(0);

    // Now Alice draws, discards, and decides to FLIP her last card -> triggers final turn!
    s = drawFromPile(s, false);
    s = discardHeldCard(s);
    s = flipAfterDiscard(s, 7);
    expect(s.finalTurnTriggerIdx).toBe(0);
    expect(s.step).toBe('choose-draw');
    expect(s.currentPlayerIdx).toBe(1);

    // Bob gets his 1 final turn (even if he skips flipping, the hole ends and reveals all!)
    s = drawFromPile(s, false);
    s = discardHeldCard(s);
    s = skipLastCardFlip(s);
    expect(s.step).toBe('hole-over');
    expect(s.players[1].cards[7].faceUp).toBe(true);
    expect(s.players[0].holeScores).toHaveLength(1);
    expect(s.players[1].holeScores).toHaveLength(1);
  });
});

describe('Partnership Rook Engine', () => {
  it('enforces following suit with Rook Bird as trump and resolves trick winners accurately', () => {
    const hand = [
      { id: 'r1', suit: 'red' as const, value: 14 },
      { id: 'b5', suit: 'black' as const, value: 5 },
      { id: 'rook_bird', suit: 'rook' as const, value: 0 },
    ];
    // Green is trump; Red led -> must play Red 14
    const legalRed = getLegalRookMoves(
      hand,
      [{ seat: 1, card: { id: 'r10', suit: 'red', value: 10 } }],
      'green',
    );
    expect(legalRed.map((c) => c.id)).toEqual(['r1']);

    // Green is trump; Green led -> must play Rook Bird (counts as trump!)
    const legalGreen = getLegalRookMoves(
      hand,
      [{ seat: 1, card: { id: 'g1', suit: 'green', value: 1 } }],
      'green',
    );
    expect(legalGreen.map((c) => c.id)).toEqual(['rook_bird']);

    // Rook Bird beats Trump 1 (Ace), total points = 15 + 20 + 10 + 5 = 50
    const res = resolveRookTrick(
      [
        { seat: 0, card: { id: 'g1', suit: 'green', value: 1 } },
        { seat: 1, card: { id: 'rook_bird', suit: 'rook', value: 0 } },
        { seat: 2, card: { id: 'r14', suit: 'red', value: 14 } },
        { seat: 3, card: { id: 'b5', suit: 'black', value: 5 } },
      ],
      'green',
    );
    expect(res.winner).toBe(1);
    expect(res.points).toBe(50);
  });

  it('plays an entire 10-trick Rook hand accounting for all 180 points', () => {
    let s = createRookMatch(300);
    // Complete bidding
    let guard = 0;
    while (s.phase === 'bidding' && guard++ < 40) {
      s = s.turnSeat === 0 ? submitRookBid(s, 'pass') : runAiBidStep(s);
    }
    if (s.phase === 'nest-discard') {
      const discardIds = s.hands[0].slice(-5).map((c) => c.id);
      s = confirmNestAndTrump(s, discardIds, 'red');
    }
    expect(s.phase).toBe('playing');

    // Play all 10 tricks
    guard = 0;
    while ((s.phase === 'playing' || s.phase === 'trick-pause') && guard++ < 120) {
      if (s.phase === 'trick-pause') {
        s = collectCompletedTrick(s);
      } else if (s.turnSeat === 0) {
        const legal = getLegalRookMoves(s.hands[0], s.currentTrick, s.trump!);
        s = playRookCard(s, legal[0].id);
      } else {
        s = runAiPlayStep(s);
      }
    }

    expect(['hand-over', 'match-over']).toContain(s.phase);
    expect(s.lastHandResult).not.toBeNull();
    expect(s.lastHandResult!.usCaptured + s.lastHandResult!.themCaptured).toBe(180);
  });
});

describe('Klondike Solitaire Engine', () => {
  it('deals 28 tableau + 24 stock cards and cycles stock/waste cleanly', () => {
    let s = createSolitaireGame(3);
    const tableauTotal = s.tableau.reduce((sum, col) => sum + col.length, 0);
    expect(tableauTotal).toBe(28);
    expect(s.stock).toHaveLength(24);
    expect(s.tableau.every((col, idx) => col.length === idx + 1 && col[idx].faceUp)).toBe(true);

    // Draw 3 cards 8 times to empty stock, then 9th draw recycles waste back to stock
    for (let i = 0; i < 8; i++) s = drawFromStock(s);
    expect(s.stock).toHaveLength(0);
    expect(s.waste).toHaveLength(24);

    s = drawFromStock(s);
    expect(s.stock).toHaveLength(24);
    expect(s.waste).toHaveLength(0);
  });

  it('validates foundation/tableau rules and auto-completes a solved tableau', () => {
    expect(canPlaceOnFoundation({ id: 's1', suit: 'spades', rank: 1, faceUp: true }, [])).toBe(true);
    expect(canPlaceOnFoundation({ id: 's2', suit: 'spades', rank: 2, faceUp: true }, [])).toBe(false);
    expect(
      canPlaceOnTableau(
        { id: 'h6', suit: 'hearts', rank: 6, faceUp: true },
        [{ id: 's7', suit: 'spades', rank: 7, faceUp: true }],
      ),
    ).toBe(true);
    expect(
      canPlaceOnTableau(
        { id: 'c6', suit: 'clubs', rank: 6, faceUp: true },
        [{ id: 's7', suit: 'spades', rank: 7, faceUp: true }],
      ),
    ).toBe(false);

    // Build an end-game state ready for Auto-Complete (all 52 cards face-up in 4 descending columns)
    const suits = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
    const tableau = [
      ...suits.map((suit) =>
        Array.from({ length: 13 }, (_, i) => ({
          id: `${suit}_${13 - i}`,
          suit,
          rank: (13 - i) as StandardRank,
          faceUp: true,
        })),
      ),
      [],
      [],
      [],
    ];
    let endState: SolitaireState = {
      drawCount: 1,
      stock: [],
      waste: [],
      foundations: [[], [], [], []],
      tableau,
      moves: 0,
      score: 0,
      won: false,
    };
    expect(canAutoCompleteSolitaire(endState)).toBe(true);
    for (let i = 0; i < 52; i++) {
      endState = stepAutoCompleteSolitaire(endState);
    }
    expect(endState.won).toBe(true);
    expect(endState.foundations.every((f) => f.length === 13)).toBe(true);
  });
});
