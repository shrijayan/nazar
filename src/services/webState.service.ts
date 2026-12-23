import type { DayLog, Meal, Nutrients, PortionAnswer, Range } from '../types/meal';
import type { PipelineResult } from '../types/pipeline';
import type { Activity, Goal, HistoryDay, LearnedItem, Profile, Sex, Targets } from '../types/profile';
import { clock, longDate, mealName } from '../utils/display';
import type { Insights } from './insights.service';
import { phraseLearned } from './learned.service';
import { marksOf } from './mealEdit.service';
import { identificationFor, itemBox, mealPhoto } from './mealView.service';
import { emptyNutrients } from './nutrition.service';

/** The bridge contract between the app and the web UI. */
export type R = { low: number; high: number };
export type WebActivity = 'sitting' | 'light' | 'active' | 'very';
export type WebProfileInput = { sex: Sex; age: number; heightCm: number; weightKg: number; activity: WebActivity; goal: Goal };
export type WebDish = { code: string | null; className: string; label: string; score: number };
export type WebMeal = {
  id: string;
  name: string;
  time: string;
  photo: string;
  photoW: number;
  photoH: number;
  items: { id: string; label: string; cx: number; cy: number; box: { x: number; y: number; w: number; h: number }; grams: R; kcal: R | null; notSure: boolean; alternatives: WebDish[]; learned: boolean; edited: boolean; pieces: number | null }[];
  totals: { kcal: R; proteinG: R; carbsG: R; fatG: R; fibreG: R; ironMg: R; calciumMg: R; sodiumMg: R; vitCMg: R };
  question: { itemId: string; label: string } | null;
  answered: PortionAnswer | null;
  learnedText: string | null;
  /** Counted pieces and the dish around them, e.g. "12 chicken pieces · 56 g protein · Chicken fried rice 263–439 g". */
  pieces: string | null;
  saved: boolean;
};
export type WebCapture =
  | null
  | { status: 'running'; message: string }
  | { status: 'error'; message: string }
  | { status: 'done'; meal: WebMeal; index: number; count: number };
export type WebState = {
  profile: (WebProfileInput & { bmi: number; targets: { kcal: number; proteinG: number; fibreG: number; carbsG: number; fatG: number } }) | null;
  today: {
    dateLabel: string;
    totals: { kcal: R; proteinG: R; carbsG: R; fatG: R; fibreG: R };
    meals: { id: string; time: string; name: string; kcal: R; photo: string | null }[];
  };
  learned: { id: string; text: string }[];
  history: { date: string; kcal: R | null; proteinG: number | null; fibreG: number | null; sodiumMg: number | null; meals: number }[];
  capture: WebCapture;
  viewing: { meal: WebMeal } | null;
  insights: Insights;
};

export type WebAction =
  | { type: 'ready' }
  | { type: 'saveProfile'; profile: WebProfileInput }
  | { type: 'takePhoto' }
  | { type: 'choosePhotos' }
  | { type: 'answer'; mealId: string; choice: PortionAnswer }
  | { type: 'saveMeal'; mealId: string }
  | { type: 'closeCapture' }
  | { type: 'forget'; id: string }
  | { type: 'editProfile' }
  | { type: 'correctItem'; mealId: string; itemId: string; className: string; code: string | null; label: string }
  | { type: 'setItemGrams'; mealId: string; itemId: string; grams: number }
  | { type: 'setItemKcal'; mealId: string; itemId: string; kcal: number }
  | { type: 'setItemPieces'; mealId: string; itemId: string; count: number }
  | { type: 'addItem'; mealId: string; itemId: string; className: string; code: string | null; label: string }
  | { type: 'removeItem'; mealId: string; itemId: string }
  | { type: 'openMeal'; mealId: string }
  | { type: 'updateMeal'; mealId: string }
  | { type: 'deleteMeal'; mealId: string }
  | { type: 'closeMeal' };

/** What the user changed on a meal in this session, shown as markers and the acknowledgement line. */
export type MealMarks = { readonly edited: readonly string[]; readonly note: string | null };

const TO_WEB: Record<Activity, WebActivity> = { sedentary: 'sitting', light: 'light', moderate: 'active', active: 'very' };
const FROM_WEB: Record<WebActivity, Activity> = { sitting: 'sedentary', light: 'light', active: 'moderate', very: 'active' };
const GOALS: readonly Goal[] = ['balanced', 'lose', 'muscle', 'sugar'];

