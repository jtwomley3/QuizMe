import React, { useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  SessionSummary,
  TactileButton,
  TierSelector,
} from '../../src/components/DuolingoUI';
import { US_STATES, USRegion, USStateInfo } from '../../src/data/usStates';
import usMapData from '../../src/data/usMapPaths.json';
import { calculateSessionXp, selectPracticeQueue } from '../../src/engine/leitner';
import { useProfiles } from '../../src/storage/ProfileContext';
import { AgeTier } from '../../src/types';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess } from '../../src/utils/haptics';

type DirectionMode = 'state-to-capital' | 'capital-to-state' | 'mixed';
type RegionFilter = 'All' | USRegion;
type AnswerMode = 'choice' | 'flip' | 'type';
type Phase = 'setup' | 'play' | 'summary';

interface CapitalCard {
  state: USStateInfo;
  askCapital: boolean; // true = prompt state -> answer capital
  choices: string[];
}

function normalizeAnswer(str: string): string {
  return str
    .toLowerCase()
    .replace(/^st\.?\s+/i, 'saint ')
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}

function buildChoices(target: USStateInfo, askCapital: boolean): string[] {
  const correct = askCapital ? target.capital : target.name;
  const pool = US_STATES.filter((s) => s.fips !== target.fips);
  // Prefer same region for plausible distractors
  const sameRegion = pool.filter((s) => s.region === target.region);
  const others = pool.filter((s) => s.region !== target.region);
  const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
  const picked = [...shuffle(sameRegion).slice(0, 2), ...shuffle(others).slice(0, 2)].slice(0, 3);
  const labels = [correct, ...picked.map((s) => (askCapital ? s.capital : s.name))];
  return shuffle(labels);
}

