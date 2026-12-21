import { VAGUE_CATEGORIES } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";

import { changeShare } from "./change.ts";
import { DRIVER_SHARE } from "./thresholds.ts";

type CategoryTimes = ReadonlyMap<Category, number>;

/** The category whose change goes the same way as the whole and covers at least half of it, or null */
export function findDriver({ now, before, delta }: { now: CategoryTimes; before: CategoryTimes; delta: number }) {
  const sign = Math.sign(delta);
  const largest = [...new Set([...now.keys(), ...before.keys()])]
    .filter(category => !VAGUE_CATEGORIES.has(category))
    .map(category => {
      const timeNow = now.get(category) ?? 0;
      const timeBefore = before.get(category) ?? 0;
      return {
        category,
        dailyDelta: timeNow - timeBefore,
        share: changeShare({
          now: timeNow,
          before: timeBefore
        })
      };
    })
    .toSorted((first, second) => (second.dailyDelta - first.dailyDelta) * sign)
    .at(0);
  const isCoveringEnough = largest !== undefined && largest.dailyDelta * sign >= Math.abs(delta) * DRIVER_SHARE;
  return isCoveringEnough ? largest : null;
}

/** Average time a day of each category over some days */
export function averageCategories(days: readonly { readonly categories: CategoryTimes }[]) {
  const totals = new Map<Category, number>();
  for (const { categories } of days) {
    for (const [category, milliseconds] of categories) {
      totals.set(category, (totals.get(category) ?? 0) + milliseconds);
    }
  }
  return new Map([...totals].map(([category, milliseconds]) => [category, milliseconds / days.length]));
}
