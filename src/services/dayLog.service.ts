import { Directory, File, Paths } from 'expo-file-system';

import type { DayLog, DayTotals, Meal } from '../types/meal';
import { MealLogError } from '../utils/errors';
import { sumNutrients } from './nutrition.service';
import { rememberMeal } from './photoMemory.service';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date, so a late dinner lands on the day the user ate it, not the UTC day. */
export const localDate = (at: Date = new Date()) =>
  `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;

const logDir = () => new Directory(Paths.document, 'day-log');
const logFile = (date: string) => new File(logDir(), `${date}.json`);

function isDayLog(value: unknown, date: string): value is DayLog {
  const log = value as DayLog | null;
  return !!log && log.date === date && Array.isArray(log.meals);
}

export async function loadDay(date: string): Promise<DayLog> {
  const file = logFile(date);
  try {
    if (!file.exists) return { date, meals: [] };
    const parsed: unknown = JSON.parse(await file.text());
    if (!isDayLog(parsed, date)) throw new Error(`Unexpected shape in ${file.uri}`);
    return parsed;
  } catch (error) {
    throw new MealLogError('LOG_READ_FAILED', "Today's saved meals could not be read.", error);
  }
}

export const loadToday = () => loadDay(localDate());

async function writeDay(log: DayLog): Promise<void> {
  try {
    logDir().create({ intermediates: true, idempotent: true });
    const file = logFile(log.date);
    if (!file.exists) file.create();
    await file.write(JSON.stringify(log));
  } catch (error) {
    throw new MealLogError('LOG_WRITE_FAILED', 'The meal could not be saved on this phone.', error);
  }
}

/** Adds the meal to the log of the day it was eaten, or replaces it if already there. */
async function upsert(meal: Meal): Promise<DayLog> {
  const log = await loadDay(localDate(new Date(meal.createdAt)));
  const others = log.meals.filter((m) => m.id !== meal.id);
  const meals = [...others, meal].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const next: DayLog = { date: log.date, meals };
  await writeDay(next);
  await rememberMeal(meal).catch((error) => console.warn('[photoMemory] could not remember', error));
  return next;
}

export const saveMeal = upsert;
/** Same write as saving: a re-answered question replaces the stored copy by id. */
export const updateMeal = upsert;

export function dayTotals(log: DayLog): DayTotals {
  return {
    nutrients: sumNutrients(log.meals.map((m) => m.totals)),
    mealCount: log.meals.length,
    itemsWithoutData: log.meals.reduce((n, m) => n + m.itemsWithoutData, 0),
  };
}
