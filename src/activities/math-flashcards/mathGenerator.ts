import { AgeTier } from '../../types';

export type MathOp = 'add' | 'sub' | 'mul' | 'div' | 'mixed';

export interface MathProblem {
  itemKey: string;
  prompt: string;
  answer: number;
  choices: number[];
  op: Exclude<MathOp, 'mixed'>;
  a: number;
  b: number;
  hint: string;
}

export interface MathGeneratorOptions {
  op: MathOp;
  tier: AgeTier;
  focusTables?: number[]; // e.g. [7, 8] for multiplication/division
  rng?: () => number;
}

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function generateDistractors(
  answer: number,
  op: Exclude<MathOp, 'mixed'>,
  a: number,
  b: number,
  rng: () => number = Math.random,
): number[] {
  const candidates = new Set<number>();
  const addCandidate = (n: number) => {
    if (Number.isFinite(n) && n !== answer && Number.isInteger(n)) {
      if (answer >= 0 && n < 0) return;
      candidates.add(n);
    }
  };

  if (op === 'mul') {
    addCandidate(a * (b + 1));
    addCandidate(a * Math.max(1, b - 1));
    addCandidate((a + 1) * b);
    addCandidate(Math.max(1, a - 1) * b);
    addCandidate(answer + 10);
    addCandidate(answer - 10);
  } else if (op === 'div') {
    addCandidate(answer + 1);
    addCandidate(answer - 1);
    addCandidate(answer + 2);
    addCandidate(answer - 2);
    addCandidate(answer + 3);
  } else {
    addCandidate(answer + 1);
    addCandidate(answer - 1);
    addCandidate(answer + 2);
    addCandidate(answer - 2);
    addCandidate(answer + 10);
    addCandidate(answer - 10);
  }

  let spread = 1;
  while (candidates.size < 3) {
    addCandidate(answer + spread);
    addCandidate(answer - spread);
    spread++;
  }

  const list = Array.from(candidates);
  // Shuffle and pick 3 distractors
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  const choices = [answer, ...list.slice(0, 3)];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
}

export function generateMathProblem(opts: MathGeneratorOptions): MathProblem {
  const rng = opts.rng ?? Math.random;
  const actualOp: Exclude<MathOp, 'mixed'> =
    opts.op === 'mixed' ? pick(['add', 'sub', 'mul', 'div'], rng) : opts.op;

  let a = 0;
  let b = 0;
  let answer = 0;
  let prompt = '';
  let hint = '';

  if (actualOp === 'add') {
    if (opts.tier === 'kids8') {
      a = randInt(4, 35, rng);
      b = randInt(3, 25, rng);
    } else if (opts.tier === 'teens13') {
      a = randInt(15, 95, rng);
      b = randInt(12, 85, rng);
    } else {
      a = randInt(28, 195, rng);
      b = randInt(19, 145, rng);
    }
    answer = a + b;
    prompt = `${a} + ${b}`;
    hint = `Try breaking ${b} into tens and ones: ${a} + ${Math.floor(b / 10) * 10} + ${b % 10}.`;
  } else if (actualOp === 'sub') {
    if (opts.tier === 'kids8') {
      a = randInt(10, 50, rng);
      b = randInt(3, a - 1, rng);
    } else if (opts.tier === 'teens13') {
      a = randInt(20, 120, rng);
      b = randInt(12, 130, rng); // allows negative answers occasionally for 13+
    } else {
      a = randInt(35, 220, rng);
      b = randInt(25, 240, rng);
    }
    answer = a - b;
    prompt = `${a} − ${b}`;
    hint = a >= b
      ? `Count up from ${b} to ${a}, or subtract ${Math.floor(b / 10) * 10} then ${b % 10}.`
      : `Since ${b} > ${a}, find ${b} − ${a} and make it negative.`;
  } else if (actualOp === 'mul') {
    const tables = opts.focusTables && opts.focusTables.length > 0 ? opts.focusTables : null;
    if (tables) {
      a = pick(tables, rng);
      b = randInt(1, 12, rng);
    } else if (opts.tier === 'kids8') {
      a = randInt(2, 12, rng);
      b = randInt(2, 12, rng);
    } else if (opts.tier === 'teens13') {
      a = randInt(4, 15, rng);
      b = randInt(3, 14, rng);
    } else {
      a = randInt(6, 22, rng);
      b = randInt(4, 16, rng);
    }
    answer = a * b;
    prompt = `${a} × ${b}`;
    hint = `Think of ${a} × ${b} as (${a} × ${b - 1}) + ${a}.`;
  } else {
    // division with clean integer result
    const tables = opts.focusTables && opts.focusTables.length > 0 ? opts.focusTables : null;
    if (tables) {
      b = pick(tables, rng);
      answer = randInt(2, 12, rng);
    } else if (opts.tier === 'kids8') {
      b = randInt(2, 12, rng);
      answer = randInt(2, 12, rng);
    } else if (opts.tier === 'teens13') {
      b = randInt(3, 15, rng);
      answer = randInt(3, 15, rng);
    } else {
      b = randInt(4, 19, rng);
      answer = randInt(5, 21, rng);
    }
    a = b * answer;
    prompt = `${a} ÷ ${b}`;
    hint = `Ask yourself: ${b} times what equals ${a}?`;
  }

  // Canonical key for multiplication 1..12 facts so the Mastery Grid tracks them cleanly
  const itemKey =
    actualOp === 'mul' && a <= 12 && b <= 12
      ? `mul:${Math.min(a, b)}x${Math.max(a, b)}`
      : `${actualOp}:${a}_${b}`;

  return {
    itemKey,
    prompt,
    answer,
    choices: generateDistractors(answer, actualOp, a, b, rng),
    op: actualOp,
    a,
    b,
    hint,
  };
}

export function generateMathDeck(
  opts: MathGeneratorOptions,
  count: number,
): MathProblem[] {
  const deck: MathProblem[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (deck.length < count && guard < count * 10) {
    guard++;
    const prob = generateMathProblem(opts);
    if (!seen.has(prob.prompt) || guard > count * 5) {
      seen.add(prob.prompt);
      deck.push(prob);
    }
  }
  return deck;
}
