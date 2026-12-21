import { categoryLabel } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { shortDuration } from "#src/core/duration.ts";
import type { Report } from "#src/core/report/report.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { dateLabel, weekdayLabel } from "#src/ui/text/dates.ts";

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
    return "Same as the week before";
  }

  const isMore = share > 0;
  return `${percent}% ${isMore ? "more" : "less"} than the week before`;
}

/** The names of the chart's parts, with everything else last */
export function seriesLabels(report: Report) {
  return [...report.categories.map(({ category }) => categoryLabel(category)), REST_LABEL];
}

/** One day of the chart in words, for its tooltip and for screen readers */
export function dayDescription({ report, day }: { report: Report; day: Report["days"][number] }) {
  const labels = seriesLabels(report);
  const lines = [`${weekdayLabel(day.day)}: ${shortDuration(day.milliseconds)}`];
  for (const [iSeries, milliseconds] of day.parts.entries()) {
    const isUsed = milliseconds > 0;
    if (!isUsed) {
      continue;
    }

    lines.push(`${labels[iSeries] ?? REST_LABEL}: ${shortDuration(milliseconds)}`);
  }

  return lines.join("\n");
}

/** "Social and Gaming apps" */
export function focusLabel(categories: readonly Category[]) {
  return `${categories.map(categoryLabel).join(" and ")} apps`;
}

/** "Monday, 21 Dec: 2h 10m", the name of a day's column on the week chart */
export function dayColumnName({ day, milliseconds }: { day: DayKey; milliseconds: number }) {
  return `${dateLabel(day)}: ${shortDuration(milliseconds)}`;
}
