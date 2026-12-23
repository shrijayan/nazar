import type { PortionAnswer } from '../types/meal';
import type { LearnedItem } from '../types/profile';
import { readJson, writeJson } from './jsonStore.service';

/** The user's usual portions, as they told Buddy. */
const FILE = 'learned.json';

export const phraseLearned = (label: string, choice: PortionAnswer) =>
  `Your ${label.replace(/\s*\(.*\)\s*/g, ' ').trim().toLowerCase()} is usually ${choice.toLowerCase()}`;

const isItem = (v: unknown): v is LearnedItem => {
  const i = v as LearnedItem | null;
  return !!i && typeof i.id === 'string' && typeof i.key === 'string' && typeof i.text === 'string';
};

export async function loadLearned(): Promise<LearnedItem[]> {
  const stored = await readJson(FILE);
  return Array.isArray(stored) ? stored.filter(isItem) : [];
}

/** The latest answer for a dish replaces the earlier one. */
export function withLearned(items: readonly LearnedItem[], label: string, choice: PortionAnswer): LearnedItem[] {
  const key = label.trim().toLowerCase();
  const at = new Date().toISOString();
  const item: LearnedItem = { id: `${key}-${at}`, key, label, choice, text: phraseLearned(label, choice), at };
  return [item, ...items.filter((i) => i.key !== key)];
}

/** A learned fact that is not a portion, e.g. a corrected dish name; one per key. */
export function withNote(items: readonly LearnedItem[], key: string, label: string, text: string): LearnedItem[] {
  const at = new Date().toISOString();
  return [{ id: `${key}-${at}`, key, label, text, at }, ...items.filter((i) => i.key !== key)];
}

export const saveLearned = (items: readonly LearnedItem[]) => writeJson(FILE, items);
