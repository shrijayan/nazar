import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type } from '../design/tokens';
import type { MealItem } from '../types/meal';
import { approx } from '../utils/format';

function notes(item: MealItem): string[] {
  const all: string[] = [];
  if (item.lowConfidence) all.push('Not sure');
  if (item.kind === 'proxy') all.push('approx. match');
  if (item.nutrients === null) all.push('no nutrition data yet');
  return all;
}

/** One food on the plate: what it is, how much, and its calories. */
export function MealItemRow({ item }: { item: MealItem }) {
  const extra = notes(item);
  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <Text style={[type.body, styles.bold]}>{item.label}</Text>
        <Text style={type.caption}>
          {item.countable ? `1 ${item.unit} ` : ''}
          {approx(item.grams, 'g')}
        </Text>
        {extra.length > 0 && (
          <View style={styles.notes}>
            {extra.map((note) => (
              <Text key={note} style={[styles.note, note === 'Not sure' && styles.unsure]}>
                {note}
              </Text>
            ))}
          </View>
        )}
      </View>
      <Text style={[type.body, styles.kcal]}>{item.nutrients ? `≈ ${Math.round(item.nutrients.kcal.mid)} kcal` : '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.line },
  main: { flex: 1 },
  bold: { fontWeight: '700' },
  kcal: { fontWeight: '700', color: colors.navy },
  notes: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xs },
  note: { ...type.caption, fontSize: 11, backgroundColor: colors.background, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, overflow: 'hidden' },
  unsure: { color: colors.danger },
});
