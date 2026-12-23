import { pipelineConfig } from '../config/pipeline';
import { NUTRIENT_KEYS, type Meal, type MealItem, type Nutrients } from '../types/meal';
import { nutrientsFor, withTotals } from './nutrition.service';
import { nutritionRow } from './nutritionTable.service';
import { estimatePortion, rangeAround } from './portion.service';
import { piecesItem } from './meal.service';
import type { TaughtDish } from './personalMemory.service';

/** The user's own corrections to a meal. Each returns a new meal with totals recomputed. */

/**
 * Markers kept on saved items so the app can count how often its first guess
 * stood. Optional and additive: older saved meals simply lack them.
 */
export type ItemMarks = { readonly edited?: boolean; readonly learned?: boolean };
export const marksOf = (item: MealItem): ItemMarks => item as MealItem & ItemMarks;

/** Flags the items whose name came from personal memory, before the meal is saved. */
export function markLearned(meal: Meal, learnedIds: readonly string[]): Meal {
  const stamp = (item: MealItem): MealItem & ItemMarks => (learnedIds.includes(item.regionId) && !marksOf(item).edited ? { ...item, learned: true } : item);
  return { ...meal, items: meal.items.map(stamp) };
}

function change(meal: Meal, itemId: string, edit: (item: MealItem) => MealItem | null, settles: boolean): Meal {
  const items = meal.items.flatMap((item) => {
    if (item.regionId !== itemId) return [item];
    const next = edit(item);
    const marked: MealItem & ItemMarks = next ? { ...next, edited: true, learned: false } : item;
    return next ? [marked] : [];
  });
  // Once the user has set the amount themselves, asking "how full?" about it is moot.
  const question = settles && meal.question?.regionId === itemId ? null : meal.question;
  return withTotals({ ...meal, items, question });
}

/** "This is not X, it is Y": same amount, the new dish's nutrition. */
export function correctItem(meal: Meal, itemId: string, dish: TaughtDish): Meal {
  return change(
    meal,
    itemId,
    (item) => {
      const row = nutritionRow(dish.code);
      return {
        ...item,
        label: dish.label,
        className: dish.className,
        code: row ? dish.code : null,
        kind: row ? 'exact' : 'none',
        lowConfidence: false,
        pieces: undefined,
        nutrients: row ? nutrientsFor(item.grams, row) : null,
      };
    },
    false
  );
}

/** The user states the amount, so only the spread kept after an answer remains. */
export function setItemGrams(meal: Meal, itemId: string, grams: number): Meal {
  return change(
    meal,
    itemId,
    (item) => {
      const range = rangeAround(Math.max(1, grams), pipelineConfig.nutrition.answeredSpread);
      const row = nutritionRow(item.code);
      return { ...item, grams: range, nutrients: row ? nutrientsFor(range, row) : item.nutrients };
    },
    true
  );
}

/** A food the app missed: counted foods start at one piece, any other dish at one standard serving. */
export function addItem(meal: Meal, dish: TaughtDish): Meal {
  const photoId = meal.items[0]?.photoId ?? meal.groupId;
  const regionId = `${photoId}-ADD-${meal.items.length + 1}`;
  const food = pipelineConfig.pieces.foods.find((f) => `${f.label} pieces` === dish.className);
  if (food) {
    const pieces = piecesItem(photoId, { photoId, label: food.label, count: 1 });
    if (!pieces) throw new Error(`addItem: no pieces item for ${food.label}`);
    return withTotals({ ...meal, items: [...meal.items, { ...pieces, regionId, edited: true } as MealItem] });
  }
  const row = nutritionRow(dish.code);
  const whole = { id: `${regionId}-WHOLE`, photoId, box: { xmin: 0, ymin: 0, xmax: 1, ymax: 1 }, areaFraction: 1, confidence: 1 };
  const portion = estimatePortion(whole, row, false);
  const item: MealItem & ItemMarks = {
    regionId,
    photoId,
    label: dish.label,
    className: dish.className,
    code: row ? dish.code : null,
    kind: row ? 'exact' : 'none',
    confidence: 1,
    lowConfidence: false,
    unit: portion.unit,
    countable: portion.countable,
    grams: portion.grams,
    nutrients: row ? nutrientsFor(portion.grams, row) : null,
    edited: true,
  };
  return withTotals({ ...meal, items: [...meal.items, item] });
}

/** The user counts the pieces themselves (chicken, paneer); zero removes the item. */
export function setItemPieces(meal: Meal, itemId: string, count: number): Meal {
  return change(
    meal,
    itemId,
    (item) => {
      const food = pipelineConfig.pieces.foods.find((f) => `${f.label} pieces` === item.className);
      if (!food) throw new Error(`setItemPieces: ${item.className} is not a counted food`);
      if (count <= 0) return null;
      const grams = rangeAround(count * food.gramsPerPiece, pipelineConfig.nutrition.answeredSpread);
      const row = nutritionRow(food.code);
      return { ...item, label: `${food.itemLabel} ×${count}`, pieces: count, grams, nutrients: row ? nutrientsFor(grams, row) : null };
    },
    true
  );
}

/**
 * The user knows the calories: the item's other nutrients scale with them and
 * the range collapses to that number. A dish with no table row gets energy only.
 */
export function setItemKcal(meal: Meal, itemId: string, kcal: number): Meal {
  const target = Math.max(0, kcal);
  return change(
    meal,
    itemId,
    (item) => {
      const mid = item.nutrients?.kcal.mid ?? 0;
      const factor = mid > 0 ? target / mid : 0;
      const nutrients = Object.fromEntries(
        NUTRIENT_KEYS.map((key) => {
          const value = key === 'kcal' ? target : (item.nutrients?.[key].mid ?? 0) * factor;
          return [key, { low: value, mid: value, high: value }];
        })
      ) as Nutrients;
      return { ...item, nutrients };
    },
    true
  );
}

export const removeItem = (meal: Meal, itemId: string): Meal => change(meal, itemId, () => null, true);
