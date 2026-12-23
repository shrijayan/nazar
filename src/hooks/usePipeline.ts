import { useCallback, useEffect, useState } from 'react';

import { captureWithCamera, pickFromLibrary, recoverPendingPhotos, type PickedPhoto } from '../services/intake.service';
import { runPipeline } from '../services/pipeline.service';
import type { PipelineResult } from '../types/pipeline';
import { PipelineError } from '../utils/errors';

type State = {
  readonly status: 'idle' | 'running' | 'done' | 'error';
  readonly message: string;
  readonly result: PipelineResult | null;
};

const idle: State = { status: 'idle', message: '', result: null };

export function usePipeline() {
  const [state, setState] = useState<State>(idle);

  const run = useCallback(async (pick: () => Promise<PickedPhoto[]>) => {
    try {
      const picked = await pick();
      if (picked.length === 0) return;
      setState({ status: 'running', message: 'Reading photos', result: null });
      const result = await runPipeline(picked, (p) =>
        setState((s) => ({ ...s, status: 'running', message: p.message }))
      );
      setState({ status: 'done', message: '', result });
    } catch (error) {
      const message =
        error instanceof PipelineError
          ? error.message
          : 'Something went wrong while reading the photos. Try again.';
      console.warn('[pipeline]', error instanceof PipelineError ? error.code : 'UNEXPECTED', error);
      setState({ status: 'error', message, result: null });
    }
  }, []);

  useEffect(() => {
    recoverPendingPhotos()
      .then((photos) => (photos.length > 0 ? run(async () => photos) : undefined))
      .catch((error) => console.warn('[pipeline] could not recover the picked photo', error));
  }, [run]);

  return {
    ...state,
    pickPhotos: useCallback(() => run(pickFromLibrary), [run]),
    takePhoto: useCallback(() => run(captureWithCamera), [run]),
  };
}
