import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import manifestJson from '../data/gallery/gallery.json';
import { PipelineError } from '../utils/errors';
import { decodeFloat16 } from '../utils/float16';
import type { ReferenceGallery } from './referenceGallery.service';

/** The trained dish layer: one row of weights per gallery class, in the same order. */
export type DishClassifier = {
  readonly count: number;
  readonly dim: number;
  /** `count × dim` row-major; row c belongs to gallery class c. */
  readonly weights: Float32Array;
  readonly biases: Float32Array;
};

function fail(detail: string, cause?: unknown): never {
  throw new PipelineError('CLASSIFIER_LOAD_FAILED', `The dish classifier in this build is unusable: ${detail}.`, cause);
}

/** The manifest's optional `classifier` entry; absent means the build ships without one. */
function readShape(): { count: number; dim: number } | null {
  const entry = (manifestJson as Record<string, unknown>).classifier as Record<string, unknown> | undefined;
  if (entry === undefined) return null;
  if (!Number.isInteger(entry?.count) || !Number.isInteger(entry.dim)) fail('its index entry is malformed');
  return { count: entry.count as number, dim: entry.dim as number };
}

async function readWeights(): Promise<Uint8Array> {
  const asset = await Asset.fromModule(require('../data/gallery/classifier.bin')).downloadAsync();
  if (!asset.localUri) fail('the weights file was not found');
  return new File(asset.localUri).bytes();
}

let cached: Promise<DishClassifier | null> | null = null;

/** Loads the bundled classifier once, or resolves null when this build has none. */
export function loadClassifier(gallery: ReferenceGallery): Promise<DishClassifier | null> {
  if (cached) return cached;
  cached = (async () => {
    try {
      const shape = readShape();
      if (!shape) return null;
      const { count, dim } = shape;
      if (count !== gallery.classes.length) fail(`it has ${count} classes, the gallery has ${gallery.classes.length}`);
      if (dim !== gallery.dim) fail(`it expects ${dim}-number vectors, the gallery holds ${gallery.dim}`);
      const bytes = await readWeights();
      if (bytes.byteLength === 0) return null;
      const expected = (count * dim + count) * 2;
      if (bytes.byteLength !== expected) fail(`expected ${expected} bytes, found ${bytes.byteLength}`);
      const all = decodeFloat16(bytes);
      return { count, dim, weights: all.subarray(0, count * dim), biases: all.subarray(count * dim) };
    } catch (cause) {
      if (cause instanceof PipelineError) throw cause;
      fail('it could not be read', cause);
    }
  })();
  cached.catch(() => {
    cached = null;
  });
  return cached;
}

/**
 * Softmax over the dishes one item can be. Classes in `excluded` (whole-plate
 * labels) get zero, so the remaining probabilities still add up to one.
 */
export function classProbabilities(
  classifier: DishClassifier,
  query: Float32Array,
  excluded: readonly boolean[] = []
): Float32Array {
  const { count, dim, weights, biases } = classifier;
  if (query.length !== dim) {
    throw new PipelineError('CLASSIFIER_LOAD_FAILED', `The dish classifier expects ${dim}-number vectors, the model gave ${query.length}.`);
  }
  const out = new Float32Array(count);
  let max = -Infinity;
  for (let c = 0; c < count; c++) {
    if (excluded[c]) {
      out[c] = -Infinity;
      continue;
    }
    const base = c * dim;
    let sum = biases[c];
    for (let i = 0; i < dim; i++) sum += weights[base + i] * query[i];
    out[c] = sum;
    if (sum > max) max = sum;
  }
  // Subtracting the largest logit keeps exp() from overflowing.
  let total = 0;
  for (let c = 0; c < count; c++) {
    out[c] = Math.exp(out[c] - max);
    total += out[c];
  }
  for (let c = 0; c < count; c++) out[c] /= total;
  return out;
}
