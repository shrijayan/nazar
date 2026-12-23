import { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, round, space, tint, type } from '../../design/tokens';
import { mealPhotoUri } from '../../services/mealPhotos.service';
import type { Meal } from '../../types/meal';
import { clock, intSpan } from '../../utils/display';

type Props = { meals: readonly Meal[]; onAdd: () => void };

const SIZE = 58;

/** However many meals today has, each with its photo, time and energy range, then the add circle. */
export function MealStrip({ meals, onAdd }: Props) {
  const photos = useMemo(() => new Map(meals.map((m) => [m.id, mealPhotoUri(m.id)])), [meals]);
  return (
    <View style={styles.tile}>
      <View style={styles.head}>
        <Text style={type.caption}>{meals.length === 0 ? 'No meals yet' : `${meals.length} meal${meals.length === 1 ? '' : 's'} so far`}</Text>
        {meals.length > 3 && <Text style={type.caption}>scroll →</Text>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {meals.map((meal) => {
          const uri = photos.get(meal.id);
          return (
            <View key={meal.id} style={styles.item}>
              {uri ? (
                <Image source={{ uri }} style={styles.thumb} />
              ) : (
                <View style={styles.thumb}>
                  <Text style={styles.initial}>{(meal.items[0]?.label ?? '?').charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <Text style={styles.time}>{clock(meal.createdAt).replace(/ (am|pm)$/, '')}</Text>
              <Text style={styles.kcal}>{intSpan(meal.totals.kcal)}</Text>
            </View>
          );
        })}
        <Pressable accessibilityRole="button" accessibilityLabel="Add a meal" onPress={onAdd} style={styles.item}>
          <View style={[styles.thumb, styles.add]}>
            <Text style={styles.plus}>+</Text>
          </View>
          <Text style={styles.time}>Add</Text>
          <Text style={styles.kcal}>meal</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderWidth: 1, borderColor: tint.hair, borderRadius: round.xl, paddingTop: space.md },
  head: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.lg },
  row: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xl },
  item: { alignItems: 'center', minWidth: SIZE },
  thumb: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.plane,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
    borderWidth: 1,
    borderColor: tint.hair,
  },
  initial: { fontSize: 22, fontWeight: '700', color: colors.navy },
  add: { backgroundColor: tint.white, borderWidth: 1.5, borderColor: colors.navy },
  plus: { fontSize: 24, lineHeight: 28, color: colors.navy },
  time: { fontSize: 13, fontWeight: '700', color: colors.navy, fontVariant: ['tabular-nums'] },
  kcal: { fontSize: 12, color: colors.soft, fontVariant: ['tabular-nums'] },
});
