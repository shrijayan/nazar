import { pipelineConfig } from '../config/pipeline';
import type { Meal, MealItem } from '../types/meal';
import { hammingDistance } from '../utils/vector';
import { readJson, writeJson } from './jsonStore.service';
import { withTotals } from './nutrition.service';

/** Remembers the user's edited meal for a photo, matched by perceptual hash. */
const FILE = 'photo_memory.json';

type Entry = { readonly hash: string; readonly photoId: string; readonly items: readonly MealItem[]; readonly savedAt: string };

let entries: Entry[] | null = null;

const isEntry = (v: unknown): v is Entry => {
  const e = v as Entry | null;
  return !!e && typeof e.hash === 'string' && typeof e.photoId === 'string' && Array.isArray(e.items);
};

async function loaded(): Promise<Entry[]> {
  if (entries) return entries;
  try {
    const stored = await readJson(FILE);
    entries = Array.isArray(stored) ? stored.filter(isEntry) : [];
  } catch (error) {
    console.warn('[photoMemory] unreadable, starting empty', error);
    entries = [];
  }
  return entries;
}

const near = (a: string, b: string) => hammingDistance(BigInt(`0x${a}`), BigInt(`0x${b}`)) <= pipelineConfig.memory.samePhotoHashDistance;

/** Saves the meal as the answer for its photo, replacing an older answer for the same photo. */
export async function rememberMeal(meal: Meal): Promise<void> {
  if (!meal.photoHash || !meal.photoId) return;
  const hash = meal.photoHash;
  const all = (await loaded()).filter((e) => !near(e.hash, hash));
  const next = [...all, { hash, photoId: meal.photoId, items: meal.items, savedAt: new Date().toISOString() }];
  entries = next.slice(-pipelineConfig.memory.maxPhotos);
  await writeJson(FILE, entries);
  console.log(`[photoMemory] remembered ${meal.items.length} items for photo ${hash}`);
}

/** The user's saved meal for this photo, moved onto this run's photo id; null when the photo is new. */
export async function recallMeal(meal: Meal): Promise<Meal | null> {
  if (!meal.photoHash || !meal.photoId) return null;
  const hash = meal.photoHash;
  const found = [...(await loaded())].reverse().find((e) => near(e.hash, hash));
  if (!found) return null;
  const photoId = meal.photoId;
  const moved = (id: string) => (id.startsWith(found.photoId) ? photoId + id.slice(found.photoId.length) : id);
  const items = found.items.map((item) => ({ ...item, regionId: moved(item.regionId), photoId, learned: true, edited: false }));
  console.log(`[photoMemory] recalled ${items.length} items for photo ${hash}`);
  return withTotals({ ...meal, items, question: null, answer: null });
}
