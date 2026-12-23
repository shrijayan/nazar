import { useCallback, useEffect, useState } from 'react';

import { dayTotals, loadToday } from '../services/dayLog.service';
import type { DayLog, DayTotals } from '../types/meal';
import { MealLogError } from '../utils/errors';

type State = { readonly log: DayLog | null; readonly totals: DayTotals | null; readonly error: string | null };

/** Today's saved meals and their running totals, re-read after every save. */
export function useDayLog() {
  const [state, setState] = useState<State>({ log: null, totals: null, error: null });

  const refresh = useCallback(async () => {
    try {
      const log = await loadToday();
      setState({ log, totals: dayTotals(log), error: null });
    } catch (error) {
      const message = error instanceof MealLogError ? error.message : "Today's log could not be loaded.";
      setState((s) => ({ ...s, error: message }));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}
