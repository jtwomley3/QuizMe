import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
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
  CoinDenomination,
  MoneyMode,
  MoneyQuestion,
  TimeMode,
  TimeQuestion,
  US_CURRENCY,
  addMinutes12,
  formatCents,
  formatTime12,
  generateMoneyQuestion,
  generateTimeQuestion,
} from '../../src/activities/time-and-money/timeMoneyEngine';
import { calculateSessionXp } from '../../src/engine/leitner';
import { useProfiles } from '../../src/storage/ProfileContext';
import { AgeTier } from '../../src/types';
import { Colors, Radii, Spacing, Typography } from '../../src/theme';
import { hapticError, hapticSuccess, hapticTap } from '../../src/utils/haptics';

type Topic = 'time' | 'money';
type Phase = 'setup' | 'play' | 'summary';
const ROUND_LEN = 8;

function AnalogClockSvg({ hour, minute, size = 210 }: { hour: number; minute: number; size?: number }) {
  const cx = 100;
  const cy = 100;
  const r = 90;

  const minuteAngle = ((minute / 60) * 360 - 90) * (Math.PI / 180);
  const hourAngle = ((((hour % 12) + minute / 60) / 12) * 360 - 90) * (Math.PI / 180);

  const minX = cx + Math.cos(minuteAngle) * 64;
  const minY = cy + Math.sin(minuteAngle) * 64;
  const hrX = cx + Math.cos(hourAngle) * 44;
  const hrY = cy + Math.sin(hourAngle) * 44;

  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Circle cx={cx} cy={cy} r={r} fill={Colors.white} stroke={Colors.blueDark} strokeWidth={7} />
      <Circle cx={cx} cy={cy} r={r - 6} fill="none" stroke={Colors.blueLight} strokeWidth={2} />

      {/* 60 minute ticks */}
      {Array.from({ length: 60 }, (_, i) => {
        const ang = (i * 6 - 90) * (Math.PI / 180);
        const isHour = i % 5 === 0;
        const inner = isHour ? 76 : 81;
        return (
          <Line
            key={i}
            x1={cx + Math.cos(ang) * inner}
            y1={cy + Math.sin(ang) * inner}
            x2={cx + Math.cos(ang) * 85}
            y2={cy + Math.sin(ang) * 85}
            stroke={isHour ? Colors.ink : Colors.inkMuted}
            strokeWidth={isHour ? 3 : 1.2}
            strokeLinecap="round"
          />
        );
      })}

      {/* 1..12 numerals */}
      {Array.from({ length: 12 }, (_, i) => {
        const num = i + 1;
        const ang = (num * 30 - 90) * (Math.PI / 180);
        const tx = cx + Math.cos(ang) * 65;
        const ty = cy + Math.sin(ang) * 65 + 5;
        return (
          <SvgText
            key={num}
            x={tx}
            y={ty}
            fontSize={14}
            fontWeight="bold"
            fill={Colors.ink}
            textAnchor="middle"
          >
            {num}
          </SvgText>
        );
      })}

      {/* Hour hand */}
      <Line
        x1={cx}
        y1={cy}
        x2={hrX}
        y2={hrY}
        stroke={Colors.ink}
        strokeWidth={6.5}
        strokeLinecap="round"
      />
      {/* Minute hand */}
      <Line
        x1={cx}
        y1={cy}
        x2={minX}
        y2={minY}
        stroke={Colors.blue}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <Circle cx={cx} cy={cy} r={6} fill={Colors.red} />
    </Svg>
  );
}

function CurrencyChip({
  denom,
  onPress,
  compact = false,
}: {
  denom: CoinDenomination;
  onPress?: () => void;
  compact?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        denom.isBill ? styles.bill : styles.coin,
        {
          backgroundColor: denom.color,
          borderColor: denom.borderColor,
          width: denom.isBill ? (compact ? 64 : 74) : compact ? denom.size - 6 : denom.size,
          height: denom.isBill ? (compact ? 34 : 40) : compact ? denom.size - 6 : denom.size,
        },
      ]}
    >
      <Text style={[styles.currencyText, compact && { fontSize: 12 }]}>{denom.label}</Text>
    </Pressable>
  );
}

