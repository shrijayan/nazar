import { pipelineConfig } from '../config/pipeline';
import type {
  Box,
  Identification,
  PieceCount,
  PhotoRecord,
  PipelineResult,
  Progress,
  Region,
  StepName,
  TraceEntry,
} from '../types/pipeline';
import { PipelineError } from '../utils/errors';
import { groupPhotos } from './grouping.service';
import { loadClassifier } from './classifier.service';
import { createRanker, identifyRegion, nameFromScores, type DishRanker } from './identify.service';
import { prepare, type PickedPhoto } from './intake.service';
import { getVisionModelProvider } from './models/factory';
import type { ImageEmbedder, InstanceSegmenter, SegmentedInstance } from './models/interface';
import { countPieces } from './pieces.service';
import { loadReferenceGallery, type ReferenceGallery } from './referenceGallery.service';
import { markDropped } from './regionFilter.service';
import { splitPhoto } from './split.service';

type Loaded = {
  embedder: ImageEmbedder;
  segmenter: InstanceSegmenter;
  gallery: ReferenceGallery;
  ranker: DishRanker;
};

let loaded: Promise<Loaded> | null = null;

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

/** The image and segmentation models, dish gallery and classifier all ship in the app, so it runs offline. */
export function loadModels(report: (p: Progress) => void): Promise<Loaded> {
  if (loaded) return loaded;
  const provider = getVisionModelProvider();
  const say = (message: string) => report({ step: 'models', message });
  loaded = (async () => {
    say('Loading image model');
    const { models } = pipelineConfig;
    const embedder = await provider.loadImageEmbedder(models.imageEmbedder.variants);
    const segmenter = await provider.loadSegmenter(models.segmenter.backends, (f) =>
      say(`Segmentation model ${percent(f)}`)
    );
    say('Loading dish gallery');
    const gallery = await loadReferenceGallery();
    const ranker = createRanker(gallery, await loadClassifier(gallery));
    return { embedder, segmenter, gallery, ranker };
  })();
  loaded.catch(() => {
    loaded = null;
  });
  return loaded;
}

/** The box around every food region on the photo, with a margin; the whole photo when there is none. */
function foodArea(photo: PhotoRecord, food: readonly Region[]): Box {
  const { width, height } = photo.image;
  if (food.length === 0) return { xmin: 0, ymin: 0, xmax: width, ymax: height };
  const m = pipelineConfig.pieces.foodAreaMargin;
  const b = food.map((r) => r.box);
  const x0 = Math.min(...b.map((x) => x.xmin));
  const y0 = Math.min(...b.map((x) => x.ymin));
  const x1 = Math.max(...b.map((x) => x.xmax));
  const y1 = Math.max(...b.map((x) => x.ymax));
  const dx = (x1 - x0) * m;
  const dy = (y1 - y0) * m;
  return { xmin: Math.max(0, x0 - dx), ymin: Math.max(0, y0 - dy), xmax: Math.min(width, x1 + dx), ymax: Math.min(height, y1 + dy) };
}

