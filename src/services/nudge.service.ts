import type { DayTotals } from '../types/meal';
import type { Targets } from '../types/profile';

export type Nudge = { readonly title: string; readonly body: string; readonly aside?: string };

/**
 * Buddy's single line for today: whichever of protein or fibre is furthest
 * behind its target so far. Food ideas only, never medical advice.
 */
export function pickNudge(totals: DayTotals | null, targets: Targets): Nudge {
  if (!totals || totals.mealCount === 0) {
    return { title: 'Nothing logged yet', body: 'A photo of your plate is all it takes.' };
  }
  const protein = totals.nutrients.protein_g.mid / targets.proteinG;
  const fibre = totals.nutrients.fibre_g.mid / targets.fibreG;
  if (protein >= 1 && fibre >= 1) {
    return { title: 'Protein and fibre are covered', body: 'Both have reached today\'s target.' };
  }
  if (protein <= fibre) {
    const gap = Math.max(1, Math.round(targets.proteinG - totals.nutrients.protein_g.mid));
    return { title: 'Protein is light today', body: 'Dal, curd, eggs or paneer would add some.', aside: `+${gap} g` };
  }
  const gap = Math.max(1, Math.round(targets.fibreG - totals.nutrients.fibre_g.mid));
  return { title: 'Fibre is light today', body: 'Vegetables, fruit or whole grains would add some.', aside: `+${gap} g` };
}
