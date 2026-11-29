import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { AGE_TIER_LABELS, AgeTier } from '../types';
import { Colors, Radii, Spacing, Typography } from '../theme';
import { hapticTap } from '../utils/haptics';

interface TactileButtonProps {
  title: string;
  onPress: () => void;
  color?: string;
  shadowColor?: string;
  textColor?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  emoji?: string;
  style?: StyleProp<ViewStyle>;
  outline?: boolean;
}

export function TactileButton({
  title,
  onPress,
  color = Colors.green,
  shadowColor = Colors.greenDark,
  textColor = Colors.white,
  disabled = false,
  size = 'md',
  emoji,
  style,
  outline = false,
}: TactileButtonProps) {
  const padV = size === 'sm' ? 9 : size === 'lg' ? 16 : 13;
  const padH = size === 'sm' ? 14 : size === 'lg' ? 22 : 18;
  const fontSize = size === 'sm' ? 14 : size === 'lg' ? 18 : 16;

  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        hapticTap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.btnBase,
        {
          backgroundColor: disabled
            ? Colors.border
            : outline
              ? Colors.surface
              : color,
          borderColor: disabled
            ? Colors.borderDark
            : outline
              ? Colors.borderDark
              : shadowColor,
          borderBottomWidth: pressed ? 2 : 5,
          transform: [{ translateY: pressed ? 3 : 0 }],
          paddingVertical: padV,
          paddingHorizontal: padH,
        },
        style,
      ]}
    >
      <View style={styles.btnContent}>
        {emoji ? <Text style={[styles.btnEmoji, { fontSize: fontSize + 2 }]}>{emoji}</Text> : null}
        <Text
          style={[
            styles.btnText,
            {
              fontSize,
              color: disabled ? Colors.inkMuted : outline ? Colors.ink : textColor,
            },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

export function PlayCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ProgressBar({
  progress,
  color = Colors.green,
  height = 14,
}: {
  progress: number; // 0..1
  color?: string;
  height?: number;
}) {
  const pct = Math.max(0, Math.min(1, progress)) * 100;
  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2 }]}>
      <View
        style={[
          styles.progressFill,
          { width: `${pct}%`, backgroundColor: color, borderRadius: height / 2 },
        ]}
      >
        <View style={[styles.progressGloss, { borderRadius: height / 2 }]} />
      </View>
    </View>
  );
}

