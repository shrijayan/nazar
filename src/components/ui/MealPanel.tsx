import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, display, radius, round, space, tint, type } from '../../design/tokens';
import type { MealState } from '../../hooks/useMeal';
import { phraseLearned } from '../../services/learned.service';
import { itemBox, mealPhoto, spreadPercent } from '../../services/mealView.service';
import type { PortionAnswer } from '../../types/meal';
import type { PipelineResult } from '../../types/pipeline';
import { clock, int, intSpan, mealName } from '../../utils/display';
import { span } from '../../utils/format';
import { BuddyTile } from './BuddyCards';
import { PrimaryButton } from './Controls';
import { CropThumb } from './CropThumb';
import { KatoriCard } from './KatoriCard';
import { MicroRings } from './MicroRings';

type Props = {
  state: MealState;
  result: PipelineResult | null;
  onAnswer: (choice: PortionAnswer) => void;
  onSave: () => void;
};

/** One plate from the run: energy as a giant range, macros, the single question, the dishes and save. */
export function MealPanel({ state, result, onAnswer, onSave }: Props) {
  const { meal, saved, saving, error } = state;
  const { totals } = meal;
  const photo = mealPhoto(meal, result);
  const answered = meal.answer ? meal.items.find((i) => i.regionId === meal.answer?.regionId) : undefined;
  const asked = meal.question ? meal.items.find((i) => i.regionId === meal.question?.regionId) : undefined;
  const dishes = meal.items.length;
  const macros = [
    { label: 'Protein', value: totals.protein_g, kcal: totals.protein_g.mid * 4, color: colors.mint },
    { label: 'Carbs', value: totals.carb_g, kcal: totals.carb_g.mid * 4, color: colors.teal },
    { label: 'Fat', value: totals.fat_g, kcal: totals.fat_g.mid * 9, color: colors.navy },
  ];

  if (dishes === 0) {
    return (
      <View style={styles.panel}>
        <Text style={display.screenTitle}>No food found</Text>
        <Text style={type.caption}>Nothing on this photo could be logged. Try a closer photo of the plate.</Text>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      {meal.answer && answered && (
        <BuddyTile title="Sure, I’ll keep that in mind." body={phraseLearned(answered.label, meal.answer.choice)} />
      )}
      <View style={styles.head}>
        <View style={styles.grow}>
          <Text style={display.screenTitle}>{mealName(meal.createdAt)}</Text>
          <Text style={type.caption}>
            {clock(meal.createdAt)} · {dishes} dish{dishes === 1 ? '' : 'es'}
          </Text>
        </View>
        {photo && <Image source={{ uri: photo.workUri }} style={styles.photo} />}
      </View>

      <View>
        <Text style={styles.range} numberOfLines={1} adjustsFontSizeToFit>
          {int(totals.kcal.low)}
          <Text style={styles.dash}>–</Text>
          {int(totals.kcal.high)}
        </Text>
        <View style={styles.kcalRow}>
          <Text style={type.caption}>kcal</Text>
          <View style={styles.spread}>
            <Text style={styles.spreadText}>± {spreadPercent(totals)}%</Text>
          </View>
        </View>
      </View>

      <View style={styles.block}>
        <View style={styles.bar}>
          {macros.map((m) => (
            <View key={m.label} style={{ flex: Math.max(m.kcal, 1), backgroundColor: m.color, borderRadius: 4 }} />
          ))}
        </View>
        <View style={styles.legend}>
          {macros.map((m) => (
            <View key={m.label} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: m.color }]} />
              <Text style={display.number}>{intSpan(m.value)} g</Text>
              <Text style={type.caption}>{m.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.rule} />
      <MicroRings totals={totals} />

      {asked && <KatoriCard item={asked} onAnswer={onAnswer} />}

      <View style={styles.listHead}>
        <Text style={type.caption}>Dishes</Text>
        {answered && (
          <Text style={type.caption}>
            <Text style={styles.learnedDot}>● </Text>Learned
          </Text>
        )}
      </View>
      <View>
        {meal.items.map((item) => (
          <View key={item.regionId} style={styles.item}>
            <CropThumb
              uri={photo?.workUri}
              photo={photo?.image}
              box={result ? itemBox(item, result) : null}
              size={44}
              label={item.label}
              ring={item.regionId === meal.answer?.regionId ? colors.mint : tint.hair}
            />
            <View style={styles.grow}>
              <Text style={styles.itemLabel}>{item.label}</Text>
              <Text style={type.caption}>
                {span(item.grams, 'g')}
                {item.lowConfidence ? '  ·  Not sure' : ''}
              </Text>
            </View>
            <Text style={styles.itemKcal}>{item.nutrients ? `${intSpan(item.nutrients.kcal)} kcal` : 'No data yet'}</Text>
          </View>
        ))}
      </View>
      {meal.itemsWithoutData > 0 && (
        <Text style={type.caption}>
          {meal.itemsWithoutData} item{meal.itemsWithoutData === 1 ? '' : 's'} not counted: no nutrition data yet.
        </Text>
      )}

      {error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.actions}>
        <PrimaryButton
          label={saved ? 'Saved' : saving ? 'Saving' : 'Save meal'}
          detail={`${intSpan(totals.kcal)} kcal`}
          onPress={onSave}
          disabled={saved || saving}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: space.xl, paddingBottom: space.xl },
  grow: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  photo: { width: 124, height: 124, borderRadius: 62, backgroundColor: colors.plane },
  range: { ...display.giant, fontSize: 60 },
  dash: { color: colors.line, fontWeight: '300' },
  kcalRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  spread: { backgroundColor: colors.plane, borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: space.md },
  spreadText: { fontSize: 13, fontWeight: '700', color: colors.navy },
  block: { gap: space.md },
  bar: { flexDirection: 'row', height: 8, gap: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  rule: { height: 1, backgroundColor: tint.hair },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: -space.md },
  learnedDot: { color: colors.mint },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: tint.hair },
  itemLabel: { fontSize: 16, fontWeight: '600', color: colors.navy },
  itemKcal: { fontSize: 14, fontWeight: '700', color: colors.navy, fontVariant: ['tabular-nums'] },
  error: { ...type.body, color: colors.danger },
});
