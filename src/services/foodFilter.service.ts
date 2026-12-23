import filter from '../data/gallery/food_filter.json';
import { PipelineError } from '../utils/errors';

/**
 * Food / not-food descriptions turned into vectors offline by the same image
 * model's text side. Comparing a region's image vector with them drops tables,
 * walls, jars and hands without running another model on the phone.
 */
type FoodFilter = { readonly vectors: Float32Array; readonly dim: number; readonly count: number; readonly food: number; readonly temperature: number };

let cached: FoodFilter | null = null;

function load(): FoodFilter {
  if (cached) return cached;
  const rows = filter.vectors as number[][];
  if (!rows.length || filter.food < 1 || filter.food >= rows.length) {
    throw new PipelineError('GALLERY_LOAD_FAILED', 'The food check bundled with the app is unusable.');
  }
  const dim = rows[0].length;
  const vectors = new Float32Array(rows.length * dim);
  rows.forEach((row, i) => vectors.set(row, i * dim));
  cached = { vectors, dim, count: rows.length, food: filter.food, temperature: filter.temperature };
  return cached;
}

/** Share of the vote that goes to the food descriptions, 0..1, for a unit-length image vector. */
export function foodScore(vector: Float32Array): number {
  const { vectors, dim, count, food, temperature } = load();
  if (vector.length !== dim) {
    throw new PipelineError('GALLERY_LOAD_FAILED', `The food check expects ${dim}-number vectors, the model gave ${vector.length}.`);
  }
  const logits = new Float32Array(count);
  let max = -Infinity;
  for (let r = 0; r < count; r++) {
    let sum = 0;
    for (let i = 0; i < dim; i++) sum += vector[i] * vectors[r * dim + i];
    logits[r] = sum * temperature;
    if (logits[r] > max) max = logits[r];
  }
  let total = 0;
  let foodMass = 0;
  for (let r = 0; r < count; r++) {
    const e = Math.exp(logits[r] - max);
    total += e;
    if (r < food) foodMass += e;
  }
  return foodMass / total;
}
