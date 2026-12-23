import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import manifestJson from '../data/gallery/gallery.json';
import type { DishCandidate, MatchKind } from '../types/pipeline';
import { PipelineError } from '../utils/errors';
import { decodeFloat16 } from '../utils/float16';

type GalleryClass = {
  readonly name: string;
  readonly start: number;
  readonly count: number;
  readonly kind: MatchKind;
  readonly code: string | null;
  readonly dish: string | null;
  /** A whole-plate label (thali, rajma chawal): describes a plate, never one item on it. */
  readonly plate: boolean;
};

/** Reference-photo embeddings bundled with the app. */
export type ReferenceGallery = {
  readonly dim: number;
  readonly classes: readonly GalleryClass[];
  /** `count × dim` row-major, each row L2-normalised. */
  readonly vectors: Float32Array;
};

const KINDS: readonly MatchKind[] = ['exact', 'proxy', 'none'];

function fail(detail: string, cause?: unknown): never {
  throw new PipelineError('GALLERY_LOAD_FAILED', `The dish gallery in this build is unusable: ${detail}.`, cause);
}

function parseClass(raw: unknown, total: number): GalleryClass {
  const c = raw as Record<string, unknown>;
  const ok =
    typeof c?.name === 'string' &&
    Number.isInteger(c.start) &&
    Number.isInteger(c.count) &&
    KINDS.includes(c.kind as MatchKind) &&
    (c.code === null || typeof c.code === 'string') &&
    (c.dish === null || typeof c.dish === 'string');
  if (!ok) fail('a class entry is malformed');
  const cls = { ...(c as unknown as GalleryClass), plate: c.plate === true };
  if (cls.count < 1 || cls.start < 0 || cls.start + cls.count > total) fail(`class ${cls.name} points outside the vectors`);
  return cls;
}

function parseManifest(raw: unknown) {
  const m = raw as Record<string, unknown>;
  if (!Number.isInteger(m?.dim) || !Number.isInteger(m.count) || !Array.isArray(m.classes)) fail('the index is malformed');
  const dim = m.dim as number;
  const count = m.count as number;
  if (count === 0) fail('it holds no reference photos');
  return { dim, count, classes: (m.classes as unknown[]).map((c) => parseClass(c, count)) };
}

async function readVectors(): Promise<Uint8Array> {
  // Bundled assets resolve to a file already on the phone, so this never touches the network in a release build.
  const asset = await Asset.fromModule(require('../data/gallery/gallery.bin')).downloadAsync();
  if (!asset.localUri) fail('the vector file was not found');
  return new File(asset.localUri).bytes();
}

let cached: Promise<ReferenceGallery> | null = null;

/** Loads the bundled gallery once and keeps it in memory for the session. */
export function loadReferenceGallery(): Promise<ReferenceGallery> {
  if (cached) return cached;
  cached = (async () => {
    try {
      const { dim, count, classes } = parseManifest(manifestJson);
      const bytes = await readVectors();
      if (bytes.byteLength !== count * dim * 2) fail(`expected ${count * dim * 2} bytes, found ${bytes.byteLength}`);
      return { dim, classes, vectors: decodeFloat16(bytes) };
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

const titleCase = (name: string) =>
  name
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');

/** Mean of the `k` largest values; a few close exemplars beat one lucky outlier. */
function meanOfTop(values: Float32Array, k: number): number {
  const sorted = values.slice().sort();
  let sum = 0;
  for (let i = sorted.length - k; i < sorted.length; i++) sum += sorted[i];
  return sum / k;
}

/** Nearest neighbours grouped by dish: one score per gallery class, in gallery order. */
export function scoreClasses(gallery: ReferenceGallery, query: Float32Array, topK: number): Float32Array {
  const { dim, vectors } = gallery;
  if (query.length !== dim) {
    throw new PipelineError('GALLERY_LOAD_FAILED', `The dish gallery expects ${dim}-number vectors, the model gave ${query.length}.`);
  }
  const scores = new Float32Array(gallery.classes.length);
  gallery.classes.forEach((cls, c) => {
    const sims = new Float32Array(cls.count);
    for (let r = 0; r < cls.count; r++) {
      const base = (cls.start + r) * dim;
      let sum = 0;
      for (let i = 0; i < dim; i++) sum += query[i] * vectors[base + i];
      sims[r] = sum;
    }
    scores[c] = meanOfTop(sims, Math.min(topK, cls.count));
  });
  return scores;
}

/**
 * Mixes a crop's dish scores with its whole photo's. A lone white disc could be
 * idli or rasgulla; the plate it sits on settles which.
 */
export function blendScores(crop: Float32Array, photo: Float32Array, photoWeight: number): Float32Array {
  const out = new Float32Array(crop.length);
  for (let c = 0; c < crop.length; c++) out[c] = (crop[c] + photoWeight * photo[c]) / (1 + photoWeight);
  return out;
}

/** The `size` best-scoring dishes for one item, best first. Whole-plate labels are left out. */
export function rankClasses(gallery: ReferenceGallery, scores: Float32Array, size: number): DishCandidate[] {
  const scored = gallery.classes.flatMap((cls, c) => (cls.plate ? [] : [{ cls, score: scores[c] }]));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, size).map(({ cls, score }) => ({
    className: cls.name,
    kind: cls.kind,
    code: cls.code,
    dish: cls.dish,
    // A proxy row is only for nutrition; the dish keeps its own name (chicken fried rice, not Chinese fried rice).
    label: cls.kind === 'exact' && cls.dish ? cls.dish : titleCase(cls.name),
    score,
  }));
}
