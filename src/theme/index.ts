/**
 * Unified Duolingo-inspired playful design system.
 * Consistent across all profiles (Kids 8+, Teens 13+, Adults).
 */
export const Colors = {
  // Primary playful accents (with darker shade for 3D tactile bottom borders)
  green: '#58CC02',
  greenDark: '#46A302',
  greenLight: '#D7FFB8',

  blue: '#1CB0F6',
  blueDark: '#1899D6',
  blueLight: '#DDF4FF',

  gold: '#FFC800',
  goldDark: '#E5A400',
  goldLight: '#FFF5CC',

  orange: '#FF9600',
  orangeDark: '#CC7800',
  orangeLight: '#FFE7C2',

  red: '#FF4B4B',
  redDark: '#EA2B2B',
  redLight: '#FFDFE0',

  purple: '#A560E8',
  purpleDark: '#823DC7',
  purpleLight: '#F3E5FF',

  teal: '#00B8A9',
  tealDark: '#008F83',
  tealLight: '#D4F8F4',

  pink: '#FF6B9D',
  pinkDark: '#D94678',
  pinkLight: '#FFE0EC',

  // Neutrals
  bg: '#F4F7FB',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF3F9',
  border: '#DCE4EE',
  borderDark: '#C2CEDE',

  // Ink / Text
  ink: '#222E3A',
  inkSecondary: '#5A6B7C',
  inkMuted: '#8B9AA8',
  white: '#FFFFFF',

  // Map colors (colorblind-conscious high-contrast hues)
  mapOcean: '#CBE9FF',
  mapLand: '#E5ECF4',
  mapLandStroke: '#8EA2B8',
  mapHighlight: '#FFC800',
  mapCorrect: '#58CC02',
  mapWrong: '#FF4B4B',
  mapHint: '#A560E8',
  mapMastered: '#2EB872',
  mapLearning: '#7ED6DF',
} as const;

export const PROFILE_AVATARS = [
  '🦉', '🦊', '🐼', '🦁', '🐙', '🦄', '🐸', '🦖', '🚀', '🌟', '🧠', '♟️',
] as const;

export const PROFILE_COLORS = [
  Colors.green,
  Colors.blue,
  Colors.purple,
  Colors.orange,
  Colors.teal,
  Colors.pink,
  Colors.red,
  Colors.gold,
] as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
} as const;

export const Radii = {
  sm: 10,
  md: 16,
  lg: 22,
  pill: 999,
} as const;

export const Typography = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: Colors.ink, letterSpacing: -0.3 },
  h2: { fontSize: 22, fontWeight: '800' as const, color: Colors.ink },
  h3: { fontSize: 18, fontWeight: '700' as const, color: Colors.ink },
  body: { fontSize: 15, fontWeight: '600' as const, color: Colors.ink },
  caption: { fontSize: 13, fontWeight: '600' as const, color: Colors.inkSecondary },
  label: { fontSize: 12, fontWeight: '800' as const, letterSpacing: 0.6, textTransform: 'uppercase' as const },
};
