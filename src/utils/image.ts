import type { Box, RgbaImage } from '../types/pipeline';

export function toGray(image: RgbaImage): Float32Array {
  const gray = new Float32Array(image.width * image.height);
  const d = image.data;
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
  }
  return gray;
}

/** Variance of the Laplacian: low for blurred photos, high for sharp ones. */
export function sharpnessOf(image: RgbaImage): number {
  const { width: w, height: h } = image;
  const g = toGray(image);
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = g[i - w] + g[i + w] + g[i - 1] + g[i + 1] - 4 * g[i];
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/** 64-bit difference hash: near-identical photos differ in only a few bits. */
export function differenceHash(image: RgbaImage): bigint {
  const g = toGray(image);
  const cols = 9;
  const rows = 8;
  const cell = (cx: number, cy: number) => {
    const x = Math.min(image.width - 1, Math.floor(((cx + 0.5) * image.width) / cols));
    const y = Math.min(image.height - 1, Math.floor(((cy + 0.5) * image.height) / rows));
    return g[y * image.width + x];
  };
  let hash = 0n;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols - 1; x++) {
      hash = (hash << 1n) | (cell(x, y) > cell(x + 1, y) ? 1n : 0n);
    }
  }
  return hash;
}

export function crop(image: RgbaImage, box: Box, padding = 0): RgbaImage {
  const padX = (box.xmax - box.xmin) * padding;
  const padY = (box.ymax - box.ymin) * padding;
  const x0 = Math.max(0, Math.floor(box.xmin - padX));
  const y0 = Math.max(0, Math.floor(box.ymin - padY));
  const x1 = Math.min(image.width, Math.ceil(box.xmax + padX));
  const y1 = Math.min(image.height, Math.ceil(box.ymax + padY));
  const width = Math.max(1, x1 - x0);
  const height = Math.max(1, y1 - y0);
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = ((y0 + y) * image.width + x0) * 4;
    data.set(image.data.subarray(start, start + width * 4), y * width * 4);
  }
  return { data, width, height };
}

export const boxArea = (b: Box) => Math.max(0, b.xmax - b.xmin) * Math.max(0, b.ymax - b.ymin);

/** Share of `inner` that lies inside `outer`, 0..1. */
export function containment(inner: Box, outer: Box): number {
  const w = Math.min(inner.xmax, outer.xmax) - Math.max(inner.xmin, outer.xmin);
  const h = Math.min(inner.ymax, outer.ymax) - Math.max(inner.ymin, outer.ymin);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.max(1, boxArea(inner));
}

/** Intersection over union of two boxes, 0..1. */
export function iou(a: Box, b: Box): number {
  const w = Math.min(a.xmax, b.xmax) - Math.max(a.xmin, b.xmin);
  const h = Math.min(a.ymax, b.ymax) - Math.max(a.ymin, b.ymin);
  if (w <= 0 || h <= 0) return 0;
  const overlap = w * h;
  return overlap / (boxArea(a) + boxArea(b) - overlap);
}
