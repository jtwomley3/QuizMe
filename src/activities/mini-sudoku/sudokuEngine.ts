export type SudokuSize = 4 | 6 | 9;
export type SudokuDifficulty = 'easy' | 'medium' | 'hard';

export interface SudokuSpec {
  size: SudokuSize;
  boxRows: number;
  boxCols: number;
}

export interface SudokuPuzzle {
  size: SudokuSize;
  boxRows: number;
  boxCols: number;
  givens: number[][]; // 0 = empty
  solution: number[][];
}

export function getSudokuSpec(size: SudokuSize): SudokuSpec {
  if (size === 4) return { size: 4, boxRows: 2, boxCols: 2 };
  if (size === 6) return { size: 6, boxRows: 2, boxCols: 3 };
  return { size: 9, boxRows: 3, boxCols: 3 };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isValidPlacement(
  grid: number[][],
  row: number,
  col: number,
  val: number,
  spec: SudokuSpec,
): boolean {
  const { size, boxRows, boxCols } = spec;
  for (let i = 0; i < size; i++) {
    if (i !== col && grid[row][i] === val) return false;
    if (i !== row && grid[i][col] === val) return false;
  }
  const br = Math.floor(row / boxRows) * boxRows;
  const bc = Math.floor(col / boxCols) * boxCols;
  for (let r = br; r < br + boxRows; r++) {
    for (let c = bc; c < bc + boxCols; c++) {
      if ((r !== row || c !== col) && grid[r][c] === val) return false;
    }
  }
  return true;
}

/**
 * Counts solutions up to `limit` (pass limit=2 to test uniqueness).
 */
export function countSudokuSolutions(
  board: number[][],
  spec: SudokuSpec,
  limit = 2,
): number {
  const grid = board.map((r) => [...r]);
  const { size } = spec;
  let count = 0;

  function findBestEmpty(): [number, number, number[]] | null {
    let best: [number, number, number[]] | null = null;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 0) {
          const candidates: number[] = [];
          for (let v = 1; v <= size; v++) {
            if (isValidPlacement(grid, r, c, v, spec)) candidates.push(v);
          }
          if (candidates.length === 0) return [r, c, []];
          if (!best || candidates.length < best[2].length) {
            best = [r, c, candidates];
            if (candidates.length === 1) return best;
          }
        }
      }
    }
    return best;
  }

  function backtrack(): void {
    if (count >= limit) return;
    const cell = findBestEmpty();
    if (!cell) {
      count++;
      return;
    }
    const [r, c, candidates] = cell;
    for (const v of candidates) {
      grid[r][c] = v;
      backtrack();
      grid[r][c] = 0;
      if (count >= limit) return;
    }
  }

  backtrack();
  return count;
}

function generateCompleteGrid(spec: SudokuSpec, rng: () => number): number[][] {
  const { size } = spec;
  const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  const digits = Array.from({ length: size }, (_, i) => i + 1);

  function fill(pos: number): boolean {
    if (pos === size * size) return true;
    const r = Math.floor(pos / size);
    const c = pos % size;
    for (const v of shuffle(digits, rng)) {
      if (isValidPlacement(grid, r, c, v, spec)) {
        grid[r][c] = v;
        if (fill(pos + 1)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  }

  fill(0);
  return grid;
}

const REMOVAL_TARGET: Record<SudokuSize, Record<SudokuDifficulty, number>> = {
  4: { easy: 7, medium: 9, hard: 10 },
  6: { easy: 15, medium: 19, hard: 22 },
  9: { easy: 38, medium: 46, hard: 52 },
};

export function generateSudokuPuzzle(
  size: SudokuSize,
  difficulty: SudokuDifficulty,
  rng: () => number = Math.random,
): SudokuPuzzle {
  const spec = getSudokuSpec(size);
  const solution = generateCompleteGrid(spec, rng);
  const givens = solution.map((r) => [...r]);

  const coords = shuffle(
    Array.from({ length: size * size }, (_, i) => [Math.floor(i / size), i % size] as [number, number]),
    rng,
  );

  const targetRemovals = REMOVAL_TARGET[size][difficulty];
  let removed = 0;

  for (const [r, c] of coords) {
    if (removed >= targetRemovals) break;
    const backup = givens[r][c];
    givens[r][c] = 0;
    if (countSudokuSolutions(givens, spec, 2) === 1) {
      removed++;
    } else {
      givens[r][c] = backup;
    }
  }

  return {
    size,
    boxRows: spec.boxRows,
    boxCols: spec.boxCols,
    givens,
    solution,
  };
}

export function findConflicts(grid: number[][], spec: SudokuSpec): Set<string> {
  const conflicts = new Set<string>();
  const { size } = spec;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = grid[r][c];
      if (v !== 0 && !isValidPlacement(grid, r, c, v, spec)) {
        conflicts.add(`${r},${c}`);
      }
    }
  }
  return conflicts;
}

export function isSudokuSolved(grid: number[][], solution: number[][]): boolean {
  for (let r = 0; r < solution.length; r++) {
    for (let c = 0; c < solution[r].length; c++) {
      if (grid[r][c] !== solution[r][c]) return false;
    }
  }
  return true;
}
