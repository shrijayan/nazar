import { StyleSheet, Text, View } from 'react-native';

import { colors, display, round, space, tint } from '../../design/tokens';
import { useCountUp } from '../../hooks/useCountUp';
import type { Range } from '../../types/meal';
import { int, intSpan } from '../../utils/display';

type Props = { energy: Range; target: number };

const pct = (share: number) => `${Math.max(0, Math.min(1, share)) * 100}%` as const;

/** Today's energy as a range against the target: solid to the low end, lighter to the high end. */
export function EnergyHero({ energy, target }: Props) {
  const low = useCountUp(energy.low);
  const high = useCountUp(energy.high);
  // Headroom past the target so the tick is never glued to the right edge.
  const scale = Math.max(target * 1.2, energy.high);
  const left = { low: Math.max(0, target - energy.high), high: Math.max(0, target - energy.low) };
  const empty = energy.high <= 0;
  return (
    <View style={styles.tile}>
      <View style={styles.top}>
        <Text style={styles.soft}>Energy today</Text>
        <Text style={styles.soft}>of {int(target)} kcal</Text>
      </View>
      <Text style={styles.number} numberOfLines={1} adjustsFontSizeToFit>
        {empty ? '0' : int(low)}
        {!empty && int(low) !== int(high) && (
          <>
            <Text style={styles.dash}>–</Text>
            {int(high)}
          </>
        )}
      </Text>
      <Text style={styles.soft}>
        {left.high <= 0 ? (
          'Target reached'
        ) : (
          <>
            <Text style={styles.left}>{intSpan(left)}</Text> kcal left
          </>
        )}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, styles.tintFill, { width: pct(energy.high / scale) }]} />
        <View style={[styles.fill, { width: pct(energy.low / scale) }]} />
        <View style={[styles.tick, { left: pct(target / scale) }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: colors.navy, borderRadius: round.xl, padding: space.xl, gap: space.sm },
  top: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.lg },
  soft: { fontSize: 14, color: tint.onNavySoft },
  number: { ...display.giant, color: tint.white },
  dash: { color: tint.onNavySoft, fontWeight: '300' },
  left: { color: colors.mint, fontWeight: '700', fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, backgroundColor: tint.onNavyTrack, marginTop: space.xl, marginBottom: space.xs },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 4, backgroundColor: colors.mint },
  tintFill: { backgroundColor: tint.mintTint },
  tick: { position: 'absolute', top: -5, width: 2, height: 18, borderRadius: 1, backgroundColor: tint.white },
});
