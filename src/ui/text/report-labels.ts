import { categoryLabel } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import type { Report } from "#src/core/report/report.ts";
import { comparedLabel, SAME_AS_BEFORE_LABEL, usageLabel } from "#src/ui/text/amounts.ts";
import { weekdayLabel } from "#src/ui/text/dates.ts";

const PERCENT = 100;

const REST_LABEL = "Other";

/** "12% more than the week before", or nothing when there is no week to compare with */
export function changeLabel(report: Report) {
  const share = report.changeShare;
  const hasWeekBefore = share !== null;
  if (!hasWeekBefore) {
    return "";
  }

  const percent = Math.round(Math.abs(share) * PERCENT);
  const isSame = percent === 0;
  if (isSame) {
    return SAME_AS_BEFORE_LABEL;
  }

  return comparedLabel({
    amount: `${percent}%`,
    isMore: share > 0
  });
}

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
