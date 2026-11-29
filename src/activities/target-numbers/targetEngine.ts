import { AgeTier } from '../../types';

export type ArithmeticOp = '+' | '-' | '×' | '÷';

export interface TargetStep {
  a: number;
  op: ArithmeticOp;
  b: number;
  result: number;
}

export interface TargetPuzzle {
  id: string;
  numbers: number[];
  target: number;
  solutionSteps: TargetStep[];
}

interface SolverNode {
  val: number;
  steps: TargetStep[];
}

const EPS = 1e-6;

/**
 * Exact solver for combining an array of numbers using +, -, ×, ÷ to hit `target`.
 * Returns the sequence of binary steps if solvable, or null if impossible.
 */
export function solveTargetNumbers(
  numbers: number[],
  target: number,
  requireIntegerIntermediates = true,
): TargetStep[] | null {
  const initial: SolverNode[] = numbers.map((val) => ({ val, steps: [] }));

  function dfs(nodes: SolverNode[]): TargetStep[] | null {
    if (nodes.length === 1) {
      if (Math.abs(nodes[0].val - target) < EPS) {
        return nodes[0].steps;
      }
      return null;
    }

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const rest: SolverNode[] = [];
        for (let k = 0; k < nodes.length; k++) {
          if (k !== i && k !== j) rest.push(nodes[k]);
        }

        const a = nodes[i];
        const b = nodes[j];
        const candidates: { val: number; step: TargetStep }[] = [];

        // Commutative ops
        candidates.push({
          val: a.val + b.val,
          step: { a: a.val, op: '+', b: b.val, result: a.val + b.val },
        });
        candidates.push({
          val: a.val * b.val,
          step: { a: a.val, op: '×', b: b.val, result: a.val * b.val },
        });

        // Non-commutative subtraction (avoid negative intermediates when integer-only kid mode)
        if (a.val >= b.val) {
          candidates.push({
            val: a.val - b.val,
            step: { a: a.val, op: '-', b: b.val, result: a.val - b.val },
          });
        }
        if (b.val > a.val) {
          candidates.push({
            val: b.val - a.val,
            step: { a: b.val, op: '-', b: a.val, result: b.val - a.val },
          });
        }

        // Division
        if (Math.abs(b.val) > EPS) {
          const q = a.val / b.val;
          if (!requireIntegerIntermediates || Math.abs(q - Math.round(q)) < EPS) {
            candidates.push({
              val: requireIntegerIntermediates ? Math.round(q) : q,
              step: { a: a.val, op: '÷', b: b.val, result: requireIntegerIntermediates ? Math.round(q) : q },
            });
          }
        }
        if (Math.abs(a.val) > EPS && a.val !== b.val) {
          const q = b.val / a.val;
          if (!requireIntegerIntermediates || Math.abs(q - Math.round(q)) < EPS) {
            candidates.push({
              val: requireIntegerIntermediates ? Math.round(q) : q,
              step: { a: b.val, op: '÷', b: a.val, result: requireIntegerIntermediates ? Math.round(q) : q },
            });
          }
        }

        for (const cand of candidates) {
          if (requireIntegerIntermediates && cand.val < 0) continue;
          const merged: SolverNode = {
            val: cand.val,
            steps: [...a.steps, ...b.steps, cand.step],
          };
          const found = dfs([...rest, merged]);
          if (found) return found;
        }
      }
    }
    return null;
  }

  return dfs(initial);
}

export function applyOperation(a: number, op: ArithmeticOp, b: number): number | null {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      if (b === 0) return null;
      return a / b;
  }
}

export function formatTileNumber(n: number): string {
  if (Math.abs(n - Math.round(n)) < EPS) return String(Math.round(n));
  return Number(n.toFixed(2)).toString();
}

const TARGET_PRESETS: Record<AgeTier, { targets: number[]; minNum: number; maxNum: number; allowFractions: boolean }> = {
  kids8: { targets: [10, 12, 15], minNum: 1, maxNum: 9, allowFractions: false },
  teens13: { targets: [24], minNum: 1, maxNum: 10, allowFractions: false },
  adults: { targets: [24, 36, 48, 50, 100], minNum: 2, maxNum: 13, allowFractions: true },
};

const FALLBACK_PUZZLES: Record<AgeTier, { numbers: number[]; target: number }[]> = {
  kids8: [
    { numbers: [2, 3, 4, 1], target: 10 },
    { numbers: [6, 4, 2, 1], target: 12 },
    { numbers: [5, 3, 2, 1], target: 15 },
  ],
  teens13: [
    { numbers: [3, 4, 6, 2], target: 24 },
    { numbers: [8, 3, 2, 1], target: 24 },
    { numbers: [9, 6, 4, 2], target: 24 },
  ],
  adults: [
    { numbers: [3, 3, 8, 8], target: 24 },
    { numbers: [4, 7, 8, 2], target: 36 },
    { numbers: [5, 5, 4, 1], target: 100 },
  ],
};

export function generateTargetPuzzle(
  tier: AgeTier,
  customTarget?: number,
  rng: () => number = Math.random,
): TargetPuzzle {
  const cfg = TARGET_PRESETS[tier];
  const target = customTarget ?? cfg.targets[Math.floor(rng() * cfg.targets.length)];

  for (let attempt = 0; attempt < 250; attempt++) {
    const nums = Array.from({ length: 4 }, () =>
      Math.floor(rng() * (cfg.maxNum - cfg.minNum + 1)) + cfg.minNum,
    );
    // Avoid trivial all-same numbers
    if (new Set(nums).size < 2) continue;

    const sol = solveTargetNumbers(nums, target, !cfg.allowFractions);
    if (sol) {
      return {
        id: `${target}:${nums.join(',')}:${attempt}`,
        numbers: nums,
        target,
        solutionSteps: sol,
      };
    }
  }

  const fb = FALLBACK_PUZZLES[tier][0];
  const sol = solveTargetNumbers(fb.numbers, fb.target, !cfg.allowFractions) ?? [];
  return {
    id: `fallback:${fb.target}:${fb.numbers.join(',')}`,
    numbers: fb.numbers,
    target: fb.target,
    solutionSteps: sol,
  };
}
