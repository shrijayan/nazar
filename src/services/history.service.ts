import type { HistoryDay } from '../types/profile';
import { dayTotals, loadDay, localDate } from './dayLog.service';

const zero = { low: 0, mid: 0, high: 0 };
/** A day counts as on target when its best estimate is within this share of the target. */
export const ON_TARGET_BAND = 0.1;

async function day(date: string): Promise<HistoryDay> {
  try {
    const totals = dayTotals(await loadDay(date));
    const n = totals.nutrients;
    return { date, meals: totals.mealCount, kcal: n.kcal, protein: n.protein_g, fibre: n.fibre_g, sodium: n.sodium_mg };
  } catch {
    // One unreadable day should not blank the whole trend; it shows as not logged.
    return { date, meals: 0, kcal: zero, protein: zero, fibre: zero, sodium: zero };
  }
}

/** Oldest first, ending today. */
export function loadHistory(days = 14): Promise<HistoryDay[]> {
  const today = new Date();
  const dates = Array.from({ length: days }, (_, i) => {
    const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i));
    return localDate(at);
  });
  return Promise.all(dates.map(day));
}

export const onTarget = (d: HistoryDay, kcalTarget: number) =>
  d.meals > 0 && Math.abs(d.kcal.mid - kcalTarget) <= kcalTarget * ON_TARGET_BAND;

export type TrendSummary = {
  readonly loggedDays: number;
  readonly meals: number;
  readonly streak: number;
  readonly insideDays: number;
  readonly proteinShortDays: number;
  readonly insight: string;
};

export function summarise(history: readonly HistoryDay[], kcalTarget: number, proteinTarget: number): TrendSummary {
  const logged = history.filter((d) => d.meals > 0);
  // Today may still be in progress, so an unfinished today does not break the streak.
  const closed = history.length > 0 && !onTarget(history[history.length - 1], kcalTarget) ? history.slice(0, -1) : history;
  let streak = 0;
  for (let i = closed.length - 1; i >= 0 && onTarget(closed[i], kcalTarget); i--) streak++;
  const proteinShortDays = logged.filter((d) => d.protein.high < proteinTarget).length;
  const insight =
    logged.length === 0
      ? ''
      : proteinShortDays > 0
        ? `Protein was under ${proteinTarget} g on ${proteinShortDays} of the ${logged.length} day${logged.length === 1 ? '' : 's'} you logged.`
        : `Protein reached ${proteinTarget} g on every day you logged.`;
  return { loggedDays: logged.length, meals: logged.reduce((n, d) => n + d.meals, 0), streak, insideDays: history.filter((d) => onTarget(d, kcalTarget)).length, proteinShortDays, insight };
}
