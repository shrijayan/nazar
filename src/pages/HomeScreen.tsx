import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { DayTotals } from '../components/DayTotals';
import { MealCard } from '../components/MealCard';
import { ResultView } from '../components/ResultView';
import { colors, space, type } from '../design/tokens';
import { useDayLog } from '../hooks/useDayLog';
import { useMeal } from '../hooks/useMeal';
import { usePipeline } from '../hooks/usePipeline';

export function HomeScreen() {
  const pipeline = usePipeline();
  const day = useDayLog();
  const meals = useMeal(pipeline.result, day.refresh);
  const running = pipeline.status === 'running';
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={type.label}>NAZAR · MEAL LOG</Text>
      <Text style={type.title}>What is on the plate?</Text>
      <Text style={[type.caption, styles.intro]}>
        Pick one or more photos. Everything runs on this phone.
      </Text>
      <DayTotals totals={day.totals} error={day.error} />
      <View style={styles.actions}>
        <Button label="Choose photos" onPress={pipeline.pickPhotos} disabled={running} />
        <Button label="Take photo" variant="secondary" onPress={pipeline.takePhoto} disabled={running} />
      </View>

      {running && (
        <View style={styles.status}>
          <ActivityIndicator color={colors.teal} />
          <Text style={type.body}>{pipeline.message}</Text>
        </View>
      )}
      {pipeline.status === 'error' && <Text style={styles.error}>{pipeline.message}</Text>}
      {meals.meals.map((state) => (
        <MealCard
          key={state.meal.id}
          state={state}
          onAnswer={(choice) => meals.answer(state.meal.id, choice)}
          onSave={() => meals.save(state.meal.id)}
        />
      ))}
      {pipeline.result && <ResultView result={pipeline.result} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingTop: 72, paddingBottom: 48 },
  intro: { marginTop: space.xs },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg },
  error: { ...type.body, color: colors.danger, marginTop: space.lg },
});
