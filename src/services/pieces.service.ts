import data from '../data/gallery/piece_prompts.json';
import { pipelineConfig } from '../config/pipeline';
import type { Box, PhotoRecord, PieceCount } from '../types/pipeline';
import { boxArea, containment, crop } from '../utils/image';
import type { ImageEmbedder, SegmentedInstance } from './models/interface';

/**
 * Counts single pieces (chicken, paneer) inside a dish: each small patch the segmenter
 * outlined inside the dish is embedded and compared with short text prompts
 * made offline by the same model ("a piece of cooked chicken", "rice grains").
 */
type Prompt = { readonly label: string; readonly vector: Float32Array };

let prompts: readonly Prompt[] | null = null;
const loadPrompts = () => (prompts ??= data.prompts.map((p) => ({ label: p.label, vector: Float32Array.from(p.vector) })));

const dot = (a: Float32Array, b: Float32Array) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

/** The other counted foods are left out of the vote: a paneer dish holds no chicken, and paneer cubes look like it. */
const rivals = (label: string) => new Set<string>(pipelineConfig.pieces.foods.map((f) => f.label).filter((l) => l !== label));

/** Share of the prompt vote that goes to `label`, 0..1. */
export function labelShare(vector: Float32Array, label: string): number {
  const skip = rivals(label);
  const all = loadPrompts().filter((p) => !skip.has(p.label));
  const logits = all.map((p) => dot(vector, p.vector) * data.temperature);
  const max = Math.max(...logits);
  const exp = logits.map((z) => Math.exp(z - max));
  const total = exp.reduce((a, b) => a + b, 0);
  return exp.reduce((sum, e, i) => (all[i].label === label ? sum + e : sum), 0) / total;
}

/** Patches inside any of the dish boxes, biggest first, capped at the configured number. */
export function patchesInside(patches: readonly SegmentedInstance[], dishes: readonly Box[]): SegmentedInstance[] {
  const cfg = pipelineConfig.pieces;
  return patches
    .filter((p) => boxArea(p.box) >= 1 && dishes.some((d) => containment(p.box, d) > 0.8))
    .sort((a, b) => b.maskPixels - a.maskPixels)
    .slice(0, cfg.maxPatches);
}

/** Counted patches, surest first; a patch mostly inside one already counted is the same piece. */
export function countDistinct(scored: readonly { box: Box; share: number }[]): number {
  const cfg = pipelineConfig.pieces;
  const counted: Box[] = [];
  for (const s of [...scored].sort((a, b) => b.share - a.share)) {
    if (s.share < cfg.minShare) continue;
    if (counted.some((c) => containment(s.box, c) > cfg.duplicateInside || containment(c, s.box) > cfg.duplicateInside)) continue;
    counted.push(s.box);
  }
  return counted.length;
}

/**
 * Pieces of each food inside its dishes on one photo (`dishes`: food label to
 * the boxes of dishes that hold it). Each patch is embedded once.
 */
export async function countPieces(
  photo: PhotoRecord,
  dishes: ReadonlyMap<string, readonly Box[]>,
  patches: readonly SegmentedInstance[],
  embedder: ImageEmbedder
): Promise<PieceCount[]> {
  const chosen = patchesInside(patches, [...dishes.values()].flat());
  const vectors: Float32Array[] = [];
  const start = Date.now();
  for (const patch of chosen) vectors.push(await embedder.embed(crop(photo.image, patch.box)));
  const shares = [...dishes.keys()].map((label) => `${label} ${vectors.map((v) => labelShare(v, label).toFixed(2)).join(',')}`);
  console.log(`[pieces] ${patches.length} patches, ${chosen.length} embedded in ${Date.now() - start} ms; shares ${shares.join(' | ')}`);
  const counts: PieceCount[] = [];
  for (const [label, boxes] of dishes) {
    const scored = chosen.flatMap((patch, i) =>
      boxes.some((d) => containment(patch.box, d) > 0.8) ? [{ box: patch.box, share: labelShare(vectors[i], label) }] : []
    );
    const count = countDistinct(scored);
    if (count > 0) counts.push({ photoId: photo.id, label, count });
  }
  return counts;
}
