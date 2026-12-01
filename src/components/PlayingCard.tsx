import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  PlayNineCard,
  RookCard,
  RookColor,
  StandardCard,
  SUIT_SYMBOL,
  formatStandardRank,
  isRedSuit,
  rookCardPoints,
} from '../engine/cards';
import { Colors, Radii } from '../theme';

// ---------- Standard Playing Card (Solitaire) ----------
export function StandardCardView({
  card,
  width = 48,
  height = 68,
  selected = false,
  highlighted = false,
  onPress,
  style,
}: {
  card: StandardCard;
  width?: number;
  height?: number;
  selected?: boolean;
  highlighted?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const red = isRedSuit(card.suit);
  const rankStr = formatStandardRank(card.rank);
  const suitStr = SUIT_SYMBOL[card.suit];
  const cornerFont = Math.max(10, Math.round(width * 0.27));
  const centerFont = Math.max(16, Math.round(width * 0.45));

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[
        styles.cardBase,
        {
          width,
          height,
          borderRadius: Math.max(6, Math.round(width * 0.14)),
          backgroundColor: card.faceUp ? Colors.white : Colors.blue,
          borderColor: selected
            ? Colors.goldDark
            : highlighted
              ? Colors.green
              : card.faceUp
                ? Colors.borderDark
                : Colors.blueDark,
          borderWidth: selected || highlighted ? 2.5 : 1.5,
        },
        style,
      ]}
    >
      {card.faceUp ? (
        <View style={styles.stdInner}>
          <View style={styles.stdCorner}>
            <Text
              style={[
                styles.stdRank,
                { fontSize: cornerFont, color: red ? Colors.redDark : Colors.ink },
              ]}
            >
              {rankStr}
              {suitStr}
            </Text>
          </View>
          <Text
            style={[
              styles.stdCenter,
              { fontSize: centerFont, color: red ? Colors.red : Colors.ink },
            ]}
          >
            {suitStr}
          </Text>
        </View>
      ) : (
        <View style={styles.cardBackPattern}>
          <Text style={{ fontSize: Math.max(14, Math.round(width * 0.36)) }}>🦉</Text>
        </View>
      )}
    </Pressable>
  );
}

// ---------- Play Nine Golf Card ----------
function playNineCardPalette(val: number): { bg: string; border: string; text: string; tag: string } {
  if (val === -5) return { bg: Colors.goldLight, border: Colors.goldDark, text: '#8C5E00', tag: 'HOLE IN 1' };
  if (val === 0) return { bg: Colors.greenLight, border: Colors.greenDark, text: Colors.greenDark, tag: 'EAGLE' };
  if (val <= 4) return { bg: Colors.blueLight, border: Colors.blueDark, text: Colors.blueDark, tag: 'PAR' };
  if (val <= 8) return { bg: Colors.purpleLight, border: Colors.purpleDark, text: Colors.purpleDark, tag: 'FAIRWAY' };
  return { bg: Colors.redLight, border: Colors.redDark, text: Colors.redDark, tag: 'HAZARD' };
}

export function PlayNineCardView({
  card,
  width = 68,
  height = 88,
  selected = false,
  matched = false,
  onPress,
  style,
}: {
  card: PlayNineCard;
  width?: number;
  height?: number;
  selected?: boolean;
  matched?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const pal = playNineCardPalette(card.value);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[
        styles.cardBase,
        {
          width,
          height,
          borderRadius: Radii.md - 2,
          backgroundColor: card.faceUp ? pal.bg : Colors.green,
          borderColor: selected
            ? Colors.goldDark
            : matched
              ? Colors.greenDark
              : card.faceUp
                ? pal.border
                : Colors.greenDark,
          borderWidth: selected ? 3 : 2,
          borderBottomWidth: selected ? 4 : 4,
          opacity: matched && card.faceUp && card.value !== -5 ? 0.85 : 1,
        },
        style,
      ]}
    >
      {card.faceUp ? (
        <View style={styles.p9Inner}>
          <Text style={[styles.p9Tag, { color: pal.text, fontSize: Math.max(8, Math.round(width * 0.12)) }]}>
            {matched && card.value !== -5 ? '0 PTS ✓' : pal.tag}
          </Text>
          <Text style={[styles.p9Val, { color: pal.text, fontSize: Math.max(20, Math.round(width * 0.38)) }]}>
            {card.value}
          </Text>
          <Text style={{ fontSize: Math.max(10, Math.round(width * 0.16)) }}>
            {card.value === -5 ? '⛳' : card.value === 0 ? '⭐' : '🏌️'}
          </Text>
        </View>
      ) : (
        <View style={styles.cardBackPattern}>
          <Text style={{ fontSize: Math.max(20, Math.round(width * 0.34)) }}>⛳</Text>
          <Text style={styles.p9BackLabel}>PLAY 9</Text>
        </View>
      )}
    </Pressable>
  );
}

