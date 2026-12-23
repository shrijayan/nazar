import { StyleSheet, Text, View } from 'react-native';

import { colors, onboard, tint } from '../../design/tokens';

const BANDS = [
  { label: 'Under 18.5', from: 14, to: 18.5 },
  { label: '18.5–24.9', from: 18.5, to: 25 },
  { label: '25–29.9', from: 25, to: 30 },
  { label: '30+', from: 30, to: 38 },
] as const;
const MIN = BANDS[0].from;
const MAX = BANDS[BANDS.length - 1].to;

/** BMI on the design's neutral scale: grey bands named by number only, no colour coding or judgement. */
export function BmiScale({ bmi }: { bmi: number }) {
  const at = Math.max(0, Math.min(1, (bmi - MIN) / (MAX - MIN)));
  const band = BANDS.find((b) => bmi < b.to) ?? BANDS[BANDS.length - 1];
  return (
    <View>
      <View style={styles.top}>
        <Text style={styles.number}>{bmi.toFixed(1)}</Text>
        <Text style={styles.unit}>BMI</Text>
        <View style={styles.chip}>
          <Text style={styles.chipText}>{band.label === 'Under 18.5' ? 'under 18.5' : band.label}</Text>
        </View>
      </View>
      <View style={styles.bar}>
        {BANDS.map((b, i) => (
          <View key={b.label} style={[styles.band, { flex: b.to - b.from }, i % 2 === 1 && styles.bandAlt]} />
        ))}
        <View style={[styles.dot, { left: `${at * 100}%` }]} />
      </View>
      <View style={styles.labels}>
        {BANDS.map((b) => (
          <Text key={b.label} style={[styles.label, { flex: b.to - b.from }]} numberOfLines={1}>
            {b.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  number: { fontSize: 40, fontWeight: '700', letterSpacing: -1.6, color: colors.navy, fontVariant: ['tabular-nums'] },
  unit: { flex: 1, fontSize: 14, fontWeight: '500', color: onboard.grey },
  chip: { height: 28, borderRadius: 14, paddingHorizontal: 11, borderWidth: 1, borderColor: onboard.hair, justifyContent: 'center', alignSelf: 'center' },
  chipText: { fontSize: 13, fontWeight: '500', color: colors.navy, fontVariant: ['tabular-nums'] },
  bar: { flexDirection: 'row', gap: 3, height: 8, marginTop: 10 },
  band: { borderRadius: 4, backgroundColor: onboard.band },
  bandAlt: { backgroundColor: onboard.bandAlt },
  dot: {
    position: 'absolute',
    top: -8,
    width: 24,
    height: 24,
    marginLeft: -12,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: tint.white,
    backgroundColor: colors.navy,
  },
  labels: { flexDirection: 'row', gap: 3, marginTop: 9 },
  label: { fontSize: 11, color: onboard.greyLight, fontVariant: ['tabular-nums'] },
});