export default function TimeAndMoneyScreen() {
  const { activeProfile, logCompletedSession } = useProfiles();

  const [tier, setTier] = useState<AgeTier>(activeProfile?.tier ?? 'kids8');
  const [topic, setTopic] = useState<Topic>('time');
  const [timeMode, setTimeMode] = useState<TimeMode>('read');
  const [moneyMode, setMoneyMode] = useState<MoneyMode>('change');
  const [phase, setPhase] = useState<Phase>('setup');

  // Session state
  const [qIndex, setQIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [timeQ, setTimeQ] = useState<TimeQuestion | null>(null);
  const [moneyQ, setMoneyQ] = useState<MoneyQuestion | null>(null);
  const [userHour, setUserHour] = useState(12);
  const [userMinute, setUserMinute] = useState(0);
  const [userTray, setUserTray] = useState<CoinDenomination['id'][]>([]);
  const [countInput, setCountInput] = useState('');
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [xpEarned, setXpEarned] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  const denomById = Object.fromEntries(US_CURRENCY.map((c) => [c.id, c]));

  const loadQuestion = () => {
    setFeedback(null);
    setUserHour(12);
    setUserMinute(0);
    setUserTray([]);
    setCountInput('');
    if (topic === 'time') {
      setTimeQ(generateTimeQuestion(timeMode, tier));
      setMoneyQ(null);
    } else {
      setMoneyQ(generateMoneyQuestion(moneyMode, tier));
      setTimeQ(null);
    }
  };

  const startSession = () => {
    setQIndex(0);
    setScore(0);
    startTimeRef.current = Date.now();
    loadQuestion();
    setPhase('play');
  };

  const gradeAnswer = (correct: boolean, text: string) => {
    if (feedback) return;
    if (correct) {
      hapticSuccess();
      setScore((s) => s + 1);
    } else {
      hapticError();
    }
    setFeedback({ correct, text });
  };

  const nextQuestion = async () => {
    if (qIndex + 1 >= ROUND_LEN) {
      const xp = calculateSessionXp(score, ROUND_LEN);
      setXpEarned(xp);
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      await logCompletedSession({
        activityId: 'time-and-money',
        tier,
        score,
        total: ROUND_LEN,
        xpEarned: xp,
        durationSec,
      });
      setPhase('summary');
      return;
    }
    setQIndex((i) => i + 1);
    loadQuestion();
  };

  const userTrayCents = userTray.reduce((sum, id) => sum + denomById[id].cents, 0);

  return (
    <ScreenShell
      title="Time & Money"
      emoji="⏰"
      progress={phase === 'play' ? qIndex / ROUND_LEN : undefined}
      onBack={phase === 'play' ? () => setPhase('setup') : undefined}
    >
      {phase === 'setup' ? (
        <ScrollView contentContainerStyle={styles.setupWrap} showsVerticalScrollIndicator={false}>
          <PlayCard style={styles.sectionCard}>
            <Text style={styles.label}>DIFFICULTY TIER</Text>
            <TierSelector value={tier} onChange={setTier} />

            <Text style={styles.label}>TOPIC</Text>
            <ChipRow<Topic>
              value={topic}
              onChange={setTopic}
              accentColor={Colors.goldDark}
              accentShadow={Colors.orangeDark}
              options={[
                { id: 'time', label: 'Telling Time', emoji: '⏰' },
                { id: 'money', label: 'Counting Money', emoji: '💵' },
              ]}
            />

            {topic === 'time' ? (
              <>
                <Text style={styles.label}>CLOCK CHALLENGE</Text>
                <ChipRow<TimeMode>
                  value={timeMode}
                  onChange={setTimeMode}
                  accentColor={Colors.blue}
                  accentShadow={Colors.blueDark}
                  options={[
                    { id: 'read', label: 'Read Clock' },
                    { id: 'set', label: 'Set the Hands' },
                    { id: 'elapsed', label: 'Elapsed Time' },
                  ]}
                />
              </>
            ) : (
              <>
                <Text style={styles.label}>MONEY CHALLENGE</Text>
                <ChipRow<MoneyMode>
                  value={moneyMode}
                  onChange={setMoneyMode}
                  accentColor={Colors.green}
                  accentShadow={Colors.greenDark}
                  options={[
                    { id: 'count', label: 'Count Tray' },
                    { id: 'build', label: 'Build Amount' },
                    { id: 'change', label: 'Make Change' },
                  ]}
                />
              </>
            )}
          </PlayCard>

          <TactileButton
            title={`Start ${topic === 'time' ? 'Clock' : 'Money'} Round`}
            emoji={topic === 'time' ? '⏰' : '💵'}
            size="lg"
            color={Colors.gold}
            shadowColor={Colors.goldDark}
            textColor={Colors.ink}
            onPress={startSession}
          />
        </ScrollView>
      ) : phase === 'play' ? (
        <ScrollView contentContainerStyle={styles.playWrap} showsVerticalScrollIndicator={false}>
          {topic === 'time' && timeQ ? (
            <>
              <PlayCard style={styles.centerCard}>
                <Text style={styles.qMeta}>
                  QUESTION {qIndex + 1} OF {ROUND_LEN}
                </Text>
                <Text style={styles.qPrompt}>{timeQ.prompt}</Text>
                <AnalogClockSvg
                  hour={timeQ.mode === 'set' ? userHour : timeQ.hour}
                  minute={timeQ.mode === 'set' ? userMinute : timeQ.minute}
                />
                {timeQ.mode === 'set' ? (
                  <Text style={styles.digitalReadout}>{formatTime12(userHour, userMinute)}</Text>
                ) : null}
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
                  <TactileButton
                    title={qIndex + 1 >= ROUND_LEN ? 'Finish' : 'Next'}
                    color={feedback.correct ? Colors.green : Colors.red}
                    shadowColor={feedback.correct ? Colors.greenDark : Colors.redDark}
                    onPress={nextQuestion}
                  />
                </View>
              ) : timeQ.mode === 'set' ? (
                <View style={styles.clockControls}>
                  <View style={styles.ctrlRow}>
                    <TactileButton
                      title="-1 hr"
                      outline
                      size="sm"
                      style={{ flex: 1 }}
                      onPress={() => {
                        const n = addMinutes12(userHour, userMinute, -60);
                        setUserHour(n.hour);
                        setUserMinute(n.minute);
                      }}
                    />
                    <TactileButton
                      title="+1 hr"
                      outline
                      size="sm"
                      style={{ flex: 1 }}
                      onPress={() => {
                        const n = addMinutes12(userHour, userMinute, 60);
                        setUserHour(n.hour);
                        setUserMinute(n.minute);
                      }}
                    />
                  </View>
                  <View style={styles.ctrlRow}>
                    <TactileButton
                      title="-5 min"
                      outline
                      size="sm"
                      style={{ flex: 1 }}
                      onPress={() => {
                        const n = addMinutes12(userHour, userMinute, -5);
                        setUserHour(n.hour);
                        setUserMinute(n.minute);
                      }}
                    />
                    <TactileButton
                      title="+5 min"
                      outline
                      size="sm"
                      style={{ flex: 1 }}
                      onPress={() => {
                        const n = addMinutes12(userHour, userMinute, 5);
                        setUserHour(n.hour);
                        setUserMinute(n.minute);
                      }}
                    />
                    {tier !== 'kids8' ? (
                      <>
                        <TactileButton
                          title="-1m"
                          outline
                          size="sm"
                          style={{ flex: 0.7 }}
                          onPress={() => {
                            const n = addMinutes12(userHour, userMinute, -1);
                            setUserHour(n.hour);
                            setUserMinute(n.minute);
                          }}
                        />
                        <TactileButton
                          title="+1m"
                          outline
                          size="sm"
                          style={{ flex: 0.7 }}
                          onPress={() => {
                            const n = addMinutes12(userHour, userMinute, 1);
                            setUserHour(n.hour);
                            setUserMinute(n.minute);
                          }}
                        />
                      </>
                    ) : null}
                  </View>
                  <TactileButton
                    title="Check Clock"
                    size="lg"
                    onPress={() => {
                      const ok = userHour === timeQ.targetHour && userMinute === timeQ.targetMinute;
                      gradeAnswer(
                        ok,
                        ok
                          ? `Right on time! ${timeQ.answerLabel}`
                          : `Target was ${timeQ.answerLabel} (you set ${formatTime12(userHour, userMinute)}).`,
                      );
                    }}
                  />
                </View>
              ) : (
                <View style={styles.choicesGrid}>
                  {timeQ.choices.map((ch) => (
                    <TactileButton
                      key={ch}
                      title={ch}
                      outline
                      size="lg"
                      style={styles.choiceBtn}
                      onPress={() => {
                        const ok = ch === timeQ.answerLabel;
                        gradeAnswer(
                          ok,
                          ok ? `Correct! ${timeQ.answerLabel}` : `The right time is ${timeQ.answerLabel}.`,
                        );
                      }}
                    />
                  ))}
                </View>
              )}
            </>
          ) : moneyQ ? (
            <>
              <PlayCard style={styles.centerCard}>
                <Text style={styles.qMeta}>
                  QUESTION {qIndex + 1} OF {ROUND_LEN}
                </Text>
                <Text style={styles.qPrompt}>{moneyQ.prompt}</Text>

                {/* Tray */}
                <View style={styles.tray}>
                  {moneyQ.mode === 'count' ? (
                    moneyQ.trayItems.map((id, idx) => (
                      <CurrencyChip key={`${id}_${idx}`} denom={denomById[id]} compact />
                    ))
                  ) : userTray.length === 0 ? (
                    <Text style={styles.emptyTrayText}>Tap coins & bills below to add them here</Text>
                  ) : (
                    userTray.map((id, idx) => (
                      <CurrencyChip
                        key={`${id}_${idx}`}
                        denom={denomById[id]}
                        compact
                        onPress={() => {
                          if (feedback) return;
                          hapticTap();
                          setUserTray((prev) => prev.filter((_, i) => i !== idx));
                        }}
                      />
                    ))
                  )}
                </View>

                {moneyQ.mode === 'count' ? (
                  <View style={styles.moneyInputBox}>
                    <Text style={styles.moneyInputText}>${countInput || '0.00'}</Text>
                  </View>
                ) : (
                  <Text style={styles.trayTotal}>
                    Your Tray: {formatCents(userTrayCents)} ({userTray.length} pieces)
                  </Text>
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
                  <TactileButton
                    title={qIndex + 1 >= ROUND_LEN ? 'Finish' : 'Next'}
                    color={feedback.correct ? Colors.green : Colors.red}
                    shadowColor={feedback.correct ? Colors.greenDark : Colors.redDark}
                    onPress={nextQuestion}
                  />
                </View>
              ) : moneyQ.mode === 'count' ? (
                <NumberPad
                  value={countInput}
                  onChange={setCountInput}
                  allowDecimal
                  onSubmit={() => {
                    const enteredCents = Math.round(parseFloat(countInput) * 100);
                    const ok = enteredCents === moneyQ.targetCents;
                    gradeAnswer(
                      ok,
                      ok
                        ? `Exact! ${formatCents(moneyQ.targetCents)}`
                        : `The tray adds up to ${formatCents(moneyQ.targetCents)}.`,
                    );
                  }}
                />
              ) : (
                <View style={styles.bankWrap}>
                  <View style={styles.bankGrid}>
                    {US_CURRENCY.map((denom) => (
                      <CurrencyChip
                        key={denom.id}
                        denom={denom}
                        onPress={() => {
                          hapticTap();
                          setUserTray((prev) => [...prev, denom.id]);
                        }}
                      />
                    ))}
                  </View>
                  <View style={styles.ctrlRow}>
                    <TactileButton
                      title="Clear Tray"
                      outline
                      onPress={() => setUserTray([])}
                      style={{ flex: 1 }}
                    />
                    <TactileButton
                      title="Check Amount"
                      onPress={() => {
                        const ok = userTrayCents === moneyQ.targetCents;
                        const optimalNote =
                          ok && userTray.length <= moneyQ.optimalPieceCount
                            ? ' (Fewest pieces bonus!)'
                            : '';
                        gradeAnswer(
                          ok,
                          ok
                            ? `Exact! ${formatCents(moneyQ.targetCents)}${optimalNote}`
                            : `Target was ${formatCents(moneyQ.targetCents)}, but your tray had ${formatCents(userTrayCents)}.`,
                        );
                      }}
                      style={{ flex: 1.5 }}
                    />
                  </View>
                </View>
              )}
            </>
          ) : null}
        </ScrollView>
      ) : (
        <SessionSummary
          score={score}
          total={ROUND_LEN}
          xpEarned={xpEarned}
          subtitle="Real-world clock & money skills unlocked!"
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
  playWrap: { padding: Spacing.md, gap: 14, paddingBottom: 36 },
  centerCard: { alignItems: 'center', gap: 12 },
  qMeta: { ...Typography.label, color: Colors.inkSecondary, fontSize: 11 },
  qPrompt: { fontSize: 17, fontWeight: '800', color: Colors.ink, textAlign: 'center', lineHeight: 23 },
  digitalReadout: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.blueDark,
    backgroundColor: Colors.blueLight,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: Radii.md,
  },
  clockControls: { gap: 10 },
  ctrlRow: { flexDirection: 'row', gap: 8 },
  choicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  choiceBtn: { width: '48%' },
  tray: {
    width: '100%',
    minHeight: 110,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.borderDark,
    padding: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTrayText: { fontSize: 13, fontWeight: '700', color: Colors.inkMuted },
  bill: {
    borderRadius: 8,
    borderWidth: 2,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coin: {
    borderRadius: 999,
    borderWidth: 2,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyText: { fontSize: 13, fontWeight: '900', color: Colors.ink },
  moneyInputBox: {
    minWidth: 160,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.green,
    paddingHorizontal: 18,
    paddingVertical: 8,
    alignItems: 'center',
  },
  moneyInputText: { fontSize: 28, fontWeight: '900', color: Colors.ink },
  trayTotal: { fontSize: 16, fontWeight: '900', color: Colors.greenDark },
  bankWrap: { gap: 12 },
  bankGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderColor: Colors.border,
    padding: 12,
  },
  feedbackBanner: { borderRadius: Radii.lg, borderWidth: 2, padding: Spacing.md, gap: 12 },
  feedbackText: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
});
