export type StoreErrorCode = 'STORE_READ_FAILED' | 'STORE_WRITE_FAILED';

/** Reading or writing one of Buddy's small JSON files on the phone failed. */
export class StoreError extends Error {
  constructor(
    readonly code: StoreErrorCode,
    message: string,
    readonly cause?: unknown
  ) {
    super(message);
    this.name = 'StoreError';
  }
}
