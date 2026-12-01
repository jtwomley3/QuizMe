export type AgeTier = 'kids8' | 'teens13' | 'adults';

export const AGE_TIER_LABELS: Record<AgeTier, string> = {
  kids8: 'Kids (8+)',
  teens13: 'Teens (13+)',
  adults: 'Adults',
};

export const AGE_TIER_SHORT: Record<AgeTier, string> = {
  kids8: '8+',
  teens13: '13+',
  adults: 'Adult',
};

export type ActivityId =
  | 'math-flashcards'
  | 'state-capitals'
  | 'us-states-map'
  | 'world-map'
  | 'landmarks'
  | 'target-numbers'
  | 'time-and-money'
  | 'mini-sudoku'
  | 'timeline-sorter'
  | 'tabletop-chess'
  | 'play-nine'
  | 'rook'
  | 'solitaire';

export type ActivityCategory = 'flashcards' | 'maps' | 'puzzles' | 'history' | 'cards' | 'tabletop';

export interface FamilyProfile {
  id: string;
  name: string;
  avatar: string;
  color: string;
  tier: AgeTier;
  xp: number;
  streakDays: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  createdAt: number;
}

export interface MasteryRecord {
  profileId: string;
  activityId: ActivityId;
  itemKey: string;
  box: number; // Leitner box 1..5
  correctCount: number;
  attemptCount: number;
  lastPracticedAt: number;
  nextReviewAt: number;
}

export interface SessionLog {
  id: string;
  profileId: string;
  activityId: ActivityId;
  tier: AgeTier;
  score: number;
  total: number;
  xpEarned: number;
  durationSec: number;
  playedAt: number;
  meta?: string; // optional JSON details
}

export interface ActivityDefinition {
  id: ActivityId;
  title: string;
  shortTitle: string;
  subtitle: string;
  category: ActivityCategory;
  emoji: string;
  accentColor: string;
  accentShadow: string;
  route: string;
  isMultiplayer?: boolean;
}

export interface ChessGameRecord {
  id: string;
  whiteName: string;
  blackName: string;
  winner: 'white' | 'black' | 'draw';
  reason: string;
  movesCount: number;
  playedAt: number;
}
