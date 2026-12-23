import { pipelineConfig } from '../config/pipeline';
import type { GroupVerdict, PhotoGroup, PhotoRecord } from '../types/pipeline';
import { dot, hammingDistance } from '../utils/vector';

type Embedded = { readonly photo: PhotoRecord; readonly vector: Float32Array };

function tooFarApart(a: PhotoRecord, b: PhotoRecord): boolean {
  if (a.capturedAt === null || b.capturedAt === null) return false;
  return Math.abs(a.capturedAt - b.capturedAt) > pipelineConfig.group.maxGapMs;
}

/** Step 2: decide which photos show the same plate, by whole-photo similarity, a near-duplicate hash and the time gap. */
export function groupPhotos(items: readonly Embedded[]): PhotoGroup[] {
  const cfg = pipelineConfig.group;
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const dropped = new Set<number>();
  const joinScore = new Map<number, number>();

  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      if (tooFarApart(a.photo, b.photo)) continue;
      const similarity = dot(a.vector, b.vector);
      if (similarity < cfg.samePlateSimilarity) continue;

      const isDuplicate =
        similarity >= cfg.duplicateSimilarity &&
        hammingDistance(a.photo.hash, b.photo.hash) <= cfg.duplicateHashDistance;
      if (isDuplicate) dropped.add(a.photo.sharpness >= b.photo.sharpness ? j : i);

      const rootA = find(i);
      const rootB = find(j);
      const root = Math.min(rootA, rootB);
      parent[rootA] = root;
      parent[rootB] = root;
      const lowest = Math.min(similarity, joinScore.get(rootA) ?? 1, joinScore.get(rootB) ?? 1);
      joinScore.set(root, lowest);
    }
  }

  const members = new Map<number, number[]>();
  items.forEach((_, i) => {
    const root = find(i);
    members.set(root, [...(members.get(root) ?? []), i]);
  });

  return [...members.entries()].map(([root, indexes], n) => {
    const kept = indexes.filter((i) => !dropped.has(i));
    const verdict: GroupVerdict =
      indexes.length === 1 ? 'single' : kept.length === 1 ? 'duplicate' : 'same-plate';
    return {
      id: `G${n + 1}`,
      photoIds: kept.map((i) => items[i].photo.id),
      droppedPhotoIds: indexes.filter((i) => dropped.has(i)).map((i) => items[i].photo.id),
      verdict,
      similarity: joinScore.get(find(root)) ?? null,
    };
  });
}
