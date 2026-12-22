import { UNNAMED_CATEGORIES, VAGUE_CATEGORIES } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import type { PeriodUsage } from "#src/core/usage/span/period-usage.ts";
import type { UsageTotals } from "#src/core/usage/week-usage.ts";

import { MIN_TOP_CATEGORY_MS, TOP_CATEGORY_COUNT } from "./thresholds.ts";

function topBy({
  usage,
  measure,
  minimum,
  excluded
}: {
  usage: PeriodUsage;
  measure: keyof UsageTotals;
  minimum: number;
  excluded: ReadonlySet<Category>;
}) {
  return [...usage.categories]
    .filter(([category, totals]) => !excluded.has(category) && totals[measure] >= minimum)
    .toSorted(([, first], [, second]) => second[measure] - first[measure])
    .slice(0, TOP_CATEGORY_COUNT)
    .map(([category]) => category);
}

/** The period's top categories by time, as the chart shows them; under a minute is no category to show */
export function topCategories(usage: PeriodUsage) {
  return topBy({
    usage,
    measure: "milliseconds",
    minimum: MIN_TOP_CATEGORY_MS,
    excluded: UNNAMED_CATEGORIES
  });
}

/** The top categories a sentence may be about, by time or by opens */
export function topNamedCategories({ usage, measure }: { usage: PeriodUsage; measure: keyof UsageTotals }) {
  return topBy({
    usage,
    measure,
    minimum: 1,
    excluded: VAGUE_CATEGORIES
  });
}