export function TierSelector({
  value,
  onChange,
}: {
  value: AgeTier;
  onChange: (tier: AgeTier) => void;
}) {
  const tiers: AgeTier[] = ['kids8', 'teens13', 'adults'];
  return (
    <View style={styles.tierRow}>
      {tiers.map((tier) => {
        const active = tier === value;
        return (
          <Pressable
            key={tier}
            onPress={() => {
              hapticTap();
              onChange(tier);
            }}
            style={[
              styles.tierChip,
              active && {
                backgroundColor: Colors.blue,
                borderColor: Colors.blueDark,
              },
            ]}
          >
            <Text style={[styles.tierChipText, active && { color: Colors.white }]}>
              {AGE_TIER_LABELS[tier]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ChipRow<T extends string>({
  options,
  value,
  onChange,
  accentColor = Colors.green,
  accentShadow = Colors.greenDark,
}: {
  options: { id: T; label: string; emoji?: string }[];
  value: T;
  onChange: (val: T) => void;
  accentColor?: string;
  accentShadow?: string;
}) {
  return (
    <View style={styles.chipWrap}>
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <Pressable
            key={opt.id}
            onPress={() => {
              hapticTap();
              onChange(opt.id);
            }}
            style={[
              styles.chip,
              active && {
                backgroundColor: accentColor,
                borderColor: accentShadow,
              },
            ]}
          >
            <Text style={[styles.chipText, active && { color: Colors.white }]}>
              {opt.emoji ? `${opt.emoji} ` : ''}
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ScreenShell({
  title,
  emoji,
  progress,
  rightElement,
  onBack,
  children,
}: {
  title: string;
  emoji?: string;
  progress?: number;
  rightElement?: React.ReactNode;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            hapticTap();
            if (onBack) onBack();
            else if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Text style={styles.backText}>←</Text>
        </Pressable>

        {typeof progress === 'number' ? (
          <View style={styles.headerProgressWrap}>
            <ProgressBar progress={progress} />
          </View>
        ) : (
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {emoji ? `${emoji} ` : ''}
              {title}
            </Text>
          </View>
        )}

        <View style={styles.headerRight}>{rightElement}</View>
      </View>

      <View style={styles.body}>{children}</View>
    </SafeAreaView>
  );
}

export function SessionSummary({
  title = 'Awesome Work!',
  score,
  total,
  xpEarned,
  subtitle,
  onPlayAgain,
  onDone,
}: {
  title?: string;
  score: number;
  total: number;
  xpEarned: number;
  subtitle?: string;
  onPlayAgain: () => void;
  onDone?: () => void;
}) {
  const accuracy = total > 0 ? Math.round((score / total) * 100) : 100;
  const trophy = accuracy >= 90 ? '🏆' : accuracy >= 70 ? '🌟' : '💪';

  return (
    <View style={styles.summaryWrap}>
      <Text style={styles.summaryEmoji}>{trophy}</Text>
      <Text style={styles.summaryTitle}>{title}</Text>
      {subtitle ? <Text style={styles.summarySubtitle}>{subtitle}</Text> : null}

      <View style={styles.summaryStatsRow}>
        <PlayCard style={styles.summaryStatCard}>
          <Text style={[styles.summaryStatValue, { color: Colors.goldDark }]}>+{xpEarned}</Text>
          <Text style={styles.summaryStatLabel}>XP EARNED</Text>
        </PlayCard>
        <PlayCard style={styles.summaryStatCard}>
          <Text style={[styles.summaryStatValue, { color: Colors.greenDark }]}>
            {score}/{total}
          </Text>
          <Text style={styles.summaryStatLabel}>SCORE</Text>
        </PlayCard>
        <PlayCard style={styles.summaryStatCard}>
          <Text style={[styles.summaryStatValue, { color: Colors.blueDark }]}>{accuracy}%</Text>
          <Text style={styles.summaryStatLabel}>ACCURACY</Text>
        </PlayCard>
      </View>

      <View style={styles.summaryActions}>
        <TactileButton title="Play Again" emoji="🔁" onPress={onPlayAgain} size="lg" />
        <TactileButton
          title="Back to Home"
          outline
          onPress={() => {
            if (onDone) onDone();
            else router.replace('/');
          }}
          size="lg"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: 10,
    backgroundColor: Colors.surface,
    borderBottomWidth: 2,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.ink,
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.ink,
  },
  headerProgressWrap: {
    flex: 1,
  },
  headerRight: {
    minWidth: 40,
    alignItems: 'flex-end',
  },
  body: {
    flex: 1,
  },
  btnBase: {
    borderRadius: Radii.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnEmoji: {
    includeFontPadding: false,
  },
  btnText: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderColor: Colors.border,
    borderBottomWidth: 4,
    padding: Spacing.md,
  },
  progressTrack: {
    width: '100%',
    backgroundColor: Colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    justifyContent: 'flex-start',
    paddingTop: 3,
    paddingHorizontal: 6,
  },
  progressGloss: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  tierRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tierChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  tierChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderBottomWidth: 3,
    borderColor: Colors.border,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
  },
  summaryWrap: {
    flex: 1,
    padding: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  summaryEmoji: {
    fontSize: 72,
  },
  summaryTitle: {
    ...Typography.h1,
    textAlign: 'center',
  },
  summarySubtitle: {
    ...Typography.body,
    color: Colors.inkSecondary,
    textAlign: 'center',
  },
  summaryStatsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginVertical: 8,
  },
  summaryStatCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  summaryStatValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  summaryStatLabel: {
    ...Typography.label,
    color: Colors.inkSecondary,
    marginTop: 4,
    fontSize: 10,
  },
  summaryActions: {
    width: '100%',
    gap: 12,
    marginTop: 8,
  },
});
