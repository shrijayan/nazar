import type { Backend, EmbedderVariant } from '../services/models/interface';
import type { RankerKind } from '../types/pipeline';

/**
 * Every tunable number in the pipeline lives here.
 */
export const pipelineConfig = {
  models: {
    /**
     * MobileCLIP2-S2 image tower, exported to ExecuTorch and bundled in the app.
     * It was trained on pixels scaled to 0..1 with no mean subtraction, so the
     * preprocessor only divides by 255. Input size is read from the model.
     */
    imageEmbedder: {
      /** Exports tried in order; the first that loads and runs on this device is used. */
      variants: ['coreml_fp16', 'xnnpack_fp32'] as EmbedderVariant[],
      resizeMode: 'stretch',
      interpolation: 'linear',
      normalizeAlpha: [1 / 255, 1 / 255, 1 / 255],
      normalizeBeta: [0, 0, 0],
    },
    /** FastSAM-S; the CPU export ships in the app. Tried in order like the embedder. */
    segmenter: {
      backends: ['coreml', 'xnnpack'] as Backend[],
    },
  },
  intake: {
    /** Longest side of the copy the models see. */
    workSize: 768,
    /** Variance of the Laplacian below this is treated as blurred. */
    minSharpness: 60,
    /** A gallery photo taken up to this many days ago is logged at the time it was taken. */
    maxBackdateDays: 30,
  },
  group: {
    /** Cosine similarity at or above this joins two photos into one plate. */
    samePlateSimilarity: 0.85,
    /** Above this, with a near-identical hash, the second photo is a duplicate. */
    duplicateSimilarity: 0.97,
    duplicateHashDistance: 6,
    /** Photos further apart in time than this are never joined. */
    maxGapMs: 3 * 60 * 1000,
  },
  split: {
    confidenceThreshold: 0.4,
    minAreaFraction: 0.01,
    maxAreaFraction: 0.7,
    /** A region holding this many other regions is a plate or table, not food. */
    containerChildCount: 3,
    maxRegions: 10,
    /** Extra margin around a region's box when cropping for identification. */
    cropPadding: 0.08,
    /** Below this share of the food vote a region is a table, wall or jar, not food. */
    minFoodScore: 0.7,
    /** A same-dish region this much inside a bigger one is a fragment of it. */
    fragmentInside: 0.7,
  },
  identify: {
    /**
     * `probe` ranks with the trained final layer shipped beside the gallery;
     * `knn` with nearest reference photos. Falls back to `knn` when the build
     * carries no classifier.
     */
    ranker: 'probe' as RankerKind,
    shortlistSize: 5,
    /** A dish scores the mean of its this-many closest reference photos (fewer if it has fewer). */
    topK: 3,
    /** kNN: first-minus-second score below this keeps both candidates. */
    ambiguityMargin: 0.02,
    /** kNN: a best score below this is shown as "Not sure" rather than trusted. */
    minScore: 0.8,
    /** Probe: a best probability below this is shown as "Not sure" rather than trusted. */
    minProbability: 0.35,
    /** Probe: first-minus-second probability below this keeps both candidates. */
    probabilityMargin: 0.1,
    /**
     * How much the whole photo counts against the crop (crop weight is 1). Kept
     * low so the plate breaks ties (idli vs rasgulla) without renaming a
     * different item on it.
     */
    photoContextWeight: 0.5,
    /** A side dish (chutney, sambar, raita) must win this share against the crop's top dish guesses to rename it. */
    minSideShare: 0.5,
  },
  portion: {
    /**
     * Serving units that name one piece. A region of one of these is one
     * piece, so its grams are the table's serving weight, whatever its size
     * (up to `maxPieceG`).
     */
    countableUnits: [
      'idli', 'chapati', 'roti', 'dosa', 'samosa', 'poori', 'parantha', 'piece', 'slice',
      'large slice', 'egg', 'cutlet', 'biscuit', 'cookie', 'triangle', 'toasted triangle',
      'sandwich', 'vada', 'kachori', 'uttapam', 'appam', 'ladoo', 'burfi', 'cheela',
      'pancake', 'patty', 'kabab', 'kebab', 'omelette', 'naan', 'bhatura', 'gulab jamun',
      'dhokla', 'khakhra', 'kulfi', 'gunjia', 'burger', 'kaathi roll', 'spring roll', 'roll',
    ] as readonly string[],
    /** A piece heavier than this is sized by area instead. */
    maxPieceG: 250,
    /**
     * Servings by table code where the table's serving is a meal-sized bowl but
     * the dish is eaten as a side (sambar with dosa, chutney with idli).
     */
    servingOverridesG: { ASC167: 150, ASC386: 30, BFP444: 30, BFP303: 100 } as Readonly<Record<string, number>>,
    /**
     * Any other unit is sorted into a group by the first keyword it contains;
     * the group sets how much of the photo a typical serving covers.
     */
    unitGroups: [
      { group: 'spoon', keywords: ['spoon'] },
      { group: 'cup', keywords: ['cup', 'glass', 'jar', 'mould'] },
      { group: 'bowl', keywords: ['bowl', 'katori'] },
      { group: 'plate', keywords: ['plate', 'dish', 'portion'] },
    ] as readonly { group: string; keywords: readonly string[] }[],
    /** Share of the photo one table serving typically covers, per unit group. */
    typicalAreaFraction: {
      plate: 0.25,
      bowl: 0.12,
      cup: 0.08,
      spoon: 0.03,
      piece: 0.04,
      default: 0.15,
    } as Readonly<Record<string, number>>,
    /** Bounds on one serving, per unit group. */
    servingBoundsG: {
      plate: { min: 150, max: 400 },
      bowl: { min: 100, max: 300 },
      cup: { min: 100, max: 300 },
      spoon: { min: 5, max: 30 },
      piece: { min: 20, max: 120 },
      default: { min: 80, max: 350 },
    } as Readonly<Record<string, { min: number; max: number }>>,
    /** 'serving': one standard serving per item; 'photoArea': scale by share of the photo. */
    sizeBy: 'serving' as 'serving' | 'photoArea',
    /** Bounds on the size factor, after the square-root softening. */
    minScale: 0.5,
    maxScale: 1.8,
    /** Grams for a dish with no table row, before the size factor. */
    defaultServingG: 150,
    /** Half-width of the grams range as a share of the mid estimate. */
    spread: { countable: 0.1, scaled: 0.18, lowConfidenceExtra: 0.07 },
  },
  nutrition: {
    /** An item whose kcal range is wider than this earns the meal's one question. */
    questionThresholdKcal: 120,
    /** Share of the grams kept when the answer is "Half". */
    halfFactor: 0.55,
    /** Spread once the user has answered, since the main doubt is settled. */
    answeredSpread: 0.1,
  },
  pieces: {
    /**
     * Foods counted piece by piece inside a dish whose gallery class name
     * contains `dishMatch`. `label` is the prompt label in piece_prompts.json;
     * `code` the nutrition row for one piece of `gramsPerPiece`.
     */
    foods: [
      { label: 'chicken', dishMatch: 'chicken', itemLabel: 'Chicken pieces', code: 'EST:chicken pieces', gramsPerPiece: 15 },
      { label: 'paneer', dishMatch: 'paneer', itemLabel: 'Paneer pieces', code: 'EST:paneer pieces', gramsPerPiece: 12 },
    ],
    /**
     * Once pieces are counted, the dish keeps only what is not the pieces, so
     * protein is not counted twice: the nutrition row of the dish without the
     * meat or paneer, or null when the dish is nothing but the pieces. A dish
     * not listed keeps its own row.
     */
    withoutPieces: {
      'chicken fried rice': 'ASC129',
      'chicken noodles': 'ASC134',
      'chicken biryani': 'ASC123',
      'chicken pulao': 'ASC114',
      'chicken curry': 'ASC197',
      'kadai chicken': 'ASC197',
      'butter chicken': 'ASC197',
      'chicken tikka masala': 'ASC197',
      'chicken korma': 'ASC197',
      'chicken razala': 'ASC197',
      'chicken 65': null,
      'chilli chicken': null,
      'chicken tikka': null,
      'tandoori chicken': null,
      'fried chicken': null,
      'chicken nuggets': null,
      'chicken wings': null,
      'paneer biryani': 'ASC123',
      'paneer burrito bowl': 'ASC113',
      'kadai paneer': 'ASC197',
      'paneer butter masala': 'ASC197',
      'paneer masala': 'ASC197',
      'shahi paneer': 'ASC197',
      'matar paneer': 'ASC197',
      'palak paneer': 'BFP257',
      'paneer tikka': null,
      'chilli paneer': null,
    } as Readonly<Record<string, string | null>>,
    /** A dish is counted when one of its first this-many guesses holds the food ("fried rice", then "chicken fried rice"). */
    shortlistDepth: 2,
    /** Segmenter confidence for small patches; lower than split's, as pieces score low. */
    confidenceThreshold: 0.25,
    /** A patch this share of the photo (min..max) can be one piece. */
    minAreaFraction: 0.001,
    maxAreaFraction: 0.05,
    /** Pieces are looked for in the box around all food regions, grown by this share on each side. */
    foodAreaMargin: 0.1,
    /** Patches embedded per photo, largest first; each costs one image-model run. */
    maxPatches: 12,
    /** A patch counts when its food wins at least this share of the prompt vote. */
    minShare: 0.7,
    /** A patch this much inside an already counted one is the same piece. */
    duplicateInside: 0.5,
  },
  memory: {
    /** A crop at least this similar (cosine) to one the user corrected takes the corrected dish. */
    minSimilarity: 0.9,
    /** Oldest corrections are dropped past this, to bound the file and the scan. */
    maxExamples: 300,
    /** A photo this close (hash bits) to one the user saved gets that saved meal back. */
    samePhotoHashDistance: 6,
    /** Most recent saved photos kept for that. */
    maxPhotos: 200,
  },
} as const;
