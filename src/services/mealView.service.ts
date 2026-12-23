import type { Meal, MealItem, Nutrients } from '../types/meal';
import type { Box, Identification, PhotoRecord, PipelineResult } from '../types/pipeline';

/** An item merged from several regions has their ids joined with "+"; its box is their union. */
export function itemBox(item: MealItem, result: PipelineResult): Box | null {
  const ids = item.regionId.split('+');
  const boxes = result.regions.filter((r) => ids.includes(r.id)).map((r) => r.box);
  if (boxes.length === 0) return null;
  return {
    xmin: Math.min(...boxes.map((b) => b.xmin)),
    ymin: Math.min(...boxes.map((b) => b.ymin)),
    xmax: Math.max(...boxes.map((b) => b.xmax)),
    ymax: Math.max(...boxes.map((b) => b.ymax)),
  };
}

/** A merged item keeps its parts' ids joined with "+"; the first part's identification stands for it. */
export const identificationFor = (item: MealItem, result: PipelineResult): Identification | undefined =>
  result.identifications.find((i) => item.regionId.split('+').includes(i.regionId));

export const mealPhoto = (meal: Meal, result: PipelineResult | null): PhotoRecord | undefined =>
  result?.photos.find((p) => p.id === meal.items[0]?.photoId);

/** General adult daily reference amounts, used only to size the rings; not a personal target. */
export const MICRO_REFERENCE = [
  { key: 'iron_mg', label: 'Iron', daily: 18 },
  { key: 'calcium_mg', label: 'Calcium', daily: 1000 },
  { key: 'sodium_mg', label: 'Sodium', daily: 2000 },
  { key: 'vit_c_mg', label: 'Vitamin C', daily: 80 },
] as const;

/** Half-width of the energy range as a share of its middle, e.g. 11 for "± 11%". */
export function spreadPercent(totals: Nutrients): number {
  const { low, high } = totals.kcal;
  return high + low > 0 ? Math.round(((high - low) / (high + low)) * 100) : 0;
}
