import { Platform } from 'react-native';
import {
  ActivityId,
  AgeTier,
  ChessGameRecord,
  FamilyProfile,
  MasteryRecord,
  SessionLog,
} from '../types';
import { Colors } from '../theme';

const WEB_STORAGE_KEY = 'quizme_offline_store_v1';

interface StoreSnapshot {
  activeProfileId: string | null;
  profiles: FamilyProfile[];
  mastery: MasteryRecord[];
  sessions: SessionLog[];
  chessGames: ChessGameRecord[];
}

function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayIsoDate(now = new Date()): string {
  const yest = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return todayIsoDate(yest);
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- Web Fallback (localStorage / memory) ----------
let memoryFallback: StoreSnapshot = {
  activeProfileId: null,
  profiles: [],
  mastery: [],
  sessions: [],
  chessGames: [],
};

function loadWebStore(): StoreSnapshot {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(WEB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreSnapshot;
        return {
          activeProfileId: parsed.activeProfileId ?? null,
          profiles: parsed.profiles ?? [],
          mastery: parsed.mastery ?? [],
          sessions: parsed.sessions ?? [],
          chessGames: parsed.chessGames ?? [],
        };
      }
    }
  } catch {
    // fall back to in-memory store
  }
  return memoryFallback;
}

function saveWebStore(data: StoreSnapshot): void {
  memoryFallback = data;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // ignore storage quota issues
  }
}

// ---------- Native SQLite Layer (expo-sqlite) ----------
let sqliteDbPromise: Promise<import('expo-sqlite').SQLiteDatabase> | null = null;