export default function StateCapitalsScreen() {
  const { activeProfile, loadMasteryMap, recordItemResult, logCompletedSession } = useProfiles();

  const [tier, setTier] = useState<AgeTier>(activeProfile?.tier ?? 'kids8');
  const [region, setRegion] = useState<RegionFilter>('All');
  const [direction, setDirection] = useState<DirectionMode>('state-to-capital');
  const [answerMode, setAnswerMode] = useState<AnswerMode>('choice');
  const [countOption, setCountOption] = useState<'10' | '20' | 'all'>('10');
  const [phase, setPhase] = useState<Phase>('setup');

  const [deck, setDeck] = useState<CapitalCard[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [typed, setTyped] = useState('');
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  const featureByFips = useMemo(() => {
    const map: Record<string, { d: string; bbox: number[] }> = {};
    for (const f of usMapData.features) {
      map[f.id] = { d: f.d, bbox: f.bbox };
    }
    return map;
  }, []);

  const startSession = async () => {
    const filtered = region === 'All' ? US_STATES : US_STATES.filter((s) => s.region === region);
    const mastery = await loadMasteryMap('state-capitals');
    const desiredCount =
      countOption === 'all' ? filtered.length : Math.min(filtered.length, Number(countOption));
    const keys = selectPracticeQueue(
      filtered.map((s) => s.fips),
      mastery,
      desiredCount,
    );
    const byFips = new Map(filtered.map((s) => [s.fips, s]));
    const cards: CapitalCard[] = keys
      .map((fips) => byFips.get(fips)!)
      .filter(Boolean)
      .map((state) => {
        const askCapital =
          direction === 'state-to-capital'
            ? true
            : direction === 'capital-to-state'
              ? false
              : Math.random() < 0.5;
        return {
          state,
          askCapital,
          choices: buildChoices(state, askCapital),
        };
      });

    setDeck(cards);
    setIndex(0);
    setScore(0);
    setFlipped(false);
    setTyped('');
    setFeedback(null);
    startTimeRef.current = Date.now();
    setPhase('play');
  };

  const current = deck[index];

  const handleGrade = async (isCorrect: boolean) => {
    if (!current || feedback) return;
    const nextScore = isCorrect ? score + 1 : score;
    setScore(nextScore);
    if (isCorrect) hapticSuccess();
    else hapticError();

    const answerStr = current.askCapital ? current.state.capital : current.state.name;
    setFeedback({
      correct: isCorrect,
      text: isCorrect
        ? `Spot on! ${current.state.capital}, ${current.state.name}`
        : `The answer is ${answerStr} (${current.state.capital}, ${current.state.name}).`,
    });

    recordItemResult('state-capitals', current.state.fips, isCorrect);
  };

  const nextCard = async () => {
    if (index + 1 >= deck.length) {
      const xp = calculateSessionXp(score, deck.length);
      setXpEarned(xp);
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      await logCompletedSession({
        activityId: 'state-capitals',
        tier,
        score,
        total: deck.length,
        xpEarned: xp,
        durationSec,
      });
      setPhase('summary');
      return;
    }
    setIndex((i) => i + 1);
    setFlipped(false);
    setTyped('');
    setFeedback(null);
  };

  const renderStateSilhouette = (fips: string) => {
    const feat = featureByFips[fips];
    if (!feat) return null;
    const [x0, y0, x1, y1] = feat.bbox;
    const pad = Math.max(x1 - x0, y1 - y0) * 0.14 + 4;
    const vb = `${x0 - pad} ${y0 - pad} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2}`;
    return (
      <View style={styles.silhouetteWrap}>
        <Svg width={110} height={74} viewBox={vb}>
          <Path d={feat.d} fill={Colors.blueLight} stroke={Colors.blueDark} strokeWidth={2.2} />
        </Svg>
      </View>
    );
  };

  return (
    <ScreenShell
      title="State Capitals"
      emoji="🏛️"
      progress={phase === 'play' ? index / Math.max(1, deck.length) : undefined}
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={styles.label}>DIFFICULTY TIER</Text>
            <TierSelector value={tier} onChange={setTier} />
            {tier === 'adults' ? (
              <Text style={styles.tierHint}>
                Adult mode hides the state shape clue when naming the state from a capital city.
              </Text>
            ) : null}

            <Text style={styles.label}>REGION</Text>
            <ChipRow<RegionFilter>
              value={region}
              onChange={setRegion}
              options={[
                { id: 'All', label: 'All 50 States' },
                { id: 'Northeast', label: 'Northeast' },
                { id: 'Midwest', label: 'Midwest' },
                { id: 'South', label: 'South' },
                { id: 'West', label: 'West' },
              ]}
            />

            <Text style={styles.label}>DIRECTION</Text>
            <ChipRow<DirectionMode>
              value={direction}
              onChange={setDirection}
              accentColor={Colors.blue}
              accentShadow={Colors.blueDark}
              options={[
                { id: 'state-to-capital', label: 'State → Capital' },
                { id: 'capital-to-state', label: 'Capital → State' },
                { id: 'mixed', label: 'Mixed' },
              ]}
            />

            <Text style={styles.label}>STUDY MODE</Text>
            <ChipRow<AnswerMode>
              value={answerMode}
              onChange={setAnswerMode}
              accentColor={Colors.purple}
              accentShadow={Colors.purpleDark}
              options={[
                { id: 'choice', label: 'Multiple Choice' },
                { id: 'flip', label: 'Flip Card' },
                { id: 'type', label: 'Type Answer' },
              ]}
            />

            <Text style={styles.label}>ROUND SIZE</Text>
            <ChipRow<'10' | '20' | 'all'>
              value={countOption}
              onChange={setCountOption}
              accentColor={Colors.orange}
              accentShadow={Colors.orangeDark}
              options={[
                { id: '10', label: '10 Cards' },
                { id: '20', label: '20 Cards' },
                { id: 'all', label: 'All in Region' },
              ]}
            />
          </PlayCard>

          <TactileButton
            title="Start Capitals Deck"
            emoji="🏛️"
            size="lg"
            color={Colors.blue}
            shadowColor={Colors.blueDark}
            onPress={startSession}
          />
        </ScrollView>
      ) : phase === 'play' && current ? (
        <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.card}>
            <Text style={styles.cardMeta}>
              Card {index + 1} of {deck.length} • {current.state.region}
            </Text>

            {!(tier === 'adults' && !current.askCapital)
              ? renderStateSilhouette(current.state.fips)
              : null}

            <Text style={styles.promptSub}>
              {current.askCapital ? 'What is the capital of...' : 'Which US state has the capital...'}
            </Text>
            <Text style={styles.promptMain}>
              {current.askCapital ? current.state.name : current.state.capital}
            </Text>

            {answerMode === 'flip' && flipped ? (
              <View style={styles.revealBox}>
                <Text style={styles.revealAnswer}>
                  {current.askCapital ? current.state.capital : current.state.name}
                </Text>
                <Text style={styles.nickname}>“{current.state.nickname}”</Text>
                <Text style={styles.funFact}>💡 {current.state.funFact}</Text>
              </View>
            ) : null}
          </PlayCard>

          {feedback ? (
            <View
              style={[
                styles.feedbackBox,
                {
                  backgroundColor: feedback.correct ? Colors.greenLight : Colors.redLight,
                  borderColor: feedback.correct ? Colors.green : Colors.red,
                },
              ]}
            >
              <Text
                style={[
                  styles.feedbackTitle,
                  { color: feedback.correct ? Colors.greenDark : Colors.redDark },
                ]}
              >
                {feedback.correct ? '✅ ' : '❌ '}
                {feedback.text}
              </Text>
              <Text style={styles.feedbackFact}>💡 {current.state.funFact}</Text>
              <TactileButton
                title={index + 1 >= deck.length ? 'Finish Deck' : 'Next Card'}
                color={feedback.correct ? Colors.green : Colors.red}
                shadowColor={feedback.correct ? Colors.greenDark : Colors.redDark}
                onPress={nextCard}
              />
            </View>
          ) : answerMode === 'choice' ? (
            <View style={styles.choicesCol}>
              {current.choices.map((ch) => (
                <TactileButton
                  key={ch}
                  title={ch}
                  outline
                  size="lg"
                  onPress={() => {
                    const expected = current.askCapital ? current.state.capital : current.state.name;
                    handleGrade(ch === expected);
                  }}
                />
              ))}
            </View>
          ) : answerMode === 'type' ? (
            <View style={styles.typeWrap}>
              <TextInput
                value={typed}
                onChangeText={setTyped}
                placeholder={current.askCapital ? 'Type the capital city...' : 'Type the state name...'}
                placeholderTextColor={Colors.inkMuted}
                style={styles.typeInput}
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (!typed.trim()) return;
                  const expected = current.askCapital ? current.state.capital : current.state.name;
                  handleGrade(normalizeAnswer(typed) === normalizeAnswer(expected));
                }}
              />
              <TactileButton
                title="Check Answer"
                size="lg"
                disabled={!typed.trim()}
                onPress={() => {
                  const expected = current.askCapital ? current.state.capital : current.state.name;
                  handleGrade(normalizeAnswer(typed) === normalizeAnswer(expected));
                }}
              />
            </View>
          ) : !flipped ? (
            <TactileButton
              title="Flip Card"
              emoji="🔄"
              size="lg"
              color={Colors.blue}
              shadowColor={Colors.blueDark}
              onPress={() => setFlipped(true)}
            />
          ) : (
            <View style={styles.flipRow}>
              <TactileButton
                title="Still Learning"
                emoji="🔁"
                color={Colors.orange}
                shadowColor={Colors.orangeDark}
                style={{ flex: 1 }}
                onPress={() => handleGrade(false)}
              />
              <TactileButton
                title="Got It!"
                emoji="✅"
                color={Colors.green}
                shadowColor={Colors.greenDark}
                style={{ flex: 1 }}
                onPress={() => handleGrade(true)}
              />
            </View>
          )}
        </ScrollView>
      ) : (
        <SessionSummary
          score={score}
          total={deck.length}
          xpEarned={xpEarned}
          subtitle="Missed states are automatically queued sooner via spaced repetition."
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
  tierHint: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
  playWrap: {
    padding: Spacing.md,
    gap: 14,
    paddingBottom: 36,
  },
  card: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 10,
  },
  cardMeta: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.inkSecondary,
    textTransform: 'uppercase',
  },
  silhouetteWrap: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.md,
    padding: 8,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  promptSub: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
  promptMain: {
    fontSize: 32,
    fontWeight: '900',
    color: Colors.ink,
    textAlign: 'center',
  },
  revealBox: {
    marginTop: 8,
    width: '100%',
    backgroundColor: Colors.greenLight,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.green,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  revealAnswer: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.greenDark,
  },
  nickname: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
  },
  funFact: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
    textAlign: 'center',
    lineHeight: 18,
  },
  choicesCol: {
    gap: 10,
  },
  typeWrap: {
    gap: 12,
  },
  typeInput: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    fontWeight: '700',
    color: Colors.ink,
  },
  flipRow: {
    flexDirection: 'row',
    gap: 10,
  },
  feedbackBox: {
    borderRadius: Radii.lg,
    borderWidth: 2,
    padding: Spacing.md,
    gap: 10,
  },
  feedbackTitle: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },
  feedbackFact: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
    textAlign: 'center',
    lineHeight: 18,
  },
});
