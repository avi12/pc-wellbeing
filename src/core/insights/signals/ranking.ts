import { UNNAMED_CATEGORIES, VAGUE_CATEGORIES } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import type { UsageTotals, WeekUsage } from "#src/core/usage/week-usage.ts";

import { MIN_TOP_CATEGORY_MS, TOP_CATEGORY_COUNT } from "./thresholds.ts";

function topBy({
  week,
  measure,
  minimum,
  excluded
}: {
  week: WeekUsage;
  measure: keyof UsageTotals;
  minimum: number;
  excluded: ReadonlySet<Category>;
}) {
  return [...week.categories]
    .filter(([category, totals]) => !excluded.has(category) && totals[measure] >= minimum)
    .toSorted(([, first], [, second]) => second[measure] - first[measure])
    .slice(0, TOP_CATEGORY_COUNT)
    .map(([category]) => category);
}

/** The week's top categories by time, as the chart shows them; under a minute is no category to show */
export function topCategories(week: WeekUsage) {
  return topBy({
    week,
    measure: "milliseconds",
    minimum: MIN_TOP_CATEGORY_MS,
    excluded: UNNAMED_CATEGORIES
  });
}

/** The top categories a sentence may be about, by time or by opens */
export function topNamedCategories({ week, measure }: { week: WeekUsage; measure: keyof UsageTotals }) {
  return topBy({
    week,
    measure,
    minimum: 1,
    excluded: VAGUE_CATEGORIES
  });
}
