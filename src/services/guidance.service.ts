import tableJson from '../data/indb.json';
import type { DayLog, Meal } from '../types/meal';
import type { LearnedItem, Targets } from '../types/profile';
import { mealName } from '../utils/display';
import { localDate } from './dayLog.service';
import { marksOf } from './mealEdit.service';
import { LOSS_DEFICIT_KCAL } from './profile.service';

export type Accuracy = {
  itemsLogged: number;
  confirmed: number;
  corrected: number;
  fromMemory: number;
  notSure: number;
  rightFirstTimePct: number | null;
  weeks: { label: string; items: number; corrected: number; rightFirstTimePct: number | null }[];
};
export type Guidance = { id: string; tone: 'reduce' | 'add' | 'keep'; title: string; detail: string; metric: string };

/** General adult reference limits, used for suggestions only; not medical advice. */
const SODIUM_LIMIT_MG = 2000;
/** WHO adult BMI bands. */
const BMI_OVERWEIGHT = 25;
const BMI_OBESE = 30;
const BMI_UNDERWEIGHT = 18.5;
/** A day above this share of the energy target is heavy, below the light share is light. */
const HEAVY_DAY_SHARE = 1.2;
const LIGHT_DAY_SHARE = 0.7;
const MIN_SWING_DAYS = 2;
/** Fat above this share of energy reads as oily, fried or creamy food. */
const FAT_ENERGY_LIMIT = 0.35;
const MAX_GUIDANCE = 6;
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FREE_SUGAR_ENERGY_SHARE = 0.1;
const MIN_DAYS = 4;
const WINDOW_DAYS = 14;

let sugarByCode: Map<string, number> | null = null;
function freeSugarPer100g(code: string | null): number {
  if (!sugarByCode) sugarByCode = new Map((tableJson as { code: string; free_sugar_g?: number }[]).map((r) => [r.code, r.free_sugar_g ?? 0]));
  return code ? (sugarByCode.get(code) ?? 0) : 0;
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);
const isCorrection = (i: LearnedItem) => !i.choice && i.key.startsWith('dish:');
const mean = (v: readonly number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** How often the first guess stood. */
export function buildAccuracy(logs: readonly DayLog[], learned: readonly LearnedItem[]): Accuracy {
  const corrections = learned.filter(isCorrection);
  const items = logs.flatMap((l) => l.meals.flatMap((m) => m.items));
  const flagged = items.filter((i) => marksOf(i).edited).length;
  const corrected = Math.max(flagged, Math.min(items.length, corrections.length));
  const week = (label: string, from: number, to: number) => {
    const dates = new Set(logs.slice(logs.length - to, logs.length - from).map((l) => l.date));
    const count = logs.filter((l) => dates.has(l.date)).reduce((n, l) => n + l.meals.reduce((k, m) => k + m.items.length, 0), 0);
    const fixed = Math.min(count, corrections.filter((c) => dates.has(localDate(new Date(c.at)))).length);
    return { label, items: count, corrected: fixed, rightFirstTimePct: pct(count - fixed, count) };
  };
  return {
    itemsLogged: items.length,
    confirmed: items.length - corrected,
    corrected,
    fromMemory: items.filter((i) => marksOf(i).learned).length,
    notSure: items.filter((i) => i.lowConfidence).length,
    rightFirstTimePct: pct(items.length - corrected, items.length),
    weeks: [week('Last week', 7, 14), week('This week', 0, 7)],
  };
}

const dayLabel = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return `${WEEK[new Date(y, m - 1, d).getDay()]} ${d}`;
};
const kcalText = (n: number) => Math.round(n).toLocaleString('en-IN');

