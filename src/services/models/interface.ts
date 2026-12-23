import type { Box, RgbaImage } from '../../types/pipeline';

export type LoadProgress = (fraction: number) => void;

/** Where a model runs: Core ML (Neural Engine or GPU) or XNNPACK (CPU). */
export type Backend = 'coreml' | 'xnnpack';

/** One export of the image model: the backend it runs on and its number precision. */
export type EmbedderVariant = 'coreml_fp16' | 'xnnpack_fp32';

/** Turns a picture into an L2-normalised vector in the same space as the bundled dish gallery. */
export interface ImageEmbedder {
  /** The export that actually runs. */
  readonly variant: EmbedderVariant;
  embed(image: RgbaImage): Promise<Float32Array>;
  dispose(): void;
}

export type SegmentedInstance = {
  readonly box: Box;
  /** Mask pixels switched on, counted inside the box. */
  readonly maskPixels: number;
  readonly confidence: number;
};

/** Outlines each separate object in a photo without naming it. */
export interface InstanceSegmenter {
  /** The backend that actually runs the model. */
  readonly backend: Backend;
  segment(image: RgbaImage, confidenceThreshold: number): Promise<SegmentedInstance[]>;
  dispose(): void;
}

export interface VisionModelProvider {
  readonly name: string;
  /** Each opens the first of the listed exports that loads and runs on this device. */
  loadImageEmbedder(variants: readonly EmbedderVariant[]): Promise<ImageEmbedder>;
  loadSegmenter(backends: readonly Backend[], onProgress?: LoadProgress): Promise<InstanceSegmenter>;
}