const r = (range: Range): R => ({ low: range.low, high: range.high });
const time = (iso: string) => clock(iso).replace(/ (am|pm)$/, '');
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const positive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** Messages arrive as text from the page, so nothing about their shape is trusted. */
export function parseAction(raw: string): WebAction | null {
  try {
    const a = JSON.parse(raw) as Record<string, unknown> | null;
    if (!a || typeof a.type !== 'string') return null;
    switch (a.type) {
      case 'ready':
      case 'takePhoto':
      case 'choosePhotos':
      case 'closeCapture':
      case 'closeMeal':
      case 'editProfile':
        return { type: a.type };
      case 'answer':
        return typeof a.mealId === 'string' && (a.choice === 'Full' || a.choice === 'Half') ? { type: 'answer', mealId: a.mealId, choice: a.choice } : null;
      case 'saveMeal':
      case 'openMeal':
      case 'updateMeal':
      case 'deleteMeal':
        return typeof a.mealId === 'string' ? { type: a.type, mealId: a.mealId } : null;
      case 'forget':
        return typeof a.id === 'string' ? { type: 'forget', id: a.id } : null;
      case 'saveProfile':
        return a.profile ? { type: 'saveProfile', profile: a.profile as WebProfileInput } : null;
      default:
        return parseEdit(a);
    }
  } catch {
    return null;
  }
}

function parseEdit(a: Record<string, unknown>): WebAction | null {
  const { mealId, itemId } = a;
  if (typeof mealId !== 'string' || typeof itemId !== 'string') return null;
  switch (a.type) {
    case 'correctItem':
      return typeof a.className === 'string' && typeof a.label === 'string' && (a.code === null || typeof a.code === 'string')
        ? { type: 'correctItem', mealId, itemId, className: a.className, code: a.code, label: a.label }
        : null;
    case 'setItemGrams':
      return positive(a.grams) ? { type: 'setItemGrams', mealId, itemId, grams: a.grams } : null;
    case 'setItemKcal':
      return typeof a.kcal === 'number' && Number.isFinite(a.kcal) && a.kcal >= 0 ? { type: 'setItemKcal', mealId, itemId, kcal: a.kcal } : null;
    case 'addItem':
      return typeof a.className === 'string' && typeof a.label === 'string' && (a.code === null || typeof a.code === 'string')
        ? { type: 'addItem', mealId, itemId, className: a.className, code: a.code, label: a.label }
        : null;
    case 'setItemPieces':
      return Number.isInteger(a.count) && (a.count as number) >= 0 ? { type: 'setItemPieces', mealId, itemId, count: a.count as number } : null;
    case 'removeItem':
      return { type: 'removeItem', mealId, itemId };
    default:
      return null;
  }
}

/** Null when the page sent something that is not a usable profile. */
export function profileFromWeb(p: WebProfileInput): Profile | null {
  const activity = FROM_WEB[p.activity];
  if ((p.sex !== 'male' && p.sex !== 'female') || !activity || !GOALS.includes(p.goal)) return null;
  if (!positive(p.age) || !positive(p.heightCm) || !positive(p.weightKg)) return null;
  return { sex: p.sex, age: p.age, heightCm: p.heightCm, weightKg: p.weightKg, activity, goal: p.goal };
}

export function profileToWeb(profile: Profile | null, targets: Targets | null): WebState['profile'] {
  if (!profile || !targets) return null;
  return {
    sex: profile.sex,
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    activity: TO_WEB[profile.activity],
    goal: profile.goal,
    bmi: targets.bmi,
    targets: { kcal: targets.kcal, proteinG: targets.proteinG, fibreG: targets.fibreG, carbsG: targets.carbG, fatG: targets.fatG },
  };
}

const macros = (n: Nutrients) => ({ kcal: r(n.kcal), proteinG: r(n.protein_g), carbsG: r(n.carb_g), fatG: r(n.fat_g), fibreG: r(n.fibre_g) });

export function todayToWeb(log: DayLog | null, totals: Nutrients | null, photoOf: (mealId: string) => string | null): WebState['today'] {
  return {
    dateLabel: longDate(),
    totals: macros(totals ?? emptyNutrients()),
    meals: (log?.meals ?? []).map((m) => ({ id: m.id, time: time(m.createdAt), name: mealName(m.createdAt), kcal: r(m.totals.kcal), photo: photoOf(m.id) })),
  };
}

export const learnedToWeb = (items: readonly LearnedItem[]) => items.map((i) => ({ id: i.id, text: i.text }));

export function historyToWeb(history: readonly HistoryDay[] | null): WebState['history'] {
  return (history ?? []).map((d) =>
    d.meals === 0
      ? { date: d.date, kcal: null, proteinG: null, fibreG: null, sodiumMg: null, meals: 0 }
      : { date: d.date, kcal: r(d.kcal), proteinG: d.protein.mid, fibreG: d.fibre.mid, sodiumMg: d.sodium.mid, meals: d.meals }
  );
}