async function getSqliteDb(): Promise<import('expo-sqlite').SQLiteDatabase> {
  if (!sqliteDbPromise) {
    sqliteDbPromise = (async () => {
      const SQLite = await import('expo-sqlite');
      const db = await SQLite.openDatabaseAsync('quizme.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS app_meta (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT
        );
        CREATE TABLE IF NOT EXISTS profiles (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          avatar TEXT NOT NULL,
          color TEXT NOT NULL,
          tier TEXT NOT NULL,
          xp INTEGER NOT NULL DEFAULT 0,
          streak_days INTEGER NOT NULL DEFAULT 0,
          last_active_date TEXT,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS mastery (
          profile_id TEXT NOT NULL,
          activity_id TEXT NOT NULL,
          item_key TEXT NOT NULL,
          box INTEGER NOT NULL DEFAULT 1,
          correct_count INTEGER NOT NULL DEFAULT 0,
          attempt_count INTEGER NOT NULL DEFAULT 0,
          last_practiced_at INTEGER NOT NULL,
          next_review_at INTEGER NOT NULL,
          PRIMARY KEY (profile_id, activity_id, item_key)
        );
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY NOT NULL,
          profile_id TEXT NOT NULL,
          activity_id TEXT NOT NULL,
          tier TEXT NOT NULL,
          score INTEGER NOT NULL,
          total INTEGER NOT NULL,
          xp_earned INTEGER NOT NULL,
          duration_sec INTEGER NOT NULL,
          played_at INTEGER NOT NULL,
          meta TEXT
        );
        CREATE TABLE IF NOT EXISTS chess_games (
          id TEXT PRIMARY KEY NOT NULL,
          white_name TEXT NOT NULL,
          black_name TEXT NOT NULL,
          winner TEXT NOT NULL,
          reason TEXT NOT NULL,
          moves_count INTEGER NOT NULL,
          played_at INTEGER NOT NULL
        );
      `);
      return db;
    })();
  }
  return sqliteDbPromise;
}

const useWebStore = Platform.OS === 'web';

// ---------- Public Repository API ----------

export async function initializeStorage(): Promise<{
  profiles: FamilyProfile[];
  activeProfileId: string;
}> {
  let profiles = await listProfiles();
  if (profiles.length === 0) {
    const first = await createProfile({
      name: 'Explorer',
      avatar: '🦉',
      color: Colors.green,
      tier: 'kids8',
    });
    profiles = [first];
  }

  let activeId = await getActiveProfileId();
  if (!activeId || !profiles.some((p) => p.id === activeId)) {
    activeId = profiles[0].id;
    await setActiveProfileId(activeId);
  }

  return { profiles, activeProfileId: activeId };
}

export async function getActiveProfileId(): Promise<string | null> {
  if (useWebStore) {
    return loadWebStore().activeProfileId;
  }
  const db = await getSqliteDb();
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['active_profile_id'],
  );
  return row?.value ?? null;
}

export async function setActiveProfileId(id: string): Promise<void> {
  if (useWebStore) {
    const store = loadWebStore();
    store.activeProfileId = id;
    saveWebStore(store);
    return;
  }
  const db = await getSqliteDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)',
    ['active_profile_id', id],
  );
}

export async function listProfiles(): Promise<FamilyProfile[]> {
  if (useWebStore) {
    return [...loadWebStore().profiles].sort((a, b) => a.createdAt - b.createdAt);
  }
  const db = await getSqliteDb();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    avatar: string;
    color: string;
    tier: AgeTier;
    xp: number;
    streak_days: number;
    last_active_date: string | null;
    created_at: number;
  }>('SELECT * FROM profiles ORDER BY created_at ASC');

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    avatar: r.avatar,
    color: r.color,
    tier: r.tier,
    xp: r.xp,
    streakDays: r.streak_days,
    lastActiveDate: r.last_active_date,
    createdAt: r.created_at,
  }));
}

export async function createProfile(input: {
  name: string;
  avatar: string;
  color: string;
  tier: AgeTier;
}): Promise<FamilyProfile> {
  const profile: FamilyProfile = {
    id: generateId('prof'),
    name: input.name.trim() || 'Player',
    avatar: input.avatar,
    color: input.color,
    tier: input.tier,
    xp: 0,
    streakDays: 0,
    lastActiveDate: null,
    createdAt: Date.now(),
  };

  if (useWebStore) {
    const store = loadWebStore();
    store.profiles.push(profile);
    saveWebStore(store);
    return profile;
  }

  const db = await getSqliteDb();
  await db.runAsync(
    `INSERT INTO profiles (id, name, avatar, color, tier, xp, streak_days, last_active_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      profile.id,
      profile.name,
      profile.avatar,
      profile.color,
      profile.tier,
      profile.xp,
      profile.streakDays,
      profile.lastActiveDate,
      profile.createdAt,
    ],
  );
  return profile;
}

export async function updateProfile(
  id: string,
  patch: Partial<Pick<FamilyProfile, 'name' | 'avatar' | 'color' | 'tier'>>,
): Promise<void> {
  if (useWebStore) {
    const store = loadWebStore();
    store.profiles = store.profiles.map((p) =>
      p.id === id ? { ...p, ...patch, name: (patch.name ?? p.name).trim() || p.name } : p,
    );
    saveWebStore(store);
    return;
  }

  const db = await getSqliteDb();
  const existing = await db.getFirstAsync<{ name: string; avatar: string; color: string; tier: AgeTier }>(
    'SELECT name, avatar, color, tier FROM profiles WHERE id = ?',
    [id],
  );
  if (!existing) return;
  await db.runAsync(
    'UPDATE profiles SET name = ?, avatar = ?, color = ?, tier = ? WHERE id = ?',
    [
      (patch.name ?? existing.name).trim() || existing.name,
      patch.avatar ?? existing.avatar,
      patch.color ?? existing.color,
      patch.tier ?? existing.tier,
      id,
    ],
  );
}

export async function deleteProfile(id: string): Promise<void> {
  if (useWebStore) {
    const store = loadWebStore();
    store.profiles = store.profiles.filter((p) => p.id !== id);
    store.mastery = store.mastery.filter((m) => m.profileId !== id);
    store.sessions = store.sessions.filter((s) => s.profileId !== id);
    if (store.activeProfileId === id) {
      store.activeProfileId = store.profiles[0]?.id ?? null;
    }
    saveWebStore(store);
    return;
  }

  const db = await getSqliteDb();
  await db.runAsync('DELETE FROM mastery WHERE profile_id = ?', [id]);
  await db.runAsync('DELETE FROM sessions WHERE profile_id = ?', [id]);
  await db.runAsync('DELETE FROM profiles WHERE id = ?', [id]);
}

export async function upsertMastery(record: MasteryRecord): Promise<void> {
  if (useWebStore) {
    const store = loadWebStore();
    const idx = store.mastery.findIndex(
      (m) =>
        m.profileId === record.profileId &&
        m.activityId === record.activityId &&
        m.itemKey === record.itemKey,
    );
    if (idx >= 0) store.mastery[idx] = record;
    else store.mastery.push(record);
    saveWebStore(store);
    return;
  }

  const db = await getSqliteDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO mastery
     (profile_id, activity_id, item_key, box, correct_count, attempt_count, last_practiced_at, next_review_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.profileId,
      record.activityId,
      record.itemKey,
      record.box,
      record.correctCount,
      record.attemptCount,
      record.lastPracticedAt,
      record.nextReviewAt,
    ],
  );
}

export async function getMasteryForActivity(
  profileId: string,
  activityId: ActivityId,
): Promise<MasteryRecord[]> {
  if (useWebStore) {
    return loadWebStore().mastery.filter(
      (m) => m.profileId === profileId && m.activityId === activityId,
    );
  }
  const db = await getSqliteDb();
  const rows = await db.getAllAsync<{
    profile_id: string;
    activity_id: ActivityId;
    item_key: string;
    box: number;
    correct_count: number;
    attempt_count: number;
    last_practiced_at: number;
    next_review_at: number;
  }>(
    'SELECT * FROM mastery WHERE profile_id = ? AND activity_id = ?',
    [profileId, activityId],
  );
  return rows.map((r) => ({
    profileId: r.profile_id,
    activityId: r.activity_id,
    itemKey: r.item_key,
    box: r.box,
    correctCount: r.correct_count,
    attemptCount: r.attempt_count,
    lastPracticedAt: r.last_practiced_at,
    nextReviewAt: r.next_review_at,
  }));
}

export async function getAllMasteryForProfile(profileId: string): Promise<MasteryRecord[]> {
  if (useWebStore) {
    return loadWebStore().mastery.filter((m) => m.profileId === profileId);
  }
  const db = await getSqliteDb();
  const rows = await db.getAllAsync<{
    profile_id: string;
    activity_id: ActivityId;
    item_key: string;
    box: number;
    correct_count: number;
    attempt_count: number;
    last_practiced_at: number;
    next_review_at: number;
  }>('SELECT * FROM mastery WHERE profile_id = ?', [profileId]);
  return rows.map((r) => ({
    profileId: r.profile_id,
    activityId: r.activity_id,
    itemKey: r.item_key,
    box: r.box,
    correctCount: r.correct_count,
    attemptCount: r.attempt_count,
    lastPracticedAt: r.last_practiced_at,
    nextReviewAt: r.next_review_at,
  }));
}

export async function saveSessionLog(input: Omit<SessionLog, 'id' | 'playedAt'>): Promise<SessionLog> {
  const session: SessionLog = {
    ...input,
    id: generateId('sess'),
    playedAt: Date.now(),
  };

  const today = todayIsoDate();
  const yesterday = yesterdayIsoDate();

  if (useWebStore) {
    const store = loadWebStore();
    store.sessions.unshift(session);
    store.profiles = store.profiles.map((p) => {
      if (p.id !== session.profileId) return p;
      const nextStreak =
        p.lastActiveDate === today
          ? Math.max(1, p.streakDays)
          : p.lastActiveDate === yesterday
            ? p.streakDays + 1
            : 1;
      return {
        ...p,
        xp: p.xp + session.xpEarned,
        streakDays: nextStreak,
        lastActiveDate: today,
      };
    });
    saveWebStore(store);
    return session;
  }

  const db = await getSqliteDb();
  await db.runAsync(
    `INSERT INTO sessions (id, profile_id, activity_id, tier, score, total, xp_earned, duration_sec, played_at, meta)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      session.id,
      session.profileId,
      session.activityId,
      session.tier,
      session.score,
      session.total,
      session.xpEarned,
      session.durationSec,
      session.playedAt,
      session.meta ?? null,
    ],
  );

  const prof = await db.getFirstAsync<{ xp: number; streak_days: number; last_active_date: string | null }>(
    'SELECT xp, streak_days, last_active_date FROM profiles WHERE id = ?',
    [session.profileId],
  );
  if (prof) {
    const nextStreak =
      prof.last_active_date === today
        ? Math.max(1, prof.streak_days)
        : prof.last_active_date === yesterday
          ? prof.streak_days + 1
          : 1;
    await db.runAsync(
      'UPDATE profiles SET xp = ?, streak_days = ?, last_active_date = ? WHERE id = ?',
      [prof.xp + session.xpEarned, nextStreak, today, session.profileId],
    );
  }

  return session;
}

export async function getRecentSessions(profileId: string, limit = 30): Promise<SessionLog[]> {
  if (useWebStore) {
    return loadWebStore()
      .sessions.filter((s) => s.profileId === profileId)
      .sort((a, b) => b.playedAt - a.playedAt)
      .slice(0, limit);
  }
  const db = await getSqliteDb();
  const rows = await db.getAllAsync<{
    id: string;
    profile_id: string;
    activity_id: ActivityId;
    tier: AgeTier;
    score: number;
    total: number;
    xp_earned: number;
    duration_sec: number;
    played_at: number;
    meta: string | null;
  }>(
    'SELECT * FROM sessions WHERE profile_id = ? ORDER BY played_at DESC LIMIT ?',
    [profileId, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    profileId: r.profile_id,
    activityId: r.activity_id,
    tier: r.tier,
    score: r.score,
    total: r.total,
    xpEarned: r.xp_earned,
    durationSec: r.duration_sec,
    playedAt: r.played_at,
    meta: r.meta ?? undefined,
  }));
}

export async function saveChessGame(input: Omit<ChessGameRecord, 'id' | 'playedAt'>): Promise<ChessGameRecord> {
  const record: ChessGameRecord = {
    ...input,
    id: generateId('chess'),
    playedAt: Date.now(),
  };

  if (useWebStore) {
    const store = loadWebStore();
    store.chessGames.unshift(record);
    saveWebStore(store);
    return record;
  }

  const db = await getSqliteDb();
  await db.runAsync(
    `INSERT INTO chess_games (id, white_name, black_name, winner, reason, moves_count, played_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id,
      record.whiteName,
      record.blackName,
      record.winner,
      record.reason,
      record.movesCount,
      record.playedAt,
    ],
  );
  return record;
}

export async function listChessGames(limit = 20): Promise<ChessGameRecord[]> {
  if (useWebStore) {
    return [...loadWebStore().chessGames]
      .sort((a, b) => b.playedAt - a.playedAt)
      .slice(0, limit);
  }
  const db = await getSqliteDb();
  const rows = await db.getAllAsync<{
    id: string;
    white_name: string;
    black_name: string;
    winner: 'white' | 'black' | 'draw';
    reason: string;
    moves_count: number;
    played_at: number;
  }>('SELECT * FROM chess_games ORDER BY played_at DESC LIMIT ?', [limit]);

  return rows.map((r) => ({
    id: r.id,
    whiteName: r.white_name,
    blackName: r.black_name,
    winner: r.winner,
    reason: r.reason,
    movesCount: r.moves_count,
    playedAt: r.played_at,
  }));
}
