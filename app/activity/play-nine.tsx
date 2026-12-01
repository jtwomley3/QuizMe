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
import { PlayNineCardView } from '../../src/components/PlayingCard';
import {
  PlayNineState,
  createPlayNineMatch,
  dealPlayNineHole,
  discardHeldCard,
  drawFromPile,
  flipAfterDiscard,
  flipInitialCard,
  runPlayNineAiTurn,
  scorePlayNineHand,
  swapHeldCard,
} from '../../src/activities/play-nine/playNineEngine';
import { useProfiles } from '../../src/storage/ProfileContext';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type Mode = 'bots' | 'pass';
type Phase = 'setup' | 'play';

const BOT_NAMES = ['Birdie Bot', 'Eagle AI', 'Fairway Bot'];

export default function PlayNineScreen() {
  const { activeProfile, profiles, logCompletedSession } = useProfiles();
  const { width: winWidth } = useWindowDimensions();

  const [mode, setMode] = useState<Mode>('bots');
  const [playerCount, setPlayerCount] = useState<'2' | '3' | '4'>('2');
  const [holesCount, setHolesCount] = useState<'3' | '9'>('3');
  const [phase, setPhase] = useState<Phase>('setup');
  const [state, setState] = useState<PlayNineState | null>(null);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const loggedRef = useRef(false);

  const startMatch = () => {
    const count = Number(playerCount);
    const specs: { name: string; isAI: boolean }[] = [];
    specs.push({ name: activeProfile?.name ?? 'Player 1', isAI: false });

    for (let i = 1; i < count; i++) {
      if (mode === 'bots') {
        specs.push({ name: BOT_NAMES[i - 1] ?? `Bot ${i}`, isAI: true });
      } else {
        const fam = profiles.filter((p) => p.id !== activeProfile?.id)[i - 1];
        specs.push({ name: fam?.name ?? `Player ${i + 1}`, isAI: false });
      }
    }

    loggedRef.current = false;
    startTimeRef.current = Date.now();
    setState(createPlayNineMatch(specs, Number(holesCount)));
    setPhase('play');
  };

  // Run AI turns smoothly with a short readable delay
  useEffect(() => {
    if (phase !== 'play' || !state) return;
    const cur = state.players[state.currentPlayerIdx];
    if (state.step === 'choose-draw' && cur?.isAI) {
      const timer = setTimeout(() => {
        setState((prev) => (prev ? runPlayNineAiTurn(prev) : prev));
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [phase, state]);

  // Log completed match XP once
  useEffect(() => {
    if (!state || state.step !== 'match-over' || loggedRef.current) return;
    loggedRef.current = true;
    const sorted = [...state.players].sort((a, b) => a.totalScore - b.totalScore);
    const humanWon = sorted[0]?.id === 'p_0';
    const xp = humanWon ? 60 : 35;
    setXpEarned(xp);
    const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    logCompletedSession({
      activityId: 'play-nine',
      tier: activeProfile?.tier ?? 'kids8',
      score: humanWon ? 1 : 0,
      total: 1,
      xpEarned: xp,
      durationSec,
    });
  }, [state, activeProfile, logCompletedSession]);

  const cardWidth = useMemo(() => {
    const maxGridW = Math.min(winWidth - 36, 460);
    return Math.max(60, Math.min(96, Math.floor((maxGridW - 24) / 4)));
  }, [winWidth]);
  const cardHeight = Math.round(cardWidth * 1.28);

  const handlePlayerCardTap = (cardIndex: number) => {
    if (!state) return;
    const cur = state.players[state.currentPlayerIdx];
    if (cur.isAI) return;

    if (state.step === 'flip-initial') {
      hapticTap();
      setState(flipInitialCard(state, cardIndex));
    } else if (state.step === 'resolve-drawn') {
      hapticSuccess();
      setState(swapHeldCard(state, cardIndex));
    } else if (state.step === 'must-flip') {
      if (cur.cards[cardIndex].faceUp) {
        hapticError();
        return;
      }
      hapticTap();
      setState(flipAfterDiscard(state, cardIndex));
    }
  };

  if (phase === 'setup' || !state) {
    return (
      <ScreenShell title="Play Nine" emoji="⛳">
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={Typography.h3}>The Card Game of Golf</Text>
            <Text style={styles.desc}>
              Lowest score wins! Match vertical columns to cancel them to 0 points. Look out for
              golden Hole-in-One (−5) cards and multi-column bonuses (−10 / −15 / −20)!
            </Text>

            <Text style={styles.label}>OPPONENTS</Text>
            <ChipRow<Mode>
              value={mode}
              onChange={setMode}
              accentColor={Colors.green}
              accentShadow={Colors.greenDark}
              options={[
                { id: 'bots', label: 'Solo vs. Bots', emoji: '🤖' },
                { id: 'pass', label: 'Pass & Play', emoji: '👨‍👩‍👧' },
              ]}
            />

            <Text style={styles.label}>PLAYERS</Text>
            <ChipRow<'2' | '3' | '4'>
              value={playerCount}
              onChange={setPlayerCount}
              accentColor={Colors.blue}
              accentShadow={Colors.blueDark}
              options={[
                { id: '2', label: '2 Players' },
                { id: '3', label: '3 Players' },
                { id: '4', label: '4 Players' },
              ]}
            />

            <Text style={styles.label}>COURSE LENGTH</Text>
            <ChipRow<'3' | '9'>
              value={holesCount}
              onChange={setHolesCount}
              accentColor={Colors.orange}
              accentShadow={Colors.orangeDark}
              options={[
                { id: '3', label: '3 Holes (Quick)' },
                { id: '9', label: '9 Holes (Full)' },
              ]}
            />
          </PlayCard>

          <TactileButton
            title="Tee Off!"
            emoji="⛳"
            size="lg"
            color={Colors.green}
            shadowColor={Colors.greenDark}
            onPress={startMatch}
          />
        </ScrollView>
      </ScreenShell>
    );
  }

  if (state.step === 'match-over') {
    const ranked = [...state.players].sort((a, b) => a.totalScore - b.totalScore);
    const winner = ranked[0];
    return (
      <ScreenShell title="Play Nine" emoji="⛳">
        <SessionSummary
          title={`${winner.name} Wins!`}
          score={winner.id === 'p_0' ? 1 : 0}
          total={1}
          xpEarned={xpEarned}
          subtitle={ranked.map((p, i) => `${i + 1}. ${p.name}: ${p.totalScore} pts`).join('  •  ')}
          onPlayAgain={startMatch}
        />
      </ScreenShell>
    );
  }

  // Determine which player's board is shown large at the bottom
  const focusedPlayerIdx =
    mode === 'bots' ? 0 : state.currentPlayerIdx;
  const focusedPlayer = state.players[focusedPlayerIdx];
  const currentPlayer = state.players[state.currentPlayerIdx];
  const isMyTurn = !currentPlayer.isAI && state.currentPlayerIdx === focusedPlayerIdx;
  const focusedScore = scorePlayNineHand(focusedPlayer.cards, true);
  const topDiscard = state.discardPile[state.discardPile.length - 1];

  return (
    <ScreenShell
      title={`Play Nine • Hole ${state.holeNumber}/${state.totalHoles}`}
      emoji="⛳"
      onBack={() => setPhase('setup')}
      rightElement={
        <View style={styles.holeBadge}>
          <Text style={styles.holeBadgeText}>
            ⛳ {state.holeNumber}/{state.totalHoles}
          </Text>
        </View>
      }
    >
      <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
        {/* Scoreboard / Opponents strip */}
        <View style={styles.scoreboardRow}>
          {state.players.map((p, idx) => {
            const active = idx === state.currentPlayerIdx && state.step !== 'hole-over';
            const visScore = scorePlayNineHand(p.cards, true).total;
            return (
              <View
                key={p.id}
                style={[styles.scorePill, active && styles.scorePillActive]}
              >
                <Text style={[styles.scorePillName, active && { color: Colors.white }]} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={[styles.scorePillVal, active && { color: Colors.white }]}>
                  Hole: {visScore} • Tot: {p.totalScore}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Action Banner */}
        <PlayCard style={styles.statusCard}>
          <Text style={styles.statusText}>{state.lastAction}</Text>
        </PlayCard>

        {state.step === 'hole-over' ? (
          <PlayCard style={styles.holeSummaryCard}>
            <Text style={Typography.h3}>Hole {state.holeNumber} Scorecard</Text>
            {state.players.map((p) => {
              const holePt = p.holeScores[p.holeScores.length - 1] ?? 0;
              return (
                <View key={p.id} style={styles.holeRow}>
                  <Text style={styles.holePlayerName}>{p.name}</Text>
                  <Text style={styles.holeScoreText}>
                    Hole: {holePt} pts  |  Total: {p.totalScore}
                  </Text>
                </View>
              );
            })}
            <TactileButton
              title={`Start Hole ${state.holeNumber + 1}`}
              emoji="⛳"
              size="lg"
              onPress={() => setState((prev) => (prev ? dealPlayNineHole(prev) : prev))}
            />
          </PlayCard>
        ) : (
          <>
            {/* Center Piles (Draw, Discard, Held Card) */}
            <View style={styles.pilesRow}>
              <View style={styles.pileBox}>
                <Text style={styles.pileLabel}>DRAW ({state.drawPile.length})</Text>
                <Pressable
                  disabled={!isMyTurn || state.step !== 'choose-draw'}
                  onPress={() => {
                    hapticTap();
                    setState(drawFromPile(state, false));
                  }}
                  style={[
                    styles.deckButton,
                    isMyTurn && state.step === 'choose-draw' && styles.pileReady,
                  ]}
                >
                  <Text style={{ fontSize: 28 }}>⛳</Text>
                  <Text style={styles.deckBtnText}>DRAW</Text>
                </Pressable>
              </View>

              <View style={styles.pileBox}>
                <Text style={styles.pileLabel}>DISCARD</Text>
                {topDiscard ? (
                  <PlayNineCardView
                    card={topDiscard}
                    width={72}
                    height={92}
                    selected={isMyTurn && state.step === 'choose-draw'}
                    onPress={
                      isMyTurn && state.step === 'choose-draw'
                        ? () => {
                            hapticTap();
                            setState(drawFromPile(state, true));
                          }
                        : undefined
                    }
                  />
                ) : (
                  <View style={styles.emptyPile} />
                )}
              </View>

              {state.heldCard ? (
                <View style={styles.pileBox}>
                  <Text style={[styles.pileLabel, { color: Colors.goldDark }]}>IN HAND</Text>
                  <PlayNineCardView card={state.heldCard} width={72} height={92} selected />
                </View>
              ) : null}
            </View>

            {isMyTurn && state.step === 'resolve-drawn' && !state.heldFromDiscard ? (
              <TactileButton
                title={`Discard ${state.heldCard?.value} & Flip 1 Face-Down Card`}
                size="sm"
                color={Colors.orange}
                shadowColor={Colors.orangeDark}
                onPress={() => {
                  hapticTap();
                  setState(discardHeldCard(state));
                }}
              />
            ) : null}
          </>
        )}

        {/* Active Player 2x4 Grid */}
        <PlayCard style={styles.boardCard}>
          <View style={styles.boardHeader}>
            <Text style={Typography.h3}>{focusedPlayer.name}’s Cards</Text>
            <Text style={styles.visiblePts}>
              Visible: {focusedScore.total} pts
              {focusedScore.bonus < 0 ? ` (Bonus ${focusedScore.bonus}!)` : ''}
            </Text>
          </View>

          <View style={styles.gridRow}>
            {[0, 1, 2, 3].map((idx) => (
              <PlayNineCardView
                key={focusedPlayer.cards[idx].id}
                card={focusedPlayer.cards[idx]}
                width={cardWidth}
                height={cardHeight}
                matched={focusedScore.matchedColumns[idx]}
                onPress={
                  isMyTurn && state.step !== 'choose-draw' && state.step !== 'hole-over'
                    ? () => handlePlayerCardTap(idx)
                    : undefined
                }
              />
            ))}
          </View>
          <View style={styles.gridRow}>
            {[4, 5, 6, 7].map((idx) => (
              <PlayNineCardView
                key={focusedPlayer.cards[idx].id}
                card={focusedPlayer.cards[idx]}
                width={cardWidth}
                height={cardHeight}
                matched={focusedScore.matchedColumns[idx - 4]}
                onPress={
                  isMyTurn && state.step !== 'choose-draw' && state.step !== 'hole-over'
                    ? () => handlePlayerCardTap(idx)
                    : undefined
                }
              />
            ))}
          </View>
        </PlayCard>

        {/* Compact Opponent Preview (in Solo vs Bots mode) */}
        {mode === 'bots' ? (
          <PlayCard style={styles.opponentsCard}>
            <Text style={styles.label}>OPPONENTS’ BOARDS</Text>
            {state.players.slice(1).map((opp) => (
              <View key={opp.id} style={styles.oppSection}>
                <Text style={styles.oppName}>
                  {opp.name} (Visible: {scorePlayNineHand(opp.cards, true).total} pts)
                </Text>
                <View style={styles.oppMiniGrid}>
                  {opp.cards.map((c) => (
                    <View
                      key={c.id}
                      style={[
                        styles.oppMiniCard,
                        { backgroundColor: c.faceUp ? Colors.surfaceAlt : Colors.green },
                      ]}
                    >
                      <Text
                        style={[
                          styles.oppMiniText,
                          !c.faceUp && { color: Colors.white },
                        ]}
                      >
                        {c.faceUp ? c.value : '?'}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </PlayCard>
        ) : null}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  setupWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  sectionCard: { gap: 12 },
  desc: { fontSize: 14, fontWeight: '600', color: Colors.inkSecondary, lineHeight: 20 },
  label: { ...Typography.label, color: Colors.inkSecondary, marginTop: 2 },
  holeBadge: {
    backgroundColor: Colors.greenLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1.5,
    borderColor: Colors.green,
  },
  holeBadgeText: { fontSize: 12, fontWeight: '900', color: Colors.greenDark },
  playWrap: { padding: Spacing.sm, gap: 10, paddingBottom: 36 },
  scoreboardRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  scorePill: {
    flex: 1,
    minWidth: 110,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.border,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  scorePillActive: {
    backgroundColor: Colors.green,
    borderColor: Colors.greenDark,
  },
  scorePillName: { fontSize: 13, fontWeight: '900', color: Colors.ink },
  scorePillVal: { fontSize: 11, fontWeight: '700', color: Colors.inkSecondary },
  statusCard: { paddingVertical: 10, paddingHorizontal: 12 },
  statusText: { fontSize: 14, fontWeight: '800', color: Colors.ink, textAlign: 'center' },
  holeSummaryCard: { gap: 10 },
  holeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  holePlayerName: { fontSize: 15, fontWeight: '800', color: Colors.ink },
  holeScoreText: { fontSize: 14, fontWeight: '700', color: Colors.inkSecondary },
  pilesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: 16,
    paddingVertical: 4,
  },
  pileBox: { alignItems: 'center', gap: 4 },
  pileLabel: { fontSize: 10, fontWeight: '900', color: Colors.inkSecondary },
  deckButton: {
    width: 72,
    height: 92,
    borderRadius: Radii.md - 2,
    backgroundColor: Colors.green,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.greenDark,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pileReady: {
    borderColor: Colors.goldDark,
    borderWidth: 3,
  },
  deckBtnText: { fontSize: 11, fontWeight: '900', color: Colors.white },
  emptyPile: {
    width: 72,
    height: 92,
    borderRadius: Radii.md - 2,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.borderDark,
  },
  boardCard: { gap: 10, alignItems: 'center' },
  boardHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  visiblePts: { fontSize: 13, fontWeight: '800', color: Colors.greenDark },
  gridRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  opponentsCard: { gap: 8 },
  oppSection: { gap: 4 },
  oppName: { fontSize: 13, fontWeight: '800', color: Colors.ink },
  oppMiniGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  oppMiniCard: {
    width: 34,
    height: 30,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  oppMiniText: { fontSize: 12, fontWeight: '900', color: Colors.ink },
});
