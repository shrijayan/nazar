import { pipelineConfig } from '../config/pipeline';
import type { Identification, PhotoRecord, RankerKind, Region } from '../types/pipeline';
import { crop } from '../utils/image';
import { classProbabilities, type DishClassifier } from './classifier.service';
import { foodScore } from './foodFilter.service';
import { sideDishFor } from './sideDish.service';
import type { ImageEmbedder } from './models/interface';
import { recall } from './personalMemory.service';
import { blendScores, rankClasses, scoreClasses, type ReferenceGallery } from './referenceGallery.service';

/** Turns one embedding into a score per gallery class, in gallery order. */
export type DishRanker = {
  readonly kind: RankerKind;
  readonly score: (vector: Float32Array) => Float32Array;
};

/** The configured ranker, falling back to nearest neighbours when the build ships no classifier. */
export function createRanker(gallery: ReferenceGallery, classifier: DishClassifier | null): DishRanker {
  if (pipelineConfig.identify.ranker === 'probe' && classifier) {
    const plates = gallery.classes.map((cls) => cls.plate);
    return { kind: 'probe', score: (vector) => classProbabilities(classifier, vector, plates) };
  }
  const { topK } = pipelineConfig.identify;
  return { kind: 'knn', score: (vector) => scoreClasses(gallery, vector, topK) };
}

/** Probabilities and cosine similarities live on different scales, so each ranker has its own trust thresholds. */
function thresholds(kind: RankerKind) {
  const cfg = pipelineConfig.identify;
  return kind === 'probe'
    ? { min: cfg.minProbability, margin: cfg.probabilityMargin }
    : { min: cfg.minScore, margin: cfg.ambiguityMargin };
}

/**
 * Step 4: name one food region from the dishes in the bundled gallery.
 *
 * The region's own scores are blended with its whole photo's (`photoScores`,
 * from the same ranker), because the reference photos are mostly whole plates.
 * The answer is always a shortlist of gallery dishes, never a free-form name.
 * A weak best match is kept but flagged, not hidden.
 */
export async function identifyRegion(
  region: Region,
  photo: PhotoRecord,
  photoScores: Float32Array,
  embedder: ImageEmbedder,
  gallery: ReferenceGallery,
  ranker: DishRanker
): Promise<Identification> {
  const cfg = pipelineConfig.identify;
  const cutOut = crop(photo.image, region.box, pipelineConfig.split.cropPadding);
  const vector = await embedder.embed(cutOut);
  const scores = blendScores(ranker.score(vector), photoScores, cfg.photoContextWeight);
  const named = nameFromScores(region.id, scores, gallery, ranker.kind);
  const side = sideDishFor(vector, named.candidates, gallery);
  const candidates = side ? [side, ...named.candidates.slice(0, cfg.shortlistSize - 1)] : named.candidates;
  const lowConfidence = side ? false : named.lowConfidence;
  const identified = { ...named, candidates, lowConfidence, ambiguous: side ? false : named.ambiguous, foodScore: foodScore(vector), embedding: vector };
  // A dish the user corrected before outranks the gallery; with nothing remembered this is a no-op.
  const taught = await recall(vector);
  if (!taught) return identified;
  const rest = candidates.filter((c) => c.className !== taught.className).slice(0, cfg.shortlistSize - 1);
  return { ...identified, candidates: [taught, ...rest], lowConfidence: false, ambiguous: false, learned: true };
}

/** Shortlist and trust flags from blended scores; also names a whole photo when it is the fallback item. */
export function nameFromScores(regionId: string, scores: Float32Array, gallery: ReferenceGallery, kind: RankerKind): Identification {
  const cfg = pipelineConfig.identify;
  const candidates = rankClasses(gallery, scores, cfg.shortlistSize);
  const { min, margin } = thresholds(kind);
  const ambiguous = candidates.length > 1 && candidates[0].score - candidates[1].score < margin;
  const lowConfidence = candidates.length === 0 || candidates[0].score < min;
  return { regionId, dropped: null, foodScore: 1, ranker: kind, candidates, ambiguous, lowConfidence };
}
