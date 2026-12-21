import type { Category } from "#src/core/categories/category.ts";
import type { Report } from "#src/core/report/report.ts";
import { usageLabel } from "#src/ui/text/amounts.ts";
import { weekdayLabel } from "#src/ui/text/dates.ts";
import { categoryLabel } from "#src/ui/text/kinds/category-words.ts";

const REST_LABEL = "Other";

/** The names of the chart's parts, with everything else last */
export function seriesLabels(report: Report) {
  return [...report.categories.map(({ category }) => categoryLabel(category)), REST_LABEL];
}

/** One day of the chart in words, for its tooltip and for screen readers */
export function dayDescription({ report, day }: { report: Report; day: Report["days"][number] }) {
  const labels = seriesLabels(report);
  const lines = [
    usageLabel({
      name: weekdayLabel(day.day),
      milliseconds: day.milliseconds
    })
  ];
  for (const [iSeries, milliseconds] of day.parts.entries()) {
    const isUsed = milliseconds > 0;
    if (!isUsed) {
      continue;
    }

    lines.push(
      usageLabel({
        name: labels[iSeries] ?? REST_LABEL,
        milliseconds
      })
    );
  }

  return lines.join("\n");
}

/** "Social and Gaming apps" */
export function focusLabel(categories: readonly Category[]) {
  return `${categories.map(categoryLabel).join(" and ")} apps`;
}
