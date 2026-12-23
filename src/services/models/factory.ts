import type { VisionModelProvider } from './interface';
import { executorchProvider } from './providers/executorch';

/** The one place that picks which on-phone runtime backs the vision models. */
export function getVisionModelProvider(): VisionModelProvider {
  return executorchProvider;
}
