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
import {
  CONTINENTS,
  CONTINENT_VIEWBOX,
  Continent,
  getCountryContinent,
  getCountryDisplayName,
  getCountryMinTier,
  isPlayableCountry,
  matchesTier,
} from '../../src/data/worldCountries';
import { calculateSessionXp, selectPracticeQueue } from '../../src/engine/leitner';
import { useProfiles } from '../../src/storage/ProfileContext';
import { AgeTier } from '../../src/types';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess } from '../../src/utils/haptics';

type Scope = 'World' | Continent;
type MapMode = 'tap' | 'identify';
type Phase = 'setup' | 'play' | 'summary';

interface PlayableCountry {
  id: string;
  name: string;
  continent: Continent;
}

export default function WorldMapScreen() {
  const { activeProfile, loadMasteryMap, recordItemResult, logCompletedSession } = useProfiles();

  const [tier, setTier] = useState<AgeTier>(activeProfile?.tier ?? 'kids8');
  const [scope, setScope] = useState<Scope>('Europe');
  const [mode, setMode] = useState<MapMode>('tap');
  const [roundSize, setRoundSize] = useState<'10' | '20' | 'all'>('10');
  const [phase, setPhase] = useState<Phase>('setup');

  const [queue, setQueue] = useState<PlayableCountry[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [solvedIds, setSolvedIds] = useState<Record<string, string>>({});
  const [wrongFlashId, setWrongFlashId] = useState<string | null>(null);
  const [hintActive, setHintActive] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  const features = worldMapData.features as MapFeature[];
  const baseViewBox = worldMapData.viewBox as [number, number, number, number];

  const allCountries = useMemo<PlayableCountry[]>(() => {
    const list: PlayableCountry[] = [];
    for (const f of features) {
      if (!isPlayableCountry(f.id)) continue;
      const cont = getCountryContinent(f.id);
      if (!cont) continue;
      list.push({
        id: f.id,
        name: getCountryDisplayName(f.id, f.name),
        continent: cont,
      });
    }
    return list;
  }, [features]);

  const scopedCountries = useMemo(() => {
    return allCountries.filter((c) => {
      if (scope !== 'World' && c.continent !== scope) return false;
      return matchesTier(getCountryMinTier(c.id), tier);
    });
  }, [allCountries, scope, tier]);

  // All countries in the chosen continent remain tappable for realistic challenge
  const continentTappableIds = useMemo(() => {
    const list = scope === 'World' ? allCountries : allCountries.filter((c) => c.continent === scope);
    return new Set(list.map((c) => c.id));
  }, [allCountries, scope]);

  const current = queue[index];

  const identifyChoices = useMemo(() => {
    if (!current || mode !== 'identify') return [];
    const pool = scopedCountries.filter((c) => c.id !== current.id);
    const others = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    return [current, ...others].sort(() => Math.random() - 0.5);
  }, [current, mode, scopedCountries]);

  const startSession = async () => {
    const mastery = await loadMasteryMap('world-map');
    const desired =
      roundSize === 'all'
        ? scopedCountries.length
        : Math.min(scopedCountries.length, Number(roundSize));
    const keys = selectPracticeQueue(
      scopedCountries.map((c) => c.id),
      mastery,
      desired,
    );
    const byId = new Map(scopedCountries.map((c) => [c.id, c]));
    const selected = keys.map((k) => byId.get(k)!).filter(Boolean);

    setQueue(selected);
    setIndex(0);
    setScore(0);
    setMisses(0);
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
        activityId: 'world-map',
        tier,
        score: nextScore,
        total: queue.length,
        xpEarned: xp,
        durationSec,
      });
      setPhase('summary');
      return;
    }
    setIndex((i) => i + 1);
    setMisses(0);
    setWrongFlashId(null);
    setHintActive(false);
    setStatusMessage('');
  };

  const handleMapTap = (tappedId: string) => {
    if (mode !== 'tap' || !current) return;
    if (tappedId === current.id) {
      hapticSuccess();
      const firstTry = misses === 0 && !hintActive;
      const nextScore = firstTry ? score + 1 : score;
      setScore(nextScore);
      setSolvedIds((prev) => ({
        ...prev,
        [current.id]: firstTry ? Colors.mapCorrect : Colors.gold,
      }));
      setStatusMessage(`✅ Yes! That’s ${current.name}`);
      recordItemResult('world-map', current.id, firstTry);
      setTimeout(() => advance(nextScore), 650);
    } else {
      hapticError();
      const tappedCountry = allCountries.find((c) => c.id === tappedId);
      const nextMisses = misses + 1;
      setMisses(nextMisses);
      setWrongFlashId(tappedId);
      setStatusMessage(
        tappedCountry
          ? `That’s ${tappedCountry.name} — keep looking for ${current.name}!`
          : `Try again — find ${current.name}!`,
      );
      if (nextMisses >= 2) setHintActive(true);
      setTimeout(() => setWrongFlashId(null), 550);
    }
  };

  const handleIdentify = (pickedId: string) => {
    if (!current) return;
    const isCorrect = pickedId === current.id;
    const nextScore = isCorrect ? score + 1 : score;
    setScore(nextScore);
    if (isCorrect) hapticSuccess();
    else hapticError();
    setSolvedIds((prev) => ({
      ...prev,
      [current.id]: isCorrect ? Colors.mapCorrect : Colors.mapWrong,
    }));
    setStatusMessage(
      isCorrect ? `✅ Correct! ${current.name}` : `❌ That country is ${current.name}`,
    );
    recordItemResult('world-map', current.id, isCorrect);
    setTimeout(() => advance(nextScore), 800);
  };

  const featureColors = useMemo(() => {
    const colors: Record<string, string> = { ...solvedIds };
    if (mode === 'identify' && current) colors[current.id] = Colors.mapHighlight;
    if (mode === 'tap' && hintActive && current) colors[current.id] = Colors.mapHint;
    if (wrongFlashId) colors[wrongFlashId] = Colors.mapWrong;
    return colors;
  }, [solvedIds, mode, current, hintActive, wrongFlashId]);

  return (
    <ScreenShell
      title="World Countries Map"
      emoji="🌍"
      progress={phase === 'play' ? index / Math.max(1, queue.length) : undefined}
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={styles.label}>DIFFICULTY TIER ({scopedCountries.length} COUNTRIES)</Text>
            <TierSelector value={tier} onChange={setTier} />

            <Text style={styles.label}>CONTINENT / REGION</Text>
            <ChipRow<Scope>
              value={scope}
              onChange={setScope}
              accentColor={Colors.purple}
              accentShadow={Colors.purpleDark}
              options={[
                { id: 'World', label: 'Full World', emoji: '🌍' },
                ...CONTINENTS.map((c) => ({ id: c as Scope, label: c })),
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
              accentColor={Colors.green}
              accentShadow={Colors.greenDark}
              options={[
                { id: '10', label: '10 Countries' },
                { id: '20', label: '20 Countries' },
                { id: 'all', label: `All (${scopedCountries.length})` },
              ]}
            />
          </PlayCard>

          <InteractiveMap
            features={features}
            baseViewBox={baseViewBox}
            initialViewBox={CONTINENT_VIEWBOX[scope]}
            playableIds={continentTappableIds}
            height={210}
          />

          <TactileButton
            title={`Explore ${scope}`}
            emoji="🌍"
            size="lg"
            color={Colors.purple}
            shadowColor={Colors.purpleDark}
            disabled={scopedCountries.length === 0}
            onPress={startSession}
          />
        </ScrollView>
      ) : phase === 'play' && current ? (
        <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.promptBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.promptSub}>
                {mode === 'tap'
                  ? `${scope.toUpperCase()} • ${index + 1}/${queue.length} • TAP COUNTRY`
                  : `${scope.toUpperCase()} • ${index + 1}/${queue.length} • NAME GOLD COUNTRY`}
              </Text>
              <Text style={styles.promptTarget}>
                {mode === 'tap' ? current.name : 'Which country is highlighted?'}
              </Text>
            </View>
            {mode === 'tap' && !hintActive ? (
              <TactileButton title="Hint" size="sm" outline onPress={() => setHintActive(true)} />
            ) : null}
          </PlayCard>

          <InteractiveMap
            features={features}
            baseViewBox={baseViewBox}
            initialViewBox={CONTINENT_VIEWBOX[scope]}
            playableIds={continentTappableIds}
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
              Zoom in with pinch or + / − buttons. Blue pins help tap small & island nations!
            </Text>
          )}

          {mode === 'identify' ? (
            <View style={styles.choicesGrid}>
              {identifyChoices.map((opt) => (
                <TactileButton
                  key={opt.id}
                  title={opt.name}
                  outline
                  style={styles.choiceBtn}
                  onPress={() => handleIdentify(opt.id)}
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
          subtitle={`Nice exploring ${scope}! Missed nations will show up sooner next time.`}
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
  promptBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  promptSub: { ...Typography.label, color: Colors.inkSecondary, fontSize: 11 },
  promptTarget: { fontSize: 22, fontWeight: '900', color: Colors.ink, marginTop: 2 },
  statusBanner: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.border,
    padding: 12,
  },
  statusText: { fontSize: 15, fontWeight: '800', color: Colors.ink, textAlign: 'center' },
  tipText: { fontSize: 12, fontWeight: '600', color: Colors.inkSecondary, textAlign: 'center' },
  choicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  choiceBtn: { width: '48%' },
});
