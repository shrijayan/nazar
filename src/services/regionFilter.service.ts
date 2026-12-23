import { pipelineConfig } from '../config/pipeline';
import type { DropReason, Identification, Region } from '../types/pipeline';
import { containment } from '../utils/image';

/**
 * Decides which identified regions are food items to log. Runs after naming
 * because a fragment is recognised by sharing its dish with a bigger region.
 * Non-food goes first, then fragments among what is left. Regions that merely
 * hold other items are kept: toppings such as onion on rajma sit inside the
 * dish they garnish.
 */
export function markDropped(regions: readonly Region[], ids: readonly Identification[]): Identification[] {
  const cfg = pipelineConfig.split;
  const byId = new Map(ids.map((i) => [i.regionId, i]));
  const reason = new Map<string, DropReason>();
  for (const r of regions) if ((byId.get(r.id)?.foodScore ?? 0) < cfg.minFoodScore) reason.set(r.id, 'not-food');

  const live = () => regions.filter((r) => !reason.has(r.id));
  const topClass = (r: Region) => byId.get(r.id)?.candidates[0]?.className;
  const bySize = [...live()].sort((a, b) => b.areaFraction - a.areaFraction);
  bySize.forEach((big, i) => {
    if (reason.has(big.id)) return;
    for (const small of bySize.slice(i + 1)) {
      if (!reason.has(small.id) && topClass(small) === topClass(big) && containment(small.box, big.box) > cfg.fragmentInside) {
        reason.set(small.id, 'fragment');
      }
    }
  });
  return ids.map((i) => ({ ...i, dropped: reason.get(i.regionId) ?? null }));
}