/** Runs steps 1 to 4 and records how long each took. */
export async function runPipeline(
  picked: readonly PickedPhoto[],
  report: (p: Progress) => void
): Promise<PipelineResult> {
  const trace: TraceEntry[] = [];
  const timed = async <T>(step: StepName, detail: (value: T) => string, work: () => Promise<T>) => {
    report({ step, message: `Running ${step}` });
    const start = Date.now();
    const value = await work();
    const entry = { step, ms: Date.now() - start, detail: detail(value) };
    console.log(`[pipeline] ${entry.step} ${entry.ms} ms: ${entry.detail}`);
    trace.push(entry);
    return value;
  };

  const photos = await timed<PhotoRecord[]>(
    'intake',
    (all) => `${all.length} photos, ${all.filter((p) => !p.sharp).length} blurred`,
    () => Promise.all(picked.map(prepare))
  );
  const usable = photos.filter((p) => p.sharp);
  if (usable.length === 0) {
    throw new PipelineError('NO_USABLE_PHOTOS', 'Every photo looks blurred. Take them again, holding still.');
  }

  const { embedder, segmenter, gallery, ranker } = await loadModels(report);

  const photoVectors = new Map<string, Float32Array>();
  const groups = await timed(
    'group',
    (all) => `${all.length} plates from ${usable.length} photos`,
    async () => {
      const embedded = [];
      for (const photo of usable) {
        const vector = await embedder.embed(photo.image);
        photoVectors.set(photo.id, vector);
        embedded.push({ photo, vector });
      }
      return groupPhotos(embedded);
    }
  );

  const keptIds = new Set(groups.flatMap((g) => g.photoIds));
  const kept = usable.filter((p) => keptIds.has(p.id));

  const patches = new Map<string, SegmentedInstance[]>();
  const found = await timed<Region[]>(
    'split',
    (all) => `${all.length} food regions`,
    async () => {
      const all: Region[] = [];
      for (const photo of kept) {
        const split = await splitPhoto(photo, segmenter);
        all.push(...split.regions);
        patches.set(photo.id, split.patches);
      }
      return all;
    }
  );

  const regions = [...found];
  const identifications = await timed<Identification[]>(
    'identify',
    (all) => {
      const logged = all.filter((i) => !i.dropped);
      const names = logged.map((i) => i.candidates.slice(0, 2).map((c) => `${c.className} ${c.score.toFixed(2)}`).join(' / '));
      return `${logged.length} items logged, ${all.length - logged.length} dropped, ${logged.filter((i) => i.lowConfidence).length} not sure: ${names.join('; ')}`;
    },
    async () => {
      const photoScores = new Map(kept.map((p) => [p.id, ranker.score(photoVectors.get(p.id)!)]));
      const named: Identification[] = [];
      for (const region of found) {
        const photo = kept.find((p) => p.id === region.photoId)!;
        named.push(await identifyRegion(region, photo, photoScores.get(photo.id)!, embedder, gallery, ranker));
      }
      const marked = markDropped(found, named);
      for (const photo of kept) {
        const hasItem = found.some((r) => r.photoId === photo.id && !marked.find((i) => i.regionId === r.id)?.dropped);
        if (hasItem) continue;
        const whole: Region = {
          id: `${photo.id}-WHOLE`,
          photoId: photo.id,
          box: { xmin: 0, ymin: 0, xmax: photo.image.width, ymax: photo.image.height },
          areaFraction: 1,
          confidence: 1,
        };
        regions.push(whole);
        marked.push(nameFromScores(whole.id, photoScores.get(photo.id)!, gallery, ranker.kind));
      }
      return marked;
    }
  );

  const { foods, shortlistDepth } = pipelineConfig.pieces;
  /** The shortlisted dish that holds this food, so "fried rice" with "chicken fried rice" second is still counted. */
  const holder = (id: Identification | undefined, dishMatch: string) =>
    id && !id.dropped ? id.candidates.slice(0, shortlistDepth).find((c) => c.className.includes(dishMatch)) : undefined;
  const pieces = await timed<PieceCount[]>(
    'count',
    (all) => all.map((p) => `${p.count} ${p.label}`).join(', ') || 'no dish to count',
    async () => {
      const all: PieceCount[] = [];
      for (const photo of kept) {
        const dishes = new Map<string, Box[]>();
        const own = regions.filter((x) => x.photoId === photo.id);
        // Regions are often fragments of the dish, so the search covers all the food on the photo, not the table.
        const area = foodArea(photo, own.filter((r) => !identifications.find((i) => i.regionId === r.id)?.dropped));
        for (const r of own) {
          const id = identifications.find((i) => i.regionId === r.id);
          for (const food of foods) if (holder(id, food.dishMatch)) dishes.set(food.label, [area]);
        }
        if (dishes.size > 0) all.push(...(await countPieces(photo, dishes, patches.get(photo.id) ?? [], embedder)));
      }
      return all;
    }
  );
  // Pieces seen settle the name: a dish shortlisted with its chicken version becomes that version.
  const named = identifications.map((id) => {
    const region = regions.find((r) => r.id === id.regionId);
    const food = foods.find((f) => pieces.some((p) => p.photoId === region?.photoId && p.label === f.label) && holder(id, f.dishMatch));
    const pick = food ? holder(id, food.dishMatch) : undefined;
    if (!pick || pick === id.candidates[0]) return id;
    return { ...id, candidates: [pick, ...id.candidates.filter((c) => c !== pick)], lowConfidence: false, ambiguous: false };
  });

  return { photos, groups, regions, identifications: named, pieces, trace };
}
