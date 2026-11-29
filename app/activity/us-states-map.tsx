import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ChipRow,
  PlayCard,
  ScreenShell,
  SessionSummary,
  TactileButton,
} from '../../src/components/DuolingoUI';
import { InteractiveMap, MapFeature } from '../../src/components/InteractiveMap';
import usMapData from '../../src/data/usMapPaths.json';
import { US_STATES, USRegion, USStateInfo } from '../../src/data/usStates';
import { calculateSessionXp, selectPracticeQueue } from '../../src/engine/leitner';
import { useProfiles } from '../../src/storage/ProfileContext';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess } from '../../src/utils/haptics';

type RegionFilter = 'All' | USRegion;
type MapMode = 'tap' | 'identify';
type Phase = 'setup' | 'play' | 'summary';

const REGION_VIEWBOX: Record<RegionFilter, [number, number, number, number]> = {
  All: [0, 0, 975, 610],
  Northeast: [690, 50, 270, 260],
  Midwest: [410, 45, 360, 310],
  South: [400, 210, 480, 355],
  West: [0, 20, 485, 575],
};

export default function USStatesMapScreen() {
  const { activeProfile, loadMasteryMap, recordItemResult, logCompletedSession } = useProfiles();

  const [region, setRegion] = useState<RegionFilter>('All');
  const [mode, setMode] = useState<MapMode>('tap');
  const [roundSize, setRoundSize] = useState<'10' | '20' | 'all'>('10');
  const [phase, setPhase] = useState<Phase>('setup');

  const [queue, setQueue] = useState<USStateInfo[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [missesOnCurrent, setMissesOnCurrent] = useState(0);
  const [solvedIds, setSolvedIds] = useState<Record<string, string>>({});
  const [wrongFlashId, setWrongFlashId] = useState<string | null>(null);
  const [hintActive, setHintActive] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  const features = usMapData.features as MapFeature[];
  const baseViewBox = usMapData.viewBox as [number, number, number, number];

  const regionStates = useMemo(
    () => (region === 'All' ? US_STATES : US_STATES.filter((s) => s.region === region)),
    [region],
  );
  const playableIds = useMemo(() => new Set(regionStates.map((s) => s.fips)), [regionStates]);

  const current = queue[index];

  const identifyChoices = useMemo(() => {
    if (!current || mode !== 'identify') return [];
    const pool = regionStates.filter((s) => s.fips !== current.fips);
    const others = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    return [current, ...others].sort(() => Math.random() - 0.5);
  }, [current, mode, regionStates]);

  const startSession = async () => {
    const mastery = await loadMasteryMap('us-states-map');
    const desired =
      roundSize === 'all' ? regionStates.length : Math.min(regionStates.length, Number(roundSize));
    const keys = selectPracticeQueue(
      regionStates.map((s) => s.fips),
      mastery,
      desired,
    );
    const byFips = new Map(regionStates.map((s) => [s.fips, s]));
    const selected = keys.map((k) => byFips.get(k)!).filter(Boolean);

    setQueue(selected);
    setIndex(0);
    setScore(0);
    setMissesOnCurrent(0);
    setSolvedIds({});
    setWrongFlashId(null);
    setHintActive(false);
    setStatusMessage('');
    startTimeRef.current = Date.now();
    setPhase('play');
  };

  const advance = async (nextScore: number) => {
    if (index + 1 >= queue.length) {
      const xp = calculateSessionXp(nextScore, queue.length);
      setXpEarned(xp);
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      await logCompletedSession({
        activityId: 'us-states-map',
        tier: activeProfile?.tier ?? 'kids8',
        score: nextScore,
        total: queue.length,
        xpEarned: xp,
        durationSec,
      });
      setPhase('summary');
      return;
    }
    setIndex((i) => i + 1);
    setMissesOnCurrent(0);
    setWrongFlashId(null);
    setHintActive(false);
    setStatusMessage('');
  };

  const handleMapTap = (tappedFips: string) => {
    if (mode !== 'tap' || !current) return;

    if (tappedFips === current.fips) {
      hapticSuccess();
      const firstTry = missesOnCurrent === 0 && !hintActive;
      const nextScore = firstTry ? score + 1 : score;
      setScore(nextScore);
      setSolvedIds((prev) => ({
        ...prev,
        [current.fips]: firstTry ? Colors.mapCorrect : Colors.gold,
      }));
      setStatusMessage(`✅ Yes! That’s ${current.name} (${current.code})`);
      recordItemResult('us-states-map', current.fips, firstTry);
      setTimeout(() => advance(nextScore), 650);
    } else {
      hapticError();
      const tappedState = US_STATES.find((s) => s.fips === tappedFips);
      const nextMisses = missesOnCurrent + 1;
      setMissesOnCurrent(nextMisses);
      setWrongFlashId(tappedFips);
      setStatusMessage(
        tappedState
          ? `That’s ${tappedState.name} — keep looking for ${current.name}!`
          : `Try again — find ${current.name}!`,
      );
      if (nextMisses >= 2) {
        setHintActive(true);
      }
      setTimeout(() => setWrongFlashId(null), 550);
    }
  };

  const handleIdentifyChoice = (pickedFips: string) => {
    if (!current) return;
    const isCorrect = pickedFips === current.fips;
    const nextScore = isCorrect ? score + 1 : score;
    setScore(nextScore);
    if (isCorrect) hapticSuccess();
    else hapticError();

    setSolvedIds((prev) => ({
      ...prev,
      [current.fips]: isCorrect ? Colors.mapCorrect : Colors.mapWrong,
    }));
    setStatusMessage(
      isCorrect ? `✅ Correct! ${current.name}` : `❌ That state is ${current.name} (${current.code})`,
    );
    recordItemResult('us-states-map', current.fips, isCorrect);
    setTimeout(() => advance(nextScore), 800);
  };

  const featureColors = useMemo(() => {
    const colors: Record<string, string> = { ...solvedIds };
    if (mode === 'identify' && current) {
      colors[current.fips] = Colors.mapHighlight;
    }
    if (mode === 'tap' && hintActive && current) {
      colors[current.fips] = Colors.mapHint;
    }
    if (wrongFlashId) {
      colors[wrongFlashId] = Colors.mapWrong;
    }
    return colors;
  }, [solvedIds, mode, current, hintActive, wrongFlashId]);

  return (
    <ScreenShell
      title="US States Map"
      emoji="🗺️"
      progress={phase === 'play' ? index / Math.max(1, queue.length) : undefined}
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={styles.label}>REGION</Text>
            <ChipRow<RegionFilter>
              value={region}
              onChange={setRegion}
              accentColor={Colors.teal}
              accentShadow={Colors.tealDark}
              options={[
                { id: 'All', label: 'All 50 States' },
                { id: 'Northeast', label: 'Northeast' },
                { id: 'Midwest', label: 'Midwest' },
                { id: 'South', label: 'South' },
                { id: 'West', label: 'West' },
              ]}
            />

            <Text style={styles.label}>PLAY MODE</Text>
            <ChipRow<MapMode>
              value={mode}
              onChange={setMode}
              accentColor={Colors.blue}
              accentShadow={Colors.blueDark}
              options={[
                { id: 'tap', label: 'Tap-to-Find', emoji: '👆' },
                { id: 'identify', label: 'Identify Highlighted', emoji: '✨' },
              ]}
            />

            <Text style={styles.label}>ROUND SIZE</Text>
            <ChipRow<'10' | '20' | 'all'>
              value={roundSize}
              onChange={setRoundSize}
              accentColor={Colors.purple}
              accentShadow={Colors.purpleDark}
              options={[
                { id: '10', label: '10 States' },
                { id: '20', label: '20 States' },
                { id: 'all', label: `All (${regionStates.length})` },
              ]}
            />
          </PlayCard>

          <InteractiveMap
            features={features}
            baseViewBox={baseViewBox}
            initialViewBox={REGION_VIEWBOX[region]}
            playableIds={playableIds}
            height={210}
          />

          <TactileButton
            title="Start US Map Challenge"
            emoji="🗺️"
            size="lg"
            color={Colors.teal}
            shadowColor={Colors.tealDark}
            onPress={startSession}
          />
        </ScrollView>
      ) : phase === 'play' && current ? (
        <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.promptBar}>
            <View style={styles.promptLeft}>
              <Text style={styles.promptSub}>
                {mode === 'tap'
                  ? `STATE ${index + 1} OF ${queue.length} • TAP ON MAP`
                  : `STATE ${index + 1} OF ${queue.length} • WHICH STATE IS GOLD?`}
              </Text>
              <Text style={styles.promptTarget}>
                {mode === 'tap' ? current.name : 'Identify the highlighted state'}
              </Text>
            </View>
            {mode === 'tap' && !hintActive ? (
              <TactileButton
                title="Hint"
                size="sm"
                outline
                onPress={() => setHintActive(true)}
              />
            ) : null}
          </PlayCard>

          <InteractiveMap
            features={features}
            baseViewBox={baseViewBox}
            initialViewBox={REGION_VIEWBOX[region]}
            playableIds={playableIds}
            featureColors={featureColors}
            onSelectFeature={mode === 'tap' ? handleMapTap : undefined}
            height={320}
          />

          {statusMessage ? (
            <View style={styles.statusBanner}>
              <Text style={styles.statusText}>{statusMessage}</Text>
            </View>
          ) : (
            <Text style={styles.tipText}>
              Pinch or use + / − to zoom into smaller Northeast states. Blue dots mark tiny states!
            </Text>
          )}

          {mode === 'identify' ? (
            <View style={styles.choicesGrid}>
              {identifyChoices.map((opt) => (
                <TactileButton
                  key={opt.fips}
                  title={opt.name}
                  outline
                  style={styles.choiceBtn}
                  onPress={() => handleIdentifyChoice(opt.fips)}
                />
              ))}
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <SessionSummary
          score={score}
          total={queue.length}
          xpEarned={xpEarned}
          subtitle="First-try hits build your US Mastery Map!"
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
  playWrap: {
    padding: Spacing.md,
    gap: 12,
    paddingBottom: 36,
  },
  promptBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  promptLeft: {
    flex: 1,
  },
  promptSub: {
    ...Typography.label,
    color: Colors.inkSecondary,
    fontSize: 11,
  },
  promptTarget: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.ink,
    marginTop: 2,
  },
  statusBanner: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.border,
    padding: 12,
  },
  statusText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
    textAlign: 'center',
  },
  tipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkSecondary,
    textAlign: 'center',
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
});
