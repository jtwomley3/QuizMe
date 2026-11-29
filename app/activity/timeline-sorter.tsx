import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  SessionSummary,
  TactileButton,
  TierSelector,
} from '../../src/components/DuolingoUI';
import {
  TIMELINE_DECKS,
  TimelineDeckId,
  TimelineEvent,
  generateTimelineRound,
  scoreTimelineOrder,
} from '../../src/data/timelineEvents';
import { calculateSessionXp } from '../../src/engine/leitner';
import { useProfiles } from '../../src/storage/ProfileContext';
import { AgeTier } from '../../src/types';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type Phase = 'setup' | 'play' | 'summary';
const TOTAL_ROUNDS = 3;

export default function TimelineSorterScreen() {
  const { activeProfile, logCompletedSession } = useProfiles();

  const [tier, setTier] = useState<AgeTier>(activeProfile?.tier ?? 'kids8');
  const [deckId, setDeckId] = useState<TimelineDeckId>('mixed');
  const [phase, setPhase] = useState<Phase>('setup');

  const [round, setRound] = useState(0);
  const [cards, setCards] = useState<TimelineEvent[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [checkedResult, setCheckedResult] = useState<ReturnType<typeof scoreTimelineOrder> | null>(null);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [totalSlots, setTotalSlots] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  const loadRound = (t: AgeTier, d: TimelineDeckId) => {
    const { shuffled } = generateTimelineRound(d, t);
    setCards(shuffled);
    setSelectedIdx(null);
    setCheckedResult(null);
  };

  const startSession = () => {
    setRound(0);
    setTotalCorrect(0);
    setTotalSlots(0);
    startTimeRef.current = Date.now();
    loadRound(tier, deckId);
    setPhase('play');
  };

  const moveCard = (index: number, delta: -1 | 1) => {
    if (checkedResult) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= cards.length) return;
    hapticTap();
    setCards((prev) => {
      const copy = [...prev];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      return copy;
    });
    setSelectedIdx(null);
  };

  const tapCard = (index: number) => {
    if (checkedResult) return;
    hapticTap();
    if (selectedIdx === null) {
      setSelectedIdx(index);
    } else if (selectedIdx === index) {
      setSelectedIdx(null);
    } else {
      setCards((prev) => {
        const copy = [...prev];
        [copy[selectedIdx], copy[index]] = [copy[index], copy[selectedIdx]];
        return copy;
      });
      setSelectedIdx(null);
    }
  };

  const handleCheck = () => {
    if (checkedResult) return;
    const res = scoreTimelineOrder(cards);
    setCheckedResult(res);
    setTotalCorrect((c) => c + res.correctPositions);
    setTotalSlots((t) => t + res.total);
    if (res.isPerfect) hapticSuccess();
    else hapticError();
  };

  const nextRound = async () => {
    if (round + 1 >= TOTAL_ROUNDS) {
      const xp = calculateSessionXp(totalCorrect, Math.max(1, totalSlots));
      setXpEarned(xp);
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      await logCompletedSession({
        activityId: 'timeline-sorter',
        tier,
        score: totalCorrect,
        total: Math.max(1, totalSlots),
        xpEarned: xp,
        durationSec,
      });
      setPhase('summary');
      return;
    }
    setRound((r) => r + 1);
    loadRound(tier, deckId);
  };

  return (
    <ScreenShell
      title="Timeline Sorter"
      emoji="⏳"
      progress={phase === 'play' ? round / TOTAL_ROUNDS : undefined}
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={Typography.h3}>Sort History in Order!</Text>
            <Text style={styles.desc}>
              Arrange the events from Earliest (top) to Latest (bottom). Tap any two cards to swap
              them, or use the ▲ / ▼ arrows!
            </Text>

            <Text style={styles.label}>DIFFICULTY TIER</Text>
            <TierSelector value={tier} onChange={setTier} />

            <Text style={styles.label}>HISTORY DECK</Text>
            <ChipRow<TimelineDeckId>
              value={deckId}
              onChange={setDeckId}
              accentColor={Colors.pink}
              accentShadow={Colors.pinkDark}
              options={TIMELINE_DECKS}
            />
          </PlayCard>

          <TactileButton
            title="Start 3 Timeline Rounds"
            emoji="⏳"
            size="lg"
            color={Colors.pink}
            shadowColor={Colors.pinkDark}
            onPress={startSession}
          />
        </ScrollView>
      ) : phase === 'play' ? (
        <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
          <View style={styles.edgeBadgeRow}>
            <Text style={styles.roundText}>
              ROUND {round + 1} OF {TOTAL_ROUNDS}
            </Text>
            <View style={styles.edgeTag}>
              <Text style={styles.edgeTagText}>⬆️ EARLIEST FIRST</Text>
            </View>
          </View>

          <View style={styles.timelineList}>
            {cards.map((ev, idx) => {
              const isSelected = selectedIdx === idx;
              const isPosCorrect =
                checkedResult && checkedResult.chronological[idx]?.id === ev.id;
              return (
                <Pressable
                  key={ev.id}
                  onPress={() => tapCard(idx)}
                  style={[
                    styles.eventCard,
                    isSelected && styles.eventCardSelected,
                    checkedResult &&
                      (isPosCorrect ? styles.eventCardCorrect : styles.eventCardWrong),
                  ]}
                >
                  <View style={styles.slotNumber}>
                    <Text style={styles.slotNumberText}>{idx + 1}</Text>
                  </View>

                  <Text style={styles.eventEmoji}>{ev.emoji}</Text>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.eventTitle}>{ev.title}</Text>
                    {checkedResult ? (
                      <>
                        <Text style={styles.eventYear}>{ev.yearLabel}</Text>
                        <Text style={styles.eventSummary}>{ev.summary}</Text>
                      </>
                    ) : null}
                  </View>

                  {!checkedResult ? (
                    <View style={styles.arrowCol}>
                      <Pressable
                        onPress={() => moveCard(idx, -1)}
                        disabled={idx === 0}
                        style={[styles.arrowBtn, idx === 0 && styles.arrowDisabled]}
                      >
                        <Text style={styles.arrowText}>▲</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => moveCard(idx, 1)}
                        disabled={idx === cards.length - 1}
                        style={[styles.arrowBtn, idx === cards.length - 1 && styles.arrowDisabled]}
                      >
                        <Text style={styles.arrowText}>▼</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Text style={styles.checkIcon}>{isPosCorrect ? '✅' : '❌'}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.bottomEdgeWrap}>
            <View style={styles.edgeTag}>
              <Text style={styles.edgeTagText}>⬇️ LATEST LAST</Text>
            </View>
          </View>

          {checkedResult ? (
            <PlayCard style={styles.resultBox}>
              <Text style={styles.resultHeading}>
                {checkedResult.isPerfect
                  ? '🎉 Perfect Timeline!'
                  : `${checkedResult.correctPositions} of ${checkedResult.total} in the exact spot!`}
              </Text>
              {!checkedResult.isPerfect ? (
                <View style={styles.correctOrderList}>
                  <Text style={styles.label}>CORRECT CHRONOLOGICAL ORDER</Text>
                  {checkedResult.chronological.map((ev, i) => (
                    <Text key={ev.id} style={styles.correctOrderLine}>
                      {i + 1}. {ev.yearLabel} — {ev.title}
                    </Text>
                  ))}
                </View>
              ) : null}
              <TactileButton
                title={round + 1 >= TOTAL_ROUNDS ? 'See Results' : 'Next Timeline'}
                color={checkedResult.isPerfect ? Colors.green : Colors.pink}
                shadowColor={checkedResult.isPerfect ? Colors.greenDark : Colors.pinkDark}
                size="lg"
                onPress={nextRound}
              />
            </PlayCard>
          ) : (
            <TactileButton
              title="Check Chronological Order"
              emoji="✅"
              size="lg"
              color={Colors.green}
              shadowColor={Colors.greenDark}
              onPress={handleCheck}
            />
          )}
        </ScrollView>
      ) : (
        <SessionSummary
          score={totalCorrect}
          total={Math.max(1, totalSlots)}
          xpEarned={xpEarned}
          subtitle="Great historical detective work!"
          onPlayAgain={startSession}
        />
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  setupWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  sectionCard: { gap: 12 },
  desc: { fontSize: 14, fontWeight: '600', color: Colors.inkSecondary, lineHeight: 20 },
  label: { ...Typography.label, color: Colors.inkSecondary, marginTop: 2 },
  playWrap: { padding: Spacing.md, gap: 10, paddingBottom: 36 },
  edgeBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roundText: { ...Typography.label, color: Colors.inkSecondary },
  edgeTag: {
    backgroundColor: Colors.pinkLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1.5,
    borderColor: Colors.pink,
  },
  edgeTagText: { fontSize: 11, fontWeight: '900', color: Colors.pinkDark },
  bottomEdgeWrap: { alignItems: 'flex-end', marginBottom: 4 },
  timelineList: { gap: 8 },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.border,
    padding: 12,
  },
  eventCardSelected: {
    borderColor: Colors.blue,
    backgroundColor: Colors.blueLight,
  },
  eventCardCorrect: {
    borderColor: Colors.green,
    backgroundColor: Colors.greenLight,
  },
  eventCardWrong: {
    borderColor: Colors.red,
    backgroundColor: Colors.redLight,
  },
  slotNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: Colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotNumberText: { fontSize: 12, fontWeight: '900', color: Colors.ink },
  eventEmoji: { fontSize: 26 },
  eventTitle: { fontSize: 15, fontWeight: '800', color: Colors.ink },
  eventYear: { fontSize: 14, fontWeight: '900', color: Colors.blueDark, marginTop: 2 },
  eventSummary: { fontSize: 12, fontWeight: '600', color: Colors.inkSecondary, marginTop: 2, lineHeight: 16 },
  arrowCol: { gap: 4 },
  arrowBtn: {
    width: 30,
    height: 26,
    borderRadius: 8,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: Colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: { opacity: 0.3 },
  arrowText: { fontSize: 11, fontWeight: '900', color: Colors.ink },
  checkIcon: { fontSize: 20 },
  resultBox: { gap: 10 },
  resultHeading: { fontSize: 18, fontWeight: '900', color: Colors.ink, textAlign: 'center' },
  correctOrderList: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.md,
    padding: 10,
    gap: 4,
  },
  correctOrderLine: { fontSize: 13, fontWeight: '700', color: Colors.ink },
});
