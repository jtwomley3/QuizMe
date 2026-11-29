import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  SessionSummary,
  TactileButton,
} from '../../src/components/DuolingoUI';
import {
  SudokuDifficulty,
  SudokuPuzzle,
  SudokuSize,
  findConflicts,
  generateSudokuPuzzle,
  getSudokuSpec,
  isSudokuSolved,
} from '../../src/activities/mini-sudoku/sudokuEngine';
import { useProfiles } from '../../src/storage/ProfileContext';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type Phase = 'setup' | 'play' | 'summary';

export default function MiniSudokuScreen() {
  const { activeProfile, logCompletedSession } = useProfiles();

  const defaultSize: SudokuSize =
    activeProfile?.tier === 'kids8' ? 4 : activeProfile?.tier === 'teens13' ? 6 : 9;

  const [size, setSize] = useState<SudokuSize>(defaultSize);
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('easy');
  const [phase, setPhase] = useState<Phase>('setup');

  const [puzzle, setPuzzle] = useState<SudokuPuzzle | null>(null);
  const [grid, setGrid] = useState<number[][]>([]);
  const [notes, setNotes] = useState<Record<string, number[]>>({});
  const [pencilMode, setPencilMode] = useState(false);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (phase !== 'play') return;
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const startGame = () => {
    const generated = generateSudokuPuzzle(size, difficulty);
    setPuzzle(generated);
    setGrid(generated.givens.map((r) => [...r]));
    setNotes({});
    setPencilMode(false);
    setSelected(null);
    setHintsUsed(0);
    setElapsedSec(0);
    startTimeRef.current = Date.now();
    setPhase('play');
  };

  const spec = useMemo(() => getSudokuSpec(size), [size]);
  const conflicts = useMemo(
    () => (grid.length > 0 ? findConflicts(grid, spec) : new Set<string>()),
    [grid, spec],
  );

  const checkSolved = async (nextGrid: number[][]) => {
    if (!puzzle) return;
    if (isSudokuSolved(nextGrid, puzzle.solution)) {
      hapticSuccess();
      const base = size === 4 ? 30 : size === 6 ? 50 : 80;
      const diffMult = difficulty === 'hard' ? 1.5 : difficulty === 'medium' ? 1.25 : 1;
      const xp = Math.max(15, Math.round(base * diffMult) - hintsUsed * 5);
      setXpEarned(xp);
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      await logCompletedSession({
        activityId: 'mini-sudoku',
        tier: activeProfile?.tier ?? 'kids8',
        score: Math.max(1, 10 - hintsUsed),
        total: 10,
        xpEarned: xp,
        durationSec,
      });
      setPhase('summary');
    }
  };

  const placeNumber = (num: number) => {
    if (!puzzle || !selected) return;
    const [r, c] = selected;
    if (puzzle.givens[r][c] !== 0) return;

    const key = `${r},${c}`;
    if (pencilMode && num !== 0) {
      hapticTap();
      setNotes((prev) => {
        const cur = prev[key] ?? [];
        const next = cur.includes(num) ? cur.filter((x) => x !== num) : [...cur, num].sort();
        return { ...prev, [key]: next };
      });
      return;
    }

    const nextGrid = grid.map((row, ri) =>
      ri === r ? row.map((cell, ci) => (ci === c ? num : cell)) : row,
    );
    setGrid(nextGrid);
    setNotes((prev) => ({ ...prev, [key]: [] }));

    if (num !== 0 && num !== puzzle.solution[r][c]) {
      hapticError();
    } else {
      hapticTap();
    }

    checkSolved(nextGrid);
  };

  const useSmartHint = () => {
    if (!puzzle) return;
    // Prefer selected editable cell, otherwise first empty/wrong cell
    let target: [number, number] | null = null;
    if (selected) {
      const [r, c] = selected;
      if (puzzle.givens[r][c] === 0 && grid[r][c] !== puzzle.solution[r][c]) {
        target = [r, c];
      }
    }
    if (!target) {
      for (let r = 0; r < puzzle.size && !target; r++) {
        for (let c = 0; c < puzzle.size && !target; c++) {
          if (grid[r][c] !== puzzle.solution[r][c]) target = [r, c];
        }
      }
    }
    if (!target) return;

    hapticSuccess();
    const [r, c] = target;
    const val = puzzle.solution[r][c];
    const nextGrid = grid.map((row, ri) =>
      ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row,
    );
    setGrid(nextGrid);
    setSelected([r, c]);
    setNotes((prev) => ({ ...prev, [`${r},${c}`]: [] }));
    setHintsUsed((h) => h + 1);
    checkSolved(nextGrid);
  };

  const formatTimer = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <ScreenShell
      title="Mini-Sudoku"
      emoji="🔢"
      rightElement={
        phase === 'play' ? (
          <View style={styles.timerPill}>
            <Text style={styles.timerText}>⏱ {formatTimer(elapsedSec)}</Text>
          </View>
        ) : null
      }
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={Typography.h3}>Choose Your Grid</Text>
            <Text style={styles.desc}>
              Fill every row, column, and bold box with the digits 1 through {size} without
              repeating! Every puzzle has one unique solution.
            </Text>

            <Text style={styles.label}>GRID SIZE</Text>
            <ChipRow<'4' | '6' | '9'>
              value={String(size) as '4' | '6' | '9'}
              onChange={(v) => setSize(Number(v) as SudokuSize)}
              accentColor={Colors.blue}
              accentShadow={Colors.blueDark}
              options={[
                { id: '4', label: '4×4 Mini (8+)' },
                { id: '6', label: '6×6 Classic (13+)' },
                { id: '9', label: '9×9 Full (Adult)' },
              ]}
            />

            <Text style={styles.label}>DIFFICULTY</Text>
            <ChipRow<SudokuDifficulty>
              value={difficulty}
              onChange={setDifficulty}
              accentColor={Colors.green}
              accentShadow={Colors.greenDark}
              options={[
                { id: 'easy', label: 'Easy' },
                { id: 'medium', label: 'Medium' },
                { id: 'hard', label: 'Hard' },
              ]}
            />
          </PlayCard>

          <TactileButton
            title={`Generate ${size}×${size} Puzzle`}
            emoji="🔢"
            size="lg"
            color={Colors.blue}
            shadowColor={Colors.blueDark}
            onPress={startGame}
          />
        </ScrollView>
      ) : phase === 'play' && puzzle ? (
        <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
          {/* Sudoku Board */}
          <View style={styles.boardOuter}>
            {grid.map((row, r) => (
              <View key={r} style={styles.boardRow}>
                {row.map((val, c) => {
                  const isGiven = puzzle.givens[r][c] !== 0;
                  const isSel = selected?.[0] === r && selected?.[1] === c;
                  const selVal = selected ? grid[selected[0]][selected[1]] : 0;
                  const sameDigit = selVal !== 0 && val === selVal && !isSel;
                  const sameLine =
                    selected &&
                    !isSel &&
                    (selected[0] === r ||
                      selected[1] === c ||
                      (Math.floor(selected[0] / puzzle.boxRows) === Math.floor(r / puzzle.boxRows) &&
                        Math.floor(selected[1] / puzzle.boxCols) === Math.floor(c / puzzle.boxCols)));
                  const isConflict = conflicts.has(`${r},${c}`);
                  const cellNotes = notes[`${r},${c}`] ?? [];

                  const rightBorder =
                    c === puzzle.size - 1
                      ? 0
                      : (c + 1) % puzzle.boxCols === 0
                        ? 3
                        : 1;
                  const bottomBorder =
                    r === puzzle.size - 1
                      ? 0
                      : (r + 1) % puzzle.boxRows === 0
                        ? 3
                        : 1;

                  const bg = isSel
                    ? Colors.blueLight
                    : isConflict
                      ? Colors.redLight
                      : sameDigit
                        ? Colors.goldLight
                        : sameLine
                          ? '#F1F6FC'
                          : isGiven
                            ? '#F8FAFC'
                            : Colors.white;

                  return (
                    <Pressable
                      key={c}
                      onPress={() => {
                        hapticTap();
                        setSelected([r, c]);
                      }}
                      style={[
                        styles.cell,
                        {
                          backgroundColor: bg,
                          borderRightWidth: rightBorder,
                          borderBottomWidth: bottomBorder,
                          borderRightColor: rightBorder === 3 ? Colors.ink : Colors.borderDark,
                          borderBottomColor: bottomBorder === 3 ? Colors.ink : Colors.borderDark,
                        },
                      ]}
                    >
                      {val !== 0 ? (
                        <Text
                          style={[
                            styles.cellText,
                            {
                              fontSize: size === 4 ? 28 : size === 6 ? 22 : 17,
                              color: isConflict
                                ? Colors.redDark
                                : isGiven
                                  ? Colors.ink
                                  : Colors.blueDark,
                            },
                          ]}
                        >
                          {val}
                        </Text>
                      ) : cellNotes.length > 0 ? (
                        <Text
                          style={[
                            styles.notesText,
                            { fontSize: size === 9 ? 8 : 10 },
                          ]}
                          numberOfLines={2}
                        >
                          {cellNotes.join(' ')}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Controls */}
          <View style={styles.toolsRow}>
            <TactileButton
              title={pencilMode ? 'Notes: ON' : 'Notes: OFF'}
              emoji="✏️"
              size="sm"
              color={pencilMode ? Colors.purple : Colors.surface}
              shadowColor={pencilMode ? Colors.purpleDark : Colors.borderDark}
              textColor={pencilMode ? Colors.white : Colors.ink}
              onPress={() => setPencilMode((m) => !m)}
              style={{ flex: 1 }}
            />
            <TactileButton
              title="Erase"
              emoji="🧹"
              size="sm"
              outline
              onPress={() => placeNumber(0)}
              style={{ flex: 1 }}
            />
            <TactileButton
              title="Hint"
              emoji="💡"
              size="sm"
              color={Colors.gold}
              shadowColor={Colors.goldDark}
              textColor={Colors.ink}
              onPress={useSmartHint}
              style={{ flex: 1 }}
            />
          </View>

          {/* Number Picker */}
          <View style={styles.digitPalette}>
            {Array.from({ length: size }, (_, i) => i + 1).map((n) => (
              <Pressable
                key={n}
                onPress={() => placeNumber(n)}
                style={({ pressed }) => [
                  styles.digitBtn,
                  { width: size === 4 ? '22%' : size === 6 ? '30%' : '18%' },
                  pressed && { borderBottomWidth: 2, transform: [{ translateY: 2 }] },
                ]}
              >
                <Text style={styles.digitText}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : (
        <SessionSummary
          title="Sudoku Solved!"
          score={Math.max(1, 10 - hintsUsed)}
          total={10}
          xpEarned={xpEarned}
          subtitle={`${size}×${size} (${difficulty}) solved in ${formatTimer(elapsedSec)} with ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'}.`}
          onPlayAgain={startGame}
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
  timerPill: {
    backgroundColor: Colors.blueLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 2,
    borderColor: Colors.blue,
  },
  timerText: { fontSize: 12, fontWeight: '900', color: Colors.blueDark },
  playWrap: { padding: Spacing.md, gap: 14, alignItems: 'center', paddingBottom: 36 },
  boardOuter: {
    width: '100%',
    maxWidth: 370,
    aspectRatio: 1,
    borderWidth: 3.5,
    borderColor: Colors.ink,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Colors.white,
  },
  boardRow: {
    flex: 1,
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 1,
  },
  cellText: {
    fontWeight: '900',
  },
  notesText: {
    fontWeight: '700',
    color: Colors.purpleDark,
    textAlign: 'center',
  },
  toolsRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    maxWidth: 370,
  },
  digitPalette: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 370,
  },
  digitBtn: {
    height: 52,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitText: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.ink,
  },
});
