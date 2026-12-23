import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, onboard, tint } from '../../design/tokens';

type ButtonProps = { label: string; onPress: () => void };

/** The design's one primary action: a full-width navy pill. */
export function PillButton({ label, onPress }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <Text style={styles.pillText}>{label}</Text>
    </Pressable>
  );
}

/** Outlined "← Back" pill from the design's top-left corner. */
export function BackPill({ label, onPress }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.back}>
      <Text style={styles.backText}>←  {label}</Text>
    </Pressable>
  );
}

/** Thin bar across the top showing how far through the questions the user is. */
export function ProgressBar({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: step }}>
      <View style={[styles.fill, { width: `${(step / total) * 100}%` }]} />
    </View>
  );
}

type OptionProps = { label: string; hint?: string; selected: boolean; onPress: () => void; tall?: boolean };

/** One choice as a full card; the chosen card turns navy, as in the design's goal list. */
export function OptionCard({ label, hint, selected, onPress, tall }: OptionProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.card, tall && styles.cardTall, selected && styles.cardOn]}>
      <View style={[styles.badge, selected && styles.badgeOn]}>{selected && <View style={styles.badgeDot} />}</View>
      <Text style={[styles.cardLabel, selected && styles.onNavy]}>{label}</Text>
      {hint !== undefined && <Text style={[styles.hint, tall && styles.hintTall, selected && styles.hintOn]}>{hint}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: onboard.buttonHeight,
    borderRadius: onboard.buttonHeight / 2,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.98 }] },
  pillText: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2, color: tint.white },
  back: {
    alignSelf: 'flex-start',
    height: 44,
    borderRadius: 22,
    paddingLeft: 12,
    paddingRight: 16,
    borderWidth: 1,
    borderColor: onboard.hair,
    justifyContent: 'center',
  },
  backText: { fontSize: 15, fontWeight: '500', color: colors.navy },
  track: { height: 3, borderRadius: 2, backgroundColor: onboard.hair, overflow: 'hidden' },
  fill: { height: 3, borderRadius: 2, backgroundColor: colors.navy },
  card: {
    height: 88,
    borderRadius: onboard.cardRadius,
    borderWidth: 1,
    borderColor: onboard.hair,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingLeft: 18,
    paddingRight: 22,
  },
  // Sex cards sit side by side, so their content stacks instead of running in a row.
  cardTall: { flex: 1, height: 190, flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', padding: 20 },
  cardOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  badge: { width: 54, height: 54, borderRadius: 27, backgroundColor: onboard.wash, alignItems: 'center', justifyContent: 'center' },
  badgeOn: { backgroundColor: onboard.onNavyChip },
  badgeDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.mint },
  cardLabel: { flex: 1, fontSize: 20, fontWeight: '600', letterSpacing: -0.6, color: colors.navy },
  onNavy: { color: tint.white },
  hint: { fontSize: 15, color: onboard.grey, fontVariant: ['tabular-nums'] },
  hintTall: { position: 'absolute', right: 20, top: 20 },
  hintOn: { color: tint.onNavySoft },
});
