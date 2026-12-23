export type RgbaImage = {
  readonly data: Uint8Array;
  readonly width: number;
  readonly height: number;
};

/** One photo after intake. Nothing is known about the food yet. */
export type PhotoRecord = {
  readonly id: string;
  readonly uri: string;
  readonly workUri: string;
  readonly capturedAt: number | null;
  readonly sharpness: number;
  readonly sharp: boolean;
  readonly hash: bigint;
  readonly image: RgbaImage;
};

export type GroupVerdict = 'single' | 'same-plate' | 'duplicate';

export type PhotoGroup = {
  readonly id: string;
  readonly photoIds: readonly string[];
  readonly droppedPhotoIds: readonly string[];
  readonly verdict: GroupVerdict;
  /** Lowest pairwise similarity that still joined this group. */
  readonly similarity: number | null;
};

export type Box = { xmin: number; ymin: number; xmax: number; ymax: number };

export type Region = {
  readonly id: string;
  readonly photoId: string;
  readonly box: Box;
  /** Share of the photo covered by the region's mask, 0..1. */
  readonly areaFraction: number;
  readonly confidence: number;
};

/**
 * How the recognised dish maps to the nutrition table: `exact` row, a close
 * `proxy` row, or `none` yet.
 */
export type MatchKind = 'exact' | 'proxy' | 'none';

export type DishCandidate = {
  /** Gallery class id, e.g. `chicken_biryani`. */
  readonly className: string;
  readonly kind: MatchKind;
  /** Nutrition table row; null when `kind` is `none`. */
  readonly code: string | null;
  readonly dish: string | null;
  /** What to show: the nutrition dish name, else the class name made readable. */
  readonly label: string;
  /**
   * The ranker's score: blended class probability (0..1) for `probe`, mean
   * cosine similarity of the closest reference photos for `knn`.
   */
  readonly score: number;
};

/** How dishes were ranked: the trained probe layer or nearest reference photos. */
export type RankerKind = 'probe' | 'knn';

/** Why a region is not logged as food: not food at all, or a piece of a bigger same-dish region. */
export type DropReason = 'not-food' | 'fragment';

export type Identification = {
  readonly regionId: string;
  /** Null when the region is a food item to log. */
  readonly dropped: DropReason | null;
  /** Share of the food descriptions in the region's food / not-food vote, 0..1. */
  readonly foodScore: number;
  /** Which ranker produced `candidates`, so their scores can be read correctly. */
  readonly ranker: RankerKind;
  readonly candidates: readonly DishCandidate[];
  /** True when first and second are too close to call. */
  readonly ambiguous: boolean;
  /** True when even the best match is below the trust threshold. */
  readonly lowConfidence: boolean;
  /** The crop's embedding, kept so a correction can be remembered; never written to the day log. */
  readonly embedding?: Float32Array;
  /** True when the first candidate came from a dish the user taught earlier. */
  readonly learned?: boolean;
};

export type StepName = 'intake' | 'group' | 'split' | 'identify' | 'count';

/** Pieces of one food (chicken) counted inside the dishes of one photo. */
export type PieceCount = { readonly photoId: string; readonly label: string; readonly count: number };

export type TraceEntry = {
  readonly step: StepName;
  readonly ms: number;
  readonly detail: string;
};

export type PipelineResult = {
  readonly photos: readonly PhotoRecord[];
  readonly groups: readonly PhotoGroup[];
  readonly regions: readonly Region[];
  readonly identifications: readonly Identification[];
  readonly pieces: readonly PieceCount[];
  readonly trace: readonly TraceEntry[];
};

export type Progress = { readonly step: StepName | 'models'; readonly message: string };
