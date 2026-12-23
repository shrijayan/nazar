import { pipelineConfig } from '../config/pipeline';
import type { PhotoRecord, Region } from '../types/pipeline';
import { containment } from '../utils/image';
import type { InstanceSegmenter, SegmentedInstance } from './models/interface';

/** Food regions to name, and small patches inside them that may be single pieces (chicken in rice). */
export type SplitResult = { readonly regions: Region[]; readonly patches: SegmentedInstance[] };

/**
 * Step 3: outline each separate patch of food in one photo.
 *
 * The segmenter returns everything it sees, including the plate and the table.
 * A region that holds several other regions is a container, so it is dropped.
 */
export async function splitPhoto(photo: PhotoRecord, segmenter: InstanceSegmenter): Promise<SplitResult> {
  const cfg = pipelineConfig.split;
  const photoArea = photo.image.width * photo.image.height;
  // One run at the lower patch threshold; food regions still need the higher one.
  const all = await segmenter.segment(photo.image, Math.min(cfg.confidenceThreshold, pipelineConfig.pieces.confidenceThreshold));
  const instances = all.filter((r) => r.confidence >= cfg.confidenceThreshold);

  const pieceCfg = pipelineConfig.pieces;
  const patches = all.filter((r) => {
    const share = r.maskPixels / photoArea;
    return share >= pieceCfg.minAreaFraction && share <= pieceCfg.maxAreaFraction;
  });

  const sized = instances
    .map((instance) => ({ ...instance, areaFraction: instance.maskPixels / photoArea }))
    .filter((r) => r.areaFraction >= cfg.minAreaFraction && r.areaFraction <= cfg.maxAreaFraction);

  const food = sized.filter((candidate) => {
    const children = sized.filter(
      (other) => other !== candidate && other.areaFraction < candidate.areaFraction && containment(other.box, candidate.box) > 0.8
    );
    return children.length < cfg.containerChildCount;
  });

  const regions = food
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, cfg.maxRegions)
    .map((r, i) => ({
      id: `${photo.id}-R${i + 1}`,
      photoId: photo.id,
      box: r.box,
      areaFraction: r.areaFraction,
      confidence: r.confidence,
    }));
  return { regions, patches };
}
