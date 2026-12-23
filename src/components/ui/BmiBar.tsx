import { StyleSheet, Text, View } from 'react-native';

import { colors, display, round, space, tint, type } from '../../design/tokens';

const BANDS = [
  { label: 'under 18.5', from: 14, to: 18.5 },
  { label: '18.5–24.9', from: 18.5, to: 25 },
  { label: '25–29.9', from: 25, to: 30 },
  { label: '30+', from: 30, to: 38 },
] as const;
const MIN = BANDS[0].from;
const MAX = BANDS[BANDS.length - 1].to;

/** BMI on a neutral scale: the bands are labelled by number only, with no judgement or advice. */
export function BmiBar({ bmi }: { bmi: number }) {
  const at = Math.max(0, Math.min(1, (bmi - MIN) / (MAX - MIN)));
  return (
    <View style={styles.tile}>
      <View style={styles.head}>
        <Text style={type.caption}>BMI</Text>
        <Text style={display.number}>{bmi.toFixed(1)}</Text>
      </View>
      <View>
        <View style={styles.bands}>
          {BANDS.map((band) => (
            <View key={band.label} style={[styles.band, { flex: band.to - band.from }, bmi >= band.from && bmi < band.to && styles.bandOn]} />
          ))}
        </View>
        <View style={[styles.marker, { left: `${at * 100}%` }]} />
      </View>
      <View style={styles.bands}>
        {BANDS.map((band) => (
          <Text key={band.label} style={[styles.bandLabel, { flex: band.to - band.from }]} numberOfLines={1}>
            {band.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderWidth: 1, borderColor: tint.hair, borderRadius: round.lg, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  bands: { flexDirection: 'row', gap: 3 },
  band: { height: 8, borderRadius: 4, backgroundColor: tint.track },
  bandOn: { backgroundColor: colors.teal },
  marker: { position: 'absolute', top: -4, width: 3, height: 16, marginLeft: -1.5, borderRadius: 2, backgroundColor: colors.navy },
  bandLabel: { fontSize: 11, color: colors.soft, textAlign: 'center' },
});
