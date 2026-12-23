import data from '../data/gallery/side_dishes.json';
import { pipelineConfig } from '../config/pipeline';
import type { DishCandidate } from '../types/pipeline';
import { nutritionRow } from './nutritionTable.service';
import type { ReferenceGallery } from './referenceGallery.service';

/**
 * Side dishes with no photo class (chutney, sambar, raita) are told apart from
 * the dish they sit beside by comparing the crop with text vectors made
 * offline by the same model's text side: the crop's top dish guesses compete
 * with the side descriptions, and a side that wins clearly replaces them.
 */
type Side = { readonly name: string; readonly code: string; readonly vector: Float32Array };

let sides: readonly Side[] | null = null;
let dishVectors: readonly Float32Array[] | null = null;

function load() {
  if (!sides || !dishVectors) {
    sides = data.sides.map((s) => ({ name: s.name, code: s.code, vector: Float32Array.from(s.vector) }));
    dishVectors = data.dishVectors.map((v) => Float32Array.from(v));
  }
  return { sides, dishVectors };
}

const dot = (a: Float32Array, b: Float32Array) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

/** The side dish this crop is, as a ready candidate, or null when its own dish guesses win. */
export function sideDishFor(vector: Float32Array, top: readonly DishCandidate[], gallery: ReferenceGallery): DishCandidate | null {
  const { sides: all, dishVectors: dishes } = load();
  const index = new Map(gallery.classes.map((c, i) => [c.name, i]));
  const logits = [
    ...top.flatMap((c) => (index.has(c.className) ? [dot(vector, dishes[index.get(c.className)!])] : [])),
    ...all.map((s) => dot(vector, s.vector)),
  ].map((z) => z * data.temperature);
  const max = Math.max(...logits);
  const exp = logits.map((z) => Math.exp(z - max));
  const total = exp.reduce((a, b) => a + b, 0);
  const firstSide = logits.length - all.length;
  let best = -1;
  for (let i = firstSide; i < logits.length; i++) if (best < 0 || exp[i] > exp[best]) best = i;
  const share = exp[best] / total;
  if (share < pipelineConfig.identify.minSideShare) return null;
  const side = all[best - firstSide];
  const row = nutritionRow(side.code);
  return {
    className: side.name,
    kind: 'exact',
    code: side.code,
    dish: row?.dish ?? null,
    label: side.name[0].toUpperCase() + side.name.slice(1),
    score: share,
  };
}
