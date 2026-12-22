import type { Category } from "#src/core/categories/category.ts";
import type { IsoTime } from "#src/core/duration.ts";
import type { SummarySource } from "#src/core/insights/summary-source.ts";
import type { Report } from "#src/core/report/report.ts";
import { hasExtra, SpanExtra } from "#src/core/usage/span/spans.ts";
import type { Span } from "#src/core/usage/span/spans.ts";
import { dayKeyOf } from "#src/core/usage/week.ts";
import { SUMMARY_SOURCE_LOOKS } from "#src/ui/settings/summary-sources.ts";
import { usageLabel } from "#src/ui/text/amounts.ts";
import { clockLabel, dateLabel, weekdayLabel } from "#src/ui/text/dates.ts";
import { categoryLabel } from "#src/ui/text/kinds/category-words.ts";
import { spanUnit } from "#src/ui/text/periods.ts";

const REST_LABEL = "Other";

/** The names of the chart's parts, with everything else last */
export function seriesLabels(report: Report) {
  return [...report.categories.map(({ category }) => categoryLabel(category)), REST_LABEL];
}

/** One day of the chart in words, for its tooltip and for screen readers */
export function dayDescription({ report, day }: { report: Report; day: Report["bars"][number] }) {
  const labels = seriesLabels(report);
  const lines = [
    usageLabel({
      name: weekdayLabel(day.first),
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

/** "Your week is still being written": the summary card's headline while its period goes on */
export function stillGoingLabel(span: Span) {
  return `Your ${spanUnit(span)} is still being written`;
}

/** "A look back at your week": the summary card's headline of a period that is over and has no summary */
export function lookBackLabel(span: Span) {
  return `A look back at your ${spanUnit(span)}`;
}

/** "The full summary can be written once the day is over", for a span with no report of its own */
export function writtenAfterLabel(span: Span) {
  return `The full summary can be written once the ${spanUnit(span)} is over`;
}

/** "14:30" for a span shown by its hours, "Friday, 18 Dec" for a longer one: how far a summary tells */
function untilLabel({ span, until }: { span: Span; until: IsoTime }) {
  const hasHours = hasExtra({
    span,
    extra: SpanExtra.HOURS
  });
  return hasHours
    ? clockLabel(until)
    : dateLabel(dayKeyOf(Temporal.Instant.from(until).toZonedDateTimeISO(Temporal.Now.timeZoneId())));
}

/** The summary card's pill: how far its period got, how far its words tell, and whether an AI wrote them */
export function summaryPillLabel({
  span,
  isCurrent,
  hasSummary,
  until
}: {
  span: Span;
  isCurrent: boolean;
  hasSummary: boolean;
  until: IsoTime | null;
}) {
  const writtenLabel = hasSummary ? "AI summary" : "Recap";
  const label = isCurrent ? "So far" : writtenLabel;
  return until === null
    ? label
    : `${label}, until ${untilLabel({
        span,
        until
      })}`;
}

/** The button that has the summary written: again, or for the first time, of all of the period or its start */
export function writeSummaryLabel({ isCurrent, hasSummary }: { isCurrent: boolean; hasSummary: boolean }) {
  if (hasSummary) {
    return "Write it again";
  }

  return isCurrent ? "Write a summary so far" : "Write a summary";
}

const MISTAKES_NOTE = "AI can make mistakes";

/** The note under a summary: what becomes of one that tells only the start of its period, who wrote it, when known, and that AI can be wrong */
export function summaryNoteLabel({
  span,
  isInterim,
  source
}: {
  span: Span;
  isInterim: boolean;
  source: SummarySource | null;
}) {
  const rewriteNotes = isInterim ? [`It is written again once the ${spanUnit(span)} is over`] : [];
  const credits = source === null ? [] : [SUMMARY_SOURCE_LOOKS[source].credit];
  return [...rewriteNotes, ...credits, MISTAKES_NOTE].join(". ");
}
