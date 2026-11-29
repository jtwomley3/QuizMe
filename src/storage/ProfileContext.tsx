import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ActivityId,
  AgeTier,
  ChessGameRecord,
  FamilyProfile,
  MasteryRecord,
  SessionLog,
} from '../types';
import {
  createProfile as dbCreateProfile,
  deleteProfile as dbDeleteProfile,
  getAllMasteryForProfile,
  getMasteryForActivity,
  getRecentSessions,
  initializeStorage,
  listChessGames,
  listProfiles,
  saveChessGame,
  saveSessionLog,
  setActiveProfileId,
  updateProfile as dbUpdateProfile,
  upsertMastery,
} from './database';
import { updateLeitnerRecord } from '../engine/leitner';

interface ProfileContextValue {
  ready: boolean;
  profiles: FamilyProfile[];
  activeProfile: FamilyProfile | null;
  switchProfile: (id: string) => Promise<void>;
  addProfile: (input: { name: string; avatar: string; color: string; tier: AgeTier }) => Promise<FamilyProfile>;
  editProfile: (id: string, patch: Partial<Pick<FamilyProfile, 'name' | 'avatar' | 'color' | 'tier'>>) => Promise<void>;
  removeProfile: (id: string) => Promise<void>;
  recordItemResult: (activityId: ActivityId, itemKey: string, isCorrect: boolean) => Promise<void>;
  logCompletedSession: (input: {
    activityId: ActivityId;
    tier: AgeTier;
    score: number;
    total: number;
    xpEarned: number;
    durationSec: number;
    meta?: string;
  }) => Promise<void>;
  logChessMatch: (input: Omit<ChessGameRecord, 'id' | 'playedAt'>) => Promise<void>;
  loadMasteryMap: (activityId: ActivityId) => Promise<Map<string, MasteryRecord>>;
  loadAllMastery: () => Promise<MasteryRecord[]>;
  loadRecentSessions: (limit?: number) => Promise<SessionLog[]>;
  loadChessGames: (limit?: number) => Promise<ChessGameRecord[]>;
  refreshProfiles: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { profiles: initial, activeProfileId } = await initializeStorage();
      if (mounted) {
        setProfiles(initial);
        setActiveId(activeProfileId);
        setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const refreshProfiles = useCallback(async () => {
    const latest = await listProfiles();
    setProfiles(latest);
  }, []);

  const activeProfile = profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;

  const switchProfile = useCallback(async (id: string) => {
    await setActiveProfileId(id);
    setActiveId(id);
  }, []);

  const addProfile = useCallback(
    async (input: { name: string; avatar: string; color: string; tier: AgeTier }) => {
      const created = await dbCreateProfile(input);
      await setActiveProfileId(created.id);
      const latest = await listProfiles();
      setProfiles(latest);
      setActiveId(created.id);
      return created;
    },
    [],
  );

  const editProfile = useCallback(
    async (id: string, patch: Partial<Pick<FamilyProfile, 'name' | 'avatar' | 'color' | 'tier'>>) => {
      await dbUpdateProfile(id, patch);
      const latest = await listProfiles();
      setProfiles(latest);
    },
    [],
  );

  const removeProfile = useCallback(async (id: string) => {
    await dbDeleteProfile(id);
    const { profiles: latest, activeProfileId } = await initializeStorage();
    setProfiles(latest);
    setActiveId(activeProfileId);
  }, []);

  const loadMasteryMap = useCallback(
    async (activityId: ActivityId) => {
      if (!activeProfile) return new Map<string, MasteryRecord>();
      const rows = await getMasteryForActivity(activeProfile.id, activityId);
      return new Map(rows.map((r) => [r.itemKey, r]));
    },
    [activeProfile],
  );

  const recordItemResult = useCallback(
    async (activityId: ActivityId, itemKey: string, isCorrect: boolean) => {
      if (!activeProfile) return;
      const map = await loadMasteryMap(activityId);
      const updated = updateLeitnerRecord(
        map.get(itemKey),
        activeProfile.id,
        activityId,
        itemKey,
        isCorrect,
      );
      await upsertMastery(updated);
    },
    [activeProfile, loadMasteryMap],
  );

  const logCompletedSession = useCallback(
    async (input: {
      activityId: ActivityId;
      tier: AgeTier;
      score: number;
      total: number;
      xpEarned: number;
      durationSec: number;
      meta?: string;
    }) => {
      if (!activeProfile) return;
      await saveSessionLog({ ...input, profileId: activeProfile.id });
      await refreshProfiles();
    },
    [activeProfile, refreshProfiles],
  );

  const logChessMatch = useCallback(async (input: Omit<ChessGameRecord, 'id' | 'playedAt'>) => {
    await saveChessGame(input);
  }, []);

  const loadAllMastery = useCallback(async () => {
    if (!activeProfile) return [];
    return getAllMasteryForProfile(activeProfile.id);
  }, [activeProfile]);

  const loadRecentSessions = useCallback(
    async (limit = 30) => {
      if (!activeProfile) return [];
      return getRecentSessions(activeProfile.id, limit);
    },
    [activeProfile],
  );

  const loadChessGames = useCallback(async (limit = 20) => listChessGames(limit), []);

  return (
    <ProfileContext.Provider
      value={{
        ready,
        profiles,
        activeProfile,
        switchProfile,
        addProfile,
        editProfile,
        removeProfile,
        recordItemResult,
        logCompletedSession,
        logChessMatch,
        loadMasteryMap,
        loadAllMastery,
        loadRecentSessions,
        loadChessGames,
        refreshProfiles,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfiles(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfiles must be used within ProfileProvider');
  return ctx;
}