/** Weight-related nudge: the BMI band read against what the logs show is eaten. */
function bmiGuidance(targets: Targets, avgKcal: number, n: number): Guidance | null {
  const { bmi } = targets;
  const steady = targets.losing ? targets.kcal + LOSS_DEFICIT_KCAL : targets.kcal;
  const losing = steady - LOSS_DEFICIT_KCAL;
  const metric = `BMI ${bmi} · avg ${kcalText(avgKcal)} kcal/day`;
  if (bmi >= BMI_OVERWEIGHT) {
    const band = bmi >= BMI_OBESE ? 'obese range' : 'overweight range';
    if (avgKcal > steady) {
      return { id: 'bmi', tone: 'reduce', title: `BMI ${bmi} is in the ${band}: don't continue this pace`, detail: `Over ${n} day${n === 1 ? '' : 's'} you ate ${kcalText(avgKcal - steady)} kcal/day more than holds your weight, so it keeps rising. About ${kcalText(losing)} kcal/day brings BMI down`, metric };
    }
    if (avgKcal > losing) {
      return { id: 'bmi', tone: 'reduce', title: `BMI ${bmi} is in the ${band}: this pace won't bring it down`, detail: `${kcalText(avgKcal)} kcal/day holds your weight where it is. About ${kcalText(losing)} kcal/day loses 0.3–0.4 kg a week`, metric };
    }
    return { id: 'bmi', tone: 'keep', title: `BMI ${bmi}: you're eating at a weight-loss pace, keep going`, detail: `Under ${kcalText(losing)} kcal/day moves BMI toward the healthy range (18.5–25)`, metric };
  }
  if (bmi < BMI_UNDERWEIGHT && avgKcal < steady) {
    return { id: 'bmi', tone: 'add', title: `BMI ${bmi} is underweight: eat a little more`, detail: `You ate ${kcalText(steady - avgKcal)} kcal/day under what holds your weight. Add a snack or a bigger breakfast`, metric };
  }
  return null;
}

/** Very light and very heavy days, named, so the user sees which ones swung. */
function swingGuidance(days: readonly DayLog[], energy: readonly number[], targetKcal: number): Guidance | null {
  const heavy = days.filter((_, i) => energy[i] > targetKcal * HEAVY_DAY_SHARE).map((d) => d.date);
  const light = days.filter((_, i) => energy[i] < targetKcal * LIGHT_DAY_SHARE).map((d) => d.date);
  const range = `${kcalText(Math.min(...energy))}–${kcalText(Math.max(...energy))} kcal/day`;
  const names = (dates: string[]) => dates.map(dayLabel).join(', ');
  if (heavy.length >= MIN_SWING_DAYS && light.length >= MIN_SWING_DAYS) {
    return { id: 'swing', tone: 'reduce', title: 'Your days swing between heavy and very light', detail: `Heavy: ${names(heavy)}. Very light: ${names(light)}. Steadier days are easier on hunger and weight`, metric: range };
  }
  if (heavy.length >= MIN_SWING_DAYS) {
    return { id: 'swing', tone: 'reduce', title: `${heavy.length} heavy days: ${names(heavy)}`, detail: `Each went more than ${Math.round((HEAVY_DAY_SHARE - 1) * 100)}% over your ${kcalText(targetKcal)} kcal target`, metric: range };
  }
  if (light.length >= MIN_SWING_DAYS) {
    return { id: 'swing', tone: 'add', title: `${light.length} very light days: ${names(light)}`, detail: `Each was under ${Math.round(LIGHT_DAY_SHARE * 100)}% of your target. Skipped meals often turn into a heavy meal later`, metric: range };
  }
  return null;
}

const sumMid = (meals: readonly Meal[], key: 'protein_g' | 'fibre_g' | 'sodium_mg' | 'kcal' | 'fat_g') => meals.reduce((n, m) => n + m.totals[key].mid, 0);

