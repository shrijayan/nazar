import { pipelineConfig } from '../config/pipeline';
import type { NutritionRow, Range } from '../types/meal';
import type { Region } from '../types/pipeline';

const config = pipelineConfig.portion;

/** Whole-photo fallback regions are not sized by area: the photo is the serving. */
export const isWholePhoto = (region: Region) => region.id.endsWith('-WHOLE');

const isPieceUnit = (unit: string) => config.countableUnits.includes(unit.trim().toLowerCase());

function unitGroup(unit: string): string {
  const name = unit.trim().toLowerCase();
  if (isPieceUnit(name)) return 'piece';
  return config.unitGroups.find((g) => g.keywords.some((k) => name.includes(k)))?.group ?? 'default';
}

function sizeFactor(region: Region, unit: string): number {
  if (config.sizeBy === 'serving' || isWholePhoto(region)) return 1;
  const typical = config.typicalAreaFraction[unitGroup(unit)] ?? config.typicalAreaFraction.default;
  const softened = Math.sqrt(region.areaFraction / typical);
  return Math.min(config.maxScale, Math.max(config.minScale, softened));
}

export function spreadFor(countable: boolean, lowConfidence: boolean): number {
  const base = countable ? config.spread.countable : config.spread.scaled;
  return base + (lowConfidence ? config.spread.lowConfidenceExtra : 0);
}

export const rangeAround = (mid: number, spread: number): Range => ({
  low: mid * (1 - spread),
  mid,
  high: mid * (1 + spread),
});

/** The table's serving, pulled into a believable single serving for its unit group. */
function typicalServing(row: NutritionRow | null): number {
  const override = row ? config.servingOverridesG[row.code] : undefined;
  if (override !== undefined) return override;
  const serving = row?.serving_g ?? config.defaultServingG;
  const bounds = config.servingBoundsG[unitGroup(row?.unit ?? '')] ?? config.servingBoundsG.default;
  return Math.min(bounds.max, Math.max(bounds.min, serving));
}

export type Portion = { readonly unit: string; readonly countable: boolean; readonly grams: Range };

/** Grams for one region. */
export function estimatePortion(region: Region, row: NutritionRow | null, lowConfidence: boolean): Portion {
  const unit = row?.unit ?? '';
  const piece = row?.serving_g ?? null;
  const countable = piece !== null && piece <= config.maxPieceG && isPieceUnit(unit);
  const mid = countable ? piece : typicalServing(row) * sizeFactor(region, unit);
  return { unit, countable, grams: rangeAround(mid, spreadFor(countable, lowConfidence)) };
}
