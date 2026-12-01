import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  SessionSummary,
  TactileButton,
} from '../../src/components/DuolingoUI';
import { ROOK_SUIT_THEME, RookCardView } from '../../src/components/PlayingCard';
import { ROOK_COLORS, RookColor } from '../../src/engine/cards';
import {
  RookState,
  SEAT_NAMES,
  SeatIndex,
  collectCompletedTrick,
  confirmNestAndTrump,
  createRookMatch,
  dealRookHand,
  getLegalRookMoves,
  playRookCard,
  runAiBidStep,
  runAiPlayStep,
  submitRookBid,
} from '../../src/activities/rook/rookEngine';
import { useProfiles } from '../../src/storage/ProfileContext';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticSuccess, hapticTap } from '../../src/utils/haptics';

type MatchMode = 'single' | '300';
type ScreenPhase = 'setup' | 'play';

export default function RookScreen() {
  const { activeProfile, logCompletedSession } = useProfiles();
  const { width: winWidth } = useWindowDimensions();

  const [matchMode, setMatchMode] = useState<MatchMode>('300');
  const [screenPhase, setScreenPhase] = useState<ScreenPhase>('setup');
  const [state, setState] = useState<RookState | null>(null);
  const [selectedNestIds, setSelectedNestIds] = useState<string[]>([]);
  const [chosenTrump, setChosenTrump] = useState<RookColor>('red');
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const loggedRef = useRef(false);

  const startMatch = () => {
    const target = matchMode === 'single' ? 0 : 300;
    setSelectedNestIds([]);
    setChosenTrump('red');
    loggedRef.current = false;
    startTimeRef.current = Date.now();
    setState(createRookMatch(target));
    setScreenPhase('play');
  };

  // Drive AI bidding, AI card plays, and trick collection automatically
  useEffect(() => {
    if (screenPhase !== 'play' || !state) return;

    if (state.phase === 'bidding' && state.turnSeat !== 0) {
      const t = setTimeout(() => {
        setState((prev) => (prev ? runAiBidStep(prev) : prev));
      }, 650);
      return () => clearTimeout(t);
    }

    if (state.phase === 'playing' && state.turnSeat !== 0) {
      const t = setTimeout(() => {
        setState((prev) => (prev ? runAiPlayStep(prev) : prev));
      }, 650);
      return () => clearTimeout(t);
    }

    if (state.phase === 'trick-pause') {
      const t = setTimeout(() => {
        setState((prev) => (prev ? collectCompletedTrick(prev) : prev));
      }, 1150);
      return () => clearTimeout(t);
    }
  }, [screenPhase, state]);

  // Log completed Rook match XP
  useEffect(() => {
    if (!state || state.phase !== 'match-over' || loggedRef.current) return;
    loggedRef.current = true;
    const won = state.usScore >= state.themScore;
    const xp = won ? 75 : 40;
    setXpEarned(xp);
    const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    logCompletedSession({
      activityId: 'rook',
      tier: activeProfile?.tier ?? 'kids8',
      score: won ? 1 : 0,
      total: 1,
      xpEarned: xp,
      durationSec,
    });
  }, [state, activeProfile, logCompletedSession]);

  const legalIds = useMemo(() => {
    if (!state || state.phase !== 'playing' || state.turnSeat !== 0 || !state.trump) {
      return new Set<string>();
    }
    return new Set(getLegalRookMoves(state.hands[0], state.currentTrick, state.trump).map((c) => c.id));
  }, [state]);

  const cardWidth = Math.max(52, Math.min(72, Math.floor((Math.min(winWidth, 540) - 48) / 5.6)));
  const cardHeight = Math.round(cardWidth * 1.42);

  if (screenPhase === 'setup' || !state) {
    return (
      <ScreenShell title="Rook" emoji="🦅">
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={Typography.h3}>Partnership Rook (45-Card Deck)</Text>
            <Text style={styles.desc}>
              Team up with your AI Partner (North) against West & East! Bid for the 5-card Nest,
              name the Trump color, and win point cards: 1★ (15 pts), 14 & 10 (10 pts), 5 (5 pts),
              and the Rook Bird 🦅 (highest trump, 20 pts — 180 total per hand).
            </Text>

            <Text style={styles.label}>MATCH FORMAT</Text>
            <ChipRow<MatchMode>
              value={matchMode}
              onChange={setMatchMode}
              accentColor={Colors.red}
              accentShadow={Colors.redDark}
              options={[
                { id: '300', label: 'Full Match to 300', emoji: '🏆' },
                { id: 'single', label: 'Quick 1 Hand', emoji: '⚡' },
              ]}
            />
          </PlayCard>

          <TactileButton
            title="Deal Rook!"
            emoji="🦅"
            size="lg"
            color={Colors.red}
            shadowColor={Colors.redDark}
            onPress={startMatch}
          />
        </ScrollView>
      </ScreenShell>
    );
  }

  if (state.phase === 'match-over') {
    const won = state.usScore >= state.themScore;
    return (
      <ScreenShell title="Rook" emoji="🦅">
        <SessionSummary
          title={won ? 'Your Team Wins!' : 'Opponents Win!'}
          score={won ? 1 : 0}
          total={1}
          xpEarned={xpEarned}
          subtitle={`Final Score — You & Partner: ${state.usScore}  •  West & East: ${state.themScore}`}
          onPlayAgain={startMatch}
        />
      </ScreenShell>
    );
  }

  const playBySeat = (seat: SeatIndex) => state.currentTrick.find((p) => p.seat === seat)?.card;
  const minNextBid = state.highBid === 0 ? 100 : state.highBid + 5;

  const toggleNestCard = (cardId: string) => {
    hapticTap();
    setSelectedNestIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 5) return prev;
      return [...prev, cardId];
    });
  };

  return (
    <ScreenShell
      title={`Rook • Hand ${state.handNumber}`}
      emoji="🦅"
      onBack={() => setScreenPhase('setup')}
      rightElement={
        state.trump ? (
          <View
            style={[
              styles.trumpPill,
              {
                backgroundColor: ROOK_SUIT_THEME[state.trump].bg,
                borderColor: ROOK_SUIT_THEME[state.trump].border,
              },
            ]}
          >
            <Text style={styles.trumpPillText}>{state.trump.toUpperCase()}</Text>
          </View>
        ) : null
      }
    >
      <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
        {/* Scoreboard Strip */}
        <View style={styles.topStatsRow}>
          <View style={styles.teamBox}>
            <Text style={styles.teamLabel}>YOU & PARTNER</Text>
            <Text style={[styles.teamScore, { color: Colors.greenDark }]}>{state.usScore}</Text>
            <Text style={styles.teamHandPts}>Hand: {state.usTrickPoints} pts</Text>
          </View>
          <View style={styles.centerMeta}>
            <Text style={styles.metaLine}>
              {state.highBidder !== null
                ? `Bid: ${state.highBid} (${SEAT_NAMES[state.highBidder]})`
                : 'Bidding...'}
            </Text>
            <Text style={styles.metaSub}>
              {state.phase === 'playing' || state.phase === 'trick-pause'
                ? `Trick ${state.trickNumber} / 10`
                : state.phase === 'nest-discard'
                  ? 'Nest Discard'
                  : `Hand #${state.handNumber}`}
            </Text>
          </View>
          <View style={styles.teamBox}>
            <Text style={styles.teamLabel}>WEST & EAST</Text>
            <Text style={[styles.teamScore, { color: Colors.redDark }]}>{state.themScore}</Text>
            <Text style={styles.teamHandPts}>Hand: {state.themTrickPoints} pts</Text>
          </View>
        </View>

        {/* Status Message */}
        <PlayCard style={styles.statusCard}>
          <Text style={styles.statusText}>{state.statusMessage}</Text>
        </PlayCard>

        {/* Phase-Specific Center Area */}
        {state.phase === 'hand-over' && state.lastHandResult ? (
          <PlayCard style={styles.handOverCard}>
            <Text style={Typography.h3}>Hand {state.handNumber} Results</Text>
            <Text style={styles.handResultLine}>
              Bid: {state.lastHandResult.bidAmount} by{' '}
              {state.lastHandResult.bidTeam === 'us' ? 'You & Partner' : 'West & East'} —{' '}
              {state.lastHandResult.madeBid ? 'MADE! ✅' : 'SET! ❌'}
            </Text>
            <Text style={styles.handResultSub}>
              Nest Bonus (+{state.lastHandResult.nestPoints} pts) went to{' '}
              {state.lastHandResult.lastTrickWinnerTeam === 'us' ? 'Your Team' : 'Opponents'}.
            </Text>
            <View style={styles.deltaRow}>
              <Text style={[styles.deltaVal, { color: state.lastHandResult.usDelta >= 0 ? Colors.greenDark : Colors.redDark }]}>
                You: {state.lastHandResult.usDelta >= 0 ? '+' : ''}
                {state.lastHandResult.usDelta}
              </Text>
              <Text style={[styles.deltaVal, { color: state.lastHandResult.themDelta >= 0 ? Colors.greenDark : Colors.redDark }]}>
                Them: {state.lastHandResult.themDelta >= 0 ? '+' : ''}
                {state.lastHandResult.themDelta}
              </Text>
            </View>
            <TactileButton
              title="Deal Next Hand"
              emoji="🦅"
              size="lg"
              onPress={() => {
                setSelectedNestIds([]);
                setState((prev) => (prev ? dealRookHand(prev) : prev));
              }}
            />
          </PlayCard>
        ) : state.phase === 'bidding' ? (
          <PlayCard style={styles.bidCard}>
            <Text style={Typography.h3}>
              {state.turnSeat === 0 ? 'Your Turn to Bid' : `${SEAT_NAMES[state.turnSeat]} is thinking...`}
            </Text>
            <Text style={styles.bidSub}>
              Current High Bid: {state.highBid === 0 ? 'None (starts at 100)' : `${state.highBid} by ${SEAT_NAMES[state.highBidder!]}`}
            </Text>
            {state.turnSeat === 0 ? (
              <View style={styles.bidBtnRow}>
                {minNextBid <= 180 ? (
                  <TactileButton
                    title={`Bid ${minNextBid}`}
                    color={Colors.green}
                    shadowColor={Colors.greenDark}
                    style={{ flex: 1 }}
                    onPress={() => setState(submitRookBid(state, minNextBid))}
                  />
                ) : null}
                {minNextBid + 10 <= 180 ? (
                  <TactileButton
                    title={`Bid ${minNextBid + 10}`}
                    color={Colors.blue}
                    shadowColor={Colors.blueDark}
                    style={{ flex: 1 }}
                    onPress={() => setState(submitRookBid(state, minNextBid + 10))}
                  />
                ) : null}
                <TactileButton
                  title="Pass"
                  outline
                  style={{ flex: 0.9 }}
                  onPress={() => setState(submitRookBid(state, 'pass'))}
                />
              </View>
            ) : null}
          </PlayCard>
        ) : state.phase === 'nest-discard' ? (
          <PlayCard style={styles.nestCard}>
            <Text style={Typography.h3}>
              Select 5 Cards for the Nest ({selectedNestIds.length}/5)
            </Text>
            <Text style={styles.bidSub}>Tap 5 cards from your hand below, then pick Trump:</Text>
            <View style={styles.trumpPickRow}>
              {ROOK_COLORS.map((color) => {
                const active = chosenTrump === color;
                const theme = ROOK_SUIT_THEME[color];
                return (
                  <Pressable
                    key={color}
                    onPress={() => {
                      hapticTap();
                      setChosenTrump(color);
                    }}
                    style={[
                      styles.trumpChoice,
                      {
                        backgroundColor: active ? theme.bg : theme.light,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.trumpChoiceText,
                        { color: active ? Colors.white : theme.text },
                      ]}
                    >
                      {theme.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TactileButton
              title={`Confirm Nest & ${chosenTrump.toUpperCase()} Trump`}
              size="lg"
              disabled={selectedNestIds.length !== 5}
              onPress={() => {
                hapticSuccess();
                setState(confirmNestAndTrump(state, selectedNestIds, chosenTrump));
                setSelectedNestIds([]);
              }}
            />
          </PlayCard>
        ) : (
          /* Green Felt Trick Table */
          <View style={styles.feltTable}>
            {/* North (Partner) */}
            <View style={styles.seatSlot}>
              <Text style={styles.seatTag}>Partner ({state.hands[2].length})</Text>
              {playBySeat(2) ? (
                <RookCardView card={playBySeat(2)!} width={54} height={74} />
              ) : (
                <View style={styles.emptyTrickSlot} />
              )}
            </View>

            {/* West & East */}
            <View style={styles.middleRow}>
              <View style={styles.seatSlot}>
                <Text style={styles.seatTag}>West ({state.hands[1].length})</Text>
                {playBySeat(1) ? (
                  <RookCardView card={playBySeat(1)!} width={54} height={74} />
                ) : (
                  <View style={styles.emptyTrickSlot} />
                )}
              </View>
              <View style={styles.seatSlot}>
                <Text style={styles.seatTag}>East ({state.hands[3].length})</Text>
                {playBySeat(3) ? (
                  <RookCardView card={playBySeat(3)!} width={54} height={74} />
                ) : (
                  <View style={styles.emptyTrickSlot} />
                )}
              </View>
            </View>

            {/* South (You) */}
            <View style={styles.seatSlot}>
              {playBySeat(0) ? (
                <RookCardView card={playBySeat(0)!} width={54} height={74} />
              ) : (
                <View style={styles.emptyTrickSlot} />
              )}
              <Text style={styles.seatTag}>You</Text>
            </View>
          </View>
        )}

        {/* Your Hand */}
        <PlayCard style={styles.handCard}>
          <Text style={styles.label}>
            YOUR HAND ({state.hands[0].length} CARDS)
            {state.phase === 'playing' && state.turnSeat === 0 ? ' • TAP A CARD TO PLAY' : ''}
          </Text>
          <View style={styles.handWrap}>
            {state.hands[0].map((card) => {
              const isNestSelected =
                state.phase === 'nest-discard' && selectedNestIds.includes(card.id);
              const isPlayable =
                state.phase === 'playing' && state.turnSeat === 0 && legalIds.has(card.id);
              const isDimmed =
                state.phase === 'playing' && state.turnSeat === 0 && !legalIds.has(card.id);

              return (
                <RookCardView
                  key={card.id}
                  card={card}
                  width={cardWidth}
                  height={cardHeight}
                  selected={isNestSelected}
                  dimmed={isDimmed}
                  onPress={
                    state.phase === 'nest-discard'
                      ? () => toggleNestCard(card.id)
                      : isPlayable
                        ? () => {
                            hapticTap();
                            setState(playRookCard(state, card.id));
                          }
                        : undefined
                  }
                />
              );
            })}
          </View>
        </PlayCard>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  setupWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  sectionCard: { gap: 12 },
  desc: { fontSize: 14, fontWeight: '600', color: Colors.inkSecondary, lineHeight: 20 },
  label: { ...Typography.label, color: Colors.inkSecondary, marginTop: 2 },
  trumpPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 2,
  },
  trumpPillText: { fontSize: 11, fontWeight: '900', color: Colors.white },
  playWrap: { padding: Spacing.sm, gap: 10, paddingBottom: 36 },
  topStatsRow: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  teamBox: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.border,
    padding: 8,
    alignItems: 'center',
  },
  teamLabel: { fontSize: 9, fontWeight: '900', color: Colors.inkSecondary },
  teamScore: { fontSize: 22, fontWeight: '900' },
  teamHandPts: { fontSize: 11, fontWeight: '700', color: Colors.inkSecondary },
  centerMeta: {
    flex: 1.1,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.border,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaLine: { fontSize: 12, fontWeight: '900', color: Colors.ink, textAlign: 'center' },
  metaSub: { fontSize: 11, fontWeight: '700', color: Colors.inkSecondary, marginTop: 2 },
  statusCard: { paddingVertical: 8, paddingHorizontal: 12 },
  statusText: { fontSize: 14, fontWeight: '800', color: Colors.ink, textAlign: 'center' },
  bidCard: { gap: 10, alignItems: 'center' },
  bidSub: { fontSize: 13, fontWeight: '700', color: Colors.inkSecondary, textAlign: 'center' },
  bidBtnRow: { flexDirection: 'row', gap: 8, width: '100%' },
  nestCard: { gap: 10 },
  trumpPickRow: { flexDirection: 'row', gap: 8 },
  trumpChoice: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderBottomWidth: 4,
    alignItems: 'center',
  },
  trumpChoiceText: { fontSize: 12, fontWeight: '900' },
  feltTable: {
    backgroundColor: '#2E7D4F',
    borderRadius: Radii.lg,
    borderWidth: 3,
    borderColor: '#1E5635',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  middleRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  seatSlot: { alignItems: 'center', gap: 4 },
  seatTag: { fontSize: 11, fontWeight: '900', color: 'rgba(255,255,255,0.92)' },
  emptyTrickSlot: {
    width: 54,
    height: 74,
    borderRadius: 10,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.3)',
  },
  handOverCard: { gap: 10, alignItems: 'center' },
  handResultLine: { fontSize: 15, fontWeight: '800', color: Colors.ink, textAlign: 'center' },
  handResultSub: { fontSize: 13, fontWeight: '600', color: Colors.inkSecondary, textAlign: 'center' },
  deltaRow: { flexDirection: 'row', gap: 24 },
  deltaVal: { fontSize: 20, fontWeight: '900' },
  handCard: { gap: 10 },
  handWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    paddingTop: 6,
  },
});
