import { generateMathDeck, generateMathProblem } from '../src/activities/math-flashcards/mathGenerator';
import {
  generateTargetPuzzle,
  solveTargetNumbers,
} from '../src/activities/target-numbers/targetEngine';
import {
  addMinutes12,
  formatCents,
  formatTime12,
  generateMoneyQuestion,
  generateTimeQuestion,
  greedyCurrencyBreakdown,
  US_CURRENCY,
} from '../src/activities/time-and-money/timeMoneyEngine';
import {
  countSudokuSolutions,
  generateSudokuPuzzle,
  getSudokuSpec,
  isSudokuSolved,
} from '../src/activities/mini-sudoku/sudokuEngine';

describe('Math Flashcards Generator', () => {
  it('generates valid problems and 4 unique choices containing the answer', () => {
    for (const op of ['add', 'sub', 'mul', 'div', 'mixed'] as const) {
      for (const tier of ['kids8', 'teens13', 'adults'] as const) {
        const prob = generateMathProblem({ op, tier });
        expect(prob.choices).toHaveLength(4);
        expect(new Set(prob.choices).size).toBe(4);
        expect(prob.choices).toContain(prob.answer);
        if (prob.op === 'div') {
          expect(prob.a / prob.b).toBe(prob.answer);
          expect(Number.isInteger(prob.answer)).toBe(true);
        }
      }
    }
    const deck = generateMathDeck({ op: 'mul', tier: 'kids8', focusTables: [7] }, 10);
    expect(deck).toHaveLength(10);
    expect(deck.every((p) => p.a === 7)).toBe(true);
  });
});

describe('Target Numbers Solver & Generator', () => {
  it('solves classic 24 puzzles including fractional intermediate puzzle (3,3,8,8)', () => {
    const simple = solveTargetNumbers([6, 4, 2, 1], 24, true);
    expect(simple).not.toBeNull();

    const classicHard = solveTargetNumbers([3, 3, 8, 8], 24, false);
    expect(classicHard).not.toBeNull();

    const impossible = solveTargetNumbers([1, 1, 1, 1], 24, true);
    expect(impossible).toBeNull();
  });

  it('always generates solvable puzzles across all tiers', () => {
    for (const tier of ['kids8', 'teens13', 'adults'] as const) {
      const p = generateTargetPuzzle(tier);
      expect(p.numbers).toHaveLength(4);
      expect(p.solutionSteps.length).toBeGreaterThan(0);
    }
  });
});

describe('Time & Money Engine', () => {
  it('handles 12-hour clock arithmetic and formatting', () => {
    expect(addMinutes12(11, 45, 30)).toEqual({ hour: 12, minute: 15 });
    expect(addMinutes12(12, 10, -20)).toEqual({ hour: 11, minute: 50 });
    expect(formatTime12(3, 5)).toBe('3:05');

    const q = generateTimeQuestion('elapsed', 'teens13');
    expect(q.choices).toContain(q.answerLabel);
  });

  it('breaks down US currency accurately and generates valid change challenges', () => {
    const centsById = Object.fromEntries(US_CURRENCY.map((c) => [c.id, c.cents]));
    const pieces = greedyCurrencyBreakdown(1367);
    const sum = pieces.reduce((acc, id) => acc + centsById[id], 0);
    expect(sum).toBe(1367);
    expect(formatCents(1367)).toBe('$13.67');

    const changeQ = generateMoneyQuestion('change', 'kids8');
    expect(changeQ.paidCents! - changeQ.itemPriceCents!).toBe(changeQ.targetCents);
  });
});

describe('Mini-Sudoku Generator & Uniqueness', () => {
  it('generates 4x4 and 6x6 puzzles with a unique valid solution', () => {
    for (const size of [4, 6] as const) {
      const puzzle = generateSudokuPuzzle(size, 'medium');
      const spec = getSudokuSpec(size);
      expect(countSudokuSolutions(puzzle.givens, spec, 2)).toBe(1);
      expect(isSudokuSolved(puzzle.solution, puzzle.solution)).toBe(true);
    }
  });

  it('generates 9x9 puzzles with a unique valid solution', () => {
    const puzzle = generateSudokuPuzzle(9, 'easy');
    const spec = getSudokuSpec(9);
    expect(countSudokuSolutions(puzzle.givens, spec, 2)).toBe(1);
  });
});
