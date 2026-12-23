import { StyleSheet, Text, View } from 'react-native';

import { colors, display, round, space, tint, type } from '../../design/tokens';
import type { Range } from '../../types/meal';
import { int } from '../../utils/display';

export type MacroRow = { readonly label: string; readonly value: Range; readonly target: number };

const pct = (share: number) => `${Math.max(0, Math.min(1, share)) * 100}%` as const;

/** Each macro so far against its target: solid to the low estimate, lighter to the high one. */
export function MacroRows({ rows }: { rows: readonly MacroRow[] }) {
  return (
    <View style={styles.tile}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row}>
          <Text style={[type.caption, styles.label]}>{row.label}</Text>
          <View style={styles.track}>
            <View style={[styles.fill, styles.high, { width: pct(row.value.high / row.target) }]} />
            <View style={[styles.fill, { width: pct(row.value.low / row.target) }]} />
          </View>
          <Text style={styles.value}>{int(row.value.mid)} g</Text>
        </View>
      ))}
    </View>
  );
}

const DOTS = 7;

/** Days in a row inside the energy range; one dot per day, up to a week. */
export function StreakTile({ streak }: { streak: number }) {
  return (
    <View style={styles.streak}>
      <Text style={type.caption}>Streak</Text>
      <Text style={styles.streakNumber}>{streak}</Text>
      <View style={styles.dots}>
        {Array.from({ length: DOTS }, (_, i) => (
          <View key={i} style={[styles.dot, i < streak && styles.dotOn]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 2, borderWidth: 1, borderColor: tint.hair, borderRadius: round.xl, padding: space.lg, gap: space.lg, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { width: 52 },
  track: { flex: 1, height: 5, borderRadius: 3, backgroundColor: tint.track, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: colors.teal },
  high: { backgroundColor: tint.tealTint },
  value: { ...display.number, fontSize: 14, minWidth: 48, textAlign: 'right' },
  streak: { flex: 1, borderWidth: 1, borderColor: tint.hair, borderRadius: round.xl, padding: space.lg, justifyContent: 'space-between' },
  streakNumber: { ...display.giant, fontSize: 44, lineHeight: 50 },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: tint.track },
  dotOn: { backgroundColor: colors.teal },
});
