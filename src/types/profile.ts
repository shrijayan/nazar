export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active';
export type Goal = 'balanced' | 'lose' | 'muscle' | 'sugar';

export type Profile = {
  readonly sex: Sex;
  readonly age: number;
  readonly heightCm: number;
  readonly weightKg: number;
  readonly activity: Activity;
  readonly goal: Goal;
};

/** Daily targets derived from the profile; estimates, not medical advice. */
export type Targets = {
  readonly kcal: number;
  readonly proteinG: number;
  readonly fibreG: number;
  readonly carbG: number;
  readonly fatG: number;
  readonly bmi: number;
  /** The kcal target already holds a weight-loss deficit. */
  readonly losing: boolean;
};

export type LearnedItem = {
  readonly id: string;
  /** Dish label lower-cased; one learned portion per dish. */
  readonly key: string;
  readonly label: string;
  /** Absent for a learned correction, which is not about a portion. */
  readonly choice?: 'Full' | 'Half';
  readonly text: string;
  /** ISO timestamp. */
  readonly at: string;
};

/** One calendar day of the trends view; all zero when nothing was logged. */
export type HistoryDay = {
  readonly date: string;
  readonly meals: number;
  readonly kcal: { readonly low: number; readonly mid: number; readonly high: number };
  readonly protein: { readonly low: number; readonly mid: number; readonly high: number };
  readonly fibre: { readonly low: number; readonly mid: number; readonly high: number };
  readonly sodium: { readonly low: number; readonly mid: number; readonly high: number };
};
