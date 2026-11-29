import { ActivityId, MasteryRecord } from '../types';

/**
 * Review intervals (in milliseconds) per Leitner box (1..5).
 * Box 1: immediate / 10 min
 * Box 2: 1 day
 * Box 3: 3 days
 * Box 4: 7 days
 * Box 5: 21 days (mastered)
 */
const BOX_INTERVAL_MS: Record<number, number> = {
  1: 10 * 60 * 1000,
  2: 24 * 60 * 60 * 1000,
  3: 3 * 24 * 60 * 60 * 1000,
  4: 7 * 24 * 60 * 60 * 1000,
  5: 21 * 24 * 60 * 60 * 1000,
};

export const MAX_LEITNER_BOX = 5;
export const MASTERED_BOX_THRESHOLD = 4;

export function updateLeitnerRecord(
  existing: MasteryRecord | undefined,
  profileId: string,
  activityId: ActivityId,
  itemKey: string,
  isCorrect: boolean,
  now: number = Date.now(),
): MasteryRecord {
  const prevBox = existing ? existing.box : 1;
  const nextBox = isCorrect ? Math.min(MAX_LEITNER_BOX, prevBox + 1) : 1;
  const interval = BOX_INTERVAL_MS[nextBox] ?? BOX_INTERVAL_MS[1];

  return {
    profileId,
    activityId,
    itemKey,
    box: nextBox,
    correctCount: (existing?.correctCount ?? 0) + (isCorrect ? 1 : 0),
    attemptCount: (existing?.attemptCount ?? 0) + 1,
    lastPracticedAt: now,
    nextReviewAt: now + interval,
  };
}

/**
 * Selects a practice queue of item keys prioritizing:
 * 1. Items due for review in lower boxes (especially missed items in Box 1)
 * 2. Never-seen items (gradually introduced)
 * 3. Remaining items shuffled for variety
 */
export function selectPracticeQueue(
  allItemKeys: string[],
  records: Map<string, MasteryRecord>,
  count: number,
  now: number = Date.now(),
  rng: () => number = Math.random,
): string[] {
  if (allItemKeys.length === 0 || count <= 0) return [];

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const due: { key: string; box: number; overdue: number }[] = [];
  const unseen: string[] = [];
  const upcoming: { key: string; box: number }[] = [];

  for (const key of allItemKeys) {
    const rec = records.get(key);
    if (!rec) {
      unseen.push(key);
    } else if (rec.nextReviewAt <= now || rec.box === 1) {
      due.push({ key, box: rec.box, overdue: now - rec.nextReviewAt });
    } else {
      upcoming.push({ key, box: rec.box });
    }
  }

  // Sort due items: lowest box first, then most overdue
  due.sort((a, b) => a.box - b.box || b.overdue - a.overdue);

  const selected: string[] = [];
  const take = (key: string) => {
    if (selected.length < count && !selected.includes(key)) {
      selected.push(key);
    }
  };

  // Up to 60% due/weak items, intermixed with unseen items
  const dueKeys = due.map((d) => d.key);
  const unseenShuffled = shuffle(unseen);
  const upcomingShuffled = shuffle(upcoming.sort((a, b) => a.box - b.box).map((u) => u.key));

  const dueQuota = Math.ceil(count * 0.6);
  for (const k of dueKeys.slice(0, dueQuota)) take(k);
  for (const k of unseenShuffled) take(k);
  for (const k of dueKeys.slice(dueQuota)) take(k);
  for (const k of upcomingShuffled) take(k);

  return shuffle(selected);
}

export function isItemMastered(record: MasteryRecord | undefined): boolean {
  return !!record && record.box >= MASTERED_BOX_THRESHOLD;
}

export function computeMasteryPercent(
  totalItems: number,
  records: MasteryRecord[],
): number {
  if (totalItems <= 0) return 0;
  const mastered = records.filter((r) => isItemMastered(r)).length;
  return Math.round((Math.min(mastered, totalItems) / totalItems) * 100);
}

export function calculateSessionXp(score: number, total: number, streakBonus = 0): number {
  if (total <= 0) return 10;
  const accuracy = score / total;
  const base = Math.max(5, score * 10);
  const perfectBonus = accuracy === 1 && total >= 3 ? 25 : 0;
  return base + perfectBonus + streakBonus;
}
