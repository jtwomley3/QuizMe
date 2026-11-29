import {
  calculateSessionXp,
  computeMasteryPercent,
  isItemMastered,
  selectPracticeQueue,
  updateLeitnerRecord,
} from '../src/engine/leitner';
import { MasteryRecord } from '../src/types';

describe('Leitner Spaced Repetition Engine', () => {
  it('promotes on correct answers up to box 5 and resets to box 1 on miss', () => {
    const now = 1_700_000_000_000;
    let rec = updateLeitnerRecord(undefined, 'p1', 'state-capitals', '06', true, now);
    expect(rec.box).toBe(2);
    expect(rec.correctCount).toBe(1);
    expect(rec.attemptCount).toBe(1);

    rec = updateLeitnerRecord(rec, 'p1', 'state-capitals', '06', true, now);
    expect(rec.box).toBe(3);
    rec = updateLeitnerRecord(rec, 'p1', 'state-capitals', '06', true, now);
    expect(rec.box).toBe(4);
    expect(isItemMastered(rec)).toBe(true);

    rec = updateLeitnerRecord(rec, 'p1', 'state-capitals', '06', true, now);
    expect(rec.box).toBe(5);
    rec = updateLeitnerRecord(rec, 'p1', 'state-capitals', '06', true, now);
    expect(rec.box).toBe(5);

    // Wrong answer resets to box 1
    rec = updateLeitnerRecord(rec, 'p1', 'state-capitals', '06', false, now);
    expect(rec.box).toBe(1);
    expect(isItemMastered(rec)).toBe(false);
    expect(rec.attemptCount).toBe(6);
  });

  it('prioritizes overdue/box-1 items ahead of future mastered items', () => {
    const now = 1_700_000_000_000;
    const records = new Map<string, MasteryRecord>([
      [
        'weak',
        {
          profileId: 'p1',
          activityId: 'state-capitals',
          itemKey: 'weak',
          box: 1,
          correctCount: 0,
          attemptCount: 2,
          lastPracticedAt: now - 1000,
          nextReviewAt: now - 500,
        },
      ],
      [
        'mastered',
        {
          profileId: 'p1',
          activityId: 'state-capitals',
          itemKey: 'mastered',
          box: 5,
          correctCount: 5,
          attemptCount: 5,
          lastPracticedAt: now - 1000,
          nextReviewAt: now + 999_999_999,
        },
      ],
    ]);

    const queue = selectPracticeQueue(['weak', 'unseen', 'mastered'], records, 2, now, () => 0.5);
    expect(queue).toContain('weak');
    expect(queue).toContain('unseen');
    expect(queue).not.toContain('mastered');
  });

  it('computes mastery percentage and session XP accurately', () => {
    const now = Date.now();
    const recs: MasteryRecord[] = [
      updateLeitnerRecord(
        updateLeitnerRecord(
          updateLeitnerRecord(undefined, 'p1', 'us-states-map', '01', true, now),
          'p1',
          'us-states-map',
          '01',
          true,
          now,
        ),
        'p1',
        'us-states-map',
        '01',
        true,
        now,
      ),
    ];
    expect(computeMasteryPercent(4, recs)).toBe(25);
    expect(calculateSessionXp(10, 10)).toBe(125); // 100 base + 25 perfect bonus
    expect(calculateSessionXp(7, 10)).toBe(70);
  });
});