// ---------- Rook Card ----------
export const ROOK_SUIT_THEME: Record<
  RookColor | 'rook',
  { bg: string; light: string; border: string; text: string; label: string }
> = {
  red: { bg: '#E53935', light: '#FFEBEE', border: '#B71C1C', text: '#C62828', label: 'RED' },
  green: { bg: '#43A047', light: '#E8F5E9', border: '#1B5E20', text: '#2E7D32', label: 'GREEN' },
  yellow: { bg: '#F9A825', light: '#FFFDE7', border: '#C17900', text: '#9A6000', label: 'YELLOW' },
  black: { bg: '#263238', light: '#ECEFF1', border: '#0F1720', text: '#1E293B', label: 'BLACK' },
  rook: { bg: '#7E57C2', light: '#F3E5F5', border: '#4A148C', text: '#6A1B9A', label: 'ROOK' },
};

export function RookCardView({
  card,
  width = 56,
  height = 80,
  selected = false,
  dimmed = false,
  onPress,
  style,
}: {
  card: RookCard;
  width?: number;
  height?: number;
  selected?: boolean;
  dimmed?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = ROOK_SUIT_THEME[card.suit];
  const pts = rookCardPoints(card);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress || dimmed}
      style={[
        styles.cardBase,
        {
          width,
          height,
          borderRadius: 10,
          backgroundColor: theme.light,
          borderColor: selected ? Colors.goldDark : theme.border,
          borderWidth: selected ? 3 : 2,
          borderBottomWidth: 4,
          opacity: dimmed ? 0.42 : 1,
          transform: [{ translateY: selected ? -10 : 0 }],
        },
        style,
      ]}
    >
      <View style={[styles.rookBand, { backgroundColor: theme.bg }]}>
        <Text style={styles.rookBandText}>{theme.label}</Text>
      </View>
      <View style={styles.rookBody}>
        <Text
          style={[
            styles.rookVal,
            { color: theme.text, fontSize: card.suit === 'rook' ? Math.round(width * 0.44) : Math.round(width * 0.38) },
          ]}
        >
          {card.suit === 'rook' ? '🦅' : card.value === 1 ? '1★' : String(card.value)}
        </Text>
        {pts > 0 ? (
          <View style={styles.rookPtsPill}>
            <Text style={styles.rookPtsText}>+{pts}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardBase: {
    overflow: 'hidden',
    elevation: 2,
  },
  stdInner: {
    flex: 1,
    padding: 3,
    justifyContent: 'space-between',
  },
  stdCorner: {
    alignItems: 'flex-start',
  },
  stdRank: {
    fontWeight: '900',
    lineHeight: 15,
  },
  stdCenter: {
    alignSelf: 'center',
    fontWeight: '900',
    marginBottom: 4,
  },
  cardBackPattern: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    margin: 3,
    borderRadius: 6,
  },
  p9Inner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    paddingHorizontal: 3,
  },
  p9Tag: {
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  p9Val: {
    fontWeight: '900',
  },
  p9BackLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.white,
    letterSpacing: 0.6,
    marginTop: 2,
  },
  rookBand: {
    width: '100%',
    paddingVertical: 2,
    alignItems: 'center',
  },
  rookBandText: {
    fontSize: 8,
    fontWeight: '900',
    color: Colors.white,
    letterSpacing: 0.5,
  },
  rookBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  rookVal: {
    fontWeight: '900',
  },
  rookPtsPill: {
    backgroundColor: Colors.goldLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: Colors.goldDark,
  },
  rookPtsText: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.ink,
  },
});
