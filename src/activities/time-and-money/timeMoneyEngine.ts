import { AgeTier } from '../../types';

export type TimeMode = 'read' | 'set' | 'elapsed';
export type MoneyMode = 'count' | 'build' | 'change';

export interface TimeQuestion {
  id: string;
  mode: TimeMode;
  hour: number; // 1..12
  minute: number; // 0..59
  targetHour: number; // 1..12
  targetMinute: number; // 0..59
  elapsedMinutes?: number;
  prompt: string;
  answerLabel: string;
  choices: string[];
}

export interface CoinDenomination {
  id: 'quarter' | 'dime' | 'nickel' | 'penny' | 'bill1' | 'bill5' | 'bill10' | 'bill20';
  label: string;
  cents: number;
  isBill: boolean;
  color: string;
  borderColor: string;
  size: number;
}

export const US_CURRENCY: CoinDenomination[] = [
  { id: 'bill20', label: '$20', cents: 2000, isBill: true, color: '#78C679', borderColor: '#3B7A3E', size: 68 },
  { id: 'bill10', label: '$10', cents: 1000, isBill: true, color: '#9BD28E', borderColor: '#48824B', size: 68 },
  { id: 'bill5', label: '$5', cents: 500, isBill: true, color: '#A9D99E', borderColor: '#4F8C52', size: 68 },
  { id: 'bill1', label: '$1', cents: 100, isBill: true, color: '#BFE4B7', borderColor: '#5B945E', size: 68 },
  { id: 'quarter', label: '25¢', cents: 25, isBill: false, color: '#D7DDE5', borderColor: '#8B98A8', size: 54 },
  { id: 'dime', label: '10¢', cents: 10, isBill: false, color: '#E2E7EE', borderColor: '#98A4B3', size: 42 },
  { id: 'nickel', label: '5¢', cents: 5, isBill: false, color: '#CED5DF', borderColor: '#8390A0', size: 48 },
  { id: 'penny', label: '1¢', cents: 1, isBill: false, color: '#DF9164', borderColor: '#9E5830', size: 44 },
];

export interface MoneyQuestion {
  id: string;
  mode: MoneyMode;
  prompt: string;
  targetCents: number;
  paidCents?: number;
  itemPriceCents?: number;
  trayItems: CoinDenomination['id'][];
  optimalPieceCount: number;
}

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function formatTime12(hour: number, minute: number): string {
  const h = ((hour - 1) % 12 + 12) % 12 + 1;
  const m = ((minute % 60) + 60) % 60;
  return `${h}:${m.toString().padStart(2, '0')}`;
}

export function addMinutes12(hour: number, minute: number, delta: number): { hour: number; minute: number } {
  const total = ((hour % 12) * 60 + minute + delta) % 720;
  const normalized = (total + 720) % 720;
  const nextHour = Math.floor(normalized / 60) || 12;
  const nextMinute = normalized % 60;
  return { hour: nextHour, minute: nextMinute };
}

export function formatCents(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const rem = cents % 100;
  return `$${dollars}.${rem.toString().padStart(2, '0')}`;
}

export function greedyCurrencyBreakdown(cents: number, allowedIds?: CoinDenomination['id'][]): CoinDenomination['id'][] {
  let remaining = cents;
  const pool = allowedIds
    ? US_CURRENCY.filter((c) => allowedIds.includes(c.id))
    : US_CURRENCY;
  const sorted = [...pool].sort((a, b) => b.cents - a.cents);
  const items: CoinDenomination['id'][] = [];
  for (const denom of sorted) {
    while (remaining >= denom.cents) {
      items.push(denom.id);
      remaining -= denom.cents;
    }
  }
  return items;
}

