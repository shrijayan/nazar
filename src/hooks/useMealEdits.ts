import { useCallback, useEffect, useState } from 'react';

import { saveMeal } from '../services/dayLog.service';
import type { MealMarks } from '../services/webState.service';
import type { Meal } from '../types/meal';
import type { PipelineResult } from '../types/pipeline';
import type { MealState } from './useMeal';

type Overlay = { readonly meal: Meal; readonly edited: readonly string[]; readonly note: string | null; readonly saved: boolean };

const NO_MARKS: MealMarks = { edited: [], note: null };

/**
 * The user's corrections to the meals of the latest run. useMeal owns those
 * meals and has no way to replace one, so an edited copy is kept here on top
 * and is the one that gets shown and saved.
 */
export function useMealEdits(result: PipelineResult | null, onSaved: () => void) {
  const [overlays, setOverlays] = useState<Readonly<Record<string, Overlay>>>({});

  useEffect(() => {
    setOverlays({});
  }, [result]);

  /** The meal as it should be shown: the edited copy when there is one. */
  const effective = useCallback(
    (state: MealState): { meal: Meal; saved: boolean; marks: MealMarks } => {
      const overlay = overlays[state.meal.id];
      return overlay
        ? { meal: overlay.meal, saved: overlay.saved || state.saved, marks: { edited: overlay.edited, note: overlay.note } }
        : { meal: state.meal, saved: state.saved, marks: NO_MARKS };
    },
    [overlays]
  );

  /** Applies one change to the edited copy (starting from `base` the first time). */
  const apply = useCallback((base: Meal, edit: (meal: Meal) => Meal, itemId: string | null, note: string | null) => {
    setOverlays((all) => {
      const before = all[base.id];
      const edited = before?.edited ?? [];
      return {
        ...all,
        [base.id]: {
          meal: edit(before?.meal ?? base),
          edited: itemId && !edited.includes(itemId) ? [...edited, itemId] : edited,
          note: note ?? before?.note ?? null,
          saved: before?.saved ?? false,
        },
      };
    });
  }, []);

  /** True when this meal has an edited copy, which was then written to the log. */
  const save = useCallback(
    (mealId: string): boolean => {
      const overlay = overlays[mealId];
      if (!overlay) return false;
      saveMeal(overlay.meal)
        .then(() => {
          setOverlays((all) => (all[mealId] ? { ...all, [mealId]: { ...all[mealId], saved: true } } : all));
          onSaved();
        })
        // The meal stays on screen unsaved, so the user can try again.
        .catch(() => undefined);
      return true;
    },
    [overlays, onSaved]
  );

  /** Writes a meal that has no edits but needs its markers stored, keeping its saved state here. */
  const saveDirect = useCallback(
    (meal: Meal) => {
      saveMeal(meal)
        .then(() => {
          setOverlays((all) => ({ ...all, [meal.id]: { meal, edited: [], note: null, saved: true } }));
          onSaved();
        })
        .catch(() => undefined);
    },
    [onSaved]
  );

  return { effective, apply, save, saveDirect, has: (mealId: string) => mealId in overlays };
}
