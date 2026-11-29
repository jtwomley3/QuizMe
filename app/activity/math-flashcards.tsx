import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  SessionSummary,
  TactileButton,
  TierSelector,
} from '../../src/components/DuolingoUI';
import { NumberPad } from '../../src/components/NumberPad';
import {
  MathOp,
  MathProblem,
  generateMathDeck,
  generateMathProblem,
} from '../../src/activities/math-flashcards/mathGenerator';
import { calculateSessionXp, isItemMastered } from '../../src/engine/leitner';
import { useProfiles } from '../../src/storage/ProfileContext';
import { AgeTier, MasteryRecord } from '../../src/types';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type InputMode = 'choice' | 'keypad' | 'flip';
type SessionMode = '10' | '20' | 'sprint';
type Phase = 'setup' | 'play' | 'summary';

export default function MathFlashcardsScreen() {
  const { activeProfile, recordItemResult, logCompletedSession, loadMasteryMap } = useProfiles();

  const [tier, setTier] = useState<AgeTier>(activeProfile?.tier ?? 'kids8');
  const [op, setOp] = useState<MathOp>('mul');
  const [inputMode, setInputMode] = useState<InputMode>('choice');
  const [sessionMode, setSessionMode] = useState<SessionMode>('10');
  const [focusTables, setFocusTables] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('setup');

  // Mastery map for 12x12 multiplication heatmap
  const [masteryMap, setMasteryMap] = useState<Map<string, MasteryRecord>>(new Map());

  // Play state
  const [deck, setDeck] = useState<MathProblem[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [streak, setStreak] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [keypadValue, setKeypadValue] = useState('');
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);

  useEffect(() => {
    loadMasteryMap('math-flashcards').then(setMasteryMap);
  }, [loadMasteryMap, phase]);

  // Countdown for 60s Sprint
  useEffect(() => {
    if (phase !== 'play' || sessionMode !== 'sprint') return;
    if (secondsLeft <= 0) {
      finishSession(score, answered);
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sessionMode, secondsLeft]);

  const toggleTable = (n: number) => {
    hapticTap();
    setFocusTables((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n],
    );
  };

  const startSession = () => {
    const count = sessionMode === 'sprint' ? 60 : sessionMode === '20' ? 20 : 10;
    const generated = generateMathDeck(
      { op, tier, focusTables: op === 'mul' || op === 'div' ? focusTables : [] },
      count,
    );
    setDeck(generated);
    setIndex(0);
    setScore(0);
    setAnswered(0);
    setStreak(0);
    setFlipped(false);
    setShowHint(false);
    setKeypadValue('');
    setFeedback(null);
    setSecondsLeft(60);
    startTimeRef.current = Date.now();
    finishedRef.current = false;
    setPhase('play');
  };

  const finishSession = async (finalScore: number, finalTotal: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const xp = calculateSessionXp(finalScore, Math.max(1, finalTotal), streak >= 5 ? 10 : 0);
    setXpEarned(xp);
    const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    await logCompletedSession({
      activityId: 'math-flashcards',
      tier,
      score: finalScore,
      total: Math.max(1, finalTotal),
      xpEarned: xp,
      durationSec,
    });
    setPhase('summary');
  };

  const currentProblem = deck[index];

  const handleAnswer = async (isCorrect: boolean) => {
    if (!currentProblem || feedback) return;
    const nextScore = isCorrect ? score + 1 : score;
    const nextAnswered = answered + 1;

    setScore(nextScore);
    setAnswered(nextAnswered);
    setStreak(isCorrect ? streak + 1 : 0);

    if (isCorrect) {
      hapticSuccess();
      setFeedback({ correct: true, text: `Correct! ${currentProblem.prompt} = ${currentProblem.answer}` });
    } else {
      hapticError();
      setFeedback({ correct: false, text: `Answer: ${currentProblem.prompt} = ${currentProblem.answer}` });
    }

    recordItemResult('math-flashcards', currentProblem.itemKey, isCorrect);

    // For flip mode or sprint, advance quickly; otherwise show Next button or auto-advance
    if (sessionMode === 'sprint' || inputMode === 'flip') {
      setTimeout(() => advanceCard(nextScore, nextAnswered), sessionMode === 'sprint' ? 350 : 250);
    }
  };

  const advanceCard = (latestScore = score, latestAnswered = answered) => {
    setFeedback(null);
    setFlipped(false);
    setShowHint(false);
    setKeypadValue('');

    if (sessionMode === 'sprint') {
      if (index + 1 >= deck.length) {
        const extra = generateMathProblem({
          op,
          tier,
          focusTables: op === 'mul' || op === 'div' ? focusTables : [],
        });
        setDeck((prev) => [...prev, extra]);
      }
      setIndex((i) => i + 1);
      return;
    }

    if (index + 1 >= deck.length) {
      finishSession(latestScore, latestAnswered);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const progress =
    phase === 'play'
      ? sessionMode === 'sprint'
        ? (60 - secondsLeft) / 60
        : index / Math.max(1, deck.length)
      : undefined;

  return (
    <ScreenShell
      title="Math Flash Cards"
      emoji="🧮"
      progress={progress}
      rightElement={
        phase === 'play' ? (
          <View style={styles.pillBadge}>
            <Text style={styles.pillBadgeText}>
              {sessionMode === 'sprint' ? `⏱ ${secondsLeft}s` : `⭐ ${score}`}
            </Text>
          </View>
        ) : null
      }
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={styles.label}>DIFFICULTY TIER</Text>
            <TierSelector value={tier} onChange={setTier} />

            <Text style={styles.label}>OPERATION</Text>
            <ChipRow<MathOp>
              value={op}
              onChange={setOp}
              options={[
                { id: 'add', label: 'Add (+)' },
                { id: 'sub', label: 'Sub (−)' },
                { id: 'mul', label: 'Multiply (×)' },
                { id: 'div', label: 'Divide (÷)' },
                { id: 'mixed', label: 'Mixed' },
              ]}
            />

            {op === 'mul' || op === 'div' ? (
              <>
                <Text style={styles.label}>FOCUS TABLES (OPTIONAL)</Text>
                <View style={styles.tablesRow}>
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
                    const active = focusTables.includes(n);
                    return (
                      <Pressable
                        key={n}
                        onPress={() => toggleTable(n)}
                        style={[styles.tableChip, active && styles.tableChipActive]}
                      >
                        <Text style={[styles.tableChipText, active && { color: Colors.white }]}>
                          ×{n}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            <Text style={styles.label}>ANSWER STYLE</Text>
            <ChipRow<InputMode>
              value={inputMode}
              onChange={setInputMode}
              accentColor={Colors.blue}
              accentShadow={Colors.blueDark}
              options={[
                { id: 'choice', label: 'Multiple Choice' },
                { id: 'keypad', label: 'Number Pad' },
                { id: 'flip', label: 'Flip Card' },
              ]}
            />

            <Text style={styles.label}>SESSION LENGTH</Text>
            <ChipRow<SessionMode>
              value={sessionMode}
              onChange={setSessionMode}
              accentColor={Colors.purple}
              accentShadow={Colors.purpleDark}
              options={[
                { id: '10', label: '10 Cards' },
                { id: '20', label: '20 Cards' },
                { id: 'sprint', label: '60s Sprint', emoji: '⚡' },
              ]}
            />
          </PlayCard>

          <TactileButton title="Start Practice!" emoji="🚀" size="lg" onPress={startSession} />

          {/* 12x12 Multiplication Mastery Grid */}
          <PlayCard style={styles.sectionCard}>
            <View style={styles.gridHeader}>
              <Text style={Typography.h3}>Multiplication Mastery (1–12)</Text>
              <Text style={styles.gridLegend}>🟩 Mastered • 🟨 Practicing</Text>
            </View>
            <View style={styles.multGrid}>
              {Array.from({ length: 12 }, (_, rIdx) => {
                const r = rIdx + 1;
                return (
                  <View key={r} style={styles.multRow}>
                    {Array.from({ length: 12 }, (_, cIdx) => {
                      const c = cIdx + 1;
                      const key = `mul:${Math.min(r, c)}x${Math.max(r, c)}`;
                      const rec = masteryMap.get(key);
                      const bg = isItemMastered(rec)
                        ? Colors.green
                        : rec && rec.attemptCount > 0
                          ? Colors.gold
                          : Colors.surfaceAlt;
                      return (
                        <View key={c} style={[styles.multCell, { backgroundColor: bg }]}>
                          <Text
                            style={[
                              styles.multCellText,
                              bg === Colors.green && { color: Colors.white },
                            ]}
                          >
                            {r * c}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                );
              })}
            </View>
          </PlayCard>
        </ScrollView>
      ) : phase === 'play' && currentProblem ? (
        <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.promptCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.cardCount}>
                {sessionMode === 'sprint'
                  ? `Solved: ${score}`
                  : `Card ${index + 1} of ${deck.length}`}
              </Text>
              {streak >= 2 ? (
                <Text style={styles.streakTag}>🔥 {streak} streak</Text>
              ) : null}
            </View>

            <Text style={styles.equationText}>{currentProblem.prompt}</Text>

            {inputMode === 'flip' && flipped ? (
              <View style={styles.flipAnswerBox}>
                <Text style={styles.flipAnswerLabel}>ANSWER</Text>
                <Text style={styles.flipAnswerValue}>{currentProblem.answer}</Text>
              </View>
            ) : inputMode === 'keypad' ? (
              <View style={styles.keypadDisplay}>
                <Text style={styles.keypadDisplayText}>
                  {keypadValue || '?'}
                </Text>
              </View>
            ) : null}

            {showHint ? (
              <View style={styles.hintBox}>
                <Text style={styles.hintText}>💡 {currentProblem.hint}</Text>
              </View>
            ) : (
              <Pressable onPress={() => setShowHint(true)} style={styles.hintLink}>
                <Text style={styles.hintLinkText}>Need a hint?</Text>
              </Pressable>
            )}
          </PlayCard>

          {feedback ? (
            <View
              style={[
                styles.feedbackBanner,
                {
                  backgroundColor: feedback.correct ? Colors.greenLight : Colors.redLight,
                  borderColor: feedback.correct ? Colors.green : Colors.red,
                },
              ]}
            >
              <Text
                style={[
                  styles.feedbackText,
                  { color: feedback.correct ? Colors.greenDark : Colors.redDark },
                ]}
              >
                {feedback.correct ? '✅ ' : '❌ '}
                {feedback.text}
              </Text>
              {sessionMode !== 'sprint' && inputMode !== 'flip' ? (
                <TactileButton
                  title={index + 1 >= deck.length ? 'See Results' : 'Continue'}
                  color={feedback.correct ? Colors.green : Colors.red}
                  shadowColor={feedback.correct ? Colors.greenDark : Colors.redDark}
                  onPress={() => advanceCard()}
                />
              ) : null}
            </View>
          ) : inputMode === 'choice' ? (
            <View style={styles.choicesGrid}>
              {currentProblem.choices.map((ch) => (
                <TactileButton
                  key={ch}
                  title={String(ch)}
                  outline
                  size="lg"
                  style={styles.choiceBtn}
                  onPress={() => handleAnswer(ch === currentProblem.answer)}
                />
              ))}
            </View>
          ) : inputMode === 'keypad' ? (
            <NumberPad
              value={keypadValue}
              onChange={setKeypadValue}
              allowNegative={tier !== 'kids8' && op === 'sub'}
              onSubmit={() => handleAnswer(Number(keypadValue) === currentProblem.answer)}
            />
          ) : !flipped ? (
            <TactileButton
              title="Tap to Flip Card"
              emoji="🔄"
              color={Colors.blue}
              shadowColor={Colors.blueDark}
              size="lg"
              onPress={() => setFlipped(true)}
            />
          ) : (
            <View style={styles.flipGradeRow}>
              <TactileButton
                title="Practice Again"
                emoji="😅"
                color={Colors.orange}
                shadowColor={Colors.orangeDark}
                style={{ flex: 1 }}
                onPress={() => handleAnswer(false)}
              />
              <TactileButton
                title="Got It!"
                emoji="✅"
                color={Colors.green}
                shadowColor={Colors.greenDark}
                style={{ flex: 1 }}
                onPress={() => handleAnswer(true)}
              />
            </View>
          )}
        </ScrollView>
      ) : (
        <SessionSummary
          score={score}
          total={Math.max(1, answered)}
          xpEarned={xpEarned}
          subtitle={
            sessionMode === 'sprint'
              ? `You completed a 60-second sprint with ${score} correct answers!`
              : 'Every card updates your mastery progress.'
          }
          onPlayAgain={startSession}
        />
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  setupWrap: {
    padding: Spacing.md,
    gap: 14,
    paddingBottom: 36,
  },
  sectionCard: {
    gap: 12,
  },
  label: {
    ...Typography.label,
    color: Colors.inkSecondary,
    marginTop: 2,
  },
  tablesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tableChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  tableChipActive: {
    backgroundColor: Colors.green,
    borderColor: Colors.greenDark,
  },
  tableChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
  },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  gridLegend: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
  multGrid: {
    gap: 2,
  },
  multRow: {
    flexDirection: 'row',
    gap: 2,
  },
  multCell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multCellText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.ink,
  },
  pillBadge: {
    backgroundColor: Colors.goldLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 2,
    borderColor: Colors.gold,
  },
  pillBadgeText: {
    fontSize: 13,
    fontWeight: '900',
    color: Colors.ink,
  },
  playWrap: {
    padding: Spacing.md,
    gap: 16,
    paddingBottom: 32,
  },
  promptCard: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 14,
  },
  cardTopRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardCount: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.inkSecondary,
  },
  streakTag: {
    fontSize: 13,
    fontWeight: '900',
    color: Colors.orangeDark,
  },
  equationText: {
    fontSize: 48,
    fontWeight: '900',
    color: Colors.ink,
    letterSpacing: 1,
    marginVertical: 8,
  },
  flipAnswerBox: {
    backgroundColor: Colors.greenLight,
    borderRadius: Radii.md,
    paddingHorizontal: 28,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.green,
  },
  flipAnswerLabel: {
    ...Typography.label,
    color: Colors.greenDark,
  },
  flipAnswerValue: {
    fontSize: 38,
    fontWeight: '900',
    color: Colors.greenDark,
  },
  keypadDisplay: {
    minWidth: 160,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 2,
    borderColor: Colors.blue,
    alignItems: 'center',
  },
  keypadDisplayText: {
    fontSize: 32,
    fontWeight: '900',
    color: Colors.ink,
  },
  hintBox: {
    backgroundColor: Colors.goldLight,
    borderRadius: Radii.md,
    padding: 10,
    width: '100%',
  },
  hintText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
    textAlign: 'center',
  },
  hintLink: {
    padding: 4,
  },
  hintLinkText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.blueDark,
  },
  choicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  choiceBtn: {
    width: '48%',
  },
  flipGradeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  feedbackBanner: {
    borderRadius: Radii.lg,
    borderWidth: 2,
    padding: Spacing.md,
    gap: 12,
  },
  feedbackText: {
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
});
