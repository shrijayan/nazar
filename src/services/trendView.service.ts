import type { DayDot } from '../components/ui/DotCalendar';
import type { HistoryDay, Targets } from '../types/profile';
import { int } from '../utils/display';
import { ON_TARGET_BAND } from './history.service';

export type Measure = 'energy' | 'protein' | 'fibre' | 'sodium';

export const MEASURES = [
  { value: 'energy', label: 'Energy' },
  { value: 'protein', label: 'Protein' },
  { value: 'fibre', label: 'Fibre' },
  { value: 'sodium', label: 'Sodium' },
] as const;

/** General adult daily sodium limit; shown as a reference, not advice. */
const SODIUM_LIMIT_MG = 2000;

type Reading = { readonly mid: number; readonly target: number; readonly unit: string; readonly inside: boolean };

function read(day: HistoryDay, measure: Measure, targets: Targets): Reading {
  switch (measure) {
    case 'energy':
      return { mid: day.kcal.mid, target: targets.kcal, unit: 'kcal', inside: Math.abs(day.kcal.mid - targets.kcal) <= targets.kcal * ON_TARGET_BAND };
    case 'protein':
      return { mid: day.protein.mid, target: targets.proteinG, unit: 'g protein', inside: day.protein.high >= targets.proteinG };
    case 'fibre':
      return { mid: day.fibre.mid, target: targets.fibreG, unit: 'g fibre', inside: day.fibre.high >= targets.fibreG };
    case 'sodium':
      return { mid: day.sodium.mid, target: SODIUM_LIMIT_MG, unit: 'mg sodium', inside: day.sodium.mid <= SODIUM_LIMIT_MG };
  }
}

export function dotsFor(history: readonly HistoryDay[], measure: Measure, targets: Targets): DayDot[] {
  return history.map((day) => {
    const r = read(day, measure, targets);
    return { date: day.date, share: r.target > 0 ? r.mid / r.target : 0, logged: day.meals > 0, inside: r.inside };
  });
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Thu 10 · 2,360 kcal · 5 meals" */
export function describeDay(day: HistoryDay | undefined, measure: Measure, targets: Targets): string {
  if (!day) return '';
  const [y, m, d] = day.date.split('-').map(Number);
  const name = `${SHORT_DAYS[new Date(y, m - 1, d).getDay()]} ${d}`;
  if (day.meals === 0) return `${name} · not logged`;
  const r = read(day, measure, targets);
  return `${name} · ${int(r.mid)} ${r.unit} · ${day.meals} meal${day.meals === 1 ? '' : 's'}`;
}
