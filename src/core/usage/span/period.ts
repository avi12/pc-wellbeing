import { addDays, plainDateOf } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";

import type { Span } from "./spans.ts";

/** One stretch of a span, from its first day to its last */
export interface Period<Name extends string = Span> {
  readonly span: Name;
  readonly first: DayKey;
  readonly last: DayKey;
}

/** Whether `day` falls in `period` */
export function isInPeriod({ period, day }: { period: Period<string>; day: DayKey }) {
  return day >= period.first && day <= period.last;
}

/** The days of a period, in order */
export function daysOfPeriod(period: Period<string>) {
  const days: DayKey[] = [];
  for (
    let day = period.first;
    day <= period.last;
    day = addDays({
      dayKey: day,
      count: 1
    })
  ) {
    days.push(day);
  }
  return days;
}

/** The days of a period that were measured, between the first measured day and today */
export function measuredDaysOf({
  period,
  measured
}: {
  period: Period<string>;
  measured: {
    from: DayKey;
    to: DayKey;
  };
}) {
  const from = period.first > measured.from ? period.first : measured.from;
  const to = period.last < measured.to ? period.last : measured.to;
  const isAnyMeasured = from <= to;
  if (!isAnyMeasured) {
    return null;
  }

  return {
    from,
    to,
    count: plainDateOf(from).until(plainDateOf(to)).days + 1
  };
}
