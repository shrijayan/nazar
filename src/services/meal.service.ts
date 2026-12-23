import type { Meal, MealItem } from '../types/meal';
import type { Identification, PhotoGroup, PieceCount, PipelineResult, Region } from '../types/pipeline';
import { nutrientsFor, pickQuestion, withTotals } from './nutrition.service';
import { nutritionCode, nutritionRow } from './nutritionTable.service';
import { estimatePortion, rangeAround, spreadFor } from './portion.service';
import { pipelineConfig } from '../config/pipeline';

function toItem(region: Region, found: Identification): MealItem | null {
  const top = found.candidates[0];
  if (!top) return null;
  const code = nutritionCode(top.code, top.className);
  const row = nutritionRow(code);
  const portion = estimatePortion(region, row, found.lowConfidence);
  return {
    regionId: region.id,
    photoId: region.photoId,
    label: top.label,
    className: top.className,
    code,
    kind: top.kind,
    confidence: top.score,
    lowConfidence: found.lowConfidence,
    unit: portion.unit,
    countable: portion.countable,
    grams: portion.grams,
    nutrients: row ? nutrientsFor(portion.grams, row) : null,
  };
}

/** Counted pieces as their own item, so their protein shows on its own. */
export function piecesItem(photoId: string, pieces: PieceCount): MealItem | null {
  const food = pipelineConfig.pieces.foods.find((f) => f.label === pieces.label);
  if (!food) return null;
  const row = nutritionRow(food.code);
  const grams = rangeAround(pieces.count * food.gramsPerPiece, spreadFor(false, false));
  return {
    regionId: `${photoId}-PIECES-${food.label}`,
    photoId,
    label: `${food.itemLabel} ×${pieces.count}`,
    className: `${food.label} pieces`,
    code: food.code,
    kind: 'proxy',
    confidence: 1,
    lowConfidence: false,
    unit: 'piece',
    countable: false,
    grams,
    nutrients: row ? nutrientsFor(grams, row) : null,
    pieces: pieces.count,
  };
}

/**
 * A dish whose pieces were counted keeps only the rest (rice, gravy): its row
 * becomes the dish without them, or it is removed when it is only the pieces.
 */
function withoutCountedPieces(item: MealItem, counted: readonly PieceCount[]): MealItem | null {
  const { foods, withoutPieces } = pipelineConfig.pieces;
  const holds = foods.some((f) => item.className.includes(f.dishMatch) && counted.some((p) => p.label === f.label));
  if (!holds || !(item.className in withoutPieces)) return item;
  const code = withoutPieces[item.className];
  if (code === null) return null;
  const row = nutritionRow(code);
  if (!row) throw new Error(`pieces.withoutPieces: no nutrition row ${code} for ${item.className}`);
  return { ...item, code, nutrients: nutrientsFor(item.grams, row) };
}

type Named = { readonly region: Region; readonly found: Identification; readonly item: MealItem };

/** One region covering several: their boxes' union and their areas added (capped at the whole photo). */
function unionRegion(parts: readonly Named[]): Region {
  const boxes = parts.map((p) => p.region.box);
  return {
    ...parts[0].region,
    id: parts.map((p) => p.region.id).join('+'),
    box: {
      xmin: Math.min(...boxes.map((b) => b.xmin)),
      ymin: Math.min(...boxes.map((b) => b.ymin)),
      xmax: Math.max(...boxes.map((b) => b.xmax)),
      ymax: Math.max(...boxes.map((b) => b.ymax)),
    },
    areaFraction: Math.min(1, parts.reduce((sum, p) => sum + p.region.areaFraction, 0)),
  };
}

/**
 * Same-dish regions side by side on one photo are pieces of one serving (a
 * biryani pile split in six), so they become one item sized by their total
 * area. Countable items (idli, roti, samosa) stay one per piece.
 */
function mergeServings(named: readonly Named[]): MealItem[] {
  const items: MealItem[] = [];
  const pools = new Map<string, Named[]>();
  for (const n of named) {
    if (n.item.countable) items.push(n.item);
    else pools.set(n.item.className, [...(pools.get(n.item.className) ?? []), n]);
  }
  for (const parts of pools.values()) {
    if (parts.length === 1) {
      items.push(parts[0].item);
      continue;
    }
    const best = parts.reduce((a, b) => (b.item.confidence > a.item.confidence ? b : a));
    const merged = toItem(unionRegion(parts), { ...best.found, lowConfidence: parts.every((p) => p.found.lowConfidence) });
    if (merged) items.push(merged);
  }
  return items;
}

/**
 * Items come from the group's first photo only: other photos of the same
 * plate show the same food and would count it twice.
 */
function mealFor(group: PhotoGroup, result: PipelineResult, createdAt: Date): Meal {
  const photoId = group.photoIds[0];
  const named: Named[] = [];
  for (const region of result.regions.filter((r) => r.photoId === photoId)) {
    const found = result.identifications.find((i) => i.regionId === region.id);
    if (!found || found.dropped !== null) continue;
    const item = toItem(region, found);
    if (item) named.push({ region, found, item });
  }
  const counted = result.pieces.filter((p) => p.photoId === photoId);
  const items = [
    ...mergeServings(named).flatMap((item) => withoutCountedPieces(item, counted) ?? []),
    ...counted.flatMap((p) => piecesItem(photoId, p) ?? []),
  ];
  return withTotals({
    id: `${group.id}-${createdAt.getTime()}`,
    createdAt: createdAt.toISOString(),
    groupId: group.id,
    photoId,
    photoHash: result.photos.find((p) => p.id === photoId)?.hash.toString(16),
    items,
    question: pickQuestion(items),
    answer: null,
  });
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** When the plate was eaten: the photo's own time if it is recent and not in the future, else now. */
export function eatenAt(capturedAt: number | null, now: Date): Date {
  if (capturedAt === null) return now;
  const age = now.getTime() - capturedAt;
  return age >= 0 && age <= pipelineConfig.intake.maxBackdateDays * DAY_MS ? new Date(capturedAt) : now;
}

/** One meal per plate found in the run, logged at the time its first photo was taken. */
export function buildMeals(result: PipelineResult, now: Date = new Date()): Meal[] {
  return result.groups
    .filter((g) => g.photoIds.length > 0)
    .map((g) => {
      const photo = result.photos.find((p) => p.id === g.photoIds[0]);
      return mealFor(g, result, eatenAt(photo?.capturedAt ?? null, now));
    });
}
