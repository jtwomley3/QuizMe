import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  SessionSummary,
  TactileButton,
} from '../../src/components/DuolingoUI';
import { PlayNineCardView } from '../../src/components/PlayingCard';
import {
  PlayNinePlayer,
  PlayNineState,
  createPlayNineMatch,
  dealPlayNineHole,
  discardHeldCard,
  drawFromPile,
  flipAfterDiscard,
  flipInitialCard,
  runPlayNineAiTurn,
  scorePlayNineHand,
  skipLastCardFlip,
  swapHeldCard,
} from '../../src/activities/play-nine/playNineEngine';
import { useProfiles } from '../../src/storage/ProfileContext';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type Mode = 'bots' | 'pass';
type Phase = 'setup' | 'play';
type SeatPos = 'bottom' | 'left' | 'top' | 'right';

const BOT_NAMES = ['Birdie Bot', 'Eagle AI', 'Fairway Bot'];

function seatPositionFor(playerIndex: number, totalPlayers: number): SeatPos {
  if (playerIndex === 0) return 'bottom';
  if (totalPlayers === 2) return 'top';
  if (totalPlayers === 3) {
    return playerIndex === 1 ? 'left' : 'top';
  }
  // 4 players clockwise: Bottom -> Left -> Top -> Right
  if (playerIndex === 1) return 'left';
  if (playerIndex === 2) return 'top';
  return 'right';
}

function rotationForSeat(pos: SeatPos, rotateForTabletop: boolean): number {
  if (!rotateForTabletop) return 0;
  if (pos === 'top') return 180;
  if (pos === 'left') return 90;
  if (pos === 'right') return 270;
  return 0;
}

