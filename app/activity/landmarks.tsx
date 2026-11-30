import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  SessionSummary,
  TactileButton,
  TierSelector,
} from '../../src/components/DuolingoUI';
import { InteractiveMap, MapFeature } from '../../src/components/InteractiveMap';
import worldMapData from '../../src/data/worldMapPaths.json';
import { LANDMARKS, LandmarkCategory, LandmarkItem } from '../../src/data/landmarks';
import { CONTINENT_VIEWBOX, matchesTier } from '../../src/data/worldCountries';
import { calculateSessionXp, selectPracticeQueue } from '../../src/engine/leitner';
import { useProfiles } from '../../src/storage/ProfileContext';
import { AgeTier } from '../../src/types';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess } from '../../src/utils/haptics';

type PlayMode = 'map' | 'trivia';
type Phase = 'setup' | 'play' | 'summary';

export default function LandmarksScreen() {
  const { activeProfile, loadMasteryMap, recordItemResult, logCompletedSession } = useProfiles();

  const [tier, setTier] = useState<AgeTier>(activeProfile?.tier ?? 'kids8');
  const [category, setCategory] = useState<LandmarkCategory>('mixed');
  const [mode, setMode] = useState<PlayMode>('map');
  const [phase, setPhase] = useState<Phase>('setup');

  const [deck, setDeck] = useState<LandmarkItem[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [hintActive, setHintActive] = useState(false);
  const [wrongFlashId, setWrongFlashId] = useState<string | null>(null);
  const [resolved, setResolved] = useState<{ correct: boolean; message: string } | null>(null);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  const features = worldMapData.features as MapFeature[];
  const baseViewBox = worldMapData.viewBox as [number, number, number, number];

  const eligibleLandmarks = useMemo(() => {
    return LANDMARKS.filter(
      (item) =>
        (category === 'mixed' || item.category === category) &&
        matchesTier(item.minTier, tier),
    );
  }, [category, tier]);

  const current = deck[index];

  const triviaChoices = useMemo(() => {
    if (!current || mode !== 'trivia') return [];
    const countryNames = Array.from(
      new Set(LANDMARKS.map((l) => l.countryName).filter((c) => c !== current.countryName)),
    );
    const distractors = [...countryNames].sort(() => Math.random() - 0.5).slice(0, 3);
    return [current.countryName, ...distractors].sort(() => Math.random() - 0.5);
  }, [current, mode]);

  const startSession = async () => {
    const mastery = await loadMasteryMap('landmarks');
    const desired = Math.min(10, eligibleLandmarks.length);
    const keys = selectPracticeQueue(
      eligibleLandmarks.map((l) => l.id),
      mastery,
      desired,
    );
    const byId = new Map(eligibleLandmarks.map((l) => [l.id, l]));
    setDeck(keys.map((k) => byId.get(k)!).filter(Boolean));
    setIndex(0);
    setScore(0);
    setMisses(0);
    setHintActive(false);
    setWrongFlashId(null);
    setResolved(null);
    startTimeRef.current = Date.now();
    setPhase('play');
  };

  const handleMapTap = (countryId: string) => {
    if (!current || resolved) return;
    if (countryId === current.countryId) {
      hapticSuccess();
      const firstTry = misses === 0 && !hintActive;
      if (firstTry) setScore((s) => s + 1);
      recordItemResult('landmarks', current.id, firstTry);
      setResolved({
        correct: true,
        message: `Yes! ${current.name} is in ${current.countryName}!`,
      });
    } else {
      hapticError();
      const nextMiss = misses + 1;
      setMisses(nextMiss);
      setWrongFlashId(countryId);
      if (nextMiss >= 2) setHintActive(true);
      setTimeout(() => setWrongFlashId(null), 550);
    }
  };

  const handleTriviaPick = (countryName: string) => {
    if (!current || resolved) return;
    const isCorrect = countryName === current.countryName;
    if (isCorrect) {
      hapticSuccess();
      setScore((s) => s + 1);
    } else {
      hapticError();
    }
    recordItemResult('landmarks', current.id, isCorrect);
    setResolved({
      correct: isCorrect,
      message: isCorrect
        ? `Correct! ${current.name} is in ${current.countryName}.`
        : `${current.name} is located in ${current.countryName} (${current.continent}).`,
    });
  };

  const nextItem = async () => {
    if (index + 1 >= deck.length) {
      const xp = calculateSessionXp(score, deck.length);
      setXpEarned(xp);
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      await logCompletedSession({
        activityId: 'landmarks',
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
    setMisses(0);
    setHintActive(false);
    setWrongFlashId(null);
    setResolved(null);
  };

  const featureColors = useMemo(() => {
    const colors: Record<string, string> = {};
    if (current) {
      if (resolved) colors[current.countryId] = Colors.mapCorrect;
      else if (hintActive) colors[current.countryId] = Colors.mapHint;
    }
    if (wrongFlashId) colors[wrongFlashId] = Colors.mapWrong;
    return colors;
  }, [current, resolved, hintActive, wrongFlashId]);

  return (
    <ScreenShell
      title="Landmarks & Wonders"
      emoji="🗿"
      progress={phase === 'play' ? index / Math.max(1, deck.length) : undefined}
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={styles.label}>DIFFICULTY TIER ({eligibleLandmarks.length} WONDERS)</Text>
            <TierSelector value={tier} onChange={setTier} />

            <Text style={styles.label}>CATEGORY</Text>
            <ChipRow<LandmarkCategory>
              value={category}
              onChange={setCategory}
              accentColor={Colors.orange}
              accentShadow={Colors.orangeDark}
              options={[
                { id: 'mixed', label: 'All Wonders', emoji: '✨' },
                { id: 'landmark', label: 'Landmarks', emoji: '🏛️' },
                { id: 'natural', label: 'Natural Wonders', emoji: '🏔️' },
              ]}
            />

            <Text style={styles.label}>PLAY MODE</Text>
            <ChipRow<PlayMode>
              value={mode}
              onChange={setMode}
              accentColor={Colors.blue}
              accentShadow={Colors.blueDark}
              options={[
                { id: 'map', label: 'Pin on World Map', emoji: '🗺️' },
                { id: 'trivia', label: 'Country Trivia', emoji: '❓' },
              ]}
            />
          </PlayCard>

          <TactileButton
            title="Start World Wonders"
            emoji="🗿"
            size="lg"
            color={Colors.orange}
            shadowColor={Colors.orangeDark}
            onPress={startSession}
          />
        </ScrollView>
      ) : phase === 'play' && current ? (
        mode === 'map' ? (
          <View style={styles.playMapWrap}>
            <PlayCard style={styles.landmarkCard}>
              <View style={styles.badgeRow}>
                <Text style={styles.badgeEmoji}>{current.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.catTag}>
                    {current.category === 'landmark' ? 'MAN-MADE LANDMARK' : 'NATURAL WONDER'} •{' '}
                    {index + 1}/{deck.length}
                  </Text>
                  <Text style={styles.landmarkName}>{current.name}</Text>
                </View>
                {!resolved && !hintActive ? (
                  <TactileButton title="Hint" size="sm" outline onPress={() => setHintActive(true)} />
                ) : null}
              </View>
              <Text style={styles.clueText}>{current.clue}</Text>
            </PlayCard>

            <InteractiveMap
              features={features}
              baseViewBox={baseViewBox}
              initialViewBox={
                hintActive ? CONTINENT_VIEWBOX[current.continent] : CONTINENT_VIEWBOX.World
              }
              featureColors={featureColors}
              onSelectFeature={handleMapTap}
              fill
            />

            {!resolved ? (
              <Text style={styles.tipText}>
                Tap the country where {current.name} is located!{' '}
                {hintActive ? `(Hint: Check ${current.continent}!)` : ''}
              </Text>
            ) : (
              <View
                style={[
                  styles.factBanner,
                  {
                    backgroundColor: resolved.correct ? Colors.greenLight : Colors.orangeLight,
                    borderColor: resolved.correct ? Colors.green : Colors.orange,
                  },
                ]}
              >
                <Text style={styles.factTitle}>
                  {resolved.correct ? '🎉 ' : '🌍 '}
                  {resolved.message}
                </Text>
                <Text style={styles.factBody}>💡 {current.funFact}</Text>
                <TactileButton
                  title={index + 1 >= deck.length ? 'See Results' : 'Next Wonder'}
                  color={resolved.correct ? Colors.green : Colors.orange}
                  shadowColor={resolved.correct ? Colors.greenDark : Colors.orangeDark}
                  onPress={nextItem}
                />
              </View>
            )}
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
            <PlayCard style={styles.landmarkCard}>
              <View style={styles.badgeRow}>
                <Text style={styles.badgeEmoji}>{current.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.catTag}>
                    {current.category === 'landmark' ? 'MAN-MADE LANDMARK' : 'NATURAL WONDER'} •{' '}
                    {index + 1}/{deck.length}
                  </Text>
                  <Text style={styles.landmarkName}>{current.name}</Text>
                </View>
              </View>
              <Text style={styles.clueText}>{current.clue}</Text>
            </PlayCard>

            {!resolved ? (
              <View style={styles.choicesCol}>
                {triviaChoices.map((country) => (
                  <TactileButton
                    key={country}
                    title={country}
                    outline
                    size="lg"
                    onPress={() => handleTriviaPick(country)}
                  />
                ))}
              </View>
            ) : (
              <View
                style={[
                  styles.factBanner,
                  {
                    backgroundColor: resolved.correct ? Colors.greenLight : Colors.orangeLight,
                    borderColor: resolved.correct ? Colors.green : Colors.orange,
                  },
                ]}
              >
                <Text style={styles.factTitle}>
                  {resolved.correct ? '🎉 ' : '🌍 '}
                  {resolved.message}
                </Text>
                <Text style={styles.factBody}>💡 {current.funFact}</Text>
                <TactileButton
                  title={index + 1 >= deck.length ? 'See Results' : 'Next Wonder'}
                  color={resolved.correct ? Colors.green : Colors.orange}
                  shadowColor={resolved.correct ? Colors.greenDark : Colors.orangeDark}
                  onPress={nextItem}
                />
              </View>
            )}
          </ScrollView>
        )
      ) : (
        <SessionSummary
          score={score}
          total={deck.length}
          xpEarned={xpEarned}
          subtitle="You explored iconic landmarks and natural wonders around the globe!"
          onPlayAgain={startSession}
        />
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  setupWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  sectionCard: { gap: 12 },
  label: { ...Typography.label, color: Colors.inkSecondary, marginTop: 2 },
  playWrap: { padding: Spacing.md, gap: 12, paddingBottom: 36 },
  playMapWrap: { flex: 1, padding: Spacing.sm, gap: 10 },
  landmarkCard: { gap: 8 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badgeEmoji: { fontSize: 38 },
  catTag: { ...Typography.label, color: Colors.orangeDark, fontSize: 11 },
  landmarkName: { fontSize: 21, fontWeight: '900', color: Colors.ink },
  clueText: { fontSize: 14, fontWeight: '600', color: Colors.inkSecondary, lineHeight: 20 },
  tipText: { fontSize: 12, fontWeight: '700', color: Colors.inkSecondary, textAlign: 'center' },
  choicesCol: { gap: 10 },
  factBanner: { borderRadius: Radii.lg, borderWidth: 2, padding: Spacing.md, gap: 10 },
  factTitle: { fontSize: 16, fontWeight: '900', color: Colors.ink, textAlign: 'center' },
  factBody: { fontSize: 13, fontWeight: '600', color: Colors.ink, textAlign: 'center', lineHeight: 19 },
});
