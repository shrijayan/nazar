import tableJson from '../data/indb.json';
import estimatesJson from '../data/nutrition_estimates.json';
import type { NutritionRow } from '../types/meal';

const estimates = estimatesJson as Record<string, NutritionRow>;
let byCode: ReadonlyMap<string, NutritionRow> | null = null;

/**
 * The sheet ships in the bundle, so it is indexed once on first use and kept.
 * Estimate rows (codes `EST:<dish>`) cover gallery dishes the sheet has no row for.
 */
export function nutritionRow(code: string | null): NutritionRow | null {
  if (code === null) return null;
  if (!byCode) {
    byCode = new Map(
      [...(tableJson as NutritionRow[]), ...Object.values(estimates)].map((row) => [row.code, row]),
    );
  }
  return byCode.get(code) ?? null;
}

/** The sheet's code when the dish has one, else its estimate row's code, else null. */
export function nutritionCode(code: string | null, className: string): string | null {
  return code ?? estimates[className]?.code ?? null;
}
