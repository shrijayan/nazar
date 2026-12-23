import { Directory, File, Paths } from 'expo-file-system';

import type { DayLog } from '../types/meal';
import { MealLogError } from '../utils/errors';
import { loadDay, localDate } from './dayLog.service';

/**
 * Removes one saved meal from its day. dayLog.service only adds or replaces
 * meals, so the day's file (same `day-log/YYYY-MM-DD.json` layout) is rewritten here.
 */
export async function deleteMeal(mealId: string, createdAt: string): Promise<void> {
  const date = localDate(new Date(createdAt));
  const log = await loadDay(date);
  const next: DayLog = { date, meals: log.meals.filter((m) => m.id !== mealId) };
  if (next.meals.length === log.meals.length) return;
  try {
    await new File(new Directory(Paths.document, 'day-log'), `${date}.json`).write(JSON.stringify(next));
  } catch (error) {
    throw new MealLogError('LOG_WRITE_FAILED', 'The meal could not be removed on this phone.', error);
  }
}
