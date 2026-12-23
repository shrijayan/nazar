import { useCallback, useState } from 'react';

import { updateMeal } from '../services/dayLog.service';
import { deleteMeal } from '../services/dayLogRemove.service';
import type { DayLog, Meal } from '../types/meal';

type Viewing = { readonly meal: Meal; readonly note: string | null };

/** A saved meal reopened from Today: edits stay here until the user chooses to update, close or delete. */
export function useSavedMeal(log: DayLog | null, onChanged: () => void) {
  const [viewing, setViewing] = useState<Viewing | null>(null);

  const open = useCallback(
    (mealId: string) => {
      const meal = log?.meals.find((m) => m.id === mealId);
      if (meal) setViewing({ meal, note: null });
    },
    [log]
  );

  const edit = useCallback((change: (meal: Meal) => Meal, note: string | null) => {
    setViewing((v) => (v ? { meal: change(v.meal), note: note ?? v.note } : v));
  }, []);

  const close = useCallback(() => setViewing(null), []);

  const update = useCallback(() => {
    if (!viewing) return;
    updateMeal(viewing.meal)
      .then(() => {
        setViewing(null);
        onChanged();
      })
      // The meal stays open with its edits, so the user can try again.
      .catch(() => undefined);
  }, [viewing, onChanged]);

  const remove = useCallback(
    (mealId: string) => {
      const meal = viewing?.meal.id === mealId ? viewing.meal : log?.meals.find((m) => m.id === mealId);
      if (!meal) return;
      deleteMeal(meal.id, meal.createdAt)
        .then(() => {
          setViewing(null);
          onChanged();
        })
        .catch(() => undefined);
    },
    [viewing, log, onChanged]
  );

  return { viewing, open, edit, close, update, remove };
}
