import { pipelineConfig } from '../config/pipeline';
import type { DishCandidate } from '../types/pipeline';
import { readJson, writeJson } from './jsonStore.service';

/**
 * The learning loop: crops the user corrected, with the dish they said it was.
 * A later crop that looks the same takes that dish before the gallery's guess.
 */
const FILE = 'memory.json';
const config = pipelineConfig.memory;

export type TaughtDish = { readonly className: string; readonly code: string | null; readonly label: string };
type Example = TaughtDish & { readonly vector: number[]; readonly createdAt: string };

let examples: Example[] | null = null;

const isExample = (v: unknown): v is Example => {
  const e = v as Example | null;
  return !!e && Array.isArray(e.vector) && typeof e.className === 'string' && typeof e.label === 'string';
};

async function loaded(): Promise<Example[]> {
  if (examples) return examples;
  try {
    const stored = await readJson(FILE);
    examples = Array.isArray(stored) ? stored.filter(isExample) : [];
  } catch {
    // An unreadable memory must not stop a meal from being recognised.
    examples = [];
  }
  return examples;
}

/** True cosine: stored vectors are rounded, so neither side is assumed to be unit length. */
function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return aa > 0 && bb > 0 ? dot / Math.sqrt(aa * bb) : 0;
}

/** The taught dish for a crop that looks like one corrected before, as a first candidate; else null. */
export async function recall(vector: Float32Array): Promise<DishCandidate | null> {
  const all = await loaded();
  let best: Example | null = null;
  let score: number = config.minSimilarity;
  for (const example of all) {
    const s = cosine(vector, example.vector);
    if (s >= score) {
      best = example;
      score = s;
    }
  }
  if (!best) return null;
  return { className: best.className, kind: best.code ? 'exact' : 'none', code: best.code, dish: best.label, label: best.label, score };
}

export async function remember(vector: Float32Array, dish: TaughtDish): Promise<void> {
  const all = await loaded();
  // Four decimals keep cosine accurate to well under the threshold's precision at a quarter of the size.
  const rounded = Array.from(vector, (v) => Math.round(v * 1e4) / 1e4);
  examples = [...all, { ...dish, vector: rounded, createdAt: new Date().toISOString() }].slice(-config.maxExamples);
  await writeJson(FILE, examples);
}

/** How many corrected crops are remembered. */
export const memorySize = async (): Promise<number> => (await loaded()).length;
