export type PipelineErrorCode =
  | 'PHOTO_DECODE_FAILED'
  | 'MODEL_LOAD_FAILED'
  | 'GALLERY_LOAD_FAILED'
  | 'CLASSIFIER_LOAD_FAILED'
  | 'NO_USABLE_PHOTOS';

export class PipelineError extends Error {
  constructor(
    readonly code: PipelineErrorCode,
    message: string,
    readonly cause?: unknown
  ) {
    super(message);
    this.name = 'PipelineError';
  }
}

export type MealLogErrorCode = 'LOG_READ_FAILED' | 'LOG_WRITE_FAILED';

/** Reading or writing the day log on the phone failed. */
export class MealLogError extends Error {
  constructor(
    readonly code: MealLogErrorCode,
    message: string,
    readonly cause?: unknown
  ) {
    super(message);
    this.name = 'MealLogError';
  }
}