export default function PlayNineScreen() {
  const { activeProfile, profiles, logCompletedSession } = useProfiles();
  const { width: winWidth, height: winHeight } = useWindowDimensions();

  const [mode, setMode] = useState<Mode>('bots');
  const [playerCount, setPlayerCount] = useState<'2' | '3' | '4'>('2');
  const [holesCount, setHolesCount] = useState<'3' | '9'>('3');
  const [phase, setPhase] = useState<Phase>('setup');
  const [state, setState] = useState<PlayNineState | null>(null);
  const [tableArea, setTableArea] = useState<{ width: number; height: number } | null>(null);
  const [showAllHandsModal, setShowAllHandsModal] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const loggedRef = useRef(false);

  // Keep screen awake during active Play Nine matches (especially tabletop play on tablets)
  useEffect(() => {
    const tag = 'play-nine';
    if (phase === 'play' && state && state.step !== 'match-over') {
      activateKeepAwakeAsync(tag).catch(() => {});
    } else {
      deactivateKeepAwake(tag).catch(() => {});
    }
    return () => {
      deactivateKeepAwake(tag).catch(() => {});
    };
  }, [phase, state?.step]);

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
    setShowAllHandsModal(false);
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

  const handleTableLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setTableArea((prev) =>
        prev && Math.abs(prev.width - width) < 2 && Math.abs(prev.height - height) < 2
          ? prev
          : { width, height },
      );
    }
  };

  const handleCardTapForPlayer = (playerIndex: number, cardIndex: number) => {
    if (!state) return;
    if (playerIndex !== state.currentPlayerIdx) return;
    const cur = state.players[playerIndex];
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

  const availW = tableArea ? tableArea.width : winWidth - 16;
  const availH = tableArea ? tableArea.height : winHeight - 100;
  const numPlayers = state?.players.length ?? Number(playerCount);

  // Determine layout mode based on player count, mode, and real screen space:
  // - 2 players: Tabletop around the draw/discard piles fits on phones & tablets!
  // - 3-4 players multi-human: Full 4-sided rotated tabletop on tablets/wide screens (>= 600px wide & >= 560px tall);
  //   automatically switches to Pass-Around single-hand view (with "View All Hands" button) on compact phone screens!
  // - 3-4 players vs Bots: Full around-the-table felt arena (4-sided on tablets, top-row 2x4 bots + bottom human on narrow phones).
  const isMultiHuman = mode === 'pass';
  const canFitFourSidedTabletop = availW >= 600 && availH >= 560;
  const canFitTwoPlayerTabletop = availW >= 300 && availH >= 500;
  const useMultiHumanPassFallback =
    isMultiHuman &&
    ((numPlayers === 2 && !canFitTwoPlayerTabletop) ||
      (numPlayers >= 3 && !canFitFourSidedTabletop));
  const useFourSidedTable = numPlayers >= 3 && canFitFourSidedTabletop;

  // Dynamic card sizing: active player is magnified while inactive players slightly shrink
  const sizing = useMemo(() => {
    if (useMultiHumanPassFallback) {
      const cw = Math.max(60, Math.min(92, Math.floor((Math.min(availW - 28, 430) - 24) / 4)));
      return {
        activeCardW: cw,
        inactiveCardW: Math.round(cw * 0.72),
        centerCardW: Math.max(58, Math.min(76, cw)),
      };
    }

    if (numPlayers === 2) {
      // Vertical budget: top pod + center piles + bottom pod
      const maxByWidth = Math.floor((Math.min(availW - 24, 520) - 30) / 4);
      const maxByHeight = Math.floor((availH - 210) / 4.4);
      const activeW = Math.max(54, Math.min(94, maxByWidth, Math.round(maxByHeight * 1.12)));
      const inactiveW = Math.max(40, Math.round(activeW * 0.72));
      const centerW = Math.max(54, Math.min(78, Math.round(activeW * 0.88)));
      return { activeCardW: activeW, inactiveCardW: inactiveW, centerCardW: centerW };
    }

    if (useFourSidedTable) {
      // 4-sided tablet/desktop arena: compute sizes so Left + Center + Right fits width AND Top + Middle + Bottom fits height
      const byW = Math.floor((availW - 230) / 5.4);
      const byH = Math.floor((availH - 180) / 6.2);
      const base = Math.max(42, Math.min(74, byW, byH));
      const activeW = Math.min(82, Math.round(base * 1.18));
      const inactiveW = Math.max(36, Math.round(base * 0.78));
      const centerW = Math.max(52, Math.min(72, Math.round(base * 0.96)));
      return { activeCardW: activeW, inactiveCardW: inactiveW, centerCardW: centerW };
    }

    // 3-4 players Solo vs Bots on a compact phone: compact 2x4 bot grids in top arena + large human 2x4 grid at bottom
    const humanW = Math.max(56, Math.min(82, Math.floor((Math.min(availW - 24, 420) - 26) / 4)));
    const botCols = numPlayers - 1; // 2 or 3 bots side-by-side
    const perBotW = Math.floor((availW - 12 - (botCols - 1) * 6) / botCols);
    const botCardW = Math.max(24, Math.min(44, Math.floor((perBotW - 18) / 4)));
    const centerW = Math.max(50, Math.min(66, Math.round(humanW * 0.85)));
    return { activeCardW: humanW, inactiveCardW: botCardW, centerCardW: centerW };
  }, [availW, availH, numPlayers, useFourSidedTable, useMultiHumanPassFallback]);

  if (phase === 'setup' || !state) {
    return (
      <ScreenShell title="Play Nine" emoji="⛳">
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={Typography.h3}>The Card Game of Golf</Text>
            <Text style={styles.desc}>
              Lowest score wins! Arrange 8 cards in a 2×4 grid—match vertical columns to cancel them
              to 0 points (two −5 Hole-in-One cards score −10!). Match 2, 3, or 4 columns of the same
              number for −10 / −15 / −20 bonuses.
            </Text>
            <View style={styles.ruleCallout}>
              <Text style={styles.ruleCalloutTitle}>⛳ Official Last-Card Rule</Text>
              <Text style={styles.ruleCalloutText}>
                When you have only 1 face-down card left and discard a card drawn from the deck, you
                may choose NOT to flip your last card—skipping your flip! The hole keeps going until
                someone flips their final card, giving everyone else one last turn.
              </Text>
            </View>

            <Text style={styles.label}>OPPONENTS</Text>
            <ChipRow<Mode>
              value={mode}
              onChange={setMode}
              accentColor={Colors.green}
              accentShadow={Colors.greenDark}
              options={[
                { id: 'bots', label: 'Solo vs. Bots', emoji: '🤖' },
                { id: 'pass', label: 'Tabletop / Pass & Play', emoji: '👨‍👩‍👧' },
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

  const topDiscard = state.discardPile[state.discardPile.length - 1];
  const activePlayer = state.players[state.currentPlayerIdx];
  const isActiveHuman = !activePlayer.isAI;
  const activeSeatPos = seatPositionFor(state.currentPlayerIdx, state.players.length);
  const centerRotation =
    isMultiHuman && !useMultiHumanPassFallback
      ? rotationForSeat(activeSeatPos, true)
      : 0;

  // Renders a single player's 2x4 card grid pod (magnified when active, shrunk when inactive, optionally rotated)
  const renderPlayerPod = (
    player: PlayNinePlayer,
    playerIdx: number,
    options: {
      cardW: number;
      rotationDeg: number;
      isActive: boolean;
      compact?: boolean;
      showTurnActions?: boolean;
    },
  ) => {
    const { cardW, rotationDeg, isActive, compact = false, showTurnActions = false } = options;
    const cardH = Math.round(cardW * 1.24);
    const gap = cardW <= 38 ? 2 : cardW <= 54 ? 4 : 6;
    const pad = compact ? 5 : 8;
    const score = scorePlayNineHand(player.cards, true);
    const canInteract =
      isActive &&
      !player.isAI &&
      state.step !== 'choose-draw' &&
      state.step !== 'hole-over';

    const showDiscardBtn =
      showTurnActions &&
      isActive &&
      !player.isAI &&
      state.step === 'resolve-drawn' &&
      !state.heldFromDiscard;
    const showSkipFlipBtn =
      showTurnActions &&
      isActive &&
      !player.isAI &&
      state.step === 'must-flip' &&
      state.canSkipFlip;
    const showFlipPrompt =
      showTurnActions &&
      isActive &&
      !player.isAI &&
      (state.step === 'flip-initial' || state.step === 'must-flip');

    const hasBottomStrip = showDiscardBtn || showSkipFlipBtn || showFlipPrompt;
    const podW = 4 * cardW + 3 * gap + pad * 2 + 4;
    const podH =
      2 * cardH +
      gap +
      (compact ? 22 : 28) +
      (hasBottomStrip ? 34 : 0) +
      pad * 2 +
      6;

    const isSideRotated = rotationDeg === 90 || rotationDeg === 270;

    const innerPod = (
      <View
        style={[
          styles.playerPod,
          {
            width: podW,
            padding: pad,
            gap,
          },
          isActive && styles.playerPodActive,
          rotationDeg !== 0 && { transform: [{ rotate: `${rotationDeg}deg` }] },
        ]}
      >
        {/* Header bar */}
        <View style={styles.podHeader}>
          <Text
            style={[
              styles.podName,
              { fontSize: compact ? 10 : isActive ? 14 : 12 },
              isActive && { color: Colors.goldLight },
            ]}
            numberOfLines={1}
          >
            {isActive ? '▶ ' : ''}
            {player.name}
          </Text>
          <Text
            style={[
              styles.podScore,
              { fontSize: compact ? 9 : 11 },
            ]}
            numberOfLines={1}
          >
            {score.total} pts (Tot {player.totalScore})
          </Text>
        </View>

        {/* 2x4 Grid */}
        <View style={{ flexDirection: 'row', gap, justifyContent: 'center' }}>
          {[0, 1, 2, 3].map((idx) => (
            <PlayNineCardView
              key={player.cards[idx].id}
              card={player.cards[idx]}
              width={cardW}
              height={cardH}
              matched={score.matchedColumns[idx]}
              selected={
                canInteract &&
                ((state.step === 'flip-initial' && !player.cards[idx].faceUp) ||
                  (state.step === 'must-flip' && !player.cards[idx].faceUp))
              }
              onPress={
                canInteract ? () => handleCardTapForPlayer(playerIdx, idx) : undefined
              }
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap, justifyContent: 'center' }}>
          {[4, 5, 6, 7].map((idx) => (
            <PlayNineCardView
              key={player.cards[idx].id}
              card={player.cards[idx]}
              width={cardW}
              height={cardH}
              matched={score.matchedColumns[idx - 4]}
              selected={
                canInteract &&
                ((state.step === 'flip-initial' && !player.cards[idx].faceUp) ||
                  (state.step === 'must-flip' && !player.cards[idx].faceUp))
              }
              onPress={
                canInteract ? () => handleCardTapForPlayer(playerIdx, idx) : undefined
              }
            />
          ))}
        </View>

        {/* Contextual turn buttons inside the active player's pod (always right-side-up for them!) */}
        {showDiscardBtn ? (
          <Pressable
            onPress={() => {
              hapticTap();
              setState(discardHeldCard(state));
            }}
            style={styles.podActionBtnOrange}
          >
            <Text style={styles.podActionText}>
              Discard {state.heldCard?.value}
              {player.cards.filter((c) => !c.faceUp).length === 1
                ? ' (Flip or Skip)'
                : ' & Flip 1'}
            </Text>
          </Pressable>
        ) : showSkipFlipBtn ? (
          <Pressable
            onPress={() => {
              hapticTap();
              setState(skipLastCardFlip(state));
            }}
            style={styles.podActionBtnBlue}
          >
            <Text style={styles.podActionText}>⏭️ Keep Last Card Hidden (Skip Flip)</Text>
          </Pressable>
        ) : showFlipPrompt ? (
          <Text style={styles.podHintLine}>
            {state.step === 'flip-initial'
              ? `Tap ${state.initialFlipsLeft} face-down card${state.initialFlipsLeft > 1 ? 's' : ''} to flip`
              : 'Tap 1 face-down card to flip'}
          </Text>
        ) : null}
      </View>
    );

    if (isSideRotated) {
      return (
        <View
          key={player.id}
          style={{
            width: podH,
            height: podW,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {innerPod}
        </View>
      );
    }

    return <View key={player.id}>{innerPod}</View>;
  };

  // Center Draw, Discard & Held Card Area
  const renderCenterPiles = () => {
    const cw = sizing.centerCardW;
    const ch = Math.round(cw * 1.26);
    const canDraw = isActiveHuman && state.step === 'choose-draw';

    return (
      <View
        style={[
          styles.centerPilesWrap,
          centerRotation !== 0 && { transform: [{ rotate: `${centerRotation}deg` }] },
        ]}
      >
        <Text style={styles.centerTurnNote} numberOfLines={2}>
          {state.lastAction}
        </Text>

        <View style={styles.pilesRow}>
          <View style={styles.pileBox}>
            <Text style={styles.pileLabel}>DRAW ({state.drawPile.length})</Text>
            <Pressable
              disabled={!canDraw}
              onPress={() => {
                hapticTap();
                setState(drawFromPile(state, false));
              }}
              style={[
                styles.deckButton,
                { width: cw, height: ch },
                canDraw && styles.pileReady,
              ]}
            >
              <Text style={{ fontSize: Math.round(cw * 0.4) }}>⛳</Text>
              <Text style={styles.deckBtnText}>DRAW</Text>
            </Pressable>
          </View>

          <View style={styles.pileBox}>
            <Text style={styles.pileLabel}>DISCARD</Text>
            {topDiscard ? (
              <PlayNineCardView
                card={topDiscard}
                width={cw}
                height={ch}
                selected={canDraw}
                onPress={
                  canDraw
                    ? () => {
                        hapticTap();
                        setState(drawFromPile(state, true));
                      }
                    : undefined
                }
              />
            ) : (
              <View style={[styles.emptyPile, { width: cw, height: ch }]} />
            )}
          </View>

          {state.heldCard ? (
            <View style={styles.pileBox}>
              <Text style={[styles.pileLabel, { color: Colors.gold }]}>IN HAND</Text>
              <PlayNineCardView card={state.heldCard} width={cw} height={ch} selected />
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  const renderBySeat = (pos: SeatPos) => {
    const idx = state.players.findIndex(
      (_, i) => seatPositionFor(i, state.players.length) === pos,
    );
    if (idx < 0) return null;
    const player = state.players[idx];
    const isActive = idx === state.currentPlayerIdx && state.step !== 'hole-over';
    const rot = rotationForSeat(pos, isMultiHuman && !useMultiHumanPassFallback);
    return renderPlayerPod(player, idx, {
      cardW: isActive ? sizing.activeCardW : sizing.inactiveCardW,
      rotationDeg: rot,
      isActive,
      compact: !isActive,
      showTurnActions: isActive,
    });
  };

  return (
    <SafeAreaView style={styles.feltSafe} edges={['top', 'bottom', 'left', 'right']}>
      {/* Compact Top Utility Strip */}
      <View style={styles.utilityBar}>
        <Pressable
          onPress={() => {
            hapticTap();
            setPhase('setup');
          }}
          style={styles.utilBtn}
        >
          <Text style={styles.utilBtnText}>← Setup</Text>
        </Pressable>

        <View style={styles.holePill}>
          <Text style={styles.holePillText}>
            ⛳ Hole {state.holeNumber}/{state.totalHoles}
            {state.finalTurnTriggerIdx !== null ? ' • FINAL TURN!' : ''}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            hapticTap();
            setShowAllHandsModal(true);
          }}
          style={styles.utilBtn}
        >
          <Text style={styles.utilBtnText}>👀 Hands</Text>
        </Pressable>
      </View>

      {/* Main Single Felt Table Playing Area */}
      <View style={styles.tableArena} onLayout={handleTableLayout}>
        {state.step === 'hole-over' ? (
          <ScrollView contentContainerStyle={styles.holeOverScroll} showsVerticalScrollIndicator={false}>
            <PlayCard style={styles.holeSummaryCard}>
              <Text style={Typography.h2}>Hole {state.holeNumber} Scorecard</Text>
              {state.players.map((p) => {
                const holePt = p.holeScores[p.holeScores.length - 1] ?? 0;
                const breakdown = scorePlayNineHand(p.cards, false);
                return (
                  <View key={p.id} style={styles.holePlayerBlock}>
                    <View style={styles.holeRow}>
                      <Text style={styles.holePlayerName}>{p.name}</Text>
                      <Text style={styles.holeScoreText}>
                        Hole: {holePt} pts {breakdown.bonus < 0 ? `(Bonus ${breakdown.bonus})` : ''} | Total: {p.totalScore}
                      </Text>
                    </View>
                    <View style={styles.miniGridWrap}>
                      <View style={styles.miniGridRow}>
                        {[0, 1, 2, 3].map((i) => (
                          <PlayNineCardView
                            key={p.cards[i].id}
                            card={p.cards[i]}
                            width={48}
                            height={58}
                            matched={breakdown.matchedColumns[i]}
                          />
                        ))}
                      </View>
                      <View style={styles.miniGridRow}>
                        {[4, 5, 6, 7].map((i) => (
                          <PlayNineCardView
                            key={p.cards[i].id}
                            card={p.cards[i]}
                            width={48}
                            height={58}
                            matched={breakdown.matchedColumns[i - 4]}
                          />
                        ))}
                      </View>
                    </View>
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
          </ScrollView>
        ) : useMultiHumanPassFallback ? (
          /* COMPACT PASS-AROUND MODE (small phone with 3-4 human players) */
          <View style={styles.passFallbackWrap}>
            <View style={styles.passHeaderStrip}>
              <Text style={styles.passBannerText}>
                Pass device to {activePlayer.name}
              </Text>
              <Pressable
                onPress={() => {
                  hapticTap();
                  setShowAllHandsModal(true);
                }}
                style={styles.viewOthersBtn}
              >
                <Text style={styles.viewOthersText}>👀 View Other Hands</Text>
              </Pressable>
            </View>

            {renderCenterPiles()}

            {renderPlayerPod(activePlayer, state.currentPlayerIdx, {
              cardW: sizing.activeCardW,
              rotationDeg: 0,
              isActive: true,
              showTurnActions: true,
            })}
          </View>
        ) : numPlayers === 2 ? (
          /* 2-PLAYER AROUND-THE-TABLE ARENA (Top vs Bottom around Draw/Discard) */
          <View style={styles.twoPlayerArena}>
            {renderBySeat('top')}
            {renderCenterPiles()}
            {renderBySeat('bottom')}
          </View>
        ) : useFourSidedTable ? (
          /* 3-4 PLAYER FULL 4-SIDED TABLETOP ARENA (Top, Left, Center, Right, Bottom) */
          <View style={styles.fourSidedArena}>
            <View style={styles.topRowSlot}>{renderBySeat('top')}</View>
            <View style={styles.middleArenaRow}>
              <View style={styles.sideSlot}>{renderBySeat('left')}</View>
              <View style={styles.centerSlot}>{renderCenterPiles()}</View>
              <View style={styles.sideSlot}>{renderBySeat('right')}</View>
            </View>
            <View style={styles.bottomRowSlot}>{renderBySeat('bottom')}</View>
          </View>
        ) : (
          /* 3-4 PLAYER SOLO VS BOTS ON COMPACT PHONE: ALL BOTS IN 2x4 GRIDS AT TOP AROUND CENTER PILES */
          <View style={styles.compactBotsArena}>
            <View style={styles.botsTopRow}>
              {state.players.slice(1).map((bot, i) => {
                const realIdx = i + 1;
                const isActive = realIdx === state.currentPlayerIdx;
                return renderPlayerPod(bot, realIdx, {
                  cardW: sizing.inactiveCardW,
                  rotationDeg: 0,
                  isActive,
                  compact: true,
                });
              })}
            </View>

            {renderCenterPiles()}

            {renderPlayerPod(state.players[0], 0, {
              cardW: sizing.activeCardW,
              rotationDeg: 0,
              isActive: state.currentPlayerIdx === 0,
              showTurnActions: state.currentPlayerIdx === 0,
            })}
          </View>
        )}
      </View>

      {/* VIEW ALL HANDS MODAL (especially handy in Pass-Around mode or checking exact totals) */}
      <Modal
        visible={showAllHandsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAllHandsModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <PlayCard style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={Typography.h3}>All Players’ Hands (Hole {state.holeNumber})</Text>
              <Pressable onPress={() => setShowAllHandsModal(false)} style={styles.closeModalBtn}>
                <Text style={styles.closeModalText}>✕</Text>
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              {state.players.map((p, idx) => {
                const sc = scorePlayNineHand(p.cards, true);
                const isTurn = idx === state.currentPlayerIdx;
                return (
                  <View
                    key={p.id}
                    style={[
                      styles.modalPlayerBox,
                      isTurn && { borderColor: Colors.green, backgroundColor: '#F3FFF0' },
                    ]}
                  >
                    <View style={styles.holeRow}>
                      <Text style={styles.holePlayerName}>
                        {isTurn ? '▶ ' : ''}
                        {p.name}
                      </Text>
                      <Text style={styles.holeScoreText}>
                        Visible: {sc.total} pts | Course Total: {p.totalScore}
                      </Text>
                    </View>
                    <View style={styles.miniGridWrap}>
                      <View style={styles.miniGridRow}>
                        {[0, 1, 2, 3].map((i) => (
                          <PlayNineCardView
                            key={p.cards[i].id}
                            card={p.cards[i]}
                            width={52}
                            height={64}
                            matched={sc.matchedColumns[i]}
                          />
                        ))}
                      </View>
                      <View style={styles.miniGridRow}>
                        {[4, 5, 6, 7].map((i) => (
                          <PlayNineCardView
                            key={p.cards[i].id}
                            card={p.cards[i]}
                            width={52}
                            height={64}
                            matched={sc.matchedColumns[i - 4]}
                          />
                        ))}
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <TactileButton
              title="Back to Table"
              onPress={() => setShowAllHandsModal(false)}
            />
          </PlayCard>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  setupWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  sectionCard: { gap: 12 },
  desc: { fontSize: 14, fontWeight: '600', color: Colors.inkSecondary, lineHeight: 20 },
  ruleCallout: {
    backgroundColor: Colors.greenLight,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.green,
    padding: 10,
    gap: 4,
  },
  ruleCalloutTitle: { fontSize: 13, fontWeight: '900', color: Colors.greenDark },
  ruleCalloutText: { fontSize: 12, fontWeight: '700', color: Colors.ink, lineHeight: 17 },
  label: { ...Typography.label, color: Colors.inkSecondary, marginTop: 2 },

  feltSafe: {
    flex: 1,
    backgroundColor: '#1F6B43',
  },
  utilityBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#165232',
    borderBottomWidth: 2,
    borderBottomColor: '#103D25',
  },
  utilBtn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  utilBtnText: { fontSize: 12, fontWeight: '800', color: Colors.white },
  holePill: {
    backgroundColor: Colors.goldLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: Colors.goldDark,
  },
  holePillText: { fontSize: 12, fontWeight: '900', color: Colors.ink },

  tableArena: {
    flex: 1,
    width: '100%',
    padding: 6,
  },
  twoPlayerArena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  fourSidedArena: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topRowSlot: { alignItems: 'center', justifyContent: 'center' },
  bottomRowSlot: { alignItems: 'center', justifyContent: 'center' },
  middleArenaRow: {
    flex: 1,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideSlot: { alignItems: 'center', justifyContent: 'center' },
  centerSlot: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },

  compactBotsArena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  botsTopRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 6,
  },

  passFallbackWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  passHeaderStrip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  passBannerText: { fontSize: 15, fontWeight: '900', color: Colors.white },
  viewOthersBtn: {
    backgroundColor: Colors.blue,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: Colors.blueDark,
  },
  viewOthersText: { fontSize: 12, fontWeight: '900', color: Colors.white },

  playerPod: {
    backgroundColor: 'rgba(13, 55, 33, 0.72)',
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
  },
  playerPodActive: {
    backgroundColor: 'rgba(20, 82, 48, 0.94)',
    borderColor: Colors.gold,
    borderWidth: 3,
    elevation: 4,
  },
  podHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  podName: {
    fontWeight: '900',
    color: Colors.white,
    flexShrink: 1,
  },
  podScore: {
    fontWeight: '800',
    color: 'rgba(255,255,255,0.85)',
  },
  podActionBtnOrange: {
    marginTop: 2,
    width: '100%',
    backgroundColor: Colors.orange,
    borderRadius: Radii.sm,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: Colors.orangeDark,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  podActionBtnBlue: {
    marginTop: 2,
    width: '100%',
    backgroundColor: Colors.blue,
    borderRadius: Radii.sm,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: Colors.blueDark,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  podActionText: {
    fontSize: 12,
    fontWeight: '900',
    color: Colors.white,
    textAlign: 'center',
  },
  podHintLine: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.goldLight,
    textAlign: 'center',
    marginTop: 2,
  },

  centerPilesWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    maxWidth: 340,
  },
  centerTurnNote: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.white,
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  pilesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: 12,
  },
  pileBox: { alignItems: 'center', gap: 3 },
  pileLabel: { fontSize: 9, fontWeight: '900', color: 'rgba(255,255,255,0.9)' },
  deckButton: {
    borderRadius: Radii.md - 2,
    backgroundColor: Colors.green,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.greenDark,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  pileReady: {
    borderColor: Colors.gold,
    borderWidth: 3,
  },
  deckBtnText: { fontSize: 10, fontWeight: '900', color: Colors.white },
  emptyPile: {
    borderRadius: Radii.md - 2,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.4)',
  },

  holeOverScroll: { padding: Spacing.sm, paddingBottom: 32 },
  holeSummaryCard: { gap: 12 },
  holePlayerBlock: {
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  holeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  holePlayerName: { fontSize: 15, fontWeight: '900', color: Colors.ink },
  holeScoreText: { fontSize: 12, fontWeight: '700', color: Colors.inkSecondary },
  miniGridWrap: { gap: 4, alignItems: 'center' },
  miniGridRow: { flexDirection: 'row', gap: 4 },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    maxHeight: '85%',
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  closeModalBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeModalText: { fontSize: 16, fontWeight: '900', color: Colors.ink },
  modalPlayerBox: {
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.border,
    padding: 10,
    gap: 8,
    backgroundColor: Colors.surfaceAlt,
  },
});
