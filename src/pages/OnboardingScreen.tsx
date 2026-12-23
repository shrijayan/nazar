import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BmiScale } from '../components/onboarding/BmiScale';
import { NumberStep } from '../components/onboarding/NumberStep';
import { BackPill, OptionCard, PillButton, ProgressBar } from '../components/onboarding/Parts';
import { TargetStep } from '../components/onboarding/TargetStep';
import { Welcome } from '../components/onboarding/Welcome';
import { colors, inset, onboard } from '../design/tokens';
import { bmi, dailyKcal, defaultProfile, limits, targetsFor } from '../services/profile.service';
import type { Activity, Goal, Profile, Sex } from '../types/profile';
import { int } from '../utils/display';

const SEX: readonly { value: Sex; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
];
const ACTIVITY: readonly { value: Activity; label: string }[] = [
  { value: 'sedentary', label: 'Mostly sitting' },
  { value: 'light', label: 'Lightly active' },
  { value: 'moderate', label: 'Active' },
  { value: 'active', label: 'Very active' },
];
const GOAL: readonly { value: Goal; label: string }[] = [
  { value: 'balanced', label: 'Eat balanced' },
  { value: 'lose', label: 'Lose weight' },
  { value: 'muscle', label: 'Build muscle' },
  { value: 'sugar', label: 'Manage sugar' },
];

/** One question per screen, in the order they are asked. Step 0 is the welcome. */
const STEPS = [
  { title: '', sub: '' },
  { title: 'You are', sub: 'Used to estimate your energy needs.' },
  { title: 'Your age', sub: 'Slide the ruler.' },
  { title: 'Your height', sub: 'Slide the ruler.' },
  { title: 'Your weight', sub: 'Slide the ruler.' },
  { title: 'How active are you?', sub: 'On a usual day.' },
  { title: 'Your goal', sub: 'Pick one. Change it anytime.' },
  { title: 'Your daily target', sub: 'Worked out from your answers.' },
] as const;
const LAST = STEPS.length - 1;
const SLIDE_PX = 28;
const SLIDE_MS = 260;

type Props = {
  initial: Profile | null;
  error: string | null;
  onDone: (profile: Profile) => void;
  /** Present when editing an existing profile, so the user can leave without saving. */
  onCancel?: () => void;
};

export function OnboardingScreen({ initial, error, onDone, onCancel }: Props) {
  const [draft, setDraft] = useState<Profile>(initial ?? defaultProfile);
  // Someone editing a saved profile has already met the app, so the welcome is skipped.
  const first = initial ? 1 : 0;
  const [step, setStep] = useState(first);
  const direction = useRef(1);
  const enter = useRef(new Animated.Value(1)).current;

  // Layout effect: resetting after paint would flash the new step at full opacity for a frame.
  useLayoutEffect(() => {
    enter.setValue(0);
    const run = Animated.timing(enter, { toValue: 1, duration: SLIDE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [step, enter]);

  const go = (to: number) => {
    direction.current = to > step ? 1 : -1;
    setStep(to);
  };
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setDraft((d) => ({ ...d, [key]: value }));
  // Stable per-field setters: the rulers are memoised and must not re-render on every scroll frame.
  const setNumber = useMemo(() => {
    const make = (key: keyof typeof limits) => (value: number) => setDraft((d) => ({ ...d, [key]: value }));
    return { age: make('age'), heightCm: make('heightCm'), weightKg: make('weightKg') };
  }, []);

  if (step === 0) return <Welcome onStart={() => go(1)} />;

  const back = step > first ? () => go(step - 1) : onCancel;
  const slide = {
    opacity: enter,
    transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [SLIDE_PX * direction.current, 0] }) }],
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <ProgressBar step={step} total={LAST} />
        <View style={styles.backRow}>{back && <BackPill label={step > first ? 'Back' : 'Cancel'} onPress={back} />}</View>
      </View>
      <Animated.View key={step} style={[styles.body, slide]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>{STEPS[step].title}</Text>
          <Text style={styles.sub}>{STEPS[step].sub}</Text>
          {step === 1 && (
            <View style={styles.pair}>
              {SEX.map((o) => (
                <OptionCard key={o.value} tall label={o.label} selected={draft.sex === o.value} onPress={() => set('sex', o.value)} />
              ))}
            </View>
          )}
          {step === 2 && <NumberStep value={draft.age} unit="years" {...limits.age} onChange={setNumber.age} />}
          {step === 3 && <NumberStep value={draft.heightCm} unit="cm" {...limits.heightCm} onChange={setNumber.heightCm} />}
          {step === 4 && (
            <NumberStep value={draft.weightKg} unit="kg" {...limits.weightKg} onChange={setNumber.weightKg}>
              <BmiScale bmi={bmi(draft)} />
            </NumberStep>
          )}
          {step === 5 && (
            <View style={styles.list}>
              {ACTIVITY.map((o) => (
                <OptionCard key={o.value} label={o.label} selected={draft.activity === o.value} onPress={() => set('activity', o.value)} />
              ))}
            </View>
          )}
          {step === 6 && (
            <View style={styles.list}>
              {GOAL.map((o) => (
                <OptionCard
                  key={o.value}
                  label={o.label}
                  hint={`${int(dailyKcal({ ...draft, goal: o.value }))} kcal`}
                  selected={draft.goal === o.value}
                  onPress={() => set('goal', o.value)}
                />
              ))}
            </View>
          )}
          {step === LAST && <TargetStep targets={targetsFor(draft)} />}
        </ScrollView>
      </Animated.View>
      <View style={styles.footer}>
        {step === LAST && <Text style={styles.note}>Estimate, not medical advice</Text>}
        {error && <Text style={styles.error}>{error}</Text>}
        <PillButton label={step === LAST ? 'Start' : 'Next'} onPress={() => (step === LAST ? onDone(draft) : go(step + 1))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingTop: inset.top - 8, paddingHorizontal: 20 },
  backRow: { height: 44, marginTop: 14 },
  body: { flex: 1 },
  content: { paddingTop: 18, paddingBottom: 16 },
  title: { marginHorizontal: 26, fontSize: 40, lineHeight: 44, fontWeight: '700', letterSpacing: -1.8, color: colors.navy },
  sub: { marginHorizontal: 28, marginTop: 8, marginBottom: 22, fontSize: 15, color: onboard.grey },
  pair: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  list: { gap: 10, paddingHorizontal: 16 },
  footer: { paddingHorizontal: onboard.gutter, paddingTop: 10, paddingBottom: inset.bottom + 16, gap: 10 },
  note: { textAlign: 'center', fontSize: 12, color: onboard.greyLight },
  error: { textAlign: 'center', fontSize: 14, color: colors.danger },
});
