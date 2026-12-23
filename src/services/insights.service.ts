import type { DayLog } from '../types/meal';
import type { LearnedItem, Targets } from '../types/profile';
import { clock, mealName } from '../utils/display';
import { loadDay, localDate } from './dayLog.service';
import { buildAccuracy, buildGuidance, type Accuracy, type Guidance } from './guidance.service';

/** What Buddy has worked out about how the user eats; every number comes from the saved logs. */
export type Insights = {
  counts: { meals: number; days: number; corrections: number; recognised: number; learned: number };
  log: { id: string; when: string; kind: 'correction' | 'portion' | 'habit'; text: string }[];
  rhythm: { slot: string; avgKcal: number; meals: number }[];
  biggestSlot: string | null;
  weekdays: { day: string; avgKcal: number | null }[];
  peak: { label: string; pctAboveAverage: number } | null;
  spikes: { label: string; kcal: number; overTargetPct: number }[];
  regulars: { label: string; count: number; photo: string | null }[];
  portions: { full: number; half: number };
  typicalDay: { low: number; high: number } | null;
  accuracy: Accuracy;
  guidance: Guidance[];
};

const SLOTS = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONG = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A weekday is only called the peak when it stands this far above the average day. */
const PEAK_MIN_PCT = 5;

/** Oldest first, ending today; an unreadable day counts as empty. */
export function loadLogs(days = 28): Promise<DayLog[]> {
  const today = new Date();
  return Promise.all(
    Array.from({ length: days }, (_, i) => {
      const date = localDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i)));
      return loadDay(date).catch((): DayLog => ({ date, meals: [] }));
    })
  );
}

const mean = (values: readonly number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
const dateOf = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};
/** Monday-first weekday index. */
const weekday = (date: Date) => (date.getDay() + 6) % 7;
const quantile = (sorted: readonly number[], q: number) => {
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  return sorted[lo] + (sorted[Math.min(sorted.length - 1, lo + 1)] - sorted[lo]) * (at - lo);
};
const round10 = (n: number) => Math.round(n / 10) * 10;

function when(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  const time = clock(iso).replace(/ (am|pm)$/, '');
  return localDate(at) === localDate() ? `Today ${time}` : `${WEEK[weekday(at)]} ${at.getDate()}`;
}

export function buildInsights(
  logs: readonly DayLog[],
  learned: readonly LearnedItem[],
  recognised: number,
  targets: Targets | null,
  photoOf: (mealId: string) => string | null
): Insights {
  const kcalTarget = targets?.kcal ?? null;
  const days = logs.filter((l) => l.meals.length > 0).map((l) => ({ date: l.date, kcal: l.meals.reduce((n, m) => n + m.totals.kcal.mid, 0) }));
  const meals = logs.flatMap((l) => l.meals);
  const kindOf = (i: LearnedItem) => (i.choice ? ('portion' as const) : i.key.startsWith('dish:') ? ('correction' as const) : ('habit' as const));

  const rhythm = SLOTS.map((slot) => {
    const inSlot = meals.filter((m) => mealName(m.createdAt) === slot);
    return { slot, avgKcal: Math.round(mean(inSlot.map((m) => m.totals.kcal.mid))), meals: inSlot.length };
  }).filter((r) => r.meals > 0);
  const biggest = rhythm.reduce<(typeof rhythm)[number] | null>((best, r) => (!best || r.avgKcal > best.avgKcal ? r : best), null);

  const overall = mean(days.map((d) => d.kcal));
  const weekdays = WEEK.map((day, i) => {
    const on = days.filter((d) => weekday(dateOf(d.date)) === i);
    return { day, avgKcal: on.length ? Math.round(mean(on.map((d) => d.kcal))) : null };
  });
  const top = weekdays.reduce((best, w, i) => ((w.avgKcal ?? 0) > (weekdays[best].avgKcal ?? 0) ? i : best), 0);
  const topPct = overall > 0 && weekdays[top].avgKcal !== null ? Math.round(((weekdays[top].avgKcal ?? 0) / overall - 1) * 100) : 0;

  const spikes = kcalTarget
    ? days
        .filter((d) => d.kcal > kcalTarget)
        .sort((a, b) => b.kcal - a.kcal)
        .slice(0, 3)
        .map((d) => {
          const at = dateOf(d.date);
          return { label: `${WEEK[weekday(at)]} ${at.getDate()} ${MONTHS[at.getMonth()]}`, kcal: Math.round(d.kcal), overTargetPct: Math.round((d.kcal / kcalTarget - 1) * 100) };
        })
    : [];

  const seen = new Map<string, { label: string; count: number; mealId: string }>();
  for (const meal of meals) {
    for (const item of meal.items) {
      // "Boiled rice (Uble chawal)" and "Chapati × 2" count as the plain dish.
      const label = item.label.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*×\s*\d+$/, '').trim();
      const key = label.toLowerCase();
      const entry = seen.get(key);
      seen.set(key, { label, count: (entry?.count ?? 0) + 1, mealId: meal.id });
    }
  }
  const regulars = [...seen.values()].sort((a, b) => b.count - a.count).slice(0, 6).map((r) => ({ label: r.label, count: r.count, photo: photoOf(r.mealId) }));

  const sorted = days.map((d) => d.kcal).sort((a, b) => a - b);
  const peak = topPct >= PEAK_MIN_PCT ? { label: LONG[top], pctAboveAverage: topPct } : null;
  return {
    accuracy: buildAccuracy(logs, learned),
    guidance: buildGuidance(logs, targets, biggest?.slot ?? null, peak?.label ?? null),
    counts: { meals: meals.length, days: days.length, corrections: learned.filter((i) => kindOf(i) === 'correction').length, recognised, learned: learned.length },
    log: [...learned].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12).map((i) => ({ id: i.id, when: when(i.at), kind: kindOf(i), text: i.text })),
    rhythm,
    biggestSlot: biggest?.slot ?? null,
    weekdays,
    peak,
    spikes,
    regulars,
    portions: { full: meals.filter((m) => m.answer?.choice === 'Full').length, half: meals.filter((m) => m.answer?.choice === 'Half').length },
    typicalDay: sorted.length >= 4 ? { low: round10(quantile(sorted, 0.25)), high: round10(quantile(sorted, 0.75)) } : null,
  };
}