/** Rule-based suggestions from the last two weeks; a rule appears only when the logs actually trigger it. */
export function buildGuidance(logs: readonly DayLog[], targets: Targets | null, biggestSlot: string | null, peakLabel: string | null): Guidance[] {
  const days = logs.slice(-WINDOW_DAYS).filter((l) => l.meals.length > 0);
  if (!targets || days.length === 0) return [];
  const n = days.length;
  const out: Guidance[] = [];

  const sugarLimit = Math.round((targets.kcal * FREE_SUGAR_ENERGY_SHARE) / 4);
  const sugar = days.map((d) => d.meals.reduce((g, m) => g + m.items.reduce((s, i) => s + (i.grams.mid * freeSugarPer100g(i.code)) / 100, 0), 0));
  const sugarOver = sugar.filter((g) => g > sugarLimit).length;
  if (sugarOver >= MIN_DAYS) {
    out.push({ id: 'sugar', tone: 'reduce', title: 'Go easier on sugar', detail: `Free sugar was over ${sugarLimit} g on ${sugarOver} of ${n} days`, metric: `avg ${Math.round(mean(sugar))} g/day vs ${sugarLimit} g` });
  }

  const sodium = days.map((d) => sumMid(d.meals, 'sodium_mg'));
  const sodiumOver = sodium.filter((mg) => mg > SODIUM_LIMIT_MG).length;
  if (sodiumOver >= MIN_DAYS) {
    out.push({ id: 'sodium', tone: 'reduce', title: 'Ease up on salt', detail: `Sodium was over 2,000 mg on ${sodiumOver} of ${n} days`, metric: `avg ${Math.round(mean(sodium))} mg/day vs 2,000 mg` });
  }

  const protein = days.map((d) => sumMid(d.meals, 'protein_g'));
  const proteinUnder = protein.filter((g) => g < targets.proteinG).length;
  if (proteinUnder * 2 >= n) {
    const slots = ['Breakfast', 'Lunch', 'Snack', 'Dinner']
      .map((slot) => ({ slot, meals: days.flatMap((d) => d.meals).filter((m) => mealName(m.createdAt) === slot) }))
      .filter((s) => s.meals.length > 0 && s.slot !== 'Snack')
      .map((s) => ({ slot: s.slot, avg: mean(s.meals.map((m) => m.totals.protein_g.mid)) }))
      .sort((a, b) => a.avg - b.avg);
    const where = slots[0] ? `, mostly at ${slots[0].slot.toLowerCase()}` : '';
    out.push({ id: 'protein', tone: 'add', title: `Add protein${where}`, detail: `Protein was under ${targets.proteinG} g on ${proteinUnder} of ${n} days`, metric: `avg ${Math.round(mean(protein))} g/day vs ${targets.proteinG} g` });
  }

  const fibre = days.map((d) => sumMid(d.meals, 'fibre_g'));
  const fibreUnder = fibre.filter((g) => g < targets.fibreG).length;
  if (fibreUnder * 2 >= n) {
    out.push({ id: 'fibre', tone: 'add', title: 'More fibre: vegetables, dal, whole grains', detail: `Fibre was under ${targets.fibreG} g on ${fibreUnder} of ${n} days`, metric: `avg ${Math.round(mean(fibre))} g/day vs ${targets.fibreG} g` });
  }

  const energy = days.map((d) => sumMid(d.meals, 'kcal'));
  const energyOver = energy.filter((k) => k > targets.kcal * 1.1).length;
  if (energyOver >= MIN_DAYS) {
    const title = biggestSlot && peakLabel ? `Lighter ${biggestSlot.toLowerCase()}s on ${peakLabel} would even things out` : 'A lighter main meal would even things out';
    out.push({ id: 'energy', tone: 'reduce', title, detail: `Energy was more than 10% over target on ${energyOver} of ${n} days`, metric: `avg ${Math.round(mean(energy))} kcal/day vs ${targets.kcal} kcal` });
  }

  const swing = swingGuidance(days, energy, targets.kcal);
  if (swing) out.push(swing);

  const fatShare = (sumMid(days.flatMap((d) => d.meals), 'fat_g') * 9) / Math.max(1, energy.reduce((a, b) => a + b, 0));
  if (fatShare > FAT_ENERGY_LIMIT) {
    out.push({ id: 'fat', tone: 'reduce', title: 'Meals run oily: fried and creamy dishes add up', detail: `Fat gave ${Math.round(fatShare * 100)}% of your energy; about 30% is the usual guide`, metric: `avg ${Math.round(mean(days.map((d) => sumMid(d.meals, 'fat_g'))))} g fat/day vs ${targets.fatG} g` });
  }

  const bmi = bmiGuidance(targets, mean(energy), n);
  if (bmi) out.unshift(bmi);

  if (out.length === 0) {
    return [{ id: 'keep', tone: 'keep', title: 'You are on track', detail: `Sugar, salt, protein, fibre and energy were within range across ${n} logged day${n === 1 ? '' : 's'}`, metric: `avg ${Math.round(mean(energy))} kcal/day vs ${targets.kcal} kcal` }];
  }
  return out.slice(0, MAX_GUIDANCE);
}
