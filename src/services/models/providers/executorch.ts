import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import {
  createImageEmbedder,
  createInstanceSegmenter,
  download,
  models,
  setTelemetryEnabled,
} from 'react-native-executorch';
import type { ImageBuffer } from 'react-native-executorch/cv';

import { pipelineConfig } from '../../../config/pipeline';
import type { Box, RgbaImage } from '../../../types/pipeline';
import { PipelineError } from '../../../utils/errors';
import { l2Normalize } from '../../../utils/vector';
import type {
  Backend,
  EmbedderVariant,
  ImageEmbedder,
  InstanceSegmenter,
  LoadProgress,
  VisionModelProvider,
} from '../interface';

setTelemetryEnabled(false);

const toBuffer = (image: RgbaImage): ImageBuffer => ({
  data: image.data,
  width: image.width,
  height: image.height,
  format: 'rgba',
  layout: 'hwc',
});

/** Mask pixels switched on. The library zeroes the mask outside the box, so only the box is scanned. */
function countMaskPixels(mask: ImageBuffer, box: Box): number {
  if (mask.format !== 'gray') throw new PipelineError('MODEL_LOAD_FAILED', `Unexpected ${mask.format} segmentation mask.`);
  const x0 = Math.max(0, Math.floor(box.xmin));
  const x1 = Math.min(mask.width, Math.ceil(box.xmax));
  const y0 = Math.max(0, Math.floor(box.ymin));
  const y1 = Math.min(mask.height, Math.ceil(box.ymax));
  const d = mask.data;
  let on = 0;
  for (let y = y0; y < y1; y++) {
    const row = y * mask.width;
    for (let x = x0; x < x1; x++) if (d[row + x] > 127) on++;
  }
  return on;
}

async function fetchModel<T>(source: T, label: string, onProgress?: LoadProgress): Promise<T> {
  try {
    return await download(source, { onProgress });
  } catch (cause) {
    throw new PipelineError('MODEL_LOAD_FAILED', `Could not download the ${label} model.`, cause);
  }
}

/** The same image model in several exports; Core ML runs on an iPhone's Neural Engine, XNNPACK on the CPU. */
const EMBEDDER_FILES: Record<EmbedderVariant, () => number> = {
  coreml_fp16: () => require('../../../data/model/image_embedder_neural.pte'),
  xnnpack_fp32: () => require('../../../data/model/image_embedder_cpu.pte'),
};

const SEGMENTER_MODELS = {
  coreml: models.instanceSegmentation.FASTSAM.S.COREML_FP16,
  xnnpack: models.instanceSegmentation.FASTSAM.S.XNNPACK_INT8,
} satisfies Record<Backend, unknown>;

/** FastSAM-S: the CPU export ships in the app so it works offline; the Core ML export downloads on first use. */
async function segmenterModel(backend: Backend, onProgress?: LoadProgress) {
  const model = SEGMENTER_MODELS[backend];
  if (backend !== 'xnnpack') return fetchModel(model, 'segmentation', onProgress);
  const modelPath = await bundledPath(require('../../../data/model/segmenter_cpu_int8.pte'));
  if (!modelPath) throw new PipelineError('MODEL_LOAD_FAILED', 'The segmentation model is missing from the app.');
  return { ...model, modelPath };
}

/** Core ML exists only on Apple devices. */
const runsHere = (option: string) => !option.startsWith('coreml') || Platform.OS === 'ios';

const blankFrame = (): ImageBuffer => ({
  data: new Uint8Array(64 * 64 * 4),
  width: 64,
  height: 64,
  format: 'rgba',
  layout: 'hwc',
});

/** Bundled assets resolve to a file on the phone; the loader wants a plain path, not a file:// URI. */
async function bundledPath(source: number): Promise<string | null> {
  const asset = await Asset.fromModule(source).downloadAsync();
  if (!asset.localUri || new File(asset.localUri).size === 0) return null;
  return decodeURIComponent(asset.localUri.replace(/^file:\/\//, ''));
}

/**
 * Opens the first backend that works. A load can succeed where the first run
 * fails (Core ML on the simulator), so each candidate is run once on a blank frame.
 */
async function openFirstWorking<O extends string, T>(
  label: string,
  options: readonly O[],
  open: (option: O) => Promise<T | null>,
  tryOnce: (model: T) => Promise<unknown>
): Promise<{ model: T; option: O }> {
  const failures: unknown[] = [];
  for (const option of options.filter(runsHere)) {
    try {
      const model = await open(option);
      if (!model) continue;
      await tryOnce(model);
      console.log(`[models] ${label} on ${option}`);
      return { model, option };
    } catch (cause) {
      console.warn(`[models] ${label} failed on ${option}`, cause);
      failures.push(cause);
    }
  }
  throw new PipelineError('MODEL_LOAD_FAILED', `Could not load the ${label} model.`, failures);
}

export const executorchProvider: VisionModelProvider = {
  name: 'executorch',

  async loadImageEmbedder(variants): Promise<ImageEmbedder> {
    const { resizeMode, interpolation, normalizeAlpha, normalizeBeta } = pipelineConfig.models.imageEmbedder;
    const modelOpts = { resizeMode, interpolation, normalizeOpts: { alpha: normalizeAlpha, beta: normalizeBeta } };
    const { model, option: variant } = await openFirstWorking(
      'image embedding',
      variants,
      async (v) => {
        const modelPath = await bundledPath(EMBEDDER_FILES[v]());
        return modelPath ? createImageEmbedder({ modelPath, modelOpts }) : null;
      },
      (embedder) => embedder.embed(blankFrame())
    );
    return {
      variant,
      // The gallery and probe assume unit vectors; normalising here keeps that true whether or not the export does.
      embed: async (image) => l2Normalize(await model.embed(toBuffer(image))),
      dispose: model.dispose,
    };
  },

  async loadSegmenter(backends, onProgress): Promise<InstanceSegmenter> {
    const { model: segmenter, option: backend } = await openFirstWorking(
      'segmentation',
      backends,
      async (b) => createInstanceSegmenter(await segmenterModel(b, onProgress)),
      (s) => s.segmentInstances(blankFrame(), { confidenceThreshold: 0.99 })
    );
    return {
      backend,
      async segment(image, confidenceThreshold) {
        const instances = await segmenter.segmentInstances(toBuffer(image), { confidenceThreshold });
        return instances.map((instance) => {
          const box = { xmin: instance.box.xmin, ymin: instance.box.ymin, xmax: instance.box.xmax, ymax: instance.box.ymax };
          return { box, maskPixels: countMaskPixels(instance.mask, box), confidence: instance.confidence };
        });
      },
      dispose: segmenter.dispose,
    };
  },
};
