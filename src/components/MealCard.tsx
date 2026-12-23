import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type } from '../design/tokens';
import type { MealState } from '../hooks/useMeal';
import type { PortionAnswer } from '../types/meal';
import { Button } from './Button';
import { MealItemRow } from './MealItemRow';
import { NutrientGrid } from './NutrientGrid';

type Props = {
  state: MealState;
  onAnswer: (choice: PortionAnswer) => void;
  onSave: () => void;
};

/** One plate: its foods, the meal's totals as ranges, the optional question and the save action. */
export function MealCard({ state, onAnswer, onSave }: Props) {
  const { meal, saved, saving, error } = state;
  const counted = meal.items.length - meal.itemsWithoutData;
  return (
    <View style={styles.card}>
      <Text style={type.label}>{meal.groupId.toUpperCase()}</Text>
      {meal.items.length === 0 ? (
        <Text style={[type.body, styles.gap]}>No food found to log on this plate.</Text>
      ) : (
        meal.items.map((item) => <MealItemRow key={item.regionId} item={item} />)
      )}

      {meal.question && (
        <View style={styles.question}>
          <Text style={[type.body, styles.bold]}>{meal.question.text}</Text>
          <View style={styles.actions}>
            {meal.question.options.map((option, i) => (
              <Button
                key={option}
                label={option}
                variant={i === 0 ? 'primary' : 'secondary'}
                onPress={() => onAnswer(option)}
                disabled={saving}
              />
            ))}
          </View>
        </View>
      )}

      {counted > 0 && (
        <View style={styles.gap}>
          <Text style={type.caption}>Meal total</Text>
          <NutrientGrid nutrients={meal.totals} />
        </View>
      )}
      {meal.itemsWithoutData > 0 && (
        <Text style={[type.caption, styles.gap]}>
          {meal.itemsWithoutData} item{meal.itemsWithoutData === 1 ? '' : 's'} not counted: no nutrition data yet.
        </Text>
      )}

      {error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.actions}>
        <Button
          label={saved ? 'Saved to today' : saving ? 'Saving' : 'Save to today'}
          onPress={onSave}
          disabled={saved || saving || meal.items.length === 0}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.plane, borderRadius: radius.md, padding: space.md, marginTop: space.md },
  gap: { marginTop: space.md },
  bold: { fontWeight: '700' },
  question: { marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.teal },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  error: { ...type.body, color: colors.danger, marginTop: space.md },
});
