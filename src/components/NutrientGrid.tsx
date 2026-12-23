import { StyleSheet, Text, View } from 'react-native';

import { colors, space, type } from '../design/tokens';
import type { NutrientKey, Nutrients } from '../types/meal';
import { span } from '../utils/format';

const MACROS: readonly [NutrientKey, string, string][] = [
  ['protein_g', 'Protein', 'g'],
  ['carb_g', 'Carbs', 'g'],
  ['fat_g', 'Fat', 'g'],
  ['fibre_g', 'Fibre', 'g'],
];

const MICROS: readonly [NutrientKey, string, string][] = [
  ['iron_mg', 'Iron', 'mg'],
  ['calcium_mg', 'Calcium', 'mg'],
  ['sodium_mg', 'Sodium', 'mg'],
  ['vit_c_mg', 'Vit C', 'mg'],
];

function Cells({ rows, nutrients }: { rows: typeof MACROS; nutrients: Nutrients }) {
  return (
    <View style={styles.grid}>
      {rows.map(([key, name, unit]) => (
        <View key={key} style={styles.cell}>
          <Text style={type.caption}>{name}</Text>
          <Text style={[type.body, styles.value]}>{span(nutrients[key], unit)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Calories big, macros as ranges, micronutrients marked rough as they are table averages. */
export function NutrientGrid({ nutrients, micros = true }: { nutrients: Nutrients; micros?: boolean }) {
  return (
    <View>
      <Text style={styles.kcal}>≈ {Math.round(nutrients.kcal.mid)} kcal</Text>
      <Text style={styles.kcalRange}>likely {span(nutrients.kcal, 'kcal')}</Text>
      <Cells rows={MACROS} nutrients={nutrients} />
      {micros && (
        <>
          <Text style={[type.caption, styles.rough]}>Rough</Text>
          <Cells rows={MICROS} nutrients={nutrients} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  kcal: { fontSize: 28, fontWeight: '800', color: colors.navy },
  kcalRange: { fontSize: 14, color: colors.soft, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.sm },
  cell: { width: '50%', paddingVertical: space.xs },
  value: { fontWeight: '600' },
  rough: { marginTop: space.sm },
});
