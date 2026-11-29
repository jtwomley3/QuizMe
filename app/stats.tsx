import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  PlayCard,
  ProgressBar,
  ScreenShell,
} from '../src/components/DuolingoUI';
import { InteractiveMap, MapFeature } from '../src/components/InteractiveMap';
import usMapData from '../src/data/usMapPaths.json';
import { ACTIVITY_MAP } from '../src/data/activities';
import { LANDMARKS } from '../src/data/landmarks';
import { US_STATES } from '../src/data/usStates';
import { isItemMastered } from '../src/engine/leitner';
import { useProfiles } from '../src/storage/ProfileContext';
import { AGE_TIER_LABELS, ChessGameRecord, MasteryRecord, SessionLog } from '../src/types';
import { Colors, Radii, Spacing, Typography } from '../src/theme';

export default function StatsScreen() {
  const { activeProfile, loadAllMastery, loadRecentSessions, loadChessGames } = useProfiles();

  const [mastery, setMastery] = useState<MasteryRecord[]>([]);
  const [sessions, setSessions] = useState<SessionLog[]>([]);
  const [chessGames, setChessGames] = useState<ChessGameRecord[]>([]);

  useEffect(() => {
    loadAllMastery().then(setMastery);
    loadRecentSessions(20).then(setSessions);
    loadChessGames(10).then(setChessGames);
  }, [activeProfile, loadAllMastery, loadRecentSessions, loadChessGames]);

  const byActivity = useMemo(() => {
    const grouped: Record<string, MasteryRecord[]> = {};
    for (const rec of mastery) {
      if (!grouped[rec.activityId]) grouped[rec.activityId] = [];
      grouped[rec.activityId].push(rec);
    }
    return grouped;
  }, [mastery]);

  const usMapColors = useMemo(() => {
    const mapRecs = byActivity['us-states-map'] ?? [];
    const capRecs = byActivity['state-capitals'] ?? [];
    const colors: Record<string, string> = {};
    for (const r of [...capRecs, ...mapRecs]) {
      if (isItemMastered(r)) colors[r.itemKey] = Colors.mapMastered;
      else if (!colors[r.itemKey] && r.attemptCount > 0) colors[r.itemKey] = Colors.mapLearning;
    }
    return colors;
  }, [byActivity]);

  const countMastered = (actId: string) =>
    (byActivity[actId] ?? []).filter((r) => isItemMastered(r)).length;

  const avgAccuracy = useMemo(() => {
    if (sessions.length === 0) return 0;
    const totalScore = sessions.reduce((s, r) => s + r.score, 0);
    const totalQ = sessions.reduce((s, r) => s + r.total, 0);
    return totalQ > 0 ? Math.round((totalScore / totalQ) * 100) : 0;
  }, [sessions]);

  if (!activeProfile) return null;

  const masteryBars = [
    { label: 'US State Capitals', done: countMastered('state-capitals'), total: US_STATES.length, color: Colors.blue },
    { label: 'US States on Map', done: countMastered('us-states-map'), total: US_STATES.length, color: Colors.teal },
    { label: 'World Countries', done: countMastered('world-map'), total: 168, color: Colors.purple },
    { label: 'Landmarks & Wonders', done: countMastered('landmarks'), total: LANDMARKS.length, color: Colors.orange },
    { label: 'Math Facts Mastered', done: countMastered('math-flashcards'), total: 78, color: Colors.green },
  ];

  return (
    <ScreenShell title="Progress & Mastery" emoji="📊">
      <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
        {/* Profile Overview */}
        <PlayCard style={styles.heroCard}>
          <View style={[styles.avatar, { backgroundColor: activeProfile.color }]}>
            <Text style={styles.avatarEmoji}>{activeProfile.avatar}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={Typography.h2}>{activeProfile.name}</Text>
            <Text style={styles.tierLabel}>{AGE_TIER_LABELS[activeProfile.tier]}</Text>
          </View>
        </PlayCard>

        <View style={styles.statRow}>
          <PlayCard style={styles.statBox}>
            <Text style={[styles.statVal, { color: Colors.goldDark }]}>{activeProfile.xp}</Text>
            <Text style={styles.statLbl}>TOTAL XP</Text>
          </PlayCard>
          <PlayCard style={styles.statBox}>
            <Text style={[styles.statVal, { color: Colors.orangeDark }]}>
              🔥 {activeProfile.streakDays}
            </Text>
            <Text style={styles.statLbl}>STREAK</Text>
          </PlayCard>
          <PlayCard style={styles.statBox}>
            <Text style={[styles.statVal, { color: Colors.greenDark }]}>{avgAccuracy}%</Text>
            <Text style={styles.statLbl}>ACCURACY</Text>
          </PlayCard>
        </View>

        {/* US Mastery Map */}
        <PlayCard style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={Typography.h3}>US States Mastery Map</Text>
            <Text style={styles.legend}>🟩 Mastered • 🟦 Practicing</Text>
          </View>
          <InteractiveMap
            features={usMapData.features as MapFeature[]}
            baseViewBox={usMapData.viewBox as [number, number, number, number]}
            featureColors={usMapColors}
            showSmallPins={false}
            height={200}
          />
        </PlayCard>

        {/* Mastery Progress Bars */}
        <PlayCard style={styles.sectionCard}>
          <Text style={Typography.h3}>Mastery Progress</Text>
          {masteryBars.map((item) => (
            <View key={item.label} style={styles.barRow}>
              <View style={styles.barHeader}>
                <Text style={styles.barLabel}>{item.label}</Text>
                <Text style={styles.barCount}>
                  {item.done} / {item.total}
                </Text>
              </View>
              <ProgressBar progress={item.done / Math.max(1, item.total)} color={item.color} height={12} />
            </View>
          ))}
        </PlayCard>

        {/* Recent Sessions */}
        <PlayCard style={styles.sectionCard}>
          <Text style={Typography.h3}>Recent Sessions</Text>
          {sessions.length === 0 ? (
            <Text style={styles.emptyText}>
              Complete any quiz or puzzle to start building your history!
            </Text>
          ) : (
            sessions.slice(0, 8).map((s) => {
              const act = ACTIVITY_MAP[s.activityId];
              return (
                <View key={s.id} style={styles.historyRow}>
                  <Text style={styles.historyEmoji}>{act?.emoji ?? '✨'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyTitle}>{act?.title ?? s.activityId}</Text>
                    <Text style={styles.historySub}>
                      Score {s.score}/{s.total} • {s.durationSec}s
                    </Text>
                  </View>
                  <View style={styles.xpPill}>
                    <Text style={styles.xpPillText}>+{s.xpEarned} XP</Text>
                  </View>
                </View>
              );
            })
          )}
        </PlayCard>

        {/* Tabletop Chess Log */}
        <PlayCard style={styles.sectionCard}>
          <Text style={Typography.h3}>Tabletop Chess Matches</Text>
          {chessGames.length === 0 ? (
            <Text style={styles.emptyText}>
              No finished 2-player chess matches yet. Challenge a family member!
            </Text>
          ) : (
            chessGames.map((g) => (
              <View key={g.id} style={styles.historyRow}>
                <Text style={styles.historyEmoji}>♟️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyTitle}>
                    {g.whiteName} vs. {g.blackName}
                  </Text>
                  <Text style={styles.historySub}>
                    {g.winner === 'draw'
                      ? `Draw (${g.reason})`
                      : `${g.winner === 'white' ? g.whiteName : g.blackName} won • ${g.reason}`}{' '}
                    • {g.movesCount} moves
                  </Text>
                </View>
              </View>
            ))
          )}
        </PlayCard>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.md, gap: 14, paddingBottom: 40 },
  heroCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  avatarEmoji: { fontSize: 30 },
  tierLabel: { fontSize: 14, fontWeight: '700', color: Colors.inkSecondary, marginTop: 2 },
  statRow: { flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6 },
  statVal: { fontSize: 22, fontWeight: '900' },
  statLbl: { ...Typography.label, color: Colors.inkSecondary, fontSize: 10, marginTop: 4 },
  sectionCard: { gap: 12 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  legend: { fontSize: 11, fontWeight: '700', color: Colors.inkSecondary },
  barRow: { gap: 6 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  barLabel: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  barCount: { fontSize: 13, fontWeight: '800', color: Colors.inkSecondary },
  emptyText: { fontSize: 13, fontWeight: '600', color: Colors.inkMuted },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  historyEmoji: { fontSize: 24 },
  historyTitle: { fontSize: 15, fontWeight: '800', color: Colors.ink },
  historySub: { fontSize: 12, fontWeight: '600', color: Colors.inkSecondary },
  xpPill: {
    backgroundColor: Colors.goldLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1.5,
    borderColor: Colors.gold,
  },
  xpPillText: { fontSize: 12, fontWeight: '900', color: Colors.ink },
});