export function generateTimeQuestion(
  mode: TimeMode,
  tier: AgeTier,
  rng: () => number = Math.random,
): TimeQuestion {
  const step = tier === 'kids8' ? 5 : 1;
  const hour = randInt(1, 12, rng);
  const minute = randInt(0, Math.floor(59 / step), rng) * step;

  let targetHour = hour;
  let targetMinute = minute;
  let elapsedMinutes: number | undefined;
  let prompt = 'What time does the clock show?';

  if (mode === 'set') {
    prompt = `Set the clock to ${formatTime12(hour, minute)}`;
  } else if (mode === 'elapsed') {
    const deltaPool =
      tier === 'kids8'
        ? [15, 20, 30, 45, 60, 75, 90]
        : tier === 'teens13'
          ? [25, 35, 45, 55, 75, 85, 105, 130]
          : [37, 48, 67, 83, 95, 118, 145, 173];
    elapsedMinutes = deltaPool[Math.floor(rng() * deltaPool.length)];
    const end = addMinutes12(hour, minute, elapsedMinutes);
    targetHour = end.hour;
    targetMinute = end.minute;
    const hrs = Math.floor(elapsedMinutes / 60);
    const mins = elapsedMinutes % 60;
    const spanText =
      hrs > 0 && mins > 0
        ? `${hrs} hr ${mins} min`
        : hrs > 0
          ? `${hrs} hr`
          : `${mins} min`;
    prompt = `Clock shows ${formatTime12(hour, minute)}. What time will it be in ${spanText}?`;
  }

  const answerLabel = formatTime12(targetHour, targetMinute);
  const choiceSet = new Set<string>([answerLabel]);
  const offsets = [-60, 60, -15, 15, -5, 5, -10, 10, 30, -30];
  let idx = 0;
  while (choiceSet.size < 4 && idx < offsets.length * 2) {
    const off = offsets[Math.floor(rng() * offsets.length)];
    const alt = addMinutes12(targetHour, targetMinute, off);
    choiceSet.add(formatTime12(alt.hour, alt.minute));
    idx++;
  }
  const choices = Array.from(choiceSet);
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  return {
    id: `${mode}:${hour}:${minute}:${elapsedMinutes ?? 0}`,
    mode,
    hour,
    minute,
    targetHour,
    targetMinute,
    elapsedMinutes,
    prompt,
    answerLabel,
    choices,
  };
}

export function generateMoneyQuestion(
  mode: MoneyMode,
  tier: AgeTier,
  rng: () => number = Math.random,
): MoneyQuestion {
  if (mode === 'change') {
    const paidOptions = tier === 'kids8' ? [100, 500, 1000] : [500, 1000, 2000];
    const paidCents = paidOptions[Math.floor(rng() * paidOptions.length)];
    const minPrice = Math.max(25, Math.floor(paidCents * 0.15));
    const maxPrice = paidCents - 15;
    const rawPrice = randInt(minPrice, maxPrice, rng);
    const itemPriceCents = tier === 'kids8' ? Math.round(rawPrice / 5) * 5 : rawPrice;
    const changeCents = paidCents - itemPriceCents;
    const optimal = greedyCurrencyBreakdown(changeCents);

    return {
      id: `change:${itemPriceCents}:${paidCents}`,
      mode,
      prompt: `Item costs ${formatCents(itemPriceCents)}. Paid with ${formatCents(paidCents)}. Build the exact change!`,
      targetCents: changeCents,
      paidCents,
      itemPriceCents,
      trayItems: [],
      optimalPieceCount: optimal.length,
    };
  }

  const maxCents = tier === 'kids8' ? 350 : tier === 'teens13' ? 1495 : 2995;
  const minCents = tier === 'kids8' ? 35 : 115;
  const raw = randInt(minCents, maxCents, rng);
  const targetCents = tier === 'kids8' ? Math.round(raw / 5) * 5 : raw;
  const breakdown = greedyCurrencyBreakdown(targetCents);

  if (mode === 'count') {
    return {
      id: `count:${targetCents}`,
      mode,
      prompt: 'Count all the money on the tray!',
      targetCents,
      trayItems: breakdown,
      optimalPieceCount: breakdown.length,
    };
  }

  return {
    id: `build:${targetCents}`,
    mode,
    prompt: `Tap coins & bills to make exactly ${formatCents(targetCents)}`,
    targetCents,
    trayItems: [],
    optimalPieceCount: breakdown.length,
  };
}
