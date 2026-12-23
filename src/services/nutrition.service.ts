import { pipelineConfig } from '../config/pipeline';
import {
  NUTRIENT_KEYS,
  type Meal,
  type MealItem,
  type MealQuestion,
  type NutritionRow,
  type Nutrients,
  type PortionAnswer,
  type Range,
} from '../types/meal';
import { nutritionRow } from './nutritionTable.service';
import { rangeAround } from './portion.service';

const config = pipelineConfig.nutrition;
const ANSWERS: readonly PortionAnswer[] = ['Full', 'Half'];

const zero: Range = { low: 0, mid: 0, high: 0 };

function build(value: (key: (typeof NUTRIENT_KEYS)[number]) => Range): Nutrients {
  return Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, value(key)])) as Nutrients;
}

export const emptyNutrients = (): Nutrients => build(() => zero);

/** Table values are per 100 g; each end of the grams range scales on its own. */
export function nutrientsFor(grams: Range, row: NutritionRow): Nutrients {
  return build((key) => ({
    low: (grams.low * row[key]) / 100,
    mid: (grams.mid * row[key]) / 100,
    high: (grams.high * row[key]) / 100,
  }));
}

/** Low, mid and high are summed separately; null entries (no table row) are skipped. */
export function sumNutrients(all: readonly (Nutrients | null)[]): Nutrients {
  return build((key) =>
    all.reduce<Range>(
      (sum, n) =>
        n ? { low: sum.low + n[key].low, mid: sum.mid + n[key].mid, high: sum.high + n[key].high } : sum,
      zero
    )
  );
}

const kcalWidth = (item: MealItem) => (item.nutrients ? item.nutrients.kcal.high - item.nutrients.kcal.low : 0);

/** One question per meal at most, about the item whose calories are least certain. */
export function pickQuestion(items: readonly MealItem[]): MealQuestion | null {
  const widest = items.reduce<MealItem | null>((best, item) => (!best || kcalWidth(item) > kcalWidth(best) ? item : best), null);
  if (!widest || kcalWidth(widest) <= config.questionThresholdKcal) return null;
  return { regionId: widest.regionId, text: `Full or half portion of ${widest.label}?`, options: ANSWERS };
}

export function withTotals(meal: Omit<Meal, 'totals' | 'itemsWithoutData'>): Meal {
  return {
    ...meal,
    totals: sumNutrients(meal.items.map((i) => i.nutrients)),
    itemsWithoutData: meal.items.filter((i) => i.nutrients === null).length,
  };
}

/**
 * Applies the user's answer to the meal's question. Either answer settles
 * the main doubt, so the item's range narrows; "Half" also cuts its grams.
 */
export function applyAnswer(meal: Meal, choice: PortionAnswer): Meal {
  const question = meal.question;
  if (!question) return meal;
  const items = meal.items.map((item) => {
    if (item.regionId !== question.regionId) return item;
    const mid = item.grams.mid * (choice === 'Half' ? config.halfFactor : 1);
    const grams = rangeAround(mid, config.answeredSpread);
    const row = nutritionRow(item.code);
    return { ...item, grams, nutrients: row ? nutrientsFor(grams, row) : null };
  });
  return withTotals({ ...meal, items, question: null, answer: { regionId: question.regionId, choice } });
}
