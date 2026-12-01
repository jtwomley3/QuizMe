import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ACTIVITIES } from '../src/data/activities';
import { useProfiles } from '../src/storage/ProfileContext';
import { AGE_TIER_SHORT, ActivityCategory } from '../src/types';
import { Colors, Radii, Spacing, Typography } from '../src/theme';
import { hapticTap } from '../src/utils/haptics';

type FilterId = 'all' | ActivityCategory;

const FILTERS: { id: FilterId; label: string; emoji: string }[] = [
  { id: 'all', label: 'All Games', emoji: '✨' },
  { id: 'cards', label: 'Card Games', emoji: '🃏' },
  { id: 'flashcards', label: 'Flashcards', emoji: '🧠' },
  { id: 'maps', label: 'Maps', emoji: '🗺️' },
  { id: 'puzzles', label: 'Puzzles', emoji: '🧩' },
  { id: 'history', label: 'History', emoji: '⏳' },
  { id: 'tabletop', label: '2-Player', emoji: '♟️' },
];

export default function HomeScreen() {
  const { ready, activeProfile } = useProfiles();
  const [filter, setFilter] = useState<FilterId>('all');

  if (!ready || !activeProfile) {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={Colors.green} />
        <Text style={styles.loadingText}>Loading QuizMe...</Text>
      </SafeAreaView>
    );
  }

  const visibleActivities =
    filter === 'all' ? ACTIVITIES : ACTIVITIES.filter((a) => a.category === filter);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => {
            hapticTap();
            router.push('/profiles');
          }}
          style={styles.profilePill}
        >
          <View style={[styles.avatarCircle, { backgroundColor: activeProfile.color }]}>
            <Text style={styles.avatarEmoji}>{activeProfile.avatar}</Text>
          </View>
          <View>
            <Text style={styles.profileName} numberOfLines={1}>
              {activeProfile.name}
            </Text>
            <Text style={styles.profileTier}>{AGE_TIER_SHORT[activeProfile.tier]} • Switch ▾</Text>
          </View>
        </Pressable>

        <View style={styles.topBadges}>
          <Pressable
            onPress={() => {
              hapticTap();
              router.push('/stats');
            }}
            style={styles.badgePill}
          >
            <Text style={styles.badgeEmoji}>🔥</Text>
            <Text style={[styles.badgeValue, { color: Colors.orangeDark }]}>
              {activeProfile.streakDays}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticTap();
              router.push('/stats');
            }}
            style={styles.badgePill}
          >
            <Text style={styles.badgeEmoji}>⭐</Text>
            <Text style={[styles.badgeValue, { color: Colors.goldDark }]}>
              {activeProfile.xp}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticTap();
              router.push('/stats');
            }}
            style={styles.statsBtn}
            accessibilityLabel="Progress and Stats"
          >
            <Text style={styles.statsBtnText}>📊</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Banner */}
        <View style={styles.banner}>
          <View style={styles.bannerTextWrap}>
            <Text style={styles.bannerTitle}>Ready to play, {activeProfile.name}?</Text>
            <Text style={styles.bannerSub}>
              Pick a quiz, map adventure, puzzle, or challenge someone to Tabletop Chess!
            </Text>
          </View>
          <Text style={styles.bannerMascot}>🦉</Text>
        </View>

        {/* Category Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  hapticTap();
                  setFilter(item.id);
                }}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {item.emoji} {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Activity Cards Grid (grouped into clean sections on 'All Games') */}
        {filter === 'all' ? (
          <>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>🃏 Card Games</Text>
              <Text style={styles.sectionCount}>Play 9 • Rook • Solitaire</Text>
            </View>
            <View style={styles.grid}>
              {ACTIVITIES.filter((a) => a.category === 'cards').map((act) => (
                <Pressable
                  key={act.id}
                  onPress={() => {
                    hapticTap();
                    router.push(act.route as never);
                  }}
                  style={({ pressed }) => [
                    styles.activityCard,
                    {
                      borderBottomWidth: pressed ? 2 : 5,
                      transform: [{ translateY: pressed ? 3 : 0 }],
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.activityIconBox,
                      {
                        backgroundColor: act.accentColor,
                        borderBottomColor: act.accentShadow,
                      },
                    ]}
                  >
                    <Text style={styles.activityEmoji}>{act.emoji}</Text>
                  </View>
                  <Text style={styles.activityTitle} numberOfLines={2}>
                    {act.title}
                  </Text>
                  <Text style={styles.activitySub} numberOfLines={2}>
                    {act.subtitle}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>📚 Learning & Puzzles</Text>
            </View>
            <View style={styles.grid}>
              {ACTIVITIES.filter((a) => a.category !== 'cards' && a.category !== 'tabletop').map((act) => (
                <Pressable
                  key={act.id}
                  onPress={() => {
                    hapticTap();
                    router.push(act.route as never);
                  }}
                  style={({ pressed }) => [
                    styles.activityCard,
                    {
                      borderBottomWidth: pressed ? 2 : 5,
                      transform: [{ translateY: pressed ? 3 : 0 }],
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.activityIconBox,
                      {
                        backgroundColor: act.accentColor,
                        borderBottomColor: act.accentShadow,
                      },
                    ]}
                  >
                    <Text style={styles.activityEmoji}>{act.emoji}</Text>
                  </View>
                  <Text style={styles.activityTitle} numberOfLines={2}>
                    {act.title}
                  </Text>
                  <Text style={styles.activitySub} numberOfLines={2}>
                    {act.subtitle}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>♟️ Tabletop Two-Player</Text>
            </View>
            <View style={styles.grid}>
              {ACTIVITIES.filter((a) => a.category === 'tabletop').map((act) => (
                <Pressable
                  key={act.id}
                  onPress={() => {
                    hapticTap();
                    router.push(act.route as never);
                  }}
                  style={({ pressed }) => [
                    styles.activityCard,
                    {
                      borderBottomWidth: pressed ? 2 : 5,
                      transform: [{ translateY: pressed ? 3 : 0 }],
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.activityIconBox,
                      {
                        backgroundColor: act.accentColor,
                        borderBottomColor: act.accentShadow,
                      },
                    ]}
                  >
                    <Text style={styles.activityEmoji}>{act.emoji}</Text>
                    {act.isMultiplayer ? (
                      <View style={styles.mpBadge}>
                        <Text style={styles.mpBadgeText}>2P</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.activityTitle} numberOfLines={2}>
                    {act.title}
                  </Text>
                  <Text style={styles.activitySub} numberOfLines={2}>
                    {act.subtitle}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.grid}>
            {visibleActivities.map((act) => (
              <Pressable
                key={act.id}
                onPress={() => {
                  hapticTap();
                  router.push(act.route as never);
                }}
                style={({ pressed }) => [
                  styles.activityCard,
                  {
                    borderBottomWidth: pressed ? 2 : 5,
                    transform: [{ translateY: pressed ? 3 : 0 }],
                  },
                ]}
              >
                <View
                  style={[
                    styles.activityIconBox,
                    {
                      backgroundColor: act.accentColor,
                      borderBottomColor: act.accentShadow,
                    },
                  ]}
                >
                  <Text style={styles.activityEmoji}>{act.emoji}</Text>
                  {act.isMultiplayer ? (
                    <View style={styles.mpBadge}>
                      <Text style={styles.mpBadgeText}>2P</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.activityTitle} numberOfLines={2}>
                  {act.title}
                </Text>
                <Text style={styles.activitySub} numberOfLines={2}>
                  {act.subtitle}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  loadingWrap: {
    flex: 1,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    ...Typography.h3,
    color: Colors.inkSecondary,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    backgroundColor: Colors.surface,
    borderBottomWidth: 2,
    borderBottomColor: Colors.border,
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '55%',
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  avatarEmoji: {
    fontSize: 22,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.ink,
  },
  profileTier: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
  topBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.pill,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  badgeEmoji: {
    fontSize: 15,
  },
  badgeValue: {
    fontSize: 14,
    fontWeight: '900',
  },
  statsBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.blueLight,
    borderWidth: 2,
    borderColor: Colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsBtnText: {
    fontSize: 18,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: 36,
    gap: 14,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.green,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderColor: Colors.greenDark,
    borderBottomWidth: 5,
    padding: Spacing.md,
    gap: 12,
  },
  bannerTextWrap: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.white,
  },
  bannerSub: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.92)',
    marginTop: 4,
    lineHeight: 18,
  },
  bannerMascot: {
    fontSize: 44,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.border,
  },
  filterPillActive: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blueDark,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
  },
  filterTextActive: {
    color: Colors.white,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.ink,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  activityCard: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderColor: Colors.border,
    padding: 14,
    gap: 8,
  },
  activityIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activityEmoji: {
    fontSize: 30,
  },
  mpBadge: {
    position: 'absolute',
    top: -6,
    right: -8,
    backgroundColor: Colors.gold,
    borderRadius: Radii.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: Colors.goldDark,
  },
  mpBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.ink,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.ink,
  },
  activitySub: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkSecondary,
    lineHeight: 16,
  },
});