/** A saved meal reopened from the log. */
export function savedMealToWeb(meal: Meal, photo: string, note: string | null): WebMeal {
  const asked = meal.question ? meal.items.find((i) => i.regionId === meal.question?.regionId) : undefined;
  const n = meal.totals;
  return {
    id: meal.id,
    name: mealName(meal.createdAt),
    time: time(meal.createdAt),
    photo,
    photoW: 1,
    photoH: 1,
    items: meal.items.map((item) => ({
      id: item.regionId,
      label: item.label,
      cx: 0.5,
      cy: 0.5,
      box: { x: 0, y: 0, w: 0, h: 0 },
      grams: r(item.grams),
      kcal: item.nutrients ? r(item.nutrients.kcal) : null,
      notSure: item.lowConfidence,
      alternatives: [],
      learned: !!marksOf(item).learned,
      edited: !!marksOf(item).edited,
      pieces: item.pieces ?? null,
    })),
    totals: { ...macros(n), ironMg: r(n.iron_mg), calciumMg: r(n.calcium_mg), sodiumMg: r(n.sodium_mg), vitCMg: r(n.vit_c_mg) },
    question: meal.question && asked ? { itemId: asked.regionId, label: asked.label } : null,
    answered: meal.answer?.choice ?? null,
    learnedText: note,
    pieces: piecesLine(meal),
    saved: true,
  };
}

/** One line naming each counted food and the dish it sits in. */
export function piecesLine(meal: Meal): string | null {
  const counted = meal.items.filter((i) => i.pieces !== undefined);
  if (counted.length === 0) return null;
  const rest = meal.items.filter((i) => i.pieces === undefined);
  const parts = counted.map((i) => {
    const protein = i.nutrients ? ` · ${Math.round(i.nutrients.protein_g.mid)} g protein` : '';
    return `${i.pieces} ${i.className}${protein}`;
  });
  const dish = rest[0] ? [`${rest[0].label} ${Math.round(rest[0].grams.low)}–${Math.round(rest[0].grams.high)} g`] : [];
  return [...parts, ...dish].join(' · ');
}

/** Region boxes are in working-photo pixels; the page wants them as shares of the photo. */
export function mealToWeb(meal: Meal, saved: boolean, result: PipelineResult, photo: string, marks: MealMarks): WebMeal {
  const record = mealPhoto(meal, result);
  const w = record?.image.width ?? 1;
  const h = record?.image.height ?? 1;
  const asked = meal.question ? meal.items.find((i) => i.regionId === meal.question?.regionId) : undefined;
  const answeredItem = meal.answer ? meal.items.find((i) => i.regionId === meal.answer?.regionId) : undefined;
  const n = meal.totals;
  return {
    id: meal.id,
    name: mealName(meal.createdAt),
    time: time(meal.createdAt),
    photo,
    photoW: w,
    photoH: h,
    items: meal.items.map((item) => {
      const box = itemBox(item, result) ?? { xmin: 0, ymin: 0, xmax: w, ymax: h };
      const x = clamp01(box.xmin / w);
      const y = clamp01(box.ymin / h);
      const bw = clamp01((box.xmax - box.xmin) / w);
      const bh = clamp01((box.ymax - box.ymin) / h);
      const found = identificationFor(item, result);
      return {
        id: item.regionId,
        label: item.label,
        cx: x + bw / 2,
        cy: y + bh / 2,
        box: { x, y, w: bw, h: bh },
        grams: r(item.grams),
        kcal: item.nutrients ? r(item.nutrients.kcal) : null,
        notSure: item.lowConfidence,
        alternatives: (found?.candidates ?? [])
          .filter((c) => c.className !== item.className)
          .slice(0, 5)
          .map((c) => ({ code: c.code, className: c.className, label: c.label, score: c.score })),
        // A corrected item is the user's own naming now, not a recalled one.
        learned: (!!found?.learned && found.candidates[0]?.className === item.className) || !!marksOf(item).learned,
        edited: marks.edited.includes(item.regionId),
        pieces: item.pieces ?? null,
      };
    }),
    totals: { ...macros(n), ironMg: r(n.iron_mg), calciumMg: r(n.calcium_mg), sodiumMg: r(n.sodium_mg), vitCMg: r(n.vit_c_mg) },
    question: meal.question && asked ? { itemId: asked.regionId, label: asked.label } : null,
    answered: meal.answer?.choice ?? null,
    learnedText: marks.note ?? (meal.answer && answeredItem ? phraseLearned(answeredItem.label, meal.answer.choice) : null),
    pieces: piecesLine(meal),
    saved,
  };
}
