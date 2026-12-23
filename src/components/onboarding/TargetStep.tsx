import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, onboard, tint } from '../../design/tokens';
import { useCountUp } from '../../hooks/useCountUp';
import type { Targets } from '../../types/profile';
import { int } from '../../utils/display';
import { BmiScale } from './BmiScale';

const COUNT_MS = 900;

function Tile({ label, grams }: { label: string; grams: number }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue}>
        {grams}
        <Text style={styles.tileUnit}> g</Text>
      </Text>
    </View>
  );
}

/** The result of the questions: the day's energy, protein and fibre, worked out by the profile service. */
export function TargetStep({ targets }: { targets: Targets }) {
  // The hook starts at its first target, so it is given 0 for one frame to make the number count up on arrival.
  const [armed, setArmed] = useState(false);
  useEffect(() => setArmed(true), []);
  const shown = useCountUp(armed ? targets.kcal : 0, COUNT_MS);

  return (
    <View style={styles.wrap}>
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Daily energy</Text>
        <Text style={styles.heroNumber} numberOfLines={1} adjustsFontSizeToFit>
          {int(Math.round(shown / 10) * 10)}
        </Text>
        <Text style={styles.heroLabel}>kcal a day</Text>
      </View>
      <View style={styles.tiles}>
        <Tile label="Protein" grams={targets.proteinG} />
        <Tile label="Fibre" grams={targets.fibreG} />
      </View>
      <BmiScale bmi={targets.bmi} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: onboard.gutter, gap: 14 },
  hero: { backgroundColor: colors.navy, borderRadius: onboard.cardRadius, paddingVertical: 20, paddingHorizontal: 22 },
  heroLabel: { fontSize: 15, color: tint.onNavySoft },
  heroNumber: { fontSize: 96, lineHeight: 100, fontWeight: '700', letterSpacing: -5, color: tint.white, fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    height: 118,
    borderRadius: onboard.tileRadius,
    borderWidth: 1,
    borderColor: onboard.hair,
    padding: 16,
    justifyContent: 'space-between',
  },
  tileLabel: { fontSize: 13, fontWeight: '500', color: onboard.grey },
  tileValue: { fontSize: 46, fontWeight: '700', letterSpacing: -2, color: colors.navy, fontVariant: ['tabular-nums'] },
  tileUnit: { fontSize: 16, fontWeight: '500', letterSpacing: 0, color: onboard.grey },
});
