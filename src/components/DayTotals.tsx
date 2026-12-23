import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type } from '../design/tokens';
import type { DayTotals as Totals } from '../types/meal';
import { NutrientGrid } from './NutrientGrid';

type Props = { totals: Totals | null; error: string | null };

/** Today's running totals across every saved meal. */
export function DayTotals({ totals, error }: Props) {
  return (
    <View style={styles.card}>
      <Text style={type.label}>TODAY</Text>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !totals || totals.mealCount === 0 ? (
        <Text style={[type.body, styles.gap]}>No meals saved yet today.</Text>
      ) : (
        <>
          <Text style={[type.caption, styles.gap]}>
            {totals.mealCount} meal{totals.mealCount === 1 ? '' : 's'} saved
            {totals.itemsWithoutData > 0 ? ` · ${totals.itemsWithoutData} item(s) without nutrition data` : ''}
          </Text>
          <NutrientGrid nutrients={totals.nutrients} micros={false} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: space.md, marginTop: space.lg, borderWidth: 2, borderColor: colors.navy },
  gap: { marginTop: space.xs },
  error: { ...type.body, color: colors.danger, marginTop: space.xs },
});
