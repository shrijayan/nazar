import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, display, radius, round, space, tint, type } from '../../design/tokens';

type Option<T extends string> = { readonly value: T; readonly label: string };

type SegmentedProps<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** A row of choices where exactly one is on. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.segments}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && styles.segmentOn]}>
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const HOLD_DELAY_MS = 350;
const REPEAT_MS = 70;

type StepperProps = {
  label: string;
  value: number;
  unit: string;
  /** Called once per tap and repeatedly while a button is held. */
  onStep: (delta: number) => void;
};

/** A big number with minus and plus; holding a button keeps stepping. */
export function Stepper({ label, value, unit, onStep }: StepperProps) {
  const timers = useRef<{ wait?: ReturnType<typeof setTimeout>; repeat?: ReturnType<typeof setInterval> }>({});
  const step = useRef(onStep);
  step.current = onStep;

  const stop = () => {
    clearTimeout(timers.current.wait);
    clearInterval(timers.current.repeat);
    timers.current = {};
  };
  const start = (delta: number) => {
    stop();
    step.current(delta);
    timers.current.wait = setTimeout(() => {
      timers.current.repeat = setInterval(() => step.current(delta), REPEAT_MS);
    }, HOLD_DELAY_MS);
  };
  useEffect(() => stop, []);

  const button = (delta: number, sign: string, name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} ${label}`}
      onPressIn={() => start(delta)}
      onPressOut={stop}
      hitSlop={6}
      style={({ pressed }) => [styles.round, pressed && styles.roundPressed]}>
      <Text style={styles.roundText}>{sign}</Text>
    </Pressable>
  );

  return (
    <View style={styles.stepper}>
      <Text style={type.caption}>{label}</Text>
      <View style={styles.stepperRow}>
        {button(-1, '−', 'Decrease')}
        <Text style={display.big}>
          {value}
          <Text style={styles.unit}> {unit}</Text>
        </Text>
        {button(1, '+', 'Increase')}
      </View>
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  detail?: string;
  variant?: 'solid' | 'ghost' | 'onDark';
  disabled?: boolean;
};

export function PrimaryButton({ label, onPress, detail, variant = 'solid', disabled }: ButtonProps) {
  const light = variant !== 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'ghost' && styles.ghost,
        variant === 'onDark' && styles.onDark,
        detail ? styles.spread : null,
        (pressed || disabled) && styles.dim,
      ]}>
      <Text style={[styles.buttonText, light && styles.buttonTextDark]}>{label}</Text>
      {detail ? <Text style={[styles.buttonDetail, light && styles.buttonTextDark]}>{detail}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  segment: {
    flexGrow: 1,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tint.hair,
    alignItems: 'center',
  },
  segmentOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  segmentText: { fontSize: 15, fontWeight: '600', color: colors.navy },
  segmentTextOn: { color: tint.white },
  stepper: { borderWidth: 1, borderColor: tint.hair, borderRadius: round.lg, padding: space.lg, gap: space.sm },
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  unit: { fontSize: 15, fontWeight: '500', color: colors.soft, letterSpacing: 0 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.plane, alignItems: 'center', justifyContent: 'center' },
  roundPressed: { backgroundColor: colors.line },
  roundText: { fontSize: 26, lineHeight: 30, color: colors.navy, fontWeight: '500' },
  button: {
    minHeight: 58,
    borderRadius: radius.pill,
    backgroundColor: colors.navy,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    flexGrow: 1,
  },
  spread: { justifyContent: 'space-between' },
  ghost: { backgroundColor: tint.white, borderWidth: 1, borderColor: tint.hair },
  onDark: { backgroundColor: colors.mint },
  dim: { opacity: 0.5 },
  buttonText: { fontSize: 16, fontWeight: '700', color: tint.white },
  buttonTextDark: { color: colors.navy },
  buttonDetail: { fontSize: 14, color: tint.onNavySoft, fontVariant: ['tabular-nums'] },
});
