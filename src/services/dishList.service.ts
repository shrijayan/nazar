import manifestJson from '../data/gallery/gallery.json';
import tableJson from '../data/indb.json';
import { pipelineConfig } from '../config/pipeline';
import { nutritionCode } from './nutritionTable.service';

export type NamedDish = { code: string | null; className: string; label: string };

type GalleryClass = { name: string; code: string | null; dish: string | null; plate: boolean };

const titleCase = (name: string) => name.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

let all: NamedDish[] | null = null;

/**
 * Every dish the app can name, for the correction search: the gallery's
 * dishes first (they can be recognised), then nutrition-table rows the gallery
 * does not cover. One entry per label.
 */
export function allDishes(): NamedDish[] {
  if (all) return all;
  const seen = new Set<string>();
  const out: NamedDish[] = [];
  const add = (dish: NamedDish) => {
    const key = dish.label.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(dish);
  };
  // Counted foods first, so a missed piece of chicken or paneer can be added and then counted.
  for (const food of pipelineConfig.pieces.foods) add({ code: food.code, className: `${food.label} pieces`, label: food.itemLabel });
  for (const cls of (manifestJson as { classes: GalleryClass[] }).classes) {
    // Whole-plate labels describe a plate, never one item on it.
    if (!cls.plate) add({ code: nutritionCode(cls.code, cls.name), className: cls.name, label: cls.dish ?? titleCase(cls.name) });
  }
  for (const row of tableJson as { code: string; dish: string }[]) {
    add({ code: row.code, className: row.code, label: row.dish });
  }
  all = out.sort((a, b) => a.label.localeCompare(b.label));
  return all;
}
