import type { Activity, Goal, Profile, Targets } from '../types/profile';
import { readJson, writeJson } from './jsonStore.service';

const FILE = 'profile.json';

export const ACTIVITY_FACTOR: Record<Activity, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
/** Daily deficit that loses about 0.3–0.4 kg a week. */
export const LOSS_DEFICIT_KCAL = 400;
const GOAL_KCAL: Record<Goal, number> = { balanced: 0, lose: -LOSS_DEFICIT_KCAL, muscle: 300, sugar: 0 };
const PROTEIN_PER_KG: Record<Goal, number> = { balanced: 0.9, lose: 1.2, muscle: 1.6, sugar: 1.0 };
const KCAL_FLOOR = 1200;
const FIBRE_G_PER_1000_KCAL = 14;

export const defaultProfile: Profile = { sex: 'female', age: 30, heightCm: 162, weightKg: 60, activity: 'light', goal: 'balanced' };

export const limits = {
  age: { min: 14, max: 90 },
  heightCm: { min: 120, max: 220 },
  weightKg: { min: 30, max: 200 },
} as const;

export function bmi(profile: Profile): number {
  const m = profile.heightCm / 100;
  return Math.round((profile.weightKg / (m * m)) * 10) / 10;
}

/** Mifflin–St Jeor resting energy. */
export function bmr(profile: Profile): number {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age;
  return profile.sex === 'male' ? base + 5 : base - 161;
}

export function dailyKcal(profile: Profile): number {
  const raw = bmr(profile) * ACTIVITY_FACTOR[profile.activity] + GOAL_KCAL[profile.goal];
  return Math.max(KCAL_FLOOR, Math.round(raw / 50) * 50);
}

export function targetsFor(profile: Profile): Targets {
  const kcal = dailyKcal(profile);
  return {
    kcal,
    proteinG: Math.round(profile.weightKg * PROTEIN_PER_KG[profile.goal]),
    fibreG: Math.round((kcal / 1000) * FIBRE_G_PER_1000_KCAL),
    // Half the energy from carbohydrate (4 kcal/g), 30% from fat (9 kcal/g).
    carbG: Math.round((kcal * 0.5) / 4),
    fatG: Math.round((kcal * 0.3) / 9),
    bmi: bmi(profile),
    losing: profile.goal === 'lose',
  };
}

function isProfile(value: unknown): value is Profile {
  const p = value as Profile | null;
  return (
    !!p &&
    (p.sex === 'male' || p.sex === 'female') &&
    [p.age, p.heightCm, p.weightKg].every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0) &&
    p.activity in ACTIVITY_FACTOR &&
    p.goal in GOAL_KCAL
  );
}

/** Null on first launch, or when the stored file is not a profile (onboarding runs again). */
export async function loadProfile(): Promise<Profile | null> {
  const stored = await readJson(FILE);
  return isProfile(stored) ? stored : null;
}

/** Targets are stored alongside for readers of the file; the app always recomputes them. */
export const saveProfile = (profile: Profile) => writeJson(FILE, { ...profile, targets: targetsFor(profile) });
