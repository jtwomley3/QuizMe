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
import { StandardCardView } from '../../src/components/PlayingCard';
import {
  DrawCount,
  SolitaireHint,
  SolitaireSource,
  SolitaireState,
  SolitaireTarget,
  canAutoCompleteSolitaire,
  createSolitaireGame,
  drawFromStock,
  findAutoTarget,
  findSolitaireHint,
  moveSolitaire,
  stepAutoCompleteSolitaire,
} from '../../src/activities/solitaire/solitaireEngine';
import { useProfiles } from '../../src/storage/ProfileContext';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type ScreenPhase = 'setup' | 'play';

const FOUNDATION_HINTS = ['♠', '♥', '♦', '♣'];

export default function SolitaireScreen() {
  const { activeProfile, logCompletedSession } = useProfiles();
  const { width: winWidth } = useWindowDimensions();

  const [drawCount, setDrawCount] = useState<DrawCount>(
    activeProfile?.tier === 'kids8' ? 1 : 3,
  );
  const [screenPhase, setScreenPhase] = useState<ScreenPhase>('setup');

  const [state, setState] = useState<SolitaireState | null>(null);
  const [undoStack, setUndoStack] = useState<SolitaireState[]>([]);
  const [selected, setSelected] = useState<SolitaireSource | null>(null);
  const [hint, setHint] = useState<SolitaireHint | null>(null);
  const [autoCompleting, setAutoCompleting] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const loggedRef = useRef(false);

  const startNewDeal = (dc: DrawCount = drawCount) => {
    setState(createSolitaireGame(dc));
    setUndoStack([]);
    setSelected(null);
    setHint(null);
    setAutoCompleting(false);
    setElapsedSec(0);
    loggedRef.current = false;
    startTimeRef.current = Date.now();
    setScreenPhase('play');
  };

  // Timer
  useEffect(() => {
    if (screenPhase !== 'play' || !state || state.won) return;
    const t = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => clearInterval(t);
  }, [screenPhase, state?.won]);

  // Smooth Auto-Complete sweep
  useEffect(() => {
    if (!autoCompleting || !state || state.won) {
      if (autoCompleting && state?.won) setAutoCompleting(false);
      return;
    }
    const t = setTimeout(() => {
      setState((prev) => (prev ? stepAutoCompleteSolitaire(prev) : prev));
    }, 110);
    return () => clearTimeout(t);
  }, [autoCompleting, state]);

  // Log Win XP once
  useEffect(() => {
    if (!state || !state.won || loggedRef.current) return;
    loggedRef.current = true;
    hapticSuccess();
    const xp = drawCount === 3 ? 90 : 65;
    setXpEarned(xp);
    const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    logCompletedSession({
      activityId: 'solitaire',
      tier: activeProfile?.tier ?? 'kids8',
      score: 1,
      total: 1,
      xpEarned: xp,
      durationSec,
    });
  }, [state, drawCount, activeProfile, logCompletedSession]);

  // Adaptive card sizing across phones & tablets (7 columns across full width)
  const boardMaxW = Math.min(winWidth - 16, 720);
  const colGap = boardMaxW >= 540 ? 10 : 5;
  const cardW = Math.max(40, Math.floor((boardMaxW - colGap * 6) / 7));
  const cardH = Math.round(cardW * 1.42);
  const faceDownOffset = Math.max(10, Math.round(cardH * 0.17));
  const faceUpOffset = Math.max(20, Math.round(cardH * 0.31));

  const commitState = (next: SolitaireState) => {
    if (!state || next === state) return;
    setUndoStack((prev) => [...prev.slice(-40), state]);
    setState(next);
    setSelected(null);
    setHint(null);
  };

  const tryMoveOrAuto = (source: SolitaireSource) => {
    if (!state) return;

    // Clicking the already-selected source triggers Smart Auto-Move!
    const isSame =
      selected &&
      selected.zone === source.zone &&
      (source.zone === 'waste' ||
        (source.zone === 'foundation' &&
          selected.zone === 'foundation' &&
          source.pileIndex === selected.pileIndex) ||
        (source.zone === 'tableau' &&
          selected.zone === 'tableau' &&
          source.colIndex === selected.colIndex &&
          source.cardIndex === selected.cardIndex));

    if (isSame) {
      const auto = findAutoTarget(state, source);
      if (auto) {
        hapticSuccess();
        commitState(moveSolitaire(state, source, auto));
      } else {
        setSelected(null);
      }
      return;
    }

    // If something else was selected and user tapped a tableau column, try placing there first
    if (selected && source.zone === 'tableau') {
      const dest: SolitaireTarget = { zone: 'tableau', colIndex: source.colIndex };
      const moved = moveSolitaire(state, selected, dest);
      if (moved !== state) {
        hapticSuccess();
        commitState(moved);
        return;
      }
    }

    // Otherwise select this card/stack (or auto-move Aces straight up!)
    if (source.zone === 'waste' || source.zone === 'tableau') {
      const topCard =
        source.zone === 'waste'
          ? state.waste[state.waste.length - 1]
          : state.tableau[source.colIndex][source.cardIndex];
      const isSingleTop =
        source.zone === 'waste' ||
        source.cardIndex === state.tableau[source.colIndex].length - 1;
      if (topCard && topCard.rank === 1 && isSingleTop) {
        const auto = findAutoTarget(state, source);
        if (auto && auto.zone === 'foundation') {
          hapticSuccess();
          commitState(moveSolitaire(state, source, auto));
          return;
        }
      }
    }

    hapticTap();
    setSelected(source);
    setHint(null);
  };

  const handleFoundationTap = (pileIndex: number) => {
    if (!state) return;
    if (selected) {
      const moved = moveSolitaire(state, selected, { zone: 'foundation', pileIndex });
      if (moved !== state) {
        hapticSuccess();
        commitState(moved);
        return;
      }
    }
    if (state.foundations[pileIndex].length > 0) {
      tryMoveOrAuto({ zone: 'foundation', pileIndex });
    } else if (selected) {
      hapticError();
      setSelected(null);
    }
  };

  const handleEmptyColumnTap = (colIndex: number) => {
    if (!state || !selected) return;
    const moved = moveSolitaire(state, selected, { zone: 'tableau', colIndex });
    if (moved !== state) {
      hapticSuccess();
      commitState(moved);
    } else {
      hapticError();
      setSelected(null);
    }
  };

  const showAutoComplete = useMemo(
    () => (state ? canAutoCompleteSolitaire(state) : false),
    [state],
  );

  const formatTimer = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  if (screenPhase === 'setup' || !state) {
    return (
      <ScreenShell title="Solitaire" emoji="🃏">
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={Typography.h3}>Klondike Solitaire</Text>
            <Text style={styles.desc}>
              Build all 4 Foundation piles from Ace to King by suit! Tap a card to select it, tap a
              destination pile to move it—or tap the same card twice to Smart Auto-Move it!
            </Text>

            <Text style={styles.label}>DRAW MODE</Text>
            <ChipRow<'1' | '3'>
              value={String(drawCount) as '1' | '3'}
              onChange={(v) => setDrawCount(Number(v) as DrawCount)}
              accentColor={Colors.teal}
              accentShadow={Colors.tealDark}
              options={[
                { id: '1', label: 'Draw 1 (Classic)', emoji: '🃏' },
                { id: '3', label: 'Draw 3 (Challenge)', emoji: '🔥' },
              ]}
            />
          </PlayCard>

          <TactileButton
            title={`Deal Draw-${drawCount} Solitaire`}
            emoji="🃏"
            size="lg"
            color={Colors.teal}
            shadowColor={Colors.tealDark}
            onPress={() => startNewDeal(drawCount)}
          />
        </ScrollView>
      </ScreenShell>
    );
  }

  if (state.won) {
    return (
      <ScreenShell title="Solitaire" emoji="🃏">
        <SessionSummary
          title="Solitaire Cleared!"
          score={1}
          total={1}
          xpEarned={xpEarned}
          subtitle={`Draw ${state.drawCount} • Score ${state.score} • ${state.moves} moves in ${formatTimer(elapsedSec)}`}
          onPlayAgain={() => startNewDeal(drawCount)}
        />
      </ScreenShell>
    );
  }

  const visibleWaste = state.waste.slice(-Math.min(state.drawCount, state.waste.length));
  const isWasteSelected = selected?.zone === 'waste';
  const isWasteHinted = hint?.source !== 'stock' && hint?.source.zone === 'waste';

  return (
    <ScreenShell
      title="Solitaire"
      emoji="🃏"
      onBack={() => setScreenPhase('setup')}
      rightElement={
        <View style={styles.statBadge}>
          <Text style={styles.statBadgeText}>
            ⭐ {state.score} • ⏱ {formatTimer(elapsedSec)}
          </Text>
        </View>
      }
    >
      <View style={styles.feltRoot}>
        {/* Compact Action Bar */}
        <View style={[styles.toolbar, { maxWidth: boardMaxW }]}>
          <Pressable
            onPress={() => {
              if (undoStack.length === 0) return;
              hapticTap();
              setState(undoStack[undoStack.length - 1]);
              setUndoStack((u) => u.slice(0, -1));
              setSelected(null);
            }}
            disabled={undoStack.length === 0}
            style={[styles.toolBtn, undoStack.length === 0 && { opacity: 0.4 }]}
          >
            <Text style={styles.toolBtnText}>↩ Undo</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticTap();
              setHint(findSolitaireHint(state));
            }}
            style={styles.toolBtn}
          >
            <Text style={styles.toolBtnText}>💡 Hint</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticTap();
              startNewDeal(drawCount);
            }}
            style={styles.toolBtn}
          >
            <Text style={styles.toolBtnText}>🔁 New Deal</Text>
          </Pressable>

          <Text style={styles.movesText}>Moves: {state.moves}</Text>
        </View>

        {hint ? (
          <View style={styles.hintBanner}>
            <Text style={styles.hintText}>💡 {hint.description}</Text>
          </View>
        ) : null}

        {showAutoComplete ? (
          <View style={{ width: '100%', maxWidth: boardMaxW }}>
            <TactileButton
              title="Auto-Complete Remaining Cards!"
              emoji="✨"
              size="sm"
              color={Colors.gold}
              shadowColor={Colors.goldDark}
              textColor={Colors.ink}
              onPress={() => setAutoCompleting(true)}
            />
          </View>
        ) : null}

        {/* TOP ROW: Stock + Waste + 4 Foundations */}
        <View style={[styles.topRow, { width: boardMaxW, gap: colGap }]}>
          {/* Stock */}
          <Pressable
            onPress={() => {
              hapticTap();
              commitState(drawFromStock(state));
            }}
            style={[
              styles.slot,
              {
                width: cardW,
                height: cardH,
                backgroundColor: state.stock.length > 0 ? Colors.blue : 'rgba(255,255,255,0.14)',
                borderColor: hint?.source === 'stock' ? Colors.gold : 'rgba(255,255,255,0.4)',
                borderWidth: hint?.source === 'stock' ? 3 : 2,
              },
            ]}
          >
            <Text style={styles.stockText}>
              {state.stock.length > 0 ? `🦉\n${state.stock.length}` : '↻'}
            </Text>
          </Pressable>

          {/* Waste (fanned cleanly if Draw 3) */}
          <View style={{ width: cardW * 1.45, height: cardH, position: 'relative' }}>
            {visibleWaste.length === 0 ? (
              <View style={[styles.slot, { width: cardW, height: cardH }]} />
            ) : (
              visibleWaste.map((card, i) => {
                const isTop = i === visibleWaste.length - 1;
                return (
                  <View
                    key={card.id}
                    style={{
                      position: 'absolute',
                      left: i * Math.round(cardW * 0.22),
                      top: 0,
                    }}
                  >
                    <StandardCardView
                      card={card}
                      width={cardW}
                      height={cardH}
                      selected={isTop && isWasteSelected}
                      highlighted={isTop && isWasteHinted}
                      onPress={isTop ? () => tryMoveOrAuto({ zone: 'waste' }) : undefined}
                    />
                  </View>
                );
              })
            )}
          </View>

          <View style={{ flex: 1 }} />

          {/* 4 Foundations */}
          {state.foundations.map((pile, fIdx) => {
            const top = pile[pile.length - 1];
            const isSel = selected?.zone === 'foundation' && selected.pileIndex === fIdx;
            const isHintTarget =
              hint?.target?.zone === 'foundation' && hint.target.pileIndex === fIdx;
            return top ? (
              <StandardCardView
                key={fIdx}
                card={top}
                width={cardW}
                height={cardH}
                selected={isSel}
                highlighted={isHintTarget}
                onPress={() => handleFoundationTap(fIdx)}
              />
            ) : (
              <Pressable
                key={fIdx}
                onPress={() => handleFoundationTap(fIdx)}
                style={[
                  styles.slot,
                  {
                    width: cardW,
                    height: cardH,
                    borderColor: isHintTarget ? Colors.gold : 'rgba(255,255,255,0.4)',
                    borderWidth: isHintTarget ? 3 : 2,
                  },
                ]}
              >
                <Text style={styles.foundationPlaceholder}>{FOUNDATION_HINTS[fIdx]}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* TABLEAU: 7 Columns */}
        <ScrollView
          style={{ flex: 1, width: '100%' }}
          contentContainerStyle={styles.tableauScroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.tableauRow, { width: boardMaxW, gap: colGap }]}>
            {state.tableau.map((col, cIdx) => {
              let yOffset = 0;
              const positions = col.map((c, idx) => {
                const top = yOffset;
                if (idx < col.length - 1) {
                  yOffset += c.faceUp ? faceUpOffset : faceDownOffset;
                }
                return top;
              });
              const colHeight = col.length > 0 ? positions[col.length - 1] + cardH + 12 : cardH;
              const isEmptyHint =
                col.length === 0 &&
                hint?.target?.zone === 'tableau' &&
                hint.target.colIndex === cIdx;

              return (
                <View key={cIdx} style={{ width: cardW, minHeight: Math.max(cardH, colHeight) }}>
                  {col.length === 0 ? (
                    <Pressable
                      onPress={() => handleEmptyColumnTap(cIdx)}
                      style={[
                        styles.slot,
                        {
                          width: cardW,
                          height: cardH,
                          borderColor: isEmptyHint ? Colors.gold : 'rgba(255,255,255,0.35)',
                          borderWidth: isEmptyHint ? 3 : 2,
                        },
                      ]}
                    >
                      <Text style={styles.kingPlaceholder}>K</Text>
                    </Pressable>
                  ) : (
                    col.map((card, cardIdx) => {
                      const isSel =
                        selected?.zone === 'tableau' &&
                        selected.colIndex === cIdx &&
                        cardIdx >= selected.cardIndex;
                      const isHintSrc =
                        hint?.source !== 'stock' &&
                        hint?.source.zone === 'tableau' &&
                        hint.source.colIndex === cIdx &&
                        hint.source.cardIndex === cardIdx;
                      const isHintDest =
                        cardIdx === col.length - 1 &&
                        hint?.target?.zone === 'tableau' &&
                        hint.target.colIndex === cIdx;

                      return (
                        <View
                          key={card.id}
                          style={{ position: 'absolute', top: positions[cardIdx], left: 0 }}
                        >
                          <StandardCardView
                            card={card}
                            width={cardW}
                            height={cardH}
                            selected={isSel}
                            highlighted={isHintSrc || isHintDest}
                            onPress={
                              card.faceUp
                                ? () =>
                                    tryMoveOrAuto({
                                      zone: 'tableau',
                                      colIndex: cIdx,
                                      cardIndex: cardIdx,
                                    })
                                : undefined
                            }
                          />
                        </View>
                      );
                    })
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  setupWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  sectionCard: { gap: 12 },
  desc: { fontSize: 14, fontWeight: '600', color: Colors.inkSecondary, lineHeight: 20 },
  label: { ...Typography.label, color: Colors.inkSecondary, marginTop: 2 },
  statBadge: {
    backgroundColor: Colors.tealLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1.5,
    borderColor: Colors.teal,
  },
  statBadgeText: { fontSize: 11, fontWeight: '900', color: Colors.tealDark },
  feltRoot: {
    flex: 1,
    backgroundColor: '#237A4B',
    alignItems: 'center',
    paddingTop: 8,
    paddingHorizontal: 8,
    gap: 8,
  },
  toolbar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolBtn: {
    backgroundColor: 'rgba(0,0,0,0.24)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  toolBtnText: { fontSize: 12, fontWeight: '800', color: Colors.white },
  movesText: {
    marginLeft: 'auto',
    fontSize: 12,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.9)',
  },
  hintBanner: {
    backgroundColor: Colors.goldLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1.5,
    borderColor: Colors.goldDark,
  },
  hintText: { fontSize: 12, fontWeight: '900', color: Colors.ink },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slot: {
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.38)',
    backgroundColor: 'rgba(0,0,0,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockText: {
    fontSize: 14,
    fontWeight: '900',
    color: Colors.white,
    textAlign: 'center',
  },
  foundationPlaceholder: {
    fontSize: 22,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.45)',
  },
  kingPlaceholder: {
    fontSize: 18,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.35)',
  },
  tableauScroll: {
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 40,
  },
  tableauRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
});
