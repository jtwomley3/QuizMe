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
  ArithmeticOp,
  TargetPuzzle,
  applyOperation,
  formatTileNumber,
  generateTargetPuzzle,
} from '../../src/activities/target-numbers/targetEngine';
import { calculateSessionXp } from '../../src/engine/leitner';
import { useProfiles } from '../../src/storage/ProfileContext';
import { AgeTier } from '../../src/types';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type Phase = 'setup' | 'play' | 'summary';

interface TileItem {
  id: string;
  value: number;
}

const OPS: ArithmeticOp[] = ['+', '-', '×', '÷'];
const ROUND_COUNT = 5;

export default function TargetNumbersScreen() {
  const { activeProfile, logCompletedSession } = useProfiles();

  const [tier, setTier] = useState<AgeTier>(activeProfile?.tier ?? 'kids8');
  const [targetChoice, setTargetChoice] = useState<'auto' | '10' | '24' | '36'>('auto');
  const [phase, setPhase] = useState<Phase>('setup');

  const [puzzles, setPuzzles] = useState<TargetPuzzle[]>([]);
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [tiles, setTiles] = useState<TileItem[]>([]);
  const [history, setHistory] = useState<TileItem[][]>([]);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [selectedOp, setSelectedOp] = useState<ArithmeticOp | null>(null);
  const [stepsLog, setStepsLog] = useState<string[]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [puzzleWon, setPuzzleWon] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  const loadPuzzle = (p: TargetPuzzle) => {
    setTiles(p.numbers.map((value, i) => ({ id: `t_${i}`, value })));
    setHistory([]);
    setSelectedTileId(null);
    setSelectedOp(null);
    setStepsLog([]);
    setHintsUsed(0);
    setPuzzleWon(false);
    setErrorMsg('');
  };

  const startSession = () => {
    const customTarget = targetChoice === 'auto' ? undefined : Number(targetChoice);
    const list = Array.from({ length: ROUND_COUNT }, () =>
      generateTargetPuzzle(tier, customTarget),
    );
    setPuzzles(list);
    setPuzzleIdx(0);
    setSolvedCount(0);
    startTimeRef.current = Date.now();
    loadPuzzle(list[0]);
    setPhase('play');
  };

  const current = puzzles[puzzleIdx];

  const handleTileTap = (tile: TileItem) => {
    if (puzzleWon) return;
    setErrorMsg('');
    hapticTap();

    if (!selectedTileId) {
      setSelectedTileId(tile.id);
      return;
    }

    if (selectedTileId === tile.id) {
      setSelectedTileId(null);
      setSelectedOp(null);
      return;
    }

    if (!selectedOp) {
      // Switch selection to this tile
      setSelectedTileId(tile.id);
      return;
    }

    const first = tiles.find((t) => t.id === selectedTileId);
    if (!first) return;

    const result = applyOperation(first.value, selectedOp, tile.value);
    if (result === null || !Number.isFinite(result)) {
      hapticError();
      setErrorMsg('Cannot divide by zero!');
      return;
    }

    const nextTile: TileItem = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      value: result,
    };
    const nextTiles = [
      ...tiles.filter((t) => t.id !== first.id && t.id !== tile.id),
      nextTile,
    ];

    setHistory((prev) => [...prev, tiles]);
    setTiles(nextTiles);
    setStepsLog((prev) => [
      ...prev,
      `${formatTileNumber(first.value)} ${selectedOp} ${formatTileNumber(tile.value)} = ${formatTileNumber(result)}`,
    ]);
    setSelectedTileId(null);
    setSelectedOp(null);

    if (nextTiles.length === 1) {
      if (Math.abs(nextTiles[0].value - current.target) < 1e-6) {
        hapticSuccess();
        setPuzzleWon(true);
        setSolvedCount((c) => c + 1);
      } else {
        hapticError();
        setErrorMsg(
          `You got ${formatTileNumber(nextTiles[0].value)}, not ${current.target}. Tap Undo or Reset to try another way!`,
        );
      }
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || puzzleWon) return;
    hapticTap();
    const prev = history[history.length - 1];
    setTiles(prev);
    setHistory((h) => h.slice(0, -1));
    setStepsLog((s) => s.slice(0, -1));
    setSelectedTileId(null);
    setSelectedOp(null);
    setErrorMsg('');
  };

  const handleReset = () => {
    if (!current || puzzleWon) return;
    hapticTap();
    setTiles(current.numbers.map((value, i) => ({ id: `t_${i}`, value })));
    setHistory([]);
    setStepsLog([]);
    setSelectedTileId(null);
    setSelectedOp(null);
    setErrorMsg('');
  };

  const nextPuzzle = async () => {
    if (puzzleIdx + 1 >= puzzles.length) {
      const xp = calculateSessionXp(solvedCount, puzzles.length);
      setXpEarned(xp);
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      await logCompletedSession({
        activityId: 'target-numbers',
        tier,
        score: solvedCount,
        total: puzzles.length,
        xpEarned: xp,
        durationSec,
      });
      setPhase('summary');
      return;
    }
    const nextIdx = puzzleIdx + 1;
    setPuzzleIdx(nextIdx);
    loadPuzzle(puzzles[nextIdx]);
  };

  return (
    <ScreenShell
      title="Target Numbers"
      emoji="🎯"
      progress={phase === 'play' ? puzzleIdx / ROUND_COUNT : undefined}
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={Typography.h3}>How to Play</Text>
            <Text style={styles.howTo}>
              Use all 4 numbers with +, −, ×, ÷ to hit the target number! Tap a number, pick an
              operator, then tap a second number to combine them.
            </Text>

            <Text style={styles.label}>DIFFICULTY TIER</Text>
            <TierSelector value={tier} onChange={setTier} />

            <Text style={styles.label}>TARGET NUMBER</Text>
            <ChipRow<'auto' | '10' | '24' | '36'>
              value={targetChoice}
              onChange={setTargetChoice}
              accentColor={Colors.red}
              accentShadow={Colors.redDark}
              options={[
                { id: 'auto', label: 'Tier Auto', emoji: '✨' },
                { id: '10', label: 'Make 10' },
                { id: '24', label: 'Make 24' },
                { id: '36', label: 'Make 36' },
              ]}
            />
          </PlayCard>

          <TactileButton
            title="Start 5 Puzzles"
            emoji="🎯"
            size="lg"
            color={Colors.red}
            shadowColor={Colors.redDark}
            onPress={startSession}
          />
        </ScrollView>
      ) : phase === 'play' && current ? (
        <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
          {/* Target Banner */}
          <View style={styles.targetBanner}>
            <Text style={styles.targetLabel}>
              PUZZLE {puzzleIdx + 1} OF {puzzles.length} • MAKE THIS NUMBER
            </Text>
            <Text style={styles.targetBig}>{current.target}</Text>
          </View>

          {/* Number Tiles */}
          <View style={styles.tilesGrid}>
            {tiles.map((tile) => {
              const isSelected = selectedTileId === tile.id;
              return (
                <Pressable
                  key={tile.id}
                  onPress={() => handleTileTap(tile)}
                  style={[
                    styles.numTile,
                    isSelected && styles.numTileSelected,
                    puzzleWon && styles.numTileWon,
                  ]}
                >
                  <Text
                    style={[
                      styles.numTileText,
                      isSelected && { color: Colors.white },
                      puzzleWon && { color: Colors.white },
                    ]}
                  >
                    {formatTileNumber(tile.value)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Operator Row */}
          {!puzzleWon ? (
            <View style={styles.opsRow}>
              {OPS.map((op) => {
                const active = selectedOp === op;
                return (
                  <Pressable
                    key={op}
                    disabled={!selectedTileId}
                    onPress={() => {
                      hapticTap();
                      setSelectedOp(op);
                    }}
                    style={[
                      styles.opBtn,
                      !selectedTileId && styles.opBtnDisabled,
                      active && styles.opBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.opText,
                        active && { color: Colors.white },
                        !selectedTileId && { color: Colors.inkMuted },
                      ]}
                    >
                      {op}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {/* Steps & Hint */}
          {stepsLog.length > 0 ? (
            <PlayCard style={styles.stepsCard}>
              <Text style={styles.label}>YOUR STEPS</Text>
              {stepsLog.map((s, idx) => (
                <Text key={idx} style={styles.stepLine}>
                  {idx + 1}. {s}
                </Text>
              ))}
            </PlayCard>
          ) : null}

          {hintsUsed > 0 && current.solutionSteps.length > 0 ? (
            <View style={styles.hintBanner}>
              <Text style={styles.hintBannerTitle}>💡 Solution Hint</Text>
              {current.solutionSteps.slice(0, hintsUsed).map((st, idx) => (
                <Text key={idx} style={styles.hintStep}>
                  Step {idx + 1}: {formatTileNumber(st.a)} {st.op} {formatTileNumber(st.b)} ={' '}
                  {formatTileNumber(st.result)}
                </Text>
              ))}
            </View>
          ) : null}

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {puzzleWon ? (
            <View style={styles.winBanner}>
              <Text style={styles.winText}>🎉 Bullseye! You made {current.target}!</Text>
              <TactileButton
                title={puzzleIdx + 1 >= puzzles.length ? 'Finish Round' : 'Next Puzzle'}
                size="lg"
                onPress={nextPuzzle}
              />
            </View>
          ) : (
            <View style={styles.actionRow}>
              <TactileButton
                title="Undo"
                size="sm"
                outline
                disabled={history.length === 0}
                onPress={handleUndo}
                style={{ flex: 1 }}
              />
              <TactileButton
                title="Reset"
                size="sm"
                outline
                disabled={history.length === 0}
                onPress={handleReset}
                style={{ flex: 1 }}
              />
              <TactileButton
                title="Hint"
                size="sm"
                color={Colors.gold}
                shadowColor={Colors.goldDark}
                textColor={Colors.ink}
                disabled={hintsUsed >= current.solutionSteps.length}
                onPress={() => setHintsUsed((h) => h + 1)}
                style={{ flex: 1 }}
              />
              <TactileButton
                title="Skip"
                size="sm"
                outline
                onPress={nextPuzzle}
                style={{ flex: 1 }}
              />
            </View>
          )}
        </ScrollView>
      ) : (
        <SessionSummary
          score={solvedCount}
          total={puzzles.length}
          xpEarned={xpEarned}
          subtitle="Mental math + creative problem solving!"
          onPlayAgain={startSession}
        />
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  setupWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  sectionCard: { gap: 12 },
  howTo: { fontSize: 14, fontWeight: '600', color: Colors.inkSecondary, lineHeight: 20 },
  label: { ...Typography.label, color: Colors.inkSecondary, marginTop: 2 },
  playWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  targetBanner: {
    backgroundColor: Colors.red,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.redDark,
    paddingVertical: 16,
    alignItems: 'center',
  },
  targetLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: 0.7,
  },
  targetBig: {
    fontSize: 48,
    fontWeight: '900',
    color: Colors.white,
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
  },
  numTile: {
    width: '45%',
    minHeight: 82,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: Colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numTileSelected: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blueDark,
  },
  numTileWon: {
    backgroundColor: Colors.green,
    borderColor: Colors.greenDark,
  },
  numTileText: {
    fontSize: 34,
    fontWeight: '900',
    color: Colors.ink,
  },
  opsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  opBtn: {
    flex: 1,
    height: 58,
    borderRadius: Radii.md,
    backgroundColor: Colors.goldLight,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.goldDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opBtnDisabled: {
    backgroundColor: Colors.surfaceAlt,
    borderColor: Colors.border,
  },
  opBtnActive: {
    backgroundColor: Colors.orange,
    borderColor: Colors.orangeDark,
  },
  opText: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.ink,
  },
  stepsCard: { gap: 4 },
  stepLine: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  hintBanner: {
    backgroundColor: Colors.goldLight,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.gold,
    padding: 12,
    gap: 4,
  },
  hintBannerTitle: { fontSize: 13, fontWeight: '900', color: Colors.ink },
  hintStep: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  errorBanner: {
    backgroundColor: Colors.redLight,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.red,
    padding: 10,
  },
  errorText: { fontSize: 13, fontWeight: '800', color: Colors.redDark, textAlign: 'center' },
  winBanner: {
    backgroundColor: Colors.greenLight,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderColor: Colors.green,
    padding: Spacing.md,
    gap: 12,
  },
  winText: { fontSize: 18, fontWeight: '900', color: Colors.greenDark, textAlign: 'center' },
  actionRow: { flexDirection: 'row', gap: 8 },
});
