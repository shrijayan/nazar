import { useCallback, useEffect, useState } from 'react';

import { saveMeal, updateMeal } from '../services/dayLog.service';
import { buildMeals } from '../services/meal.service';
import { recallMeal } from '../services/photoMemory.service';
import { applyAnswer } from '../services/nutrition.service';
import type { Meal, PortionAnswer } from '../types/meal';
import type { PipelineResult } from '../types/pipeline';
import { MealLogError } from '../utils/errors';

export type MealState = {
  readonly meal: Meal;
  readonly saved: boolean;
  readonly saving: boolean;
  readonly error: string | null;
};

const failure = (error: unknown) =>
  error instanceof MealLogError ? error.message : 'The meal could not be saved. Try again.';

/**
 * The meals from the latest run: answer each one's question and save it to
 * today's log. `onSaved` lets the day totals re-read the log.
 */
export function useMeal(result: PipelineResult | null, onSaved: () => void) {
  const [meals, setMeals] = useState<MealState[]>([]);

  useEffect(() => {
    const built = result ? buildMeals(result) : [];
    setMeals(built.map((meal) => ({ meal, saved: false, saving: false, error: null })));
    let current = true;
    // A photo the user already corrected and saved gets their meal back.
    Promise.all(built.map((meal) => recallMeal(meal).catch(() => null))).then((recalled) => {
      if (!current || recalled.every((m) => m === null)) return;
      setMeals(built.map((meal, i) => ({ meal: recalled[i] ?? meal, saved: false, saving: false, error: null })));
    });
    return () => {
      current = false;
    };
  }, [result]);

  const patch = (id: string, change: Partial<MealState>) =>
    setMeals((all) => all.map((m) => (m.meal.id === id ? { ...m, ...change } : m)));

  const persist = useCallback(
    async (meal: Meal, write: (m: Meal) => Promise<unknown>) => {
      patch(meal.id, { meal, saving: true, error: null });
      try {
        await write(meal);
        patch(meal.id, { saving: false, saved: true });
        onSaved();
      } catch (error) {
        patch(meal.id, { saving: false, error: failure(error) });
      }
    },
    [onSaved]
  );

  const save = useCallback(
    (id: string) => {
      const found = meals.find((m) => m.meal.id === id);
      if (found && !found.saved && !found.saving) persist(found.meal, saveMeal);
    },
    [meals, persist]
  );

  /** A meal already in the log is rewritten so the stored copy carries the answer. */
  const answer = useCallback(
    (id: string, choice: PortionAnswer) => {
      const found = meals.find((m) => m.meal.id === id);
      if (!found) return;
      const meal = applyAnswer(found.meal, choice);
      if (found.saved) persist(meal, updateMeal);
      else patch(id, { meal });
    },
    [meals, persist]
  );

  return { meals, save, answer };
}
