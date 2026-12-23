import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MealPanel } from '../components/ui/MealPanel';
import { colors, inset, radius, space, tint, type } from '../design/tokens';
import type { MealState } from '../hooks/useMeal';
import type { Meal, PortionAnswer } from '../types/meal';
import type { PipelineResult } from '../types/pipeline';

type Props = {
  meals: readonly MealState[];
  result: PipelineResult | null;
  onAnswer: (meal: Meal, choice: PortionAnswer) => void;
  onSave: (id: string) => void;
  onClose: () => void;
};

/** The plates found in the latest run, one after another. */
export function MealScreen({ meals, result, onAnswer, onSave, onClose }: Props) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.bar}>
        <Text style={type.caption}>{meals.length > 1 ? `${meals.length} plates found` : ' '}</Text>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.close} hitSlop={6}>
          <Text style={styles.closeText}>Done</Text>
        </Pressable>
      </View>
      {meals.length === 0 && <Text style={type.body}>No food found to log in these photos.</Text>}
      {meals.map((state, i) => (
        <View key={state.meal.id} style={i > 0 ? styles.next : null}>
          <MealPanel
            state={state}
            result={result}
            onAnswer={(choice) => onAnswer(state.meal, choice)}
            onSave={() => onSave(state.meal.id)}
          />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xl, paddingTop: inset.top, paddingBottom: inset.bottom + space.xl, gap: space.lg },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { paddingVertical: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: tint.hair },
  closeText: { fontSize: 14, fontWeight: '700', color: colors.navy },
  next: { borderTopWidth: 1, borderTopColor: tint.hair, paddingTop: space.xl },
});
