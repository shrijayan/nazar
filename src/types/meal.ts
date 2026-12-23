import type { MatchKind } from './pipeline';

/** An estimate with its likely spread; `mid` is the single best guess. */
export type Range = { readonly low: number; readonly mid: number; readonly high: number };

export const NUTRIENT_KEYS = [
  'kcal',
  'protein_g',
  'carb_g',
  'fat_g',
  'fibre_g',
  'iron_mg',
  'calcium_mg',
  'sodium_mg',
  'vit_c_mg',
] as const;

export type NutrientKey = (typeof NUTRIENT_KEYS)[number];

export type Nutrients = { readonly [K in NutrientKey]: Range };

/** One row of the bundled nutrition table; nutrient values are per 100 g. */
export type NutritionRow = {
  readonly code: string;
  readonly dish: string;
  /** Serving unit, e.g. `idli`, `bowl`, `plate`; empty when the table gives none. */
  readonly unit: string;
  /** Null on rows that give no serving size. */
  readonly serving_g: number | null;
  readonly serving_kcal: number | null;
} & { readonly [K in NutrientKey]: number };

export type MealItem = {
  readonly regionId: string;
  readonly photoId: string;
  readonly label: string;
  readonly className: string;
  readonly code: string | null;
  readonly kind: MatchKind;
  /** The ranker's score for the chosen dish. */
  readonly confidence: number;
  readonly lowConfidence: boolean;
  /** Serving unit the grams were based on; countable units mean one piece per region. */
  readonly unit: string;
  readonly countable: boolean;
  readonly grams: Range;
  /** Null when the dish has no nutrition table row yet. */
  readonly nutrients: Nutrients | null;
  /** Pieces counted in the photo (chicken, paneer) when this item is those pieces. */
  readonly pieces?: number;
};

export type PortionAnswer = 'Full' | 'Half';

export type MealQuestion = {
  readonly regionId: string;
  readonly text: string;
  readonly options: readonly PortionAnswer[];
};

export type Meal = {
  readonly id: string;
  /** ISO timestamp. */
  readonly createdAt: string;
  readonly groupId: string;
  readonly items: readonly MealItem[];
  /** Sum of the items that have nutrition data. */
  readonly totals: Nutrients;
  /** Items left out of `totals` because the table has no row for them. */
  readonly itemsWithoutData: number;
  /** At most one per meal; cleared once answered. */
  readonly question: MealQuestion | null;
  readonly answer: { readonly regionId: string; readonly choice: PortionAnswer } | null;
  /** The photo the items come from and its near-duplicate hash (hex), so the same photo can get this meal back. */
  readonly photoId?: string;
  readonly photoHash?: string;
};

export type DayLog = {
  /** Local calendar date, YYYY-MM-DD. */
  readonly date: string;
  readonly meals: readonly Meal[];
};

export type DayTotals = {
  readonly nutrients: Nutrients;
  readonly mealCount: number;
  readonly itemsWithoutData: number;
};
